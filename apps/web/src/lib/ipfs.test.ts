import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { uploadFileToPinata } from "./ipfs";

function makeTestFile(content = "hello labquorum", name = "artifact.txt"): File {
  return new File([content], name, { type: "text/plain" });
}

test("uploadFileToPinata rejects empty or whitespace-only JWT without calling fetch", async (t) => {
  let fetchCalled = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    throw new Error("fetch should not be called");
  }) as typeof fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  await assert.rejects(
    () => uploadFileToPinata(makeTestFile(), ""),
    /Pinata JWT is required to upload to IPFS/,
  );
  await assert.rejects(
    () => uploadFileToPinata(makeTestFile(), "   \t\n "),
    /Pinata JWT is required to upload to IPFS/,
  );
  assert.equal(fetchCalled, false);
});

test("uploadFileToPinata propagates non-OK Pinata response text and statusText fallback", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = (async () =>
    new Response("invalid jwt token", {
      status: 401,
      statusText: "Unauthorized",
    })) as typeof fetch;

  await assert.rejects(
    () => uploadFileToPinata(makeTestFile(), "bad-jwt"),
    /Pinata upload failed \(401\): invalid jwt token/,
  );

  globalThis.fetch = (async () =>
    ({
      ok: false,
      status: 502,
      statusText: "Bad Gateway",
      text: async () => {
        throw new Error("stream read failed");
      },
    }) as unknown as Response) as typeof fetch;

  await assert.rejects(
    () => uploadFileToPinata(makeTestFile(), "valid-jwt"),
    /Pinata upload failed \(502\): Bad Gateway/,
  );
});

test("uploadFileToPinata throws when Pinata response omits IpfsHash", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ PinSize: 15 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;

  await assert.rejects(
    () => uploadFileToPinata(makeTestFile(), "valid-jwt"),
    /Pinata response omitted IpfsHash CID/,
  );
});

test("uploadFileToPinata computes SHA-256, sends FormData with trimmed JWT, and formats ipfs:// URI", async (t) => {
  const payloadText = "reproducible-science-artifact-v1";
  const file = makeTestFile(payloadText, "bundle.tar.gz");
  const expectedSha256 = createHash("sha256").update(payloadText).digest("hex");
  const expectedCid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";

  let capturedUrl: string | URL | Request | undefined;
  let capturedInit: RequestInit | undefined;

  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = input;
    capturedInit = init;
    return new Response(JSON.stringify({ IpfsHash: expectedCid }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  const result = await uploadFileToPinata(file, "  secret-jwt-123  ");

  assert.equal(capturedUrl, "https://api.pinata.cloud/pinning/pinFileToIPFS");
  assert.equal(capturedInit?.method, "POST");
  assert.deepEqual(capturedInit?.headers, {
    Authorization: "Bearer secret-jwt-123",
  });
  assert.ok(capturedInit?.body instanceof FormData);
  const uploadedEntry = capturedInit.body.get("file");
  assert.ok(uploadedEntry instanceof File);
  assert.equal(uploadedEntry.name, "bundle.tar.gz");

  assert.deepEqual(result, {
    cid: expectedCid,
    uri: `ipfs://${expectedCid}`,
    sha256Hex: expectedSha256,
  });
});
