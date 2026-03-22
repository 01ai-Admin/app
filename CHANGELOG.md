# Changelog

## [1.0.0] — 2026-03-22

### Initial public release

**Create**
- Ed25519 keypair generation in browser (no server, no WASM)
- Agent minting: name, descriptor, optional memory, optional platform profiles
- Starter memory vault creation with seven memory types
- Merkle root computation and binding to agent identity at creation
- Private key shown once — never stored
- Export as `.01ai` or `.01bundle`

**Verify**
- Drag-and-drop or file picker upload
- All input guards: size, nesting, string length, array length, prototype pollution
- SHA-256 checksum verification
- Ed25519 signature verification
- Pass/fail modal with "Integrity verified" messaging (not bare "verified")

**View**
- Full field display as plain text
- Security fingerprint (first 8 chars of instanceId)
- Lifecycle state badge
- Evolution counter display
- Memory Merkle root display

**UI**
- Three skins: Graphite, Paper, Steel
- Retro-shell aesthetic
- Drag-and-drop import on View and Verify screens
- Responsive layout, mobile-friendly

**Security**
- 100% offline — no network calls
- Pure JS crypto via `@noble/curves` and `@noble/hashes`
- No private key persistence
- Plain text rendering throughout
- Content Security Policy headers
- Hostile input guards applied before parsing
