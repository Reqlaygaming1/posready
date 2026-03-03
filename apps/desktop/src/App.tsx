import React, { useEffect, useMemo, useState } from "react";
import OrderScreen from "./components/OrderScreen";
import Tafelplan from "./components/Tafelplan";

type Preset = "1024x768" | "1366x768" | "1920x1080" | "auto";
type Screen = "table" | "order";

export default function App() {
  const [preset, setPreset] = useState<Preset>("auto");
  const [screen, setScreen] = useState<Screen>("table");
  const [activeTableId, setActiveTableId] = useState<number>(12);

  const effectivePreset = useMemo<Preset>(() => {
    if (preset !== "auto") return preset;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= 1700 && h >= 900) return "1920x1080";
    if (w >= 1200) return "1366x768";
    return "1024x768";
  }, [preset]);

  useEffect(() => {
    document.documentElement.dataset.preset = effectivePreset === "auto" ? "1024x768" : effectivePreset;
  }, [effectivePreset]);

  return (
    <>
      <div className="topBar">
        <div className="topBarLeft">
          <button className={"topBadgeBtn " + (screen === "table" ? "active" : "")} onClick={() => setScreen("table")}>
            Tafelplan
          </button>
          <button className={"topBadgeBtn " + (screen === "order" ? "active" : "")} onClick={() => setScreen("order")}>
            Orderscherm
          </button>
          <span className="topHint">Kies resolutie om 1:1 te testen</span>
        </div>

        <div className="topBarRight">
          <label className="topLabel">Preset</label>
          <select value={preset} onChange={(e) => setPreset(e.target.value as Preset)} className="topSelect">
            <option value="auto">Auto</option>
            <option value="1024x768">1024×768</option>
            <option value="1366x768">1366×768</option>
            <option value="1920x1080">1920×1080</option>
          </select>
        </div>
      </div>

      {screen === "order" ? (
        <OrderScreen
          tableId={activeTableId}
          onGoTables={() => setScreen("table")}
        />
      ) : (
        <Tafelplan
          onGoOrders={() => setScreen("order")}
          onOpenTable={(tableId) => {
            setActiveTableId(tableId);
            setScreen("order");
          }}
        />
      )}
    </>
  );
}
