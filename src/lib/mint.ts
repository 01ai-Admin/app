/**
 * Browser-safe agent identity minting using @noble/curves.
 * Private key is NEVER stored — caller must handle key persistence.
 */
import { ed25519 } from "@noble/curves/ed25519";
import { bytesToHex, hexToBytes } from "@noble/curves/abstract/utils";
import type { AgentId } from "./verify";
import { computeSignedDigest } from "./verify";

export interface MintParams {
  name: string;
  descriptor: string;
  memoryMerkleRoot?: string;
  platformProfiles?: AgentId["platformProfiles"];
}

export interface MintResult {
  agent: AgentId;
  privateKeyHex: string;
}

/**
 * Generate a new .01ai identity record in the browser.
 * Returns the agent record and the private key hex (show-once — never stored here).
 */
export function mintAgent(params: MintParams): MintResult {
  const privKey = ed25519.utils.randomPrivateKey();
  const pubKey = ed25519.getPublicKey(privKey);

  const now = new Date().toISOString();
  const instanceId = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));

  const partial: Omit<AgentId, "integrityChecksum" | "signature"> = {
    instanceId,
    name: params.name,
    descriptor: params.descriptor,
    lifecycleState: "ACTIVE",
    evolutionCounter: 0,
    memoryMerkleRoot: params.memoryMerkleRoot,
    parentInstanceIds: [],
    parentChecksums: [],
    createdAt: now,
    updatedAt: now,
    signerPublicKey: bytesToHex(pubKey),
    ...(params.platformProfiles ? { platformProfiles: params.platformProfiles } : {}),
  };

  const digest = computeSignedDigest(partial as AgentId);
  const integrityChecksum = bytesToHex(digest);
  const signature = bytesToHex(ed25519.sign(digest, privKey));

  const agent: AgentId = Object.assign({}, partial, {
    integrityChecksum,
    signature,
  }) as AgentId;

  return { agent, privateKeyHex: bytesToHex(privKey) };
}

/**
 * Serialize an agent to a formatted .01ai JSON string.
 */
export function serializeAgent(agent: AgentId): string {
  return JSON.stringify(agent, null, 2);
}

/**
 * Re-sign an existing agent after updating memoryMerkleRoot.
 * This keeps identity + memory linkage cryptographically bound.
 */
export function applyMemoryMerkleRoot(agent: AgentId, privateKeyHex: string, memoryMerkleRoot: string): AgentId {
  const updated: AgentId = {
    ...agent,
    memoryMerkleRoot,
    updatedAt: new Date().toISOString(),
  };

  const digest = computeSignedDigest(updated);
  const integrityChecksum = bytesToHex(digest);
  const signature = bytesToHex(ed25519.sign(digest, hexToBytes(privateKeyHex)));

  return {
    ...updated,
    integrityChecksum,
    signature,
  };
}
