import { sha256HexFromFile } from "./hash";

export interface IpfsUploadResult {
  cid: string;
  uri: string;
  sha256Hex: string;
}

/**
 * Computes local SHA-256 digest and uploads the file to IPFS via Pinata's pinning API.
 */
export async function uploadFileToPinata(file: File, jwt: string): Promise<IpfsUploadResult> {
  const token = jwt.trim();
  if (!token) {
    throw new Error("Pinata JWT is required to upload to IPFS (or enter an ipfs:// URI manually).");
  }

  const sha256Hex = await sha256HexFromFile(file);
  const body = new FormData();
  body.append("file", file, file.name);

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pinata upload failed (${res.status}): ${errText || res.statusText}`);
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
