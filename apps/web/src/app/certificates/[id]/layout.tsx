import type { Metadata } from "next";
import { certificateDescription, loadCertificateSummary, OUTCOME_LABEL } from "@/lib/certificate-server";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const summary = await loadCertificateSummary(id);
  if (!summary) return { title: "Certificate not found · LabQuorum", robots: { index: false } };
  const { cert } = summary;
  const title = `Replication Certificate #${cert.cert_id}: ${OUTCOME_LABEL[cert.outcome] ?? cert.outcome} · LabQuorum`;
  const description = certificateDescription(summary);
  return {
    title,
    description,
    alternates: { canonical: `/certificates/${cert.cert_id}` },
    openGraph: { title, description, type: "article", url: `/certificates/${cert.cert_id}`, siteName: "LabQuorum" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function CertificateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
