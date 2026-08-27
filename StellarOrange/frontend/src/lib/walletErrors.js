/**
 * Кастомные типы ошибок кошелька — используются для 3 обязательных
 * сценариев обработки ошибок (WALLET_NOT_FOUND / REJECTED / INSUFFICIENT_BALANCE).
 */
export class WalletError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = "WalletError";
    this.code = code; // "WALLET_NOT_FOUND" | "REJECTED" | "INSUFFICIENT_BALANCE" | "UNKNOWN"
    this.cause = cause;
  }
}

/**
 * Разные кошельки бросают разные строки/коды при отказе или отсутствии
 * установленного расширения. Приводим это к единому набору ошибок.
 * Чистая функция без зависимости от SDK — легко покрывается юнит-тестами.
 */
export function classifyWalletError(err) {
  const msg = String(err?.message || err || "").toLowerCase();

  if (
    msg.includes("not installed") ||
    msg.includes("not available") ||
    msg.includes("no wallet") ||
    msg.includes("not found")
  ) {
    return new WalletError(
      "WALLET_NOT_FOUND",
      "Кошелёк не найден. Установите расширение (Freighter/xBull/Rabet) и обновите страницу.",
      err
    );
  }

  if (
    msg.includes("reject") ||
    msg.includes("denied") ||
    msg.includes("cancel") ||
    msg.includes("declined") ||
    msg.includes("user closed")
  ) {
    return new WalletError("REJECTED", "Вы отклонили запрос в кошельке.", err);
  }

  if (
    msg.includes("insufficient") ||
    msg.includes("underfunded") ||
    msg.includes("balance")
  ) {
    return new WalletError(
      "INSUFFICIENT_BALANCE",
      "Недостаточно средств на балансе для этой операции.",
      err
    );
  }

  return new WalletError("UNKNOWN", err?.message || "Неизвестная ошибка кошелька", err);
}
