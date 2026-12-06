"use client";

import { useCallback, useEffect, useState } from "react";
import type { DomainSteward, Reviewer } from "@labquorum/sdk";
import { Award, ShieldPlus, Users } from "lucide-react";
import { APP_CONFIG, DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";
import { sha256HexFromText } from "@/lib/hash";
import { useWallet } from "@/components/WalletContext";
import { CopyButton } from "@/components/CopyButton";

export default function StewardPage() {
  const { address, connect, signTx } = useWallet();
  const [stewards, setStewards] = useState<DomainSteward[]>([]);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [revAddr, setRevAddr] = useState("");
  const [revDomain, setRevDomain] = useState("CS_SYS");
  const [affiliationText, setAffiliationText] = useState("MIT CSAIL Distributed Systems Lab");

  const [stewardDomain, setStewardDomain] = useState("CS_SYS");
  const [stewardAddr, setStewardAddr] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    const client = getLabQuorumClient();
    try {
      const [sList, rList] = await Promise.all([
        client.listDomainStewards(),
        client.listReviewers(undefined, false),
      ]);
      setStewards(sList);
      setReviewers(rList);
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
              <div key={r.address} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono flex items-center gap-2">
                  <span>{shortAddr(r.address)}</span>
                  <CopyButton value={r.address} label="Copy" />
                </span>
                <div className="flex items-center gap-2">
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
                    disabled={busy}
                    onClick={() =>
                      submitContractTx(r.active ? "Suspend reviewer" : "Activate reviewer", (signer) =>
                        getLabQuorumClient().buildSetReviewerStatusTx({
                          admin: signer,
                          reviewer: r.address,
                          active: !r.active,
                        })
                      )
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
    </div>
  );
}
