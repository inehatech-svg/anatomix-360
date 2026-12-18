# Integration boundaries

No Ibn-e-Zaman HMS source, external identity configuration, owner-approved endpoints, clinical rule repository, AI contract or medical device interface was present. No traffic to a hospital service is implemented. Do not give this build production credentials.

| Local source | Synthetic destination | Direction |
|---|---|---|
| Patient UUID and fictional display name | externalPatient with synthetic prefix and subject | Outbound to local table only |
| Encounter UUID, arrival and signed version | externalVisit, arrival, version | Outbound |
| Event UUID, author, entered time, typed payload | events with ref, author, time and data | Outbound |

The local-only receiver uses a unique job key. A doctor queues a reviewed version, can intentionally simulate failed delivery, retry, or revoke a pending request. Changes before delivery cause conflict. Review changes and queue a fresh reviewed version. Confirmed rows represent the simulated receiver only. Historical revisions are retained. No patient import, institution-approved mapping or external reconciliation path is available.

DeviceAdapter accepts no real transport. The capture function validates an authenticated source against an allowlist, checks association, deduplicates in memory and reports stale or unvalidated input. It never writes chart readings. Require device-specific approved unit maps, persistent deduplication, cryptographic identity, clock handling, failover, operator training and separate safety tests before connection.

The optional provider interface accepts allowlisted identifiers only. It is unconfigured. There are no medical thresholds, rule packs, model credentials, evidence collections or automatic orders. The simulated switch fixture is restricted to tests. The clinical gate passes no rule pack and no provider. Provider validation checks structure and referenced identifiers. Clinical truth and coverage require separate review.

For a future interface, approve source-of-truth ownership, identity matching, roles, fields, consent, direction, version, retry policy, revocation, staging and rollback before transferring data. Select applicable profiles against the [HL7 FHIR reference](https://hl7.org/fhir/) and validate terminology licenses in the intended jurisdiction. DICOM, SNOMED CT, LOINC, ICD-11 and Terminologia Anatomica are unimplemented. No standards conformance is asserted.