"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { APP_CONFIG } from "@/lib/config";

interface WalletState {
  address: string | null;
  connecting: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signTx: (xdr: string) => Promise<string>;
}

const WalletContext = createContext<WalletState>({
  address: null,
  connecting: false,
  connect: async () => {},
  disconnect: async () => {},
  signTx: async () => {
    throw new Error("Wallet provider not mounted");
  },
});

let kitInitialized = false;

function ensureKitInit() {
  if (kitInitialized || typeof window === "undefined") return;
  StellarWalletsKit.init({
    modules: defaultModules(),
    network: Networks.TESTNET,
  });
  kitInitialized = true;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    ensureKitInit();
    const saved = window.localStorage.getItem("labquorum_wallet");
    if (saved) {
      setAddress(saved);
    }
  }, []);

  const connect = useCallback(async () => {
    ensureKitInit();
    setConnecting(true);
    try {
      const res = await StellarWalletsKit.authModal();
      setAddress(res.address);
      window.localStorage.setItem("labquorum_wallet", res.address);
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await StellarWalletsKit.disconnect();
    } catch {
      // ignore if module does not persist session
    }
    setAddress(null);
    window.localStorage.removeItem("labquorum_wallet");
  }, []);

  const signTx = useCallback(
    async (xdr: string) => {
      ensureKitInit();
      const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
        networkPassphrase: APP_CONFIG.networkPassphrase,
        address: address ?? undefined,
      });
      return signedTxXdr;
    },
    [address]
  );

  return (
    <WalletContext.Provider value={{ address, connecting, connect, disconnect, signTx }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
