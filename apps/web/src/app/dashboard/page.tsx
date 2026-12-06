"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatUSDC, type Bounty, type Certificate, type ReviewerStats } from "@labquorum/sdk";
import { Activity, AlertTriangle, ArrowUpDown, CheckCircle2, Clock, Download, Scale } from "lucide-react";
import { DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";
import { useWallet } from "@/components/WalletContext";

type Tab = "sponsor" | "claimant" | "review" | "verdicts" | "certificates";
type VerdictSortKey = "bounty_id" | "verdict" | "cast_at";

export default function DashboardPage() {
  const { address, connect } = useWallet();
  const [tab, setTab] = useState<Tab>("sponsor");
  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [certDomain, setCertDomain] = useState("");
  const [revStats, setRevStats] = useState<ReviewerStats | null>(null);
  const [isReviewer, setIsReviewer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<VerdictSortKey>("cast_at");
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    if (!address) return;
    let active = true;
    async function load() {
      setLoading(true);
      const client = getLabQuorumClient();
      try {
        let all = await client
          .listBountiesPage({ limit: 100 })
          .then((p) => p.bounties)
          .catch(() => null);
        if (!all && client.config.contracts.bountyEscrowId) {
          all = await client.listBountiesFromRpc(25).catch(() => []);
        }
        const [rev, rStats] = await Promise.all([
          client.config.contracts.reviewerRegistryId
            ? client.getReviewerFromRpc(address!).catch(() => null)
            : Promise.resolve(null),
          client.getReviewerStats(address!).catch(() => null),
        ]);
        if (!active) return;
        setBounties(all ?? []);
        setRevStats(rStats);
        setIsReviewer(Boolean(rev?.active || rStats?.reviewer?.active));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [address]);

  useEffect(() => {
    if (!address || tab !== "certificates") return;
    let active = true;
    getLabQuorumClient()
      .listCertificates({ domain: certDomain || undefined })
      .then((list) => {
        if (active) setCerts(list);
      })
      .catch(() => {
        if (active) setCerts([]);
      });
    return () => {
      active = false;
    };
  }, [address, tab, certDomain]);

  const sortedVerdicts = useMemo(() => {
    const list = [...(revStats?.recent_verdicts ?? [])];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "bounty_id") cmp = a.bounty_id - b.bounty_id;
      else if (sortKey === "verdict") cmp = a.verdict.localeCompare(b.verdict);
      else cmp = a.cast_at - b.cast_at;
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [revStats, sortKey, sortAsc]);

  function toggleSort(key: VerdictSortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  }

  if (!address) {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-[#dfdcd3] bg-white p-8 text-center space-y-4">
        <Activity className="h-8 w-8 text-[#1e40af] mx-auto" />
        <h1 className="text-xl font-bold">Wallet Activity Dashboard</h1>
        <p className="text-sm text-[#525b6c]">
          Connect your Stellar wallet to track sponsored bounties, active claim bonds, and pending reviewer queues.
        </p>
        <button
          onClick={connect}
          className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white"
        >
          Connect Wallet
        </button>
      </div>
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const filtered = bounties.filter((b) => {
    if (tab === "sponsor") return b.sponsor === address;
    if (tab === "claimant") return b.claimant === address;
    return b.status === "Submitted" && b.sponsor !== address && b.claimant !== address;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6 text-[#1e40af]" /> My Activity
          </h1>
          <p className="text-xs font-mono text-[#525b6c] mt-1">
            {address}{" "}
            {isReviewer
              ? revStats
                ? `· Accredited Reviewer (${revStats.agreement_rate_pct.toFixed(0)}% agreement)`
                : "· Accredited Reviewer"
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-2 rounded-lg border border-[#dfdcd3] bg-white p-1">
            {(
              [
                ["sponsor", "Sponsored"],
                ["claimant", "Claimed Bonds"],
                ["review", "Needs Review"],
                ["verdicts", "Verdict History"],
                ["certificates", "Certificates"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                  tab === key ? "bg-[#1e40af] text-white" : "text-[#525b6c] hover:text-[#14181f]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "sponsor" && (
            <a
              href={getLabQuorumClient().getBountiesExportCsvUrl({ sponsor: address })}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dfdcd3] bg-white px-3 py-2 text-xs font-medium text-[#14181f] hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
          )}
        </div>
      </div>

      {revStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#dfdcd3] bg-white p-4">
            <div className="text-xs text-[#525b6c]">Quorum Agreement Rate</div>
            <div className="mt-1 text-2xl font-bold font-mono text-[#1e40af]">
              {revStats.agreement_rate_pct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded-xl border border-[#dfdcd3] bg-white p-4">
            <div className="text-xs text-[#525b6c]">Verdicts Submitted</div>
            <div className="mt-1 text-2xl font-bold font-mono">{revStats.reviewer.verdicts_submitted}</div>
          </div>
          <div className="rounded-xl border border-[#dfdcd3] bg-white p-4">
            <div className="text-xs text-[#525b6c]">Quorum Agreements</div>
            <div className="mt-1 text-2xl font-bold font-mono">{revStats.reviewer.quorum_agreements}</div>
          </div>
          <div className="rounded-xl border border-[#dfdcd3] bg-white p-4">
            <div className="text-xs text-[#525b6c]">Recent Indexed Verdicts</div>
            <div className="mt-1 text-2xl font-bold font-mono">{revStats.verdicts_indexed}</div>
          </div>
        </div>
      )}

      {tab === "verdicts" ? (
        <div className="rounded-xl border border-[#dfdcd3] bg-white overflow-hidden">
          <div className="p-4 border-b border-[#dfdcd3] flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Scale className="h-4 w-4 text-[#1e40af]" /> Recent Reviewer Verdicts ({sortedVerdicts.length})
            </h2>
            {revStats && (
              <span className="text-xs font-mono text-[#525b6c]">
                Domain {revStats.reviewer.domain} · {revStats.agreement_rate_pct.toFixed(1)}% agreement
              </span>
            )}
          </div>
          {sortedVerdicts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#525b6c]">
              No indexed verdicts found for {shortAddr(address)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8f7f3] text-[#525b6c] border-b border-[#dfdcd3]">
                  <tr>
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("bounty_id")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-[#14181f]"
                      >
                        Bounty <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("verdict")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-[#14181f]"
                      >
                        Verdict <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 font-semibold">Notes SHA-256</th>
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("cast_at")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-[#14181f]"
                      >
                        Cast Time <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dfdcd3] font-mono">
                  {sortedVerdicts.map((v) => (
                    <tr key={`${v.bounty_id}-${v.reviewer}`} className="hover:bg-[#f8f7f3]">
                      <td className="px-4 py-2.5">
                        <Link href={`/bounties/${v.bounty_id}`} className="text-[#1e40af] hover:underline font-semibold">
                          Bounty #{v.bounty_id}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">{v.verdict}</td>
                      <td className="px-4 py-2.5 text-[#525b6c]">{v.notes_hash.slice(0, 16)}…</td>
                      <td className="px-4 py-2.5 text-[#525b6c]">
                        {v.cast_at > 0 ? new Date(v.cast_at * 1000).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === "certificates" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#525b6c]">
              Indexed Replication Certificates ({certs.length})
            </h2>
            <select
              value={certDomain}
              onChange={(e) => setCertDomain(e.target.value)}
              className="rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Domains</option>
              {DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} — {d.label}
                </option>
              ))}
            </select>
          </div>
          {certs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dfdcd3] bg-white p-8 text-center text-sm text-[#525b6c]">
              No certificates indexed for this domain filter.
            </div>
          ) : (
            <div className="space-y-3">
              {certs.map((c) => (
                <Link
                  key={c.cert_id}
                  href={`/bounties/${c.bounty_id}`}
                  className="rounded-xl border border-[#dfdcd3] bg-white p-4 hover:border-[#1e40af] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[#525b6c]">
                      Certificate #{c.cert_id} · {c.domain} · {c.outcome}
                    </div>
                    <div className="text-xs font-mono text-[#14181f]">
                      Artifact {c.artifact_hash.slice(0, 16)}… · Replicator {shortAddr(c.replicator)}
                    </div>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800">
                    {c.quorum_votes} votes
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="h-44 rounded-xl border border-[#dfdcd3] bg-white animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#dfdcd3] bg-white p-8 text-center text-sm text-[#525b6c]">
          No bounties in this view for {shortAddr(address)}.
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((b) => {
            const bondAtRisk =
              b.status === "Claimed" && b.claim_expires_at > 0 && b.claim_expires_at - nowSec < 86400;
            return (
              <Link
                key={b.id}
                href={`/bounties/${b.id}`}
                className="rounded-xl border border-[#dfdcd3] bg-white p-5 hover:border-[#1e40af] transition flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#525b6c]">
                    <span>#{b.id}</span>
                    <span>· {b.domain}</span>
                    <span className="px-2 py-0.5 rounded bg-stone-100 text-[#14181f]">
                      {b.status}
                    </span>
                    {bondAtRisk && (
                      <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded">
                        <AlertTriangle className="h-3 w-3" /> Claim expiring soon
                      </span>
                    )}
                  </div>
                  <h2 className="font-semibold text-[#14181f]">
                    {b.title || `Replication Bounty #${b.id}`}
                  </h2>
                </div>

                <div className="flex items-center gap-6 text-xs font-mono">
                  <div>
                    <div className="text-[#525b6c]">Reward</div>
                    <div className="font-semibold">{formatUSDC(b.reward_amount)} USDC</div>
                  </div>
                  {b.claim_bond_held > 0 && (
                    <div>
                      <div className="text-[#525b6c]">Bond Locked</div>
                      <div className="font-semibold">{formatUSDC(b.claim_bond_held)} USDC</div>
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-[#525b6c]">
                    {b.status === "Finalized" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    <span>
                      {b.final_outcome ?? `Quorum ${b.reproduced_votes + b.failed_votes}/${b.required_quorum}`}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
