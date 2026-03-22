# Security Policy

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Email: **info@01ai.ai**

Include: what you found, how to reproduce it, and the impact you assess. We will acknowledge within 72 hours and communicate a resolution timeline within 7 days.

## Scope

In scope: anything that could compromise verification integrity, expose private key material, allow injection attacks through agent content, or bypass input guards.

Out of scope: issues in third-party libraries (report those upstream), UI cosmetic issues.

## Security Design

- All cryptography is performed by `@noble/curves` (Ed25519) and `@noble/hashes` (SHA-256) — pure JS, audited libraries with no WASM or native code.
- No network calls are made during any operation. Verification is fully offline.
- Private keys are generated in the browser, shown once, and never stored — not in localStorage, sessionStorage, IndexedDB, or any cookie.
- All agent content (descriptor, memory entries) is rendered as plain text. No innerHTML. No dangerouslySetInnerHTML. No Markdown execution.
- Input guards run before JSON parsing: 1 MB size limit, 8-level nesting limit, 8,000-char string limit, 256-element array limit, prototype pollution rejection.
