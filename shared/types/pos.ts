export type TableStatus = "idle" | "active" | "warning" | "danger";

export type CatalogCategory = {
  id: number;
  name: string;
  sort: number;
};

export type CatalogProduct = {
  id: number;
  name: string;
  price: number;
  color: "mint" | "pink" | "lavender" | "steel";
  has_options: boolean;
  sort: number;
  category: string;
};

export type Ticket = {
  id: number;
  table_id: number;
  guests: number | null;
  opened_at: string;
  status: "open" | "closed" | "void";
};

export type TicketLine = {
  id: number;
  product_id: number | null;
  product_name: string;
  qty: number;
  unit_price: number;
  note?: string | null;
};
