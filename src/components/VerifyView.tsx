import { useState, useCallback } from "react";
import { verifyFromText, type VerifyResult } from "../lib/verify";
import { LIMITS } from "../lib/parse-guard";
import AgentCard from "./AgentCard";

export default function VerifyView() {
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [dragging, setDragging] = useState(false);

  /** P0-3: Check size before FileReader loads the whole file into memory */
  const handleFile = useCallback((file: File) => {
    if (file.size > LIMITS.MAX_BYTES) {
      setResult({
        valid: false,
        error: `File is too large (${(file.size / 1024).toFixed(0)} KB). Maximum allowed size is ${(LIMITS.MAX_BYTES / 1024).toFixed(0)} KB.`,
        warnings: [],
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setResult(verifyFromText(text));
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handlePaste = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value.trim();
    if (text) setResult(verifyFromText(text));
    else setResult(null);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-100 mb-1">Verify Agent Identity</h1>
        <p className="text-sm text-gray-500">
          Verify any <span className="text-gray-400 font-mono">.01ai</span> identity record.
          Runs entirely in your browser — no data leaves your device.
        </p>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-xl border-2 border-dashed transition-colors ${
          dragging
            ? "border-brand-500 bg-brand-500/10"
            : "border-white/10 hover:border-white/20 bg-white/3"
        }`}
      >
        <label className="flex flex-col items-center gap-3 py-10 cursor-pointer">
          <input
            type="file"
            accept=".01ai,.json"
            className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
          <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-300">
              Drop a <span className="font-mono">.01ai</span> file here
            </p>
            <p className="text-xs text-gray-600 mt-1">or click to browse</p>
          </div>
        </label>
      </div>

      {/* Paste area */}
      <div>
        <label className="field-label block mb-2">Or paste JSON content</label>
        <textarea
          className="textarea h-32"
          placeholder={'{\n  "instanceId": "...",\n  "name": "...",\n  ...\n}'}
          onChange={handlePaste}
          spellCheck={false}
        />
      </div>

      {/* Result banner */}
      {result && (
        <div className="space-y-4">
          <div className={`rounded-xl p-4 border flex items-start gap-3 ${
            result.valid
              ? "bg-emerald-500/8 border-emerald-500/25"
              : "bg-red-500/8 border-red-500/25"
          }`}>
            {result.valid ? (
              <svg className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-red-400 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            )}
            <div>
              {/* P1-6: "Integrity verified" language */}
              <p className={`font-semibold text-sm ${result.valid ? "text-emerald-300" : "text-red-300"}`}>
                {result.valid ? "Integrity verified" : "Verification failed"}
              </p>
              {result.valid && (
                <p className="text-xs text-emerald-500/70 mt-0.5">
                  File integrity confirmed. This does not confirm the content is true or safe.
                </p>
              )}
              {!result.valid && (
                <p className="text-xs text-red-400/80 mt-1 font-mono">{result.error}</p>
              )}
            </div>
          </div>

          {result.agent && (
            <AgentCard
              agent={result.agent}
              verified={result.valid}
              warnings={result.warnings}
            />
          )}
        </div>
      )}
    </div>
  );
}
