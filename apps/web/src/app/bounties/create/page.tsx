"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseUSDCToStroops } from "@labquorum/sdk";
import { DOMAINS, getLabQuorumClient } from "@/lib/config";
import { sha256HexFromFile, sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { IpfsUploadWidget } from "@/components/IpfsUploadWidget";

export default function CreateBountyPage() {
  const router = useRouter();
  const { address, connect, signTx } = useWallet();

  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState("CS_SYS");
  const [artifactHash, setArtifactHash] = useState("");
  const [rubricUri, setRubricUri] = useState("");
  const [doi, setDoi] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [reproSteps, setReproSteps] = useState("");
  const [rewardUsdc, setRewardUsdc] = useState("100");
  const [reviewerPoolUsdc, setReviewerPoolUsdc] = useState("20");
  const [quorum, setQuorum] = useState("2");
  const [daysOpen, setDaysOpen] = useState("30");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function handleHashSourceText() {
    const src = `${repoUrl}\n${doi}\n${title}`;
    const digest = await sha256HexFromText(src);
    setArtifactHash(digest);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const digest = await sha256HexFromFile(file);
    setArtifactHash(digest);
  }

  async function handleDoiLookup() {
    if (!doi.trim()) return;
    setErrMsg(null);
    setStatusMsg("Fetching Crossref DOI metadata...");
    try {
      const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi.trim())}`);
      if (!res.ok) throw new Error("DOI not found on Crossref");
      const json = (await res.json()) as { message?: { title?: string[]; URL?: string } };
      const crTitle = json.message?.title?.[0];
      if (crTitle && !title) setTitle(`Reproduce: ${crTitle}`);
      if (json.message?.URL && !rubricUri) setRubricUri(json.message.URL);
      const digest = await sha256HexFromText(`${doi.trim()}\n${crTitle ?? title}`);
      if (!artifactHash) setArtifactHash(digest);
      setStatusMsg("Loaded metadata from Crossref.");
    } catch (e) {
      setStatusMsg(null);
      setErrMsg(e instanceof Error ? e.message : "Crossref lookup failed");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);

    if (!address) {
      await connect();
      return;
    }

    setSubmitting(true);
    try {
      const client = getLabQuorumClient();
      const deadline = Math.floor(Date.now() / 1000) + Number(daysOpen) * 86400;

      setStatusMsg("Saving rubric metadata to indexer...");
      await client
        .saveMetadata({
          artifact_hash: artifactHash,
          doi,
          repo_url: repoUrl,
          summary,
          reproduction_steps: reproSteps,
        })
        .catch(() => {
          // Indexer metadata is optional; on-chain bounty remains authoritative
        });

      setStatusMsg("Preparing Soroban transaction...");
      const tx = await client.buildCreateBountyTx({
        sponsor: address,
        title,
        artifactHashHex: artifactHash,
        rubricUri,
        domain,
        rewardStroops: parseUSDCToStroops(rewardUsdc),
        reviewerPoolStroops: parseUSDCToStroops(reviewerPoolUsdc),
        requiredQuorum: Number(quorum),
        claimDeadlineUnix: deadline,
      });

      setStatusMsg("Waiting for wallet signature...");
      const signed = await signTx(tx.toXDR());

      setStatusMsg("Submitting to Stellar Testnet...");
      await client.submitSignedXdr(signed);
      setStatusMsg("Bounty escrowed on Stellar! Redirecting...");
      router.push("/");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14181f]">Fund a Replication Bounty</h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Lock USDC in Soroban escrow against a 32-byte artifact SHA-256 commitment and acceptance rubric.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Bounty Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Reproduce MIT 6.824 Raft Lab 2B Snapshot Tests"
            className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Academic Domain</label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm bg-white"
            >
              {DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} — {d.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Rubric URI (IPFS / GitHub)</label>
            <input
              required
              value={rubricUri}
              onChange={(e) => setRubricUri(e.target.value)}
              placeholder="ipfs://bafy... or https://github.com/..."
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Target Artifact SHA-256 (64 hex chars)</label>
            <div className="flex gap-2">
              <label className="text-xs text-[#1e40af] hover:underline cursor-pointer">
                Hash File
                <input type="file" onChange={handleFileUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleHashSourceText}
                className="text-xs text-[#1e40af] hover:underline"
              >
                Derive from URL/DOI
              </button>
            </div>
          </div>
          <input
            required
            pattern="^(0x)?[0-9a-fA-F]{64}$"
            value={artifactHash}
            onChange={(e) => setArtifactHash(e.target.value)}
            placeholder="64-character SHA-256 digest of tarball, dataset, or commit"
            className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
          />
          <IpfsUploadWidget
            label="Optional: Pin Rubric / Tarball to IPFS (Pinata)"
            onResult={({ sha256Hex, uri }) => {
              setArtifactHash(sha256Hex);
              if (uri && !rubricUri.trim()) setRubricUri(uri);
            }}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Replicator Reward (USDC)</label>
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={rewardUsdc}
              onChange={(e) => setRewardUsdc(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Reviewer Quorum Pool (USDC)</label>
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={reviewerPoolUsdc}
              onChange={(e) => setReviewerPoolUsdc(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Required Quorum (k reviewers)</label>
            <input
              required
              type="number"
              min="1"
              max="7"
              value={quorum}
              onChange={(e) => setQuorum(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Claim Deadline (days)</label>
            <input
              required
              type="number"
              min="1"
              max="180"
              value={daysOpen}
              onChange={(e) => setDaysOpen(e.target.value)}
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#dfdcd3]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#525b6c]">DOI / Reference (Off-chain)</label>
              <button
                type="button"
                onClick={handleDoiLookup}
                className="text-xs text-[#1e40af] hover:underline"
              >
                Lookup DOI
              </button>
            </div>
            <input
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
              placeholder="10.1145/..."
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#525b6c]">Repository URL (Off-chain)</label>
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#525b6c]">Reproduction Summary &amp; Commands</label>
          <textarea
            rows={3}
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              setReproSteps(e.target.value);
            }}
            placeholder="Describe environment, container tag, and expected outputs."
            className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-sm"
          />
        </div>

        {statusMsg && (
          <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-900">
            {statusMsg}
          </div>
        )}
        {errMsg && (
          <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-900">
            {errMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-[#1e40af] hover:bg-blue-800 text-white py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {submitting
            ? "Processing..."
            : address
              ? `Lock ${Number(rewardUsdc) + Number(reviewerPoolUsdc)} USDC & Create Bounty`
              : "Connect Wallet to Continue"}
        </button>
      </form>
    </div>
  );
}
