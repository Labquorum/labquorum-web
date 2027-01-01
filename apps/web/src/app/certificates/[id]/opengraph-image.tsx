import { ImageResponse } from "next/og";
import { loadCertificateSummary, OUTCOME_LABEL, standingLabel } from "@/lib/certificate-server";

export const alt = "LabQuorum replication certificate";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STANDING_COLORS = {
  disputed: { bg: "#ffe4e6", fg: "#9f1239" },
  challenged: { bg: "#fef3c7", fg: "#92400e" },
  "open-window": { bg: "#e0f2fe", fg: "#075985" },
  final: { bg: "#d1fae5", fg: "#065f46" },
} as const;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const summary = await loadCertificateSummary(id);

  const frame = (children: React.ReactNode) =>
    new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#f8f7f3",
            padding: 64,
            fontFamily: "sans-serif",
            color: "#14181f",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700 }}>
            <div style={{ width: 20, height: 20, borderRadius: 10, background: "#1e40af" }} />
            LabQuorum
            <span style={{ fontSize: 24, fontWeight: 400, color: "#525b6c" }}>Open-science replication on Stellar</span>
          </div>
          {children}
        </div>
      ),
      size
    );

  if (!summary) {
    return frame(<div style={{ display: "flex", fontSize: 64, fontWeight: 700 }}>Certificate not found</div>);
  }

  const { cert, standing } = summary;
  const colors = STANDING_COLORS[standing.kind];
  return frame(
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 700 }}>Certificate #{cert.cert_id}</div>
        <div style={{ display: "flex", gap: 16, fontSize: 36 }}>
          <span style={{ fontWeight: 700 }}>{OUTCOME_LABEL[cert.outcome] ?? cert.outcome}</span>
          <span style={{ color: "#525b6c" }}>
            · {cert.domain} · {cert.quorum_votes} reviewer verdict{cert.quorum_votes === 1 ? "" : "s"}
          </span>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#525b6c", fontFamily: "monospace" }}>
          artifact sha256 {cert.artifact_hash.slice(0, 32)}…
        </div>
      </div>
      <div style={{ display: "flex" }}>
        <div
          style={{
            display: "flex",
            fontSize: 30,
            fontWeight: 700,
            padding: "12px 24px",
            borderRadius: 12,
            background: colors.bg,
            color: colors.fg,
          }}
        >
          {standingLabel(standing)}
        </div>
      </div>
    </div>
  );
}
