// Заполни CONTRACT_ID после деплоя (см. README, шаг "Деплой контракта").
// Пока пусто — приложение покажет предупреждение вместо ошибки.
export const CONTRACT_ID = import.meta.env.VITE_CONTRACT_ID || "";
export const REGISTRY_ID = import.meta.env.VITE_REGISTRY_ID || "";

export const NETWORK = {
  networkPassphrase: "Test SDF Network ; September 2015",
  sorobanRpcUrl: "https://soroban-testnet.stellar.org",
  horizonUrl: "https://horizon-testnet.stellar.org",
  explorerTxUrl: (hash) => `https://stellar.expert/explorer/testnet/tx/${hash}`,
  explorerAddressUrl: (address) =>
    `https://stellar.expert/explorer/testnet/contract/${address}`,
};
