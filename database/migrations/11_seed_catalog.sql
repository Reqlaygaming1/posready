-- Seed VAT
insert into vat_rates (name, rate) values
  ('Food 12%', 0.12),
  ('Drinks 21%', 0.21),
  ('Takeaway 6%', 0.06)
on conflict (name) do nothing;

-- Seed Categories (match UI tabs)
insert into product_categories (name, sort) values
  ('Dranken', 10),
  ('Voorgerecht', 20),
  ('Hoofdgerecht', 30),
  ('Dessert', 40),
  ('Diversen', 50)
on conflict (name) do nothing;

-- Seed Products
with c as (
  select id, name from product_categories
),
p as (
  select * from (values
    ('Dranken','Jupiler', 3.00, 'mint', true, 10, 'Drinks 21%'),
    ('Dranken','Duvel', 4.50, 'lavender', true, 20, 'Drinks 21%'),
    ('Dranken','Merlot', 5.50, 'steel', true, 30, 'Drinks 21%'),
    ('Dranken','Coca Cola', 3.20, 'pink', false, 40, 'Drinks 21%'),
    ('Voorgerecht','Soep van de dag', 7.00, 'steel', true, 10, 'Food 12%'),
    ('Voorgerecht','Carpaccio', 14.50, 'mint', true, 20, 'Food 12%'),
    ('Hoofdgerecht','Steak', 26.00, 'pink', true, 10, 'Food 12%'),
    ('Hoofdgerecht','Steak Frites', 28.00, 'pink', true, 20, 'Food 12%'),
    ('Hoofdgerecht','Vispannetje', 21.00, 'mint', true, 30, 'Food 12%'),
    ('Hoofdgerecht','Lasagne', 19.00, 'pink', true, 40, 'Food 12%'),
    ('Dessert','Dame Blanche', 8.50, 'lavender', false, 10, 'Food 12%'),
    ('Dessert','Tiramisu', 9.00, 'mint', false, 20, 'Food 12%'),
    ('Diversen','Koffie', 3.10, 'steel', false, 10, 'Drinks 21%')
  ) as t(cat, name, price, color, has_options, sort, vat_name)
)
insert into products (category_id, name, price, vat_rate_id, color, has_options, sort)
select c.id, p.name, p.price, vr.id, p.color, p.has_options, p.sort
from c
join p on p.cat = c.name
join vat_rates vr on vr.name = p.vat_name
on conflict do nothing;
