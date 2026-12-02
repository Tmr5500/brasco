-- Brasco: menu, bestellingen en beheerders.
-- Klanten lezen alleen het menu. Bestellingen worden aangemaakt door de
-- edge function `create-order` (service role) en zijn alleen zichtbaar voor beheerders.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Beheerders
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

alter table public.admins enable row level security;

create policy "admins can see own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Menu
-- ---------------------------------------------------------------------------
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  category text not null check (length(category) between 1 and 40),
  price_cents integer not null check (price_cents between 0 and 100000),
  description text not null default '' check (length(description) <= 300),
  image text not null default '' check (length(image) <= 300),
  has_flavours boolean not null default false,
  available boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.menu_items enable row level security;

create policy "everyone reads available menu" on public.menu_items
  for select to anon, authenticated using (available or public.is_admin());

create policy "admins insert menu" on public.menu_items
  for insert to authenticated with check (public.is_admin());

create policy "admins update menu" on public.menu_items
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admins delete menu" on public.menu_items
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Bestellingen
-- ---------------------------------------------------------------------------
create type public.order_status as enum (
  'pending_payment', -- wacht op betaling bij Mollie
  'paid',            -- betaald, nog niet gestart
  'preparing',       -- op de grill
  'ready',           -- klaar om op te halen
  'completed',       -- opgehaald
  'cancelled',       -- geannuleerd (door klant bij Mollie of door beheer)
  'failed'           -- betaling mislukt of verlopen
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  customer_name text not null check (length(customer_name) between 1 and 80),
  phone text not null check (length(phone) between 6 and 20),
  email text check (email is null or length(email) <= 120),
  pickup_time text not null check (length(pickup_time) <= 20),
  note text not null default '' check (length(note) <= 300),
  total_cents integer not null check (total_cents > 0),
  status public.order_status not null default 'pending_payment',
  mollie_payment_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_created_at_idx on public.orders (created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  name text not null,
  flavour text not null default '',
  unit_price_cents integer not null check (unit_price_cents >= 0),
  qty integer not null check (qty between 1 and 50)
);

create index order_items_order_id_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "admins read orders" on public.orders
  for select to authenticated using (public.is_admin());

create policy "admins update orders" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admins read order items" on public.order_items
  for select to authenticated using (public.is_admin());

-- Beheerders mogen alleen de status wijzigen, niet bedragen of klantgegevens.
revoke update on public.orders from authenticated;
grant update (status) on public.orders to authenticated;

-- ---------------------------------------------------------------------------
-- updated_at bijhouden
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger menu_items_touch before update on public.menu_items
  for each row execute function public.touch_updated_at();

create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- Nieuwe bestellingen live tonen op de beheerpagina.
alter publication supabase_realtime add table public.orders;
