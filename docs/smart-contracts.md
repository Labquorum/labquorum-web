# Smart Contract Reference

All four contracts are written in Rust using `soroban-sdk 30.0.0` (target `wasm32v1-none`, 7-decimal SEP-41 token units).

> **Upgradeability (v0.6.0+).** Every contract below also exposes `upgrade(new_wasm_hash: BytesN<32>)` (admin only; swaps the WASM in place and emits `contract_upgraded`) and a read-only `version() -> String`. Contract IDs and storage survive upgrades, so integrators can pin the IDs in `deployments/testnet.json`.

## 1. `reviewer_registry`

Maintains accredited domain reviewers, protocol parameters, and historical agreement counters.

| Function | Caller Auth | Parameters | Returns |
|---|---|---|---|
| `initialize` | `admin` | `admin: Address, params: ProtocolParams` | `Result<(), RegistryError>` |
| `nominate_admin` | `admin` | `new_admin: Address` | `Result<(), RegistryError>` |
| `accept_admin` | `pending_admin` | — | `Result<(), RegistryError>` |
| `set_escrow` | `admin` | `escrow: Address` | `Result<(), RegistryError>` |
| `update_params` | `admin` | `params: ProtocolParams` | `Result<(), RegistryError>` |
| `set_domain_steward` | `admin` | `domain: Symbol, steward: Option<Address>` | `Result<(), RegistryError>` |
| `register_reviewer` | `admin` | `reviewer: Address, domain: Symbol, affiliation_hash: BytesN<32>` | `Result<(), RegistryError>` |
| `register_reviewer_by_steward` | `steward` | `steward, reviewer, domain, affiliation_hash` | `Result<(), RegistryError>` |
| `batch_register_reviewers` | `admin` / `steward` | `caller, reviewers, domain, affiliation_hashes` (max 20) | `Result<u32, RegistryError>` |
| `get_domain_steward` | Read-only | `domain: Symbol` | `Option<Address>` |
| `set_reviewer_status` | `admin` | `reviewer: Address, active: bool` | `Result<(), RegistryError>` |
| `set_reviewer_status_by_steward` | `admin` / `steward` | `caller, reviewer: Address, active: bool` | `Result<(), RegistryError>` |
| `update_affiliation_hash` | `admin` / `steward` | `caller, reviewer: Address, affiliation_hash: BytesN<32>` | `Result<(), RegistryError>` |
| `record_verdict_stats` | `escrow` | `reviewer: Address, agreed_with_quorum: bool` | `Result<(), RegistryError>` |
| `is_active_reviewer` | Read-only | `reviewer: Address, domain: Symbol` | `bool` |
| `get_reviewer` | Read-only | `reviewer: Address` | `Option<ReviewerProfile>` |
| `get_params` | Read-only | — | `Result<ProtocolParams, RegistryError>` |

## 2. `replication_registry`

Stores immutable verification certificates and indexes them by `artifact_hash`.

| Function | Caller Auth | Parameters | Returns |
|---|---|---|---|
| `initialize` | `admin` | `admin: Address` | `Result<(), RepRegistryError>` |
| `nominate_admin` | `admin` | `new_admin: Address` | `Result<(), RepRegistryError>` |
| `accept_admin` | `pending_admin` | — | `Result<(), RepRegistryError>` |
| `set_escrow` | `admin` | `escrow: Address` | `Result<(), RepRegistryError>` |
| `mint_certificate` | `escrow` | `bounty_id, artifact_hash, target_uri, report_hash, report_uri, domain, replicator, outcome, quorum_votes` | `Result<u64, RepRegistryError>` |
| `flag_disputed` | `admin` | `cert_id: u64, disputed: bool` | `Result<(), RepRegistryError>` |
| `get_certificate` | Read-only | `cert_id: u64` | `Option<ReplicationCertificate>` |
| `get_certificates_paginated` | Read-only | `offset: u64, limit: u32` | `Vec<ReplicationCertificate>` |
| `get_certs_by_artifact` | Read-only | `artifact_hash: BytesN<32>` | `Vec<u64>` |
| `cert_count` | Read-only | — | `u64` |
| `set_reviewer_registry` | `admin` | `registry: Address` | `Result<(), RepRegistryError>` |
| `open_challenge` | `challenger` | `challenger, cert_id: u64, evidence_hash: BytesN<32>, evidence_uri: String` | `Result<u64, RepRegistryError>` |
| `resolve_challenge` | `admin` or domain steward | `resolver, challenge_id: u64, upheld: bool` | `Result<(), RepRegistryError>` |
| `get_challenge` | Read-only | `challenge_id: u64` | `Option<CertificateChallenge>` |
| `get_cert_challenges` | Read-only | `cert_id: u64` | `Vec<u64>` |
| `get_open_challenge` | Read-only | `cert_id: u64` | `Option<u64>` |
| `set_challenge_bond` | `admin` | `token: Address, amount: i128` (0 disables) | `Result<(), RepRegistryError>` |
| `get_challenge_bond` | Read-only | — | `Option<ChallengeBondConfig>` |
| `get_challenge_bond_held` | Read-only | `challenge_id: u64` | `Option<ChallengeBond>` |
| `get_challenges_paginated` | Read-only | `offset: u64, limit: u32` (max 25) | `Vec<CertificateChallenge>` |
| `challenge_count` | Read-only | — | `u64` |

