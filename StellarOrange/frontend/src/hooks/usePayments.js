import { useCallback, useEffect, useRef, useState } from "react";
import { readContract, toAddress, toU64 } from "../lib/contract";

const POLL_MS = 6000;

/**
 * Читает список id платежей для адреса, затем подтягивает каждый Payment.
 * Опрашивает контракт каждые POLL_MS — это и есть "state synchronization"
 * для UI (плюс EventTicker показывает сырые события отдельно).
 */
export function usePayments(address) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const timerRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    try {
      const ids = await readContract({
        method: "list_payment_ids",
        args: [toAddress(address)],
        sourceAddress: address,
      });

      const items = await Promise.all(
        (ids || []).map((id) =>
          readContract({
            method: "get_payment",
            args: [toU64(id)],
            sourceAddress: address,
          })
        )
      );

      // новые сверху
      items.sort((a, b) => Number(b.created_at) - Number(a.created_at));
      setPayments(items);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    if (!address) {
      setPayments([]);
      return;
    }
    refresh();
    timerRef.current = setInterval(refresh, POLL_MS);
    return () => clearInterval(timerRef.current);
  }, [address, refresh]);

  return { payments, loading, error, refresh };
}
