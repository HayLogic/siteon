insert into public.plans (code,name,price_amd,limits) values
  ('start','Սթարթ',5000,'{"pages":1,"languages":1,"crm_users":1,"storage_mb":100,"change_requests":1,"maps":true,"crm":true,"geo":false,"powered_by":true}'),
  ('business','Բիզնես',10000,'{"pages":7,"languages":2,"crm_users":3,"storage_mb":1024,"change_requests":3,"maps":true,"crm":true,"geo":true,"annual_am_domain":true,"crm_export":true}'),
  ('pro','Պրո',30000,'{"pages":15,"languages":3,"crm_users":10,"storage_mb":5120,"change_requests":8,"maps":true,"crm":true,"geo":true,"annual_am_domain":true,"crm_export":true,"catalog_limit":200,"online_payments":false}'),
  ('crm_only','CRM',3000,'{"pages":0,"languages":0,"crm_users":2,"crm":true,"crm_export":true}');

insert into public.templates (name,industry) values
  ('Գեղեցկության սրահ','beauty'), ('Ատամնաբուժական կլինիկա','dental'),
  ('Ռեստորան և սրճարան','restaurant'), ('Ավտոսերվիս','auto'),
  ('Կրթական կենտրոն','education');
