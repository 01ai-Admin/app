# 01AI App

**Browser-based tool for creating, verifying, and managing `.01ai` agent identity files.**

[![License](https://img.shields.io/badge/license-MIT-black)](./LICENSE)
[![Live App](https://img.shields.io/badge/app-01ai.ai-black)](https://01ai.ai)
[![Protocol](https://img.shields.io/badge/spec-01--protocol-black)](https://github.com/01-protocol/spec)

The 01AI App is the reference UI implementation of the [01 Protocol](https://github.com/01-protocol/spec). It runs entirely in your browser with no backend, no server, and no account. Your private keys never leave your device.

---

## Features

### Create
- Generate a new Ed25519 keypair in your browser
- Mint a signed `.01ai` agent identity record
- Add starter memory entries at creation time
- Export as `.01ai` (identity only) or `.01bundle` (identity + memory vault)
- Private key shown once — you save it, it is never stored anywhere

### Verify
- Upload any `.01ai` file for offline cryptographic verification
- Ed25519 signature check + SHA-256 integrity check
- All input guards applied before any parsing
- Pass/fail result with clear security messaging

### View
- Inspect any `.01ai` file — all fields displayed as plain text
- Security fingerprint shown (first 8 chars of instanceId)
- Lifecycle state badge, evolution counter, memory root

### Memory Vault
- Create starter memory entries during agent creation
- Seven memory types: `summary` · `task-context` · `project-history` · `decision` · `achievement` · `learning` · `note`
- Memory entries packed into a Merkle tree; root bound to agent identity via re-signing
- Export as `.01bundle` to carry identity + memory together

---

## Security

- **100% offline** — no network calls during verification or creation
- **No backend** — all cryptography runs in the browser via `@noble/curves` and `@noble/hashes`
- **No storage of private keys** — private keys are shown once at creation and discarded
- **Hostile input guards** — file size, nesting depth, string length, array length, and prototype pollution checks applied before parsing
- **Plain text rendering** — all agent content rendered as plain text nodes; no innerHTML, no Markdown execution
- **Content Security Policy** — strict CSP headers set on all responses

---

## Running Locally

```bash
git clone https://github.com/01-protocol/app.git
cd app
npm install
npm run dev
```

The app runs at `http://localhost:5173` by default.

### Build for Production

```bash
npm run build
```

Output is in `dist/`. Deploy the `dist/` directory to any static host.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 |
| Build tool | Vite |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Ed25519 | `@noble/curves` (pure JS, audited, no WASM) |
| SHA-256 | `@noble/hashes` (pure JS, audited, no WASM) |

No backend. No database. No analytics. No external API calls.

---

## Deployment

The app is a static SPA. Deploy `dist/` to any static host:

- **Cloudflare Pages** — `npm run build`, deploy `dist/`
- **GitHub Pages** — see `.github/workflows/deploy.yml`
- **Vercel** — connect repo, set framework to Vite
- **Netlify** — build command `npm run build`, publish `dist/`

For SPA routing (the `#`-based navigation), no special server config is needed — the app uses hash routing by default.

---

## Protocol Reference

This app implements the [01 Protocol v1.0.0](https://github.com/01-protocol/spec). The verification algorithm in `src/lib/verify.ts` conforms to SPEC.md §5. The minting pipeline in `src/lib/mint.ts` conforms to SPEC.md §4. The memory vault in `src/lib/memory-vault.ts` conforms to SPEC.md §8–9.

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## License

MIT. See [LICENSE](./LICENSE).
