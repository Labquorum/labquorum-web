import { LabQuorumClient } from "@labquorum/sdk";

export const APP_CONFIG = {
  rpcUrl:
    process.env.NEXT_PUBLIC_STELLAR_RPC_URL ||
    "https://soroban-testnet.stellar.org",
  networkPassphrase:
    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ||
    "Test SDF Network ; September 2015",
  indexerUrl:
    process.env.NEXT_PUBLIC_INDEXER_URL || "http://localhost:8080",
  contracts: {
    reviewerRegistryId:
      process.env.NEXT_PUBLIC_REVIEWER_REGISTRY_ID ||
      "CC4DB2LV2Q3NDIGS5H2TELJUCEJX7BFU6R7YHTLUXWTGEBIZEKKOP5U3",
    replicationRegistryId:
      process.env.NEXT_PUBLIC_REPLICATION_REGISTRY_ID ||
      "CC65YGOBLMTOFTGAHXGYYCQ2JHA2QOFNAD6SELHPTBYHVXRLYPVHNYT2",
    bountyEscrowId:
      process.env.NEXT_PUBLIC_BOUNTY_ESCROW_ID ||
      "CDDPEMFUP3QHVC4BIDU4MUOYDBNVWFWB3WXXKZVL4TCW7DILOIE46M5F",
    testFaucetId:
      process.env.NEXT_PUBLIC_TEST_FAUCET_ID ||
      "CBTREP3ED7UVH2FT74QFOYC6I6LRZGECCTJFX3XRJZGUIVTPAGOPDAZR",
  },
};

export const DOMAINS = [
  { code: "CS_SYS", label: "Computer Science & Systems" },
  { code: "STEM", label: "Math, Physics & Engineering" },
  { code: "BIOMED", label: "Biology & Computational Medicine" },
  { code: "ECON", label: "Economics & Social Science" },
  { code: "OER", label: "Open Curriculum & Labs" },
] as const;

export function getLabQuorumClient(): LabQuorumClient {
  return new LabQuorumClient({
    rpcUrl: APP_CONFIG.rpcUrl,
    networkPassphrase: APP_CONFIG.networkPassphrase,
    indexerUrl: APP_CONFIG.indexerUrl,
    contracts: APP_CONFIG.contracts,
  });
}

export function shortAddr(addr?: string | null): string {
  if (!addr) return "—";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function explorerContractUrl(contractId: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}

export function explorerTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
