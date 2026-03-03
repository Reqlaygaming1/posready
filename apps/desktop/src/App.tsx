import React from "react";
import "./styles/global.css";

import Tafelplan from "./components/Tafelplan";
import OrderScreen from "./components/OrderScreen";
import KDS from "./components/KDS";

function pickPreset(w: number, h: number): "1024x768" | "1366x768" | "1920x1080" {
  // Pick the closest "design target" by checking which fits best.
  // These presets control spacing/column counts in global.css.
  if (w <= 1100 || h <= 800) return "1024x768";
  if (w <= 1500 || h <= 820) return "1366x768";
  return "1920x1080";
}

export default function App() {
  const [view, setView] = React.useState<"pos" | "kds">("pos");
  const [selectedTableId, setSelectedTableId] = React.useState<number | null>(null);

  // Auto-scale UI based on screen resolution (POS terminals differ a lot).
  // Keeps the layout pixel-perfect while still fitting any monitor.
  React.useEffect(() => {
    const BASE_W = 1920;
    const BASE_H = 1080;

    const apply = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      // Preset (affects spacing/columns)
      const preset = pickPreset(w, h);
      document.documentElement.setAttribute("data-preset", preset);

      // Scale (affects overall zoom)
      const sRaw = Math.min(w / BASE_W, h / BASE_H);
      const s = Math.max(0.65, Math.min(1.15, sRaw)); // clamp for usability
      document.documentElement.style.setProperty("--ui-scale", String(s));
    };

    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          gap: 10,
          padding: "10px 14px",
          borderBottom: "1px solid rgba(255,255,255,.08)",
          background: "rgba(8,10,14,.70)",
        }}
      >
        <button className="btnPay" style={{ height: 34, padding: "0 14px" }} onClick={() => setView("pos")}>
          POS
        </button>
        <button className="btnPay" style={{ height: 34, padding: "0 14px" }} onClick={() => setView("kds")}>
          Keuken
        </button>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        {view === "kds" ? (
          <KDS />
        ) : selectedTableId == null ? (
          <Tafelplan onOpenTable={(id: number) => setSelectedTableId(id)} />
        ) : (
          <OrderScreen tableId={selectedTableId} onBack={() => setSelectedTableId(null)} />
        )}
      </div>
    </div>
  );
}
