alter table private.onboarding_payment_settings
  add column bank_name text, add column bank_account text, add column bank_recipient text,
  add column card_number text, add column cardholder text;

drop function public.set_onboarding_settings(text,text,text,text,text);
create or replace function public.set_onboarding_settings(version text, body text, idram text, telcell text, bank text, bank_name text, bank_account text, bank_recipient text, card_number text, cardholder text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  bank_name:=btrim(bank_name);
  bank_account:=btrim(bank_account);
  bank_recipient:=btrim(bank_recipient);
  card_number:=btrim(card_number);
  cardholder:=btrim(cardholder);
  if num_nonnulls(nullif(bank_name,''),nullif(bank_account,''),nullif(bank_recipient,'')) not in (0,3)
    or num_nonnulls(nullif(card_number,''),nullif(cardholder,'')) not in (0,2)
    or length(coalesce(bank_name,''))>120 or length(coalesce(bank_account,''))>60
    or length(coalesce(bank_recipient,''))>120 or length(coalesce(cardholder,''))>120
    or (nullif(bank_account,'') is not null and bank_account !~ '^[[:alnum:] -]{1,60}$')
    or (nullif(card_number,'') is not null and (card_number !~ '^[0-9 -]{13,25}$'
      or length(regexp_replace(card_number,'[^0-9]','','g')) not between 13 and 19))
  then raise invalid_parameter_value; end if;
  if length(coalesce(idram,''))>1000 or length(coalesce(telcell,''))>1000 or length(coalesce(bank,''))>2000 or
    (nullif(idram,'') is not null and not private.valid_wallet_value(idram)) or
    (nullif(telcell,'') is not null and not private.valid_wallet_value(telcell)) or
    (coalesce(btrim(bank),'')='' and coalesce(bank_account,'')='' and coalesce(card_number,'')='') then raise invalid_parameter_value; end if;
  if nullif(version,'') is not null or nullif(body,'') is not null then
    if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$' or length(coalesce(btrim(body),'')) not between 1 and 24000 then raise invalid_parameter_value; end if;
    insert into private.onboarding_terms values(version,btrim(body),clock_timestamp());
  end if;
  insert into private.onboarding_payment_settings(idram,telcell,bank_transfer,bank_name,bank_account,bank_recipient,card_number,cardholder)
    values(nullif(idram,''),nullif(telcell,''),nullif(btrim(bank),''),nullif(bank_name,''),nullif(bank_account,''),nullif(bank_recipient,''),nullif(card_number,''),nullif(cardholder,''))
  on conflict on constraint onboarding_payment_settings_pkey do update
    set idram=excluded.idram,telcell=excluded.telcell,bank_transfer=excluded.bank_transfer,
      bank_name=excluded.bank_name,bank_account=excluded.bank_account,bank_recipient=excluded.bank_recipient,
      card_number=excluded.card_number,cardholder=excluded.cardholder;
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'update','onboarding_settings',jsonb_build_object('contract_version',version));
end
$$;

