import { useState } from "react";
import { mintAgent, serializeAgent, type MintParams } from "../lib/mint";
import type { AgentId } from "../lib/verify";
import AgentCard from "./AgentCard";

type Step = 1 | 2 | 3;

interface FormData {
  name: string;
  descriptor: string;
}

export default function CreateView() {
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<FormData>({ name: "", descriptor: "" });
  const [result, setResult] = useState<{ agent: AgentId; privateKeyHex: string; json: string } | null>(null);
  const [keyCopied, setKeyCopied] = useState(false);
  const [fileSaved, setFileSaved] = useState(false);

  function handleCreate() {
    const params: MintParams = {
      name: form.name.trim(),
      descriptor: form.descriptor.trim(),
    };
    const { agent, privateKeyHex } = mintAgent(params);
    const json = serializeAgent(agent);
    setResult({ agent, privateKeyHex, json });
    setStep(2);
  }

  function downloadAgent() {
    if (!result) return;
    const blob = new Blob([result.json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.agent.name.toLowerCase().replace(/\s+/g, "-")}.01ai`;
    a.click();
    URL.revokeObjectURL(url);
    setFileSaved(true);
  }

  async function copyKey() {
    if (!result) return;
    await navigator.clipboard.writeText(result.privateKeyHex);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  }

  function reset() {
    setStep(1);
    setForm({ name: "", descriptor: "" });
    setResult(null);
    setKeyCopied(false);
    setFileSaved(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-100 mb-1">Create Agent Identity</h1>
        <p className="text-sm text-gray-500">
          Generate a new <span className="text-gray-400 font-mono">.01ai</span> identity record with
          Ed25519 cryptographic signing. Keys are generated in your browser and never transmitted.
        </p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2">
        {([1, 2, 3] as Step[]).map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-medium border transition-colors ${
              step === s
                ? "bg-brand-600 border-brand-500 text-white"
                : step > s
                ? "bg-brand-900 border-brand-700 text-brand-400"
                : "bg-white/4 border-white/10 text-gray-600"
            }`}>
              {step > s ? (
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
              ) : s}
            </div>
            <span className={`text-xs ${step >= s ? "text-gray-400" : "text-gray-600"}`}>
              {s === 1 ? "Define" : s === 2 ? "Secure Key" : "Save File"}
            </span>
            {s < 3 && <span className="text-gray-700 mx-1">›</span>}
          </div>
        ))}
      </div>

      {/* Step 1: Define agent */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="card space-y-4">
            <div>
              <label className="field-label block mb-2">Agent Name</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Frontend Developer"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                maxLength={80}
              />
              <p className="text-xs text-gray-600 mt-1">A short, clear role name for this agent.</p>
            </div>

            <div>
              <label className="field-label block mb-2">Descriptor</label>
              <textarea
                className="textarea h-28"
                placeholder="Describe this agent's role, expertise, and purpose..."
                value={form.descriptor}
                onChange={(e) => setForm((f) => ({ ...f, descriptor: e.target.value }))}
                maxLength={1000}
              />
              <p className="text-xs text-gray-600 mt-1">
                This is the system prompt seed / role description. Can be updated later.
              </p>
            </div>
          </div>

          <button
            className="btn-primary w-full"
            onClick={handleCreate}
            disabled={!form.name.trim() || !form.descriptor.trim()}
          >
            Generate Identity
          </button>
        </div>
      )}

      {/* Step 2: Private key */}
      {step === 2 && result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <div>
              <p className="font-semibold text-amber-300 text-sm">Save your private key</p>
              <p className="text-xs text-amber-400/80 mt-1">
                This key is shown once. It is not stored anywhere. Without it you cannot sign future updates to this identity.
              </p>
            </div>
          </div>

          <div className="card space-y-3">
            <p className="field-label">Private Key (Ed25519)</p>
            <p className="text-xs font-mono text-gray-300 break-all bg-black/30 rounded-lg p-3 border border-white/6 select-all">
              {result.privateKeyHex}
            </p>
            <button className="btn-secondary w-full" onClick={copyKey}>
              {keyCopied ? "Copied!" : "Copy Private Key"}
            </button>
          </div>

          <button
            className="btn-primary w-full"
            onClick={() => setStep(3)}
          >
            I've saved the key — continue
          </button>
        </div>
      )}

      {/* Step 3: Save file + preview */}
      {step === 3 && result && (
        <div className="space-y-4">
          <AgentCard agent={result.agent} verified={true} />

          <div className="card space-y-3">
            <p className="field-label">Save your .01ai file</p>
            <p className="text-xs text-gray-500">
              This is your agent's portable identity record. Keep it safe — it contains the signed
              proof of this agent's existence and integrity.
            </p>
            <button className="btn-primary w-full" onClick={downloadAgent}>
              {fileSaved ? "Downloaded! Save again?" : `Download ${result.agent.name.toLowerCase().replace(/\s+/g, "-")}.01ai`}
            </button>
          </div>

          {fileSaved && (
            <button className="btn-secondary w-full" onClick={reset}>
              Create another agent
            </button>
          )}
        </div>
      )}
    </div>
  );
}
