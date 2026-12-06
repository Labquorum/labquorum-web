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
      "CB5K73PKOA7ODCNP53PS64ME5R4VFKILT577IKTNNKSQRP344AFHWOCF",
    replicationRegistryId:
      process.env.NEXT_PUBLIC_REPLICATION_REGISTRY_ID ||
      "CDAP3W3VQTTBBPE5VIS3POKPBPHALF26KYJUPCCBPRNXBLQHT5GHHFDV",
    bountyEscrowId:
      process.env.NEXT_PUBLIC_BOUNTY_ESCROW_ID ||
      "CDOM3BBCQ3PAODJLF77S4D2VUCYPWKS5LJ47ERNH7CB65KX7RHZZNNLT",
    testFaucetId:
      process.env.NEXT_PUBLIC_TEST_FAUCET_ID ||
      "CALUO3SDSOKJVAJXOIU2F4RUB74GXRU427RKNIOCZHADWE3EDJPGHEGX",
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
