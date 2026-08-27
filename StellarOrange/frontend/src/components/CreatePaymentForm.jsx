import { useState } from "react";
import { callContract, toAddress, toI128, toStr } from "../lib/contract";

const XLM_DECIMALS = 10_000_000; // 1 XLM = 10^7 stroops

export default function CreatePaymentForm({ address, onStatusChange, onCreated }) {
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!address) {
      setFormError("Сначала подключи кошелёк.");
      return;
    }
    if (!recipient.trim() || recipient.trim().length !== 56 || !recipient.trim().startsWith("G")) {
      setFormError("Адрес получателя должен быть валидным G-адресом аккаунта (56 символов, начинается с G) — не адрес контракта.");
      return;
    }
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) {
      setFormError("Сумма должна быть больше нуля.");
      return;
    }

    setSubmitting(true);
    try {
      const stroops = Math.round(amountNum * XLM_DECIMALS);
      const { hash } = await callContract({
        method: "create_payment",
        args: [
          toAddress(address),
          toAddress(recipient.trim()),
          toI128(stroops),
          toStr(memo || ""),
        ],
        address,
        onStatus: onStatusChange,
      });

      setRecipient("");
      setAmount("");
      setMemo("");
      onCreated && onCreated(hash);
    } catch (err) {
      // err.code различает WALLET_NOT_FOUND / REJECTED / INSUFFICIENT_BALANCE / UNKNOWN
      setFormError(err.message || "Не удалось создать платёж.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2 className="card-title">Новый платёж</h2>

      {formError && <div className="error-banner">{formError}</div>}

      <div className="field">
        <label htmlFor="recipient">Адрес получателя</label>
        <input
          id="recipient"
          placeholder="GABC...WXYZ"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="amount">Сумма, XLM</label>
        <input
          id="amount"
          type="number"
          step="0.0000001"
          min="0"
          placeholder="10.5"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="memo">Заметка (необязательно)</label>
        <input
          id="memo"
          placeholder="invoice #42"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
      </div>

      <button className="btn btn-primary" type="submit" disabled={submitting}>
        {submitting ? "Отправка…" : "Создать платёж"}
      </button>
    </form>
  );
}
