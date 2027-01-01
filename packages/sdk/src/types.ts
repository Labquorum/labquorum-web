export type BountyStatus =
  | "Open"
  | "Claimed"
  | "Submitted"
  | "Finalized"
  | "Expired"
  | "Cancelled";

export type VerdictOutcome =
  | "Reproduced"
  | "FailedToReproduce"
  | "Inconclusive";

export type AcademicDomain = "CS_SYS" | "STEM" | "BIOMED" | "ECON" | "OER" | "ALL";

export interface Reviewer {
  address: string;
  domain: string;
  affiliation_hash: string;
  active: boolean;
  verdicts_submitted: number;
  quorum_agreements: number;
  registered_at: number;
}

export interface DomainSteward {
  domain: string;
  steward: string;
  updated_at: number;
}

export interface Bounty {
  id: number;
  sponsor: string;
  title: string;
  artifact_hash: string;
  rubric_uri: string;
  domain: string;
  reward_amount: number;
  reviewer_pool: number;
  required_quorum: number;
  claim_deadline: number;
  status: BountyStatus;
  claimant?: string;
  claim_bond_held: number;
  claim_expires_at: number;
  report_hash?: string;
  report_uri?: string;
  review_expires_at: number;
  reproduced_votes: number;
  failed_votes: number;
  inconclusive_votes: number;
  final_outcome?: VerdictOutcome;
  certificate_id?: number;
  created_at: number;
}

export interface VerdictVote {
  bounty_id: number;
  reviewer: string;
  verdict: VerdictOutcome;
  notes_hash: string;
  cast_at: number;
}

export interface VerdictCommitment {
  bounty_id: number;
  reviewer: string;
  commitment: string;
  committed_at: number;
}

export interface Certificate {
  cert_id: number;
  bounty_id: number;
  artifact_hash: string;
  target_uri: string;
  report_hash: string;
  report_uri: string;
  domain: string;
  replicator: string;
  outcome: VerdictOutcome;
  quorum_votes: number;
  issued_at: number;
  disputed: boolean;
}

export interface BountyMetadata {
  artifact_hash: string;
  doi: string;
  repo_url: string;
  summary: string;
  reproduction_steps: string;
  created_at: string;
}

export interface BountyDetail {
  bounty: Bounty;
  votes: VerdictVote[];
  commitments?: VerdictCommitment[];
  pending_commitments?: number;
  certificate?: Certificate;
  metadata?: BountyMetadata;
}

export interface PaginatedCertificates {
  certificates: Certificate[];
  total: number;
  limit: number;
  offset: number;
}

export interface PaginatedBounties {
  bounties: Bounty[];
  total: number;
  limit: number;
  offset: number;
  next_offset?: number;
  query?: string;
}

export interface ProtocolStats {
  total_bounties: number;
  open_bounties: number;
  finalized_bounties: number;
  total_certificates: number;
  active_reviewers: number;
  total_escrowed: number;
  total_paid_out: number;
  last_ledger: number;
  /** Certificate challenge counters (indexer v0.6+; absent on older indexers). */
  disputed_certificates?: number;
  total_challenges?: number;
  open_challenges?: number;
  upheld_challenges?: number;
  rejected_challenges?: number;
}

export interface ReviewerStats {
  reviewer: Reviewer;
  agreement_rate_pct: number;
  verdicts_indexed: number;
  recent_verdicts: VerdictVote[];
}

export interface ReviewerLeaderboardEntry {
  reviewer: Reviewer;
  agreement_rate_pct: number;
}

export interface PaginatedReviewerLeaderboard {
  reviewers: ReviewerLeaderboardEntry[];
  total: number;
  limit: number;
  offset: number;
}

export interface DomainSummary {
  domain: string;
  total_bounties: number;
  open_bounties: number;
  finalized_bounties: number;
  total_certificates: number;
  active_reviewers: number;
  total_escrowed: number;
  total_paid_out: number;
}

export interface LabQuorumContracts {
  reviewerRegistryId: string;
  replicationRegistryId: string;
  bountyEscrowId: string;
  testFaucetId: string;
}

export interface LabQuorumConfig {
  rpcUrl: string;
  networkPassphrase: string;
  indexerUrl: string;
  contracts: LabQuorumContracts;
}

export type ChallengeStatus = "Open" | "Upheld" | "Rejected";

/** Seconds after issuance during which a certificate can be challenged (30 days). */
export const CHALLENGE_WINDOW_SECS = 2_592_000;

export interface CertificateChallenge {
  challenge_id: number;
  cert_id: number;
  challenger: string;
  evidence_hash: string;
  evidence_uri: string;
  opened_at: number;
  status: ChallengeStatus;
  resolver?: string | null;
  resolved_at: number;
  /** Bond the challenger locked, in token stroops (0 or absent when none). Indexer v0.7+. */
  bond_amount?: number;
  /** Who received the bond: the challenger if upheld, the replicator if rejected. */
  bond_recipient?: string | null;
}

/** Bond required to open a challenge, as configured on replication_registry (v0.7+). */
export interface ChallengeBondConfig {
  token: string;
  /** Amount in token stroops. */
  amount: number;
}

export interface PaginatedChallenges {
  challenges: CertificateChallenge[];
  total: number;
  limit: number;
  offset: number;
}

export interface ReplicatorProfile {
  address: string;
  certificates_total: number;
  reproduced: number;
  failed_to_reproduce: number;
  disputed: number;
  /** USDC stroops earned from finalized bounties. */
  total_earned: number;
  domains: string[];
  first_certified_at: number;
  last_certified_at: number;
  certificates?: Certificate[];
}

export interface PaginatedReplicators {
  replicators: ReplicatorProfile[];
  total: number;
  limit: number;
  offset: number;
}

/** Contract event names the indexer records in the activity feed. */
export type ActivityKind =
  | "reviewer_registered"
  | "reviewer_status_updated"
  | "reviewer_affiliation_updated"
  | "steward_updated"
  | "bounty_created"
  | "bounty_topped_up"
  | "bounty_pool_topped_up"
  | "bounty_deadline_extended"
  | "bounty_cancelled"
  | "bounty_claimed"
  | "claim_slashed"
  | "replication_submitted"
  | "submission_rejected"
  | "verdict_committed"
  | "verdict_cast"
  | "bounty_finalized"
  | "bounty_expired"
  | "certificate_minted"
  | "certificate_disputed"
  | "challenge_opened"
  | "challenge_resolved"
  | "challenge_bond_settled"
  | "challenge_bond_updated";

export interface ActivityEvent {
  id: string;
  ledger: number;
  /** Ledger close time, Unix seconds. */
  at: number;
  kind: ActivityKind;
  contract?: string;
  bounty_id?: number;
  cert_id?: number;
  challenge_id?: number;
  actor?: string;
  domain?: string;
  /** Amount in USDC stroops, when the event moves or locks funds. */
  amount?: number;
  /** Verdict, outcome, Upheld/Rejected, reopened, expired, active/inactive. */
  detail?: string;
}

export interface PaginatedActivity {
  events: ActivityEvent[];
  total: number;
  limit: number;
  offset: number;
}
