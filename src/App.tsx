import { useEffect, useMemo, useState } from "react";
import { applyMemoryMerkleRoot, mintAgent, serializeAgent } from "./lib/mint";
import {
  computeVaultMerkleRoot,
  createPortableBundle,
  createStarterMemoryVault,
} from "./lib/memory-vault";
import { verifyFromText, type AgentId, type VerifyResult } from "./lib/verify";
import { LIMITS } from "./lib/parse-guard";
import AgentCard from "./components/AgentCard";

type Screen = "home" | "view" | "verify" | "create";

type VerifyModalData = {
  pass: boolean;
  id: string;
  rarity: string;
  message: string;
};

type CreateState = {
  name: string;
  role: string;
  goal: string;
  includeMemory: boolean;
  memoryMode: "always_on" | "session_only";
  serialNumber: string;
  totalSupply: string;
  rarityLabel: string;
};

type SkinName = "graphite" | "paper" | "steel";

const SKIN_OPTIONS: Array<{ value: SkinName; label: string }> = [
  { value: "graphite", label: "Graphite" },
  { value: "paper", label: "Paper" },
  { value: "steel", label: "Steel" }
];

function getRarityDisplay(agent?: AgentId): string {
  if (!agent) return "N/A";
  const serial = typeof agent["x-serial"] === "number" ? String(agent["x-serial"]) : "?";
  const total = typeof agent["x-total"] === "number" ? String(agent["x-total"]) : "?";
  return `${serial}/${total}`;
}

