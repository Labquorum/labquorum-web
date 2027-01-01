# Replicating & Reviewing

## For Replicators (Students, TAs, Researchers)

1. Browse `Open` bounties on the home feed and review the rubric, DOI, and reproduction steps.
2. Ensure you hold enough USDC to cover the 10% anti-sybil bond (minimum 5 USDC).
3. Click **Claim Bounty** and sign `claim_bounty`. You now hold an exclusive 7-day window.
4. Run the experiment locally, capture logs, checksums, and outputs, and publish your report to IPFS or a pinned GitHub Gist.
5. Hash your report and submit `report_hash` + `report_uri` before the 7-day claim window expires.
6. Once the reviewer quorum finalizes `Reproduced` or `FailedToReproduce`, your reward plus your 10% bond arrive automatically in your wallet.

## For Accredited Reviewers

1. Only addresses registered in `reviewer_registry` for the matching domain (or `ALL`) can vote.
2. Conflict-of-interest checks prevent the sponsor or claimant from voting on their own bounty.
3. Open a `Submitted` bounty, run or audit the replicator's evidence against the rubric, and submit a verdict (`cast_verdict` directly or **Blinded Commit-Reveal**):
   - **`Reproduced`**: The artifact runs and matches the stated scientific/curriculum claims.
   - **`FailedToReproduce`**: The replicator followed the rubric rigorously and demonstrated a genuine non-reproduction.
   - **`Inconclusive`**: The submission is incomplete, untested, or spam.
4. **Blinded Commit-Reveal Mode (Anti-Herding)**:
   - Switch the reviewer voting card on `/bounties/[id]` to **Blinded Commit-Reveal**.
   - Generate or import a 32-byte secret salt and download the `.json` salt backup before signing `1. Commit Blinded Verdict` (`commit_verdict`).
   - Once fellow reviewers commit, sign `2. Reveal & Settle` (`reveal_verdict`) with your original verdict, notes, and salt to verify the `sha256(outcome_tag || notes_hash || salt)` commitment on-chain.
5. Reviewers in the winning quorum split `reviewer_pool` equally, and their agreement statistics appear on `/dashboard` and `/steward`.

## Your Public Replication Portfolio

Every certificate you earn is aggregated at `/replicators/<your G-address>` in the web app: outcome counts, disputes, domains, USDC earned and each certificate with links to its bounty, report and challenge history. Use **Copy Portfolio Link** to add it to a CV, graduate-school application or lab-position request, and **Export BibTeX** to cite your replications. The `/replicators` page ranks contributors by undisputed certificates, so a disputed certificate never helps your rank.

Each certificate also has its own page at `/certificates/<id>`. It shows whether the certificate is final, still inside its 30-day challenge window, under challenge or disputed, lists every challenge, and offers BibTeX plus a README badge that links back to the page. Share this link when someone needs to check a single result. Pasted into Slack, X, LinkedIn or Mastodon, the link unfolds into a card with the outcome, domain, verdict count and current challenge status.

## Your Public Reviewer Profile

Every accredited reviewer has a page at `/reviewers/<your-G-address>`, linked from the **Reviewers** leaderboard and from the vote list on each bounty. It shows your domain, accreditation date, affiliation hash, how many verdicts you cast, how often they matched the final quorum (agreement rate), your recent verdicts and your on-chain activity.

## Following Activity in a Feed Reader

Every activity panel has a **Subscribe** link to an Atom feed on the indexer (`/api/v1/activity/feed.xml`). Subscribe on a bounty page to hear about claims, submissions, verdicts and the certificate; subscribe on a profile to follow one address. The feed accepts `bounty_id`, `cert_id`, `actor` and `kind`, so you can also build narrower feeds by hand, for example `?kind=challenge_opened` for new challenges.

