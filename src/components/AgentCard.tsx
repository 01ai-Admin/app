/**
 * AgentCard — displays a parsed .01ai identity record.
 *
 * Security notes:
 *   P1-6: Badge says "Integrity verified" — NOT "verified" alone.
 *          Secondary copy explains what verified does and does not mean.
 *   P2-13: Stable hex fingerprint shown beside display name to resist
 *          Unicode homograph / look-alike name spoofing.
 *   P2-15: All agent fields rendered as React text nodes — no innerHTML,
 *          no markdown rendering, no dynamic content execution.
 */
import type { AgentId } from "../lib/verify";

interface Props {
  agent: AgentId;
  verified: boolean;
  warnings?: string[];
}

const STATE_COLORS: Record<string, string> = {
  ACTIVE:        "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
  FROZEN:        "text-blue-400 bg-blue-500/15 border-blue-500/30",
  ARCHIVED:      "text-gray-400 bg-gray-500/15 border-gray-500/30",
  TRANSFERRING:  "text-amber-400 bg-amber-500/15 border-amber-500/30",
  DELETED:       "text-red-400 bg-red-500/15 border-red-500/30",
  UNINITIALIZED: "text-gray-500 bg-gray-500/10 border-gray-500/20",
};

type Tone =
  | "tone-security"
  | "tone-engineering"
  | "tone-data"
  | "tone-creative"
  | "tone-operations"
  | "tone-product"
  | "tone-commercial"
  | "tone-research"
  | "tone-finance"
  | "tone-legal"
  | "tone-rare"
  | "tone-epic"
  | "tone-legendary"
  | "tone-common";

const RARITY_TONE: Record<string, Tone> = {
  common: "tone-common",
  uncommon: "tone-rare",
  rare: "tone-rare",
  epic: "tone-epic",
  legendary: "tone-legendary"
};

const CATEGORY_TONE: Array<{ tone: Tone; keywords: string[] }> = [
  { tone: "tone-security", keywords: ["security", "trust", "audit", "compliance", "threat", "fraud"] },
  { tone: "tone-engineering", keywords: ["engineer", "developer", "backend", "frontend", "devops", "architect", "code"] },
  { tone: "tone-data", keywords: ["data", "analytics", "ml", "ai", "model", "database"] },
  { tone: "tone-creative", keywords: ["design", "ux", "ui", "story", "visual", "brand"] },
  { tone: "tone-operations", keywords: ["operations", "support", "qa", "sre", "incident", "workflow"] },
  { tone: "tone-product", keywords: ["product", "roadmap", "strategy", "prioritization"] },
  { tone: "tone-commercial", keywords: ["sales", "marketing", "growth", "campaign", "seo"] },
  { tone: "tone-research", keywords: ["research", "scientist", "anthrop", "historian", "psycholog"] },
  { tone: "tone-finance", keywords: ["finance", "account", "payment", "revenue", "budget"] },
  { tone: "tone-legal", keywords: ["legal", "policy", "regulation", "governance"] }
];

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="space-y-0.5">
      <p className="field-label">{label}</p>
      {/* P2-15: plain text node — no dangerouslySetInnerHTML */}
      <p className={`text-sm break-all ${mono ? "font-mono text-gray-300" : "text-gray-200"}`}>
        {value}
      </p>
    </div>
  );
}

function truncate(s: string, len = 16) {
  return s.length > len * 2 + 3 ? `${s.slice(0, len)}…${s.slice(-len)}` : s;
}

/** Short stable fingerprint for name-spoofing resistance (P2-13) */
function fingerprint(instanceId: string): string {
  return instanceId.slice(0, 8).toUpperCase();
}

function inferNameTone(agent: AgentId): Tone {
  const rarity = String(agent["x-rarity-label"] ?? "").trim().toLowerCase();
  if (rarity && RARITY_TONE[rarity]) {
    return RARITY_TONE[rarity];
  }

  const roleSource = `${String(agent.name ?? "")} ${String(agent.descriptor ?? "")}`.toLowerCase();
  for (const entry of CATEGORY_TONE) {
    if (entry.keywords.some((kw) => roleSource.includes(kw))) {
      return entry.tone;
    }
  }
  return "tone-common";
}

