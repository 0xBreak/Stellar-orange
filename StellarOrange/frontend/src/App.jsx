import { useState } from "react";
import ConnectWallet from "./components/ConnectWallet";
import CreatePaymentForm from "./components/CreatePaymentForm";
import PaymentList from "./components/PaymentList";
import TransactionStatus from "./components/TransactionStatus";
import EventTicker from "./components/EventTicker";
import StatsBar from "./components/StatsBar";
import { usePayments } from "./hooks/usePayments";
import { useRegistryReceipts } from "./hooks/useRegistryReceipts";
import { CONTRACT_ID } from "./lib/config";

export default function App() {
  const [address, setAddress] = useState(null);
  const [walletError, setWalletError] = useState(null);
  const [txStatus, setTxStatus] = useState(null);
  const [txHash, setTxHash] = useState(null);

  const { payments, loading, refresh } = usePayments(address);
  const registryReceipts = useRegistryReceipts(address);

  const handleStatusChange = (status, err) => {
    setTxStatus(status);
    if (status === "success") refresh();
    if (err) setWalletError(err);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <div className="brand-mark">
            <span className="live-dot" />
            soroban · testnet
          </div>
          <h1 className="brand-title">Payment Tracker</h1>
        </div>
        <ConnectWallet
          address={address}
          onConnected={(addr) => {
            setAddress(addr);
            setWalletError(null);
          }}
          onError={(err) => setWalletError(err)}
        />
      </header>

      {!CONTRACT_ID && (
        <div className="warn-banner">
          Контракт не задеплоен: пропиши VITE_CONTRACT_ID в .env (см. README).
        </div>
      )}

      {walletError && (
        <div className="error-banner">
          [{walletError.code || "ERROR"}] {walletError.message}
        </div>
      )}

      {address && <StatsBar payments={payments} registryReceipts={registryReceipts} />}

      <EventTicker />

      <CreatePaymentForm
        address={address}
        onStatusChange={handleStatusChange}
        onCreated={(hash) => {
          setTxHash(hash);
          refresh();
        }}
      />

      <PaymentList
        address={address}
        payments={payments}
        loading={loading}
        onStatusChange={handleStatusChange}
        onChanged={refresh}
      />

      <footer className="app-footer">payment-tracker · orange belt · stellar testnet</footer>

      <TransactionStatus
        status={txStatus}
        hash={txHash}
        onDismiss={() => {
          setTxStatus(null);
          setTxHash(null);
        }}
      />
    </div>
  );
}
