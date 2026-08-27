import {
  StellarWalletsKit,
  WalletNetwork,
  FreighterModule,
  xBullModule,
  AlbedoModule,
  RabetModule,
  LobstrModule,
} from "@creit.tech/stellar-wallets-kit";
import { classifyWalletError } from "./walletErrors";

export { WalletError, classifyWalletError } from "./walletErrors";

// Один инстанс kit'а на всё приложение. Модули = список кошельков,
// которые появятся в модалке выбора (мульти-wallet требование задания).
export const kit = new StellarWalletsKit({
  network: WalletNetwork.TESTNET,
  selectedWalletId: undefined,
  modules: [
    new FreighterModule(),
    new xBullModule(),
    new AlbedoModule(),
    new RabetModule(),
    new LobstrModule(),
  ],
});

/**
 * Открывает модалку выбора кошелька и возвращает выбранный адрес.
 * Если у пользователя не установлен ни один кошелёк, kit покажет
 * соответствующие варианты, но getAddress() бросит ошибку — ловим её здесь.
 */
export function connectWallet() {
  return new Promise((resolve, reject) => {
    kit
      .openModal({
        modalTitle: "Подключить кошелёк",
        notAvailableText: "Кошелёк не установлен",
        onWalletSelected: async (option) => {
          try {
            kit.setWallet(option.id);
            const { address } = await kit.getAddress();
            resolve(address);
          } catch (err) {
            reject(classifyWalletError(err));
          }
        },
        onClosed: (err) => {
          if (err) reject(classifyWalletError(err));
        },
      })
      .catch((err) => reject(classifyWalletError(err)));
  });
}

/**
 * Подписывает XDR транзакции выбранным кошельком.
 * Пробрасывает классифицированную WalletError при отказе пользователя
 * или отсутствии доступа к кошельку.
 */
export async function signXdr(xdr, address, networkPassphrase) {
  try {
    const { signedTxXdr } = await kit.signTransaction(xdr, {
      address,
      networkPassphrase,
    });
    return signedTxXdr;
  } catch (err) {
    throw classifyWalletError(err);
  }
}
