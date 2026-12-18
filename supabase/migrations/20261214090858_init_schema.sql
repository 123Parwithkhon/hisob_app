-- ===== ПРОФИЛИ =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== КАТЕГОРИИ =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  type text not null check (type in ('income','expense')),
  icon text not null default 'tag',
  created_at timestamptz not null default now()
);

-- ===== ТРАНЗАКЦИИ =====
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('income','expense')),
  status text not null default 'actual' check (status in ('planned','actual')),
  planned_date date,
  actual_date date,
  title text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.transactions (user_id, actual_date);
create index on public.transactions (category_id);

-- ===== ПОВТОРЯЮЩИЕСЯ =====
create table public.recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  wallet_id uuid references public.wallets(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  amount numeric(14,2) not null,
  type text not null check (type in ('income','expense')),
  frequency text not null check (frequency in ('weekly','monthly','yearly')),
  next_date date not null,
  title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ===== ДОЛГИ =====
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  counterparty_name text not null,
  type text not null check (type in ('i_owe','owed_to_me')),
  principal_amount numeric(14,2) not null check (principal_amount > 0),
  interest_rate numeric(5,2) not null default 0,
  interest_period text not null default 'year' check (interest_period in ('month','year')),
  start_date date not null default current_date,
  due_date date,
  status text not null default 'active' check (status in ('active','partial','paid')),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

-- ===== БЮДЖЕТЫ =====
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  limit_amount numeric(14,2) not null check (limit_amount > 0),
  period text not null default 'monthly' check (period in ('monthly','weekly','custom')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, category_id)
);

-- ===== ЦЕЛИ =====
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0,
  linked_wallet_id uuid references public.wallets(id) on delete set null,
  target_date date,
  status text not null default 'active' check (status in ('active','completed','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  contribution_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

-- ===== RLS ДЛЯ ВСЕХ ТАБЛИЦ С user_id =====
do $$
declare t text;
begin
  foreach t in array array['categories','transactions','recurring','debts',
    'debt_payments','budgets','goals','goal_contributions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t || '_own', t);
  end loop;
end $$;

-- ===== ТРИГГЕР: баланс кошелька из фактических транзакций =====
create function public.tx_delta(t text, s text, a numeric) returns numeric
language sql immutable as $$
  select case when s <> 'actual' then 0 when t = 'income' then a else -a end
$$;

create function public.sync_wallet_balance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    update wallets set balance = balance - tx_delta(old.type, old.status, old.amount)
    where id = old.wallet_id and user_id = old.user_id;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    update wallets set balance = balance + tx_delta(new.type, new.status, new.amount)
    where id = new.wallet_id and user_id = new.user_id;
  end if;
  return null;
end $$;
create trigger trg_sync_wallet after insert or update or delete on public.transactions
  for each row execute function public.sync_wallet_balance();

-- ===== ТРИГГЕР: current_amount цели из взносов =====
create function public.sync_goal_amount() returns trigger
language plpgsql security definer set search_path = public as $$
declare gid uuid := coalesce(new.goal_id, old.goal_id);
begin
  update goals g set
    current_amount = coalesce((select sum(amount) from goal_contributions where goal_id = gid), 0),
    updated_at = now()
  where g.id = gid;
  update goals set status = 'completed'
  where id = gid and current_amount >= target_amount and status = 'active';
  return null;
end $$;
create trigger trg_sync_goal after insert or update or delete on public.goal_contributions
  for each row execute function public.sync_goal_amount();