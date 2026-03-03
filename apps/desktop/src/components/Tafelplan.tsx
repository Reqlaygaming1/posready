import React, { useEffect, useMemo, useState } from "react";
import "./tafelplan.css";
import { socket } from "../realtime/socket";


type Area = "Restaurant" | "Terras" | "Private Dining";
type TableStatus = "idle" | "active" | "warning" | "danger" | "info" | "dim";

type TableModel = {
  id: number;
  status: TableStatus;
  guests?: number;
  time?: string;
  amount?: number;
  opened_at?: string;
  x: number; // %
  y: number; // %
  isPlaceholder?: boolean;
};

type SnapshotRow = {
  table_id: number;
  area: string;
  table_status: string;
  ticket_id: number | null;
  ticket_guests: number | null;
  opened_at: string | null;
  total_amount: string; // already formatted (e.g. "124.50")
};

type TicketSummaryEvt = {
  type: "ticket.summary";
  table_id: number;
  ticket: null | {
    id: number;
    status: string;
    guests: number | null;
    opened_at: string;
    total_amount: number;
  };
};

export default function Tafelplan({ onOpenTable }: { onOpenTable?: (tableId: number) => void }) {
  
  const onGoOrders = onOpenTable;
const [area, setArea] = useState<Area>("Restaurant");
  const [selectedId, setSelectedId] = useState<number>(12);

  const layout = useMemo<Record<number, { x: number; y: number }>>(() => ({
    1: { x: 8, y: 12 },
    2: { x: 15, y: 38 },
    3: { x: 18, y: 62 },
    8: { x: 40, y: 60 },
    11: { x: 58, y: 18 },
    12: { x: 34, y: 26 },
    7: { x: 61, y: 46 },
    10: { x: 75, y: 22 },
    13: { x: 78, y: 48 },
    16: { x: 72, y: 72 }
  }), []);

  const placeholders = useMemo<TableModel[]>(() => ([
    { id: 1, status: "dim", x: 8, y: 12, isPlaceholder: true },
    { id: 2, status: "dim", x: 15, y: 38, isPlaceholder: true },
    { id: 8, status: "dim", x: 40, y: 60, isPlaceholder: true },
    { id: 11, status: "dim", x: 58, y: 18, isPlaceholder: true },
    { id: 13, status: "dim", x: 78, y: 48, isPlaceholder: true },
    { id: 11, status: "dim", x: 20, y: 86, isPlaceholder: true },
    { id: 11, status: "dim", x: 42, y: 86, isPlaceholder: true },
    { id: 12, status: "dim", x: 58, y: 86, isPlaceholder: true },
  ]), []);

  const [tables, setTables] = useState<TableModel[]>(placeholders);

  const selected = useMemo(() => {
    return (
      tables.find(t => t.id === selectedId && !t.isPlaceholder) ??
      tables.find(t => t.id === 12 && !t.isPlaceholder) ??
      tables[0]
    );
  }, [tables, selectedId]);

  useEffect(() => {
    let cancelled = false;

    async function loadSnapshot() {
      try {
        const res = await fetch(`http://localhost:4000/snapshot?area=${encodeURIComponent(area)}`);
        const json = await res.json();
        if (!json?.ok) return;

        const rows: SnapshotRow[] = json.tables ?? [];
        const fromDb: TableModel[] = rows.map(r => {
          const pos = layout[r.table_id] ?? { x: 50, y: 50 };
          const openedAt = r.opened_at ?? undefined;
          const amount = r.ticket_id ? Number(r.total_amount) : undefined;
          const guests = r.ticket_guests ?? undefined;

          const status = deriveStatus(openedAt, !!r.ticket_id);
          const time = openedAt ? formatSince(openedAt) : undefined;

          return {
            id: r.table_id,
            status,
            guests,
            opened_at: openedAt,
            amount,
            time,
            x: pos.x,
            y: pos.y
          };
        });

        if (!cancelled) setTables(mergeTables(placeholders, fromDb));
      } catch {
        // keep placeholders if snapshot fails
      }
    }

    loadSnapshot();

    socket.emit("join", { venueId: "default" });

    const onEvent = (evt: any) => {
      if (evt?.type !== "ticket.summary" && evt?.type !== "table.updated") return;
      const e = evt as TicketSummaryEvt;
      const pos = layout[e.table_id] ?? { x: 50, y: 50 };

      const openedAt = e.ticket?.opened_at;
      const amount = e.ticket ? Number(e.ticket.total_amount) : undefined;
      const guests = e.ticket?.guests ?? undefined;
      const status = deriveStatus(openedAt, !!e.ticket);
      const time = openedAt ? formatSince(openedAt) : undefined;

      if (cancelled) return;
      setTables(prev => {
        const next = [...prev];

        // remove placeholders for this id
        for (let i = next.length - 1; i >= 0; i--) {
          if (next[i].isPlaceholder && next[i].id === e.table_id) next.splice(i, 1);
        }

        const idx = next.findIndex(x => !x.isPlaceholder && x.id === e.table_id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], status, guests, amount, opened_at: openedAt, time, x: next[idx].x ?? pos.x, y: next[idx].y ?? pos.y };
          return next;
        }

        next.push({ id: e.table_id, status, guests, amount, opened_at: openedAt, time, x: pos.x, y: pos.y });
        return next;
      });
    };

    socket.on("pos:event", onEvent);

    return () => {
      cancelled = true;
      socket.off("pos:event", onEvent);
    };
  }, [area, layout, placeholders]);

  return (
    <div className="tp-root" style={{ paddingTop: 54 }}>
      <aside className="tp-sidebar">
        <div className="tp-brand">
          <div className="tp-brandMark" aria-hidden="true" />
          <div className="tp-brandText">POSREADY</div>
        </div>

        <nav className="tp-nav">
          <SideItem icon="⌂" label="Tafelplan" active />
          <SideItem icon="✉" label="Bestellingen" onClick={onGoOrders} />
          <SideItem icon="▶" label="Afhalen" />
          <SideItem icon="🍽" label="Afhalen" />
          <div className="tp-divider" />
          <SideItem icon="≡" label="Rapporten" />
          <SideItem icon="⚙" label="Beheer" />
        </nav>

        <div className="tp-footer">
          <div className="tp-pill">Mattenaerts</div>
        </div>
      </aside>

      <main className="tp-main">
        <div className="tp-tabs">
          {(["Restaurant", "Terras", "Private Dining"] as Area[]).map(a => (
            <button
              key={a}
              className={"tp-tab " + (area === a ? "active" : "")}
              onClick={() => setArea(a)}
            >
              {a}
            </button>
          ))}
        </div>

        <div className="tp-map" role="application" aria-label="Tafelplan">
          {tables.map((t, idx) => (
            <button
              key={`${t.id}-${idx}`}
              className={"tp-table " + t.status + (t.id === selectedId ? " isSelected" : "")}
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
              onClick={() => setSelectedId(t.id)}
              title={`Tafel ${t.id}`}
            >
              <span className="tp-tableBadge" aria-hidden="true" />
              <div className="tp-tableNum">{t.id}</div>
              {!t.isPlaceholder && t.guests != null && t.amount != null ? (
                <>
                  <div className="tp-tableMeta">{t.guests}p · {t.time ?? ""}</div>
                  <div className="tp-tableAmt">€ {t.amount.toFixed(2)}</div>
                </>
              ) : null}
              {(t.status === "warning" || t.status === "danger") && !t.isPlaceholder ? (
                <span className="tp-glowDots" aria-hidden="true" />
              ) : null}
            </button>
          ))}
        </div>
      </main>

      <aside className="tp-side">
        <div className="tp-sideHeader">
          <div>
            <div className="tp-sideTitle">Tafel {selected?.id ?? "-"}</div>
            <div className="tp-sideSub">{selected?.guests ?? "-"} personen</div>
          </div>
          <div className="tp-sideAmount">€ {((selected?.amount ?? 0) as number).toFixed(2)}</div>
        </div>

        <button className="tp-action primary" onClick={() => onOpenTable?.(selected?.id ?? 0)}>
          <span>Open order</span>
          <span className="tp-chev">›</span>
        </button>
        <button className="tp-action">Splitsen</button>
        <button className="tp-action">Verplaatsen</button>
        <button className="tp-action danger">
          <span>Sluiten</span>
          <span className="tp-x">×</span>
        </button>
        <button className="tp-action subtle">Reservering toevoegen</button>
      </aside>
    </div>
  );
}

