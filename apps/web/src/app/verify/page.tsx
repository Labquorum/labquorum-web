"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  formatCertificatesBibtex,
  formatCertificatesCsv,
  type Certificate,
} from "@labquorum/sdk";
import Link from "next/link";
import { Download, ExternalLink, Gavel, ShieldCheck } from "lucide-react";
import { APP_CONFIG, DOMAINS, getLabQuorumClient, shortAddr } from "@/lib/config";
import { downloadTextFile } from "@/lib/download";
import { sha256HexFromFile, sha256HexFromText } from "@/lib/hash";
import { CopyButton } from "@/components/CopyButton";

export default function VerifyArtifactPage() {
  return (
    <Suspense fallback={null}>
      <VerifyArtifact />
    </Suspense>
  );
}

function VerifyArtifact() {
  const searchParams = useSearchParams();
  const autoLookedUp = useRef(false);
  const [hashInput, setHashInput] = useState("");
  const [domainFilter, setDomainFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [disputedFilter, setDisputedFilter] = useState("");
  const [openChallenges, setOpenChallenges] = useState<Record<number, number>>({});
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Look up open challenges for the undisputed certificates on screen.
  useEffect(() => {
    if (!certs || certs.length === 0) {
      setOpenChallenges({});
      return;
    }
    let active = true;
    const client = getLabQuorumClient();
    const candidates = certs.filter((c) => !c.disputed).slice(0, 25);
    Promise.all(
      candidates.map(async (c) => {
        const id = await client.getOpenChallengeId(c.cert_id).catch(() => null);
        return [c.cert_id, id] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      const next: Record<number, number> = {};
      for (const [certId, id] of pairs) if (id !== null) next[certId] = id;
      setOpenChallenges(next);
    });
    return () => {
      active = false;
    };
  }, [certs]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const badgeMarkdown =
    hashInput.length === 64
      ? `[![LabQuorum Status](${origin}/api/badge/${hashInput})](${origin}/verify?hash=${hashInput})`
      : "";

  // Deep link: /verify?hash=<sha256> looks the artifact up on load (used by badges and feeds).
  useEffect(() => {
    const hash = searchParams.get("hash")?.trim().replace(/^0x/i, "").toLowerCase();
    if (autoLookedUp.current || !hash || !/^[0-9a-f]{64}$/.test(hash)) return;
    autoLookedUp.current = true;
    void lookupHash(hash);
  }, [searchParams]);

  async function browseCertificates(
    domain = domainFilter,
    outcome = outcomeFilter,
    disputedRaw = disputedFilter
  ) {
    setError(null);
    setDomainFilter(domain);
    setOutcomeFilter(outcome);
    setDisputedFilter(disputedRaw);
    setSearching(true);
    const client = getLabQuorumClient();
    try {
      const disputed =
        disputedRaw === "true" ? true : disputedRaw === "false" ? false : undefined;
      const list = await client.listCertificates({
        domain: domain || undefined,
        outcome: outcome || undefined,
        disputed,
      });
      setCerts(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Certificate filter lookup failed");
    } finally {
      setSearching(false);
    }
  }

  async function lookupHash(hex: string) {
    setError(null);
    setSearching(true);
    const client = getLabQuorumClient();
    try {
      const clean = hex.trim().replace(/^0x/i, "").toLowerCase();
      setHashInput(clean);
      try {
        const list = await client.getCertificatesByArtifact(clean);
        setCerts(list);
      } catch {
        const list = await client.getCertificatesByArtifactFromRpc(clean);
        setCerts(list);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lookup failed");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#1e40af]" /> Verify Artifact Reproducibility
        </h1>
        <p className="text-sm text-[#525b6c] mt-1">
          Check if any accredited reviewer quorum on Stellar has certified a dataset, lab tarball, or commit hash.
        </p>
      </div>

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={hashInput}
            onChange={(e) => setHashInput(e.target.value)}
            placeholder="Paste 64-char SHA-256 digest..."
            className="flex-1 rounded-md border border-[#dfdcd3] px-3 py-2 text-sm font-mono"
          />
          <button
            disabled={searching || !hashInput.trim()}
            onClick={() => lookupHash(hashInput)}
            className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {searching ? "Checking..." : "Verify Hash"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#525b6c]">
          <label className="cursor-pointer text-[#1e40af] hover:underline">
            Compute SHA-256 from local file
            <input
              type="file"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await lookupHash(await sha256HexFromFile(f));
              }}
            />
          </label>
          <button
            type="button"
            onClick={async () => {
              const txt = window.prompt("Paste text/manifest to hash and verify:");
              if (txt) await lookupHash(await sha256HexFromText(txt));
            }}
            className="text-[#1e40af] hover:underline"
          >
            Hash pasted text
          </button>
          <button
            type="button"
            onClick={() => lookupHash("a".repeat(64))}
            className="text-[#1e40af] hover:underline"
          >
            Try seeded Testnet Certificate #1
          </button>
          <select
            value={domainFilter}
            onChange={(e) => browseCertificates(e.target.value, outcomeFilter, disputedFilter)}
            className="rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1 text-xs text-[#14181f]"
          >
            <option value="">Browse All Domains...</option>
            {DOMAINS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.code} — {d.label}
              </option>
            ))}
          </select>
          <select
            value={outcomeFilter}
            onChange={(e) => browseCertificates(domainFilter, e.target.value, disputedFilter)}
            className="rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1 text-xs text-[#14181f]"
          >
            <option value="">All Outcomes</option>
            <option value="Reproduced">Reproduced</option>
            <option value="FailedToReproduce">FailedToReproduce</option>
          </select>
          <select
            value={disputedFilter}
            onChange={(e) => browseCertificates(domainFilter, outcomeFilter, e.target.value)}
            className="rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1 text-xs text-[#14181f]"
          >
            <option value="">All Statuses</option>
            <option value="false">Undisputed Only</option>
            <option value="true">Disputed Only</option>
          </select>
          <a
            href={getLabQuorumClient().getCertificatesExportCsvUrl({
              domain: domainFilter || undefined,
              outcome: outcomeFilter || undefined,
              disputed:
                disputedFilter === "true"
                  ? true
                  : disputedFilter === "false"
                    ? false
                    : undefined,
            })}
            className="inline-flex items-center gap-1 text-[#1e40af] hover:underline"
          >
            <Download className="h-3 w-3" /> Export Indexer CSV
          </a>
        </div>

        {error && <div className="text-sm text-rose-700">{error}</div>}
      </div>

      {certs !== null && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#525b6c] flex flex-wrap items-center gap-2">
              <span>{certs.length} certificate(s) found for</span>
              <code className="font-mono break-all">{hashInput}</code>
              {hashInput && <CopyButton value={hashInput} label="Copy Hash" />}
            </h2>
            {certs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `labquorum-${hashInput.slice(0, 12)}.bib`,
                      "application/x-bibtex;charset=utf-8",
                      formatCertificatesBibtex(certs)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-xs font-medium text-[#14181f] hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export BibTeX
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `labquorum-${hashInput.slice(0, 12)}.csv`,
                      "text/csv;charset=utf-8",
                      formatCertificatesCsv(certs)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#dfdcd3] bg-white px-3 py-1.5 text-xs font-medium text-[#14181f] hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
            )}
          </div>
          {certs.map((c) => (
            <div key={c.cert_id} className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between">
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
                  {!c.disputed && openChallenges[c.cert_id] !== undefined && (
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-800">
                      Under challenge #{openChallenges[c.cert_id]}
                    </span>
                  )}
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100">
                  {c.domain} · {c.quorum_votes} votes
                </span>
              </div>
              <div className="text-xs font-mono text-[#525b6c] space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Replicator:{" "}
                    <Link href={`/replicators/${c.replicator}`} className="text-[#1e40af] hover:underline">
                      {shortAddr(c.replicator)}
                    </Link>
                  </span>
                  <CopyButton value={c.replicator} label="Copy Address" />
                </div>
                <div>Report URI: {c.report_uri}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all">Report Hash: {c.report_hash}</span>
                  <CopyButton value={c.report_hash} label="Copy SHA-256" />
                </div>
              </div>
              <Link
                href={`/challenges?cert=${c.cert_id}`}
                className="inline-flex items-center gap-1 text-xs text-[#1e40af] hover:underline"
              >
                <Gavel className="h-3 w-3" />{" "}
                {c.disputed || openChallenges[c.cert_id] !== undefined ? "View challenges" : "Challenge this certificate"}
              </Link>
            </div>
          ))}

          {badgeMarkdown && (
            <div className="rounded-xl border border-[#dfdcd3] bg-stone-50 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#14181f]">
                  Embed Verification Badge in Academic README
                </span>
                <CopyButton
                  value={badgeMarkdown}
                  label="Copy Markdown"
                />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/badge/${hashInput}`} alt="LabQuorum verification badge" className="h-5" />
              <code className="block rounded bg-white border border-[#dfdcd3] p-2 font-mono overflow-x-auto">
                {badgeMarkdown}
              </code>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-2 text-xs">
        <div className="font-semibold text-[#14181f]">
          Syndication Feeds &amp; OpenAPI 3.1 Specification
        </div>
        <p className="text-[#525b6c]">
          Subscribe automated institutional audit dashboards to newly minted replication certificates or
          integrate via OpenAPI 3.1.
        </p>
        <div className="flex flex-wrap gap-4 pt-1 font-mono">
          {[
            { label: "Atom XML Feed", path: "/api/v1/certificates/feed.xml" },
            { label: "JSON Feed 1.1", path: "/api/v1/certificates/feed.json" },
            { label: "OpenAPI 3.1 YAML", path: "/openapi.yaml" },
            { label: "Interactive API Docs", path: "/docs" },
          ].map((item) => (
            <a
              key={item.path}
              href={`${APP_CONFIG.indexerUrl.replace(/\/+$/, "")}${item.path}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#1e40af] hover:underline"
            >
              {item.label} <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
