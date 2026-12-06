import { Address, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { VerdictOutcome } from "./types.js";

export function hexToBytes32(hexStr: string): Buffer {
  const clean = hexStr.trim().replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error(`Expected 64-character hex SHA-256 digest, got "${hexStr}"`);
  }
  return Buffer.from(clean, "hex");
}

export function bytesToHex(bytes: Uint8Array | Buffer): string {
  return Buffer.from(bytes).toString("hex");
}

export function scAddress(addr: string): xdr.ScVal {
  return new Address(addr).toScVal();
}

export function scBytes32(hexStr: string): xdr.ScVal {
  return nativeToScVal(hexToBytes32(hexStr), { type: "bytes" });
}

export function scSymbol(sym: string): xdr.ScVal {
  return nativeToScVal(sym, { type: "symbol" });
}

export function scString(str: string): xdr.ScVal {
  return nativeToScVal(str, { type: "string" });
}

export function scI128(stroops: bigint | number): xdr.ScVal {
  return nativeToScVal(BigInt(stroops), { type: "i128" });
}

export function scU32(val: number): xdr.ScVal {
  return nativeToScVal(val, { type: "u32" });
}

export function scU64(val: number | bigint): xdr.ScVal {
  return nativeToScVal(BigInt(val), { type: "u64" });
}

export function scVerdictOutcome(outcome: VerdictOutcome): xdr.ScVal {
  return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(outcome)]);
}

export function decodeScVal<T = unknown>(val: xdr.ScVal): T {
  return scValToNative(val) as T;
}

export function formatUSDC(stroops: number | bigint): string {
  const n = Number(stroops) / 1e7;
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseUSDCToStroops(amount: string | number): bigint {
  const num = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid USDC amount: ${amount}`);
  }
  return BigInt(Math.round(num * 1e7));
}
