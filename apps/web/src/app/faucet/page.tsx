"use client";

import { useEffect, useState } from "react";
import { formatUSDC, parseUSDCToStroops, type DomainSteward, type Reviewer } from "@labquorum/sdk";
import { Award, Coins, Send, UserCheck } from "lucide-react";
import { APP_CONFIG, getLabQuorumClient, shortAddr } from "@/lib/config";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";

export default function TestnetSetupPage() {
  const { address, connect, signTx } = useWallet();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [stewards, setStewards] = useState<DomainSteward[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [airdropAddrs, setAirdropAddrs] = useState("");
  const [airdropUsdc, setAirdropUsdc] = useState("100");

  useEffect(() => {
    const client = getLabQuorumClient();
    client.listReviewers(undefined, true).then(setReviewers).catch(() => {});
    client.listDomainStewards().then(setStewards).catch(() => {});
  }, []);

  useEffect(() => {
    if (!address || !APP_CONFIG.contracts.testFaucetId) return;
    getLabQuorumClient()
      .getUsdcBalance(address)
      .then(setBalance)
      .catch(() => {});
  }, [address]);

  async function fundFriendbot() {
    if (!address) {
      await connect();
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`);
      if (!res.ok) throw new Error("Friendbot funding failed");
      setMsg("Funded account with 10,000 Testnet XLM.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Friendbot error");
    } finally {
      setBusy(false);
    }
  }

  async function dripUsdc() {
    if (!address) {
      await connect();
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const client = getLabQuorumClient();
      const tx = await client.buildFaucetDripTx(address);
      const signed = await signTx(tx.toXDR());
      await client.submitSignedXdr(signed);
      setMsg("Minted 100.00 Testnet USDC via LabQuorum faucet.");
      setBalance(await client.getUsdcBalance(address));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Faucet drip failed (24h cooldown or missing XLM)");
    } finally {
      setBusy(false);
    }
  }

  async function runBatchAirdrop() {
    if (!address) {
      await connect();
      return;
    }
    const recipients = airdropAddrs
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (recipients.length === 0 || recipients.length > 50) {
      setErr("Provide 1 to 50 Stellar recipient addresses for batch_mint.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const client = getLabQuorumClient();
      const tx = await client.buildBatchMintTx({
        admin: address,
        recipients,
        amountEachStroops: parseUSDCToStroops(airdropUsdc || "100"),
      });
      const signed = await signTx(tx.toXDR());
      await client.submitSignedXdr(signed);
      setMsg(`Batch minted ${airdropUsdc} USDC each to ${recipients.length} student wallet(s).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Batch airdrop failed (requires faucet admin signer)");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Coins className="h-6 w-6 text-[#1e40af]" /> Testnet Wallet &amp; Faucet Setup
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Fund XLM gas via Stellar Friendbot and mint 100 test USDC from the LabQuorum SEP-41 faucet contract.
        </p>
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#525b6c]">Connected Wallet</div>
            <div className="font-mono text-sm font-medium flex flex-wrap items-center gap-2">
              <span>{address ?? "Not connected"}</span>
              {address && <CopyButton value={address} label="Copy" />}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#525b6c]">Test USDC Balance</div>
            <div className="font-mono text-lg font-bold">
              {balance !== null ? `${formatUSDC(balance)} USDC` : "—"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            disabled={busy}
            onClick={fundFriendbot}
            className="rounded-md border border-[#dfdcd3] bg-stone-50 px-4 py-2 text-sm font-medium hover:bg-stone-100 disabled:opacity-50"
          >
            1. Fund Testnet XLM (Friendbot)
          </button>
          <button
            disabled={busy}
            onClick={dripUsdc}
            className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
          >
            2. Mint 100 Test USDC
          </button>
        </div>

        {msg && <div className="rounded-md bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">{msg}</div>}
        {err && <div className="rounded-md bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">{err}</div>}
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-[#1e40af]" /> Accredited Domain Reviewers ({reviewers.length})
        </h2>
        {reviewers.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No accredited reviewers indexed yet.</p>
        ) : (
          <div className="divide-y divide-[#dfdcd3]">
            {reviewers.map((r) => (
              <div key={r.address} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-mono inline-flex items-center gap-2">
                  <span>{shortAddr(r.address)}</span>
                  <CopyButton value={r.address} label="Copy" />
                </span>
                <span className="px-2 py-0.5 rounded bg-stone-100 font-mono">{r.domain}</span>
                <span className="text-[#525b6c]">
                  {r.quorum_agreements}/{r.verdicts_submitted} quorum agreements
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Award className="h-5 w-5 text-[#1e40af]" /> Institutional Domain Stewards ({stewards.length})
        </h2>
        {stewards.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No delegated domain stewards indexed yet.</p>
        ) : (
          <div className="divide-y divide-[#dfdcd3]">
            {stewards.map((s) => (
              <div key={s.domain} className="py-2.5 flex items-center justify-between text-xs">
                <span className="px-2 py-0.5 rounded bg-stone-100 font-mono font-semibold">{s.domain}</span>
                <span className="font-mono inline-flex items-center gap-2">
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
          <Send className="h-5 w-5 text-[#1e40af]" /> Coordinator Workshop Batch Airdrop
        </h2>
        <p className="text-xs text-[#525b6c]">
          Faucet admin tool invoking <code className="font-mono">TestFaucetToken.batch_mint</code> to
          fund up to 50 student or hackathon addresses in one Testnet transaction.
        </p>
        <textarea
          rows={3}
          value={airdropAddrs}
          onChange={(e) => setAirdropAddrs(e.target.value)}
          placeholder="Paste G... addresses separated by newlines or commas"
          className="w-full rounded-md border border-[#dfdcd3] px-3 py-2 text-xs font-mono"
        />
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="number"
            min="1"
            step="1"
            value={airdropUsdc}
            onChange={(e) => setAirdropUsdc(e.target.value)}
            className="w-28 rounded-md border border-[#dfdcd3] px-3 py-2 text-xs font-mono"
          />
          <span className="text-xs text-[#525b6c]">USDC per address</span>
          <button
            type="button"
            disabled={busy || !airdropAddrs.trim()}
            onClick={runBatchAirdrop}
            className="rounded-md bg-[#1e40af] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Execute batch_mint
          </button>
        </div>
      </div>
    </div>
  );
}
