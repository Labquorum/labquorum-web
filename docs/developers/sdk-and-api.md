# Developer Guide: SDK, API & Local Setup

## Architecture Topology

```
User Browser (Next.js + Freighter)
  ├── Direct Soroban RPC writes (create, claim, submit, vote, faucet)
  └── Reads & Metadata ──▶ Go Indexer API (Render) ──▶ PostgreSQL (Render)
                              ▲
                              └── Polls Soroban RPC getEvents
```

## TypeScript SDK (`@labquorum/sdk`)

```ts
import {
  LabQuorumClient,
  computeVerdictCommitmentHex,
  parseUSDCToStroops,
} from "@labquorum/sdk";

const client = new LabQuorumClient({
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  indexerUrl: "http://localhost:8080",
  contracts: {
    reviewerRegistryId: process.env.NEXT_PUBLIC_REVIEWER_REGISTRY_ID!,
    replicationRegistryId: process.env.NEXT_PUBLIC_REPLICATION_REGISTRY_ID!,
    bountyEscrowId: process.env.NEXT_PUBLIC_BOUNTY_ESCROW_ID!,
    testFaucetId: process.env.NEXT_PUBLIC_TEST_FAUCET_ID!,
  },
});

const page = await client.searchBountiesPage("raft", { domain: "CS_SYS", limit: 12 });
const tx = await client.buildClaimBountyTx("GCLAIMANT...", page.bounties[0].id);

// Two-phase blinded commit-reveal verdict
const commitmentHex = await computeVerdictCommitmentHex("Reproduced", notesHashHex, saltHex);
const commitTx = await client.buildCommitVerdictTx({
  reviewer: "GREVIEWER...",
  bountyId: 1,
  commitmentHex,
});

// Public certificate challenges
const openTx = await client.buildOpenChallengeTx({
  challenger: "GCHALLENGER...",
  certId: 1,
  evidenceHashHex,
  evidenceUri: "ipfs://bafy...",
});
const open = await client.listChallenges({ status: "Open" });
const ruling = await client.buildResolveChallengeTx({
  resolver: "GSTEWARD...",
  challengeId: open[0].challenge_id,
  upheld: true,
});
```

## Indexer REST API (`labquorum-indexer`)

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Service status, last indexed ledger, contract IDs |
| `GET` | `/metrics` | Prometheus metrics for sync lag, errors, and escrow totals |
| `GET` | `/openapi.yaml` | OpenAPI 3.1 YAML specification |
| `GET` | `/docs` | Interactive Scalar OpenAPI documentation explorer |
| `GET` | `/api/v1/stats` | Protocol totals (`total_bounties`, `total_certificates`, `total_escrowed`) |
| `GET` | `/api/v1/domains` | Per-domain breakdown of bounties, certificates, reviewers, and escrow |
| `GET` | `/api/v1/bounties` | Filterable by `status`, `domain`, `sponsor`, `claimant`, `limit`, `offset` |
| `GET` | `/api/v1/bounties/search` | Search title, SHA-256, domain, DOI, and summary |
| `GET` | `/api/v1/bounties/export.csv` | Export filtered bounty ledger as RFC-4180 CSV |
| `GET` | `/api/v1/bounties/{id}` | Bounty state, votes, pending commitments, certificate, and metadata |
| `POST` | `/api/v1/bounties/metadata` | Store DOI, repo URL, summary, and reproduction steps |
| `GET` | `/api/v1/certificates` | List minted certificates (`artifact_hash`, `domain`, `outcome`, `replicator`, `disputed`, `limit`, `offset`) |
| `GET` | `/api/v1/certificates/export.csv` | Export filtered replication certificates as RFC-4180 CSV |
| `GET` | `/api/v1/certificates/feed.json` | JSON Feed 1.1 of latest 50 minted replication certificates |
| `GET` | `/api/v1/certificates/feed.xml` | Atom 1.0 XML feed of latest 50 minted replication certificates |
| `GET` | `/api/v1/certificates/{id}` | Get single replication certificate by ID |
| `GET` | `/api/v1/certificates/by-artifact/{hash}` | Look up replication certificates by SHA-256 |
| `GET` | `/api/v1/replicators/leaderboard` | Replicators ranked by undisputed certificates, then USDC earned (`domain`) |
| `GET` | `/api/v1/replicators/{address}` | Replicator portfolio: outcome counts, disputes, earnings, certificates |
| `GET` | `/api/v1/challenges` | List certificate challenges (`status`, `cert_id`, `challenger`, `limit`, `offset`) |
| `GET` | `/api/v1/activity` | Protocol event timeline, newest first (`bounty_id`, `cert_id`, `actor`, `kind`, `limit`, `offset`) |
| `GET` | `/api/v1/activity/feed.xml` | Atom feed of the activity timeline (same filters, 50 newest) |
| `GET` | `/api/v1/challenges/{id}` | Get one challenge with evidence hash/URI and resolution |
| `GET` | `/api/v1/reviewers` | List accredited reviewers (`domain`, `active`) |
| `GET` | `/api/v1/reviewers/leaderboard` | Ranked active reviewers by quorum agreements and agreement rate |
| `GET` | `/api/v1/reviewers/{address}` | Get reviewer profile by Stellar address |
| `GET` | `/api/v1/reviewers/{address}/stats` | Reviewer agreement rate and recent verdict projections |
| `GET` | `/api/v1/stewards` | List active delegated institutional domain stewards |
| `POST` | `/api/v1/verify-artifact` | Hash uploaded content and check matching certificates |

### Sample Response (`GET /api/v1/stats`)

```json
{
  "total_bounties": 3,
  "open_bounties": 1,
  "finalized_bounties": 2,
  "total_certificates": 2,
  "active_reviewers": 3,
  "total_escrowed": 1200000000,
  "total_paid_out": 2400000000,
  "last_ledger": 1045912,
  "disputed_certificates": 0,
  "total_challenges": 1,
  "open_challenges": 0,
  "upheld_challenges": 0,
  "rejected_challenges": 1
}
```

### Activity feed

Every contract event the indexer sees is also stored as a flat timeline entry. Use it for "recent activity" panels, per-bounty timelines or a profile's history:

```ts
const { events, total } = await client.listActivity({ bountyId: 1, limit: 25 });
for (const e of events) {
  // e.kind: "bounty_created" | "bounty_claimed" | "verdict_cast" | "certificate_minted" | "challenge_opened" | ...
  console.log(new Date(e.at * 1000).toISOString(), e.kind, e.actor, e.amount, e.detail);
}

// Is this certificate currently being contested?
const openChallengeId = await client.getOpenChallengeId(1); // number | null
```

`at` is the ledger close time. `amount` is in USDC stroops. `detail` holds the verdict or outcome, `Upheld`/`Rejected` for resolved challenges, and `reopened`/`expired` where relevant.
