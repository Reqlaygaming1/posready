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

export default function OrderScreen({ tableId, onBack }: { tableId: number; onBack?: () => void }) {
  const [activeCat, setActiveCat] = useState<Category>("Dranken");
  const [search, setSearch] = useState("");
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [showPay, setShowPay] = useState(false);
  const [payStatus, setPayStatus] = useState<{ total:number; paid:number; remaining:number } | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
async function fetchCatalog() {
  // Explicit params to keep API contract stable and cache-friendly
  const res = await fetch("http://localhost:4000/catalog?mode=all&limit=200");
  const json = await res.json();
  if (!json?.ok) return;

  const prods = (json.products ?? []).map((p: any) => ({
    id: String(p.id),
    name: String(p.name),
    price: Number(p.price),
    color: (p.color ?? "mint") as Product["color"],
    hasOptions: Boolean(p.has_options),
    category: String(p.category) as Category
  })) as Product[];

  setProducts(prods);
}


  const visibleProducts = products
    .filter(p => p.category === activeCat)
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  async function fetchPayStatus(ticketId: number) {
    const res = await fetch(`http://localhost:4000/ticket/payment-status?ticket_id=${encodeURIComponent(String(ticketId))}`);
    const json = await res.json();
    if (!json?.ok) return;
    setPayStatus({ total: Number(json.total), paid: Number(json.paid), remaining: Number(json.remaining) });
  }

  async function fetchTicket() {
    const res = await fetch(`http://localhost:4000/ticket/by-table?table_id=${encodeURIComponent(String(tableId))}`);
    const json = await res.json();
    if (!json?.ok) return;

    const t: Ticket = json.ticket;
    const l: TicketLineRow[] = json.lines ?? [];

    setTicket(t ?? null);
    if (t?.id) fetchPayStatus(Number(t.id)).catch(() => {});

    setLines(l.map(r => ({
      id: String(r.id),
      name: r.product_name,
      price: Number(r.unit_price),
      qty: Number(r.qty),
      noteLines: r.note ? String(r.note).split("\n").filter(Boolean) : undefined
    })));

    // refresh pay status after lines update
    if (t?.id) fetchPayStatus(Number(t.id)).catch(() => {});
  }

  useEffect(() => {
    fetchCatalog().catch(() => {});
  }, []);

  useEffect(() => {
    fetchTicket().catch(() => {});
  }, [tableId]);

  useEffect(() => {
    socket.emit("join", { venueId: "default" });

    const onEvent = (evt: any) => {
      if (evt?.type !== "ticket.summary") return;
      if (Number(evt.table_id) !== Number(tableId)) return;
      fetchTicket().catch(() => {});
    };

    socket.on("pos:event", onEvent);
    return () => {
      socket.off("pos:event", onEvent);
    };
  }, [tableId]);

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const vat = 0; // later: BTW per productgroep
  const total = Math.round((subtotal + vat) * 100) / 100;

  // v20.1: robust amount to pay (avoid stale payStatus.remaining)
  const paidLocal = payStatus?.paid ?? 0;
  const amountToPay = Math.max(0, Math.round((total - paidLocal) * 100) / 100);

  async function lineInc(lineId: string) {
    await fetch("http://localhost:4000/ticket/line/inc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_id: Number(lineId) })
    });
    fetchTicket().catch(() => {});
  }

  async function lineDec(lineId: string) {
    await fetch("http://localhost:4000/ticket/line/dec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_id: Number(lineId) })
    });
    // If deleted, clear selection
    setSelectedLineId((cur) => (cur === lineId ? null : cur));
    fetchTicket().catch(() => {});
  }

  async function lineRemove(lineId: string) {
    await fetch("http://localhost:4000/ticket/line/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_id: Number(lineId) })
    });
    setSelectedLineId((cur) => (cur === lineId ? null : cur));
    fetchTicket().catch(() => {});
  }

  async function pay(method: "cash"|"card"|"bancontact", amount: number) {
    if (!ticket?.id) return;
    await fetch("http://localhost:4000/ticket/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket_id: ticket.id, method, amount })
    });
    fetchTicket().catch(() => {});
  }

  async function lineNote(lineId: string) {
    const current = lines.find(l => l.id === lineId);
    const existing = current?.noteLines?.join("\n") ?? "";
    const note = window.prompt("Opmerking (1 per lijn):", existing);
    if (note == null) return;
    await fetch("http://localhost:4000/ticket/line/note", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_id: Number(lineId), note })
    });
    fetchTicket().catch(() => {});
  }

  async function addProduct(p: Product) {
    await fetch("http://localhost:4000/ticket/add-line", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table_id: tableId,
        product_id: p.id,
        product_name: p.name,
        qty: 1,
        unit_price: p.price
      })
    });
    // optimistic refresh (and realtime will also update)
    fetchTicket().catch(() => {});
  }

  async function toggleFavorite(productId: string) {
    // Optional UX: right-click to toggle favorite
    await fetch("http://localhost:4000/favorites/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: Number(productId) })
    });
    // Refresh catalog so favorite mode stays consistent if used later
    fetchCatalog().catch(() => {});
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
          <SideItem icon="⌂" label="Tafelplan" onClick={onBack} />
          <SideItem icon="✉" label={`Bestellingen · Tafel ${tableId}`} active />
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
            <button
              key={p.id}
              className={`tile tile-${p.color}`}
              onClick={() => addProduct(p)}
              onContextMenu={(e) => { e.preventDefault(); toggleFavorite(p.id); }}>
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
            <div className="ticketTitle">Tabel {tableId}</div>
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
            <div key={l.id} className={"line" + (selectedLineId === l.id ? " isSelected" : "")} onClick={() => setSelectedLineId(l.id)}>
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

        <div className="ticketLineActions">
          <button className="lbtn" disabled={!selectedLineId} onClick={() => selectedLineId && lineDec(selectedLineId)}>−</button>
          <button className="lbtn" disabled={!selectedLineId} onClick={() => selectedLineId && lineInc(selectedLineId)}>+</button>
          <button className="lbtn" disabled={!selectedLineId} onClick={() => selectedLineId && lineNote(selectedLineId)}>Note</button>
          <button className="lbtn danger" disabled={!selectedLineId} onClick={() => selectedLineId && lineRemove(selectedLineId)}>×</button>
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
            <button className="btnPay" onClick={() => { if (ticket?.id) fetchPayStatus(Number(ticket.id)).catch(() => {}); setShowPay(true); }}>Betaal Nu</button>
          </div>
        </div>

