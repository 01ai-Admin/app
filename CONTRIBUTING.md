# Contributing to 01AI App

## Getting Started

```bash
git clone https://github.com/01-protocol/app.git
cd app
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

---

## What to Contribute

### Bug Fixes
Use the **Bug Report** issue template. Include steps to reproduce. Do not include private keys or real agent files in bug reports.

### Feature Requests
Use the **Feature Request** issue template. New features should be grounded in the 01 Protocol spec. The app is a reference implementation — its job is to demonstrate the spec correctly, not to grow into a full agent management platform.

### Security Issues
Do not open public issues for security vulnerabilities. Email **info@01ai.ai** instead. See [SECURITY.md](./SECURITY.md).

---

## Development Guidelines

### Security First

The app handles cryptographic material. Every change must consider:

- Does this render any user-supplied content as HTML? It must not.
- Does this store or log any private key material? It must not.
- Does this make any network call during verification? It must not.
- Does this weaken any input guard? It must not.

### Protocol Conformance

The verification algorithm in `src/lib/verify.ts` and the minting pipeline in `src/lib/mint.ts` must remain conformant with [SPEC.md](https://github.com/01-protocol/spec/blob/main/SPEC.md). If a code change affects verification behavior, it must reference the specific spec section it implements.

### No External Dependencies for Crypto

The cryptography stack (`@noble/curves`, `@noble/hashes`) must not be swapped or supplemented without a security review. These libraries are pure JS, audited, and have no WASM or native dependencies — properties that are intentional.

---

## Pull Request Checklist

- [ ] No private keys, real `.01ai` files, or agent data in the PR
- [ ] No new network calls added (the app must remain offline-capable)
- [ ] No innerHTML or dangerouslySetInnerHTML added
- [ ] Input guards not weakened
- [ ] Tested in Chrome and Firefox (minimum)
- [ ] TypeScript compiles without errors (`npm run typecheck`)
- [ ] Build succeeds (`npm run build`)
