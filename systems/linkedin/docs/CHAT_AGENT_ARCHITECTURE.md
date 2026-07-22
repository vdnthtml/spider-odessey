# Vedant OS Content Agent

## Purpose

The Content Agent is a dashboard-native conversation surface. It does not embed or iframe another product. Conversations, Dystopia retrieval, artifacts, Content Studio drafts, approval status, and analytics all operate on the same versioned `AppState` workspace.

## Reference implementations

- [Open WebUI](https://github.com/open-webui/open-webui) informed the conversation-history, composer, attachment, explicit-tool, artifact, and responsive-shell interaction patterns. No Open WebUI source component is copied into Vedant OS. This matters because current Open WebUI code includes a branding-preservation license condition.
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) is MIT licensed and remains an optional build/production reference only. It is not in the chat or generation runtime path.

## Runtime path

1. The browser retrieves `/api/agent/status` from the loopback Vite server.
2. The server checks the installed Codex runtime and `codex login status`.
3. A connected turn is sent to `/api/agent/chat` with recent conversation history and a bounded, task-relevant dashboard context packet.
4. The server invokes `codex exec --json` directly in an ephemeral, read-only sandbox rooted at `/tmp`, with user configuration and repository instructions ignored. The selected model is validated against the local allowlist before the process starts.
5. Codex JSONL events are translated into a browser NDJSON stream. The chat renders queued, connected, reasoning-summary, response, and finalizing states in the same assistant turn while preserving the final structured artifact contract.
6. Each browser request carries a bounded run ID. While Codex is active, the composer exposes a Stop control that aborts the request, terminates the matching CLI child process through `/api/agent/stop`, and retains a visible interrupted turn.
7. Vedant OS restores canonical source IDs and renders generated work as a compact, collapsed attachment inside the conversation. Markdown, lists, tables, blockquotes and code blocks render natively in assistant messages.
8. Follow-up instructions receive the active artifact and can return a complete revision. User prompts can be edited from that turn onward, and assistant responses can be regenerated without duplicating the user message. Carousel slides only expand after an explicit Preview action; generation never auto-opens a production editor.
9. Chat-only preferences live at `/agent/settings`: default model, thinking visibility, Enter-to-send, auto-scroll, message spacing, response width and reduced motion.
10. Publishing, scheduling, approval, upload, and external engagement still require explicit human-controlled actions.

If Codex is unavailable, the same product path continues through the deterministic local content engine.

## Credential boundary

- Codex owns ChatGPT authentication and refresh-token persistence.
- Vedant OS checks login status but never reads, receives, exports, or stores the token.
- Chat and status endpoints are restricted to trusted loopback requests.
- Portable workspace backups include conversation text and artifacts, but never provider credentials.

The local Codex ChatGPT route is distinct from the public OpenAI Platform API. ChatGPT subscription billing and API billing remain separate.

## Shared dashboard tools

| Tool | Chat capability | Dashboard effect |
| --- | --- | --- |
| Dystopia | Retrieve owner knowledge, references, patterns, audiences, and value propositions | Read-only context |
| Content Studio | Convert a generated artifact into a canonical `ContentPiece` | Explicit draft creation only |
| Carousel Factory | Preview themed slides, edit slide copy, export a structured production brief or current-slide SVG | Production PNG/PDF still passes through proof, claim, and QA gates |

Publishing, scheduling, LinkedIn engagement, approval, and source authorization remain outside automatic chat execution.
