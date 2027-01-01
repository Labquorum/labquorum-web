<p align="center">
  <img src=".github/assets/banner.svg" alt="LabQuorum" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/Labquorum/labquorum-web/actions/workflows/ci.yml">
    <img src="https://github.com/Labquorum/labquorum-web/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <img src="https://img.shields.io/badge/next.js-16.5-black" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/stellar--sdk-17.5.0-blue" alt="stellar-sdk 17.5.0" />
  <img src="https://img.shields.io/badge/license-Apache--2.0-green" alt="Apache 2.0" />
</p>

# LabQuorum — Web App, SDK & Docs | [Live App](https://labquorum.vercel.app) | [Live Docs](https://labquorum.github.io/labquorum-web/)

Monorepo containing the **@labquorum/sdk** TypeScript package, **Next.js 16** web application (`apps/web`), and GitBook-compatible documentation (`docs/`) for the **LabQuorum** open-science replication protocol on Stellar.

## Monorepo Structure

```text
labquorum-web/
├── packages/sdk/    # @labquorum/sdk — Soroban tx builders, XDR helpers, indexer client
├── apps/web/        # Next.js 16 App Router UI + Stellar Wallets Kit signing
└── docs/            # Protocol mechanics, contract reference, user & developer guides
```

## Try It in Five Minutes (Stellar Testnet)

The app is live at **[labquorum.vercel.app](https://labquorum.vercel.app)**. Start with the seeded certificate: [labquorum.vercel.app/certificates/1](https://labquorum.vercel.app/certificates/1).

1. Install [Freighter](https://freighter.app) and switch it to **Testnet**.
2. Open [`/faucet`](https://labquorum.vercel.app/faucet), connect your wallet, click **1. Fund Testnet XLM (Friendbot)**, then **2. Mint 100 Test USDC**.
3. Open [`/bounties/create`](https://labquorum.vercel.app/bounties/create), hash a local file or repo URL in-browser, and fund a replication bounty.
4. Claim a bounty with a refundable 10% bond, submit a report URI + SHA-256, and watch accredited reviewers finalize and mint a certificate on `/verify`.
5. Share the certificate at `/certificates/<id>`: one link with the artifact and report hashes, the bounty, every challenge, the 30-day challenge window, BibTeX and an embeddable status badge. `/certificates/1` is the seeded Testnet certificate.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FLabquorum%2Flabquorum-web&root-directory=apps%2Fweb&env=NEXT_PUBLIC_INDEXER_URL&envDescription=Base%20URL%20of%20a%20running%20labquorum-indexer%20(e.g.%20https%3A%2F%2Flabquorum-indexer.onrender.com)&project-name=labquorum)

Set the project root to `apps/web` (the button does this). The only required variable is `NEXT_PUBLIC_INDEXER_URL`; RPC, network and contract IDs default to the live Testnet deployment (see `apps/web/.env.example` to override them). Without an indexer the app still reads bounties and certificates directly from Soroban RPC. Link previews (Open Graph images for `/certificates/<id>`) use Vercel's production domain automatically; elsewhere set `NEXT_PUBLIC_SITE_URL` to the public origin.

## Quick Start

```bash
cp apps/web/.env.example apps/web/.env.local
pnpm install
pnpm --filter @labquorum/sdk test
pnpm --filter @labquorum/web build
pnpm dev
```

## Related Repositories

- [`labquorum-contracts`](https://github.com/Labquorum/labquorum-contracts) — Rust / Soroban smart contracts (live on Testnet)
- [`labquorum-indexer`](https://github.com/Labquorum/labquorum-indexer) — Go Soroban RPC event indexer and REST API

## Maintainers

| Maintainer | GitHub | Role |
|---|---|---|
| Maintainer | [@smog123](https://github.com/smog123) | TypeScript SDK, Web App & Docs |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

<a href="https://github.com/Labquorum/labquorum-web/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Labquorum/labquorum-web" alt="Contributors" />
</a>
