create extension if not exists pgcrypto;

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  provider text not null check (provider in ('instagram', 'facebook', 'whatsapp')),
  external_account_id text not null,
  display_name text not null,
  username text,
  token_ciphertext text not null,
  token_iv text not null,
  token_key_version smallint not null default 1,
  granted_scopes text[] not null default '{}',
  status text not null default 'connected' check (status in ('connected', 'expired', 'revoked', 'error')),
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, provider, external_account_id)
);

create index if not exists social_accounts_business_idx on public.social_accounts (business_id, provider);

create table if not exists public.meta_webhook_events (
  dedupe_key text primary key,
  provider_object text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);

create table if not exists public.meta_oauth_states (
  state_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  provider text not null check (provider in ('instagram', 'facebook', 'whatsapp')),
  redirect_uri text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists meta_webhook_events_pending_idx on public.meta_webhook_events (received_at)
  where processed_at is null;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.social_accounts enable row level security;
alter table public.meta_webhook_events enable row level security;
alter table public.meta_oauth_states enable row level security;

create policy "business members can read their business"
  on public.businesses for select to authenticated
  using (exists (
    select 1 from public.business_members m
    where m.business_id = businesses.id and m.user_id = auth.uid()
  ));

create policy "members can read their membership"
  on public.business_members for select to authenticated
  using (user_id = auth.uid());

create policy "business members can read connected account status"
  on public.social_accounts for select to authenticated
  using (exists (
    select 1 from public.business_members m
    where m.business_id = social_accounts.business_id and m.user_id = auth.uid()
  ));

revoke all on public.social_accounts from anon, authenticated;
grant select (id, business_id, provider, external_account_id, display_name, username, granted_scopes, status, token_expires_at, last_synced_at, metadata, created_at, updated_at)
  on public.social_accounts to authenticated;
revoke all on public.meta_webhook_events from anon, authenticated;
revoke all on public.meta_oauth_states from anon, authenticated;
grant select on public.businesses, public.business_members to authenticated;
grant all on public.social_accounts, public.meta_webhook_events, public.meta_oauth_states to service_role;

create or replace function public.create_business(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_business_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if nullif(trim(p_name), '') is null then
    raise exception 'Business name is required';
  end if;

  insert into public.businesses (name, created_by)
  values (trim(p_name), auth.uid())
  returning id into new_business_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_business_id, auth.uid(), 'owner');

  return new_business_id;
end;
$$;

revoke all on function public.create_business(text) from public;
grant execute on function public.create_business(text) to authenticated;

comment on table public.social_accounts is 'Provider tokens are AES-GCM encrypted by Edge Functions; clients are granted access only to non-secret columns.';
comment on table public.meta_webhook_events is 'Verified Meta webhook payloads are queued here for idempotent normalization by a worker.';
