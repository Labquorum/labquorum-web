import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/components/WalletContext";
import { Navbar } from "@/components/Navbar";
import { APP_CONFIG } from "@/lib/config";

/** Absolute base for link previews: NEXT_PUBLIC_SITE_URL, else Vercel's production domain. */
function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(vercel ? `https://${vercel}` : "http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "LabQuorum — Open-Science & Curriculum Replication Protocol on Stellar",
  description:
    "Sponsor reproducible science and open STEM lab bounties settled in USDC via M-of-N academic reviewer quorums on Soroban.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <WalletProvider>
          <Navbar />
          <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8">
            {children}
          </main>
          <footer className="border-t border-[#dfdcd3] bg-white py-6 text-xs text-[#525b6c]">
            <div className="mx-auto max-w-6xl px-4 flex flex-wrap justify-between items-center gap-3">
              <span>LabQuorum · Soroban Open-Science Replication Protocol</span>
              <div className="flex flex-wrap items-center gap-4 font-mono">
                <a
                  href={`${APP_CONFIG.indexerUrl.replace(/\/+$/, "")}/api/v1/certificates/feed.xml`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1e40af] hover:underline"
                >
                  Atom Feed
                </a>
                <a
                  href={`${APP_CONFIG.indexerUrl.replace(/\/+$/, "")}/openapi.yaml`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1e40af] hover:underline"
                >
                  OpenAPI 3.1
                </a>
                <a
                  href={`${APP_CONFIG.indexerUrl.replace(/\/+$/, "")}/docs`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#1e40af] hover:underline"
                >
                  API Docs
                </a>
                <span>Stellar Testnet · Apache-2.0</span>
              </div>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
