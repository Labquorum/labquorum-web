"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Award, Coins, FlaskConical, Gavel, GraduationCap, PlusCircle, Scale, ShieldCheck, Wallet } from "lucide-react";
import { useWallet } from "./WalletContext";
import { shortAddr } from "@/lib/config";

export function Navbar() {
  const pathname = usePathname();
  const { address, connecting, connect, disconnect } = useWallet();

  const navItems = [
    { href: "/", label: "Bounties", icon: FlaskConical },
    { href: "/bounties/create", label: "Fund Bounty", icon: PlusCircle },
    { href: "/verify", label: "Verify Artifact", icon: ShieldCheck },
    { href: "/replicators", label: "Replicators", icon: GraduationCap },
    { href: "/reviewers", label: "Reviewers", icon: Scale },
    { href: "/challenges", label: "Challenges", icon: Gavel },
    { href: "/steward", label: "Stewards", icon: Award },
    { href: "/dashboard", label: "My Activity", icon: Activity },
    { href: "/faucet", label: "Testnet Setup", icon: Coins },
  ];

  return (
    <header className="border-b border-[#dfdcd3] bg-white/90 backdrop-blur sticky top-0 z-30">
      <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg tracking-tight text-[#14181f]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#1e40af] text-white text-sm font-mono">
              LQ
            </span>
            <span>LabQuorum</span>
            <span className="hidden sm:inline-block text-xs font-mono uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
              Testnet
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    active
                      ? "bg-[#1e40af] text-white"
                      : "text-[#525b6c] hover:text-[#14181f] hover:bg-stone-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {address ? (
            <button
              onClick={disconnect}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#dfdcd3] bg-stone-50 hover:bg-stone-100 text-sm font-mono text-[#14181f]"
              title="Click to disconnect wallet"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {shortAddr(address)}
            </button>
          ) : (
            <button
              onClick={connect}
              disabled={connecting}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md bg-[#14181f] hover:bg-stone-800 text-white text-sm font-medium disabled:opacity-50"
            >
              <Wallet className="h-4 w-4" />
              {connecting ? "Connecting..." : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
