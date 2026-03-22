/**
 * Browser-safe Ed25519 verification using @noble/curves.
 * Zero network calls — signerPublicKey is embedded in the .01ai file.
 *
 * Security contract (security.txt P0-2):
 *   - Identical verification behavior in Node, browser, Electron, React Native
 *   - Canonical serialization spec is the single source of truth
 *   - @noble/curves used consistently (no Web Crypto divergence)
 */
import { ed25519 } from "@noble/curves/ed25519";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes } from "@noble/curves/abstract/utils";
import { parseGuarded, parseGuardMessage } from "./parse-guard";

export interface AgentId {
  instanceId: string;
  name: string;
  descriptor: string;
  lifecycleState: string;
  evolutionCounter: number;
  integrityChecksum: string;
  signature: string;
  signerPublicKey: string;
  memoryMerkleRoot?: string;
  parentInstanceIds?: string[];
  parentChecksums?: string[];
  createdAt: string;
  updatedAt: string;
  /** Optional platform tuning hints — never a compatibility gate */
  platformProfiles?: PlatformProfile[];
  [key: string]: unknown;
}

export interface PlatformProfile {
  platform: string;
  model?: string;
  systemPromptOverride?: string;
  [key: string]: unknown;
}

/**
 * What "verified" means (P1-6):
 *   ✓ File structure is valid
 *   ✓ Checksum matches
 *   ✓ Signature matches embedded public key
 *
 * What it does NOT mean:
 *   ✗ Memory content is true
 *   ✗ Agent is safe or harmless
 *   ✗ Source is trustworthy
 *   ✗ Contents are accurate
 */
export type VerifyResult =
  | { valid: true; agent: AgentId; warnings: string[] }
  | { valid: false; error: string; agent?: AgentId; warnings: string[] };

/**
 * Canonical signed digest — identical algorithm across all runtimes (P0-2).
 *
 * Fields covered (in this exact order):
 *   instanceId, name, descriptor, lifecycleState, evolutionCounter,
 *   memoryMerkleRoot, parentInstanceIds, parentChecksums, createdAt
 *
 * Omitted fields default to null / [] to ensure determinism regardless of
 * whether the serialized file includes them.
 */
export function computeSignedDigest(agent: AgentId): Uint8Array {
  const payload = JSON.stringify({
    instanceId: agent.instanceId,
    name: agent.name,
    descriptor: agent.descriptor,
    lifecycleState: agent.lifecycleState,
    evolutionCounter: agent.evolutionCounter,
    memoryMerkleRoot: agent.memoryMerkleRoot ?? null,
    parentInstanceIds: agent.parentInstanceIds ?? [],
    parentChecksums: agent.parentChecksums ?? [],
    createdAt: agent.createdAt,
  });
  return sha256(new TextEncoder().encode(payload));
}

/** TERMINAL_STATES — agents in these states should never have evolution activity */
const TERMINAL_STATES = new Set(["DELETED"]);

/** VALID_LIFECYCLE_STATES per 01 Protocol spec */
const VALID_STATES = new Set([
  "UNINITIALIZED", "ACTIVE", "FROZEN", "ARCHIVED", "TRANSFERRING", "DELETED",
]);

/**
 * Verify a pre-parsed AgentId object.
 * Input must already have passed through parseGuarded().
 */
export function verifyAgentRecord(raw: Record<string, unknown>): VerifyResult {
  const agent = raw as AgentId;
  const warnings: string[] = [];

  // Required field presence
  const required: Array<keyof AgentId> = [
    "instanceId", "name", "descriptor", "lifecycleState",
    "evolutionCounter", "integrityChecksum", "signature",
    "signerPublicKey", "createdAt", "updatedAt",
  ];

  for (const field of required) {
    if (agent[field] === undefined || agent[field] === null) {
      return { valid: false, error: `Missing required field: ${field}`, agent, warnings };
    }
  }

  // Type guards
  if (typeof agent.evolutionCounter !== "number" || !Number.isInteger(agent.evolutionCounter) || agent.evolutionCounter < 0) {
    return { valid: false, error: "evolutionCounter must be a non-negative integer", agent, warnings };
  }
  if (typeof agent.instanceId !== "string" || !/^[0-9a-f]{32}$/i.test(agent.instanceId)) {
    return { valid: false, error: "instanceId must be a 32-character hex string", agent, warnings };
  }

  // Lifecycle state validity
  if (!VALID_STATES.has(agent.lifecycleState)) {
    warnings.push(`Unknown lifecycle state "${agent.lifecycleState}" — may be a newer format version`);
  }

  // Rollback detection (P0-4): warn if evolution counter is suspiciously low
  if (agent.evolutionCounter === 0 && agent.parentInstanceIds && agent.parentInstanceIds.length > 0) {
    warnings.push("Evolution counter is 0 but agent has parent lineage — possible rollback or clone");
  }

  // Deleted agents should not be active
  if (TERMINAL_STATES.has(agent.lifecycleState)) {
    warnings.push("This agent is in a DELETED (terminal) state. It should not be in active use.");
  }

  // Hex format checks
  if (typeof agent.signature !== "string" || !/^[0-9a-f]{128}$/i.test(agent.signature)) {
    return { valid: false, error: "signature must be a 128-character hex string (Ed25519)", agent, warnings };
  }
  if (typeof agent.signerPublicKey !== "string" || !/^[0-9a-f]{64}$/i.test(agent.signerPublicKey)) {
    return { valid: false, error: "signerPublicKey must be a 64-character hex string (Ed25519)", agent, warnings };
  }
  if (typeof agent.integrityChecksum !== "string" || !/^[0-9a-f]{64}$/i.test(agent.integrityChecksum)) {
    return { valid: false, error: "integrityChecksum must be a 64-character hex string (SHA-256)", agent, warnings };
  }

  // Timestamp sanity
  const created = Date.parse(agent.createdAt);
  const updated = Date.parse(agent.updatedAt);
  if (isNaN(created) || isNaN(updated)) {
    return { valid: false, error: "createdAt and updatedAt must be valid ISO 8601 timestamps", agent, warnings };
  }
  if (updated < created) {
    warnings.push("updatedAt is earlier than createdAt — possible timestamp manipulation");
  }
  if (created > Date.now() + 60_000) {
    warnings.push("createdAt is in the future — possible clock skew or forgery attempt");
  }

  // Verify integrity checksum
  const digest = computeSignedDigest(agent);
  const expectedChecksum = bytesToHex(digest);
  if (expectedChecksum !== agent.integrityChecksum) {
    return {
      valid: false,
      error: "Integrity checksum mismatch — file has been modified since signing",
      agent,
      warnings,
    };
  }

  // Verify Ed25519 signature
  try {
    const sigBytes = hexToBytes(agent.signature);
    const pubBytes = hexToBytes(agent.signerPublicKey);
    const valid = ed25519.verify(sigBytes, digest, pubBytes);
    if (!valid) {
      return { valid: false, error: "Signature verification failed — file integrity cannot be confirmed", agent, warnings };
    }
  } catch (e) {
    return {
      valid: false,
      error: `Cryptographic verification error: ${e instanceof Error ? e.message : String(e)}`,
      agent,
      warnings,
    };
  }

  return { valid: true, agent, warnings };
}

/**
 * Parse and verify a .01ai file from raw text.
 * Applies hostile-input guards before any verification logic (P0-3).
 */
export function verifyFromText(text: string): VerifyResult {
  const guard = parseGuarded(text);
  if (!guard.ok) {
    return { valid: false, error: parseGuardMessage(guard.error), warnings: [] };
  }
  return verifyAgentRecord(guard.value);
}

export { bytesToHex };
