"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { sha256HexFromFile } from "@/lib/hash";
import { uploadFileToPinata } from "@/lib/ipfs";

export function IpfsUploadWidget({
  label = "Hash or Pin File to IPFS (Pinata)",
  onResult,
}: {
  label?: string;
  onResult: (res: { sha256Hex: string; uri?: string }) => void;
}) {
  const [jwt, setJwt] = useState(process.env.NEXT_PUBLIC_PINATA_JWT || "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErr(null);
    setStatus(null);
    try {
      if (jwt.trim()) {
        const uploaded = await uploadFileToPinata(file, jwt);
        onResult({ sha256Hex: uploaded.sha256Hex, uri: uploaded.uri });
        setStatus(`Pinned ${uploaded.uri}`);
      } else {
        const digest = await sha256HexFromFile(file);
        onResult({ sha256Hex: digest });
        setStatus(`Hashed locally (${digest.slice(0, 12)}…). Add Pinata JWT to also pin.`);
      }
    } catch (uploadErr) {
      setErr(uploadErr instanceof Error ? uploadErr.message : "Upload failed");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div className="rounded-lg border border-dashed border-[#dfdcd3] bg-[#f8f7f3] p-3 space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-[#14181f]">{label}</span>
        <label className="inline-flex items-center gap-1.5 rounded border border-[#dfdcd3] bg-white px-2.5 py-1 font-medium text-[#1e40af] hover:bg-stone-50 cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          <span>{busy ? "Processing..." : "Select File"}</span>
          <input type="file" onChange={onSelectFile} disabled={busy} className="hidden" />
        </label>
      </div>
      <input
        type="password"
        value={jwt}
        onChange={(e) => setJwt(e.target.value)}
        placeholder="Optional Pinata JWT (blank = local SHA-256 only)"
        className="w-full rounded border border-[#dfdcd3] bg-white px-2.5 py-1.5 text-xs font-mono"
      />
      {status && <div className="text-emerald-800 font-mono">{status}</div>}
      {err && <div className="text-rose-700">{err}</div>}
    </div>
  );
}
