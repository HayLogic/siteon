alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check check(kind in (
  'reminder','build_site','cabinet_publish','cabinet_billing'
));

create function public.cabinet_schedule_plan(subscription uuid, plan uuid)
returns date language plpgsql security definer set search_path=''
as $$
declare current_sub public.subscriptions%rowtype; target public.plans%rowtype; requested uuid;
begin
  select * into current_sub from public.subscriptions where id=subscription for update;
  if private.cabinet_role(current_sub.workspace_id) is distinct from 'owner' then raise insufficient_privilege; end if;
  if current_sub.status not in ('active','unpaid','suspended') or current_sub.next_charge_at is null
    then raise invalid_parameter_value; end if;
  select * into strict target from public.plans where id=plan;
  if current_sub.site_id is not null and coalesce((target.limits->>'pages')::int,0)<1
    then raise invalid_parameter_value; end if;

  requested:=case when plan<>current_sub.plan_id then plan end;
  if requested is not distinct from current_sub.pending_plan_id then return current_sub.next_charge_at; end if;
  update public.subscriptions set pending_plan_id=requested,
    pending_plan_at=case when requested is not null then current_sub.next_charge_at end where id=subscription;
  insert into public.tasks(workspace_id,site_id,text,kind,author_id,manager_id)
  values(current_sub.workspace_id,current_sub.site_id,
    case when requested is null then 'Հաճախորդը չեղարկել է փաթեթի փոփոխությունը'
      else 'Փաթեթի փոփոխության հարցում · '||target.name||' · '||current_sub.next_charge_at::text end,
    'cabinet_billing',auth.uid(),(select manager_id from public.workspaces where id=current_sub.workspace_id));
  return current_sub.next_charge_at;
end
$$;
revoke execute on function public.cabinet_schedule_plan(uuid,uuid) from public,anon;
grant execute on function public.cabinet_schedule_plan(uuid,uuid) to authenticated;

create or replace function public.update_work_item(item uuid, item_type text, new_status text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if item_type='build' and new_status in ('open','done') then
    update public.tasks set done=(new_status='done') where id=item
      and kind in ('build_site','cabinet_publish','cabinet_billing');
  elsif item_type='request' and new_status in ('new','in_progress','done','closed') then
    update public.change_requests set status=new_status where id=item;
  else raise invalid_parameter_value;
  end if;
  if not found then raise no_data_found; end if;
end
$$;
