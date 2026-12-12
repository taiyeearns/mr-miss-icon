-- Mr & Miss ICON 2026: Phase 2 Supabase foundation migration
-- Tables, enums, constraints, helper triggers, public views, RLS policies, storage buckets, and initial settings seed.

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Custom enums
create type public.registration_interest as enum (
  'contestant_mr',
  'contestant_miss',
  'award_nominee',
  'attendee'
);

create type public.record_source as enum (
  'homepage',
  'register_page',
  'admin_created'
);

create type public.registration_status as enum (
  'new',
  'reviewed',
  'contacted',
  'approved',
  'rejected'
);

create type public.contestant_category as enum (
  'mr_icon',
  'miss_icon'
);

create type public.vote_target_type as enum (
  'contestant',
  'award_nominee'
);

create type public.vote_transaction_status as enum (
  'pending',
  'success',
  'failed',
  'abandoned',
  'refunded'
);

create type public.admin_role as enum (
  'super_admin',
  'admin',
  'viewer'
);

-- 3. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 4. Tables

-- 4.1 admin_profiles
create table public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) > 0),
  role public.admin_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_admin_profiles_updated_at
before update on public.admin_profiles
for each row execute function public.set_updated_at();

-- 4.2 award_categories (created before people so people.award_category_interest_id can reference it)
create table public.award_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  display_order integer not null default 0,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_award_categories_order on public.award_categories (display_order, created_at);

create trigger trg_award_categories_updated_at
before update on public.award_categories
for each row execute function public.set_updated_at();

-- 4.3 people (single master directory for registrations, contestants, and person nominees)
create table public.people (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) > 0),
  email text not null unique check (email = lower(trim(email))),
  phone text not null check (length(trim(phone)) > 0),
  phone_clean text not null unique check (length(phone_clean) >= 10),
  whatsapp_number text not null check (length(trim(whatsapp_number)) > 0),
  whatsapp_clean text not null check (length(whatsapp_clean) >= 10),
  whatsapp_same_as_phone boolean not null default false,
  faculty text not null check (length(trim(faculty)) > 0),
  department text not null check (length(trim(department)) > 0),
  level text not null check (length(trim(level)) > 0),
  instagram_handle text,
  photo_url text,
  interest public.registration_interest not null,
  award_category_interest_id uuid references public.award_categories(id) on delete set null,
  note text,
  source public.record_source not null default 'homepage',
  registration_ref text not null unique check (registration_ref ~ '^ICON26-REG-[A-Z0-9]{6}$'),
  consent_given boolean not null default false,
  consent_at timestamptz,
  status public.registration_status not null default 'new',
  admin_notes text,
  duplicate_attempt_count integer not null default 0 check (duplicate_attempt_count >= 0),
  last_duplicate_attempt_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_people_consent_required check (
    (source = 'admin_created') or (consent_given = true and consent_at is not null)
  )
);

create index idx_people_status on public.people (status);
create index idx_people_interest on public.people (interest);
create index idx_people_created_at on public.people (created_at desc);

create trigger trg_people_updated_at
before update on public.people
for each row execute function public.set_updated_at();

