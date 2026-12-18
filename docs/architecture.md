# Local development architecture

Decision 001, phase 0. Only the specification was present. Node 24.19 and npm 11.17 are installed. No AGENTS file, package manager lock, HMS configuration, approved assets, PostgreSQL service or Docker was found. Use one TypeScript workspace with Fastify so browser, API and importer can share Zod contracts. PGlite runs PostgreSQL embedded in the single API process for reproducible local use. Never open its data directory from concurrent processes. Migrate to a managed PostgreSQL instance with restricted DB roles and tested migrations before any institutional deployment. Same-origin production-style Vite bundle, React and direct Three.js lifecycle management. Local password sessions replace an unconfigured external IdP only in development.

```mermaid
flowchart LR
 Browser -->|cookie + same origin| Fastify
 Fastify --> Sessions --> PostgreSQL
 Fastify --> Catalog --> PrivateGLB
 Fastify --> Classes --> PostgreSQL
 Fastify --> Simulations --> PostgreSQL
 Fastify --> SyntheticEncounters --> PostgreSQL
 SyntheticEncounters --> Rules
 SyntheticEncounters --> SyntheticOutbox
 Fastify --> Audit --> PostgreSQL
```

The server owns authorization, revisions, timestamps and persistence. A scoped polling transport fetches authoritative versions on reconnect. No production data path, model provider, external analytics or device credentials. Manual emergency procedures always take precedence. Intended only for engineering and fictional practice. No autonomous care, monitoring, accredited instruction or real people.

## Engineering references checked

The implementation uses the documented [Node TypeScript runtime](https://nodejs.org/api/typescript.html), [Fastify validation model](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/), [Zod JSON Schema](https://zod.dev/json-schema), [PGlite API](https://pglite.dev/docs/api), [Vite](https://vite.dev/guide/), [React](https://react.dev/reference/react), [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html) and [Playwright Page API](https://playwright.dev/docs/api/class-page). The local lockfile and tests establish the versions used in this build. The [WCAG 2.2 reference](https://www.w3.org/TR/WCAG22/) is a testing target.

## Phase sequence

0 inventory and decisions → 1 identity and database → 2 mesh validation and viewport → 3 editorial and lessons → 4 classrooms and simulations → 5 synthetic documentation → 6 independent safety services → 7 adapter, localization and reports → 8 release checks. Blocked dependencies stay closed through later phases. See tracker and release matrix for evidence.
