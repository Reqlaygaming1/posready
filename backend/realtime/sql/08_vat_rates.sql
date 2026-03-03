-- VAT rates (Belgium typical)
create table if not exists vat_rates (
  id        smallserial primary key,
  name      text not null,
  rate      numeric(6,4) not null -- e.g. 0.21
);

create unique index if not exists ux_vat_rates_name on vat_rates(name);
