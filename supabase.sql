-- VANTIEL production database
-- Run this once in Supabase SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  plan text not null default 'FREE' check (plan in ('FREE','VANTIEL+','PRO')),
  paddle_customer_id text,
  paddle_subscription_id text,
  subscription_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  color text,
  style text,
  brand text,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  unique(user_id, product_id)
);

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  count integer not null default 0 check (count >= 0),
  primary key(user_id, usage_date)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.saved_looks enable row level security;
alter table public.cart_items enable row level security;
alter table public.ai_usage enable row level security;

-- Users can read their own profile, but cannot grant themselves a paid plan.
-- Plan and billing fields are writable only by trusted server-side code (webhooks).
drop policy if exists "profiles own row" on public.profiles;
drop policy if exists "profiles read own row" on public.profiles;
drop policy if exists "profiles update own username" on public.profiles;
create policy "profiles read own row" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles update own username" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
revoke update on public.profiles from authenticated;
grant update (username) on public.profiles to authenticated;

drop policy if exists "wardrobe own rows" on public.wardrobe_items;
create policy "wardrobe own rows" on public.wardrobe_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "looks own rows" on public.saved_looks;
create policy "looks own rows" on public.saved_looks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cart own rows" on public.cart_items;
create policy "cart own rows" on public.cart_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "usage own rows" on public.ai_usage;
create policy "usage own rows" on public.ai_usage for select using (auth.uid() = user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();

-- Storage for wardrobe photos.
insert into storage.buckets (id, name, public)
values ('wardrobe', 'wardrobe', false)
on conflict (id) do update set public = false;

drop policy if exists "wardrobe images readable" on storage.objects;
drop policy if exists "users read wardrobe images" on storage.objects;
create policy "users read wardrobe images"
on storage.objects for select to authenticated
using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "users upload wardrobe images" on storage.objects;
create policy "users upload wardrobe images"
on storage.objects for insert to authenticated
with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "users delete wardrobe images" on storage.objects;
create policy "users delete wardrobe images"
on storage.objects for delete to authenticated
using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);


-- Safe migration for databases that were created before the VANTIEL rename.
do $$
begin
  if exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_plan_check') then
    alter table public.profiles drop constraint profiles_plan_check;
  end if;
exception when undefined_object then
  null;
end $$;

update public.profiles set plan = 'VANTIEL+' where plan = 'COMBOMODE+';
alter table public.profiles add constraint profiles_plan_check check (plan in ('FREE','VANTIEL+','PRO'));


-- Atomic AI quota reservation. Only the server service role may execute this function.
create or replace function public.consume_ai_quota(p_user_id uuid, p_usage_date date)
returns table(allowed boolean, used integer, daily_limit integer, user_plan text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_limit integer;
  v_count integer;
begin
  select coalesce(plan, 'FREE') into v_plan
  from public.profiles where id = p_user_id;

  v_plan := coalesce(v_plan, 'FREE');
  v_limit := case when v_plan = 'PRO' then 2147483647
                  when v_plan = 'VANTIEL+' then 50
                  else 5 end;

  insert into public.ai_usage(user_id, usage_date, count)
  values (p_user_id, p_usage_date, 1)
  on conflict (user_id, usage_date)
  do update set count = public.ai_usage.count + 1
  where public.ai_usage.count < v_limit
  returning count into v_count;

  if v_count is null then
    select count into v_count from public.ai_usage
    where user_id = p_user_id and usage_date = p_usage_date;
    return query select false, coalesce(v_count, 0), v_limit, v_plan;
  else
    return query select true, v_count, v_limit, v_plan;
  end if;
end;
$$;

revoke all on function public.consume_ai_quota(uuid, date) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, date) to service_role;


create or replace function public.release_ai_quota(p_user_id uuid, p_usage_date date)
returns void
language sql
security definer
set search_path = public
as $$
  update public.ai_usage
  set count = greatest(count - 1, 0)
  where user_id = p_user_id and usage_date = p_usage_date;
$$;

revoke all on function public.release_ai_quota(uuid, date) from public, anon, authenticated;
grant execute on function public.release_ai_quota(uuid, date) to service_role;
