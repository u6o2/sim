create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text,
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.user_settings (
  id uuid primary key references auth.users (id) on delete cascade,
  office_name text not null default 'مكتبي' check (char_length(office_name) between 1 and 100),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  service_name text not null check (char_length(btrim(service_name)) between 2 and 100),
  carrier text not null check (carrier in ('asiacell', 'zain_iraq')),
  line_cost bigint not null check (line_cost >= 0),
  recharge_amount bigint not null check (recharge_amount >= 0),
  monthly_return bigint not null check (monthly_return >= 0),
  gb_credit_value bigint not null check (gb_credit_value >= 0),
  sale_price bigint not null check (sale_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 120),
  phone_number text not null check (char_length(btrim(phone_number)) between 5 and 30),
  sold_at date not null,
  service_name text not null,
  carrier text not null check (carrier in ('asiacell', 'zain_iraq')),
  line_cost bigint not null check (line_cost >= 0),
  recharge_amount bigint not null check (recharge_amount >= 0),
  monthly_return bigint not null check (monthly_return >= 0),
  gb_credit_value bigint not null check (gb_credit_value >= 0),
  sale_price bigint not null check (sale_price >= 0),
  net_profit bigint generated always as (
    sale_price + monthly_return + gb_credit_value - line_cost - recharge_amount
  ) stored,
  created_at timestamptz not null default now()
);

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 2 and 150),
  message text not null check (char_length(btrim(message)) between 2 and 3000),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists services_user_created_idx
  on public.services (user_id, created_at desc);
create index if not exists sales_user_date_idx
  on public.sales (user_id, sold_at desc, created_at desc);
create index if not exists sales_user_phone_idx
  on public.sales (user_id, phone_number);
create index if not exists support_requests_user_created_idx
  on public.support_requests (user_id, created_at desc);
create index if not exists subscription_requests_user_created_idx
  on public.subscription_requests (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.services enable row level security;
alter table public.sales enable row level security;
alter table public.support_requests enable row level security;
alter table public.subscription_requests enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.user_settings from anon, authenticated;
revoke all on table public.services from anon, authenticated;
revoke all on table public.sales from anon, authenticated;
revoke all on table public.support_requests from anon, authenticated;
revoke all on table public.subscription_requests from anon, authenticated;

grant select on table public.profiles to authenticated;
grant select, insert, update on table public.user_settings to authenticated;
grant select, insert, update, delete on table public.services to authenticated;
grant select, insert on table public.sales to authenticated;
grant select, insert on table public.support_requests to authenticated;
grant select, insert on table public.subscription_requests to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can read their own settings" on public.user_settings;
create policy "Users can read their own settings"
  on public.user_settings for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own settings" on public.user_settings;
create policy "Users can insert their own settings"
  on public.user_settings for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own settings" on public.user_settings;
create policy "Users can update their own settings"
  on public.user_settings for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can manage their own services" on public.services;
create policy "Users can manage their own services"
  on public.services for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own sales" on public.sales;
create policy "Users can read their own sales"
  on public.sales for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own sales" on public.sales;
create policy "Users can create their own sales"
  on public.sales for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      service_id is null
      or exists (
        select 1
        from public.services as service
        where service.id = service_id
          and service.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can read their own support requests" on public.support_requests;
create policy "Users can read their own support requests"
  on public.support_requests for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own support requests" on public.support_requests;
create policy "Users can create their own support requests"
  on public.support_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their own subscription requests" on public.subscription_requests;
create policy "Users can read their own subscription requests"
  on public.subscription_requests for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own subscription requests" on public.subscription_requests;
create policy "Users can create their own subscription requests"
  on public.subscription_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_time timestamptz := statement_timestamp();
begin
  insert into public.profiles (id, full_name, phone, trial_started_at, trial_ends_at)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'مستخدم'
    ),
    nullif(btrim(new.raw_user_meta_data ->> 'phone'), ''),
    signup_time,
    signup_time + interval '1 month'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (id)
  values (new.id)
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.profiles (id, full_name, phone, trial_started_at, trial_ends_at)
select
  u.id,
  coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'مستخدم'
  ),
  nullif(btrim(u.raw_user_meta_data ->> 'phone'), ''),
  statement_timestamp(),
  statement_timestamp() + interval '1 month'
from auth.users as u
on conflict (id) do nothing;

insert into public.user_settings (id)
select id from auth.users
on conflict (id) do nothing;
