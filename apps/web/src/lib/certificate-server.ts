import type { Certificate, CertificateChallenge } from "@labquorum/sdk";
import { getLabQuorumClient } from "@/lib/config";
import { certificateStanding, type CertificateStanding } from "@/lib/certificate";

/** Link previews must render fast even when the indexer or RPC is slow. */
const LOOKUP_TIMEOUT_MS = 4000;

function withTimeout<T>(p: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([
    p.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), LOOKUP_TIMEOUT_MS)),
  ]);
}

export type CertificateSummary = {
  cert: Certificate;
  standing: CertificateStanding;
};

/** Server-side certificate lookup for metadata and preview images: indexer first, then RPC. */
export async function loadCertificateSummary(rawId: string): Promise<CertificateSummary | null> {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const client = getLabQuorumClient();
  const cert = await withTimeout(
    client.getCertificate(id).catch(() => client.getCertificateFromRpc(id)),
    null as Certificate | null
  );
  if (!cert) return null;
  const challenges = await withTimeout(
    client.listChallenges({ certId: id }).catch(() => client.getCertChallengesFromRpc(id)),
    [] as CertificateChallenge[]
  );
  return { cert, standing: certificateStanding(cert, challenges) };
}

export const OUTCOME_LABEL: Record<string, string> = {
  Reproduced: "Reproduced",
  FailedToReproduce: "Failed to reproduce",
  Inconclusive: "Inconclusive",
};

export function standingLabel(s: CertificateStanding): string {
  switch (s.kind) {
    case "disputed":
      return "Disputed";
    case "challenged":
      return `Under challenge #${s.challengeId}`;
    case "open-window":
      return `Challenge window open · ${s.daysLeft}d left`;
    case "final":
      return "Final";
  }
}

/** One-sentence description used for link previews. */
export function certificateDescription({ cert, standing }: CertificateSummary): string {
  const outcome = (OUTCOME_LABEL[cert.outcome] ?? cert.outcome).toLowerCase();
  return (
    `${cert.domain} artifact ${cert.artifact_hash.slice(0, 12)}… ${outcome} by an independent replicator, ` +
    `confirmed by ${cert.quorum_votes} reviewer verdict${cert.quorum_votes === 1 ? "" : "s"} on Stellar. ` +
    `Status: ${standingLabel(standing)}.`
  );
}
