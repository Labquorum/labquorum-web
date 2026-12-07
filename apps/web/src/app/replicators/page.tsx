"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUSDC, type ReplicatorProfile } from "@labquorum/sdk";
import { GraduationCap } from "lucide-react";
import { DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";

export default function ReplicatorsPage() {
  const [domain, setDomain] = useState("");
  const [rows, setRows] = useState<ReplicatorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getLabQuorumClient()
      .getReplicatorLeaderboard({ domain: domain || undefined, limit: 50 })
      .then((page) => !cancelled && setRows(page.replicators))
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
          <GraduationCap className="h-6 w-6 text-[#1e40af]" /> Replicator Portfolios
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Every quorum-certified replication is a verifiable credential. Students and early-career researchers can
          link their portfolio in applications; reviewers and admissions panels can audit each certificate on-chain.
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
            if (lookup.trim()) window.location.href = `/replicators/${encodeURIComponent(lookup.trim())}`;
          }}
        >
          <input
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="Open portfolio by Stellar address (G...)"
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
              <th className="px-4 py-2">Replicator</th>
              <th className="px-4 py-2">Certificates</th>
              <th className="px-4 py-2">Reproduced / Failed</th>
              <th className="px-4 py-2">Disputed</th>
              <th className="px-4 py-2">Earned</th>
              <th className="px-4 py-2">Domains</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[#525b6c]">Loading…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[#525b6c]">No certified replicators yet.</td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.address} className="border-t border-[#efece5]">
                  <td className="px-4 py-2 text-[#525b6c]">{i + 1}</td>
                  <td className="px-4 py-2 font-mono">
                    <Link href={`/replicators/${r.address}`} className="text-[#1e40af] hover:underline">
                      {shortAddr(r.address)}
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-semibold">{r.certificates_total}</td>
                  <td className="px-4 py-2">
                    {r.reproduced} / {r.failed_to_reproduce}
                  </td>
                  <td className={`px-4 py-2 ${r.disputed ? "text-rose-700 font-medium" : ""}`}>{r.disputed}</td>
                  <td className="px-4 py-2 font-mono">{formatUSDC(r.total_earned)} USDC</td>
                  <td className="px-4 py-2 text-xs font-mono">{r.domains.join(", ")}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
