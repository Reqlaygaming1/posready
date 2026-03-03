create table if not exists tables (
  id            int primary key,
  area          text not null default 'Restaurant',
  status        text not null default 'idle', -- idle | active | warning | danger | info | dim
  guests        int,
  opened_at     timestamptz,
  total_amount  numeric(10,2) not null default 0,
  updated_at    timestamptz not null default now()
);
