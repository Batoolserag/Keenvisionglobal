-- Run once in Supabase: SQL Editor -> New query -> paste -> Run
create table if not exists public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null,
  contact     text not null,
  message     text,
  language    text not null default 'en' check (language in ('en','ar')),
  source      text,
  status      text not null default 'new' check (status in ('new','contacted','booked','closed'))
);

-- Lock the table down: with RLS on and no policies, the public (anon) key
-- cannot read or write it. Only the server function, using the service role key, can.
alter table public.enquiries enable row level security;

-- Bookings created through the site. Demo bookings are flagged so they are never counted as revenue.
create table if not exists public.bookings (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  reference           text not null unique,
  kind                text not null check (kind in ('flight','hotel','package')),
  status              text not null default 'confirmed' check (status in ('pending','confirmed','cancelled','completed')),
  is_demo             boolean not null default true,
  environment         text not null check (environment in ('test','live')),
  customer_email      text not null,
  customer_phone      text,
  total_amount        numeric(12,2) not null,
  currency            char(3) not null,
  supplier            text,
  supplier_order_id   text,
  supplier_reference  text,
  details             jsonb not null default '{}'::jsonb
);
alter table public.bookings enable row level security;

-- Holiday packages table and sample rows: see packages-seed.sql (run it after this file).

-- Visa enquiries. These are requests for an adviser to review. They are not applications and
-- nothing is submitted to any government or embassy system from here.
create table if not exists public.visa_enquiries (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  reference        text not null unique,
  nationality      char(2) not null,
  destination      char(2) not null,
  visa_type        text not null check (visa_type in ('tourist','business','family_visit','transit','student','other')),
  travel_date      date not null,
  applicant_count  smallint not null check (applicant_count between 1 and 9),
  applicants       jsonb not null default '[]'::jsonb,
  contact_email    text not null,
  contact_phone    text not null,
  notes            text,
  status           text not null default 'new' check (status in ('new','in_review','awaiting_documents','submitted_by_applicant','closed'))
);
alter table public.visa_enquiries enable row level security;


-- Holiday packages and tours. Created here so this file works on its own.
create table if not exists public.packages (
  id                 text primary key,
  title              text not null,
  destination        text not null,
  country            text not null,
  description        text not null,
  duration_nights    int not null check (duration_nights > 0),
  hotel_stars        smallint check (hotel_stars between 0 and 5),
  departure_city     text not null,
  price_per_person   numeric(12,2) not null check (price_per_person >= 0),
  currency           char(3) not null default 'SAR',
  date_mode          text not null check (date_mode in ('fixed','flexible')),
  available_from     date not null,
  available_to       date not null,
  status             text not null default 'available' check (status in ('available','sold_out','hidden')),
  included           text[] not null default '{}',
  excluded           text[] not null default '{}',
  image_url          text,
  is_illustrative    boolean not null default true,
  created_at         timestamptz not null default now()
);
alter table public.packages enable row level security;

-- Packages: holiday packages versus tours, and a display label for the length (for example "3 hours").
alter table public.packages add column if not exists category text not null default 'package' check (category in ('package','tour'));
alter table public.packages add column if not exists duration_label text;

-- Tours have no hotel, so they may have 0 stars.
alter table public.packages drop constraint if exists packages_hotel_stars_check;
alter table public.packages add constraint packages_hotel_stars_check check (hotel_stars between 0 and 5);

-- Cancellation and refund wording shown on each package before booking.
alter table public.packages add column if not exists cancellation_policy text;

-- Arabic versions of package text. Safe to re-run.
alter table public.packages add column if not exists title_ar text;
alter table public.packages add column if not exists destination_ar text;
alter table public.packages add column if not exists country_ar text;
alter table public.packages add column if not exists description_ar text;
alter table public.packages add column if not exists duration_label_ar text;
alter table public.packages add column if not exists included_ar text[] not null default '{}';
alter table public.packages add column if not exists excluded_ar text[] not null default '{}';
