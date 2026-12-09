insert into public.workspaces (id,name,industry,status,is_test) values
  ('10000000-0000-4000-8000-000000000001','TEST · Փորձնական սրահ','beauty','building',true),
  ('10000000-0000-4000-8000-000000000002','TEST · Փորձնական սրճարան','restaurant','active',true);

insert into public.subscriptions (workspace_id,plan_id,price_amd,status,contract_start,contract_end,next_charge_at)
select '10000000-0000-4000-8000-000000000002',id,price_amd,'active',current_date,
       (current_date + interval '1 year')::date,(current_date + interval '1 month')::date
from public.plans where code = 'business';
