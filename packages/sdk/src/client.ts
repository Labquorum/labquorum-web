import {
  Account,
  Contract,
  Transaction,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import type {
  ActivityKind,
  Bounty,
  BountyDetail,
  BountyMetadata,
  BountyStatus,
  Certificate,
  CertificateChallenge,
  ChallengeBondConfig,
  ChallengeStatus,
  DomainSteward,
  DomainSummary,
  LabQuorumConfig,
  PaginatedActivity,
  PaginatedBounties,
  PaginatedCertificates,
  PaginatedChallenges,
  PaginatedReplicators,
  PaginatedReviewerLeaderboard,
  ProtocolStats,
  ReplicatorProfile,
  Reviewer,
  ReviewerStats,
  VerdictOutcome,
} from "./types.js";
import {
  bytesToHex,
  decodeScVal,
  normalizeBountyFromRpc,
  normalizeCertFromRpc,
  normalizeChallengeBond,
  normalizeChallengeFromRpc,
  normalizeReviewerFromRpc,
  normalizeVoteFromRpc,
  scAddress,
  scBool,
  scBountyStatus,
  scBytes32,
  scI128,
  scOptionAddress,
  scString,
  scSymbol,
  scU32,
  scU64,
  scVec,
  scVerdictOutcome,
} from "./xdr.js";

const DUMMY_READ_ACCOUNT = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

export class LabQuorumClient {
  public readonly rpcServer: rpc.Server;
  public readonly config: LabQuorumConfig;

  constructor(config: LabQuorumConfig) {
    this.config = config;
    this.rpcServer = new rpc.Server(config.rpcUrl, {
      allowHttp: config.rpcUrl.startsWith("http://"),
    });
  }

  private async fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
    const base = this.config.indexerUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Indexer HTTP ${res.status}: ${body || res.statusText}`);
    }
    return (await res.json()) as T;
  }

  async getStats(): Promise<ProtocolStats> {
    return this.fetchJSON<ProtocolStats>("/api/v1/stats");
  }

  async getDomainSummaries(): Promise<DomainSummary[]> {
    const data = await this.fetchJSON<{ domains: DomainSummary[] }>("/api/v1/domains");
    return data.domains;
  }

  private buildBountyQuery(params?: {
    status?: string;
    domain?: string;
    sponsor?: string;
    claimant?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): string {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status) qs.set("status", params.status);
    if (params?.domain) qs.set("domain", params.domain);
    if (params?.sponsor) qs.set("sponsor", params.sponsor);
    if (params?.claimant) qs.set("claimant", params.claimant);
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const s = qs.toString();
    return s ? `?${s}` : "";
  }

  async listBountiesPage(params?: {
    status?: string;
    domain?: string;
    sponsor?: string;
    claimant?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedBounties> {
    return this.fetchJSON<PaginatedBounties>(
      `/api/v1/bounties${this.buildBountyQuery(params)}`
    );
  }

  async listBounties(params?: {
    status?: string;
    domain?: string;
    sponsor?: string;
    claimant?: string;
  }): Promise<Bounty[]> {
    const data = await this.listBountiesPage(params);
    return data.bounties;
  }

  async searchBountiesPage(
    query: string,
    params?: {
      status?: string;
      domain?: string;
      sponsor?: string;
      claimant?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<PaginatedBounties> {
    return this.fetchJSON<PaginatedBounties>(
      `/api/v1/bounties/search${this.buildBountyQuery({ ...params, q: query })}`
    );
  }

  async searchBounties(
    query: string,
    params?: {
      status?: string;
      domain?: string;
      sponsor?: string;
      claimant?: string;
    }
  ): Promise<Bounty[]> {
    const data = await this.searchBountiesPage(query, params);
    return data.bounties;
  }

  async listDomainStewards(): Promise<DomainSteward[]> {
    const data = await this.fetchJSON<{ stewards: DomainSteward[] }>(
      "/api/v1/stewards"
    );
    return data.stewards;
  }

  async getBountyDetail(id: number): Promise<BountyDetail> {
    return this.fetchJSON<BountyDetail>(`/api/v1/bounties/${id}`);
  }

  getBountiesExportCsvUrl(params?: {
    q?: string;
    status?: string;
    domain?: string;
    sponsor?: string;
    claimant?: string;
  }): string {
    const base = this.config.indexerUrl.replace(/\/+$/, "");
    return `${base}/api/v1/bounties/export.csv${this.buildBountyQuery(params)}`;
  }

  async getHealth(): Promise<{
    status: string;
    service: string;
    last_ledger: number;
    contracts: Record<string, string>;
  }> {
    return this.fetchJSON("/health");
  }

  private buildCertificateQuery(params?: {
    artifactHash?: string;
    domain?: string;
    outcome?: string;
    replicator?: string;
    disputed?: boolean;
    limit?: number;
    offset?: number;
  }): string {
    const qs = new URLSearchParams();
    if (params?.artifactHash) qs.set("artifact_hash", params.artifactHash);
    if (params?.domain) qs.set("domain", params.domain);
    if (params?.outcome) qs.set("outcome", params.outcome);
    if (params?.replicator) qs.set("replicator", params.replicator);
    if (params?.disputed !== undefined) qs.set("disputed", String(params.disputed));
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const s = qs.toString();
    return s ? `?${s}` : "";
  }

  async listCertificatesPage(params?: {
    artifactHash?: string;
    domain?: string;
    outcome?: string;
    replicator?: string;
    disputed?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedCertificates> {
    return this.fetchJSON<PaginatedCertificates>(
      `/api/v1/certificates${this.buildCertificateQuery(params)}`
    );
  }

  async listCertificates(
    filter?:
      | string
      | {
          artifactHash?: string;
          domain?: string;
          outcome?: string;
          replicator?: string;
          disputed?: boolean;
          limit?: number;
          offset?: number;
        }
  ): Promise<Certificate[]> {
    const opts = typeof filter === "string" ? { artifactHash: filter } : filter;
    const data = await this.listCertificatesPage(opts);
    return data.certificates;
  }

  getCertificatesExportCsvUrl(params?: {
    artifactHash?: string;
    domain?: string;
    outcome?: string;
    replicator?: string;
    disputed?: boolean;
  }): string {
    const base = this.config.indexerUrl.replace(/\/+$/, "");
    return `${base}/api/v1/certificates/export.csv${this.buildCertificateQuery(params)}`;
  }

  async getCertificate(certId: number): Promise<Certificate> {
    return this.fetchJSON<Certificate>(`/api/v1/certificates/${certId}`);
  }

  async getReplicatorProfile(address: string): Promise<ReplicatorProfile> {
    return this.fetchJSON<ReplicatorProfile>(
      `/api/v1/replicators/${encodeURIComponent(address)}`
    );
  }

  async getReplicatorLeaderboard(params?: {
    domain?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedReplicators> {
    const qs = new URLSearchParams();
    if (params?.domain) qs.set("domain", params.domain);
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const s = qs.toString();
    return this.fetchJSON<PaginatedReplicators>(
      `/api/v1/replicators/leaderboard${s ? `?${s}` : ""}`
    );
  }

  /** Protocol event timeline from the indexer, newest first. */
  async listActivity(params?: {
    bountyId?: number;
    certId?: number;
    actor?: string;
    kind?: ActivityKind;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedActivity> {
    const qs = new URLSearchParams();
    if (params?.bountyId !== undefined) qs.set("bounty_id", String(params.bountyId));
    if (params?.certId !== undefined) qs.set("cert_id", String(params.certId));
    if (params?.actor) qs.set("actor", params.actor);
    if (params?.kind) qs.set("kind", params.kind);
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const s = qs.toString();
    return this.fetchJSON<PaginatedActivity>(`/api/v1/activity${s ? `?${s}` : ""}`);
  }

  async listChallengesPage(params?: {
    status?: ChallengeStatus;
    certId?: number;
    challenger?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedChallenges> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.certId !== undefined) qs.set("cert_id", String(params.certId));
    if (params?.challenger) qs.set("challenger", params.challenger);
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const s = qs.toString();
    return this.fetchJSON<PaginatedChallenges>(`/api/v1/challenges${s ? `?${s}` : ""}`);
  }

  async listChallenges(params?: {
    status?: ChallengeStatus;
    certId?: number;
    challenger?: string;
  }): Promise<CertificateChallenge[]> {
    const data = await this.listChallengesPage({ ...params, limit: 100 });
    return data.challenges;
  }

  /**
   * Returns the id of the open challenge against a certificate, or null when none is open.
   * Asks the indexer first and falls back to the replication registry over RPC.
   */
  async getOpenChallengeId(certId: number): Promise<number | null> {
    try {
      const page = await this.listChallengesPage({ certId, status: "Open", limit: 1 });
      return page.challenges.length > 0 ? page.challenges[0].challenge_id : null;
    } catch (err) {
      if (!this.config.contracts.replicationRegistryId) throw err;
      return this.getOpenChallengeIdFromRpc(certId);
    }
  }

  async getChallenge(challengeId: number): Promise<CertificateChallenge> {
    return this.fetchJSON<CertificateChallenge>(`/api/v1/challenges/${challengeId}`);
  }

  async getReviewer(address: string): Promise<Reviewer> {
    return this.fetchJSON<Reviewer>(
      `/api/v1/reviewers/${encodeURIComponent(address)}`
    );
  }

  async getReviewerStats(address: string): Promise<ReviewerStats> {
    return this.fetchJSON<ReviewerStats>(
      `/api/v1/reviewers/${encodeURIComponent(address)}/stats`
    );
  }

  async getReviewerLeaderboard(params?: {
    domain?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedReviewerLeaderboard> {
    const qs = new URLSearchParams();
    if (params?.domain) qs.set("domain", params.domain);
    if (params?.limit !== undefined) qs.set("limit", String(params.limit));
    if (params?.offset !== undefined) qs.set("offset", String(params.offset));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.fetchJSON<PaginatedReviewerLeaderboard>(
      `/api/v1/reviewers/leaderboard${suffix}`
    );
  }

  async getCertificatesByArtifact(hash: string): Promise<Certificate[]> {
    const data = await this.fetchJSON<{ certificates: Certificate[] }>(
      `/api/v1/certificates/by-artifact/${encodeURIComponent(hash)}`
    );
    return data.certificates;
  }

  async listReviewers(domain?: string, activeOnly = true): Promise<Reviewer[]> {
    const qs = new URLSearchParams();
    if (domain) qs.set("domain", domain);
    if (activeOnly) qs.set("active", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const data = await this.fetchJSON<{ reviewers: Reviewer[] }>(
      `/api/v1/reviewers${suffix}`
    );
    return data.reviewers;
  }

  async saveMetadata(
    meta: Omit<BountyMetadata, "created_at">
  ): Promise<BountyMetadata> {
    return this.fetchJSON<BountyMetadata>("/api/v1/bounties/metadata", {
      method: "POST",
      body: JSON.stringify(meta),
    });
  }

  async verifyArtifactContent(content: string): Promise<{
    sha256: string;
    matching_certs: number;
    certificates: Certificate[];
  }> {
    return this.fetchJSON("/api/v1/verify-artifact", {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  }

  async readContract<T = unknown>(
    contractId: string,
    method: string,
    args: xdr.ScVal[] = []
  ): Promise<T> {
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(new Account(DUMMY_READ_ACCOUNT, "0"), {
      fee: "100",
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.rpcServer.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Contract read ${method} failed: ${sim.error}`);
    }
    if (!sim.result?.retval) {
      throw new Error(`Contract read ${method} returned no value`);
    }
    return decodeScVal<T>(sim.result.retval);
  }

  /** Bond a challenger must lock to open a challenge, or null if challenges are free. */
  async getChallengeBondFromRpc(): Promise<ChallengeBondConfig | null> {
    const raw = await this.readContract<unknown>(
      this.config.contracts.replicationRegistryId,
      "get_challenge_bond"
    );
    return normalizeChallengeBond(raw);
  }

  async getUsdcBalance(address: string): Promise<bigint> {
    const bal = await this.readContract<bigint | number>(
      this.config.contracts.testFaucetId,
      "balance",
      [scAddress(address)]
    );
    return BigInt(bal);
  }

  async getOnChainBountyCount(): Promise<number> {
    const cnt = await this.readContract<bigint | number>(
      this.config.contracts.bountyEscrowId,
      "bounty_count"
    );
    return Number(cnt);
  }

  async getBountyFromRpc(id: number): Promise<Bounty | null> {
    const raw = await this.readContract<Record<string, unknown> | null>(
      this.config.contracts.bountyEscrowId,
      "get_bounty",
      [scU64(id)]
    );
    return raw ? normalizeBountyFromRpc(raw) : null;
  }

  async listBountiesFromRpc(limit = 25): Promise<Bounty[]> {
    const rawList = await this.readContract<Record<string, unknown>[]>(
      this.config.contracts.bountyEscrowId,
      "get_bounties_paginated",
      [scU64(0), scU32(Math.min(limit, 25))]
    );
    return Array.isArray(rawList)
      ? rawList.map(normalizeBountyFromRpc).reverse()
      : [];
  }

  async getVotesFromRpc(bountyId: number): Promise<import("./types.js").VerdictVote[]> {
    const rawList = await this.readContract<Record<string, unknown>[]>(
      this.config.contracts.bountyEscrowId,
      "get_votes",
      [scU64(bountyId)]
    );
    return Array.isArray(rawList)
      ? rawList.map((v) => normalizeVoteFromRpc(bountyId, v))
      : [];
  }

  async getBountiesByStatusFromRpc(
    status: BountyStatus,
    offset = 0,
    limit = 25
  ): Promise<Bounty[]> {
    const rawList = await this.readContract<Record<string, unknown>[]>(
      this.config.contracts.bountyEscrowId,
      "get_bounties_by_status",
      [scBountyStatus(status), scU64(offset), scU32(Math.min(limit, 25))]
    );
    return Array.isArray(rawList) ? rawList.map(normalizeBountyFromRpc) : [];
  }

  async getVerdictCommitmentFromRpc(
    bountyId: number,
    reviewer: string
  ): Promise<string | null> {
    const raw = await this.readContract<Uint8Array | string | null | undefined>(
      this.config.contracts.bountyEscrowId,
      "get_verdict_commitment",
      [scU64(bountyId), scAddress(reviewer)]
    );
    if (!raw) return null;
    if (raw instanceof Uint8Array) {
      return bytesToHex(raw);
    }
    return String(raw).replace(/^0x/i, "").toLowerCase();
  }

  async getCommittersFromRpc(bountyId: number): Promise<string[]> {
    const raw = await this.readContract<string[]>(
      this.config.contracts.bountyEscrowId,
      "get_committers",
      [scU64(bountyId)]
    );
    return Array.isArray(raw) ? raw.map(String) : [];
  }

  async getCertificateFromRpc(certId: number): Promise<Certificate | null> {
    const raw = await this.readContract<Record<string, unknown> | null>(
      this.config.contracts.replicationRegistryId,
      "get_certificate",
      [scU64(certId)]
    );
    return raw ? normalizeCertFromRpc(raw) : null;
  }

  async getCertificatesByArtifactFromRpc(hashHex: string): Promise<Certificate[]> {
    const ids = await this.readContract<(bigint | number)[]>(
      this.config.contracts.replicationRegistryId,
      "get_certs_by_artifact",
      [scBytes32(hashHex)]
    );
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const certs = await Promise.all(
      ids.map((id) => this.getCertificateFromRpc(Number(id)))
    );
    return certs.filter((c): c is Certificate => c !== null);
  }

  async getChallengeFromRpc(challengeId: number): Promise<CertificateChallenge | null> {
    const raw = await this.readContract<Record<string, unknown> | null>(
      this.config.contracts.replicationRegistryId,
      "get_challenge",
      [scU64(challengeId)]
    );
    return raw ? normalizeChallengeFromRpc(raw) : null;
  }

  async getCertChallengesFromRpc(certId: number): Promise<CertificateChallenge[]> {
    const ids = await this.readContract<(bigint | number)[]>(
      this.config.contracts.replicationRegistryId,
      "get_cert_challenges",
      [scU64(certId)]
    );
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const items = await Promise.all(ids.map((id) => this.getChallengeFromRpc(Number(id))));
    return items.filter((c): c is CertificateChallenge => c !== null).reverse();
  }

  async getOpenChallengeIdFromRpc(certId: number): Promise<number | null> {
    const raw = await this.readContract<bigint | number | null>(
      this.config.contracts.replicationRegistryId,
      "get_open_challenge",
      [scU64(certId)]
    );
    return raw === null || raw === undefined ? null : Number(raw);
  }

  async getReviewerFromRpc(address: string): Promise<Reviewer | null> {
    const raw = await this.readContract<Record<string, unknown> | null>(
      this.config.contracts.reviewerRegistryId,
      "get_reviewer",
      [scAddress(address)]
    );
    return raw ? normalizeReviewerFromRpc(raw) : null;
  }

  async buildContractTx(
    sourceAddress: string,
    contractId: string,
    method: string,
    args: xdr.ScVal[]
  ): Promise<Transaction> {
    const account = await this.rpcServer.getAccount(sourceAddress);
    const contract = new Contract(contractId);
    const rawTx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(120)
      .build();

    return await this.rpcServer.prepareTransaction(rawTx);
  }

  async buildFaucetDripTx(recipient: string): Promise<Transaction> {
    return this.buildContractTx(
      recipient,
      this.config.contracts.testFaucetId,
      "faucet_drip",
      [scAddress(recipient)]
    );
  }

  async buildBatchMintTx(input: {
    admin: string;
    recipients: string[];
    amountEachStroops: bigint;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.admin,
      this.config.contracts.testFaucetId,
      "batch_mint",
      [scVec(input.recipients.map(scAddress)), scI128(input.amountEachStroops)]
    );
  }

  async buildCreateBountyTx(input: {
    sponsor: string;
    title: string;
    artifactHashHex: string;
    rubricUri: string;
    domain: string;
    rewardStroops: bigint;
    reviewerPoolStroops: bigint;
    requiredQuorum: number;
    claimDeadlineUnix: number;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.sponsor,
      this.config.contracts.bountyEscrowId,
      "create_bounty",
      [
        scAddress(input.sponsor),
        scString(input.title),
        scBytes32(input.artifactHashHex),
        scString(input.rubricUri),
        scSymbol(input.domain),
        scI128(input.rewardStroops),
        scI128(input.reviewerPoolStroops),
        scU32(input.requiredQuorum),
        scU64(input.claimDeadlineUnix),
      ]
    );
  }

  async buildClaimBountyTx(claimant: string, bountyId: number): Promise<Transaction> {
    return this.buildContractTx(
      claimant,
      this.config.contracts.bountyEscrowId,
      "claim_bounty",
      [scAddress(claimant), scU64(bountyId)]
    );
  }

  async buildSubmitReplicationTx(input: {
    claimant: string;
    bountyId: number;
    reportHashHex: string;
    reportUri: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.claimant,
      this.config.contracts.bountyEscrowId,
      "submit_replication",
      [
        scAddress(input.claimant),
        scU64(input.bountyId),
        scBytes32(input.reportHashHex),
        scString(input.reportUri),
      ]
    );
  }

  async buildCastVerdictTx(input: {
    reviewer: string;
    bountyId: number;
    verdict: VerdictOutcome;
    notesHashHex: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.reviewer,
      this.config.contracts.bountyEscrowId,
      "cast_verdict",
      [
        scAddress(input.reviewer),
        scU64(input.bountyId),
        scVerdictOutcome(input.verdict),
        scBytes32(input.notesHashHex),
      ]
    );
  }

  async buildCommitVerdictTx(input: {
    reviewer: string;
    bountyId: number;
    commitmentHex: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.reviewer,
      this.config.contracts.bountyEscrowId,
      "commit_verdict",
      [scAddress(input.reviewer), scU64(input.bountyId), scBytes32(input.commitmentHex)]
    );
  }

  async buildRevealVerdictTx(input: {
    reviewer: string;
    bountyId: number;
    verdict: VerdictOutcome;
    notesHashHex: string;
    saltHex: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.reviewer,
      this.config.contracts.bountyEscrowId,
      "reveal_verdict",
      [
        scAddress(input.reviewer),
        scU64(input.bountyId),
        scVerdictOutcome(input.verdict),
        scBytes32(input.notesHashHex),
        scBytes32(input.saltHex),
      ]
    );
  }

  async buildCancelBountyTx(sponsor: string, bountyId: number): Promise<Transaction> {
    return this.buildContractTx(
      sponsor,
      this.config.contracts.bountyEscrowId,
      "cancel_bounty",
      [scAddress(sponsor), scU64(bountyId)]
    );
  }

  async buildTopUpBountyTx(input: {
    sponsor: string;
    bountyId: number;
    additionalStroops: bigint;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.sponsor,
      this.config.contracts.bountyEscrowId,
      "top_up_bounty",
      [scAddress(input.sponsor), scU64(input.bountyId), scI128(input.additionalStroops)]
    );
  }

  async buildTopUpBountyWithPoolTx(input: {
    sponsor: string;
    bountyId: number;
    rewardDeltaStroops: bigint;
    poolDeltaStroops: bigint;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.sponsor,
      this.config.contracts.bountyEscrowId,
      "top_up_bounty_with_pool",
      [
        scAddress(input.sponsor),
        scU64(input.bountyId),
        scI128(input.rewardDeltaStroops),
        scI128(input.poolDeltaStroops),
      ]
    );
  }

  async buildExtendClaimDeadlineTx(input: {
    sponsor: string;
    bountyId: number;
    newDeadlineUnix: number;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.sponsor,
      this.config.contracts.bountyEscrowId,
      "extend_claim_deadline",
      [scAddress(input.sponsor), scU64(input.bountyId), scU64(input.newDeadlineUnix)]
    );
  }

  async buildSlashExpiredClaimTx(caller: string, bountyId: number): Promise<Transaction> {
    return this.buildContractTx(
      caller,
      this.config.contracts.bountyEscrowId,
      "slash_expired_claim",
      [scAddress(caller), scU64(bountyId)]
    );
  }

  async buildExpireBountyTx(caller: string, bountyId: number): Promise<Transaction> {
    return this.buildContractTx(
      caller,
      this.config.contracts.bountyEscrowId,
      "expire_bounty",
      [scAddress(caller), scU64(bountyId)]
    );
  }

  async buildBatchExpireBountiesTx(
    caller: string,
    bountyIds: number[]
  ): Promise<Transaction> {
    return this.buildContractTx(
      caller,
      this.config.contracts.bountyEscrowId,
      "batch_expire_bounties",
      [scAddress(caller), scVec(bountyIds.map((id) => scU64(id)))]
    );
  }

  async getDomainStewardFromRpc(domain: string): Promise<string | null> {
    const res = await this.readContract<string | null | undefined>(
      this.config.contracts.reviewerRegistryId,
      "get_domain_steward",
      [scSymbol(domain)]
    );
    return res ? String(res) : null;
  }

  async buildRegisterReviewerByStewardTx(input: {
    steward: string;
    reviewer: string;
    domain: string;
    affiliationHashHex: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.steward,
      this.config.contracts.reviewerRegistryId,
      "register_reviewer_by_steward",
      [
        scAddress(input.steward),
        scAddress(input.reviewer),
        scSymbol(input.domain),
        scBytes32(input.affiliationHashHex),
      ]
    );
  }

  async buildSetDomainStewardTx(input: {
    admin: string;
    domain: string;
    steward: string | null;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.admin,
      this.config.contracts.reviewerRegistryId,
      "set_domain_steward",
      [scSymbol(input.domain), scOptionAddress(input.steward)]
    );
  }

  /** Opens a public challenge on a certificate (anyone but its replicator, within 30 days). */
  async buildOpenChallengeTx(input: {
    challenger: string;
    certId: number;
    evidenceHashHex: string;
    evidenceUri: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.challenger,
      this.config.contracts.replicationRegistryId,
      "open_challenge",
      [
        scAddress(input.challenger),
        scU64(input.certId),
        scBytes32(input.evidenceHashHex),
        scString(input.evidenceUri),
      ]
    );
  }

  /** Resolves an open challenge as protocol admin or the certificate domain's steward. */
  async buildResolveChallengeTx(input: {
    resolver: string;
    challengeId: number;
    upheld: boolean;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.resolver,
      this.config.contracts.replicationRegistryId,
      "resolve_challenge",
      [scAddress(input.resolver), scU64(input.challengeId), scBool(input.upheld)]
    );
  }

  async buildSetReviewerStatusTx(input: {
    admin: string;
    reviewer: string;
    active: boolean;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.admin,
      this.config.contracts.reviewerRegistryId,
      "set_reviewer_status",
      [scAddress(input.reviewer), scBool(input.active)]
    );
  }

  async buildSetReviewerStatusByStewardTx(input: {
    caller: string;
    reviewer: string;
    active: boolean;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.caller,
      this.config.contracts.reviewerRegistryId,
      "set_reviewer_status_by_steward",
      [scAddress(input.caller), scAddress(input.reviewer), scBool(input.active)]
    );
  }

  async buildBatchRegisterReviewersTx(input: {
    caller: string;
    reviewers: string[];
    domain: string;
    affiliationHashesHex: string[];
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.caller,
      this.config.contracts.reviewerRegistryId,
      "batch_register_reviewers",
      [
        scAddress(input.caller),
        scVec(input.reviewers.map(scAddress)),
        scSymbol(input.domain),
        scVec(input.affiliationHashesHex.map(scBytes32)),
      ]
    );
  }

  async buildUpdateAffiliationHashTx(input: {
    caller: string;
    reviewer: string;
    affiliationHashHex: string;
  }): Promise<Transaction> {
    return this.buildContractTx(
      input.caller,
      this.config.contracts.reviewerRegistryId,
      "update_affiliation_hash",
      [scAddress(input.caller), scAddress(input.reviewer), scBytes32(input.affiliationHashHex)]
    );
  }

  async submitSignedXdr(signedXdr: string): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
    const tx = TransactionBuilder.fromXDR(signedXdr, this.config.networkPassphrase);
    const sendRes = await this.rpcServer.sendTransaction(tx);
    if (sendRes.status === "ERROR") {
      throw new Error(`Transaction rejected: ${JSON.stringify(sendRes.errorResult)}`);
    }

    for (let i = 0; i < 20; i++) {
      const getRes = await this.rpcServer.getTransaction(sendRes.hash);
      if (getRes.status === "SUCCESS") {
        return getRes;
      }
      if (getRes.status === "FAILED") {
        throw new Error(`Transaction failed on ledger ${getRes.ledger}`);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    throw new Error(`Timed out waiting for transaction ${sendRes.hash}`);
  }
}
