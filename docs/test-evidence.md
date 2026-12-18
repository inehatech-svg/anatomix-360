# Local test evidence · 18 December 2026

Windows workstation, Node 24.19.0 and npm 11.17.0. This is local engineering evidence. CI is configured but no remote CI, staging, clinical pilot, accreditation or public deployment was executed. [Direct dependency versions](dependencies.md) and package-lock.json capture the toolchain.

## Account administration

On 18 December, `npm.cmd run track`, `npm.cmd run schema` and `npm.cmd run verify` passed. ESLint, strict TypeScript checking, 17 Node tests (42.8 seconds), the Vite bundle and 7 Chrome tests (35.6 seconds) completed. The [Super Admin screen](accounts.png) used an isolated, in-memory database for browser tests. The test created a department and staff login, enforced password replacement, changed the default role, reset credentials, disabled and enabled the account, and checked the directory with selected Axe rules and phone-width English/Urdu layouts. API tests checked scope, signing restrictions, self-protection, stale writes, session revocation, password and receipt handling, audit and persistence. The original workstation lab was upgraded separately. A local smoke check confirmed an anonymous directory request returned 401, the administrator could sign in and list the 11 existing accounts, and sign-out succeeded. No production identity or medical authorization was tested.

## Female HRA technical inspection

On 18 December, `python -B tools/prepare-hra.py` reproduced the pinned report from the local source files. `npm.cmd run intake -- --hra` passed for all 11 GLBs. See [HRA coverage and exceptions](hra.md). The shared GLB writer also reproduced the complete BodyParts3D report and all 17 binary hashes in a temporary directory. `npm.cmd run intake` passed, `npm.cmd run assets` reported zero installed and zero rejected releases, and schema and tracker regeneration succeeded.

`npm.cmd run verify` passed lint, strict type checks, all 15 Node tests (35.5 seconds), Vite and all 6 Chrome tests (29.0 seconds). The access tests rejected eight non-reviewer roles and checked anonymous access. The HRA browser test loaded all 11 files and tested mesh picking, keyboard selection, bilateral lookup, isolation, a cutaway, source and group changes, an embedded ID discrepancy, denial on unrelated asset routes, retry after a simulated 503 and a 390-pixel viewport. Desktop, selection and mobile screenshots were inspected for rendering and layout. Source fetching was sampled separately. A full clean network download and medical validation were not performed.

## BodyParts3D intake follow-up

The [local technical intake](bodyparts3d.md) passed npm.cmd run intake on all 17 GLBs. npm.cmd run verify subsequently passed ESLint, strict type checking, 13 Node tests (34.73 seconds), Vite build and 5 Chrome tests (25.5 seconds). The new intake test used real source geometry. It exercised the reviewer session, loading all nine groups in sequence, searching both femur IDs, isolating and resetting. Student, instructor, doctor and admin sessions were denied both the technical catalog and the technical GLB route. The education file route rejected the staged hash. Local screenshots of the skeleton, selection and muscle overlay were visually inspected for rendering errors. This does not constitute anatomical review. The clinical and teaching approval counts remain zero.

## Initial commands and observed results

| Command | Result |
|---|---|
| npm.cmd run track | 338 tracker rows. The independent ID check found 208 numbered IDs including all 35 acceptance scenarios, each present once |
| npm.cmd run assets | Manifest schema generated. 0 installed, 0 rejected in the actual registry |
| npm.cmd run schema | OpenAPI generated and openapi-typescript produced packages/generated.d.ts |
| npm.cmd run format | Prettier completed |
| npm.cmd run verify | ESLint and strict TypeScript passed. All 12 then-existing service and unit tests passed, Vite built 2,346 modules, 4 Chrome tests passed in 14.4 s |
| npm.cmd run lint, npm.cmd run check and node --test tests/signed.test.ts | Passed after adding a separate test of signatures, private bookmark persistence, GLB delivery and denial |
| npm.cmd test | Final rerun passed all 13 tests in 34.17 s, including the detached grant test |
| node tools/release-check.mjs | No known generated test or lab account passwords, private key markers or prohibited browser configuration references found in the checked files. This limited inspection cannot establish security |
| npm.cmd start | Loopback returned HTTP 200 for the app, 401 for anonymous /api/v1/me and 404 for the local credential path. Navigation routes serve the React shell. API authorization follows independently |