function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > LIMITS.MAX_BYTES) {
      reject(new Error(`File too large. Max ${(LIMITS.MAX_BYTES / 1024).toFixed(0)} KB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsText(file);
  });
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [showAdvancedMenu, setShowAdvancedMenu] = useState(false);
  const [skin, setSkin] = useState<SkinName>(() => {
    const saved = localStorage.getItem("01ai-skin");
    if (saved === "graphite" || saved === "paper" || saved === "steel") return saved;
    return "graphite";
  });

  const [viewResult, setViewResult] = useState<VerifyResult | null>(null);
  const [viewFlipped, setViewFlipped] = useState(false);
  const [viewHolding, setViewHolding] = useState(false);
  const [viewDragging, setViewDragging] = useState(false);

  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyModal, setVerifyModal] = useState<VerifyModalData | null>(null);
  const [verifyDragging, setVerifyDragging] = useState(false);

  const [createAdvanced, setCreateAdvanced] = useState(false);
  const [createForm, setCreateForm] = useState<CreateState>({
    name: "",
    role: "",
    goal: "",
    includeMemory: false,
    memoryMode: "always_on",
    serialNumber: "1",
    totalSupply: "50",
    rarityLabel: "common"
  });
  const [createResult, setCreateResult] = useState<{
    agent: AgentId;
    json: string;
    fileExtension: ".01ai" | ".01bundle";
    includesMemory: boolean;
  } | null>(null);

  const canCreate =
    createForm.name.trim().length > 0 &&
    createForm.role.trim().length > 0 &&
    createForm.goal.trim().length > 0;

  const createdIdLabel = useMemo(
    () => (createResult?.agent.instanceId ? `01AI-${createResult.agent.instanceId.slice(0, 8).toUpperCase()}` : ""),
    [createResult]
  );

  useEffect(() => {
    localStorage.setItem("01ai-skin", skin);
  }, [skin]);

  async function openFileForView(file: File) {
    try {
      const text = await readFileText(file);
      const result = verifyFromText(text);
      setViewResult(result);
      setViewFlipped(false);
    } catch (err) {
      setViewResult({ valid: false, error: err instanceof Error ? err.message : "Invalid file.", warnings: [] });
    }
  }

  async function openFileForVerify(file: File) {
    try {
      const text = await readFileText(file);
      const result = verifyFromText(text);
      setVerifyResult(result);

      const id = result.agent?.instanceId
        ? `01AI-${result.agent.instanceId.slice(0, 8).toUpperCase()}`
        : "N/A";
      const rarity = getRarityDisplay(result.agent);

      setVerifyModal({
        pass: result.valid,
        id,
        rarity,
        message: result.valid ? "Integrity verification passed." : result.error
      });
    } catch (err) {
      setVerifyResult({ valid: false, error: err instanceof Error ? err.message : "Invalid file.", warnings: [] });
      setVerifyModal({
        pass: false,
        id: "N/A",
        rarity: "N/A",
        message: err instanceof Error ? err.message : "Invalid file."
      });
    }
  }

  async function importCreateDefaults(file: File) {
    try {
      const text = await readFileText(file);
      const result = verifyFromText(text);
      if (!result.agent) {
        return;
      }
      const descriptor = String(result.agent.descriptor ?? "");
      const [rolePart, ...goalParts] = descriptor.split(":");
      setCreateForm((prev) => ({
        ...prev,
        name: result.agent?.name ?? prev.name,
        role: rolePart?.trim() || prev.role,
        goal: goalParts.join(":").trim() || descriptor || prev.goal
      }));
    } catch {
      // Import is optional. Keep current form state on parse failure.
    }
  }

  function doCreateAgent() {
    const descriptor = `${createForm.role.trim()}: ${createForm.goal.trim()}`;
    const minted = mintAgent({
      name: createForm.name.trim(),
      descriptor,
      platformProfiles: [{ platform: "universal", model: "default" }]
    });

    const serial = Number(createForm.serialNumber);
    const total = Number(createForm.totalSupply);
    const augmented: AgentId = {
      ...minted.agent,
      "x-memory-mode": createForm.memoryMode,
      "x-rarity-label": createForm.rarityLabel,
      "x-serial": Number.isFinite(serial) ? serial : 1,
      "x-total": Number.isFinite(total) ? total : 50
    };

    if (createForm.includeMemory) {
      const vault = createStarterMemoryVault(augmented);
      const merkleRoot = computeVaultMerkleRoot(vault);
      const signedAgent = applyMemoryMerkleRoot(augmented, minted.privateKeyHex, merkleRoot);
      const bundle = createPortableBundle(signedAgent, {
        ...vault,
        merkleRoot,
      });

      setCreateResult({
        agent: signedAgent,
        json: JSON.stringify(bundle, null, 2),
        fileExtension: ".01bundle",
        includesMemory: true,
      });
      return;
    }

    setCreateResult({
      agent: augmented,
      json: serializeAgent(augmented),
      fileExtension: ".01ai",
      includesMemory: false,
    });
  }

  function downloadCreatedAgent() {
    if (!createResult) return;
    const blob = new Blob([createResult.json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${createResult.agent.name.toLowerCase().replace(/\s+/g, "-")}${createResult.fileExtension}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="retro-shell min-h-screen flex flex-col" data-skin={skin}>
      <header className="retro-topbar sticky top-0 z-20 border-b border-black/40">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="retro-badge">01</div>
            <div>
              <p className="text-sm tracking-[0.25em] text-gray-300 font-mono">01AI GATEWAY</p>
              <p className="text-[11px] text-gray-500">*.01ai identity standard</p>
            </div>
          </div>

          <div className="relative">
            <button
              className="retro-menu-btn"
              onClick={() => setShowAdvancedMenu((s) => !s)}
            >
              Menu
            </button>
            {showAdvancedMenu && (
              <div className="retro-menu-panel">
                <div className="px-2 py-1">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-skin-muted">Skin</p>
                  <div className="mt-1 flex gap-1">
                    {SKIN_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        className={`retro-skin-item ${skin === option.value ? "active" : ""}`}
                        onClick={() => {
                          setSkin(option.value);
                          setShowAdvancedMenu(false);
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button className="retro-menu-item">Advanced: Diagnostics</button>
                <button className="retro-menu-item">Advanced: Import Tools</button>
                <button className="retro-menu-item">Advanced: Security Notes</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {screen === "home" && (
          <section className="space-y-8">
            <div className="retro-panel text-center space-y-2">
              <h1 className="text-2xl md:text-3xl font-semibold text-gray-100">Agent Identity Gateway</h1>
              <p className="text-sm text-gray-400 max-w-xl mx-auto">
                Minimal, secure and lightweight access to the 01 Protocol: View, Verify and Create
                portable <span className="font-mono text-gray-300">.01ai</span> agents.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <button className="retro-main-btn" onClick={() => setScreen("view")}>
                <span className="text-xl font-semibold">View</span>
                <span className="text-xs text-gray-400 mt-1">Inspect agent card</span>
              </button>

              <button className="retro-main-btn" onClick={() => setScreen("verify")}>
                <span className="text-xl font-semibold">Verify</span>
                <span className="text-xs text-gray-400 mt-1">Pass/Fail integrity test</span>
              </button>

              <button className="retro-main-btn" onClick={() => setScreen("create")}>
                <span className="text-xl font-semibold">Create</span>
                <span className="text-xs text-gray-400 mt-1">Mint new .01ai identity</span>
              </button>
            </div>
          </section>
        )}

        {screen === "view" && (
          <section className="retro-panel space-y-5 relative">
            <button className="retro-close-btn" onClick={() => setScreen("home")}>x</button>

            <h2 className="text-xl font-semibold text-gray-100">View Agent</h2>
            <p className="text-sm text-gray-400">Drop a .01ai file or browse to inspect the agent card.</p>

            <label
              className={`retro-dropzone ${viewDragging ? "dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setViewDragging(true);
              }}
              onDragLeave={() => setViewDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setViewDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void openFileForView(f);
              }}
            >
              <input
                type="file"
                accept=".01ai,.json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void openFileForView(f);
                }}
              />
              <span className="text-sm text-gray-300">Drop file here or click to browse</span>
            </label>

            {viewResult?.agent && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    className="btn-secondary"
                    onClick={() => setViewFlipped((v) => !v)}
                  >
                    Rotate Card
                  </button>
                  <p className="text-xs text-gray-500 self-center">Click and hold card to expand view.</p>
                </div>

                <div
                  className={`retro-card-stage ${viewHolding ? "holding" : ""}`}
                  onMouseDown={() => setViewHolding(true)}
                  onMouseUp={() => setViewHolding(false)}
                  onMouseLeave={() => setViewHolding(false)}
                >
                  <div className={`retro-card-rotator ${viewFlipped ? "flipped" : ""}`}>
                    <div className="retro-card-face">
                      <AgentCard
                        agent={viewResult.agent}
                        verified={viewResult.valid}
                        warnings={viewResult.warnings}
                      />
                    </div>
                    <div className="retro-card-face retro-card-back p-5">
                      <p className="text-xs uppercase tracking-wider text-emerald-400 mb-2">Card Back</p>
                      <p className="text-sm text-gray-300">
                        Agent ID: <span className="font-mono">{viewResult.agent.instanceId}</span>
                      </p>
                      <p className="text-sm text-gray-300 mt-2">
                        Rarity: <span className="font-mono">{getRarityDisplay(viewResult.agent)}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {screen === "verify" && (
          <section className="retro-panel space-y-5 relative">
            <button className="retro-close-btn" onClick={() => setScreen("home")}>x</button>

            <h2 className="text-xl font-semibold text-gray-100">Verify Agent</h2>
            <p className="text-sm text-gray-400">Drag and drop a file, or browse. Processing stays local on your device.</p>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setVerifyDragging(true);
              }}
              onDragLeave={() => setVerifyDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setVerifyDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void openFileForVerify(f);
              }}
              className={`retro-dropzone ${verifyDragging ? "dragging" : ""}`}
            >
              <input
                type="file"
                accept=".01ai,.json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void openFileForVerify(f);
                }}
              />
              <span className="text-sm text-gray-300">Drop agent file here or click to browse</span>
            </label>

            {verifyResult?.agent && (
              <AgentCard
                agent={verifyResult.agent}
                verified={verifyResult.valid}
                warnings={verifyResult.warnings}
              />
            )}
          </section>
        )}

        {screen === "create" && (
          <section className="retro-panel space-y-5 relative">
            <button className="retro-close-btn" onClick={() => setScreen("home")}>x</button>

            <h2 className="text-xl font-semibold text-gray-100">Create Agent</h2>
            <p className="text-sm text-gray-400">
              Minimal required fields only. Use Advanced to unlock optional metadata.
            </p>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="field-label block mb-2">Name (required)</label>
                <input
                  className="input"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="field-label block mb-2">Role (required)</label>
                <input
                  className="input"
                  value={createForm.role}
                  onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="field-label block mb-2">Goal (required)</label>
                <textarea
                  className="textarea h-24"
                  value={createForm.goal}
                  onChange={(e) => setCreateForm((f) => ({ ...f, goal: e.target.value }))}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-gray-300">
              <input
                type="checkbox"
                checked={createForm.includeMemory}
                onChange={(e) => setCreateForm((f) => ({ ...f, includeMemory: e.target.checked }))}
              />
              Include starter memory
            </label>
            <p className="text-xs text-gray-500 -mt-2">
              Recommended for portability. When enabled, your download includes identity + memory in one file.
            </p>

            <label className="retro-dropzone">
              <input
                type="file"
                accept=".01ai,.json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importCreateDefaults(f);
                }}
              />
              <span className="text-sm text-gray-300">Import existing agent data (drag/drop or browse)</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm text-gray-300">
              <input
                type="checkbox"
                checked={createAdvanced}
                onChange={(e) => setCreateAdvanced(e.target.checked)}
              />
              Advanced
            </label>

            {createAdvanced && (
              <div className="grid gap-3 md:grid-cols-3 rounded-lg border border-white/10 p-3 bg-black/20">
                <div>
                  <label className="field-label block mb-2">Memory Mode</label>
                  <select
                    className="input"
                    value={createForm.memoryMode}
                    onChange={(e) =>
                      setCreateForm((f) => ({
                        ...f,
                        memoryMode: e.target.value as CreateState["memoryMode"]
                      }))
                    }
                  >
                    <option value="always_on">always_on</option>
                    <option value="session_only">session_only</option>
                  </select>
                </div>

                <div>
                  <label className="field-label block mb-2">Serial #</label>
                  <input
                    className="input"
                    value={createForm.serialNumber}
                    onChange={(e) => setCreateForm((f) => ({ ...f, serialNumber: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="field-label block mb-2">Total Supply</label>
                  <input
                    className="input"
                    value={createForm.totalSupply}
                    onChange={(e) => setCreateForm((f) => ({ ...f, totalSupply: e.target.value }))}
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="field-label block mb-2">Rarity Label</label>
                  <input
                    className="input"
                    value={createForm.rarityLabel}
                    onChange={(e) => setCreateForm((f) => ({ ...f, rarityLabel: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button className="btn-primary" disabled={!canCreate} onClick={doCreateAgent}>Create Agent</button>
              <button
                className="btn-secondary"
                onClick={() =>
                  setCreateForm({
                    name: "",
                    role: "",
                    goal: "",
                    includeMemory: false,
                    memoryMode: "always_on",
                    serialNumber: "1",
                    totalSupply: "50",
                    rarityLabel: "common"
                  })
                }
              >
                Reset
              </button>
            </div>

            {createResult && (
              <div className="space-y-3">
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3">
                  <p className="text-sm text-emerald-300">Created successfully: {createdIdLabel}</p>
                  <p className="text-xs text-emerald-200/80 mt-1">
                    {createResult.includesMemory ? "Memory included" : "Identity only"}
                  </p>
                </div>
                <AgentCard agent={createResult.agent} verified={true} />
                <button className="btn-primary" onClick={downloadCreatedAgent}>
                  Download {createResult.fileExtension}
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {verifyModal && (
        <div className="retro-modal-overlay" onClick={() => setVerifyModal(null)}>
          <div className="retro-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className={`text-lg font-semibold ${verifyModal.pass ? "text-emerald-300" : "text-red-300"}`}>
              {verifyModal.pass ? "PASS" : "FAIL"}
            </h3>
            <p className="text-sm text-gray-300 mt-2">{verifyModal.message}</p>
            <p className="text-xs text-gray-500 mt-3">Unique ID: <span className="font-mono">{verifyModal.id}</span></p>
            <p className="text-xs text-gray-500">Rarity: <span className="font-mono">{verifyModal.rarity}</span></p>
            <button className="btn-secondary mt-4" onClick={() => setVerifyModal(null)}>Close</button>
          </div>
        </div>
      )}

      <footer className="border-t border-black/30 py-4">
        <div className="max-w-5xl mx-auto px-4 text-xs text-gray-500 flex items-center justify-between">
          <span>01 Protocol foundation app</span>
          <span className="font-mono">Offline • Lightweight • Portable</span>
        </div>
      </footer>
    </div>
  );
}
