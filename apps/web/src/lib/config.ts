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
      "CCW35QEFNFZPGA2LY4J5DJWEN2TSSS5CEXFD7ETS5GHXUX7C6OCUCBFC",
    replicationRegistryId:
      process.env.NEXT_PUBLIC_REPLICATION_REGISTRY_ID ||
      "CDXVFILDZK4NHW2HPX62YOSYUQVQNXOIFZHRJIUMEFWGA2LHRT5N4JWC",
    bountyEscrowId:
      process.env.NEXT_PUBLIC_BOUNTY_ESCROW_ID ||
      "CD2WQTZ7J5A6NP4PHKCO3OC7BDFFHXMT537XJRWB7M2LP3OLCRAVR6ZZ",
    testFaucetId:
      process.env.NEXT_PUBLIC_TEST_FAUCET_ID ||
      "CDI27GKE6V2BARDWUURG7L3S4HDAR4L2EDHHTXC2FGQUCSUTHCALFFNQ",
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
