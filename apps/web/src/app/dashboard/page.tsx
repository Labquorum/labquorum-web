"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUSDC, type Bounty } from "@labquorum/sdk";
import { Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";
import { useWallet } from "@/components/WalletContext";

type Tab = "sponsor" | "claimant" | "review";

export default function DashboardPage() {
  const { address, connect } = useWallet();
  const [tab, setTab] = useState<Tab>("sponsor");
  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [isReviewer, setIsReviewer] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) return;
    let active = true;
    async function load() {
      setLoading(true);
      const client = getLabQuorumClient();
      try {
        let all = (await client.listBounties()).bounties.catch(() => null);
        if (!all && client.config.contracts.bountyEscrowId) {
          all = await client.listBountiesFromRpc(25).catch(() => []);
        }
        const rev = client.config.contracts.reviewerRegistryId
          ? await client.getReviewerFromRpc(address!).catch(() => null)
          : null;
        if (!active) return;
        setBounties(all ?? []);
        setIsReviewer(Boolean(rev?.active));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [address]);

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
            {address} {isReviewer ? "· Accredited Reviewer" : ""}
          </p>
        </div>

        <div className="flex gap-2 rounded-lg border border-[#dfdcd3] bg-white p-1">
          {(
            [
              ["sponsor", "Sponsored"],
              ["claimant", "Claimed Bonds"],
              ["review", "Needs Review"],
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

      {loading ? (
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
