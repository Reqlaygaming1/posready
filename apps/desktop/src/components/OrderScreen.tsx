import React, { useEffect, useMemo, useState } from "react";
import "./orderscreen.css";
import { socket } from "../realtime/socket";

type Category = "Dranken" | "Voorgerecht" | "Hoofdgerecht" | "Dessert" | "Diversen";

type Product = {
  id: string;
  name: string;
  price: number;
  color: "mint" | "pink" | "lavender" | "steel";
  hasOptions?: boolean;
  category: Category;
};

type Line = {
  id: string;
  name: string;
  price: number;
  qty: number;
  group?: string;
  noteLines?: string[];
};

type Ticket = {
  id: number;
  table_id: number;
  guests: number | null;
  opened_at: string;
  total_amount: number;
};

type TicketLineRow = {
  id: number;
  product_name: string;
  qty: number;
  unit_price: string | number;
};

export default function OrderScreen(props: { tableId: number; onGoTables?: () => void }) {
  const [activeCat, setActiveCat] = useState<Category>("Dranken");
  const [search, setSearch] = useState("");
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [lines, setLines] = useState<Line[]>([]);

  const products = useMemo<Product[]>(() => ([
    { id: "p1", name: "Jupiler", price: 3.0, color: "mint", hasOptions: true, category: "Dranken" },
    { id: "p2", name: "Duvel", price: 4.5, color: "lavender", hasOptions: true, category: "Dranken" },
    { id: "p3", name: "Merlot", price: 5.5, color: "steel", hasOptions: true, category: "Dranken" },

    { id: "p4", name: "Steak", price: 26, color: "pink", hasOptions: true, category: "Hoofdgerecht" },
    { id: "p5", name: "Steak Frites", price: 28, color: "pink", hasOptions: true, category: "Hoofdgerecht" },
    { id: "p6", name: "Vispannetje", price: 21, color: "mint", hasOptions: true, category: "Hoofdgerecht" },

    { id: "p7", name: "Gegrilde kip", price: 18.4, color: "steel", hasOptions: true, category: "Hoofdgerecht" },
    { id: "p8", name: "Vegetarische", price: 17.5, color: "steel", hasOptions: true, category: "Hoofdgerecht" },
    { id: "p9", name: "Lasagne", price: 19, color: "pink", hasOptions: true, category: "Hoofdgerecht" },

    { id: "p10", name: "Dame Blanche", price: 8.5, color: "lavender", hasOptions: false, category: "Dessert" },
    { id: "p11", name: "Tiramisu", price: 9.0, color: "mint", hasOptions: false, category: "Dessert" },
    { id: "p12", name: "Soep van de dag", price: 7.0, color: "steel", hasOptions: true, category: "Voorgerecht" }
  ]), []);

  const visibleProducts = products
    .filter(p => p.category === activeCat)
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  async function fetchTicket() {
    const res = await fetch(`http://localhost:4000/ticket/by-table?table_id=${encodeURIComponent(String(props.tableId))}`);
    const json = await res.json();
    if (!json?.ok) return;

    const t: Ticket = json.ticket;
    const l: TicketLineRow[] = json.lines ?? [];

    setTicket(t ?? null);
    setLines(l.map(r => ({
      id: String(r.id),
      name: r.product_name,
      price: Number(r.unit_price),
      qty: Number(r.qty)
    })));
  }

  useEffect(() => {
    fetchTicket().catch(() => {});
  }, [props.tableId]);

  useEffect(() => {
    socket.emit("join", { venueId: "default" });

    const onEvent = (evt: any) => {
      if (evt?.type !== "ticket.summary") return;
      if (Number(evt.table_id) !== Number(props.tableId)) return;
      fetchTicket().catch(() => {});
    };

    socket.on("pos:event", onEvent);
    return () => {
      socket.off("pos:event", onEvent);
    };
  }, [props.tableId]);

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const vat = 0; // later: BTW per productgroep
  const total = Math.round((subtotal + vat) * 100) / 100;

  async function addProduct(p: Product) {
    await fetch("http://localhost:4000/ticket/add-line", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table_id: props.tableId,
        product_name: p.name,
        qty: 1,
        unit_price: p.price
      })
    });
    // optimistic refresh (and realtime will also update)
    fetchTicket().catch(() => {});
  }

  const minutesOpen = ticket?.opened_at ? minutesSince(ticket.opened_at) : null;

  return (
    <div className="pos-root" style={{ paddingTop: 54 /* topbar height */ }}>
      {/* LEFT SIDEBAR */}
      <aside className="pos-sidebar">
        <div className="brand">
          {/* Logo placeholder: vervang door <img src="/logo.png" className="logo" /> */}
          <div className="brandMark" aria-hidden="true" />
          <div className="brandText">POSREADY</div>
        </div>

        <nav className="sideNav">
          <SideItem icon="⌂" label="Tafelplan" onClick={props.onGoTables} />
          <SideItem icon="✉" label={`Bestellingen · Tafel ${props.tableId}`} active />
          <SideItem icon="▶" label="Afhalen" />
          <SideItem icon="🍽" label="Afhalen" />
          <div className="sideDivider" />
          <SideItem icon="≡" label="Rapporten" />
          <SideItem icon="⚙" label="Beheer" />
        </nav>

        <div className="sideFooter">
          <div className="pill">Mattenaerts</div>
        </div>
      </aside>

      {/* CENTER: CATEGORIES + GRID */}
      <main className="pos-main">
        <div className="categoryRow">
          {(["Dranken","Voorgerecht","Hoofdgerecht","Dessert","Diversen"] as Category[]).map(c => (
            <button
              key={c}
              className={"catBtn " + (activeCat === c ? "isActive" : "")}
              onClick={() => setActiveCat(c)}
            >
              {c}
            </button>
          ))}

          <div className="catSpacer" />

          <div className="searchWrap">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Zoek..." />
          </div>
        </div>

        <div className="productGrid">
          {visibleProducts.map(p => (
            <button key={p.id} className={"tile " + p.color} onClick={() => addProduct(p)}>
              <div className="tileTop">
                <span className="tileBadge" />
                {p.hasOptions ? <span className="tileHas">⋯</span> : <span />}
              </div>
              <div className="tileName">{p.name}</div>
              <div className="tilePrice">€ {formatMoney(p.price)}</div>
            </button>
          ))}
        </div>
      </main>

      {/* RIGHT: TICKET */}
      <aside className="pos-ticket">
        <div className="ticketHeader">
          <div>
            <div className="ticketTitle">Tabel {props.tableId}</div>
            <div className="ticketSub">{minutesOpen == null ? "—" : `${minutesOpen} min`}</div>
          </div>
          <div className="ticketTotalTop">€ {formatMoney(total)}</div>
        </div>

        <div className="ticketSearch">
          <button className="iconBtn" title="Sluit">×</button>
          <div className="searchPill">
            <span className="searchIcon">⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Zoek suggesties"
            />
          </div>
          <div className="ghostAmount">€ 3</div>
        </div>

        <div className="ticketList">
          {lines.map(l => (
            <div key={l.id} className="line">
              <div className="lineLeft">
                <div className="qtyDot">{l.qty}</div>
                <div className="lineText">
                  {l.group && <div className="lineGroup">{l.group}</div>}
                  <div className="lineName">{l.name}</div>
                  {l.noteLines?.length ? (
                    <ul className="lineNotes">
                      {l.noteLines.map((n, i) => <li key={i}>{n}</li>)}
                    </ul>
                  ) : null}
                </div>
              </div>
              <div className="linePrice">€ {formatMoney(l.price * l.qty)}</div>
            </div>
          ))}
        </div>

        <div className="ticketTotals">
          <div className="totRow">
            <div className="muted">Subtotaal</div>
            <div>€ {formatMoney(subtotal)}</div>
          </div>
          <div className="totRow">
            <div className="muted">Belasting</div>
            <div>{formatMoney(vat)}</div>
          </div>
          <div className="totRow">
            <div className="muted">Tip</div>
            <div>€ 0.00</div>
          </div>

          <div className="totGrand">
            <div className="grandLabel">Totaal</div>
            <div className="grandValue">€ {formatMoney(total)}</div>
          </div>

          <div className="ticketActions">
            <button className="btnGhost">Hold</button>
            <button className="btnGhost">Print</button>
            <button className="btnPay">Betaal Nu</button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function SideItem(props: { icon: string; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button className={"sideItem " + (props.active ? "active" : "")} onClick={props.onClick}>
      <span className="sideIcon">{props.icon}</span>
      <span className="sideLabel">{props.label}</span>
    </button>
  );
}

function formatMoney(n: number) {
  return n.toFixed(2).replace(".00", "");
}

function minutesSince(iso: string) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 60000));
}
