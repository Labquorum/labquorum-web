"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  DomainSteward,
  Reviewer,
  ReviewerLeaderboardEntry,
  ReviewerStats,
} from "@labquorum/sdk";
import { Award, ShieldPlus, Trophy, Users, X } from "lucide-react";
import { APP_CONFIG, DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";
import { sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";

export default function StewardPage() {
  const { address, connect, signTx } = useWallet();
  const [stewards, setStewards] = useState<DomainSteward[]>([]);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [leaderboard, setLeaderboard] = useState<ReviewerLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [revAddr, setRevAddr] = useState("");
  const [revDomain, setRevDomain] = useState("CS_SYS");
  const [affiliationText, setAffiliationText] = useState("MIT CSAIL Distributed Systems Lab");
  const [batchAddrs, setBatchAddrs] = useState("");
  const [batchDomain, setBatchDomain] = useState("CS_SYS");
  const [batchAffText, setBatchAffText] = useState("University Peer Review Cohort");

  const [stewardDomain, setStewardDomain] = useState("CS_SYS");
  const [stewardAddr, setStewardAddr] = useState("");

  const [selectedReviewer, setSelectedReviewer] = useState<Reviewer | null>(null);
  const [selectedStats, setSelectedStats] = useState<ReviewerStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [newAffText, setNewAffText] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    const client = getLabQuorumClient();
    try {
      const [sList, rList, lbPage] = await Promise.all([
        client.listDomainStewards(),
        client.listReviewers(undefined, false),
        client.getReviewerLeaderboard({ limit: 10 }).catch(() => ({ reviewers: [] })),
      ]);
      setStewards(sList);
      setReviewers(rList);
      setLeaderboard(lbPage.reviewers);
    } catch {
      if (APP_CONFIG.contracts.reviewerRegistryId) {
        const rpcStewards: DomainSteward[] = [];
        for (const d of DOMAINS) {
          const st = await client.getDomainStewardFromRpc(d.code).catch(() => null);
          if (st) {
            rpcStewards.push({ domain: d.code, steward: st, updated_at: 0 });
          }
        }
        setStewards(rpcStewards);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function openReviewerDrawer(rev: Reviewer) {
    setSelectedReviewer(rev);
    setSelectedStats(null);
    setNewAffText("");
    setStatsLoading(true);
    try {
      const stats = await getLabQuorumClient().getReviewerStats(rev.address);
      setSelectedStats(stats);
    } catch {
      setSelectedStats(null);
    } finally {
      setStatsLoading(false);
    }
  }

  async function submitContractTx(label: string, builder: (signer: string) => Promise<{ toXDR(): string }>) {
    if (!address) {
      await connect();
      return;
    }
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const client = getLabQuorumClient();
      const tx = await builder(address);
      const signed = await signTx(tx.toXDR());
      const res = await client.submitSignedXdr(signed);
      setMsg(`${label} confirmed on ledger ${res.ledger} (${res.txHash.slice(0, 12)}…)`);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : `${label} failed`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Award className="h-6 w-6 text-[#1e40af]" /> Institutional Domain Stewards
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Authorized department chairs and research consortium stewards accredit domain-scoped peer reviewers
          without waiting on protocol admin key signatures.
        </p>
      </div>

      {msg && <div className="rounded-md bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">{msg}</div>}
      {err && <div className="rounded-md bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">{err}</div>}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <ShieldPlus className="h-5 w-5 text-[#1e40af]" /> Accredit Domain Reviewer
          </h2>
          <p className="text-xs text-[#525b6c]">
            Must be signed by the active steward for the selected domain.
          </p>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs text-[#525b6c] mb-1">Reviewer Stellar Address</label>
              <input
                value={revAddr}
                onChange={(e) => setRevAddr(e.target.value)}
                placeholder="G..."
                className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#525b6c] mb-1">Academic Domain</label>
              <select
                value={revDomain}
                onChange={(e) => setRevDomain(e.target.value)}
                className="w-full rounded-md border border-[#dfdcd3] bg-white px-3 py-2 text-sm"
              >
                {DOMAINS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#525b6c] mb-1">
                Affiliation Reference (SHA-256 hashed on-chain)
              </label>
              <input
                value={affiliationText}
                onChange={(e) => setAffiliationText(e.target.value)}
                placeholder="e.g. Stanford Medicine · ORCID 0000-..."
                className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
              />
            </div>
            <button
              disabled={busy || !revAddr.trim()}
              onClick={() =>
                submitContractTx("Reviewer accreditation", async (signer) => {
                  const cleanAff = affiliationText.trim().replace(/^0x/i, "");
                  const affiliationHashHex = /^[0-9a-fA-F]{64}$/.test(cleanAff)
                    ? cleanAff.toLowerCase()
                    : await sha256HexFromText(affiliationText || "independent");
                  return getLabQuorumClient().buildRegisterReviewerByStewardTx({
                    steward: signer,
                    reviewer: revAddr.trim(),
                    domain: revDomain,
                    affiliationHashHex,
                  });
                })
              }
              className="w-full rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Sign &amp; Accredit Reviewer
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
          <h2 className="font-semibold">Admin: Assign / Clear Domain Steward</h2>
          <p className="text-xs text-[#525b6c]">
            Protocol admin governance action. Leave steward address empty to revoke stewardship.
          </p>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs text-[#525b6c] mb-1">Domain</label>
              <select
                value={stewardDomain}
                onChange={(e) => setStewardDomain(e.target.value)}
                className="w-full rounded-md border border-[#dfdcd3] bg-white px-3 py-2 text-sm"
              >
                {DOMAINS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#525b6c] mb-1">
                Steward Stellar Address (blank to clear)
              </label>
              <input
                value={stewardAddr}
                onChange={(e) => setStewardAddr(e.target.value)}
                placeholder="G... or leave blank"
                className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              disabled={busy}
              onClick={() =>
                submitContractTx("Steward update", (signer) =>
                  getLabQuorumClient().buildSetDomainStewardTx({
                    admin: signer,
                    domain: stewardDomain,
                    steward: stewardAddr.trim() || null,
                  })
                )
              }
              className="w-full rounded-md border border-[#1e40af] px-4 py-2 text-sm font-medium text-[#1e40af] hover:bg-blue-50 disabled:opacity-50"
            >
              {stewardAddr.trim() ? "Assign Domain Steward" : "Clear Domain Steward"}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Users className="h-5 w-5 text-[#1e40af]" /> Batch Accredit Reviewer Cohort (up to 20)
        </h2>
        <p className="text-xs text-[#525b6c]">
          Onboards up to 20 reviewer wallets in a single transaction using{" "}
          <code className="font-mono">ReviewerRegistry.batch_register_reviewers</code> (admin or domain steward).
        </p>
        <div className="grid md:grid-cols-2 gap-3 text-sm">
          <textarea
            rows={3}
            value={batchAddrs}
            onChange={(e) => setBatchAddrs(e.target.value)}
            placeholder="Paste G... reviewer addresses separated by newlines or commas"
            className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 font-mono text-xs"
          />
          <div className="space-y-2">
            <select
              value={batchDomain}
              onChange={(e) => setBatchDomain(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] bg-white px-3 py-2 text-sm"
            >
              {DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} — {d.label}
                </option>
              ))}
            </select>
            <input
              value={batchAffText}
              onChange={(e) => setBatchAffText(e.target.value)}
              placeholder="Shared department affiliation reference"
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={busy || !batchAddrs.trim()}
          onClick={() => {
            const list = batchAddrs
              .split(/[\s,;]+/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (list.length === 0 || list.length > 20) {
              setErr("Provide 1 to 20 reviewer Stellar addresses for batch_register_reviewers.");
              return;
            }
            submitContractTx(`Batch accredit ${list.length} reviewer(s)`, async (signer) => {
              const affHex = await sha256HexFromText(batchAffText || "university-cohort");
              return getLabQuorumClient().buildBatchRegisterReviewersTx({
                caller: signer,
                reviewers: list,
                domain: batchDomain,
                affiliationHashesHex: list.map(() => affHex),
              });
            });
          }}
          className="rounded-md bg-[#1e40af] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Sign &amp; Batch Accredit Cohort
        </button>
      </div>

      {leaderboard.length > 0 && (
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
          <h2 className="font-semibold flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#1e40af]" /> Reviewer Quorum Leaderboard
          </h2>
          <div className="divide-y divide-[#dfdcd3]">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.reviewer.address}
                onClick={() => openReviewerDrawer(entry.reviewer)}
                className="py-2.5 px-2 -mx-2 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-[#f8f7f3] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 font-mono">
                  <span className="w-5 text-[#525b6c] font-semibold">#{idx + 1}</span>
                  <span className="text-[#1e40af] font-medium">{shortAddr(entry.reviewer.address)}</span>
                  <span className="px-2 py-0.5 rounded bg-stone-100">{entry.reviewer.domain}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[#525b6c]">
                  <span>
                    {entry.reviewer.quorum_agreements}/{entry.reviewer.verdicts_submitted} agreed
                  </span>
                  <span className="font-semibold text-[#14181f]">
                    {entry.agreement_rate_pct.toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
        <h2 className="font-semibold">Active Domain Stewards ({stewards.length})</h2>
        {loading ? (
          <div className="h-16 rounded bg-stone-100 animate-pulse" />
        ) : stewards.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No delegated domain stewards indexed yet.</p>
        ) : (
          <div className="divide-y divide-[#dfdcd3]">
            {stewards.map((s) => (
              <div key={s.domain} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-stone-100 font-mono font-semibold">{s.domain}</span>
                <span className="font-mono flex items-center gap-2">
                  <span>{shortAddr(s.steward)}</span>
                  <CopyButton value={s.steward} label="Copy" />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Users className="h-5 w-5 text-[#1e40af]" /> Indexed Reviewer Directory ({reviewers.length})
        </h2>
        {reviewers.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No reviewers indexed yet.</p>
        ) : (
          <div className="divide-y divide-[#dfdcd3]">
            {reviewers.map((r) => (
              <div
                key={r.address}
                onClick={() => openReviewerDrawer(r)}
                className="py-2.5 px-2 -mx-2 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-[#f8f7f3] cursor-pointer transition"
              >
                <span className="font-mono flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => openReviewerDrawer(r)}
                    className="text-[#1e40af] hover:underline font-medium"
                  >
                    {shortAddr(r.address)}
                  </button>
                  <CopyButton value={r.address} label="Copy" />
                </span>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <span className="px-2 py-0.5 rounded bg-stone-100 font-mono">{r.domain}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      r.active ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {r.active ? "Active" : "Suspended"}
                  </span>
                  <button
                    type="button"
                    onClick={() => openReviewerDrawer(r)}
                    className="rounded border border-[#dfdcd3] bg-white px-2 py-0.5 text-[11px] hover:bg-stone-50"
                  >
                    Stats
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      submitContractTx(r.active ? "Suspend reviewer" : "Activate reviewer", (signer) => {
                        const isDomainSteward = stewards.some(
                          (s) => s.domain === r.domain && s.steward === signer
                        );
                        const client = getLabQuorumClient();
                        return isDomainSteward
                          ? client.buildSetReviewerStatusByStewardTx({
                              caller: signer,
                              reviewer: r.address,
                              active: !r.active,
                            })
                          : client.buildSetReviewerStatusTx({
                              admin: signer,
                              reviewer: r.address,
                              active: !r.active,
                            });
                      })
                    }
                    className="rounded border border-[#dfdcd3] px-2 py-0.5 text-[11px] hover:bg-stone-50 disabled:opacity-50"
                  >
                    {r.active ? "Suspend" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedReviewer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => setSelectedReviewer(null)}>
          <div
            className="w-full max-w-md bg-white h-full overflow-y-auto border-l border-[#dfdcd3] p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#14181f]">Reviewer Profile &amp; Stats</h3>
                <p className="text-xs font-mono text-[#525b6c] break-all mt-1">
                  {selectedReviewer.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReviewer(null)}
                className="rounded-md p-1 text-[#525b6c] hover:bg-stone-100"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-3">
                <div className="text-[#525b6c]">Domain &amp; Status</div>
                <div className="font-semibold font-mono mt-1">
                  {selectedReviewer.domain} · {selectedReviewer.active ? "Active" : "Suspended"}
                </div>
              </div>
              <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-3">
                <div className="text-[#525b6c]">Quorum Agreement Rate</div>
                <div className="font-bold font-mono text-base text-[#1e40af] mt-0.5">
                  {statsLoading
                    ? "…"
                    : selectedStats
                      ? `${selectedStats.agreement_rate_pct.toFixed(1)}%`
                      : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-3">
                <div className="text-[#525b6c]">Verdicts Submitted</div>
                <div className="font-bold font-mono text-base mt-0.5">
                  {selectedStats?.reviewer.verdicts_submitted ?? selectedReviewer.verdicts_submitted}
                </div>
              </div>
              <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-3">
                <div className="text-[#525b6c]">Quorum Agreements</div>
                <div className="font-bold font-mono text-base mt-0.5">
                  {selectedStats?.reviewer.quorum_agreements ?? selectedReviewer.quorum_agreements}
                </div>
              </div>
            </div>

            <div className="text-xs font-mono text-[#525b6c] break-all">
              Affiliation SHA-256: {selectedReviewer.affiliation_hash || "—"}
            </div>

            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-3 space-y-2 text-xs">
              <div className="font-semibold text-[#14181f]">Rotate Affiliation Attestation</div>
              <input
                value={newAffText}
                onChange={(e) => setNewAffText(e.target.value)}
                placeholder="New affiliation string or 64-hex SHA-256"
                className="w-full rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy || !newAffText.trim()}
                onClick={() =>
                  submitContractTx("Affiliation hash update", async (signer) => {
                    const cleanAff = newAffText.trim().replace(/^0x/i, "");
                    const affiliationHashHex = /^[0-9a-fA-F]{64}$/.test(cleanAff)
                      ? cleanAff.toLowerCase()
                      : await sha256HexFromText(newAffText);
                    return getLabQuorumClient().buildUpdateAffiliationHashTx({
                      caller: signer,
                      reviewer: selectedReviewer.address,
                      affiliationHashHex,
                    });
                  })
                }
                className="rounded-md bg-[#1e40af] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                Update Affiliation Hash
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Recent Verdicts</h4>
              {statsLoading ? (
                <div className="h-20 rounded bg-stone-100 animate-pulse" />
              ) : !selectedStats || selectedStats.recent_verdicts.length === 0 ? (
                <p className="text-xs text-[#525b6c]">No indexed verdicts yet for this reviewer.</p>
              ) : (
                <div className="divide-y divide-[#dfdcd3] border border-[#dfdcd3] rounded-lg">
                  {selectedStats.recent_verdicts.map((v) => (
                    <Link
                      key={`${v.bounty_id}-${v.cast_at}`}
                      href={`/bounties/${v.bounty_id}`}
                      className="p-2.5 flex items-center justify-between text-xs hover:bg-[#f8f7f3]"
                    >
                      <span className="font-mono text-[#1e40af]">Bounty #{v.bounty_id}</span>
                      <span className="font-semibold">{v.verdict}</span>
                      <span className="font-mono text-[#525b6c]">{v.notes_hash.slice(0, 10)}…</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
