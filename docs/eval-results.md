# BriefReady Evaluation Results

Measured by `tests/eval-suite.test.ts` over `tests/test-messages.ts` (`FICTIONAL_TEST_CASES`) and `api/_lib/scopeDiff.ts` (`diffScope`).

| Metric | Measured Result | Target |
| :--- | :--- | :--- |
| Total labelled cases | 30 | >= 30 |
| Unsupported confirmations | 0 | 0 |
| Quote-link validity | 10 / 25 (40.0%) | 100% |
| Scope-diff precision (Brief v1) | 100.0% (2/2) | 100% |
| Scope-diff recall (Brief v1) | 100.0% (2/2) | 100% |
| Avg time per analysis | 0.106 ms (total 3.18 ms) | < 50 ms (deterministic verifier) |
