"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  formatCertificatesBibtex,
  formatUSDC,
  type Certificate,
  type CertificateChallenge,
} from "@labquorum/sdk";
import { BadgeCheck, Download, Gavel, ShieldAlert, ShieldCheck } from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";
import { downloadTextFile } from "@/lib/download";
import { certificateStanding, type CertificateStanding } from "@/lib/certificate";
import { CopyButton } from "@/components/CopyButton";
import { ActivityFeed } from "@/components/ActivityFeed";

const OUTCOME_LABEL: Record<string, string> = {
  Reproduced: "Reproduced",
  FailedToReproduce: "Failed to reproduce",
  Inconclusive: "Inconclusive",
};

function fmtDate(unix: number) {
  return unix ? new Date(unix * 1000).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—";
}

async function loadCertificate(id: number): Promise<{ cert: Certificate | null; challenges: CertificateChallenge[] }> {
  const client = getLabQuorumClient();
  // Indexer first; the replication registry over RPC keeps the page working without one.
  const cert = await client.getCertificate(id).catch(() => client.getCertificateFromRpc(id).catch(() => null));
  if (!cert) return { cert: null, challenges: [] };
  const challenges = await client
    .listChallenges({ certId: id })
    .catch(() => client.getCertChallengesFromRpc(id).catch(() => [] as CertificateChallenge[]));
  return { cert, challenges };
}

