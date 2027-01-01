import { expect, test } from "@playwright/test";

const SEEDED_HASH = "a".repeat(64);

const MOCK_BOUNTY = {
  id: 1,
  sponsor: "GSPONSOR1111111111111111111111111111111111111111111111111",
  title: "TLA+ Raft Safety Specification",
  artifact_hash: SEEDED_HASH,
  rubric_uri: "ipfs://bafybeirubric1",
  domain: "CS_SYS",
  reward_amount: 1_000_000_000,
  reviewer_pool: 200_000_000,
  required_quorum: 2,
  claim_deadline: 1_800_000_000,
  status: "Finalized",
  claimant: "GREP11111111111111111111111111111111111111111111111111111",
  claim_bond_held: 0,
  claim_expires_at: 0,
  report_hash: "b".repeat(64),
  report_uri: "ipfs://bafybeireport1",
  review_expires_at: 0,
  reproduced_votes: 2,
  failed_votes: 0,
  inconclusive_votes: 0,
  final_outcome: "Reproduced",
  certificate_id: 1,
  created_at: 1_796_500_000,
};

const MOCK_CERT = {
  cert_id: 1,
  bounty_id: 1,
  artifact_hash: SEEDED_HASH,
  target_uri: "ipfs://bafybeirubric1",
  report_hash: "b".repeat(64),
  report_uri: "ipfs://bafybeireport1",
  domain: "CS_SYS",
  replicator: "GREP11111111111111111111111111111111111111111111111111111",
  outcome: "Reproduced",
  quorum_votes: 2,
  issued_at: 1_796_558_503,
  disputed: false,
};

