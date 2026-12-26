-- Keep cabinet CRM sources when allowing the shop order source.
alter table public.leads drop constraint leads_source_check;
alter table public.leads add constraint leads_source_check check(source in (
  'form','call_click','whatsapp_click','manual','call','instagram_dm','walk_in','shop'
));
