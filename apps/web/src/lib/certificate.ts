import { CHALLENGE_WINDOW_SECS, type Certificate, type CertificateChallenge } from "@labquorum/sdk";

export type CertificateStanding =
  | { kind: "disputed" }
  | { kind: "challenged"; challengeId: number }
  | { kind: "open-window"; daysLeft: number }
  | { kind: "final" };

/** Where a certificate stands: disputed, under challenge, still challengeable, or final. */
export function certificateStanding(
  cert: Certificate,
  challenges: CertificateChallenge[],
  nowSecs = Math.floor(Date.now() / 1000)
): CertificateStanding {
  if (cert.disputed) return { kind: "disputed" };
  const open = challenges.find((c) => c.status === "Open");
  if (open) return { kind: "challenged", challengeId: open.challenge_id };
  const closesAt = cert.issued_at + CHALLENGE_WINDOW_SECS;
  if (nowSecs < closesAt) return { kind: "open-window", daysLeft: Math.ceil((closesAt - nowSecs) / 86_400) };
  return { kind: "final" };
}