The main JavaScript bundle was 383.43 kB, 117.76 kB gzipped. The lazy scene bundle was 642.11 kB, 160.05 kB gzipped. These are build sizes, not measured response latency or GPU performance.

## Phase evidence and limits

- **0–1.** The workspace initially contained only the specification. Login, active role, expiry, revocation, session and cross-origin denials, audit immutability and production refusal are covered in access.test.ts and gates.test.ts. Browser checks include login, student navigation, EN/Urdu direction and tablet width. Axe checked selected WCAG tags on two screens. Human accessibility assessment is outstanding.
- **2.** asset.test.ts rejects checksum, license, duplication, scale and index faults. signed.test.ts generates temporary test keys and a nonclinical package under an isolated test directory, exercises failed signatures and authenticates GLB access. browser.spec.ts verifies unavailable male/female references and separately loads a test-only triangle in WebGL2. It tests alias search, Enter selection, ray picking, three plane choices, hide, undo and reset. No anatomical correspondence can be inferred. Clinical anatomy, plane accuracy on bodies, pathological placement and LOD performance remain unverified.
- **3.** knowledge.test.ts checks independent role transition, retirement and withholding unsigned content. signed.test.ts rejects a changed explanation and another institution. No approved knowledge, translation or physiological mechanism was evaluated.
- **4.** teaching.test.ts exercises an instructor and two scoped student sessions, scene state, conflict, code join, hidden key, manual score, simulated exercise and peer denial. Browser tests cover instructor publishing, learner joining and answering, reload, fictional debrief and a class report. No meaningful attendance determination was made.
- **5.** clinical.test.ts covers duplicates, tenant and assignment denials, idempotent replay, concurrent revisions, invalid units, missing data, multiple symptoms, signatures, protected amendments, report authorization and local outbox retries. persistence.test.ts closes and reopens PostgreSQL and checks the patient row and migration count. Browser automation captures a fictional chart, checks offline notice, enters a symptom, signs and reloads. Physical device convergence remains untested.
- **6.** safety.test.ts tests arbitrary nonmedical switches, incomplete or conflicting data, unavailable protocol, unsupported scope, urgent acknowledgment metadata, malformed provider output, fabricated evidence, injected commands and timeouts. No clinical rule performance is claimed.
- **7–8.** device.test.ts checks an unbound device, staleness and duplicate rejection against a synthetic adapter. restore.test.ts checks local encrypted recovery, retained migrations and members, invalidated sessions and rejection of tampered bytes. PDF tests intercept the browser print invocation and use Chrome PDF rendering with CSS page sizing. File signature, size and selected content were checked. Printer output and long RTL pagination remain unverified.

## Artifacts

[Login](login.png), [workspace](workspace.png), [Urdu tablet](urdu.png), [unavailable atlas](atlas.png), [classroom](lesson.png), [charting](chart.png), [fictional chart PDF](chart.pdf) and [classroom PDF](classroom.pdf). All examples use fabricated inputs. Screenshots were inspected for visual hierarchy, direction and layout. No medical review occurred.

## Corrections and warnings

Initial npm resolution conflicted with TypeScript 7. The lock uses TypeScript 5.9.3. An OS lookup failed in the original tsx runner, so the final scripts use Node's native TypeScript support. Early type checks detected a boolean literal mismatch, an invalid numeric enum and a missing classroom import. These were fixed and checks rerun. Playwright teardown initially stalled under the Windows sandbox. Tests now use an in-process test server with explicit close. Vite warns about client-only directives in two lucide-react modules. Playwright reports a color environment warning. npm flagged ESLint 9 as deprecated. Reassess toolchain maintenance before release.
