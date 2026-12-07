# 09 — Test strategy and quality gates

## Test pyramid
- Unit: deterministic readiness calculations, validators, diffing, impact mapping, policy rules, state transitions.
- Integration: Forge storage, scheduled trigger, Jira/JSM writes, Confluence/Rovo adapters (run in the real dev site).
- Contract: API schemas, external provider schemas, Forge module contracts.
- End-to-end: student golden journey, reviewer approval, Jira sync, student transparency, source-change lifecycle.
- Security: portal access scoping, agent-only desk, external fetch allowlist, injection/XSS in rendered source excerpts, secret leakage, prompt injection.
- Accessibility: WCAG 2.2 AA target; keyboard, focus, labels, contrast, screen-reader basics.

## Critical invariants to test
1. No consequential Jira write or notification before human approval.
2. Approval is tied to exact event version; changed version requires new approval.
3. Duplicate/replayed event does not duplicate Jira task or notification.
4. No sensitive data field exists anywhere (intake form, storage, logs, prompts).
5. Student A cannot see Student B's case in the portal panel (resolver-level check).
6. AI cannot invent a source or bypass allowlist/validator.
7. Unavailable/stale source is never represented as current verified guidance.
8. Readiness is task/document completeness, not probability.
9. A newer rule version supersedes earlier un-applied approvals and returns cases to review.
10. Sample/archived/simulated data is visibly labelled; every decision produces a Decision Receipt.

## Quality gates
G0 scope/rules verified; G1 feasibility; G2 requirements and acceptance; G3 architecture/privacy review; G4 implementation and code review; G5 tests/QA; G6 security/accessibility; G7 install/release readiness; G8 demo verification.

Every gate records reviewer, date, evidence, unresolved risks, decision and exception approval. Core domain coverage target: >=80%, with stronger branch/state coverage for approval, permissions, privacy and money/booking-like actions. Coverage percentage alone is not proof of correctness.

## Release stop conditions
Stop release for unresolved critical security/privacy issue, failed tenant isolation, unapproved external write, misleading official guidance, broken core journey, fake integration claim, or non-reproducible demo.
