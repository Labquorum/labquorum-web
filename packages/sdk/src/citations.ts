import type { BountyMetadata, Certificate } from "./types.js";

function csvCell(value: string | number | boolean): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function sanitizeBibtex(value: string): string {
  return value.replace(/[{}]/g, "");
}

/**
 * Formats verification certificates as RFC-4180 CSV for laboratory audit logs.
 */
export function formatCertificatesCsv(certs: Certificate[]): string {
  const header = [
    "cert_id",
    "bounty_id",
    "domain",
    "outcome",
    "quorum_votes",
    "replicator",
    "artifact_hash",
    "report_hash",
    "report_uri",
    "target_uri",
    "issued_at",
    "disputed",
  ].join(",");

  const rows = certs.map((c) =>
    [
      csvCell(c.cert_id),
      csvCell(c.bounty_id),
      csvCell(c.domain),
      csvCell(c.outcome),
      csvCell(c.quorum_votes),
      csvCell(c.replicator),
      csvCell(c.artifact_hash),
      csvCell(c.report_hash),
      csvCell(c.report_uri),
      csvCell(c.target_uri),
      csvCell(c.issued_at),
      csvCell(c.disputed),
    ].join(",")
  );

  return [header, ...rows].join("\n") + "\n";
}

/**
 * Formats verification certificates as BibTeX @misc entries for academic citations.
 */
export function formatCertificatesBibtex(
  certs: Certificate[],
  metadata?: BountyMetadata
): string {
  return (
    certs
      .map((c) => {
        const issuedDate = c.issued_at > 0 ? new Date(c.issued_at * 1000) : new Date();
        const year = issuedDate.getUTCFullYear();
        const fields = [
          `  title = {LabQuorum Replication Certificate #${c.cert_id} (${sanitizeBibtex(c.domain)}: ${sanitizeBibtex(c.outcome)})}`,
          `  author = {${sanitizeBibtex(c.replicator)}}`,
          `  year = {${year}}`,
          `  howpublished = {\\url{${sanitizeBibtex(c.report_uri || c.target_uri)}}}`,
          `  note = {Artifact SHA-256: ${c.artifact_hash}; Report SHA-256: ${c.report_hash}; Quorum Votes: ${c.quorum_votes}; Bounty #${c.bounty_id}}`,
        ];
        if (metadata?.doi) {
          fields.push(`  doi = {${sanitizeBibtex(metadata.doi)}}`);
        }
        return `@misc{labquorum_cert_${c.cert_id},\n${fields.join(",\n")}\n}`;
      })
      .join("\n\n") + (certs.length > 0 ? "\n" : "")
  );
}
