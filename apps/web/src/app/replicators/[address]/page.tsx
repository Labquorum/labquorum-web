"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { formatCertificatesBibtex, formatUSDC, type ReplicatorProfile } from "@labquorum/sdk";
import { Download, ExternalLink, Gavel, GraduationCap } from "lucide-react";
import { explorerContractUrl, getLabQuorumClient, shortAddr } from "@/lib/config";
import { downloadTextFile } from "@/lib/download";
import { CopyButton } from "@/components/CopyButton";
import { ActivityFeed } from "@/components/ActivityFeed";

function fmtDate(unix: number) {
  return unix ? new Date(unix * 1000).toLocaleDateString() : "—";
}

export default function ReplicatorPortfolioPage() {
  const params = useParams<{ address: string }>();
  const address = decodeURIComponent(params.address);
  const [profile, setProfile] = useState<ReplicatorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    getLabQuorumClient()
      .getReplicatorProfile(address)
      .then(setProfile)
      .catch((e) => setError(e instanceof Error && e.message.includes("404") ? "No certificates indexed for this address yet." : "Portfolio unavailable"))
      .finally(() => setLoading(false));
  }, [address]);

  const certs = profile?.certificates ?? [];
  const stats = profile
    ? [
        { label: "Certificates", value: String(profile.certificates_total) },
        { label: "Reproduced", value: String(profile.reproduced) },
        { label: "Failed to reproduce", value: String(profile.failed_to_reproduce) },
        { label: "Disputed", value: String(profile.disputed) },
        { label: "USDC earned", value: formatUSDC(profile.total_earned) },
      ]
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <Link href="/replicators" className="text-xs text-[#1e40af] hover:underline">
          ← All replicators
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GraduationCap className="h-6 w-6 text-[#1e40af]" /> Replication Portfolio
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm font-mono text-[#525b6c]">
          <span className="break-all">{address}</span>
          <CopyButton value={address} label="Copy Address" />
          <CopyButton
            value={typeof window !== "undefined" ? window.location.href : address}
            label="Copy Portfolio Link"
          />
        </div>
      </div>

      {loading && <div className="text-sm text-[#525b6c]">Loading portfolio…</div>}
      {error && <div className="rounded-md border border-[#dfdcd3] bg-white p-4 text-sm text-[#525b6c]">{error}</div>}

      {profile && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-[#dfdcd3] bg-white p-4">
                <div className="text-xs text-[#525b6c]">{s.label}</div>
                <div className="text-xl font-semibold">{s.value}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525b6c]">
            <span>
              Active {fmtDate(profile.first_certified_at)} – {fmtDate(profile.last_certified_at)} · Domains:{" "}
              <span className="font-mono">{profile.domains.join(", ")}</span>
            </span>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `labquorum-${address.slice(0, 8)}.bib`,
                  "application/x-bibtex;charset=utf-8",
                  formatCertificatesBibtex(certs)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 font-medium text-[#14181f] hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" /> Export BibTeX
            </button>
          </div>

          <div className="space-y-3">
            {certs.map((c) => (
              <div key={c.cert_id} className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold flex items-center gap-2">
                    <Link href={`/certificates/${c.cert_id}`} className="hover:underline">
                      Certificate #{c.cert_id}
                    </Link>{" "}
                    · {c.outcome}
                    {c.disputed && (
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800">
                        Disputed
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100">
                    {c.domain} · {c.quorum_votes} votes · {fmtDate(c.issued_at)}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#525b6c] break-all">Artifact: {c.artifact_hash}</div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <Link href={`/bounties/${c.bounty_id}`} className="text-[#1e40af] hover:underline">
                    Bounty #{c.bounty_id}
                  </Link>
                  <a href={c.report_uri.replace(/^ipfs:\/\//, "https://ipfs.io/ipfs/")} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1e40af] hover:underline">
                    Report <ExternalLink className="h-3 w-3" />
                  </a>
                  <Link href={`/challenges?cert=${c.cert_id}`} className="inline-flex items-center gap-1 text-[#1e40af] hover:underline">
                    <Gavel className="h-3 w-3" /> Challenges
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#525b6c]">
            Certificates are minted by the{" "}
            <a href={explorerContractUrl(getLabQuorumClient().config.contracts.replicationRegistryId)} target="_blank" rel="noreferrer" className="text-[#1e40af] hover:underline">
              replication_registry contract
            </a>{" "}
            and can be independently verified on Stellar. Holder: {shortAddr(address)}.
          </p>
        </>
      )}

      <ActivityFeed query={{ actor: address }} limit={15} title="Activity by this address" />
    </div>
  );
}
