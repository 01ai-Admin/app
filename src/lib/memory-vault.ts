import { bytesToHex } from "@noble/curves/abstract/utils";
import { sha256 } from "@noble/hashes/sha256";
import type { AgentId } from "./verify";

export interface MemoryEntry {
  entryId: string;
  vaultId: string;
  instanceId: string;
  layer: "operational-cache" | "persistent-vault";
  type: "summary" | "task-context" | "project-history" | "decision" | "achievement" | "learning" | "note";
  summary: string;
  fingerprint: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AgentMemoryVault {
  vaultId: string;
  instanceId: string;
  operationalCache: MemoryEntry[];
  persistentEntries: MemoryEntry[];
  verifiedEntries: MemoryEntry[];
  memoryStats: {
    totalEntries: number;
    verifiedEntries: number;
    verifiedMemoryUnits: number;
    dedupeCount: number;
  };
  embeddingIndexKeys: string[];
  createdAt: string;
  updatedAt: string;
  lastCompactedAt?: string;
  merkleRoot?: string;
}

export interface PortableBundle {
  bundleVersion: string;
  bundleId: string;
  createdAt: string;
  identity: AgentId;
  memoryVault: AgentMemoryVault;
}

function hashText(text: string): string {
  return bytesToHex(sha256(new TextEncoder().encode(text)));
}

function createId(prefix: string): string {
  const random = crypto.getRandomValues(new Uint8Array(8));
  const suffix = Array.from(random)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${prefix}-${suffix}`;
}

export function createStarterMemoryVault(agent: AgentId): AgentMemoryVault {
  const now = new Date().toISOString();
  const vaultId = createId("vault");
  const summary = `${agent.name}: ${agent.descriptor}`;

  const starterEntry: MemoryEntry = {
    entryId: createId("mem"),
    vaultId,
    instanceId: agent.instanceId,
    layer: "persistent-vault",
    type: "summary",
    summary,
    fingerprint: hashText(summary),
    tags: ["starter", "identity"],
    createdAt: now,
    updatedAt: now,
  };

  return {
    vaultId,
    instanceId: agent.instanceId,
    operationalCache: [],
    persistentEntries: [starterEntry],
    verifiedEntries: [],
    memoryStats: {
      totalEntries: 1,
      verifiedEntries: 0,
      verifiedMemoryUnits: 0,
      dedupeCount: 0,
    },
    embeddingIndexKeys: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function computeVaultMerkleRoot(vault: AgentMemoryVault): string {
  const hashable = {
    persistentEntries: [...vault.persistentEntries].sort((a, b) => a.entryId.localeCompare(b.entryId)),
    verifiedEntries: [...vault.verifiedEntries].sort((a, b) => a.entryId.localeCompare(b.entryId)),
  };

  return hashText(JSON.stringify(hashable));
}

export function createPortableBundle(identity: AgentId, memoryVault: AgentMemoryVault): PortableBundle {
  return {
    bundleVersion: "0.1.0",
    bundleId: createId("bundle"),
    createdAt: new Date().toISOString(),
    identity,
    memoryVault,
  };
}
