import { NextResponse } from "next/server";
import { getLabQuorumClient } from "@/lib/config";

export async function GET(
  _req: Request,
  context: { params: Promise<{ artifactHash: string }> }
) {
  const { artifactHash } = await context.params;
  const clean = artifactHash.trim().replace(/^0x/i, "").toLowerCase();

  let statusText = "Unverified";
  let bgColor = "#6b7280";

  if (/^[0-9a-f]{64}$/.test(clean)) {
    const client = getLabQuorumClient();
    let certs = await client.getCertificatesByArtifact(clean).catch(() => null);
    if (!certs && client.config.contracts.replicationRegistryId) {
      certs = await client.getCertificatesByArtifactFromRpc(clean).catch(() => []);
    }
    if (certs && certs.length > 0) {
      const latest = certs[0];
      const openChallengeId = latest.disputed
        ? null
        : await client.getOpenChallengeId(latest.cert_id).catch(() => null);
      if (latest.disputed) {
        statusText = "Disputed";
        bgColor = "#d97706";
      } else if (openChallengeId !== null) {
        statusText = `Under challenge (#${openChallengeId})`;
        bgColor = "#ca8a04";
      } else if (latest.outcome === "Reproduced") {
        statusText = `Reproduced (${latest.quorum_votes} votes)`;
        bgColor = "#059669";
      } else if (latest.outcome === "FailedToReproduce") {
        statusText = `FailedToReproduce (${latest.quorum_votes} votes)`;
        bgColor = "#dc2626";
      }
    }
  }

  const labelWidth = 84;
  const valueWidth = Math.max(96, statusText.length * 7 + 20);
  const totalWidth = labelWidth + valueWidth;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="LabQuorum: ${statusText}">
  <rect width="${labelWidth}" height="20" rx="3" fill="#14181f"/>
  <rect x="${labelWidth}" width="${valueWidth}" height="20" rx="3" fill="${bgColor}"/>
  <rect x="${labelWidth}" width="4" height="20" fill="${bgColor}"/>
  <g fill="#ffffff" text-anchor="middle" font-family="Verdana,Geneva,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="14">LabQuorum</text>
    <text x="${labelWidth + valueWidth / 2}" y="14">${statusText}</text>
  </g>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