revoke execute on function public.set_onboarding_settings(text,text,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.set_onboarding_settings(text,text,text,text,text,text,text,text,text,text) to authenticated;

create sequence private.invoice_reference_seq;
create function private.invoice_reference(issued_at timestamptz) returns text
language plpgsql volatile set search_path='' as $$
declare serial text:=nextval('private.invoice_reference_seq')::text;
begin
  return 'SO-'||to_char(issued_at at time zone 'Asia/Yerevan','YYYY')||'-'||lpad(serial,greatest(4,length(serial)),'0');
end
$$;
revoke execute on function private.invoice_reference(timestamptz) from public,anon,authenticated;
alter table public.payments add column reference_code text;
update public.payments set reference_code=private.invoice_reference(created_at);
alter table public.payments alter column reference_code set not null, add unique(reference_code), add unique(workspace_id,id);
create function private.assign_invoice_reference() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  new.reference_code:=private.invoice_reference(new.created_at);
  return new;
end
$$;
create trigger assign_invoice_reference before insert on public.payments
  for each row execute function private.assign_invoice_reference();

alter table public.payments drop constraint payments_provider_check;
alter table public.payments add constraint payments_provider_check
  check(provider in ('bank_transfer','card_transfer','idram','telcell'));

create or replace function public.mark_invoice_paid(invoice uuid, method text, reference text)
returns void language plpgsql security definer set search_path = ''
as $$
declare previous public.payments%rowtype;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if method is null or method not in ('bank_transfer','card_transfer','idram','telcell')
    or reference is null or length(btrim(reference)) not between 1 and 160 then
    raise exception 'Invalid payment reference or method' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  select * into strict previous from public.payments where id=invoice for update;
  if previous.status='paid' and previous.provider=method and previous.provider_ref=btrim(reference) then return; end if;
  if previous.status<>'pending' then
    raise exception 'Invoice not payable' using errcode='22023';
  end if;
  update public.payments set status='paid',provider=method,provider_ref=btrim(reference),paid_at=now()
    where id=invoice;
  update public.billing_reminders set status='cancelled' where payment_id=invoice and status='queued';
  perform private.sync_billing_standing((now() at time zone 'Asia/Yerevan')::date);
end;
$$;

create or replace function public.onboarding_confirmation(ticket uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('reference',p.reference_code,'amount',p.amount,'status',p.status,'contract',o.terms_version,
    'instructions',(select to_jsonb(s)-'id' from private.onboarding_payment_settings s))
  from private.onboardings o join public.payments p on p.id=o.payment_id
  where o.token=ticket and o.expires_at>now()
$$;


create function public.cabinet_transfer_settings(workspace uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_member(workspace) then raise insufficient_privilege; end if;
  return (select to_jsonb(s)-'id' from private.onboarding_payment_settings s);
end
$$;

alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check check(kind in (
  'reminder','build_site','cabinet_publish','cabinet_billing','payment_review'
));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-receipts','payment-receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);

create table public.payment_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  payment_id uuid not null,
  task_id uuid references public.tasks on delete set null,
  submitted_by uuid references auth.users on delete set null,
  status text not null default 'awaiting' check(status in ('awaiting','confirmed','rejected')),
  receipt_path text unique,
  reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  foreign key(workspace_id,payment_id) references public.payments(workspace_id,id) on delete cascade
);
create unique index one_waiting_payment_review on public.payment_reviews(payment_id) where status='awaiting';
create index payment_review_history on public.payment_reviews(payment_id,created_at desc);
alter table public.payment_reviews enable row level security;
revoke all on public.payment_reviews from anon,authenticated;
grant select on public.payment_reviews to authenticated;
create policy review_read on public.payment_reviews for select to authenticated
using (private.is_team() or private.is_member(workspace_id));
create trigger audit_payment_reviews after insert or update or delete on public.payment_reviews
  for each row execute function private.record_change();

create function public.submit_payment_review(invoice uuid, receipt text) returns void
language plpgsql security definer set search_path='' as $$
declare p public.payments%rowtype; task uuid; review uuid;
begin
  select * into p from public.payments where id=invoice for update;
  if not found or not private.is_member(p.workspace_id) then raise insufficient_privilege; end if;
  if p.status<>'pending' or exists(select 1 from public.payment_reviews where payment_id=invoice and status='awaiting') then
    raise invalid_parameter_value;
  end if;
  if receipt is not null and (split_part(receipt,'/',1)<>auth.uid()::text
    or split_part(receipt,'/',2)<>invoice::text or not exists(
      select 1 from storage.objects where bucket_id='payment-receipts' and name=receipt
    )) then raise invalid_parameter_value; end if;
  insert into public.tasks(workspace_id,text,kind,author_id,manager_id)
    select p.workspace_id,'Ստուգել վճարումը · '||p.reference_code,'payment_review',auth.uid(),w.manager_id
    from public.workspaces w where w.id=p.workspace_id returning id into task;
  insert into public.payment_reviews(workspace_id,payment_id,task_id,submitted_by,receipt_path)
    values(p.workspace_id,invoice,task,auth.uid(),receipt) returning id into review;
  insert into private.notification_jobs(kind,entity_id) values('payment_review_requested',review);
end
$$;

-- Close the review also when the invoice is recorded via the existing manual workflow.
create function private.close_paid_review() returns trigger
language plpgsql security definer set search_path='' as $$
declare review public.payment_reviews%rowtype;
begin
  if new.status='paid' and old.status<>'paid' then
    update public.payment_reviews set status='confirmed',decided_at=now()
      where payment_id=new.id and status='awaiting' returning * into review;
    if found then
      update public.tasks set done=true where id=review.task_id;
      insert into private.notification_jobs(kind,entity_id) values('payment_review_confirmed',review.id);
    end if;
  end if;
  return null;
end
$$;
create trigger close_paid_review after update of status on public.payments
  for each row execute function private.close_paid_review();

create function public.decide_payment_review(review uuid, approved boolean, note text, method text, transfer_ref text)
returns void language plpgsql security definer set search_path='' as $$
declare target public.payment_reviews%rowtype;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if approved is null or length(coalesce(btrim(note),''))>500
    or (not approved and nullif(btrim(coalesce(note,'')),'') is null) then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  perform 1 from public.payments p join public.payment_reviews r on r.payment_id=p.id
    where r.id=review and p.status='pending' for update of p;
  if not found then raise no_data_found; end if;
  select * into strict target from public.payment_reviews where id=review and status='awaiting' for update;
  if approved then
    if nullif(btrim(note),'') is not null then
      update public.payment_reviews set reason=btrim(note) where id=review;
    end if;
    perform public.mark_invoice_paid(target.payment_id,method,transfer_ref);
  else
    update public.payment_reviews set status='rejected',reason=btrim(note),decided_at=now() where id=review;
    update public.tasks set done=true where id=target.task_id;
    insert into private.notification_jobs(kind,entity_id) values('payment_review_rejected',review);
  end if;
end
$$;
revoke execute on function public.cabinet_transfer_settings(uuid),public.submit_payment_review(uuid,text),
  public.decide_payment_review(uuid,boolean,text,text,text) from public,anon;
grant execute on function public.cabinet_transfer_settings(uuid),public.submit_payment_review(uuid,text),
  public.decide_payment_review(uuid,boolean,text,text,text) to authenticated;

create or replace function public.notification_details(kind text,entity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if kind='owner_invite' then
    return (select jsonb_build_object('email',i.email,'existing',exists(select 1 from auth.users u where lower(u.email)=i.email))
      from public.cabinet_staff_invites i where i.id=entity and i.membership_role='owner' and i.expires_at>now());
  elsif kind='billing' then
    return (select jsonb_build_object('chat',d.chat_id,'email',owner.email,'amount',p.amount,'due',p.due_at,
      'reference',p.reference_code,'instructions',(select to_jsonb(s)-'id' from private.onboarding_payment_settings s))
      from public.billing_reminders r join public.payments p on p.id=r.payment_id
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id
      left join lateral (select a.email from public.workspace_members m join auth.users a on a.id=m.user_id
        where m.workspace_id=r.workspace_id and m.role='owner' and a.email_confirmed_at is not null order by m.user_id limit 1) owner on true
      where r.id=entity and r.status='queued' and p.status='pending');
  elsif kind='payment_review_requested' then
    return (select jsonb_build_object('reference',p.reference_code,'workspace',w.name)
      from public.payment_reviews r join public.payments p on p.id=r.payment_id
      join public.workspaces w on w.id=r.workspace_id where r.id=entity and r.status='awaiting');
  elsif kind in ('payment_review_confirmed','payment_review_rejected') then
    return (select jsonb_build_object('reference',p.reference_code,'reason',r.reason,
      'chat',case when m.role='owner' then d.chat_id end,'email',u.email)
      from public.payment_reviews r join public.payments p on p.id=r.payment_id
      join public.workspace_members m on m.workspace_id=r.workspace_id and m.user_id=r.submitted_by
      join auth.users u on u.id=m.user_id and u.email_confirmed_at is not null
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id where r.id=entity);
  end if;
  return private.notification_details(kind,entity);
end
$$;
