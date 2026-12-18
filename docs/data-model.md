# Persistence and data ownership

See [migrations](../apps/api/migrations) and [Zod payloads](../packages) together for the storage and validation contracts. Each migration records its version in the same transaction. Database ownership stays with a single server. No browser database is used.

```mermaid
erDiagram
  institution ||--o{ member : contains
  institution ||--o{ department : contains
  department o|--o{ member : groups
  member ||--o{ session : uses
  member ||--o{ receipt : deduplicates
  member ||--o{ bookmark : owns
  member ||--o{ revision : creates
  member ||--o{ classroom : presents
  classroom ||--o{ participant : authorizes
  classroom ||--o{ teaching_event : records
  classroom o|--o{ practice : assigns
  patient ||--o{ encounter : has
  encounter ||--o{ assignment : delegates
  assignment ||--o{ chart_event : writes
  assignment ||--o{ outbox : queues
  outbox ||--o| synthetic_hms : delivers
  institution ||--o{ audit : scopes
```

1. Identity uses institution plus username. Scrypt digests, hashed session tokens, active role and expiry are server-side. Migration 007 adds versioned departments, member version, display name, optional department, enabled status and forced password replacement. It retains existing password hashes and invalidates prior admin sessions. A composite foreign key enforces department ownership. Password-bearing request receipts use separately salted scrypt digests. Audit and chart triggers prohibit ordinary updates and deletion. Database owners could still alter these controls.
2. Geometry is authoritative in signed immutable offline packages. Catalog indexing is in memory. A bookmark stores a view snapshot, including dataset version, variant, camera, layer history, clip and annotations.
3. Editorial revisions store structured JSON, provenance, reviewer and previous revision. Only the state and review decision are changed in place. External grants are separately verified on library reads.
4. Classrooms store session-specific questions and secret keys. Participation and submission share one row per learner per session. State history is sequence-numbered. Practice has separate IDs, authors and assessment payloads. No clinical foreign keys enter these domains.
5. Fictional identity and visits are separate. Composite institution keys bind assigned members, patients, encounters and events. Clinical writes lock the assigned row, verify the submitted version, append the event and advance the version. An amendment references the prior event, retaining original data. Display numbers and UUIDs have distinct purposes.
6. Each outbox job is unique for the organization, encounter and version. Processing checks the current version and inserts at most one local receiver row. No background transfer runs.

Governance, institutional content registry, terminology services, approved case suites and devices are not operational database services. Domain tables use the same local database role. Independent production credentials and storage policy remain required.
