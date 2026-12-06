"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({
  value,
  label = "Copy",
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in non-secure contexts; ignore cleanly
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      title={`Copy ${value}`}
      className={`inline-flex items-center gap-1 rounded border border-[#dfdcd3] bg-white px-2 py-0.5 text-[11px] font-sans text-[#525b6c] hover:bg-stone-100 hover:text-[#14181f] ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-700" />
          <span className="text-emerald-700">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
