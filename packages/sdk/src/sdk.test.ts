import test from "node:test";
import assert from "node:assert/strict";
import { LabQuorumClient } from "./client.js";
import {
  formatCertificatesBibtex,
  formatCertificatesCsv,
} from "./citations.js";
import { uploadFileToPinata } from "./ipfs.js";
import {
  computeVerdictCommitmentHex,
  decodeScVal,
  formatUSDC,
  hexToBytes32,
  normalizeBountyFromRpc,
  normalizeCertFromRpc,
  normalizeChallengeBond,
  normalizeChallengeFromRpc,
  normalizeReviewerFromRpc,
  normalizeVoteFromRpc,
  parseUSDCToStroops,
  scBool,
  scBountyStatus,
  scOptionAddress,
  scVerdictOutcome,
} from "./xdr.js";

test("parseUSDCToStroops and formatUSDC roundtrip", () => {
  const stroops = parseUSDCToStroops("125.5");
  assert.equal(stroops, 1_255_000_000n);
  assert.equal(formatUSDC(stroops), "125.50");
});

test("hexToBytes32 validates 64-char sha256", () => {
  const digest = "a".repeat(64);
  const buf = hexToBytes32(`0x${digest}`);
  assert.equal(buf.length, 32);
  assert.throws(() => hexToBytes32("abcd"), /Expected 64-character hex/);
});

test("scVerdictOutcome encodes enum variant as symbol vec", () => {
  const sc = scVerdictOutcome("Reproduced");
  assert.deepEqual(decodeScVal(sc), ["Reproduced"]);
});

test("normalizeBountyFromRpc and normalizeCertFromRpc decode Soroban structs", () => {
  const bounty = normalizeBountyFromRpc({
    id: 1n,
    sponsor: "GSPONSOR",
    title: "Raft Lab",
    artifact_hash: Buffer.alloc(32, 0xaa),
    rubric_uri: "ipfs://rubric",
    domain: "CS_SYS",
    reward_amount: 500_000_000n,
    reviewer_pool: 100_000_000n,
    required_quorum: 2,
    claim_deadline: 1_800_000_000n,
    status: ["Finalized"],
    final_outcome: ["Reproduced"],
    certificate_id: 1n,
    reproduced_votes: 2,
    failed_votes: 0,
    inconclusive_votes: 0,
  });
  assert.equal(bounty.status, "Finalized");
  assert.equal(bounty.final_outcome, "Reproduced");
  assert.equal(bounty.artifact_hash, "aa".repeat(32));

  const cert = normalizeCertFromRpc({
    cert_id: 1n,
    bounty_id: 1n,
    artifact_hash: Buffer.alloc(32, 0xaa),
    report_hash: Buffer.alloc(32, 0xbb),
    target_uri: "ipfs://rubric",
    report_uri: "ipfs://report",
    domain: "CS_SYS",
    replicator: "GREPLICATOR",
    outcome: ["Reproduced"],
    quorum_votes: 2,
    issued_at: 1_700_000_000n,
    disputed: false,
  });
  assert.equal(cert.cert_id, 1);
  assert.equal(cert.outcome, "Reproduced");

  const vote = normalizeVoteFromRpc(1, {
    reviewer: "GREV1",
    verdict: ["Reproduced"],
    notes_hash: Buffer.alloc(32, 0xcc),
    cast_at: 1_700_000_050n,
  });
  assert.equal(vote.bounty_id, 1);
  assert.equal(vote.verdict, "Reproduced");
  assert.equal(vote.notes_hash, "cc".repeat(32));

  const reviewer = normalizeReviewerFromRpc({
    reviewer: "GREV1",
    domain: "CS_SYS",
    affiliation_hash: Buffer.alloc(32, 0x11),
    active: true,
    verdicts_submitted: 3n,
    quorum_agreements: 2n,
    registered_at: 1_700_000_000n,
  });
  assert.equal(reviewer.address, "GREV1");
  assert.equal(reviewer.quorum_agreements, 2);
});