function SideItem({ icon, label, active = false, onClick }: { icon: string; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button className={"tp-navItem " + (active ? "active" : "")} onClick={onClick}>
      <span className="tp-ic">{icon}</span>
      <span className="tp-lbl">{label}</span>
    </button>
  );
}

function mergeTables(placeholders: TableModel[], actual: TableModel[]) {
  const out: TableModel[] = [...placeholders];
  for (const t of actual) {
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].isPlaceholder && out[i].id === t.id) out.splice(i, 1);
    }
    out.push(t);
  }
  return out;
}

function formatSince(iso: string) {
  const started = new Date(iso).getTime();
  const now = Date.now();
  if (!Number.isFinite(started)) return "";
  const mins = Math.max(0, Math.floor((now - started) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Hardcore POS rule-of-thumb (tweak later):
// - no open ticket => idle
// - open ticket < 20min => active
// - 20..45 => warning
// - >45 => danger
function deriveStatus(openedAt: string | undefined, hasOpenTicket: boolean): TableStatus {
  if (!hasOpenTicket || !openedAt) return "idle";
  const started = new Date(openedAt).getTime();
  const mins = Math.max(0, Math.floor((Date.now() - started) / 60000));
  if (mins >= 45) return "danger";
  if (mins >= 20) return "warning";
  return "active";
}