import {
  Contract,
  TransactionBuilder,
  BASE_FEE,
  nativeToScVal,
  scValToNative,
  rpc,
  Address,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, NETWORK } from "./config";
import { signXdr, WalletError } from "./wallet";

export const server = new rpc.Server(NETWORK.sorobanRpcUrl, { allowHttp: false });

/**
 * Универсальный вызов write-функции контракта:
 * build -> simulate -> sign (кошельком) -> send -> poll до финального статуса.
 *
 * onStatus(status) вызывается на каждом переходе, значения:
 * "building" | "simulating" | "awaiting_signature" | "submitting" | "pending" | "success" | "failed"
 */
export async function callContract({ method, args, address, onStatus }) {
  const notify = (s) => onStatus && onStatus(s);

  if (!CONTRACT_ID) {
    throw new WalletError(
      "UNKNOWN",
      "CONTRACT_ID не задан — задеплой контракт и пропиши адрес в .env (VITE_CONTRACT_ID)."
    );
  }

  notify("building");
  const contract = new Contract(CONTRACT_ID);
  const account = await server.getAccount(address);

  let tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();

  notify("simulating");
  const sim = await server.simulateTransaction(tx);

  if (rpc.Api.isSimulationError(sim)) {
    throw classifySimulationError(sim);
  }

  const prepared = rpc.assembleTransaction(tx, sim).build();

  notify("awaiting_signature");
  const signedXdr = await signXdr(
    prepared.toXDR(),
    address,
    NETWORK.networkPassphrase
  );

  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK.networkPassphrase);

  notify("submitting");
  const sendResult = await server.sendTransaction(signedTx);

  if (sendResult.status === "ERROR") {
    throw new WalletError(
      "UNKNOWN",
      "RPC отклонил транзакцию: " + JSON.stringify(sendResult.errorResult),
      sendResult
    );
  }

  notify("pending");
  const hash = sendResult.hash;
  const finalStatus = await pollTransaction(hash);

  if (finalStatus.status === "SUCCESS") {
    notify("success");
    return { hash, result: decodeReturnValue(finalStatus) };
  } else {
    notify("failed");
    throw new WalletError(
      "UNKNOWN",
      `Транзакция завершилась статусом ${finalStatus.status}`,
      finalStatus
    );
  }
}

/**
 * Read-only вызов (симуляция без подписи и без отправки в сеть) —
 * используем для get_payment / list_payment_ids, платить за газ не нужно.
 * contractId по умолчанию — трекер, но можно указать другой (например,
 * payment-registry) — так фронт демонстрирует данные из ОБОИХ контрактов,
 * подтверждая, что inter-contract вызов реально долетает.
 */
export async function readContract({ method, args, sourceAddress, contractId = CONTRACT_ID }) {
  if (!contractId) return null;

  const contract = new Contract(contractId);
  // Для чтения годится любой существующий на сети аккаунт-источник.
  const account = await server.getAccount(sourceAddress);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw classifySimulationError(sim);
  }
  return scValToNative(sim.result.retval);
}

async function pollTransaction(hash, attempts = 15, delayMs = 2000) {
  for (let i = 0; i < attempts; i++) {
    const res = await server.getTransaction(hash);
    if (res.status !== "NOT_FOUND") return res;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return { status: "TIMEOUT" };
}

function decodeReturnValue(getTransactionResult) {
  try {
    return scValToNative(getTransactionResult.returnValue);
  } catch {
    return null;
  }
}

/**
 * Разбирает ошибку симуляции: главным образом отличаем
 * "недостаточно баланса" (trapped budget/balance) от остальных.
 */
function classifySimulationError(sim) {
  const msg = String(sim.error || "").toLowerCase();
  if (msg.includes("balance") || msg.includes("underfunded") || msg.includes("insufficient")) {
    return new WalletError(
      "INSUFFICIENT_BALANCE",
      "Недостаточно средств для выполнения операции (проверь баланс XLM на тестнете).",
      sim
    );
  }
  return new WalletError("UNKNOWN", "Ошибка симуляции транзакции: " + sim.error, sim);
}

/**
 * Тянет последние события контракта (pmt_created / pmt_status) начиная
 * с ledger'а N назад от текущего. Используется тикером в реальном времени.
 */
export async function fetchRecentEvents(ledgersBack = 4000) {
  if (!CONTRACT_ID) return { events: [], latestLedger: 0 };

  const latest = await server.getLatestLedger();
  const startLedger = Math.max(1, latest.sequence - ledgersBack);

  const res = await server.getEvents({
    startLedger,
    filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
    limit: 50,
  });

  const events = res.events.map((e) => ({
    id: e.id,
    ledger: e.ledger,
    closedAt: e.ledgerClosedAt,
    txHash: e.txHash,
    topic: e.topic.map((t) => scValToNative(t)),
    value: scValToNative(e.value),
  }));

  return { events, latestLedger: res.latestLedger };
}

// --- Хелперы кодирования аргументов под типы контракта ---

export const toAddress = (addr) => nativeToScVal(new Address(addr), { type: "address" });
export const toI128 = (n) => nativeToScVal(BigInt(n), { type: "i128" });
export const toU64 = (n) => nativeToScVal(BigInt(n), { type: "u64" });
export const toStr = (s) => nativeToScVal(s, { type: "string" });
