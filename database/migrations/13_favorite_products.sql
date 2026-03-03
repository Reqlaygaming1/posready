-- Simple favorites list (global for now). Later: per user/device.
create table if not exists favorite_products (
  product_id bigint primary key references products(id) on delete cascade,
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