test("formatCertificatesCsv and formatCertificatesBibtex format citation exports", () => {
  const sample = {
    cert_id: 1,
    bounty_id: 4,
    artifact_hash: "aa".repeat(32),
    target_uri: "https://example.org/spec,v1",
    report_hash: "bb".repeat(32),
    report_uri: "ipfs://bafybeireport",
    domain: "CS_SYS",
    replicator: "GREP1",
    outcome: "Reproduced" as const,
    quorum_votes: 2,
    issued_at: 1_796_558_503,
    disputed: false,
  };

  const csv = formatCertificatesCsv([sample]);
  assert.match(csv, /^cert_id,bounty_id,domain,outcome/);
  assert.match(csv, /"https:\/\/example\.org\/spec,v1"/);

  const bib = formatCertificatesBibtex([sample], {
    artifact_hash: sample.artifact_hash,
    doi: "10.1145/999999",
    repo_url: "https://github.com/Labquorum/labquorum-web",
    summary: "Raft spec",
    reproduction_steps: "Run TLC",
    created_at: "2026-12-06T00:00:00Z",
  });
  assert.match(bib, /@misc\{labquorum_cert_1,/);
  assert.match(bib, /doi = \{10\.1145\/999999\}/);
  assert.match(bib, /Artifact SHA-256: aaaa/);
});

test("scOptionAddress and scBool encode Soroban optionals and booleans", () => {
  assert.equal(decodeScVal(scOptionAddress(null)), null);
  assert.equal(
    decodeScVal(scOptionAddress("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF")),
    "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
  );
  assert.equal(decodeScVal(scBool(true)), true);
});

test("LabQuorumClient queries search, stewards, and builds top-up transactions via mocked transport", async () => {
  const client = new LabQuorumClient({
    rpcUrl: "https://soroban-testnet.example.invalid",
    networkPassphrase: "Test SDF Network ; September 2015",
    indexerUrl: "https://indexer.example.invalid",
    contracts: {
      reviewerRegistryId: "CC4DB2LV2Q3NDIGS5H2TELJUCEJX7BFU6R7YHTLUXWTGEBIZEKKOP5U3",
      replicationRegistryId: "CC65YGOBLMTOFTGAHXGYYCQ2JHA2QOFNAD6SELHPTBYHVXRLYPVHNYT2",
      bountyEscrowId: "CDDPEMFUP3QHVC4BIDU4MUOYDBNVWFWB3WXXKZVL4TCW7DILOIE46M5F",
      testFaucetId: "CBTREP3ED7UVH2FT74QFOYC6I6LRZGECCTJFX3XRJZGUIVTPAGOPDAZR",
    },
  });

  const seenUrls: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    seenUrls.push(url);
    if (url.includes("/api/v1/bounties/search")) {
      return new Response(
        JSON.stringify({
          bounties: [],
          total: 15,
          limit: 12,
          offset: 0,
          next_offset: 12,
          query: "raft",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/api/v1/stewards")) {
      return new Response(
        JSON.stringify({
          stewards: [{ domain: "CS_SYS", steward: "GSTEWARD1", updated_at: 1700000000 }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/api/v1/domains")) {
      return new Response(
        JSON.stringify({
          domains: [
            {
              domain: "CS_SYS",
              total_bounties: 3,
              open_bounties: 1,
              finalized_bounties: 2,
              total_certificates: 2,
              active_reviewers: 4,
              total_escrowed: 500_000_000,
              total_paid_out: 1_000_000_000,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/api/v1/reviewers/leaderboard")) {
      return new Response(
        JSON.stringify({
          reviewers: [
            {
              reviewer: {
                address: "GREV1",
                domain: "CS_SYS",
                affiliation_hash: "aa".repeat(32),
                active: true,
                verdicts_submitted: 5,
                quorum_agreements: 5,
                registered_at: 1700000000,
              },
              agreement_rate_pct: 100,
            },
          ],
          total: 1,
          limit: 20,
          offset: 0,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/api/v1/certificates")) {
      return new Response(
        JSON.stringify({ certificates: [], total: 0, limit: 20, offset: 0 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error(`Unexpected URL ${url}`);
  }) as typeof fetch;

  try {
    const page = await client.searchBountiesPage("raft", { domain: "CS_SYS", limit: 12, offset: 0 });
    assert.equal(page.total, 15);
    assert.equal(page.next_offset, 12);
    assert.match(seenUrls[0], /\/api\/v1\/bounties\/search\?q=raft&domain=CS_SYS&limit=12&offset=0/);

    const stewards = await client.listDomainStewards();
    assert.equal(stewards.length, 1);
    assert.equal(stewards[0].domain, "CS_SYS");

    const domains = await client.getDomainSummaries();
    assert.equal(domains.length, 1);
    assert.equal(domains[0].total_certificates, 2);

    const lb = await client.getReviewerLeaderboard({ domain: "CS_SYS", limit: 5 });
    assert.equal(lb.total, 1);
    assert.equal(lb.reviewers[0].agreement_rate_pct, 100);

    await client.listCertificatesPage({ domain: "CS_SYS", outcome: "Reproduced", disputed: false });
    assert.match(
      seenUrls[seenUrls.length - 1],
      /\/api\/v1\/certificates\?domain=CS_SYS&outcome=Reproduced&disputed=false/
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  // Verify buildTopUpBountyTx and buildTopUpBountyWithPoolTx without network roundtrips
  const rpcMutable = client.rpcServer as unknown as {
    getAccount: (addr: string) => Promise<unknown>;
    prepareTransaction: <T>(tx: T) => Promise<T>;
  };
  const origGetAccount = rpcMutable.getAccount;
  const origPrepare = rpcMutable.prepareTransaction;
  rpcMutable.getAccount = async (addr: string) => ({
    accountId: () => addr,
    sequenceNumber: () => "1",
    incrementSequenceNumber: () => {},
  });
  rpcMutable.prepareTransaction = async <T>(tx: T) => tx;

  try {
    const signer = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    const tx1 = await client.buildTopUpBountyTx({
      sponsor: signer,
      bountyId: 2,
      additionalStroops: 250_000_000n,
    });
    assert.equal(tx1.operations.length, 1);

    const tx2 = await client.buildTopUpBountyWithPoolTx({
      sponsor: signer,
      bountyId: 2,
      rewardDeltaStroops: 100_000_000n,
      poolDeltaStroops: 20_000_000n,
    });
    assert.equal(tx2.operations.length, 1);

    const txBatch = await client.buildBatchMintTx({
      admin: signer,
      recipients: [signer],
      amountEachStroops: 1_000_000_000n,
    });
    assert.equal(txBatch.operations.length, 1);

    const commitmentHex = await computeVerdictCommitmentHex(
      "Reproduced",
      "aa".repeat(32),
      "bb".repeat(32)
    );
    assert.match(commitmentHex, /^[0-9a-f]{64}$/);
    const txCommit = await client.buildCommitVerdictTx({
      reviewer: signer,
      bountyId: 2,
      commitmentHex,
    });
    const txReveal = await client.buildRevealVerdictTx({
      reviewer: signer,
      bountyId: 2,
      verdict: "Reproduced",
      notesHashHex: "aa".repeat(32),
      saltHex: "bb".repeat(32),
    });
    assert.equal(txCommit.operations.length, 1);
    assert.equal(txReveal.operations.length, 1);

    const txBatchExpire = await client.buildBatchExpireBountiesTx(signer, [1, 2, 3]);
    assert.equal(txBatchExpire.operations.length, 1);

    const txAff = await client.buildUpdateAffiliationHashTx({
      caller: signer,
      reviewer: signer,
      affiliationHashHex: "cc".repeat(32),
    });
    assert.equal(txAff.operations.length, 1);

    const txExt = await client.buildExtendClaimDeadlineTx({
      sponsor: signer,
      bountyId: 2,
      newDeadlineUnix: 1_900_000_000,
    });
    assert.equal(txExt.operations.length, 1);

    const txStatusSteward = await client.buildSetReviewerStatusByStewardTx({
      caller: signer,
      reviewer: signer,
      active: false,
    });
    assert.equal(txStatusSteward.operations.length, 1);

    const txBatchRev = await client.buildBatchRegisterReviewersTx({
      caller: signer,
      reviewers: [signer],
      domain: "CS_SYS",
      affiliationHashesHex: ["dd".repeat(32)],
    });
    assert.equal(txBatchRev.operations.length, 1);

    assert.equal(
      client.getBountiesExportCsvUrl({ domain: "CS_SYS", status: "Finalized" }),
      "https://indexer.example.invalid/api/v1/bounties/export.csv?status=Finalized&domain=CS_SYS"
    );
    assert.equal(
      client.getCertificatesExportCsvUrl({ domain: "BIOMED", outcome: "Reproduced", disputed: false }),
      "https://indexer.example.invalid/api/v1/certificates/export.csv?domain=BIOMED&outcome=Reproduced&disputed=false"
    );
    assert.equal((decodeScVal(scBountyStatus("Submitted")) as string[])[0], "Submitted");
  } finally {
    rpcMutable.getAccount = origGetAccount;
    rpcMutable.prepareTransaction = origPrepare;
  }
});

test("uploadFileToPinata computes local SHA-256 and handles Pinata responses", async () => {
  const blob = new Blob(["labquorum-repro-archive"], { type: "text/plain" });
  await assert.rejects(() => uploadFileToPinata(blob, "   "), /Pinata JWT is required/);

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response("forbidden", { status: 403, statusText: "Forbidden" })) as typeof fetch;
    await assert.rejects(() => uploadFileToPinata(blob, "jwt-secret", "report.txt"), /403/);

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ IpfsHash: "bafybeitestcid123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
    const uploaded = await uploadFileToPinata(blob, "jwt-secret", "report.txt");
    assert.equal(uploaded.cid, "bafybeitestcid123");
    assert.equal(uploaded.uri, "ipfs://bafybeitestcid123");
    assert.match(uploaded.sha256Hex, /^[0-9a-f]{64}$/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("certificate challenges: normalizer, indexer queries and tx builders", async () => {
  const evidence = "e".repeat(64);
  const normalized = normalizeChallengeFromRpc({
    challenge_id: 3n,
    cert_id: 1n,
    challenger: "GC4LU2Q42A2QC4ZXX4VDXXZFJ2XWMKXHAAOR5W6OUACTXKZCDX6AHAZE",
    evidence_hash: Buffer.from(evidence, "hex"),
    evidence_uri: "ipfs://bafyevidence",
    opened_at: 1_796_634_904n,
    status: ["Upheld"],
    resolver: "GDSXVE5PUV2OU3D2AFG5WHHRVA354RAEGUGIMHNK57UOMOXQA5ATDJQN",
    resolved_at: 1_796_700_000n,
  });
  assert.equal(normalized.challenge_id, 3);
  assert.equal(normalized.evidence_hash, evidence);
  assert.equal(normalized.status, "Upheld");
  assert.equal(normalized.resolver, "GDSXVE5PUV2OU3D2AFG5WHHRVA354RAEGUGIMHNK57UOMOXQA5ATDJQN");
  assert.equal(normalizeChallengeFromRpc({ status: ["Open"], resolver: null }).resolver, null);

  const client = new LabQuorumClient({
    rpcUrl: "https://soroban-testnet.example.invalid",
    networkPassphrase: "Test SDF Network ; September 2015",
    indexerUrl: "https://indexer.example.invalid/",
    contracts: {
      reviewerRegistryId: "CC4DB2LV2Q3NDIGS5H2TELJUCEJX7BFU6R7YHTLUXWTGEBIZEKKOP5U3",
      replicationRegistryId: "CC65YGOBLMTOFTGAHXGYYCQ2JHA2QOFNAD6SELHPTBYHVXRLYPVHNYT2",
      bountyEscrowId: "CDDPEMFUP3QHVC4BIDU4MUOYDBNVWFWB3WXXKZVL4TCW7DILOIE46M5F",
      testFaucetId: "CBTREP3ED7UVH2FT74QFOYC6I6LRZGECCTJFX3XRJZGUIVTPAGOPDAZR",
    },
  });

  const seenUrls: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seenUrls.push(url);
    const body = url.includes("/api/v1/challenges/7")
      ? { ...normalized, challenge_id: 7 }
      : { challenges: [normalized], total: 1, limit: 100, offset: 0 };
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const calls: { method: string; source: string; args: unknown[] }[] = [];
  (client as unknown as { buildContractTx: unknown }).buildContractTx = async (
    source: string,
    contractId: string,
    method: string,
    args: Parameters<typeof decodeScVal>[0][]
  ) => {
    assert.equal(contractId, client.config.contracts.replicationRegistryId);
    calls.push({ method, source, args: args.map((a) => decodeScVal(a)) });
    return {} as never;
  };

  try {
    const list = await client.listChallenges({ status: "Open", certId: 1 });
    assert.equal(list.length, 1);
    assert.match(seenUrls[0], /\/api\/v1\/challenges\?status=Open&cert_id=1&limit=100$/);
    const one = await client.getChallenge(7);
    assert.equal(one.challenge_id, 7);

    await client.buildOpenChallengeTx({
      challenger: "GC4LU2Q42A2QC4ZXX4VDXXZFJ2XWMKXHAAOR5W6OUACTXKZCDX6AHAZE",
      certId: 1,
      evidenceHashHex: evidence,
      evidenceUri: "ipfs://bafyevidence",
    });
    await client.buildResolveChallengeTx({ resolver: "GDSXVE5PUV2OU3D2AFG5WHHRVA354RAEGUGIMHNK57UOMOXQA5ATDJQN", challengeId: 3, upheld: false });
  } finally {
    globalThis.fetch = origFetch;
  }

  assert.equal(calls[0].method, "open_challenge");
  assert.equal(calls[0].source, "GC4LU2Q42A2QC4ZXX4VDXXZFJ2XWMKXHAAOR5W6OUACTXKZCDX6AHAZE");
  assert.equal(calls[0].args[1], 1n);
  assert.equal(calls[0].args[3], "ipfs://bafyevidence");
  assert.equal(calls[1].method, "resolve_challenge");
  assert.deepEqual(calls[1].args.slice(1), [3n, false]);
});

test("replicator profile and leaderboard hit indexer endpoints", async () => {
  const client = new LabQuorumClient({
    rpcUrl: "https://soroban-testnet.example.invalid",
    networkPassphrase: "Test SDF Network ; September 2015",
    indexerUrl: "https://indexer.example.invalid",
    contracts: { reviewerRegistryId: "", replicationRegistryId: "", bountyEscrowId: "", testFaucetId: "" },
  });
  const seen: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    const profile = { address: "GALICE", certificates_total: 2, reproduced: 1, failed_to_reproduce: 1, disputed: 0, total_earned: 1200, domains: ["CS_SYS"], first_certified_at: 1, last_certified_at: 2 };
    const body = url.includes("leaderboard") ? { replicators: [profile], total: 1, limit: 5, offset: 0 } : profile;
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const p = await client.getReplicatorProfile("GALICE");
    assert.equal(p.total_earned, 1200);
    const lb = await client.getReplicatorLeaderboard({ domain: "CS_SYS", limit: 5 });
    assert.equal(lb.replicators[0].address, "GALICE");
  } finally {
    globalThis.fetch = origFetch;
  }
  assert.match(seen[0], /\/api\/v1\/replicators\/GALICE$/);
  assert.match(seen[1], /\/api\/v1\/replicators\/leaderboard\?domain=CS_SYS&limit=5$/);
});

test("getOpenChallengeId reads open challenges from the indexer", async () => {
  const client = new LabQuorumClient({
    rpcUrl: "https://soroban-testnet.example.invalid",
    networkPassphrase: "Test SDF Network ; September 2015",
    indexerUrl: "https://indexer.example.invalid",
    contracts: { reviewerRegistryId: "", replicationRegistryId: "", bountyEscrowId: "", testFaucetId: "" },
  });
  const seen: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    const challenges = url.includes("cert_id=7")
      ? [{ challenge_id: 4, cert_id: 7, challenger: "GA", evidence_hash: "", evidence_uri: "ipfs://x", opened_at: 1, status: "Open", resolver: null, resolved_at: 0 }]
      : [];
    return new Response(JSON.stringify({ challenges, total: challenges.length, limit: 1, offset: 0 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    assert.equal(await client.getOpenChallengeId(7), 4);
    assert.equal(await client.getOpenChallengeId(8), null);
  } finally {
    globalThis.fetch = origFetch;
  }
  assert.match(seen[0], /\/api\/v1\/challenges\?status=Open&cert_id=7&limit=1$/);
});

test("listActivity builds the activity query string", async () => {
  const client = new LabQuorumClient({
    rpcUrl: "https://soroban-testnet.example.invalid",
    networkPassphrase: "Test SDF Network ; September 2015",
    indexerUrl: "https://indexer.example.invalid",
    contracts: { reviewerRegistryId: "", replicationRegistryId: "", bountyEscrowId: "", testFaucetId: "" },
  });
  const seen: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    seen.push(String(input));
    const events = [{ id: "e1", ledger: 9, at: 1, kind: "bounty_created", bounty_id: 3, actor: "GS", amount: 10 }];
    return new Response(JSON.stringify({ events, total: 1, limit: 5, offset: 0 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    const all = await client.listActivity();
    assert.equal(all.events[0].kind, "bounty_created");
    await client.listActivity({ bountyId: 3, actor: "GS", kind: "verdict_cast", limit: 5, offset: 10 });
  } finally {
    globalThis.fetch = origFetch;
  }
  assert.match(seen[0], /\/api\/v1\/activity$/);
  assert.match(seen[1], /\/api\/v1\/activity\?bounty_id=3&actor=GS&kind=verdict_cast&limit=5&offset=10$/);
});

test("normalizeChallengeBond decodes the bond config and treats zero as no bond", () => {
  assert.deepEqual(normalizeChallengeBond({ token: "CTOKEN", amount: 50_000_000n }), { token: "CTOKEN", amount: 50_000_000 });
  assert.equal(normalizeChallengeBond(null), null);
  assert.equal(normalizeChallengeBond(undefined), null);
  assert.equal(normalizeChallengeBond({ token: "CTOKEN", amount: 0n }), null);
});
