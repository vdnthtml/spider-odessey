# Organic Authority operator UI

React/TypeScript/Vite operator console for the fixture-only OA1 backend.

## Run

Start the backend on `127.0.0.1:8000`, then:

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

## Verify

```bash
npm test -- --run
npm run build
npm run e2e
```

The Playwright flow resets SQLite, loads OA-F01–OA-F18, exercises a keyboard path through OA-F10 evidence and metadata preview, approves a dry run, proves duplicate receipt idempotency, verifies OA-F14 is blocked, runs axe against the evidence view, checks reduced-motion and 200% zoom behavior, and captures a safe screenshot.

All UI actions are local fixture operations. No live-mode, connector activation, publishing, submission, CMS mutation, or secret controls are rendered.
