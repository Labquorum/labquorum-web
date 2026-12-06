# Sponsoring a Replication Bounty

Sponsors include university instructors, research PIs, textbook maintainers, and grant programs that want independent verification of code, datasets, or lab exercises.

## Prerequisites

1. A Stellar wallet (Freighter, xBull, or Lobstr) switched to **Testnet**.
2. Test XLM for gas (from Friendbot) and test USDC (from `/faucet` in the web app).

## Step-by-Step

1. **Prepare the Artifact Digest**: Hash the exact release tarball, dataset manifest, or Git commit archive with SHA-256 (or paste it into the Create Bounty form to hash in-browser).
2. **Upload Rubric & Reproduction Steps**: Publish your acceptance rubric (expected output tables, test suite commands, container image) to IPFS or a public Git repo.
3. **Create the Bounty (`/bounties/create`)**:
   - Select the academic domain (`CS_SYS`, `STEM`, `BIOMED`, `ECON`, or `OER`).
   - Set **Replicator Reward** and **Reviewer Pool** in USDC.
   - Choose `required_quorum` (e.g., `2` or `3` independent reviewers) and `claim_deadline`.
   - Sign the Soroban `create_bounty` transaction.
4. **Cancel or Expire**: If nobody claims your bounty, you can call `cancel_bounty` at any time while `Open`, or `expire_bounty` after `claim_deadline` to recover 100% of your USDC.
