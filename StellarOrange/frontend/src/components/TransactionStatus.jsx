import { NETWORK } from "../lib/config";

const STATUS_TEXT = {
  building: "Собираем транзакцию…",
  simulating: "Симулируем вызов контракта…",
  awaiting_signature: "Ждём подпись в кошельке…",
  submitting: "Отправляем в сеть…",
  pending: "В обработке (pending)…",
  success: "Успешно выполнено",
  failed: "Ошибка транзакции",
};

export default function TransactionStatus({ status, hash, onDismiss }) {
  if (!status) return null;

  const isFinal = status === "success" || status === "failed";

  return (
    <div className="tx-toast" role="status">
      <div className="tx-toast-title">Статус транзакции</div>
      <div className="tx-toast-status">
        {!isFinal && <span className="spinner" />}
        {STATUS_TEXT[status] || status}
      </div>
      {hash && (
        <a href={NETWORK.explorerTxUrl(hash)} target="_blank" rel="noreferrer">
          Открыть в Stellar Explorer →
        </a>
      )}
      {isFinal && (
        <div style={{ marginTop: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={onDismiss}>
            Скрыть
          </button>
        </div>
      )}
    </div>
  );
}
