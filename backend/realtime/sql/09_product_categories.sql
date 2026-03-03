create table if not exists product_categories (
  id        bigserial primary key,
  name      text not null,
  sort      int not null default 0,
  is_active boolean not null default true
);

create unique index if not exists ux_product_categories_name on product_categories(name);