## 3. `bounty_escrow`

Holds USDC deposits and claimant bonds, validates reviewer quorums, and triggers certificate minting.

| Function | Caller Auth | Parameters | Returns |
|---|---|---|---|
| `initialize` | `admin` | `admin, token, reviewer_registry, replication_registry, treasury` | `Result<(), EscrowError>` |
| `nominate_admin` | `admin` | `new_admin: Address` | `Result<(), EscrowError>` |
| `accept_admin` | `pending_admin` | — | `Result<(), EscrowError>` |
| `update_treasury` | `admin` | `new_treasury: Address` | `Result<(), EscrowError>` |
| `create_bounty` | `sponsor` | `sponsor, title, artifact_hash, rubric_uri, domain, reward_amount, reviewer_pool, required_quorum, claim_deadline` | `Result<u64, EscrowError>` |
| `top_up_bounty` | `sponsor` | `sponsor: Address, bounty_id: u64, additional_amount: i128` | `Result<i128, EscrowError>` |
| `top_up_bounty_with_pool` | `sponsor` | `sponsor, bounty_id, reward_delta: i128, pool_delta: i128` | `Result<i128, EscrowError>` |
| `extend_claim_deadline` | `sponsor` | `sponsor: Address, bounty_id: u64, new_deadline: u64` | `Result<(), EscrowError>` |
| `cancel_bounty` | `sponsor` | `sponsor: Address, bounty_id: u64` | `Result<(), EscrowError>` |
| `claim_bounty` | `claimant` | `claimant: Address, bounty_id: u64` | `Result<(), EscrowError>` |
| `slash_expired_claim` | `caller` | `caller: Address, bounty_id: u64` | `Result<(), EscrowError>` |
| `submit_replication` | `claimant` | `claimant, bounty_id, report_hash, report_uri` | `Result<(), EscrowError>` |
| `cast_verdict` | `reviewer` | `reviewer, bounty_id, verdict: VerdictOutcome, notes_hash` | `Result<(), EscrowError>` |
| `commit_verdict` | `reviewer` | `reviewer, bounty_id, commitment: BytesN<32>` | `Result<(), EscrowError>` |
| `reveal_verdict` | `reviewer` | `reviewer, bounty_id, verdict, notes_hash, salt: BytesN<32>` | `Result<(), EscrowError>` |
| `expire_bounty` | `caller` | `caller: Address, bounty_id: u64` | `Result<(), EscrowError>` |
| `batch_expire_bounties` | `caller` | `caller: Address, bounty_ids: Vec<u64>` (max 20) | `Result<u32, EscrowError>` |
| `get_bounty` | Read-only | `bounty_id: u64` | `Option<Bounty>` |
| `get_bounties_paginated` | Read-only | `offset: u64, limit: u32` | `Vec<Bounty>` |
| `get_bounties_by_status` | Read-only | `status: BountyStatus, offset: u64, limit: u32` | `Vec<Bounty>` |
| `get_votes` | Read-only | `bounty_id: u64` | `Vec<VoteRecord>` |
| `get_verdict_commitment` | Read-only | `bounty_id: u64, reviewer: Address` | `Option<BytesN<32>>` |
| `get_committers` | Read-only | `bounty_id: u64` | `Vec<Address>` |

## 4. `test_faucet` (Testnet Only)

SEP-41 fungible test token with `faucet_drip(to: Address) -> i128` (100 USDC per 24h cooldown per wallet) and admin `batch_mint(recipients: Vec<Address>, amount_each: i128) -> u32` (up to 50 workshop addresses per call).
