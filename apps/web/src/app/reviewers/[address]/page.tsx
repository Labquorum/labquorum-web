"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReviewerStats } from "@labquorum/sdk";
import { Scale } from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";
import { CopyButton } from "@/components/CopyButton";
import { ActivityFeed } from "@/components/ActivityFeed";

const VERDICT_STYLE: Record<string, string> = {
  Reproduced: "text-emerald-700",
  FailedToReproduce: "text-rose-700",
  Inconclusive: "text-amber-700",
};

export default function ReviewerProfilePage() {
  const params = useParams<{ address: string }>();
  const address = decodeURIComponent(params.address);
  const [stats, setStats] = useState<ReviewerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getLabQuorumClient()
      .getReviewerStats(address)
      .then((s) => !cancelled && setStats(s))
      .catch(
        (e) =>
          !cancelled &&
          setError(e instanceof Error && e.message.includes("404") ? "This address is not an indexed reviewer." : "Reviewer profile unavailable")
      )
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [address]);

  const r = stats?.reviewer;
  const cards = r
    ? [
        { label: "Domain", value: r.domain },
        { label: "Status", value: r.active ? "Active" : "Inactive" },
        { label: "Verdicts", value: String(r.verdicts_submitted) },
        { label: "Agreed with quorum", value: String(r.quorum_agreements) },
        { label: "Agreement rate", value: `${stats!.agreement_rate_pct.toFixed(0)}%` },
      ]
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <Link href="/reviewers" className="text-xs text-[#1e40af] hover:underline">
          ← All reviewers
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Scale className="h-6 w-6 text-[#1e40af]" /> Reviewer {shortAddr(address)}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#525b6c]">
          <span className="break-all">{address}</span>
          <CopyButton value={address} label="Copy Address" />
        </div>
      </div>

      {loading ? (
        <div className="h-24 rounded-xl bg-stone-100 animate-pulse" />
      ) : error ? (
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 text-sm text-[#525b6c]">{error}</div>
      ) : (
        r && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {cards.map((c) => (
                <div key={c.label} className="rounded-lg border border-[#dfdcd3] bg-white p-4">
                  <div className="text-xs text-[#525b6c]">{c.label}</div>
                  <div className="mt-1 text-lg font-bold font-mono">{c.value}</div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#525b6c]">Affiliation hash:</span>
                <span className="font-mono break-all">{r.affiliation_hash || "—"}</span>
              </div>
              {r.registered_at > 0 && (
                <div className="text-[#525b6c]">
                  Accredited {new Date(r.registered_at * 1000).toISOString().slice(0, 10)}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-3">
              <h2 className="text-sm font-semibold">Recent verdicts ({stats!.verdicts_indexed} indexed)</h2>
              {stats!.recent_verdicts.length === 0 ? (
                <p className="text-xs text-[#525b6c]">No revealed verdicts yet.</p>
              ) : (
                <div className="divide-y divide-[#efece5]">
                  {stats!.recent_verdicts.map((v) => (
                    <div key={`${v.bounty_id}-${v.cast_at}`} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Link href={`/bounties/${v.bounty_id}`} className="text-[#1e40af] hover:underline">
                        Bounty #{v.bounty_id}
                      </Link>
                      <span className={`font-semibold ${VERDICT_STYLE[v.verdict] ?? ""}`}>{v.verdict}</span>
                      <span className="font-mono text-[#525b6c]">notes {v.notes_hash.slice(0, 12)}…</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )
      )}

      <ActivityFeed query={{ actor: address }} limit={15} title="Activity by this reviewer" />
    </div>
  );
}
