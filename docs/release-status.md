# Release matrix · 18 December 2026

**Local development only. Institutional release withheld.** No patient or real learner data is authorized. Zero clinical protocols, differential providers, medical device feeds, real HMS connections or approved content revisions are enabled.

| Phase | Working scope | Outstanding gate or gap |
|---|---|---|
| 0 | Discovery, engineering decisions, hazards and traceability | Governance owners and ratings pending |
| 1 | [Super Admin](accounts.md), local role sessions, password replacement, revocation, departments, PostgreSQL, migrations, audit, navigation, theme and RTL shell | Institutional SSO/MFA, sole-admin recovery, independent security review, complete Urdu and accessibility review |
| 2 | Technical inspection of [BodyParts3D](bodyparts3d.md) and [partial female HRA](hra.md), separate signed GLB intake, Three.js, selection, dissection, camera, clipping, search, save and comparison code | **0 approved structures for both references**. No clinically reviewed geometry or paired reference mapping, full regional catalog, texture pipeline, automatic LOD, real performance evidence or approved visual checks. Highlight uses emissive coloring and bounds. No diagnostic imaging |
| 3 | Draft/review/release/retire workflow, external signature filter and linked step player | No approved claim library, reviewed translations, disease corpus, motion clips or paired pathology packages. Step player highlights linked geometry only. Complete typed knowledge and pathology coverage is pending |
| 4 | Rosters, timed join, presenter state, quiz, private feedback, fictional case clock and debrief | Explicit publish and polling. No verified live mesh synchronization, reusable quiz bank, advanced accommodations, reviewed attendance, certificates, comprehensive instructor debrief, curriculum sign-off or session replay UI. One fictional exercise |
| 5 | Fictional registration, team queue, events, manual observations, text mapping, signing, amendments, version conflict checks and A4 print | No real privileges or patient use. Drafts live only in the current page. No complete longitudinal history editor, referral workflow, approved questions, complete observation correction visualization, stale policy, pregnancy/pediatric protocols or clinical annotation quality review. Users refresh to reconcile stale versions |
| 6 | Independent deterministic evaluator and constrained source-ID validator in tests. Safe unavailable status in chart | No approved thresholds, real policy deployment, urgent UI validation, overrides, scheduled reassessment, clinical evaluation, external model or AI review workflow |
| 7 | Local synthetic outbound queue and retry, device contract and sample PDFs | No live import, institutional integration, FHIR mapping, clinical devices, production reports, translation approval or real hardware benchmark |
| 8 | Checks, CI definition, encrypted local restore test, checklists and proposed deployment plan | No staging rollback, clinical validation, legal or privacy determination, operational acceptance, institutional deployment authorization or production release |

## Known limitations

- The application is an engineering build. The clinical sandbox is isolated by server role checks and separate tables, but shares the local database and process. Synthetic banners do not detect sensitive free text. Never enter real information.
- Local password files, local HTTP, synchronous password hashing, cookie sessions and single-process storage require replacement or independent hardening for organizational use. No enterprise secrets manager or independent audit archive is connected.
- The approved atlas demonstration, clinical rule acceptance, deployment tests and human review remain blocked. The tracker records development progress, including cases that only exercise fallback states. A passing test on artificial data does not validate medical content.
- A4 samples demonstrate browser output. Large reports, RTL pagination, print failures, digital signatures and secured delivery have not been qualified. No clinical export to an external system exists.
- Separate accounts should use separate browser profiles. Classroom state uses polling. Real multi-device convergence and accessibility on classroom hardware are unverified.
- The application does not provide a standalone emergency mechanism. Use existing institutional procedures immediately.

See the [requirements tracker](requirement-tracker.md), [validation checklist](clinical-validation-plan.md), [integration mapping](integrations.md) and [test evidence](test-evidence.md).
