# Initial hazard register

Governance scoring method and named owners pending. All hazards are open and block affected uses. Detection column specifies evidence to collect.

Hazard | Mitigation | Detection | Severity | Likelihood | Proposed owner | Residual risk | Approval
---|---|---|---|---|---|---|---
Inaccurate model or mislabeled structure | Asset license, geometry and terminology review; catalog coverage | Reviewer approvals and selection tests | Unrated | Unknown | Anatomy | Unassessed | Pending
Patient misidentification | Identity confirmation, encounter scoping, deduplication, no automatic merges | Access + record tests | Unrated | Unknown | Clinical | Unassessed | Pending
False normal readings | Missingness, provenance, stale/invalid statuses, no synthesized clinical data | Observation tests | Unrated | Unknown | Clinical | Unassessed | Pending
Missed urgent assessment | Approved deterministic rules; incomplete status; local backup workflow | Clinical rule cases and downtime drill | Unrated | Unknown | Clinical | Unassessed | Pending
Automation bias or wrong differential | Evidence, uncertainty, contradictions, review; no autonomous diagnosis | Clinician-led assessments | Unrated | Unknown | Clinical | Unassessed | Pending
Harmful or stale treatment content | Approved, versioned sources and review dates; no autonomous prescribing | Content review records | Unrated | Unknown | Editorial | Unassessed | Pending
Wrong patient/device association | Authorized association, source checks, timestamps, validation | Device integration validation | Unrated | Unknown | Biomedical | Unassessed | Pending
Deceptive simulation | Separate environment/namespace, banners, no clinical export | Mode isolation tests | Unrated | Unknown | Education | Unassessed | Pending
Data disclosure | Least privilege, encryption, authorized vendor controls, log redaction | Security and privacy review | Unrated | Unknown | Security | Unassessed | Pending
Concurrent overwrites | Version checks and append-only amendments | Multi-client integration tests | Unrated | Unknown | Engineering | Unassessed | Pending
Unavailable service | Safe degraded status, manual downtime process, restore tests | Operational drills | Unrated | Unknown | Operations | Unassessed | Pending
Unapproved model or rule update | Version pinning, release gates, change control, rollback | Release checklist | Unrated | Unknown | Release | Unassessed | Pending
Overstated educational replacement | Explicit scope and institutional curriculum approval | Educator sign-off | Unrated | Unknown | Education | Unassessed | Pending
