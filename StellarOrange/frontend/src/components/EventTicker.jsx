import { useEffect, useRef, useState } from "react";
import { fetchRecentEvents } from "../lib/contract";
import { CONTRACT_ID } from "../lib/config";

const POLL_MS = 5000;

/**
 * Опрашивает getEvents() и показывает последние pmt_created / pmt_status
 * события контракта лентой — визуальное подтверждение, что state
 * синхронизируется с сетью в реальном времени.
 */
export default function EventTicker() {
  const [events, setEvents] = useState([]);
  const seenIds = useRef(new Set());

  useEffect(() => {
    if (!CONTRACT_ID) return;

    let cancelled = false;

    const tick = async () => {
      try {
        const { events: fresh } = await fetchRecentEvents();
        if (cancelled) return;
        const merged = [...fresh].reverse().filter((e) => {
          if (seenIds.current.has(e.id)) return false;
          seenIds.current.add(e.id);
          return true;
        });
        if (merged.length) {
          setEvents((prev) => [...merged, ...prev].slice(0, 30));
        }
      } catch {
        // тихо игнорируем — тикер не критичен для основного функционала
      }
    };

    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="ticker">
      <div className="ticker-label">
        <span className="ticker-dot" />
        Лента событий контракта
      </div>
      <div className="ticker-body">
        {events.length === 0 && (
          <div className="ticker-empty">
            {CONTRACT_ID
              ? "Ждём первые события…"
              : "Задай VITE_CONTRACT_ID, чтобы видеть события."}
          </div>
        )}
        {events.map((e) => (
          <div className="ticker-row" key={e.id}>
            <span className="ledger">#{e.ledger}</span>
            <span className="evt">{eventName(e.topic)}</span>
            <span className="detail">{formatDetail(e.topic, e.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function eventName(topic) {
  const name = String(topic[0] ?? "");
  return name === "pmt_created" ? "создан" : name === "pmt_status" ? "статус" : name;
}

function formatDetail(topic, value) {
  const name = String(topic[0] ?? "");
  if (name === "pmt_created") {
    const [recipient, amount] = Array.isArray(value) ? value : [];
    const xlm = amount ? Number(amount) / 10_000_000 : 0;
    return `→ ${shorten(recipient)} · ${xlm.toLocaleString("ru-RU")} XLM`;
  }
  if (name === "pmt_status") {
    const status = typeof value === "string" ? value : value?.tag ?? JSON.stringify(value);
    return `→ ${status}`;
  }
  return JSON.stringify(value);
}

function shorten(addr) {
  return addr ? `${String(addr).slice(0, 5)}…${String(addr).slice(-5)}` : "—";
}
