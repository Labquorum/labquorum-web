"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CHALLENGE_WINDOW_SECS,
  formatUSDC,
  type Certificate,
  type CertificateChallenge,
  type ChallengeBondConfig,
  type ChallengeStatus,
} from "@labquorum/sdk";
import { Check, ExternalLink, Gavel, ShieldAlert, X } from "lucide-react";
import { explorerTxUrl, getLabQuorumClient, shortAddr } from "@/lib/config";
import { sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";
import { IpfsUploadWidget } from "@/components/IpfsUploadWidget";

const STATUS_TABS: { value: ChallengeStatus | ""; label: string }[] = [
  { value: "Open", label: "Open" },
  { value: "Upheld", label: "Upheld" },
  { value: "Rejected", label: "Rejected" },
  { value: "", label: "All" },
];

const STATUS_STYLES: Record<ChallengeStatus, string> = {
  Open: "bg-amber-50 text-amber-800 border-amber-200",
  Upheld: "bg-rose-50 text-rose-800 border-rose-200",
  Rejected: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

function formatDate(unix: number): string {
  if (!unix) return "—";
  return new Date(unix * 1000).toLocaleString();
}

function windowRemaining(cert: Certificate): string {
  const closes = cert.issued_at + CHALLENGE_WINDOW_SECS;
  const secs = closes - Math.floor(Date.now() / 1000);
  if (secs <= 0) return "closed";
  const days = Math.floor(secs / 86_400);
  const hours = Math.floor((secs % 86_400) / 3_600);
  return days > 0 ? `${days}d ${hours}h left` : `${hours}h left`;
}

function ChallengesBoard() {
  const params = useSearchParams();
  const { address, connect, signTx } = useWallet();

  const [statusTab, setStatusTab] = useState<ChallengeStatus | "">("Open");
  const [challenges, setChallenges] = useState<CertificateChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tx?: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [certIdInput, setCertIdInput] = useState(params.get("cert") ?? "");
  const [cert, setCert] = useState<Certificate | null>(null);
  const [certErr, setCertErr] = useState<string | null>(null);
  const [evidenceHash, setEvidenceHash] = useState("");
  const [evidenceUri, setEvidenceUri] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getLabQuorumClient().listChallenges({
        status: statusTab || undefined,
      });
      setChallenges(list);
    } catch {
      setChallenges([]);
    } finally {
      setLoading(false);
    }
  }, [statusTab]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadCert = useCallback(async (raw: string) => {
    setCert(null);
    setCertErr(null);
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) return;
    const client = getLabQuorumClient();
    try {
      const c = await client.getCertificate(id).catch(() => client.getCertificateFromRpc(id));
      if (!c) {
        setCertErr(`Certificate #${id} not found`);
        return;
      }
      setCert(c);
    } catch (e) {
      setCertErr(e instanceof Error ? e.message : "Certificate lookup failed");
    }
  }, []);

  useEffect(() => {
    if (certIdInput) loadCert(certIdInput);
    // Only auto-load the certificate passed via ?cert= on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(label: string, build: (signer: string) => Promise<{ toXDR(): string }>) {
    if (!address) {
      await connect();
      return;
    }
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const client = getLabQuorumClient();
      const tx = await build(address);
      const signed = await signTx(tx.toXDR());
      const res = await client.submitSignedXdr(signed);
      setMsg({ text: `${label} confirmed on ledger ${res.ledger}`, tx: res.txHash });
      await refresh();
      if (cert) await loadCert(String(cert.cert_id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : `${label} failed`);
    } finally {
      setBusy(false);
    }
  }

  async function hashNote() {
    if (!evidenceNote.trim()) return;
    setEvidenceHash(await sha256HexFromText(evidenceNote));
  }

  // Bond a challenger must lock (null = free), and the connected wallet's test-USDC balance.
  const [bond, setBond] = useState<ChallengeBondConfig | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  useEffect(() => {
    getLabQuorumClient()
      .getChallengeBondFromRpc()
      .then(setBond)
      .catch(() => setBond(null));
  }, []);
  useEffect(() => {
    setBalance(null);
    const client = getLabQuorumClient();
    if (!address || !bond || bond.token !== client.config.contracts.testFaucetId) return;
    client
      .getUsdcBalance(address)
      .then(setBalance)
      .catch(() => setBalance(null));
  }, [address, bond]);
  const cannotAffordBond = !!bond && balance !== null && balance < BigInt(bond.amount);

  const isReplicator = !!(address && cert && cert.replicator === address);
  const windowClosed = !!cert && windowRemaining(cert) === "closed";
  const canOpen =
    !!cert &&
    !cert.disputed &&
    !isReplicator &&
    !windowClosed &&
    /^[0-9a-f]{64}$/.test(evidenceHash) &&
    evidenceUri.trim().length > 0 &&
    evidenceUri.length <= 256 &&
    !cannotAffordBond;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Gavel className="h-6 w-6 text-[#1e40af]" /> Certificate Challenges
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Anyone can contest a replication certificate within 30 days of issuance by committing a SHA-256 of
          their evidence. The protocol admin or the certificate domain&apos;s steward rules on it: upheld
          challenges mark the certificate <span className="font-semibold">disputed</span> on-chain.
        </p>
      </div>

      {msg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 flex flex-wrap items-center gap-2">
          {msg.text}
          {msg.tx && (
            <a href={explorerTxUrl(msg.tx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
              View tx <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
      {err && <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{err}</div>}

      <section className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#1e40af]" /> Open a Challenge
        </h2>
        <div className="flex gap-2">
          <input
            value={certIdInput}
            onChange={(e) => setCertIdInput(e.target.value.replace(/\D/g, ""))}
            placeholder="Certificate ID"
            inputMode="numeric"
            className="w-40 rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
          />
          <button
            type="button"
            onClick={() => loadCert(certIdInput)}
            disabled={!certIdInput}
            className="rounded-md border border-[#dfdcd3] px-3 py-2 text-sm hover:bg-stone-50 disabled:opacity-50"
          >
            Load
          </button>
        </div>
        {certErr && <div className="text-sm text-rose-700">{certErr}</div>}

        {cert && (
          <div className="rounded-lg border border-[#dfdcd3] bg-stone-50 p-4 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold">
                Certificate #{cert.cert_id} · {cert.outcome}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-white border border-[#dfdcd3]">
                {cert.domain} · window {windowRemaining(cert)}
              </span>
            </div>
            <div className="font-mono text-[#525b6c]">Replicator: {shortAddr(cert.replicator)}</div>
            <div className="font-mono text-[#525b6c] break-all">Report: {cert.report_uri}</div>
            {cert.disputed && <div className="font-semibold text-rose-700">Already marked disputed.</div>}
            {isReplicator && (
              <div className="font-semibold text-amber-700">You replicated this certificate and cannot challenge it.</div>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <IpfsUploadWidget
              label="Hash or pin evidence file"
              onResult={({ sha256Hex, uri }) => {
                setEvidenceHash(sha256Hex);
                if (uri) setEvidenceUri(uri);
              }}
            />
            <textarea
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              onBlur={hashNote}
              rows={3}
              placeholder="…or paste a written rebuttal to hash it"
              className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#525b6c]">
              Evidence SHA-256
              <input
                value={evidenceHash}
                onChange={(e) => setEvidenceHash(e.target.value.trim().replace(/^0x/i, "").toLowerCase())}
                placeholder="64 hex chars"
                className="mt-1 w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-xs font-mono"
              />
            </label>
            <label className="block text-xs font-medium text-[#525b6c]">
              Evidence URI (≤ 256 chars)
              <input
                value={evidenceUri}
                onChange={(e) => setEvidenceUri(e.target.value)}
                placeholder="ipfs://… or https://…"
                className="mt-1 w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-xs font-mono"
              />
            </label>
            {bond ? (
              <div
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 space-y-1"
                data-testid="challenge-bond"
              >
                <div>
                  Opening a challenge locks a <strong>{formatUSDC(bond.amount)} USDC</strong> bond. It is refunded if
                  the challenge is upheld and paid to the replicator if it is rejected.
                </div>
                {cannotAffordBond && (
                  <div className="font-medium">
                    Your balance is {formatUSDC(Number(balance))} USDC.{" "}
                    <Link href="/faucet" className="underline">
                      Get test USDC
                    </Link>{" "}
                    first.
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#525b6c]">No bond is required to open a challenge.</p>
            )}
            <button
              type="button"
              disabled={busy || !canOpen}
              onClick={() =>
                submit("Challenge", (signer) =>
                  getLabQuorumClient().buildOpenChallengeTx({
                    challenger: signer,
                    certId: cert!.cert_id,
                    evidenceHashHex: evidenceHash,
                    evidenceUri: evidenceUri.trim(),
                  })
                )
              }
              className="w-full rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {address ? (busy ? "Submitting…" : "Sign & Open Challenge") : "Connect Wallet"}
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Challenge Docket</h2>
          <div className="flex rounded-md border border-[#dfdcd3] bg-white p-0.5 text-xs">
            {STATUS_TABS.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setStatusTab(t.value)}
                className={`rounded px-3 py-1 ${statusTab === t.value ? "bg-[#1e40af] text-white" : "text-[#525b6c] hover:bg-stone-50"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-[#525b6c]">Loading challenges…</div>
        ) : challenges.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfdcd3] bg-white p-6 text-center text-sm text-[#525b6c]">
            No {statusTab ? statusTab.toLowerCase() : ""} challenges indexed yet.
          </div>
        ) : (
          challenges.map((c) => (
            <div key={c.challenge_id} className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  Challenge #{c.challenge_id} · Certificate #{c.cert_id}
                </span>
                <span className={`text-xs font-medium px-2 py-0.5 rounded border ${STATUS_STYLES[c.status]}`}>
                  {c.status}
                </span>
              </div>
              <div className="text-xs font-mono text-[#525b6c] space-y-1">
                <div>
                  Challenger: {shortAddr(c.challenger)} · opened {formatDate(c.opened_at)}
                </div>
                <div className="break-all">
                  Evidence:{" "}
                  <a
                    href={c.evidence_uri.replace(/^ipfs:\/\//, "https://ipfs.io/ipfs/")}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#1e40af] hover:underline"
                  >
                    {c.evidence_uri}
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all">SHA-256: {c.evidence_hash}</span>
                  <CopyButton value={c.evidence_hash} label="Copy" />
                </div>
                {c.status !== "Open" && c.resolver && (
                  <div>
                    Resolved by {shortAddr(c.resolver)} · {formatDate(c.resolved_at)}
                  </div>
                )}
                {!!c.bond_amount && (
                  <div>
                    Bond: {formatUSDC(c.bond_amount)} USDC
                    {c.bond_recipient
                      ? c.status === "Upheld"
                        ? ` · refunded to ${shortAddr(c.bond_recipient)}`
                        : ` · paid to replicator ${shortAddr(c.bond_recipient)}`
                      : " · locked until resolved"}
                  </div>
                )}
              </div>
              {c.status === "Open" && address && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      submit(`Uphold challenge #${c.challenge_id}`, (signer) =>
                        getLabQuorumClient().buildResolveChallengeTx({
                          resolver: signer,
                          challengeId: c.challenge_id,
                          upheld: true,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" /> Uphold (mark disputed)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      submit(`Reject challenge #${c.challenge_id}`, (signer) =>
                        getLabQuorumClient().buildResolveChallengeTx({
                          resolver: signer,
                          challengeId: c.challenge_id,
                          upheld: false,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#dfdcd3] px-3 py-1.5 text-xs font-medium hover:bg-stone-50 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                  <span className="self-center text-[11px] text-[#525b6c]">
                    Only the protocol admin or the domain steward can resolve.
                  </span>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export default function ChallengesPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#525b6c]">Loading…</div>}>
      <ChallengesBoard />
    </Suspense>
  );
}
