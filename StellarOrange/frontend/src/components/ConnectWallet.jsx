import { useState } from "react";
import { connectWallet, kit } from "../lib/wallet";

export default function ConnectWallet({ address, onConnected, onError }) {
  const [connecting, setConnecting] = useState(false);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const addr = await connectWallet();
      onConnected(addr);
    } catch (err) {
      // err.code: WALLET_NOT_FOUND | REJECTED | INSUFFICIENT_BALANCE | UNKNOWN
      onError(err);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await kit.disconnect();
    } catch {
      // не все модули реализуют disconnect — не критично, просто чистим локальный стейт
    }
    onConnected(null);
  };

  if (address) {
    return (
      <div className="wallet-box">
        <div className="wallet-pill">
          <span className="dot" />
          {shorten(address)}
        </div>
        <div>
          <button className="link-btn" onClick={handleDisconnect}>
            Отключить
          </button>
        </div>
      </div>
    );
  }

  return (
    <button className="btn btn-primary" onClick={handleConnect} disabled={connecting}>
      {connecting ? "Подключение…" : "Подключить кошелёк"}
    </button>
  );
}

function shorten(addr) {
  return addr ? `${addr.slice(0, 5)}…${addr.slice(-5)}` : "";
}
