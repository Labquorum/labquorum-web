"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  bytesToHex,
  computeVerdictCommitmentHex,
  formatCertificatesBibtex,
  formatUSDC,
  parseUSDCToStroops,
  type BountyDetail,
  type VerdictOutcome,
} from "@labquorum/sdk";
import { CheckCircle2, Download, Eye, FileCheck2, Lock, RefreshCw, Scale, ShieldAlert } from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";
import { downloadTextFile } from "@/lib/download";
import { sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";
import { ActivityFeed } from "@/components/ActivityFeed";
import { IpfsUploadWidget } from "@/components/IpfsUploadWidget";

function randomSaltHex(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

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
  const [verdictMode, setVerdictMode] = useState<"direct" | "commit-reveal">("direct");
  const [saltHex, setSaltHex] = useState("");
  const [computedCommitment, setComputedCommitment] = useState<string | null>(null);
  const [onChainCommitment, setOnChainCommitment] = useState<string | null>(null);
  const [topUpUsdc, setTopUpUsdc] = useState("25");
  const [topUpPoolUsdc, setTopUpPoolUsdc] = useState("0");
  const [extendDays, setExtendDays] = useState("14");
  const [rpcCommitters, setRpcCommitters] = useState<string[]>([]);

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
        const [votes, certificate, committers] = await Promise.all([
          client.getVotesFromRpc(bountyId).catch(() => []),
          bounty.certificate_id
            ? client.getCertificateFromRpc(bounty.certificate_id).catch(() => null)
            : Promise.resolve(null),
          bounty.status === "Submitted"
            ? client.getCommittersFromRpc(bountyId).catch(() => [])
            : Promise.resolve([]),
        ]);
        setRpcCommitters(committers);
        setDetail({
          bounty,
          votes,
          pending_commitments: committers.length,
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

  useEffect(() => {
    if (!saltHex && typeof window !== "undefined") {
      setSaltHex(randomSaltHex());
    }
  }, [saltHex]);

  useEffect(() => {
    if (!address || bountyId <= 0) {
      setOnChainCommitment(null);
      return;
    }
    const storageKey = `labquorum_cr_${bountyId}_${address}`;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          verdict?: VerdictOutcome;
          notesText?: string;
          saltHex?: string;
        };
        if (parsed.verdict) setVerdict(parsed.verdict);
        if (parsed.notesText !== undefined) setNotesText(parsed.notesText);
        if (parsed.saltHex && /^[0-9a-fA-F]{64}$/.test(parsed.saltHex)) {
          setSaltHex(parsed.saltHex);
        }
      }
    } catch {
      // ignore invalid localStorage cache
    }

    const indexed = detail?.commitments?.find((c) => c.reviewer === address)?.commitment ?? null;
    if (indexed) {
      setOnChainCommitment(indexed);
      return;
    }
    const client = getLabQuorumClient();
    if (!client.config.contracts.bountyEscrowId) return;
    client
      .getVerdictCommitmentFromRpc(bountyId, address)
      .then((c) => setOnChainCommitment(c))
      .catch(() => {});
  }, [address, bountyId, detail?.commitments]);

  useEffect(() => {
    let active = true;
    const cleanSalt = saltHex.trim().replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]{64}$/.test(cleanSalt)) {
      setComputedCommitment(null);
      return;
    }
    (async () => {
      try {
        const notesHashHex = await sha256HexFromText(notesText || verdict);
        const digest = await computeVerdictCommitmentHex(verdict, notesHashHex, cleanSalt);
        if (active) setComputedCommitment(digest);
      } catch {
        if (active) setComputedCommitment(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [verdict, notesText, saltHex]);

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
            {metadata.reproduction_steps && metadata.reproduction_steps !== metadata.summary && (
              <div className="pt-1 text-xs text-[#525b6c] whitespace-pre-wrap border-t border-[#dfdcd3]">
                <span className="font-semibold text-[#14181f]">Reproduction Steps: </span>
                {metadata.reproduction_steps}
              </div>
            )}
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
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={extendDays}
                    onChange={(e) => setExtendDays(e.target.value)}
                    title="Days to add to claim deadline"
                    className="w-16 rounded-md border border-[#dfdcd3] px-2.5 py-2 text-xs font-mono"
                  />
                  <button
                    disabled={busy}
                    onClick={() =>
                      execTx((addr) => {
                        const addSecs = Math.max(1, Number(extendDays) || 14) * 86400;
                        const baseTs = Math.max(bounty.claim_deadline, Math.floor(Date.now() / 1000));
                        return getLabQuorumClient().buildExtendClaimDeadlineTx({
                          sponsor: addr,
                          bountyId: bounty.id,
                          newDeadlineUnix: baseTs + addSecs,
                        });
                      })
                    }
                    className="rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-medium text-[#14181f] hover:bg-stone-50 disabled:opacity-50"
                  >
                    Extend +{extendDays}d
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold flex items-center gap-2">
              <Scale className="h-5 w-5 text-[#1e40af]" /> Cast Accredited Reviewer Verdict
            </h2>
            <div className="inline-flex rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setVerdictMode("direct")}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  verdictMode === "direct"
                    ? "bg-white text-[#14181f] shadow-xs"
                    : "text-[#525b6c] hover:text-[#14181f]"
                }`}
              >
                Direct Verdict
              </button>
              <button
                type="button"
                onClick={() => setVerdictMode("commit-reveal")}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-medium transition ${
                  verdictMode === "commit-reveal"
                    ? "bg-[#1e40af] text-white"
                    : "text-[#525b6c] hover:text-[#14181f]"
                }`}
              >
                <Lock className="h-3 w-3" /> Blinded Commit-Reveal
              </button>
            </div>
          </div>

          <p className="text-xs text-[#525b6c]">
            Current tallies — Reproduced: {bounty.reproduced_votes} · FailedToReproduce:{" "}
            {bounty.failed_votes} · Inconclusive: {bounty.inconclusive_votes} (needs{" "}
            {bounty.required_quorum})
            {(detail.pending_commitments || rpcCommitters.length) > 0
              ? ` · Pending commitments: ${detail.pending_commitments ?? rpcCommitters.length}`
              : ""}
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

          {verdictMode === "commit-reveal" && (
            <div className="rounded-lg border border-[#dfdcd3] bg-[#f8f7f3] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#14181f]">
                  Two-Phase Blinded Commitment (Anti-Herding)
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSaltHex(randomSaltHex())}
                    className="inline-flex items-center gap-1 rounded border border-[#dfdcd3] bg-white px-2.5 py-1 hover:bg-stone-50"
                  >
                    <RefreshCw className="h-3 w-3" /> New Salt
                  </button>
                  <button
                    type="button"
                    disabled={!computedCommitment}
                    onClick={async () => {
                      const notesHashHex = await sha256HexFromText(notesText || verdict);
                      downloadTextFile(
                        `labquorum-bounty-${bounty.id}-verdict-salt.json`,
                        "application/json;charset=utf-8",
                        JSON.stringify(
                          {
                            bounty_id: bounty.id,
                            reviewer: address ?? "",
                            verdict,
                            notes_text: notesText,
                            notes_hash: notesHashHex,
                            salt: saltHex,
                            commitment: computedCommitment,
                          },
                          null,
                          2
                        )
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#dfdcd3] bg-white px-2.5 py-1 hover:bg-stone-50 disabled:opacity-50"
                  >
                    <Download className="h-3 w-3" /> Backup Salt JSON
                  </button>
                  <label className="inline-flex items-center gap-1 rounded border border-[#dfdcd3] bg-white px-2.5 py-1 hover:bg-stone-50 cursor-pointer">
                    Load Salt JSON
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const parsed = JSON.parse(await file.text()) as {
                            verdict?: VerdictOutcome;
                            notes_text?: string;
                            salt?: string;
                          };
                          if (parsed.verdict) setVerdict(parsed.verdict);
                          if (parsed.notes_text !== undefined) setNotesText(parsed.notes_text);
                          if (parsed.salt) setSaltHex(parsed.salt);
                        } catch {
                          setErr("Invalid salt backup JSON file.");
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[#525b6c] mb-1">32-Byte Secret Salt (64 hex)</label>
                <input
                  value={saltHex}
                  onChange={(e) => setSaltHex(e.target.value)}
                  placeholder="64 hex characters..."
                  className="w-full rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 font-mono text-xs"
                />
              </div>

              {computedCommitment && (
                <div className="font-mono text-[#525b6c] break-all">
                  Computed SHA-256 Commitment: {computedCommitment}
                </div>
              )}

              {onChainCommitment && (
                <div
                  className={`rounded-md border p-2.5 font-mono break-all ${
                    computedCommitment === onChainCommitment
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-amber-300 bg-amber-50 text-amber-900"
                  }`}
                >
                  Pending On-Chain Commitment: {onChainCommitment}
                  {computedCommitment === onChainCommitment
                    ? " (Matches current verdict, notes, and salt — ready to reveal)"
                    : " (Mismatch with current inputs — restore original verdict/notes/salt to reveal)"}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {verdictMode === "direct" ? (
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
            ) : (
              <>
                <button
                  disabled={busy || !computedCommitment || Boolean(onChainCommitment)}
                  onClick={async () => {
                    if (!computedCommitment) return;
                    if (address && typeof window !== "undefined") {
                      window.localStorage.setItem(
                        `labquorum_cr_${bounty.id}_${address}`,
                        JSON.stringify({ verdict, notesText, saltHex })
                      );
                    }
                    await execTx((addr) =>
                      getLabQuorumClient().buildCommitVerdictTx({
                        reviewer: addr,
                        bountyId: bounty.id,
                        commitmentHex: computedCommitment,
                      })
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" /> 1. Commit Blinded Verdict
                </button>
                <button
                  disabled={
                    busy ||
                    !computedCommitment ||
                    !onChainCommitment ||
                    computedCommitment !== onChainCommitment
                  }
                  onClick={async () => {
                    const notesHashHex = await sha256HexFromText(notesText || verdict);
                    const cleanSalt = saltHex.trim().replace(/^0x/i, "");
                    await execTx((addr) =>
                      getLabQuorumClient().buildRevealVerdictTx({
                        reviewer: addr,
                        bountyId: bounty.id,
                        verdict,
                        notesHashHex,
                        saltHex: cleanSalt,
                      })
                    );
                    if (address && typeof window !== "undefined") {
                      window.localStorage.removeItem(`labquorum_cr_${bounty.id}_${address}`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1e40af] bg-white px-4 py-2 text-sm font-medium text-[#1e40af] hover:bg-blue-50 disabled:opacity-50"
                >
                  <Eye className="h-4 w-4" /> 2. Reveal &amp; Settle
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
              <Link href={`/certificates/${certificate.cert_id}`} className="hover:underline">
                Replication Certificate #{certificate.cert_id}
              </Link>{" "}
              ({certificate.outcome})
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
                <Link href={`/reviewers/${v.reviewer}`} className="font-mono text-[#1e40af] hover:underline">
                  {shortAddr(v.reviewer)}
                </Link>
                <span className="font-semibold">{v.verdict}</span>
                <span className="font-mono text-[#525b6c]">{v.notes_hash.slice(0, 12)}…</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {Number.isFinite(bountyId) && bountyId > 0 && (
        <ActivityFeed query={{ bountyId }} limit={25} title="Bounty timeline" />
      )}
    </div>
  );
}
