# Contributing to LabQuorum

LabQuorum participates in the **Stellar Wave Program** on Drips across three repositories:

1. `labquorum-contracts` — Rust / Soroban smart contracts
2. `labquorum-indexer` — Go Soroban RPC indexer + PostgreSQL API
3. `labquorum-web` — TypeScript SDK, Next.js frontend, and documentation

## Workflow

1. Pick an open issue labeled for the current Wave or marked `good first issue`.
2. Fork the target repository and create a branch (`feat/issue-name` or `fix/issue-name`).
3. Run the local test suite before opening a PR:
   - Contracts: `cargo test && stellar contract build`
   - Indexer: `go test -race ./...`
   - Web/SDK: `pnpm typecheck && pnpm test && pnpm build`
4. Open a pull request referencing the issue number (`Closes #12`).