const MOCK_ACTIVITY = [
  { id: "e3", ledger: 300, at: 1_796_558_503, kind: "certificate_minted", bounty_id: 1, cert_id: 1, actor: MOCK_CERT.replicator, domain: "CS_SYS", detail: "Reproduced" },
  { id: "e2", ledger: 290, at: 1_796_550_000, kind: "verdict_cast", bounty_id: 1, actor: "GREV1111111111111111111111111111111111111111111111111111111", domain: "CS_SYS", detail: "Reproduced" },
  { id: "e1", ledger: 200, at: 1_796_500_000, kind: "bounty_created", bounty_id: 1, actor: MOCK_BOUNTY.sponsor, domain: "CS_SYS", amount: 1_000_000_000 },
];

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/activity**", (route) => {
    const url = new URL(route.request().url());
    const actor = url.searchParams.get("actor");
    const events = actor ? MOCK_ACTIVITY.filter((e) => e.actor === actor) : MOCK_ACTIVITY;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ events, total: events.length, limit: 20, offset: 0 }),
    });
  });
  await page.route("**/api/v1/stats", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total_bounties: 2,
        open_bounties: 1,
        finalized_bounties: 1,
        total_certificates: 1,
        active_reviewers: 2,
        total_escrowed: 500_000_000,
        total_paid_out: 1_200_000_000,
        last_ledger: 123456,
      }),
    })
  );

  await page.route("**/api/v1/bounties?**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        bounties: [MOCK_BOUNTY],
        total: 1,
        limit: 12,
        offset: 0,
      }),
    })
  );

  await page.route(`**/api/v1/certificates/by-artifact/${SEEDED_HASH}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        artifact_hash: SEEDED_HASH,
        certificates: [MOCK_CERT],
      }),
    })
  );

  await page.route("**/api/v1/bounties/1", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        bounty: { ...MOCK_BOUNTY, status: "Submitted", review_expires_at: 1_900_000_000 },
        votes: [],
        commitments: [],
        pending_commitments: 0,
      }),
    })
  );

  await page.route("**/api/v1/stewards", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        stewards: [
          {
            domain: "CS_SYS",
            steward: "GSTEWARD111111111111111111111111111111111111111111111111",
            updated_at: 1_796_500_000,
          },
        ],
      }),
    })
  );

  await page.route("**/api/v1/domains", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        domains: [
          {
            domain: "CS_SYS",
            total_bounties: 2,
            open_bounties: 1,
            finalized_bounties: 1,
            total_certificates: 1,
            active_reviewers: 2,
            total_escrowed: 500_000_000,
            total_paid_out: 1_200_000_000,
          },
        ],
      }),
    })
  );

  await page.route("**/api/v1/reviewers", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        reviewers: [
          {
            address: "GREV1111111111111111111111111111111111111111111111111111",
            domain: "CS_SYS",
            affiliation_hash: "c".repeat(64),
            active: true,
            verdicts_submitted: 4,
            quorum_agreements: 4,
            registered_at: 1_796_400_000,
          },
        ],
      }),
    })
  );

  await page.route("**/api/v1/reviewers/leaderboard**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        reviewers: [
          {
            reviewer: {
              address: "GREV1111111111111111111111111111111111111111111111111111",
              domain: "CS_SYS",
              affiliation_hash: "c".repeat(64),
              active: true,
              verdicts_submitted: 4,
              quorum_agreements: 4,
              registered_at: 1_796_400_000,
            },
            agreement_rate_pct: 100,
          },
        ],
        total: 1,
        limit: 10,
        offset: 0,
      }),
    })
  );
});

test("home page renders protocol stats and bounty feed", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Fund reproducible science/i })
  ).toBeVisible();
  await expect(page.getByText("TLA+ Raft Safety Specification")).toBeVisible();
  await expect(page.getByText("1 open · 1 certs · 2 rev")).toBeVisible();
  await expect(page.getByRole("link", { name: /Export CSV/i })).toBeVisible();
});

test("create bounty page derives client-side SHA-256 digest", async ({ page }) => {
  await page.goto("/bounties/create");
  await expect(
    page.getByRole("heading", { name: /Fund a Replication Bounty/i })
  ).toBeVisible();

  await page
    .getByPlaceholder("https://github.com/...", { exact: true })
    .fill("https://github.com/Labquorum/labquorum-contracts");
  await page.getByRole("button", { name: "Derive from URL/DOI" }).click();

  const shaInput = page.getByPlaceholder("64-character SHA-256 digest of tarball, dataset, or commit");
  await expect(shaInput).toHaveValue(/^[0-9a-f]{64}$/);
});

test("verify page looks up seeded Certificate #1", async ({ page }) => {
  await page.goto("/verify");
  await expect(
    page.getByRole("heading", { name: /Verify Artifact Reproducibility/i })
  ).toBeVisible();

  await page.getByRole("button", { name: "Try seeded Testnet Certificate #1" }).click();
  await expect(page.getByText(/Certificate #1 · Reproduced/i)).toBeVisible();
  await expect(page.getByText(/CS_SYS · 2 votes/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Export Indexer CSV/i })).toBeVisible();
});

test("badge SVG API returns 200 with image/svg+xml content-type", async ({ request }) => {
  const res = await request.get(`/api/badge/${SEEDED_HASH}`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  const body = await res.text();
  expect(body).toContain("<svg");
  expect(body).toContain("LabQuorum");
});

test("bounty detail renders blinded commit-reveal verdict mode", async ({ page }) => {
  await page.goto("/bounties/1");
  await expect(page.getByText("TLA+ Raft Safety Specification")).toBeVisible();
  await page.getByRole("button", { name: /Blinded Commit-Reveal/i }).click();
  await expect(page.getByText(/Computed SHA-256 Commitment:/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /1\. Commit Blinded Verdict/i })).toBeVisible();
});

test("stewards and faucet pages render indexed governance and setup panels", async ({ page }) => {
  await page.goto("/steward");
  await expect(page.getByRole("heading", { name: /Institutional Domain Stewards/i })).toBeVisible();
  await expect(page.getByText(/Reviewer Quorum Leaderboard/i)).toBeVisible();
  await expect(page.getByText(/Batch Accredit Reviewer Cohort/i)).toBeVisible();
  await expect(page.getByText(/Indexed Reviewer Directory \(1\)/i)).toBeVisible();

  await page.goto("/faucet");
  await expect(page.getByRole("heading", { name: /Testnet Wallet & Faucet Setup/i })).toBeVisible();
  await expect(page.getByText(/Coordinator Workshop Batch Airdrop/i)).toBeVisible();
});

test("challenges page lists docket and loads a certificate from ?cert=", async ({ page }) => {
  await page.route("**/api/v1/challenges?**", (route) =>
    route.fulfill({
      json: {
        challenges: [
          {
            challenge_id: 1,
            cert_id: 1,
            challenger: "GCHAL1111111111111111111111111111111111111111111111111111",
            evidence_hash: "e".repeat(64),
            evidence_uri: "ipfs://bafyevidence",
            opened_at: 1_796_600_000,
            status: "Open",
            resolver: null,
            resolved_at: 0,
            bond_amount: 50_000_000,
          },
          {
            challenge_id: 2,
            cert_id: 1,
            challenger: "GCHAL2222222222222222222222222222222222222222222222222222",
            evidence_hash: "f".repeat(64),
            evidence_uri: "ipfs://bafyevidence2",
            opened_at: 1_796_500_000,
            status: "Rejected",
            resolver: "GSTEWARD11111111111111111111111111111111111111111111111111",
            resolved_at: 1_796_550_000,
            bond_amount: 50_000_000,
            bond_recipient: MOCK_CERT.replicator,
          },
        ],
        total: 2,
        limit: 100,
        offset: 0,
      },
    })
  );
  await page.route("**/api/v1/certificates/1", (route) =>
    route.fulfill({ json: { ...MOCK_CERT, issued_at: Math.floor(Date.now() / 1000) } })
  );

  await page.goto("/challenges?cert=1");
  await expect(page.getByRole("heading", { name: "Certificate Challenges" })).toBeVisible();
  await expect(page.getByText("Challenge #1 · Certificate #1")).toBeVisible();
  await expect(page.getByText(/window \d+d/)).toBeVisible();
  await expect(page.getByText("Bond: 5.00 USDC · locked until resolved")).toBeVisible();
  await expect(page.getByText(/Bond: 5\.00 USDC · paid to replicator/)).toBeVisible();
});

test("replicator portfolio renders stats and certificates", async ({ page }) => {
  await page.route("**/api/v1/replicators/GREP1**", (route) =>
    route.fulfill({
      json: {
        address: MOCK_CERT.replicator,
        certificates_total: 1,
        reproduced: 1,
        failed_to_reproduce: 0,
        disputed: 0,
        total_earned: 1_000_000_000,
        domains: ["CS_SYS"],
        first_certified_at: MOCK_CERT.issued_at,
        last_certified_at: MOCK_CERT.issued_at,
        certificates: [MOCK_CERT],
      },
    })
  );
  await page.goto(`/replicators/${MOCK_CERT.replicator}`);
  await expect(page.getByRole("heading", { name: "Replication Portfolio" })).toBeVisible();
  await expect(page.getByText("100.00")).toBeVisible();
  await expect(page.getByText("Certificate #1 · Reproduced")).toBeVisible();
  await expect(page.getByRole("link", { name: "Certificate #1", exact: true })).toHaveAttribute("href", "/certificates/1");
});

test("activity feed renders on home and as the bounty timeline", async ({ page }) => {
  await page.goto("/");
  const feed = page.getByTestId("activity-feed");
  await expect(feed.getByText("Recent activity")).toBeVisible();
  await expect(feed.getByText(/posted bounty #1 with a \$100(\.00)? reward/)).toBeVisible();
  await expect(feed.getByRole("link", { name: /voted Reproduced on bounty #1/ })).toHaveAttribute("href", "/bounties/1");

  await page.goto("/bounties/1");
  const timeline = page.getByTestId("activity-feed");
  await expect(timeline.getByText("Bounty timeline")).toBeVisible();
  await expect(timeline.getByText(/Certificate #1 issued to/)).toBeVisible();
});

test("reviewers leaderboard links to a reviewer profile with verdicts", async ({ page }) => {
  const reviewer = "GREV1111111111111111111111111111111111111111111111111111";
  await page.route(`**/api/v1/reviewers/${reviewer}/stats`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        reviewer: {
          address: reviewer,
          domain: "CS_SYS",
          affiliation_hash: "c".repeat(64),
          active: true,
          verdicts_submitted: 4,
          quorum_agreements: 3,
          registered_at: 1_796_400_000,
        },
        agreement_rate_pct: 75,
        verdicts_indexed: 1,
        recent_verdicts: [{ bounty_id: 1, reviewer, verdict: "Reproduced", notes_hash: "d".repeat(64), cast_at: 1_796_550_000 }],
      }),
    })
  );

  await page.goto("/reviewers");
  await expect(page.getByRole("heading", { name: /Accredited Reviewers/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
  await page.getByRole("link", { name: /GREV11/ }).click();

  await expect(page).toHaveURL(new RegExp(`/reviewers/${reviewer}$`));
  await expect(page.getByText("75%")).toBeVisible();
  await expect(page.getByRole("link", { name: "Bounty #1" })).toHaveAttribute("href", "/bounties/1");
  await expect(page.getByRole("link", { name: /Subscribe/ })).toHaveAttribute(
    "href",
    new RegExp(`/api/v1/activity/feed\\.xml\\?actor=${reviewer}$`)
  );
});

test("verify page deep link looks up ?hash= and offers a linked badge", async ({ page }) => {
  await page.goto(`/verify?hash=${SEEDED_HASH}`);
  await expect(page.getByText(/Certificate #1 · Reproduced/i)).toBeVisible();
  await expect(page.locator("code").filter({ hasText: "/api/badge/" })).toContainText(`/verify?hash=${SEEDED_HASH})`);
});

test("certificate page shows details, the open challenge window and a linked badge", async ({ page }) => {
  const issuedAt = Math.floor(Date.now() / 1000) - 5 * 86_400;
  await page.route("**/api/v1/certificates/1", (route) => route.fulfill({ json: { ...MOCK_CERT, issued_at: issuedAt } }));
  await page.route("**/api/v1/challenges?**", (route) =>
    route.fulfill({ json: { challenges: [], total: 0, limit: 100, offset: 0 } })
  );

  await page.goto("/certificates/1");
  await expect(page.getByRole("heading", { name: /Replication Certificate #1/ })).toBeVisible();
  await expect(page.getByTestId("certificate-standing")).toHaveText(/challenge it for 25 more days/);
  await expect(page.getByRole("link", { name: SEEDED_HASH })).toHaveAttribute("href", `/verify?hash=${SEEDED_HASH}`);
  await expect(page.getByRole("link", { name: "#1", exact: true })).toHaveAttribute("href", "/bounties/1");
  await expect(page.getByText("No one has challenged this certificate.")).toBeVisible();
  await expect(page.getByText(/\/api\/badge\/a{64}\)\]\(.*\/certificates\/1\)/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Challenge this certificate" })).toHaveAttribute("href", "/challenges?cert=1");
});

test("certificate page flags an open challenge and a missing certificate", async ({ page }) => {
  await page.route("**/api/v1/certificates/1", (route) => route.fulfill({ json: MOCK_CERT }));
  await page.route("**/api/v1/challenges?**", (route) =>
    route.fulfill({
      json: {
        challenges: [
          {
            challenge_id: 4,
            cert_id: 1,
            challenger: "GCHAL1111111111111111111111111111111111111111111111111111",
            evidence_hash: "e".repeat(64),
            evidence_uri: "ipfs://bafyevidence",
            opened_at: MOCK_CERT.issued_at + 100,
            status: "Open",
            resolver: null,
            resolved_at: 0,
            bond_amount: 50_000_000,
          },
        ],
        total: 1,
        limit: 100,
        offset: 0,
      },
    })
  );
  await page.goto("/certificates/1");
  await expect(page.getByTestId("certificate-standing")).toHaveText(/Under challenge #4/);
  await expect(page.getByText(/bond 5\.00 USDC/)).toBeVisible();

  await page.goto("/certificates/abc");
  await expect(page.getByRole("heading", { name: "Certificate not found" })).toBeVisible();
});

test("certificate link previews: metadata and a 1200x630 PNG card", async ({ page, request }) => {
  // An invalid id never reaches the indexer or RPC, so this is deterministic offline.
  await page.goto("/certificates/abc");
  await expect(page).toHaveTitle("Certificate not found · LabQuorum");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/certificates\/abc\/opengraph-image/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");

  const img = await request.get("/certificates/abc/opengraph-image");
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  const png = await img.body();
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
});