export default function AgentCard({ agent, verified, warnings = [] }: Props) {
  const stateClass = STATE_COLORS[agent.lifecycleState] ?? STATE_COLORS["UNINITIALIZED"];
  const nameTone = inferNameTone(agent);

  return (
    <div className="card space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {/* P2-13: Fingerprint beside name to resist homograph spoofing */}
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className={`agent-name-banner ${nameTone}`}>{agent.name}</h2>
            <span className="text-xs font-mono text-gray-600 bg-white/5 border border-white/10 rounded px-1.5 py-0.5 select-all">
              #{fingerprint(agent.instanceId)}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{agent.descriptor}</p>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-mono font-medium border ${stateClass}`}>
            {agent.lifecycleState}
          </span>

          {/* P1-6: "Integrity verified" not bare "Verified" */}
          {verified ? (
            <span className="badge-valid">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
              </svg>
              Integrity verified
            </span>
          ) : (
            <span className="badge-invalid">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
              Not verified
            </span>
          )}
        </div>
      </div>

      {/* P1-6: What "integrity verified" means and does NOT mean */}
      {verified && (
        <div className="rounded-lg bg-white/3 border border-white/8 px-3.5 py-2.5 text-xs text-gray-500 leading-relaxed">
          <span className="text-gray-400 font-medium">Integrity verified</span> means this file has not been modified
          since it was signed. It does not confirm the content is true, safe, or from a trusted source.
        </div>
      )}

      {/* Security warnings (P0-4, P1-7) */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg bg-amber-500/8 border border-amber-500/20 px-3 py-2">
              <svg className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
              <p className="text-xs text-amber-300/90">{w}</p>
            </div>
          ))}
        </div>
      )}

      {/* Identity fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Instance ID" value={truncate(agent.instanceId, 12)} mono />
        <Field label="Evolution" value={`v${agent.evolutionCounter}`} mono />
        <Field label="Created" value={new Date(agent.createdAt).toLocaleString()} />
        <Field label="Updated" value={new Date(agent.updatedAt).toLocaleString()} />
      </div>

      {/* Cryptographic proof */}
      <div className="space-y-3 pt-2 border-t border-white/8">
        <p className="field-label">Cryptographic Proof</p>
        <div className="space-y-2.5">
          <div className="space-y-0.5">
            <p className="text-xs text-gray-600">Public Key (Ed25519 · 32 bytes)</p>
            <p className="text-xs font-mono text-gray-400 break-all select-all">{agent.signerPublicKey}</p>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-gray-600">Integrity Checksum (SHA-256)</p>
            <p className="text-xs font-mono text-gray-400 break-all select-all">{agent.integrityChecksum}</p>
          </div>
          {agent.memoryMerkleRoot && (
            <div className="space-y-0.5">
              <p className="text-xs text-gray-600">Memory Merkle Root</p>
              <p className="text-xs font-mono text-gray-400 break-all select-all">{agent.memoryMerkleRoot}</p>
            </div>
          )}
        </div>
      </div>

      {/* Lineage */}
      {agent.parentInstanceIds && agent.parentInstanceIds.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/8">
          <p className="field-label">
            Lineage — {agent.parentInstanceIds.length} parent{agent.parentInstanceIds.length > 1 ? "s" : ""}
          </p>
          <div className="space-y-1">
            {agent.parentInstanceIds.map((id, i) => (
              <p key={id} className="text-xs font-mono text-gray-500">
                <span className="text-gray-600">#{i + 1}</span>{" "}
                <span className="select-all">{truncate(id, 14)}</span>
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Platform profiles — tuning hints, never a compatibility gate */}
      {agent.platformProfiles && agent.platformProfiles.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/8">
          <div className="flex items-center justify-between">
            <p className="field-label">Platform Tuning ({agent.platformProfiles.length})</p>
            <span className="text-xs text-gray-600">Works on any platform</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {agent.platformProfiles.map((p, i) => (
              <span
                key={i}
                className="text-xs font-mono bg-white/5 border border-white/10 rounded px-2 py-0.5 text-gray-400"
              >
                {p.platform}{p.model ? ` · ${p.model}` : ""}
              </span>
            ))}
          </div>
          <p className="text-xs text-gray-600">
            These are optional tuning hints. This agent works on every platform — profiles only adjust behavior, they never restrict compatibility.
          </p>
        </div>
      )}
    </div>
  );
}
