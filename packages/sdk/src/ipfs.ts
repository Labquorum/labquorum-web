import { bytesToHex } from "./xdr.js";

export interface IpfsUploadResult {
  cid: string;
  uri: string;
  sha256Hex: string;
}

/**
 * Computes the local SHA-256 hex digest and uploads a Blob/File to IPFS via Pinata.
 */
export async function uploadFileToPinata(
  file: Blob,
  jwt: string,
  fileName?: string
): Promise<IpfsUploadResult> {
  const token = jwt.trim();
  if (!token) {
    throw new Error(
      "Pinata JWT is required to upload to IPFS (or enter an ipfs:// URI manually)."
    );
  }

  const buf = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest("SHA-256", buf);
  const sha256Hex = bytesToHex(new Uint8Array(digest));

  const body = new FormData();
  const resolvedName =
    fileName ?? ("name" in file && typeof (file as File).name === "string" ? (file as File).name : "artifact.bin");
  body.append("file", file, resolvedName);

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Pinata upload failed (${res.status}): ${errText || res.statusText}`
    );
  }

  const payload = (await res.json()) as { IpfsHash?: string };
  if (!payload.IpfsHash) {
    throw new Error("Pinata response omitted IpfsHash CID.");
  }

  return {
    cid: payload.IpfsHash,
    uri: `ipfs://${payload.IpfsHash}`,
    sha256Hex,
  };
}
