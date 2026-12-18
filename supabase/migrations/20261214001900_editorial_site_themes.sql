create function public.save_editor_theme(tenant uuid, expected jsonb, design jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare selected public.sites%rowtype; palette text;
begin
  select * into strict selected from public.sites where id=tenant for update;
  if not private.is_team() and private.cabinet_role(selected.workspace_id) is distinct from 'owner' then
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
    if palette not in ('default','custom','cream','rose','gold','sea','terra','lavender','olive','mono')
      or (palette='custom' and coalesce(design->>'brand','') !~ '^#[a-f0-9]{6}$')
      or (palette<>'custom' and design ? 'brand')
      or (design ? 'tone' and coalesce(design->>'tone','') not in ('warm','cool','dark'))
      or (design ? 'font' and coalesce(design->>'font','') not in ('elegant','modern')) then
      raise invalid_parameter_value;
    end if;
  end if;
  update public.sites set theme=case when design is null then theme-'design'
    else jsonb_set(coalesce(theme,'{}'::jsonb),'{design}',design) end where id=tenant;
end
$$;
revoke execute on function public.save_editor_theme(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_editor_theme(uuid,jsonb,jsonb) to authenticated;
