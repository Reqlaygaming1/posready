export async function listFavorites(pool) {
  const { rows } = await pool.query(`
    select p.id, p.name, p.price, p.color, p.has_options, p.sort,
           c.name as category
    from favorite_products f
    join products p on p.id = f.product_id
    join product_categories c on c.id = p.category_id
    order by f.sort, c.sort, p.sort, p.name
  `);
  return rows;
}

export async function toggleFavorite(pool, productId) {
  const { rowCount } = await pool.query("delete from favorite_products where product_id=$1", [productId]);
  if (rowCount === 0) {
    await pool.query("insert into favorite_products (product_id, sort) values ($1, 0) on conflict do nothing", [productId]);
    return true;
  }
  return false;
}
