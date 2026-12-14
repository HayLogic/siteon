create schema if not exists private;

create type public.account_role as enum ('superadmin', 'manager', 'owner', 'staff');
create type public.workspace_status as enum ('new', 'building', 'active', 'unpaid', 'suspended', 'ended');
create type public.site_status as enum ('draft', 'live', 'suspended');

create table public.users (
  id uuid primary key references auth.users on delete cascade,
  name text not null, email text, phone text,
  role public.account_role not null default 'staff',
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null, industry text, phone text, address text, instagram text,
  status public.workspace_status not null default 'new',
  manager_id uuid references public.users on delete set null,
  utm_source text, is_test boolean not null default false,
  created_at timestamptz not null default now(), ended_at timestamptz
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references public.users on delete cascade,
  role public.account_role not null check (role in ('owner','staff')),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id, workspace_id);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, name text not null,
  price_amd integer not null check (price_amd >= 0),
  limits jsonb not null default '{}' check (jsonb_typeof(limits) = 'object')
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null, industry text not null unique,
  blocks_schema jsonb not null default '[]' check (jsonb_typeof(blocks_schema) = 'array'),
  theme_defaults jsonb not null default '{}' check (jsonb_typeof(theme_defaults) = 'object')
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null, subdomain text not null unique
    check (subdomain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
           and subdomain not in ('app','www','api','admin','ai','mail')),
  custom_domain text, template_id uuid not null references public.templates,
  theme jsonb not null default '{}',
  status public.site_status not null default 'draft',
  published_at timestamptz, created_at timestamptz not null default now(),
  unique (workspace_id,id)
);
create unique index sites_custom_domain_idx on public.sites (lower(custom_domain));

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  site_id uuid not null, slug text not null, title text not null,
  seo jsonb not null default '{}', blocks jsonb not null default '[]'
    check (jsonb_typeof(blocks) = 'array'),
  "order" integer not null default 0, locale text not null default 'hy',
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id) on delete cascade,
  unique (site_id,locale,slug)
);

create table public.site_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  site_id uuid not null, snapshot jsonb not null,
  created_by uuid references public.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id) on delete cascade
);
create index site_versions_history_idx on public.site_versions (site_id,created_at desc,id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  plan_id uuid not null references public.plans,
  site_id uuid, status text not null default 'pending'
    check (status in ('pending','active','unpaid','suspended','ended')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly','annual')),
  price_amd integer not null check (price_amd >= 0),
  contract_start date, contract_end date,
  next_charge_at date, pending_plan_id uuid references public.plans, pending_plan_at date,
  created_at timestamptz not null default now(),
  check (contract_end >= contract_start),
  check ((pending_plan_id is null) = (pending_plan_at is null)),
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id),
  unique (workspace_id,id)
);
create unique index subscriptions_open_site_idx on public.subscriptions (site_id)
  where site_id is not null and status <> 'ended';

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  subscription_id uuid not null, amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','paid','void')),
  provider text check (provider in ('bank_transfer','idram','telcell')),
  provider_ref text, due_at date not null, paid_at timestamptz, invoice_url text,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,subscription_id) references public.subscriptions (workspace_id,id),
  unique (subscription_id,due_at),
  check (status <> 'paid' or (provider is not null and nullif(btrim(provider_ref),'') is not null and paid_at is not null))
);

create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null, "order" integer not null,
  is_won boolean not null default false, is_lost boolean not null default false,
  check (not (is_won and is_lost)), unique (workspace_id,id),
  unique (workspace_id,"order")
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null, phone text, email text, tags text[] not null default '{}',
  first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  unique (workspace_id,id), unique (workspace_id,phone)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null, phone text, email text,
  source text not null check (source in ('form','call_click','whatsapp_click','manual')),
  page text, utm jsonb not null default '{}', stage_id uuid, contact_id uuid,
  assigned_to uuid references public.users on delete set null,
  created_at timestamptz not null default now(), unique (workspace_id,id),
  foreign key (workspace_id,stage_id) references public.pipeline_stages (workspace_id,id),
  foreign key (workspace_id,contact_id) references public.contacts (workspace_id,id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  lead_id uuid, text text not null,
  author_id uuid references public.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,lead_id) references public.leads (workspace_id,id) on delete cascade
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  lead_id uuid, site_id uuid, text text not null,
  kind text not null default 'reminder' check (kind in ('reminder','build_site')),
  due_at timestamptz, done boolean not null default false,
  author_id uuid references public.users on delete set null,
  manager_id uuid references public.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,lead_id) references public.leads (workspace_id,id) on delete cascade,
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id) on delete cascade
);

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  site_id uuid not null, text text not null, attachments jsonb not null default '[]',
  status text not null default 'new' check (status in ('new','in_progress','done','closed')),
  sla_due_at timestamptz, manager_id uuid references public.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id) on delete cascade
);

create table public.analytics_daily (
  workspace_id uuid not null references public.workspaces on delete cascade,
  site_id uuid not null, date date not null,
  visits integer not null default 0 check (visits >= 0),
  leads integer not null default 0 check (leads >= 0),
  call_clicks integer not null default 0 check (call_clicks >= 0),
  whatsapp_clicks integer not null default 0 check (whatsapp_clicks >= 0),
  foreign key (workspace_id,site_id) references public.sites (workspace_id,id) on delete cascade,
  primary key (site_id,date)
);

-- Store IDs as historical identifiers. The audit survives account and workspace deletion.
create table public.audit_log (
  id bigint generated always as identity primary key,
  workspace_id uuid, actor_id uuid, action text not null, entity text not null,
  entity_id text, before jsonb, after jsonb, at timestamptz not null default now()
);
create index audit_workspace_history_idx on public.audit_log (workspace_id,at desc);
