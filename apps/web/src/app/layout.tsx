import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/components/WalletContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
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
            <div className="mx-auto max-w-6xl px-4 flex flex-wrap justify-between gap-2">
              <span>LabQuorum · Soroban Open-Science Replication Protocol</span>
              <span>Stellar Testnet · Apache-2.0 Open Source</span>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
