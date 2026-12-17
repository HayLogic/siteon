create function private.valid_wallet_value(value text) returns boolean
language sql immutable set search_path='' as $$
  select value ~ '^[[:alnum:] -]{1,60}$'
    or (length(value)<=1000 and value ~ '^https://[A-Za-z0-9][^[:space:]<>"\\]*$'
      and split_part(split_part(split_part(substr(value,9),'/',1),'?',1),'#',1) !~ '@')
$$;
revoke execute on function private.valid_wallet_value(text) from public,anon,authenticated;

create or replace function public.set_onboarding_settings(version text, body text, idram text, telcell text, bank text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if length(coalesce(idram,''))>1000 or length(coalesce(telcell,''))>1000 or length(coalesce(bank,''))>2000 or
    (nullif(idram,'') is not null and not private.valid_wallet_value(idram)) or
    (nullif(telcell,'') is not null and not private.valid_wallet_value(telcell)) or
    (coalesce(idram,'')='' and coalesce(telcell,'')='' and coalesce(btrim(bank),'')='') then raise invalid_parameter_value; end if;
  if nullif(version,'') is not null or nullif(body,'') is not null then
    if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$' or length(coalesce(btrim(body),'')) not between 1 and 24000 then raise invalid_parameter_value; end if;
    insert into private.onboarding_terms values(version,btrim(body),clock_timestamp());
  end if;
  insert into private.onboarding_payment_settings(idram,telcell,bank_transfer)
    values(nullif(idram,''),nullif(telcell,''),nullif(btrim(bank),''))
  on conflict on constraint onboarding_payment_settings_pkey do update
    set idram=excluded.idram,telcell=excluded.telcell,bank_transfer=excluded.bank_transfer;
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'update','onboarding_settings',jsonb_build_object('contract_version',version));
end
$$;
