const XLM_DECIMALS = 10_000_000;

export default function StatsBar({ payments, registryReceipts }) {
  const total = payments.length;
  const pending = payments.filter((p) => statusOf(p) === "Pending").length;
  const paid = payments.filter((p) => statusOf(p) === "Paid").length;
  const volume = payments.reduce((sum, p) => sum + Number(p.amount), 0) / XLM_DECIMALS;

  return (
    <div className="stats-bar">
      <Stat label="Всего" value={total} />
      <Stat label="В ожидании" value={pending} className="pending" />
      <Stat label="Оплачено" value={paid} className="paid" />
      <Stat
        label="Объём, XLM"
        value={volume.toLocaleString("ru-RU", { maximumFractionDigits: 2 })}
      />
      {registryReceipts !== null && registryReceipts !== undefined && (
        <Stat label="В реестре" value={registryReceipts} className="paid" />
      )}
    </div>
  );
}

function Stat({ label, value, className = "" }) {
  return (
    <div className="stat-cell">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${className}`}>{value}</div>
    </div>
  );
}

function statusOf(payment) {
  return typeof payment.status === "string" ? payment.status : payment.status.tag;
}
