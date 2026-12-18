# API guide

[Generated OpenAPI 3.1](openapi.json) and [generated types](../packages/generated.d.ts) come from the server route registry. Run npm run schema after changing handlers. The web UI uses shared TypeScript/Zod types. Runtime refinements such as unit compatibility and transition permissions are additional to the generated JSON schemas.

The base path is /api/v1. POST operations use JSON and X-Anatomix set to 1. Use a fresh UUID as Idempotency-Key for each new mutation. Reuse the original key and identical JSON on a retry. Keys are scoped by institution, actor and active role. Another payload with the same key conflicts. GET me checks the HttpOnly session. The other GET returns a reviewed GLB by digest. POST reads keep search criteria and identifiers out of URL query strings. This accounts for differences from illustrative REST routes in section 12.

| Group | Calls and authorization |
|---|---|
| Identity | login takes org, actor, password and optional role. logout invalidates the token. me and login return active context, resetRequired and clinical false. account/password requires current and password, checks the current password and invalidates every session on success. Temporary credentials are restricted to me, account/password and logout |
| Super Admin | POST admin/directory lists scoped accounts and departments. POST admin/accounts/create, edit, status, reset and revoke under the same prefix create accounts, set roles and signing, control availability, assign temporary credentials and end sessions. POST admin/departments creates, renames and removes empty departments. All require the active admin role. Edits must submit the current version. See the [account guide](accounts.md) |
| Atlas | anatomy/datasets returns scoped manifests with structures and typed edges. Search is local to the manifest. anatomy/files/{hash} checks current access. views and views/save are owner-scoped |
| Technical review | POST review/geometry (BodyParts3D) and POST review/hra (partial female HRA) each return the corresponding unreviewed report or null for an absent intake. Only lab reviewers may access these routes. GET review/geometry/{hash} and GET review/hra/{hash} recheck authorization, source membership, checksum and GLB constraints and audit delivery. No publication, bookmark or clinical association path is provided here |
| Editorial | library reads released revisions. review, review/draft, review/advance protect author and reviewer transitions |
| Teaching | roster, classrooms/create, classrooms, classrooms/join, classrooms/code, classrooms/state, classrooms/update, classrooms/submit, classrooms/grade and classrooms/report. Poll at 900 ms for full state instead of sockets. Instructor sends versioned changes explicitly |
| Practice | simulations, simulations/start, simulations/submit, simulations/report use separate IDs. Students need an assigned joined room to start |
| Charting | patients/search, patients, team and encounters support registration. queue, encounters/read, encounters/version, encounters/events, encounters/safety and encounters/report enforce assignment. The event type selects the validated operation. The deterministic clinical and CDS status is unavailable |
| Integration | hms/queue, hms/jobs and hms/process are restricted to doctors and local fictional data. Queue and delivery require the assigned attending |
| Audit | audit is auditor-only, last 200 events |

Invalid input returns 400, missing authentication 401, unauthorized or inaccessible resources 403, stale writes 409, rate limits 429. Server errors are generic. The API validates declared outputs before committing protected mutations. The server derives the actor from the session. A login or route name never confers authority. Login is limited to 15 attempts per minute per source. General default is 600 per minute. Collection limits are fixed, pagination is pending.
