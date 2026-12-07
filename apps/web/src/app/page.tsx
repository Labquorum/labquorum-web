"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ActivityFeed } from "@/components/ActivityFeed";
import { formatUSDC, type Bounty, type DomainSummary, type ProtocolStats } from "@labquorum/sdk";
import { ArrowRight, CheckCircle2, Clock, Download, ExternalLink, FlaskConical } from "lucide-react";
import { APP_CONFIG, DOMAINS, explorerContractUrl, getLabQuorumClient, shortAddr } from "@/lib/config";

const STATUS_BADGE: Record<string, string> = {
  Open: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Claimed: "bg-amber-50 text-amber-800 border-amber-200",
  Submitted: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Finalized: "bg-blue-50 text-blue-900 border-blue-200",
  Expired: "bg-stone-100 text-stone-700 border-stone-200",
  Cancelled: "bg-rose-50 text-rose-800 border-rose-200",
};

const PAGE_SIZE = 12;

export default function HomePage() {
  const [stats, setStats] = useState<ProtocolStats | null>(null);
  const [domainSummaries, setDomainSummaries] = useState<DomainSummary[]>([]);
  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [domainFilter, setDomainFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [totalBounties, setTotalBounties] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOffset(0);
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      const client = getLabQuorumClient();
      try {
        const [st, doms, page] = await Promise.all([
          client.getStats(),
          client.getDomainSummaries().catch(() => []),
          searchQuery
            ? client.searchBountiesPage(searchQuery, {
                status: statusFilter,
                domain: domainFilter,
                limit: PAGE_SIZE,
                offset,
              })
            : client.listBountiesPage({
                status: statusFilter,
                domain: domainFilter,
                limit: PAGE_SIZE,
                offset,
              }),
        ]);
        if (!active) return;
        setStats(st);
        setDomainSummaries(doms);
        setBounties(page.bounties);
        setTotalBounties(page.total);
        setHasNextPage(page.next_offset !== undefined);
      } catch {
        try {
          const allRpc = await client.listBountiesFromRpc(25);
          if (!active) return;
          const q = searchQuery.toLowerCase();
          const filtered = allRpc.filter(
            (b) =>
              (!statusFilter || b.status === statusFilter) &&
              (!domainFilter || b.domain === domainFilter) &&
              (!q ||
                b.title.toLowerCase().includes(q) ||
                b.artifact_hash.toLowerCase().includes(q) ||
                b.domain.toLowerCase().includes(q))
          );
          setTotalBounties(filtered.length);
          setHasNextPage(offset + PAGE_SIZE < filtered.length);
          setBounties(filtered.slice(offset, offset + PAGE_SIZE));
          setStats({
            total_bounties: allRpc.length,
            open_bounties: allRpc.filter((b) => b.status === "Open").length,
            finalized_bounties: allRpc.filter((b) => b.status === "Finalized").length,
            total_certificates: allRpc.filter((b) => b.certificate_id).length,
            active_reviewers: 0,
            total_escrowed: allRpc
              .filter((b) => ["Open", "Claimed", "Submitted"].includes(b.status))
              .reduce((acc, b) => acc + b.reward_amount + b.reviewer_pool + b.claim_bond_held, 0),
            total_paid_out: allRpc
              .filter((b) => b.status === "Finalized")
              .reduce((acc, b) => acc + b.reward_amount + b.reviewer_pool, 0),
            last_ledger: 0,
          });
        } catch (rpcErr) {
          if (!active) return;
          setError(rpcErr instanceof Error ? rpcErr.message : "Failed to query Stellar Testnet RPC");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [statusFilter, domainFilter, searchQuery, offset]);

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-[#dfdcd3] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[#1e40af]">
              Open-Science &amp; Curriculum Verification on Stellar
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14181f]">
              Fund reproducible science. Settle via academic reviewer quorums.
            </h1>
            <p className="text-sm sm:text-base text-[#525b6c] leading-relaxed">
              Departments, labs, and open-courseware authors lock USDC bounties against SHA-256
              artifact commits. Researchers stake a refundable anti-sybil bond to replicate;
              accredited domain reviewers reach M-of-N consensus to release rewards and mint
              permanent replication certificates.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/bounties/create"
                className="inline-flex items-center gap-2 rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
              >
                Sponsor a Bounty <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/faucet"
                className="inline-flex items-center gap-2 rounded-md border border-[#dfdcd3] bg-stone-50 px-4 py-2 text-sm font-medium text-[#14181f] hover:bg-stone-100"
              >
                Get Testnet XLM &amp; USDC
              </Link>
              <Link
                href="/verify"
                className="inline-flex items-center gap-2 rounded-md border border-[#dfdcd3] bg-white px-4 py-2 text-sm font-medium text-[#14181f] hover:bg-stone-50"
              >
                Verify Artifact Hash
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 min-w-[260px]">
            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4">
              <div className="text-xs text-[#525b6c]">Open Bounties</div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {stats ? stats.open_bounties : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4">
              <div className="text-xs text-[#525b6c]">Certificates Minted</div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {stats ? stats.total_certificates : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4">
              <div className="text-xs text-[#525b6c]">Active Escrowed</div>
              <div className="mt-1 text-xl font-bold font-mono">
                {stats ? `$${formatUSDC(stats.total_escrowed)}` : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4">
              <div className="text-xs text-[#525b6c]">Active Reviewers</div>
              <div className="mt-1 text-2xl font-bold font-mono">
                {stats ? stats.active_reviewers : "—"}
              </div>
            </div>
            {stats && stats.total_challenges !== undefined && (
              <Link
                href="/challenges"
                className="col-span-2 rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] px-4 py-2 text-xs text-[#525b6c] hover:border-[#1e40af]"
              >
                <span className="font-mono font-semibold text-[#14181f]">{stats.open_challenges ?? 0}</span> open
                challenges ·{" "}
                <span className="font-mono font-semibold text-[#14181f]">{stats.disputed_certificates ?? 0}</span>{" "}
                disputed certificates
              </Link>
            )}
          </div>
        </div>
      </section>

      {APP_CONFIG.contracts.bountyEscrowId && (
        <section className="rounded-lg border border-[#dfdcd3] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525b6c]">
          <span className="font-medium text-[#14181f]">Verified Soroban Contracts (Testnet):</span>
          <div className="flex flex-wrap gap-4 font-mono">
            <a
              href={explorerContractUrl(APP_CONFIG.contracts.bountyEscrowId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#1e40af] hover:underline"
            >
              Escrow {shortAddr(APP_CONFIG.contracts.bountyEscrowId)}
              <ExternalLink className="h-3 w-3" />
            </a>
            {APP_CONFIG.contracts.reviewerRegistryId && (
              <a
                href={explorerContractUrl(APP_CONFIG.contracts.reviewerRegistryId)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#1e40af] hover:underline"
              >
                Reviewers {shortAddr(APP_CONFIG.contracts.reviewerRegistryId)}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {APP_CONFIG.contracts.replicationRegistryId && (
              <a
                href={explorerContractUrl(APP_CONFIG.contracts.replicationRegistryId)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#1e40af] hover:underline"
              >
                Certificates {shortAddr(APP_CONFIG.contracts.replicationRegistryId)}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </section>
      )}

      {domainSummaries.length > 0 && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {domainSummaries.map((d) => {
            const activeDom = domainFilter === d.domain;
            return (
              <button
                key={d.domain}
                type="button"
                onClick={() => {
                  setOffset(0);
                  setDomainFilter(activeDom ? "" : d.domain);
                }}
                className={`text-left rounded-lg border p-3 transition ${
                  activeDom
                    ? "border-[#1e40af] bg-blue-50/70"
                    : "border-[#dfdcd3] bg-white hover:border-[#1e40af]/50"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#14181f]">
                  <span>{d.domain}</span>
                  <span className="text-[#1e40af]">{d.total_bounties}</span>
                </div>
                <div className="mt-1 text-[11px] text-[#525b6c]">
                  {d.open_bounties} open · {d.total_certificates} certs · {d.active_reviewers} rev
                </div>
              </button>
            );
          })}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[#1e40af]" />
            Replication Bounties
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, DOI, or SHA-256..."
              className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-sm min-w-[220px]"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setOffset(0);
                setStatusFilter(e.target.value);
              }}
              className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Claimed">Claimed</option>
              <option value="Submitted">Submitted</option>
              <option value="Finalized">Finalized</option>
              <option value="Expired">Expired</option>
            </select>
            <select
              value={domainFilter}
              onChange={(e) => {
                setOffset(0);
                setDomainFilter(e.target.value);
              }}
              className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Domains</option>
              {DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} — {d.label}
                </option>
              ))}
            </select>
            <a
              href={getLabQuorumClient().getBountiesExportCsvUrl({
                q: searchQuery || undefined,
                status: statusFilter || undefined,
                domain: domainFilter || undefined,
              })}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-sm font-medium text-[#14181f] hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Indexer unavailable ({error}). Start <code className="font-mono">labquorum-indexer</code> or set{" "}
            <code className="font-mono">NEXT_PUBLIC_INDEXER_URL</code>.
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-xl border border-[#dfdcd3] bg-white animate-pulse" />
            ))}
          </div>
        ) : bounties.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfdcd3] bg-white p-10 text-center space-y-3">
            <p className="text-sm text-[#525b6c]">
              No replication bounties match the current filters yet.
            </p>
            <Link
              href="/bounties/create"
              className="inline-flex items-center gap-2 rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white"
            >
              Create First Bounty
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {bounties.map((b) => (
              <Link
                key={b.id}
                href={`/bounties/${b.id}`}
                className="group rounded-xl border border-[#dfdcd3] bg-white p-5 hover:border-[#1e40af] transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100 text-[#525b6c]">
                      #{b.id} · {b.domain}
                    </span>
                    <span
                      className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                        STATUS_BADGE[b.status] ?? "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base text-[#14181f] group-hover:text-[#1e40af]">
                    {b.title || `Replication Bounty #${b.id}`}
                  </h3>
                  <p className="text-xs font-mono text-[#525b6c] truncate">
                    Artifact SHA-256: {b.artifact_hash}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#dfdcd3] text-xs">
                  <div>
                    <span className="text-[#525b6c]">Reward </span>
                    <span className="font-semibold font-mono text-[#14181f]">
                      {formatUSDC(b.reward_amount)} USDC
                    </span>
                    <span className="text-[#525b6c]">
                      {" "}
                      (+{formatUSDC(b.reviewer_pool)} rev)
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[#525b6c]">
                    {b.status === "Finalized" ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{b.final_outcome}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        <span>Quorum {b.required_quorum}</span>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {(offset > 0 || hasNextPage) && (
          <div className="flex items-center justify-between pt-2 text-xs text-[#525b6c]">
            <span>
              Showing {offset + 1}–{offset + bounties.length} of {totalBounties} bounties
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 font-medium text-[#14181f] hover:bg-stone-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!hasNextPage}
                onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 font-medium text-[#14181f] hover:bg-stone-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <ActivityFeed limit={8} />
    </div>
  );
}