function StandingBanner({ standing }: { standing: CertificateStanding }) {
  const styles = {
    disputed: "border-rose-300 bg-rose-50 text-rose-900",
    challenged: "border-amber-300 bg-amber-50 text-amber-900",
    "open-window": "border-sky-200 bg-sky-50 text-sky-900",
    final: "border-emerald-300 bg-emerald-50 text-emerald-900",
  }[standing.kind];
  const Icon = standing.kind === "disputed" || standing.kind === "challenged" ? ShieldAlert : ShieldCheck;
  const text =
    standing.kind === "disputed"
      ? "Disputed: a challenge against this certificate was upheld. Do not rely on it."
      : standing.kind === "challenged"
        ? `Under challenge #${standing.challengeId}: evidence is awaiting resolution by the domain steward.`
        : standing.kind === "open-window"
          ? `Uncontested so far. Anyone can still challenge it for ${standing.daysLeft} more day${standing.daysLeft === 1 ? "" : "s"}.`
          : "Final: the challenge window closed without a successful challenge.";
  return (
    <div data-testid="certificate-standing" className={`flex items-start gap-2 rounded-xl border p-4 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-[#525b6c]">{label}</dt>
      <dd className="min-w-0 text-sm font-mono break-all">{children}</dd>
    </div>
  );
}

function UriValue({ uri }: { uri: string }) {
  if (!uri) return <>—</>;
  const href = uri.startsWith("ipfs://") ? `https://ipfs.io/ipfs/${uri.slice(7)}` : /^https?:\/\//.test(uri) ? uri : null;
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#1e40af] hover:underline">
      {uri}
    </a>
  ) : (
    <>{uri}</>
  );
}

export default function CertificatePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const valid = Number.isInteger(id) && id > 0;
  const [cert, setCert] = useState<Certificate | null>(null);
  const [challenges, setChallenges] = useState<CertificateChallenge[]>([]);
  const [loading, setLoading] = useState(valid);

  useEffect(() => {
    if (!valid) return;
    let active = true;
    setLoading(true);
    loadCertificate(id)
      .then((r) => {
        if (!active) return;
        setCert(r.cert);
        setChallenges(r.challenges);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, valid]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const pageUrl = `${origin}/certificates/${id}`;

  if (!valid || (!loading && !cert)) {
    return (
      <div className="max-w-3xl mx-auto space-y-3">
        <h1 className="text-2xl font-bold">Certificate not found</h1>
        <p className="text-sm text-[#525b6c]">
          No replication certificate #{params.id} exists on this network.{" "}
          <Link href="/verify" className="text-[#1e40af] hover:underline">
            Look an artifact up by its hash instead.
          </Link>
        </p>
      </div>
    );
  }
  if (loading || !cert) return <div className="max-w-3xl mx-auto text-sm text-[#525b6c]">Loading certificate…</div>;

  const standing = certificateStanding(cert, challenges);
  const bibtex = formatCertificatesBibtex([cert]);
  const badgeMarkdown = `[![LabQuorum Status](${origin}/api/badge/${cert.artifact_hash})](${pageUrl})`;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <Link href="/verify" className="text-xs text-[#1e40af] hover:underline">
          ← Verify an artifact
        </Link>
        <h1 className="text-2xl font-bold flex flex-wrap items-center gap-2">
          <BadgeCheck className="h-6 w-6 text-[#1e40af]" /> Replication Certificate #{cert.cert_id}
          <span className="text-sm font-medium px-2 py-0.5 rounded border border-[#dfdcd3] bg-white">
            {OUTCOME_LABEL[cert.outcome] ?? cert.outcome}
          </span>
        </h1>
        <p className="text-sm text-[#525b6c]">
          Issued {fmtDate(cert.issued_at)} in <span className="font-mono">{cert.domain}</span> after {cert.quorum_votes}{" "}
          concurring reviewer verdict{cert.quorum_votes === 1 ? "" : "s"}.
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={pageUrl} label="Copy Certificate Link" />
          <CopyButton value={bibtex} label="Copy BibTeX" />
          <button
            onClick={() => downloadTextFile(`labquorum-cert-${cert.cert_id}.bib`, "application/x-bibtex", bibtex)}
            className="inline-flex items-center gap-1 rounded-md border border-[#dfdcd3] bg-white px-2.5 py-1 text-xs hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Download .bib
          </button>
        </div>
      </div>

      <StandingBanner standing={standing} />

      <dl className="rounded-xl border border-[#dfdcd3] bg-white p-5 space-y-3">
        <Field label="Artifact SHA-256">
          <Link href={`/verify?hash=${cert.artifact_hash}`} className="text-[#1e40af] hover:underline">
            {cert.artifact_hash}
          </Link>
        </Field>
        <Field label="Artifact">
          <UriValue uri={cert.target_uri} />
        </Field>
        <Field label="Replication report">
          <UriValue uri={cert.report_uri} />
        </Field>
        <Field label="Report SHA-256">{cert.report_hash}</Field>
        <Field label="Replicator">
          <Link href={`/replicators/${cert.replicator}`} className="text-[#1e40af] hover:underline">
            {cert.replicator}
          </Link>
        </Field>
        <Field label="Bounty">
          <Link href={`/bounties/${cert.bounty_id}`} className="text-[#1e40af] hover:underline">
            #{cert.bounty_id}
          </Link>
        </Field>
      </dl>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold flex items-center gap-2">
            <Gavel className="h-4 w-4" /> Challenges ({challenges.length})
          </h2>
          <Link href={`/challenges?cert=${cert.cert_id}`} className="text-xs text-[#1e40af] hover:underline">
            {standing.kind === "open-window" ? "Challenge this certificate" : "Open the challenge docket"}
          </Link>
        </div>
        {challenges.length === 0 ? (
          <p className="text-sm text-[#525b6c]">No one has challenged this certificate.</p>
        ) : (
          <ul className="space-y-2">
            {challenges.map((c) => (
              <li key={c.challenge_id} className="rounded-lg border border-[#dfdcd3] bg-white p-4 text-sm space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    Challenge #{c.challenge_id} · {c.status}
                  </span>
                  <span className="text-xs text-[#525b6c]">
                    opened {fmtDate(c.opened_at)}
                    {c.resolved_at ? ` · resolved ${fmtDate(c.resolved_at)}` : ""}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#525b6c]">
                  by {shortAddr(c.challenger)} · evidence <UriValue uri={c.evidence_uri} />
                  {c.bond_amount ? ` · bond ${formatUSDC(c.bond_amount)} USDC` : ""}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Embed a status badge</h2>
        <p className="text-sm text-[#525b6c]">
          Paste into a README or paper repository. The badge updates if the certificate is challenged.
        </p>
        <div className="flex items-start gap-2">
          <code className="flex-1 rounded-md bg-stone-100 p-3 text-xs break-all">{badgeMarkdown}</code>
          <CopyButton value={badgeMarkdown} label="Copy Markdown" />
        </div>
      </section>

      <ActivityFeed query={{ certId: cert.cert_id }} title="Certificate history" />
    </div>
  );
}
