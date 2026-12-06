"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUSDC, type Bounty, type Certificate, type ReviewerStats } from "@labquorum/sdk";
import { Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";
import { useWallet } from "@/components/WalletContext";

type Tab = "sponsor" | "claimant" | "review" | "certificates";

export default function DashboardPage() {
  const { address, connect } = useWallet();
  const [tab, setTab] = useState<Tab>("sponsor");
  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [certDomain, setCertDomain] = useState("");
  const [revStats, setRevStats] = useState<ReviewerStats | null>(null);
  const [isReviewer, setIsReviewer] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) return;
    let active = true;
    async function load() {
      setLoading(true);
      const client = getLabQuorumClient();
      try {
        let all = await client.listBounties().catch(() => null);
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

        <div className="flex flex-wrap gap-2 rounded-lg border border-[#dfdcd3] bg-white p-1">
          {(
            [
              ["sponsor", "Sponsored"],
              ["claimant", "Claimed Bonds"],
              ["review", "Needs Review"],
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
      </div>

      {tab === "certificates" ? (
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
