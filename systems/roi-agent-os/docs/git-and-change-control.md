# Git, worktree, and shared-contract change control

## Naming

- Branch: use the exact `branch` field from `program/work-cards.json`.
- Worktree: `/Users/vedantswami/Projects/helixar-roi-worktrees/<card-id-lowercase>`.
- One active card owns one worktree. No two chats edit the same worktree.
- The accepted dependency commit is recorded before a card starts.

## Merge ownership

- H00 records the bootstrap coordinate and stops.
- H01 freezes shared contract v1 after a fresh exact human fixture-oracle decision.
- I01 merges H02–H07 sequentially after all dependency gates pass.
- I02 merges V02/V03/V04/V05/V08/V09 sequentially.
- I03 integrates V06/V07 and the complete portfolio.
- Integration owners may change glue in their declared paths; they return owner-path behavior failures to the owning card.
- Vedant Swami, not an authoring card, makes H01, Q01, Q02, and production activation decisions.

## Shared-contract control

After H01 freeze, `contracts/**` is read-only to every other card. A proposed contract change requires:

1. a separately approved compatibility card;
2. exact current and proposed schema versions and hashes;
3. backward/forward compatibility and migration fixtures;
4. affected-owner review;
5. independent validation on the unchanged diff;
6. a new accepted contract coordinate before dependent cards rebase.

A domain or integration lane must not edit shared contracts to force a test green.

## Preservation

Never reset, clean, stash, move, delete, or overwrite user work. Stage only declared owned files. A dirty or mismatched worktree blocks the card until the owner supplies a safe coordinate.
