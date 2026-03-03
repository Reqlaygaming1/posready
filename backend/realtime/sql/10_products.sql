create table if not exists products (
  id           bigserial primary key,
  category_id  bigint not null references product_categories(id) on delete restrict,
  name         text not null,
  price        numeric(10,2) not null default 0,
  vat_rate_id  smallint references vat_rates(id) on delete set null,
  color        text not null default 'mint',   -- mint | pink | lavender | steel (UI)
  has_options  boolean not null default false,
  is_active    boolean not null default true,
  sort         int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists idx_products_category on products(category_id);
create index if not exists idx_products_active on products(is_active);

create or replace function set_products_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_products_updated_at on products;
create trigger trg_products_updated_at
before update on products
for each row execute function set_products_updated_at();
