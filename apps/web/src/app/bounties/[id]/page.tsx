"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  formatCertificatesBibtex,
  formatUSDC,
  parseUSDCToStroops,
  type BountyDetail,
  type VerdictOutcome,
} from "@labquorum/sdk";
import { CheckCircle2, Download, FileCheck2, Scale, ShieldAlert } from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";
import { downloadTextFile } from "@/lib/download";
import { sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";
import { IpfsUploadWidget } from "@/components/IpfsUploadWidget";

export default function BountyDetailPage() {
  const params = useParams<{ id: string }>();
  const bountyId = Number(params.id);
  const { address, connect, signTx } = useWallet();

  const [detail, setDetail] = useState<BountyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [reportUri, setReportUri] = useState("");
  const [reportHash, setReportHash] = useState("");
  const [verdict, setVerdict] = useState<VerdictOutcome>("Reproduced");
  const [notesText, setNotesText] = useState("");
  const [topUpUsdc, setTopUpUsdc] = useState("25");
  const [topUpPoolUsdc, setTopUpPoolUsdc] = useState("0");

  const refresh = useCallback(async () => {
    setLoading(true);
    setErr(null);
    const client = getLabQuorumClient();
    try {
      const data = await client.getBountyDetail(bountyId);
      setDetail(data);
    } catch {
      try {
        const bounty = await client.getBountyFromRpc(bountyId);
        if (!bounty) {
          setErr("Bounty not found on Stellar Testnet.");
          return;
        }
        const [votes, certificate] = await Promise.all([
          client.getVotesFromRpc(bountyId).catch(() => []),
          bounty.certificate_id
            ? client.getCertificateFromRpc(bounty.certificate_id).catch(() => null)
            : Promise.resolve(null),
        ]);
        setDetail({
          bounty,
          votes,
          certificate: certificate ?? undefined,
        });
      } catch (rpcErr) {
        setErr(rpcErr instanceof Error ? rpcErr.message : "Failed to load bounty");
      }
    } finally {
      setLoading(false);
    }
  }, [bountyId]);

  useEffect(() => {
    if (bountyId > 0) refresh();
  }, [bountyId, refresh]);

  async function execTx(build: (addr: string) => Promise<import("@stellar/stellar-sdk").Transaction>) {
    setErr(null);
    setMsg(null);
    if (!address) {
      await connect();
      return;
    }
    setBusy(true);
    try {
      const client = getLabQuorumClient();
      const tx = await build(address);
      const signed = await signTx(tx.toXDR());
      await client.submitSignedXdr(signed);
      setMsg("Confirmed on Stellar Testnet.");
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Transaction failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="h-64 rounded-xl border border-[#dfdcd3] bg-white animate-pulse" />;
  }

  if (!detail) {
    return (
      <div className="rounded-xl border border-[#dfdcd3] bg-white p-8 text-center text-sm text-[#525b6c]">
        {err || "Bounty not found."}
      </div>
    );
  }

  const { bounty, votes, certificate, metadata } = detail;
  const bondPreview = Math.max(Math.floor(bounty.reward_amount * 0.1), 5_0000000);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-stone-100 text-[#525b6c]">
            Bounty #{bounty.id} · {bounty.domain} · Quorum {bounty.required_quorum}
          </span>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-[#1e40af] border border-blue-200">
            {bounty.status}
          </span>
        </div>

        <h1 className="text-2xl font-bold text-[#14181f]">
          {bounty.title || `Replication Bounty #${bounty.id}`}
        </h1>

        <div className="grid sm:grid-cols-3 gap-4 pt-2 text-sm">
          <div className="rounded-lg bg-[#f8f7f3] border border-[#dfdcd3] p-3">
            <div className="text-xs text-[#525b6c]">Replicator Reward</div>
            <div className="font-bold font-mono text-lg">{formatUSDC(bounty.reward_amount)} USDC</div>
          </div>
          <div className="rounded-lg bg-[#f8f7f3] border border-[#dfdcd3] p-3">
            <div className="text-xs text-[#525b6c]">Reviewer Quorum Pool</div>
            <div className="font-bold font-mono text-lg">{formatUSDC(bounty.reviewer_pool)} USDC</div>
          </div>
          <div className="rounded-lg bg-[#f8f7f3] border border-[#dfdcd3] p-3">
            <div className="text-xs text-[#525b6c]">Anti-Sybil Claim Bond</div>
            <div className="font-bold font-mono text-lg">
              {formatUSDC(bounty.claim_bond_held > 0 ? bounty.claim_bond_held : bondPreview)} USDC
            </div>
          </div>
        </div>

        <div className="space-y-1.5 text-xs font-mono text-[#525b6c] pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-all">Sponsor: {bounty.sponsor}</span>
            <CopyButton value={bounty.sponsor} label="Copy" />
          </div>
          {bounty.claimant && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-all">Claimant: {bounty.claimant}</span>
              <CopyButton value={bounty.claimant} label="Copy" />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-all">Artifact SHA-256: {bounty.artifact_hash}</span>
            <CopyButton value={bounty.artifact_hash} label="Copy SHA-256" />
          </div>
          {bounty.rubric_uri && <div>Rubric URI: {bounty.rubric_uri}</div>}
          {bounty.report_uri && <div>Report URI: {bounty.report_uri}</div>}
        </div>

        {metadata && (
          <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4 space-y-2 text-sm">
            <div className="font-semibold text-[#14181f]">Off-Chain Rubric &amp; Context</div>
            {metadata.doi && <div className="text-xs font-mono">DOI: {metadata.doi}</div>}
            {metadata.repo_url && <div className="text-xs font-mono">Repo: {metadata.repo_url}</div>}
            {metadata.summary && <p className="text-[#525b6c]">{metadata.summary}</p>}
          </div>
        )}
      </div>

      {msg && <div className="rounded-md bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">{msg}</div>}
      {err && <div className="rounded-md bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">{err}</div>}

      {bounty.status === "Open" && (
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Claim Replication Window</h2>
            <p className="text-sm text-[#525b6c]">
              Stake {formatUSDC(bondPreview)} USDC refundable bond to lock this bounty for 7 days.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() =>
                execTx((addr) => getLabQuorumClient().buildClaimBountyTx(addr, bounty.id))
              }
              className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Claim &amp; Stake Bond
            </button>
            {address === bounty.sponsor && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    value={topUpUsdc}
                    onChange={(e) => setTopUpUsdc(e.target.value)}
                    placeholder="Reward USDC"
                    title="Additional Replicator Reward (USDC)"
                    className="w-20 rounded-md border border-[#dfdcd3] px-2.5 py-2 text-xs font-mono"
                  />
                  <input
                    value={topUpPoolUsdc}
                    onChange={(e) => setTopUpPoolUsdc(e.target.value)}
                    placeholder="Pool USDC"
                    title="Optional Reviewer Pool Top-Up (USDC)"
                    className="w-20 rounded-md border border-[#dfdcd3] px-2.5 py-2 text-xs font-mono"
                  />
                  <button
                    disabled={busy}
                    onClick={() =>
                      execTx((addr) => {
                        const rewardDelta = parseUSDCToStroops(topUpUsdc || "0");
                        const poolDelta = parseUSDCToStroops(topUpPoolUsdc || "0");
                        const client = getLabQuorumClient();
                        return poolDelta > 0n
                          ? client.buildTopUpBountyWithPoolTx({
                              sponsor: addr,
                              bountyId: bounty.id,
                              rewardDeltaStroops: rewardDelta,
                              poolDeltaStroops: poolDelta,
                            })
                          : client.buildTopUpBountyTx({
                              sponsor: addr,
                              bountyId: bounty.id,
                              additionalStroops: rewardDelta,
                            });
                      })
                    }
                    className="rounded-md border border-[#1e40af] px-3 py-2 text-sm font-medium text-[#1e40af] hover:bg-blue-50 disabled:opacity-50"
                  >
                    Top Up
                  </button>
                </div>
                <button
                  disabled={busy}
                  onClick={() =>
                    execTx((addr) => getLabQuorumClient().buildCancelBountyTx(addr, bounty.id))
                  }
                  className="rounded-md border border-rose-300 px-4 py-2 text-sm font-medium text-rose-800 hover:bg-rose-50"
                >
                  Cancel Bounty
                </button>
              </>
            )}
            <button
              disabled={busy}
              onClick={() =>
                execTx((addr) => getLabQuorumClient().buildExpireBountyTx(addr, bounty.id))
              }
              className="rounded-md border border-[#dfdcd3] px-4 py-2 text-sm text-[#525b6c] hover:bg-stone-50"
            >
              Expire &amp; Refund
            </button>
          </div>
        </div>
      )}

      {bounty.status === "Claimed" && (
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-[#1e40af]" /> Submit Replication Report
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              value={reportUri}
              onChange={(e) => setReportUri(e.target.value)}
              placeholder="Report URI (ipfs://... or gist)"
              className="rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                value={reportHash}
                onChange={(e) => setReportHash(e.target.value)}
                placeholder="Report SHA-256 (64 hex)"
                className="flex-1 rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
              />
              <button
                type="button"
                onClick={async () => setReportHash(await sha256HexFromText(reportUri || "report"))}
                className="rounded-md border border-[#dfdcd3] px-3 py-2 text-xs"
              >
                Hash URI
              </button>
            </div>
          </div>
          <IpfsUploadWidget
            label="Optional: Pin Replication Report Archive to IPFS (Pinata) & Auto-Fill SHA-256"
            onResult={({ sha256Hex, uri }) => {
              setReportHash(sha256Hex);
              if (uri) setReportUri(uri);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <button
              disabled={busy}
              onClick={() =>
                execTx((addr) =>
                  getLabQuorumClient().buildSubmitReplicationTx({
                    claimant: addr,
                    bountyId: bounty.id,
                    reportHashHex: reportHash,
                    reportUri,
                  })
                )
              }
              className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Submit Report
            </button>
            <button
              disabled={busy}
              onClick={() =>
                execTx((addr) => getLabQuorumClient().buildSlashExpiredClaimTx(addr, bounty.id))
              }
              className="rounded-md border border-[#dfdcd3] px-4 py-2 text-sm text-[#525b6c]"
            >
              Slash Expired Claim
            </button>
          </div>
        </div>
      )}

      {bounty.status === "Submitted" && (
        <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#1e40af]" /> Cast Accredited Reviewer Verdict
          </h2>
          <p className="text-xs text-[#525b6c]">
            Current tallies — Reproduced: {bounty.reproduced_votes} · FailedToReproduce:{" "}
            {bounty.failed_votes} · Inconclusive: {bounty.inconclusive_votes} (needs{" "}
            {bounty.required_quorum})
          </p>
          <div className="grid sm:grid-cols-2 gap-4">
            <select
              value={verdict}
              onChange={(e) => setVerdict(e.target.value as VerdictOutcome)}
              className="rounded-md border border-[#dfdcd3] px-3 py-2 text-sm bg-white"
            >
              <option value="Reproduced">Reproduced (Pays Replicator)</option>
              <option value="FailedToReproduce">FailedToReproduce (Pays Replicator)</option>
              <option value="Inconclusive">Inconclusive (Slashes Bond &amp; Reopens)</option>
            </select>
            <input
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Reviewer notes or log summary (hashed on-chain)"
              className="rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              disabled={busy}
              onClick={async () => {
                const notesHashHex = await sha256HexFromText(notesText || verdict);
                await execTx((addr) =>
                  getLabQuorumClient().buildCastVerdictTx({
                    reviewer: addr,
                    bountyId: bounty.id,
                    verdict,
                    notesHashHex,
                  })
                );
              }}
              className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Sign &amp; Cast Verdict
            </button>
            <button
              disabled={busy}
              onClick={() =>
                execTx((addr) => getLabQuorumClient().buildExpireBountyTx(addr, bounty.id))
              }
              className="rounded-md border border-[#dfdcd3] px-4 py-2 text-sm text-[#525b6c] hover:bg-stone-50"
            >
              Expire Unreviewed
            </button>
          </div>
        </div>
      )}

      {certificate && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-emerald-950">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              Replication Certificate #{certificate.cert_id} ({certificate.outcome})
            </div>
            <div className="flex items-center gap-2">
              <CopyButton
                value={formatCertificatesBibtex([certificate], metadata ?? undefined)}
                label="Copy BibTeX"
              />
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `labquorum-cert-${certificate.cert_id}.bib`,
                    "application/x-bibtex;charset=utf-8",
                    formatCertificatesBibtex([certificate], metadata ?? undefined)
                  )
                }
                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-emerald-950 hover:bg-emerald-100"
              >
                <Download className="h-3 w-3" /> .bib
              </button>
            </div>
          </div>
          <div className="text-xs font-mono text-emerald-900 space-y-1">
            <div>Replicator: {certificate.replicator}</div>
            <div>Quorum Votes: {certificate.quorum_votes}</div>
            <div className="break-all">Report Hash: {certificate.report_hash}</div>
            <div>Disputed: {certificate.disputed ? "Yes" : "No"}</div>
          </div>
          <pre className="rounded-lg border border-emerald-200 bg-white/90 p-3 text-[11px] font-mono text-[#14181f] overflow-x-auto">
            {formatCertificatesBibtex([certificate], metadata ?? undefined)}
          </pre>
        </div>
      )}

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#1e40af]" /> Reviewer Quorum Votes ({votes.length})
        </h2>
        {votes.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No reviewer verdicts cast yet.</p>
        ) : (
          <div className="divide-y divide-[#dfdcd3]">
            {votes.map((v) => (
              <div key={v.reviewer} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-mono">{shortAddr(v.reviewer)}</span>
                <span className="font-semibold">{v.verdict}</span>
                <span className="font-mono text-[#525b6c]">{v.notes_hash.slice(0, 12)}…</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