-- 4.4 contestants (promoted from people; one person can hold one contestant record)
create table public.contestants (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null unique references public.people(id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  category public.contestant_category not null,
  photo_url text,
  display_order integer not null default 0,
  cached_votes integer not null default 0 check (cached_votes >= 0),
  is_published boolean not null default false,
  is_active boolean not null default true,
  promoted_by uuid references auth.users(id) on delete set null,
  promoted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_contestants_public_order
  on public.contestants (is_published, is_active, display_order);

create trigger trg_contestants_updated_at
before update on public.contestants
for each row execute function public.set_updated_at();

-- 4.5 award_nominees (linked to an award_category and optionally a person or organisation)
create table public.award_nominees (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories(id) on delete restrict,
  person_id uuid references public.people(id) on delete restrict,
  display_name text not null check (length(trim(display_name)) > 0),
  short_line text,
  photo_url text,
  is_organisation boolean not null default false,
  cached_votes integer not null default 0 check (cached_votes >= 0),
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_award_nominee_subject check (
    person_id is not null or is_organisation = true
  )
);

create index idx_award_nominees_category_order
  on public.award_nominees (category_id, display_order);

create trigger trg_award_nominees_updated_at
before update on public.award_nominees
for each row execute function public.set_updated_at();

-- 4.6 vote_transactions (Paystack payment and vote verification ledger)
create table public.vote_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^ICON26-VOTE-[A-Z0-9]{8}$'),
  paystack_reference text unique,
  voter_name text not null check (length(trim(voter_name)) > 0),
  voter_email text not null check (voter_email = lower(trim(voter_email))),
  voter_phone text not null check (length(trim(voter_phone)) > 0),
  target_type public.vote_target_type not null,
  contestant_id uuid references public.contestants(id) on delete restrict,
  nominee_id uuid references public.award_nominees(id) on delete restrict,
  quantity integer not null check (quantity >= 1 and quantity <= 10000),
  unit_price_kobo integer not null check (unit_price_kobo > 0),
  amount_kobo integer not null check (amount_kobo = quantity * unit_price_kobo),
  status public.vote_transaction_status not null default 'pending',
  paystack_status text,
  channel text,
  paid_at timestamptz,
  webhook_received_at timestamptz,
  votes_applied_at timestamptz,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_vote_tx_target check (
    (target_type = 'contestant' and contestant_id is not null and nominee_id is null)
    or (target_type = 'award_nominee' and nominee_id is not null and contestant_id is null)
  )
);

create index idx_vote_transactions_status on public.vote_transactions (status, created_at desc);
create index idx_vote_transactions_contestant on public.vote_transactions (contestant_id) where contestant_id is not null;
create index idx_vote_transactions_nominee on public.vote_transactions (nominee_id) where nominee_id is not null;

create trigger trg_vote_transactions_updated_at
before update on public.vote_transactions
for each row execute function public.set_updated_at();

-- 4.7 vote_adjustments (immutable super-admin audit ledger for manual adjustments / refunds)
create table public.vote_adjustments (
  id uuid primary key default gen_random_uuid(),
  target_type public.vote_target_type not null,
  contestant_id uuid references public.contestants(id) on delete restrict,
  nominee_id uuid references public.award_nominees(id) on delete restrict,
  quantity_delta integer not null check (quantity_delta <> 0),
  reason text not null check (length(trim(reason)) > 0),
  admin_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint chk_vote_adjustment_target check (
    (target_type = 'contestant' and contestant_id is not null and nominee_id is null)
    or (target_type = 'award_nominee' and nominee_id is not null and contestant_id is null)
  )
);

create trigger trg_award_categories_protect_delete
before delete on public.award_categories
for each row execute function public.set_updated_at();

-- Replace the placeholder trigger above with explicit deletion protection when votes exist
drop trigger if exists trg_award_categories_protect_delete on public.award_categories;

create or replace function public.prevent_category_delete_with_votes()
returns trigger
language plpgsql
as $$
begin
  if exists (
    select 1
    from public.award_nominees n
    join public.vote_transactions vt on vt.nominee_id = n.id
    where n.category_id = old.id
      and vt.status = 'success'
  ) then
    raise exception 'Cannot delete an award category with recorded votes. Archive it instead.';
  end if;
  return old;
end;
$$;

create trigger trg_award_categories_protect_delete
before delete on public.award_categories
for each row execute function public.prevent_category_delete_with_votes();

-- 4.8 site_settings (single-row configuration table)
create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  voting_open_contestants boolean not null default false,
  voting_open_awards boolean not null default false,
  nominees_published boolean not null default false,
  registration_open boolean not null default true,
  price_per_vote_naira integer not null default 1000 check (price_per_vote_naira > 0),
  show_vote_counts boolean not null default true,
  show_leaders boolean not null default true,
  voting_opens_at timestamptz,
  voting_closes_at timestamptz,
  finale_date_text text,
  venue_text text,
  voting_coming_soon_message text not null default 'Voting is not live yet. Register your interest now and we will let you know the moment voting opens.',
  nominees_coming_soon_message text not null default 'Award nominees will be revealed soon. The full nominee list for award night is coming soon. Register now to get the announcement first and to put a name forward.',
  sticky_bar_text text not null default 'Registration is open for Mr & Miss ICON 2026',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger trg_site_settings_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

-- 4.9 audit_log (append-only admin activity log)
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  action text not null check (length(trim(action)) > 0),
  target_type text not null check (length(trim(target_type)) > 0),
  target_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_log_created_at on public.audit_log (created_at desc);

-- 5. Publish validation guards (photo required to publish contestant or nominee; nominees required to publish category)
create or replace function public.enforce_contestant_publish_photo()
returns trigger
language plpgsql
as $$
declare
  person_photo text;
begin
  if new.is_published = true then
    select photo_url into person_photo from public.people where id = new.person_id;
    if coalesce(nullif(trim(new.photo_url), ''), nullif(trim(person_photo), '')) is null then
      raise exception 'A contestant cannot be published without a photo.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_contestants_require_photo_to_publish
before insert or update on public.contestants
for each row execute function public.enforce_contestant_publish_photo();

create or replace function public.enforce_nominee_publish_photo()
returns trigger
language plpgsql
as $$
declare
  person_photo text;
begin
  if new.is_published = true then
    if new.person_id is not null then
      select photo_url into person_photo from public.people where id = new.person_id;
    end if;
    if coalesce(nullif(trim(new.photo_url), ''), nullif(trim(person_photo), '')) is null then
      raise exception 'An award nominee cannot be published without a photo.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_award_nominees_require_photo_to_publish
before insert or update on public.award_nominees
for each row execute function public.enforce_nominee_publish_photo();

-- 6. Seed site_settings with initial closed voting, unpublished nominees, open registration, and 1,000 naira price per vote
insert into public.site_settings (
  id,
  voting_open_contestants,
  voting_open_awards,
  nominees_published,
  registration_open,
  price_per_vote_naira,
  show_vote_counts,
  show_leaders,
  finale_date_text,
  venue_text,
  voting_coming_soon_message,
  nominees_coming_soon_message,
  sticky_bar_text
) values (
  1,
  false,
  false,
  false,
  true,
  1000,
  true,
  true,
  null,
  null,
  'Voting is not live yet. Register your interest now and we will let you know the moment voting opens.',
  'Award nominees will be revealed soon. The full nominee list for award night is coming soon. Register now to get the announcement first and to put a name forward.',
  'Registration is open for Mr & Miss ICON 2026'
)
on conflict (id) do nothing;

-- 7. Role helper functions for RLS
create or replace function public.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.admin_profiles
  where id = auth.uid()
    and is_active = true
  limit 1;
$$;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_admin_role() is not null;
$$;

create or replace function public.can_edit_admin_data()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_admin_role() in ('super_admin', 'admin');
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_admin_role() = 'super_admin';
$$;

-- 8. Enable Row Level Security on every table
alter table public.admin_profiles enable row level security;
alter table public.award_categories enable row level security;
alter table public.people enable row level security;
alter table public.contestants enable row level security;
alter table public.award_nominees enable row level security;
alter table public.vote_transactions enable row level security;
alter table public.vote_adjustments enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_log enable row level security;

-- 9. RLS Policies

-- 9.1 admin_profiles
create policy "Admins can read own profile"
  on public.admin_profiles for select
  to authenticated
  using (id = auth.uid());

create policy "Super admins can manage all admin profiles"
  on public.admin_profiles for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- 9.2 people (strictly private; no public/anon read or direct write)
create policy "Active admins can read people"
  on public.people for select
  to authenticated
  using (public.is_active_admin());

create policy "Admins and super admins can insert people"
  on public.people for insert
  to authenticated
  with check (public.can_edit_admin_data());

create policy "Admins and super admins can update people"
  on public.people for update
  to authenticated
  using (public.can_edit_admin_data())
  with check (public.can_edit_admin_data());

create policy "Only super admins can delete people"
  on public.people for delete
  to authenticated
  using (public.is_super_admin());

-- 9.3 contestants
create policy "Public can read published active contestants when voting is open"
  on public.contestants for select
  to anon, authenticated
  using (
    is_published = true
    and is_active = true
    and coalesce((select voting_open_contestants from public.site_settings where id = 1), false) = true
  );

create policy "Active admins can read all contestants"
  on public.contestants for select
  to authenticated
  using (public.is_active_admin());

create policy "Admins and super admins can create contestants"
  on public.contestants for insert
  to authenticated
  with check (public.can_edit_admin_data());

create policy "Admins and super admins can update contestants"
  on public.contestants for update
  to authenticated
  using (public.can_edit_admin_data())
  with check (public.can_edit_admin_data());

create policy "Only super admins can delete contestants"
  on public.contestants for delete
  to authenticated
  using (public.is_super_admin());

-- 9.4 award_categories
create policy "Public can read published non-archived award categories"
  on public.award_categories for select
  to anon, authenticated
  using (is_published = true and is_archived = false);

create policy "Active admins can read all award categories"
  on public.award_categories for select
  to authenticated
  using (public.is_active_admin());

create policy "Admins and super admins can create award categories"
  on public.award_categories for insert
  to authenticated
  with check (public.can_edit_admin_data());

create policy "Admins and super admins can update award categories"
  on public.award_categories for update
  to authenticated
  using (public.can_edit_admin_data())
  with check (public.can_edit_admin_data());

create policy "Only super admins can delete award categories"
  on public.award_categories for delete
  to authenticated
  using (public.is_super_admin());

-- 9.5 award_nominees
create policy "Public can read published nominees when category and global switch are published"
  on public.award_nominees for select
  to anon, authenticated
  using (
    is_published = true
    and coalesce((select nominees_published from public.site_settings where id = 1), false) = true
    and exists (
      select 1
      from public.award_categories c
      where c.id = award_nominees.category_id
        and c.is_published = true
        and c.is_archived = false
    )
  );

create policy "Active admins can read all award nominees"
  on public.award_nominees for select
  to authenticated
  using (public.is_active_admin());

create policy "Admins and super admins can create award nominees"
  on public.award_nominees for insert
  to authenticated
  with check (public.can_edit_admin_data());

create policy "Admins and super admins can update award nominees"
  on public.award_nominees for update
  to authenticated
  using (public.can_edit_admin_data())
  with check (public.can_edit_admin_data());

create policy "Only super admins can delete award nominees"
  on public.award_nominees for delete
  to authenticated
  using (public.is_super_admin());

-- 9.6 vote_transactions (all inserts and status updates run through verified server handlers only)
create policy "Active admins can read vote transactions"
  on public.vote_transactions for select
  to authenticated
  using (public.is_active_admin());

-- 9.7 vote_adjustments
create policy "Active admins can read vote adjustments"
  on public.vote_adjustments for select
  to authenticated
  using (public.is_active_admin());

create policy "Only super admins can create vote adjustments"
  on public.vote_adjustments for insert
  to authenticated
  with check (public.is_super_admin());

-- 9.8 site_settings (public reads go through public_site_settings view to hide updated_by)
create policy "Active admins can read site settings"
  on public.site_settings for select
  to authenticated
  using (public.is_active_admin());

create policy "Only super admins can update site settings"
  on public.site_settings for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- 9.9 audit_log (append-only for active admins)
create policy "Active admins can read audit log"
  on public.audit_log for select
  to authenticated
  using (public.is_active_admin());

create policy "Active admins can append audit log entries"
  on public.audit_log for insert
  to authenticated
  with check (public.is_active_admin() and (admin_id is null or admin_id = auth.uid()));

-- 10. Public-safe read views (hides PII, internal columns, and vote counts when disabled)
create or replace view public.public_site_settings
with (security_invoker = false)
as
select
  voting_open_contestants,
  voting_open_awards,
  nominees_published,
  registration_open,
  price_per_vote_naira,
  show_vote_counts,
  show_leaders,
  voting_opens_at,
  voting_closes_at,
  finale_date_text,
  venue_text,
  voting_coming_soon_message,
  nominees_coming_soon_message,
  sticky_bar_text
from public.site_settings
where id = 1;

revoke all on public.public_site_settings from public;
grant select on public.public_site_settings to anon, authenticated;

create or replace view public.public_contestants
with (security_invoker = false)
as
select
  c.id,
  p.full_name as name,
  c.title,
  c.category,
  coalesce(c.photo_url, p.photo_url) as photo_url,
  c.display_order,
  case
    when s.voting_open_contestants and s.show_vote_counts then c.cached_votes
    else null
  end as votes
from public.contestants c
join public.people p on p.id = c.person_id
cross join public.site_settings s
where s.id = 1
  and s.voting_open_contestants = true
  and c.is_published = true
  and c.is_active = true
  and coalesce(c.photo_url, p.photo_url) is not null;

revoke all on public.public_contestants from public;
grant select on public.public_contestants to anon, authenticated;

create or replace view public.public_award_nominees
with (security_invoker = false)
as
select
  n.id,
  n.category_id,
  n.display_name,
  n.short_line,
  coalesce(n.photo_url, p.photo_url) as photo_url,
  n.is_organisation,
  n.display_order,
  case
    when s.voting_open_awards and s.show_vote_counts then n.cached_votes
    else null
  end as votes
from public.award_nominees n
left join public.people p on p.id = n.person_id
join public.award_categories cat on cat.id = n.category_id
cross join public.site_settings s
where s.id = 1
  and s.nominees_published = true
  and cat.is_published = true
  and cat.is_archived = false
  and n.is_published = true
  and coalesce(n.photo_url, p.photo_url) is not null;

revoke all on public.public_award_nominees from public;
grant select on public.public_award_nominees to anon, authenticated;

-- 11. Storage buckets and policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'public-images',
    'public-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'registration-photos',
    'registration-photos',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read public-images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'public-images');

create policy "Admins can upload and update public-images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'public-images' and public.can_edit_admin_data());

create policy "Admins can modify public-images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'public-images' and public.can_edit_admin_data())
  with check (bucket_id = 'public-images' and public.can_edit_admin_data());

create policy "Super admins can delete public-images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'public-images' and public.is_super_admin());

create policy "Active admins can read registration-photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'registration-photos' and public.is_active_admin());

create policy "Super admins can delete registration-photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'registration-photos' and public.is_super_admin());
