# LabQuorum Documentation

LabQuorum is an open-science and curriculum replication bounty protocol built on Stellar and Soroban.

Universities, research labs, and open-courseware maintainers lock USDC rewards on-chain against specific repository commits, datasets, or lab manuals. Independent student researchers and teaching assistants post a refundable anti-sybil bond to claim a task and submit a content-addressed verification report. Accredited domain reviewers vote on the outcome; once quorum is reached, Soroban settles payouts and mints a permanent replication certificate keyed by artifact SHA-256.

## Why Replication Needs On-Chain Settlement

- **The reproducibility gap**: In *Nature*'s 2016 survey of 1,576 researchers, more than 70% had tried and failed to reproduce another scientist's experiments, and more than 50% failed to reproduce their own.
- **Curriculum rot**: Open-source university labs, computational notebooks, and STEM problem sets break silently across dependency versions every semester.
- **Cross-border payout friction**: Replicators are often graduate students, TAs, and independent researchers outside the sponsor's banking region. A $50–$200 USD wire loses 15%–40% to correspondent bank fees and FX spreads; Stellar settles USDC in ~5 seconds for fractions of a cent.

## How LabQuorum Works Step by Step

1. **Create & Fund**: A sponsor computes the SHA-256 digest of the target repo commit, dataset, or lab manual, deposits `reward_amount + reviewer_pool` in USDC into `BountyEscrow`, and sets a domain (`CS_SYS`, `STEM`, `BIOMED`, `ECON`, `OER`), quorum threshold `k`, and deadline.
2. **Claim with Bond**: A replicator deposits a 10% anti-sybil bond (minimum 5 USDC) to lock an exclusive 7-day replication window. If they abandon the task, anyone can slash the expired claim and roll the forfeited bond into the reward.
3. **Submit Report**: The replicator runs the experiment off-chain and submits the report SHA-256 digest and URI (IPFS or GitHub Gist) within the claim window.
4. **Reviewer Quorum**: Accredited reviewers in that domain inspect the submission and cast signed verdicts (`Reproduced`, `FailedToReproduce`, or `Inconclusive`).
5. **Atomic Settlement & Certificate**: As soon as `k` reviewers agree on `Reproduced` or `FailedToReproduce`, `BountyEscrow` pays the replicator, splits the reviewer fee across concurring voters, returns the bond, and mints a `ReplicationCertificate` on `ReplicationRegistry`.
