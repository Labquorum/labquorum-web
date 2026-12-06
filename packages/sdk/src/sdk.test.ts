import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeScVal,
  formatUSDC,
  hexToBytes32,
  parseUSDCToStroops,
  scVerdictOutcome,
} from "./xdr.js";

test("parseUSDCToStroops and formatUSDC roundtrip", () => {
  const stroops = parseUSDCToStroops("125.5");
  assert.equal(stroops, 1_255_000_000n);
  assert.equal(formatUSDC(stroops), "125.50");
});

test("hexToBytes32 validates 64-char sha256", () => {
  const digest = "a".repeat(64);
  const buf = hexToBytes32(`0x${digest}`);
  assert.equal(buf.length, 32);
  assert.throws(() => hexToBytes32("abcd"), /Expected 64-character hex/);
});

test("scVerdictOutcome encodes enum variant as symbol vec", () => {
  const sc = scVerdictOutcome("Reproduced");
  assert.deepEqual(decodeScVal(sc), ["Reproduced"]);
});
