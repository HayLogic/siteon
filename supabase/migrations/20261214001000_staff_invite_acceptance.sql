drop function public.cabinet_invite_staff(uuid,text);
create function public.cabinet_invite_staff(workspace uuid,email text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare address text:=lower(btrim(email)); recipient uuid; pending uuid; allowed integer; used integer;
begin
  if private.cabinet_role(workspace) is distinct from 'owner' then raise insufficient_privilege; end if;
  if length(coalesce(address,'')) not between 3 and 254 or address !~ '^[^ @]+@[^ @]+\.[^ @]+$'
    then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=workspace for update;
  delete from public.cabinet_staff_invites i where i.workspace_id=workspace and i.expires_at<=now();
  select i.id into pending from public.cabinet_staff_invites i where i.workspace_id=workspace and i.email=address;
  select u.id into recipient from auth.users u where lower(u.email)=address;
  if exists(select 1 from public.workspace_members m where m.workspace_id=workspace and m.user_id=recipient) then
    return jsonb_build_object('member',true);
  end if;
  if exists(select 1 from public.users u where u.id=recipient and u.role not in ('owner','staff')) then raise insufficient_privilege; end if;
  allowed:=coalesce(((private.cabinet_crm_plan(workspace)).limits->>'crm_users')::int,0);
  select (select count(*) from public.workspace_members m where m.workspace_id=workspace)+
    (select count(*) from public.cabinet_staff_invites i where i.workspace_id=workspace) into used;
  if pending is null then
    if used>=allowed then raise exception 'Staff limit' using errcode='PT429'; end if;
    insert into public.cabinet_staff_invites(workspace_id,email) values(workspace,address) returning id into pending;
  end if;
  return jsonb_build_object('invite',pending,'existing',recipient is not null);
end
$$;

create function public.cabinet_accept_staff_invite(invite uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare w uuid; pending public.cabinet_staff_invites%rowtype; recipient uuid:=auth.uid(); address text; limit_count integer;
begin
  select lower(email) into address from auth.users where id=recipient and email_confirmed_at is not null;
  if address is null then raise insufficient_privilege; end if;
  select workspace_id into w from public.cabinet_staff_invites where id=invite and email=address and expires_at>now();
  if w is null then raise insufficient_privilege; end if;
  perform 1 from public.workspaces where id=w and not is_internal for update;
  if not found then raise insufficient_privilege; end if;
  select * into pending from public.cabinet_staff_invites where id=invite and email=address and expires_at>now() for update;
  if not found then raise insufficient_privilege; end if;
  if exists(select 1 from public.workspace_members where workspace_id=w and user_id=recipient) then
    delete from public.cabinet_staff_invites where id=invite;
    return w;
  end if;
  limit_count:=coalesce(((private.cabinet_crm_plan(w)).limits->>'crm_users')::int,0);
  if (select count(*) from public.workspace_members where workspace_id=w)>=limit_count
    then raise exception 'Staff limit' using errcode='PT429'; end if;
  insert into public.users(id,name,email,role) values(recipient,split_part(address,'@',1),address,'staff') on conflict(id) do nothing;
  if not exists(select 1 from public.users u where u.id=recipient and u.role in ('owner','staff')) then raise insufficient_privilege; end if;
  insert into public.workspace_members(workspace_id,user_id,role) values(w,recipient,'staff');
  delete from public.cabinet_staff_invites where id=invite;
  return w;
end
$$;
revoke execute on function public.cabinet_invite_staff(uuid,text),public.cabinet_accept_staff_invite(uuid) from public,anon;
grant execute on function public.cabinet_invite_staff(uuid,text),public.cabinet_accept_staff_invite(uuid) to authenticated;
