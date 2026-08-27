import { describe, expect, it } from "vitest";
import { classifyWalletError, WalletError } from "../lib/walletErrors";

describe("classifyWalletError", () => {
  it("classifies missing wallet extension", () => {
    const err = classifyWalletError(new Error("Freighter is not installed"));
    expect(err).toBeInstanceOf(WalletError);
    expect(err.code).toBe("WALLET_NOT_FOUND");
  });

  it("classifies user rejection", () => {
    const err = classifyWalletError(new Error("User declined access"));
    expect(err.code).toBe("REJECTED");
  });

  it("classifies cancellation as rejection", () => {
    const err = classifyWalletError(new Error("Request was cancelled by user"));
    expect(err.code).toBe("REJECTED");
  });

  it("classifies insufficient balance", () => {
    const err = classifyWalletError(new Error("insufficient balance for transaction"));
    expect(err.code).toBe("INSUFFICIENT_BALANCE");
  });

  it("falls back to UNKNOWN for unrecognized errors", () => {
    const err = classifyWalletError(new Error("something exploded"));
    expect(err.code).toBe("UNKNOWN");
  });

  it("handles non-Error inputs without throwing", () => {
    const err = classifyWalletError("plain string error");
    expect(err).toBeInstanceOf(WalletError);
  });
});
