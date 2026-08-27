import { useEffect, useState } from "react";
import { readContract } from "../lib/contract";
import { REGISTRY_ID } from "../lib/config";

const POLL_MS = 8000;

/**
 * Читает total_receipts() из payment-registry — независимого контракта,
 * в который payment-tracker пишет через inter-contract call при
 * финализации платежа. Растущее число здесь == доказательство, что
 * cross-contract вызов реально доходит, а не просто есть в коде.
 */
export function useRegistryReceipts(address) {
  const [count, setCount] = useState(null);

  useEffect(() => {
    if (!REGISTRY_ID || !address) return;

    let cancelled = false;
    const tick = async () => {
      try {
        const total = await readContract({
          method: "total_receipts",
          args: [],
          sourceAddress: address,
          contractId: REGISTRY_ID,
        });
        if (!cancelled) setCount(Number(total));
      } catch {
        // registry не инициализирован/недоступен — не критично для основного функционала
      }
    };

    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [address]);

  return count;
}
