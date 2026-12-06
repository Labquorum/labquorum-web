import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeScVal,
  formatUSDC,
  hexToBytes32,
  normalizeBountyFromRpc,
  normalizeCertFromRpc,
  normalizeReviewerFromRpc,
  normalizeVoteFromRpc,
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

test("normalizeBountyFromRpc and normalizeCertFromRpc decode Soroban structs", () => {
  const bounty = normalizeBountyFromRpc({
    id: 1n,
    sponsor: "GSPONSOR",
    title: "Raft Lab",
    artifact_hash: Buffer.alloc(32, 0xaa),
    rubric_uri: "ipfs://rubric",
    domain: "CS_SYS",
    reward_amount: 500_000_000n,
    reviewer_pool: 100_000_000n,
    required_quorum: 2,
    claim_deadline: 1_800_000_000n,
    status: ["Finalized"],
    final_outcome: ["Reproduced"],
    certificate_id: 1n,
    reproduced_votes: 2,
    failed_votes: 0,
    inconclusive_votes: 0,
  });
  assert.equal(bounty.status, "Finalized");
  assert.equal(bounty.final_outcome, "Reproduced");
  assert.equal(bounty.artifact_hash, "aa".repeat(32));

  const cert = normalizeCertFromRpc({
    cert_id: 1n,
    bounty_id: 1n,
    artifact_hash: Buffer.alloc(32, 0xaa),
    report_hash: Buffer.alloc(32, 0xbb),
    target_uri: "ipfs://rubric",
    report_uri: "ipfs://report",
    domain: "CS_SYS",
    replicator: "GREPLICATOR",
    outcome: ["Reproduced"],
    quorum_votes: 2,
    issued_at: 1_700_000_000n,
    disputed: false,
  });
  assert.equal(cert.cert_id, 1);
  assert.equal(cert.outcome, "Reproduced");

  const vote = normalizeVoteFromRpc(1, {
    reviewer: "GREV1",
    verdict: ["Reproduced"],
    notes_hash: Buffer.alloc(32, 0xcc),
    cast_at: 1_700_000_050n,
  });
  assert.equal(vote.bounty_id, 1);
  assert.equal(vote.verdict, "Reproduced");
  assert.equal(vote.notes_hash, "cc".repeat(32));

  const reviewer = normalizeReviewerFromRpc({
    reviewer: "GREV1",
    domain: "CS_SYS",
    affiliation_hash: Buffer.alloc(32, 0x11),
    active: true,
    verdicts_submitted: 3n,
    quorum_agreements: 2n,
    registered_at: 1_700_000_000n,
  });
  assert.equal(reviewer.address, "GREV1");
  assert.equal(reviewer.quorum_agreements, 2);
});
