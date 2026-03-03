import React, { useEffect, useMemo, useState } from "react";
import "./kds.css";

type KdsItem = {
  id: number;
  ticket_id: number;
  table_id: number;
  product_name: string;
  qty: number;
  note?: string | null;
  kds_status: "new" | "in_progress" | "ready" | "served" | "void";
  sent_to_kitchen_at?: string | null;
};

function ageMinutes(ts?: string | null) {
  if (!ts) return "";
  const ms = Date.now() - new Date(ts).getTime();
  const min = Math.max(0, Math.floor(ms / 60000));
  return `${min}m`;
}

export default function KDS() {
  const [items, setItems] = useState<KdsItem[]>([]);
  const [station, setStation] = useState("kitchen");

  async function fetchQueue() {
    const res = await fetch(`http://localhost:4000/kds/queue?station=${encodeURIComponent(station)}`);
    const json = await res.json();
    if (!json?.ok) return;
    setItems(json.items ?? []);
  }

  useEffect(() => {
    fetchQueue().catch(() => {});
    const t = setInterval(() => fetchQueue().catch(() => {}), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [station]);

  const grouped = useMemo(() => {
    const m = new Map<number, KdsItem[]>();
    for (const it of items) {
      const arr = m.get(it.table_id) ?? [];
      arr.push(it);
      m.set(it.table_id, arr);
    }
    return Array.from(m.entries()).sort((a,b)=>a[0]-b[0]);
  }, [items]);

  async function setStatus(lineId: number, status: KdsItem["kds_status"]) {
    await fetch("http://localhost:4000/kds/line/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_id: lineId, status })
    });
    fetchQueue().catch(() => {});
  }

  async function serveTicket(ticketId: number) {
    await fetch("http://localhost:4000/kds/ticket/serve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket_id: ticketId })
    });
    fetchQueue().catch(() => {});
  }

  return (
    <div className="kdsRoot">
      <div className="kdsTop">
        <div className="kdsTitle">Keuken</div>
        <div className="kdsControls">
          <label className="kdsLabel">Station</label>
          <select className="kdsSelect" value={station} onChange={(e) => setStation(e.target.value)}>
            <option value="kitchen">Kitchen</option>
            <option value="bar">Bar</option>
          </select>
          <button className="kdsRefresh" onClick={() => fetchQueue().catch(() => {})}>Refresh</button>
        </div>
      </div>

      <div className="kdsGrid">
        {grouped.map(([tableId, lines]) => {
          const ticketId = lines[0]?.ticket_id;
          return (
            <div key={tableId} className="kdsCard">
              <div className="kdsCardTop">
                <div className="kdsTable">Tafel {tableId}</div>
                <div className="kdsMeta">
                  <span className="kdsAge">{ageMinutes(lines[0]?.sent_to_kitchen_at)}</span>
                  <button className="kdsServe" onClick={() => serveTicket(ticketId)}>Serve</button>
                </div>
              </div>

              <div className="kdsLines">
                {lines.map((l) => (
                  <div key={l.id} className={"kdsLine " + l.kds_status}>
                    <div className="kdsLineLeft">
                      <div className="kdsLineName">{l.product_name}</div>
                      {l.note ? <div className="kdsLineNote">{l.note}</div> : null}
                    </div>
                    <div className="kdsLineRight">
                      <div className="kdsQty">x{l.qty}</div>
                      <div className="kdsBtns">
                        <button className="kdsBtn" onClick={() => setStatus(l.id, "in_progress")}>Start</button>
                        <button className="kdsBtn" onClick={() => setStatus(l.id, "ready")}>Ready</button>
                        <button className="kdsBtn ghost" onClick={() => setStatus(l.id, "served")}>Done</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
