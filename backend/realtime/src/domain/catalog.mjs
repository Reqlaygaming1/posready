export async function categories(pool) {
  const { rows } = await pool.query(
    "select id, name, sort from product_categories where is_active=true order by sort, name"
  );
  return rows;
}

export async function catalogProducts(pool, { category = null, mode = "all", limit = 200 } = {}) {
  const lim = Math.min(200, Math.max(1, Number(limit)));
  const m = String(mode ?? "all").toLowerCase();

  if (m === "favorites") {
    const q = category
      ? `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from favorite_products f
        join products p on p.id = f.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true and c.name = $1
        order by f.sort, p.sort, p.name
        limit $2
      `
      : `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from favorite_products f
        join products p on p.id = f.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true
        order by f.sort, c.sort, p.sort, p.name
        limit $1
      `;
    const params = category ? [category, lim] : [lim];
    const { rows } = await pool.query(q, params);
    return rows;
  }

  if (m === "top") {
    const q = category
      ? `
        with sold as (
          select tl.product_id, coalesce(sum(tl.qty),0) as qty
          from ticket_lines tl
          where tl.product_id is not null
          group by tl.product_id
        )
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category,
               s.qty
        from sold s
        join products p on p.id = s.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true and c.name = $1
        order by s.qty desc, p.sort, p.name
        limit $2
      `
      : `
        with sold as (
          select tl.product_id, coalesce(sum(tl.qty),0) as qty
          from ticket_lines tl
          where tl.product_id is not null
          group by tl.product_id
        )
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category,
               s.qty
        from sold s
        join products p on p.id = s.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true
        order by s.qty desc, c.sort, p.sort, p.name
        limit $1
      `;
    const params = category ? [category, lim] : [lim];
    const { rows } = await pool.query(q, params);
    return rows;
  }

  const q = category
    ? `
      select p.id, p.name, p.price, p.color, p.has_options, p.sort,
             c.name as category
      from products p
      join product_categories c on c.id = p.category_id
      where p.is_active=true and c.is_active=true and c.name = $1
      order by c.sort, p.sort, p.name
      limit $2
    `
    : `
      select p.id, p.name, p.price, p.color, p.has_options, p.sort,
             c.name as category
      from products p
      join product_categories c on c.id = p.category_id
      where p.is_active=true and c.is_active=true
      order by c.sort, p.sort, p.name
      limit $1
    `;
  const params = category ? [category, lim] : [lim];
  const { rows } = await pool.query(q, params);
  return rows;
}
