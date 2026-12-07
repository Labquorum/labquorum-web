# Protocol Mechanics & Economics

## Bounty State Machine

```
Open ──(cancel_bounty)─────────────────────────▶ Cancelled (100% refund to sponsor)
  │
  ├──(expire_bounty after claim_deadline)──────▶ Expired (100% refund to sponsor)
  │
  ▼ (claim_bounty: locks 10% bond)
Claimed ──(slash_expired_claim after window)───▶ Open (bond added to reward) or Expired
  │
  ▼ (submit_replication: stores report hash/URI)
Submitted ──(expire_bounty after review window)▶ Expired (sponsor refunded, bond returned)
  │
  ├──(cast_verdict reaches k Inconclusive)────▶ Open (bond pays reviewers, bounty intact)
  │
  ▼ (cast_verdict reaches k Reproduced or FailedToReproduce)
Finalized ──▶ Pays replicator + concurring reviewers + mints ReplicationCertificate
```

## Worked Economic Example

Assume protocol parameters are `min_bond_bps = 1000` (10%), `min_bond_amount = 5 USDC`, `claim_window_secs = 604800` (7 days), and `review_window_secs = 432000` (5 days).

1. **Sponsor deposits 120.00 USDC** for a CS Systems lab replication (`required_quorum = 2`):
   - `reward_amount = 100.00 USDC` (`1_000_000_000` stroops)
   - `reviewer_pool = 20.00 USDC` (`200_000_000` stroops)
2. **Claimant stakes 10.00 USDC bond**:
   - `max(100.00 * 10%, 5.00) = 10.00 USDC`
   - Escrow now holds `130.00 USDC`.
3. **Reviewers vote**:
   - Reviewer A votes `FailedToReproduce`.
   - Reviewer B votes `Reproduced`.
   - Reviewer C votes `Reproduced` (quorum `2` reached).
4. **Atomic Settlement**:
   - Replicator receives `100.00 + 10.00 = 110.00 USDC`.
   - Concurring reviewers (B and C) each receive `20.00 / 2 = 10.00 USDC`. Reviewer A receives `0` and gets `quorum_agreements` unincremented.
   - Any integer division remainder (e.g., 1 stroop on a 3-way split) routes to `treasury`.
   - Escrow balance reconciles to `0.00 USDC`.

## Why `FailedToReproduce` Still Pays the Replicator

Negative replications are among the most valuable outputs in science. When a replicator follows the rubric faithfully and proves with evidence that a published lab or paper cannot be reproduced, `FailedToReproduce` reaches quorum, pays the replicator, and publicly records a `FailedToReproduce` certificate under that artifact's SHA-256 hash.

By contrast, incomplete, dishonest, or un-run submissions receive `Inconclusive` votes. When `Inconclusive` reaches quorum, the claimant's 10.00 USDC bond is slashed and split among concurring reviewers, while the sponsor's 120.00 USDC remains in escrow and the bounty reopens.

## Public Certificate Challenges

A quorum can still be wrong — a reviewer may have missed a fabricated log, or a later finding may undercut the replication. Any address **other than the certificate's replicator** can contest a certificate on `replication_registry` within **30 days** of issuance:

1. **Open** — `open_challenge` records the challenger, a SHA-256 of the evidence (rebuttal, re-run logs, notebook diff) and a public evidence URI. Only one challenge per certificate can be open at a time.
2. **Resolve** — the protocol admin, or the steward that `reviewer_registry` lists for the certificate's domain, calls `resolve_challenge`:
   - **Upheld** → the certificate is permanently flagged `disputed: true` and emits `certificate_disputed`. Verifiers, badges and exports surface the flag.
   - **Rejected** → the certificate is unchanged and can be challenged again while its window is open.

### Challenge bonds

To keep challenges honest, the admin can require a bond (`set_challenge_bond`). Testnet requires **5 test USDC**. The bond moves from the challenger to `replication_registry` when the challenge opens, and the amount is fixed for that challenge even if the admin changes it later. On resolution:

- **Upheld** → the bond is refunded to the challenger.
- **Rejected** → the bond is paid to the certificate's replicator, compensating them for defending the result.

`challenge_bond_settled` records each payout. The Challenges page shows the current bond, checks your test-USDC balance before you sign, and lists where each past bond went.

While a challenge is open, the Verify page and the embeddable badge (`/api/badge/<artifact-hash>`) show the certificate as **Under challenge (#id)** instead of its outcome, so readers know the result is being contested. `GET /api/v1/stats` and `/metrics` report open, upheld and rejected challenge counts plus the number of disputed certificates.

Challenges never move funds, so they cannot claw back rewards already paid. The flag is a public credibility signal that downstream verifiers (journals, course portals, hiring committees) can filter on via `GET /api/v1/certificates?disputed=false`.
