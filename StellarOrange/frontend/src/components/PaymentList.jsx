import { useState } from "react";
import { callContract, toAddress, toU64 } from "../lib/contract";

const XLM_DECIMALS = 10_000_000;

const STATUS_LABEL = {
  Pending: "pending",
  Paid: "paid",
  Failed: "failed",
};

export default function PaymentList({ address, payments, loading, onStatusChange, onChanged }) {
  return (
    <div className="card">
      <h2 className="card-title">
        Мои платежи
        <span className="hint">обновляется автоматически</span>
      </h2>

      {loading && payments.length === 0 && (
        <>
          <div className="skeleton" style={{ marginBottom: 10 }} />
          <div className="skeleton" />
        </>
      )}

      {!loading && payments.length === 0 && (
        <div className="empty-state">
          Платежей пока нет — создай первый выше.
        </div>
      )}

      {payments.map((p) => (
        <PaymentRow
          key={String(p.id)}
          payment={p}
          address={address}
          onStatusChange={onStatusChange}
          onChanged={onChanged}
        />
      ))}
    </div>
  );
}

function PaymentRow({ payment, address, onStatusChange, onChanged }) {
  const [busy, setBusy] = useState(false);
  const status = payment.status.tag ?? payment.status; // enum как {tag: "Pending"} либо строка
  const statusKey = typeof status === "string" ? status : status;
  const isPending = statusKey === "Pending";
  const iAmPayer = payment.payer === address;
  const iAmRecipient = payment.recipient === address;

  const act = async (method) => {
    setBusy(true);
    try {
      await callContract({
        method,
        args: [toAddress(address), toU64(payment.id)],
        address,
        onStatus: onStatusChange,
      });
      onChanged && onChanged();
    } catch (err) {
      onStatusChange && onStatusChange("failed", err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="payment-row">
      <div className="payment-main">
        <div className="payment-amount">
          {(Number(payment.amount) / XLM_DECIMALS).toLocaleString("ru-RU", {
            maximumFractionDigits: 7,
          })}{" "}
          XLM
        </div>
        <div className="payment-addr">
          {iAmPayer ? "→ " : "← "}
          {iAmPayer ? payment.recipient : payment.payer}
        </div>
        {payment.memo && <div className="payment-memo">{payment.memo}</div>}
      </div>

      <div className="payment-actions">
        <span className={`stamp stamp-${STATUS_LABEL[statusKey] || "pending"}`}>
          {STATUS_LABEL[statusKey] || statusKey}
        </span>

        {isPending && (iAmPayer || iAmRecipient) && (
          <>
            <button
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => act("mark_paid")}
            >
              Оплачен
            </button>
            <button
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => act("mark_failed")}
            >
              Провалился
            </button>
          </>
        )}
      </div>
    </div>
  );
}
