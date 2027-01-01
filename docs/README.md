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

## Testnet Walkthrough

Follow these three steps on Stellar Testnet to mint test tokens, sponsor a replication bounty, and inspect a minted certificate.

### 1. Fund Testnet XLM & Mint Test USDC (`/faucet`)

Connect Freighter on **Stellar Testnet**, fund 10,000 Testnet XLM via Friendbot, and click **2. Mint 100 Test USDC** (24h cooldown). Workshop coordinators can also batch-mint up to 50 cohort wallets in a single transaction.

![LabQuorum Testnet Faucet Walkthrough](assets/faucet-walkthrough.png)

### 2. Hash an Artifact & Sponsor a Bounty (`/bounties/create`)

Select an academic domain (`CS_SYS`, `STEM`, `BIOMED`, `ECON`, `OER`), compute the 64-character SHA-256 commitment from a local tarball, repository URL, or Pinata IPFS archive, and lock `reward_amount + reviewer_pool` USDC into `BountyEscrow`.

![LabQuorum Create Bounty Walkthrough](assets/create-bounty-walkthrough.png)

### 3. Verify Replication Certificates & Embed README Badges (`/verify`)

Verify any dataset or code archive by SHA-256, export RFC-4180 CSV or BibTeX citations, browse certificates by domain, or embed a live SVG verification badge (`/api/badge/<sha256>`) directly in your repository README. The copied Markdown links the badge to `/verify?hash=<sha256>`, which opens the certificate directly.

![LabQuorum Verify Certificate Walkthrough](assets/verify-certificate-walkthrough.png)

## Testnet Quickstart & Developer FAQ

- **How do I get Testnet XLM and LabQuorum USDC?**
  Open `/faucet`, connect Freighter on Stellar Testnet, fund 10,000 Testnet XLM via Friendbot, and click **Mint 100 Test USDC** (24-hour per-wallet cooldown). Cohort workshops can also batch-mint via `TestFaucetToken.batch_mint`.
- **How are academic reviewers accredited without a central bottleneck?**
  Protocol governance can delegate per-domain `DomainSteward` addresses (`CS_SYS`, `STEM`, `BIOMED`, `ECON`, `OER`) via `/steward`. Any active steward can directly accredit reviewers within their domain using `register_reviewer_by_steward` and inspect reviewer agreement stats.
- **How does Blinded Commit-Reveal prevent reviewer herding?**
  On `/bounties/[id]`, reviewers can switch to **Blinded Commit-Reveal**, generate a 32-byte random salt (with downloadable JSON backup), commit `sha256(outcome_tag || notes_hash || salt)` on-chain via `commit_verdict`, and later reveal via `reveal_verdict` once peer reviewers have committed.
- **Where are the machine-readable feeds and OpenAPI docs?**
  The Go indexer exposes `/api/v1/certificates/feed.xml` (Atom 1.0), `/api/v1/certificates/feed.json` (JSON Feed 1.1), `/api/v1/bounties/export.csv` (RFC-4180 grant audit CSV), `/openapi.yaml` (OpenAPI 3.1), `/docs` (interactive Scalar explorer), and `/metrics` (Prometheus gauges and counters).
