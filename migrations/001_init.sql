create table guests (
  id text primary key,
  display_name text not null,
  name_key text not null unique,
  self_story text not null,
  gift_story text not null,
  created_at timestamptz not null default now()
);

create table assignments (
  recipient_id text primary key references guests (id) on delete cascade,
  gift_guest_id text not null unique references guests (id) on delete cascade,
  score double precision not null,
  constraint assignments_not_self check (recipient_id <> gift_guest_id)
);

create table admin_sessions (
  token_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table admin_attempts (
  bucket text primary key,
  failures integer not null default 0,
  locked_until timestamptz
);

create table app_settings (
  id integer primary key,
  session_secret text,
  reveal_givers boolean not null default false,
  drawn_at timestamptz,
  constraint app_settings_singleton check (id = 1)
);

insert into app_settings (id) values (1);
