"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ReviewerLeaderboardEntry } from "@labquorum/sdk";
import { Scale } from "lucide-react";
import { DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";

export default function ReviewersPage() {
  const [domain, setDomain] = useState("");
  const [rows, setRows] = useState<ReviewerLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getLabQuorumClient()
      .getReviewerLeaderboard({ domain: domain || undefined, limit: 50 })
      .then((page) => !cancelled && setRows(page.reviewers))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Leaderboard unavailable"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [domain]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Scale className="h-6 w-6 text-[#1e40af]" /> Accredited Reviewers
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Reviewers are accredited per domain by stewards and vote on whether a replication reproduced. Agreement
          rate is the share of their verdicts that matched the final quorum outcome.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          className="rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1.5 text-sm"
        >
          <option value="">All domains</option>
          {DOMAINS.map((d) => (
            <option key={d.code} value={d.code}>
              {d.code} — {d.label}
            </option>
          ))}
        </select>
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (lookup.trim()) window.location.href = `/reviewers/${encodeURIComponent(lookup.trim())}`;
          }}
        >
          <input
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="Open reviewer by Stellar address (G...)"
            className="flex-1 rounded-md border border-[#dfdcd3] px-3 py-1.5 text-sm font-mono"
          />
          <button className="rounded-md bg-[#1e40af] px-4 py-1.5 text-sm font-medium text-white">Open</button>
        </form>
      </div>

      {error && <div className="text-sm text-rose-700">{error}</div>}

      <div className="overflow-x-auto rounded-xl border border-[#dfdcd3] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs text-[#525b6c]">
            <tr>
              <th className="px-4 py-2">#</th>
              <th className="px-4 py-2">Reviewer</th>
              <th className="px-4 py-2">Domain</th>
              <th className="px-4 py-2">Verdicts</th>
              <th className="px-4 py-2">Agreed with quorum</th>
              <th className="px-4 py-2">Agreement rate</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[#525b6c]">Loading…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[#525b6c]">No active reviewers indexed yet.</td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.reviewer.address} className="border-t border-[#efece5]">
                  <td className="px-4 py-2 text-[#525b6c]">{i + 1}</td>
                  <td className="px-4 py-2 font-mono">
                    <Link href={`/reviewers/${r.reviewer.address}`} className="text-[#1e40af] hover:underline">
                      {shortAddr(r.reviewer.address)}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-xs font-mono">{r.reviewer.domain}</td>
                  <td className="px-4 py-2">{r.reviewer.verdicts_submitted}</td>
                  <td className="px-4 py-2">{r.reviewer.quorum_agreements}</td>
                  <td className="px-4 py-2 font-semibold">{r.agreement_rate_pct.toFixed(0)}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
