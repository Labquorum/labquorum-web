import { Address, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import type {
  CertificateChallenge,
  ChallengeBondConfig,
  ChallengeStatus,
  Bounty,
  BountyStatus,
  Certificate,
  Reviewer,
  VerdictOutcome,
  VerdictVote,
} from "./types.js";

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

export function scOptionAddress(addr?: string | null): xdr.ScVal {
  return addr && addr.trim() ? scAddress(addr.trim()) : xdr.ScVal.scvVoid();
}

export function scBool(val: boolean): xdr.ScVal {
  return nativeToScVal(val, { type: "bool" });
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

export function scBountyStatus(status: BountyStatus): xdr.ScVal {
  return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(status)]);
}

export function scVec(items: xdr.ScVal[]): xdr.ScVal {
  return xdr.ScVal.scvVec(items);
}

/**
 * Computes the deterministic 65-byte SHA-256 commitment preimage expected by
 * `BountyEscrow.commit_verdict` / `BountyEscrow.reveal_verdict`.
 */
export async function computeVerdictCommitmentHex(
  verdict: VerdictOutcome,
  notesHashHex: string,
  saltHex: string
): Promise<string> {
  const tagMap: Record<VerdictOutcome, number> = {
    Reproduced: 1,
    FailedToReproduce: 2,
    Inconclusive: 3,
  };
  const notes = hexToBytes32(notesHashHex);
  const salt = hexToBytes32(saltHex);
  const preimage = new Uint8Array(65);
  preimage[0] = tagMap[verdict];
  preimage.set(notes, 1);
  preimage.set(salt, 33);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", preimage);
  return bytesToHex(new Uint8Array(digest));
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

function normalizeEnumString(raw: unknown): string {
  if (Array.isArray(raw) && raw.length > 0) {
    return String(raw[0]);
  }
  return String(raw ?? "");
}

function normalizeHash(raw: unknown): string | undefined {
  if (!raw) return undefined;
  if (raw instanceof Uint8Array || Buffer.isBuffer(raw)) {
    return bytesToHex(raw);
  }
  if (typeof raw === "string") {
    return raw.replace(/^0x/i, "").toLowerCase();
  }
  return undefined;
}

export function normalizeBountyFromRpc(raw: Record<string, unknown>): Bounty {
  const outcomeStr = normalizeEnumString(raw.final_outcome);
  return {
    id: Number(raw.id ?? 0),
    sponsor: String(raw.sponsor ?? ""),
    title: String(raw.title ?? ""),
    artifact_hash: normalizeHash(raw.artifact_hash) ?? "",
    rubric_uri: String(raw.rubric_uri ?? ""),
    domain: String(raw.domain ?? ""),
    reward_amount: Number(raw.reward_amount ?? 0),
    reviewer_pool: Number(raw.reviewer_pool ?? 0),
    required_quorum: Number(raw.required_quorum ?? 0),
    claim_deadline: Number(raw.claim_deadline ?? 0),
    status: normalizeEnumString(raw.status) as BountyStatus,
    claimant: raw.claimant ? String(raw.claimant) : undefined,
    claim_bond_held: Number(raw.claim_bond_held ?? 0),
    claim_expires_at: Number(raw.claim_expires_at ?? 0),
    report_hash: normalizeHash(raw.report_hash),
    report_uri: raw.report_uri ? String(raw.report_uri) : undefined,
    review_expires_at: Number(raw.review_expires_at ?? 0),
    reproduced_votes: Number(raw.reproduced_votes ?? 0),
    failed_votes: Number(raw.failed_votes ?? 0),
    inconclusive_votes: Number(raw.inconclusive_votes ?? 0),
    final_outcome:
      outcomeStr && outcomeStr !== "Pending"
        ? (outcomeStr as VerdictOutcome)
        : undefined,
    certificate_id:
      raw.certificate_id !== null && raw.certificate_id !== undefined
        ? Number(raw.certificate_id)
        : undefined,
    created_at: Number(raw.created_at ?? 0),
  };
}

export function normalizeCertFromRpc(raw: Record<string, unknown>): Certificate {
  return {
    cert_id: Number(raw.cert_id ?? 0),
    bounty_id: Number(raw.bounty_id ?? 0),
    artifact_hash: normalizeHash(raw.artifact_hash) ?? "",
    target_uri: String(raw.target_uri ?? ""),
    report_hash: normalizeHash(raw.report_hash) ?? "",
    report_uri: String(raw.report_uri ?? ""),
    domain: String(raw.domain ?? ""),
    replicator: String(raw.replicator ?? ""),
    outcome: normalizeEnumString(raw.outcome) as VerdictOutcome,
    quorum_votes: Number(raw.quorum_votes ?? 0),
    issued_at: Number(raw.issued_at ?? 0),
    disputed: Boolean(raw.disputed),
  };
}

export function normalizeVoteFromRpc(
  bountyId: number,
  raw: Record<string, unknown>
): VerdictVote {
  return {
    bounty_id: bountyId,
    reviewer: String(raw.reviewer ?? ""),
    verdict: normalizeEnumString(raw.verdict) as VerdictOutcome,
    notes_hash: normalizeHash(raw.notes_hash) ?? "",
    cast_at: Number(raw.cast_at ?? 0),
  };
}

export function normalizeReviewerFromRpc(raw: Record<string, unknown>): Reviewer {
  return {
    address: String(raw.reviewer ?? raw.address ?? ""),
    domain: String(raw.domain ?? ""),
    affiliation_hash: normalizeHash(raw.affiliation_hash) ?? "",
    active: Boolean(raw.active),
    verdicts_submitted: Number(raw.verdicts_submitted ?? 0),
    quorum_agreements: Number(raw.quorum_agreements ?? 0),
    registered_at: Number(raw.registered_at ?? 0),
  };
}

/** Normalizes `get_challenge_bond` output; returns null when no bond is configured. */
export function normalizeChallengeBond(raw: unknown): ChallengeBondConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const amount = Number(r.amount ?? 0);
  if (!r.token || !(amount > 0)) return null;
  return { token: String(r.token), amount };
}

export function normalizeChallengeFromRpc(raw: Record<string, unknown>): CertificateChallenge {
  const resolver = raw.resolver;
  return {
    challenge_id: Number(raw.challenge_id ?? 0),
    cert_id: Number(raw.cert_id ?? 0),
    challenger: String(raw.challenger ?? ""),
    evidence_hash: normalizeHash(raw.evidence_hash) ?? "",
    evidence_uri: String(raw.evidence_uri ?? ""),
    opened_at: Number(raw.opened_at ?? 0),
    status: normalizeEnumString(raw.status) as ChallengeStatus,
    resolver: resolver === undefined || resolver === null ? null : String(resolver),
    resolved_at: Number(raw.resolved_at ?? 0),
  };
}
