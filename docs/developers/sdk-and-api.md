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
import { LabQuorumClient, parseUSDCToStroops } from "@labquorum/sdk";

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

const bounties = await client.listBounties({ status: "Open", domain: "CS_SYS" });
const tx = await client.buildClaimBountyTx("GCLAIMANT...", bounties[0].id);
```

## Indexer REST API (`labquorum-indexer`)

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Service status, last indexed ledger, contract IDs |
| `GET` | `/api/v1/stats` | Protocol totals (`total_bounties`, `total_certificates`, `total_escrowed`) |
| `GET` | `/api/v1/bounties` | Filterable by `status`, `domain`, `sponsor`, `claimant`, `limit`, `offset` |
| `GET` | `/api/v1/bounties/{id}` | Bounty state, votes, linked certificate, and rubric metadata |
| `POST` | `/api/v1/bounties/metadata` | Store DOI, repo URL, summary, and reproduction steps |
| `GET` | `/api/v1/certificates` | List all minted certificates (`limit`, `offset`) |
| `GET` | `/api/v1/certificates/feed.json` | JSON Feed 1.1 of latest 50 minted replication certificates |
| `GET` | `/api/v1/certificates/by-artifact/{hash}` | Look up replication certificates by SHA-256 |
| `GET` | `/api/v1/reviewers` | List accredited reviewers |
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
  "last_ledger": 1045912
}
```
