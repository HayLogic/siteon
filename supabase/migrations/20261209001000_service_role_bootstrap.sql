-- Hosted projects can have Data API default grants disabled. Account bootstrap
-- needs to insert a profile after creating the Auth user.
grant insert on public.users to service_role;
