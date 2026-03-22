/**
 * Hostile-input parser guard — P0-3 from security.txt
 *
 * Every imported .01ai file is treated as hostile. This module:
 *   - Enforces a 1 MB file size ceiling
 *   - Walks parsed JSON and enforces max nesting depth
 *   - Enforces per-string and per-array length limits
 *   - Rejects non-plain-object root values
 *   - Strips prototype-pollution paths
 *
 * All string values are returned verbatim (no HTML decode, no eval).
 * React renders them as text nodes — no dangerouslySetInnerHTML anywhere.
 */

export const LIMITS = {
  /** Raw file/paste byte ceiling before any parsing */
  MAX_BYTES: 1_000_000,           // 1 MB
  /** Maximum JSON nesting depth */
  MAX_DEPTH: 8,
  /** Maximum characters in any single string field */
  MAX_STRING_LEN: 8_000,
  /** Maximum items in any array */
  MAX_ARRAY_LEN: 256,
  /** Maximum top-level keys (and per-object keys) */
  MAX_KEYS: 64,
} as const;

export type ParseGuardError =
  | { code: "TOO_LARGE"; detail: string }
  | { code: "INVALID_JSON"; detail: string }
  | { code: "DEPTH_EXCEEDED"; detail: string }
  | { code: "STRING_TOO_LONG"; detail: string }
  | { code: "ARRAY_TOO_LONG"; detail: string }
  | { code: "TOO_MANY_KEYS"; detail: string }
  | { code: "BAD_ROOT"; detail: string }
  | { code: "PROTOTYPE_POLLUTION"; detail: string };

export type ParseGuardResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; error: ParseGuardError };

/** Dangerous prototype-pollution key names */
const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function walkNode(node: unknown, depth: number, path: string): void {
  if (depth > LIMITS.MAX_DEPTH) {
    throw { code: "DEPTH_EXCEEDED", detail: `Nesting too deep at "${path}" (limit: ${LIMITS.MAX_DEPTH})` };
  }

  if (typeof node === "string") {
    if (node.length > LIMITS.MAX_STRING_LEN) {
      throw { code: "STRING_TOO_LONG", detail: `String at "${path}" exceeds ${LIMITS.MAX_STRING_LEN} chars` };
    }
    return;
  }

  if (Array.isArray(node)) {
    if (node.length > LIMITS.MAX_ARRAY_LEN) {
      throw { code: "ARRAY_TOO_LONG", detail: `Array at "${path}" exceeds ${LIMITS.MAX_ARRAY_LEN} items` };
    }
    node.forEach((item, i) => walkNode(item, depth + 1, `${path}[${i}]`));
    return;
  }

  if (node !== null && typeof node === "object") {
    const keys = Object.keys(node as object);
    if (keys.length > LIMITS.MAX_KEYS) {
      throw { code: "TOO_MANY_KEYS", detail: `Object at "${path}" has ${keys.length} keys (limit: ${LIMITS.MAX_KEYS})` };
    }
    for (const key of keys) {
      if (BANNED_KEYS.has(key)) {
        throw { code: "PROTOTYPE_POLLUTION", detail: `Banned key "${key}" at "${path}"` };
      }
      walkNode((node as Record<string, unknown>)[key], depth + 1, `${path}.${key}`);
    }
  }
}

/**
 * Parse raw text from a .01ai file or paste, applying all hostile-input guards.
 */
export function parseGuarded(raw: string): ParseGuardResult {
  // 1. Size check (characters ≈ bytes for ASCII; UTF-8 may be up to 4× but JSON
  //    fields are almost always ASCII-dominant — reject on character count too)
  if (raw.length > LIMITS.MAX_BYTES) {
    return {
      ok: false,
      error: { code: "TOO_LARGE", detail: `Input is ${raw.length.toLocaleString()} characters (limit: ${LIMITS.MAX_BYTES.toLocaleString()})` },
    };
  }

  // 2. JSON parse
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: { code: "INVALID_JSON", detail: "Input is not valid JSON" } };
  }

  // 3. Root must be a plain object (not array, null, string, etc.)
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: { code: "BAD_ROOT", detail: "Root value must be a JSON object" } };
  }

  // 4. Walk and validate
  try {
    walkNode(parsed, 0, "$");
  } catch (e) {
    const err = e as ParseGuardError;
    return { ok: false, error: err };
  }

  return { ok: true, value: parsed as Record<string, unknown> };
}

/**
 * Human-readable message for a ParseGuardError.
 */
export function parseGuardMessage(err: ParseGuardError): string {
  switch (err.code) {
    case "TOO_LARGE": return `File too large. ${err.detail}.`;
    case "INVALID_JSON": return "Invalid JSON — this is not a .01ai file.";
    case "DEPTH_EXCEEDED": return `Malformed file: ${err.detail}.`;
    case "STRING_TOO_LONG": return `Malformed file: ${err.detail}.`;
    case "ARRAY_TOO_LONG": return `Malformed file: ${err.detail}.`;
    case "TOO_MANY_KEYS": return `Malformed file: ${err.detail}.`;
    case "BAD_ROOT": return "Invalid file format — must be a JSON object.";
    case "PROTOTYPE_POLLUTION": return "Rejected: file contains unsafe key names.";
  }
}
