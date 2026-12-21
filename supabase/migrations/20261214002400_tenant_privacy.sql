create table private.tenant_privacy_templates (
  version text primary key, body text not null, published_at timestamptz not null default clock_timestamp()
);
alter table private.tenant_privacy_templates enable row level security;

create function public.tenant_privacy_template() returns jsonb
language sql stable security definer set search_path='' as $$
  select to_jsonb(t) from private.tenant_privacy_templates t
  order by t.published_at desc,t.version desc limit 1
$$;
create function public.publish_tenant_privacy(version text, body text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() or private.team_role() is distinct from 'superadmin' then raise insufficient_privilege; end if;
  if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$'
    or length(btrim(coalesce(body,''))) not between 1 and 24000
    or strpos(body,'{business}')=0 then raise invalid_parameter_value; end if;
  insert into private.tenant_privacy_templates(version,body) values(version,btrim(body));
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'publish','tenant_privacy_template',jsonb_build_object('version',version));
end
$$;
revoke execute on function public.tenant_privacy_template(),public.publish_tenant_privacy(text,text) from public;
grant execute on function public.tenant_privacy_template() to anon,authenticated;
grant execute on function public.publish_tenant_privacy(text,text) to authenticated;
