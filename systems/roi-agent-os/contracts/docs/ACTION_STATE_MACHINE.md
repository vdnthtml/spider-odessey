# Action State Machine v1

```text
DISCOVERED -> VERIFIED -> PROPOSED -> APPROVED
APPROVED -> CANCELLED
APPROVED -> RESERVED -> EXECUTING
EXECUTING -> RETRY_WAIT -> EXECUTING
EXECUTING -> RECONCILING
EXECUTING -> ESCALATED
EXECUTING -> RECEIPTED -> OBSERVING
OBSERVING -> MEASURED | ROLLED_BACK | INCONCLUSIVE
```

`CANCELLED`, `ESCALATED`, `MEASURED`, `ROLLED_BACK`, and `INCONCLUSIVE` are terminal in v1.
`RECONCILING` deliberately has no outgoing v1 transition: H04 must introduce a compatible,
independently accepted resolution contract rather than inventing one here.
