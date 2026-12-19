create or replace function public.save_editor_theme(tenant uuid, expected jsonb, design jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare selected public.sites%rowtype; palette text; team boolean:=private.is_team(); admin_choices jsonb;
begin
  select * into strict selected from public.sites where id=tenant for update;
  if not team and private.cabinet_role(selected.workspace_id) is distinct from 'owner' then
    raise insufficient_privilege;
  end if;
  if selected.theme->'design' is distinct from expected then
    raise exception 'Stale theme' using errcode='40001';
  end if;
  if design is not null then
    if jsonb_typeof(design) is distinct from 'object' or
      exists(select 1 from jsonb_object_keys(design) k where k not in ('palette','brand','tone','font')) then
      raise invalid_parameter_value;
    end if;
    palette:=coalesce(design->>'palette','');
    if palette !~ '^[a-z][a-z0-9-]{0,31}$'
      or (palette='custom' and coalesce(design->>'brand','') !~ '^#[a-f0-9]{6}$')
      or (palette<>'custom' and design ? 'brand')
      or (design ? 'tone' and coalesce(design->>'tone','') not in ('warm','cool','dark'))
      or (design ? 'font' and coalesce(design->>'font','') not in ('elegant','modern')) then
      raise invalid_parameter_value;
    end if;
  end if;
  if not team then
    if design ?| array['tone','font'] then raise insufficient_privilege; end if;
    admin_choices:=jsonb_strip_nulls(jsonb_build_object(
      'tone',selected.theme->'design'->'tone','font',selected.theme->'design'->'font'));
    if admin_choices<>'{}'::jsonb then
      design:=coalesce(design,'{"palette":"default"}'::jsonb)||admin_choices;
    end if;
  end if;
  update public.sites set theme=case when design is null then theme-'design'
    else jsonb_set(coalesce(theme,'{}'::jsonb),'{design}',design) end where id=tenant;
end
$$;
