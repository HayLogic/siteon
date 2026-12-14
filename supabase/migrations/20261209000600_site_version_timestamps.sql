-- A site can be published more than once in a transaction. Preserve publication order.
alter table public.site_versions alter column created_at set default clock_timestamp();
