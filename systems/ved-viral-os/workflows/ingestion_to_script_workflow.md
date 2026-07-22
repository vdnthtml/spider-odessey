# Ingestion to Script Workflow

1. Source item enters queue from URL, local clip, caption, transcript, or manual note.
2. Reel Ingestion extracts transcript/summary and structural mechanics.
3. Creator Dissection updates style card if source belongs to tracked creator.
4. Pattern Memory stores reusable mechanics and retrieves related patterns.
5. Ved Lens Transformer creates Ved-native lens cards.
6. Orchestrator selects one angle for script generation.
7. Script Manifestation creates script bundle.
8. Platform Packager adapts natively.
9. Risk Guard reviews and either passes, edits, or rejects.
10. Approval Queue waits for Ved.

## Output of this workflow
A risk-reviewed, approval-gated script bundle with platform-native packages.