{showPay ? (
  <div className="payModalOverlay" onClick={() => setShowPay(false)}>
    <div className="payModal" onClick={(e) => e.stopPropagation()}>
      <div className="payTitle">Afrekenen</div>
      <div className="paySub">
        <div><span className="muted">Totaal</span> € {formatMoney(total)}</div>
        <div><span className="muted">Betaald</span> € {formatMoney(payStatus?.paid ?? 0)}</div>
        <div className="payRemain"><span className="muted">Nog</span> € {formatMoney(amountToPay)}</div>
      </div>

      <div className="payGrid">
        <button className="payBtn" onClick={() => pay("cash", payStatus?.remaining ?? total)}>Cash</button>
        <button className="payBtn" onClick={() => pay("card", payStatus?.remaining ?? total)}>Kaart</button>
        <button className="payBtn" onClick={() => pay("bancontact", payStatus?.remaining ?? total)}>Bancontact</button>
      </div>

      <div className="payRow">
        <button className="paySmall" onClick={() => {
          const amt = window.prompt("Deelbetaling bedrag (€):", String(amountToPay));
          if (amt == null) return;
          const n = Number(amt.replace(",", "."));
          if (!Number.isFinite(n) || n <= 0) return;
          pay("cash", n);
        }}>Deelbetaling</button>
        <button className="paySmall ghost" onClick={() => setShowPay(false)}>Sluit</button>
      </div>
    </div>
  </div>
) : null}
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
