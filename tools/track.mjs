import { readFileSync, writeFileSync } from "node:fs";
const spec = readFileSync(
  "ANATOMIX_360_MASTER_BUILD_SPEC.md",
  "utf8",
).replaceAll("\r", "");
const write = (file, body) =>
  writeFileSync("docs/" + file + ".md", body + "\n");
const rows = (start) =>
  spec
    .split(start)[1]
    .split("\n\n")[0]
    .trim()
    .split("\n")
    .filter((x) => x.startsWith("|") && !x.startsWith("|---"))
    .map((x) =>
      x
        .split("|")
        .slice(1, -1)
        .map((a) => a.trim()),
    );
const systems = rows(
  "| System | Required coverage target (expand using approved terminology inventory) |",
);
write(
  "asset-inventory",
  "# Asset and knowledge inventory\n\nNo packages are released for teaching. The [BodyParts3D](bodyparts3d.md) and [partial female HRA](hra.md) technical intakes are excluded from approved coverage. Counts below are released structures. Regional targets are unspecified pending an approved nomenclature inventory. Applicability by reference requires review. No attribution rights inferred.\n\nReference | System | Region and target | Planned | Imported | Selectable | Reviewed | Knowledge\n---|---|---|---|---|---|---|---\n" +
    ["Male", "Female"]
      .flatMap((b) =>
        systems.map(([s, t]) => [b, s, t, "Unknown", 0, 0, 0, 0].join(" | ")),
      )
      .join("\n"),
);
write(
  "clinical-hazard-log",
  "# Initial hazard register\n\nGovernance scoring method and named owners pending. All hazards are open and block affected uses. Detection column specifies evidence to collect.\n\nHazard | Mitigation | Detection | Severity | Likelihood | Proposed owner | Residual risk | Approval\n---|---|---|---|---|---|---|---\n" +
    rows("| Hazard | Required mitigation | Gate evidence |")
      .map((a, i) =>
        [
          ...a,
          "Unrated",
          "Unknown",
          [
            "Anatomy",
            "Clinical",
            "Clinical",
            "Clinical",
            "Clinical",
            "Editorial",
            "Biomedical",
            "Education",
            "Security",
            "Engineering",
            "Operations",
            "Release",
            "Education",
          ][i],
          "Unassessed",
          "Pending",
        ].join(" | "),
      )
      .join("\n"),
);
const phases = {
  AUTH: 1,
  UI: 1,
  ANAT: 2,
  KNOW: 3,
  PHYS: 3,
  PATH: 3,
  PAT: 5,
  VITAL: 5,
  SYM: 5,
  TRI: 6,
  SAFE: 6,
  CDS: 6,
  EDU: 4,
  ARCH: 1,
  DATA: 5,
  API: 1,
  INT: 7,
  SEC: 8,
  REP: 7,
  NFR: 8,
};
const refs = [
  "docs/architecture.md",
  "apps/api",
  "apps/web/Atlas.tsx + tools/import.ts",
  "apps/web/Library.tsx",
  "apps/web/Teaching.tsx",
  "apps/api/clinical.ts",
  "packages/safety.ts",
  "apps/api/adapter.ts",
  "docs/release-status.md",
];
const entries = [];
function add(id, req, p) {
  const state = assess(id, p);
  entries.push(
    [
      id,
      req.replaceAll("|", "/"),
      p,
      "Engineering",
      state[0],
      state[2] || refs[p],
      state[1] || "Pending",
      "Unassigned",
      state[3] || "See release matrix",
    ].join(" | "),
  );
}
function assess(id, p) {
  if (["AUTH-01", "AUTH-04", "SEC-01"].includes(id))
    return [
      "IN_PROGRESS",
      "tests/accounts.test.ts + tests/accounts.spec.ts + tests/access.test.ts",
      "apps/api/accounts.ts + apps/api/router.ts + apps/web/Accounts.tsx",
      "Synthetic directory, role selection and session revocation. Institutional identity and MFA pending.",
    ];
  if (["ANAT-11", "ANAT-17"].includes(id))
    return [
      "IN_PROGRESS",
      "tests/hra.spec.ts + tests/intake.spec.ts",
      "apps/web/GeometryReview.tsx + apps/web/Atlas.tsx",
      "Separate unreviewed references. No approved pairing or complete regional targets.",
    ];
  const ref = [
    "architecture.md",
    "access.test.ts + browser.spec.ts",
    "asset.test.ts + browser.spec.ts",
    "knowledge.test.ts",
    "teaching.test.ts + browser.spec.ts",
    "clinical.test.ts + browser.spec.ts",
    "safety.test.ts + gates.test.ts",
    "clinical.test.ts + device.test.ts + browser.spec.ts",
    "test-evidence.md",
  ][p];
  const code = id.startsWith("UI-")
    ? "apps/web"
    : id.startsWith("DATA-")
      ? "apps/api/migrations"
      : id.startsWith("REP-")
        ? "apps/web/Clinical.tsx + Teaching.tsx"
        : id.startsWith("SEC-")
          ? "docs/privacy-and-security.md"
          : id.startsWith("EDU-")
            ? "apps/api/education.ts + apps/web/Teaching.tsx"
            : id.startsWith("KNOW-")
              ? "apps/api/knowledge.ts"
              : id.startsWith("AT-029")
                ? "tools/backup.ts"
                : refs[p];
  const test = p === 0 || p === 8 ? "docs/" + ref : "tests/" + ref;
  const external = (note) => ["BLOCKED", "Evidence pending", code, note];
  if (id.startsWith("Decision "))
    return external("Owner decision pending. Default applies.");
  if (
    /^(Scope |Process |ANAT-18|PATH-|AT-00[4-7]|AT-009|AT-01[01]|AT-031|NFR-0[13]|KNOW-0[25]|Gate [23])/.test(
      id,
    )
  )
    return external(
      "Licensed reference assets, medical or editorial review required. Test fixture excluded.",
    );
  if (
    /^(TRI-0[234679]|TRI-10|CDS-0[359]|CDS-11|AT-017|AT-032|SAFE-02|SYM-04|VITAL-05|AUTH-07|SEC-0[268]|SEC-1[12]|DATA-08|INT-0[1456]|Gate [678])/.test(
      id,
    )
  )
    return external(
      "Institutional dependency. See clinical-validation-plan.md and release-status.md",
    );
  if (["Gate 0"].includes(id))
    return [
      "VERIFIED",
      test,
      code,
      "Local engineering scope only. No clinical or institutional validation.",
    ];
  if (
    [
      "AT-002",
      "AT-008",
      "AT-015",
      "AT-027",
      "AT-034",
      "AT-003",
      "AT-012",
      "AT-013",
      "AT-016",
      "AT-020",
      "AT-022",
      "AT-025",
      "AUTH-06",
      "DATA-03",
      "DATA-04",
      "SAFE-04",
      "ARCH-04",
      "ARCH-05",
      "API-05",
      "AT-035",
    ].includes(id)
  )
    return [
      "IMPLEMENTED_UNVERIFIED",
      test,
      code,
      "Local test evidence. Independent review pending.",
    ];
  if (["REP-03", "TRI-07"].includes(id))
    return [
      "NOT_STARTED",
      "None",
      code,
      "Upstream approval and service pending",
    ];
  return [
    "IN_PROGRESS",
    test + " (phase evidence only)",
    code,
    "Partial. See limitations and untested scope in release-status.md",
  ];
}
for (const m of spec.matchAll(/(?:^|\s)([A-Z]+)-(\d\d):? (.+)$/gm)) {
  const [, key, n, raw] = m;
  if (
    !(key in phases) ||
    key === "UI" ||
    key === "SAFE" ||
    key === "API" ||
    raw.startsWith("to ")
  )
    continue;
  if (!m[0].includes(key + "-" + n + ":") && key !== "NFR") continue;
  add(key + "-" + n, raw.replace(/ \|$/, "").trim(), phases[key]);
}
for (const m of spec.matchAll(/(UI-\d\d) (.*?)(?= UI-\d\d|\n)/g))
  if (m[2] !== "to") add(m[1], m[2], 1);
for (const m of spec.matchAll(
  /((?:API|SAFE)-\d\d): (.*?)(?= (?:API|SAFE)-\d\d:|\n)/g,
))
  add(m[1], m[2], m[1].startsWith("API") ? 1 : 6);
for (const [i, a] of rows(
  "| Route pattern (illustrative) | Screen |",
).entries())
  add("Route " + (i + 1), a.join(" — "), 1);
for (const [i, a] of rows(
  "| Method & route | Purpose and restriction |",
).entries())
  add("Endpoint " + (i + 1), a.join(" — "), 1);
for (const [i, a] of rows("| Decision | Default until approved |").entries())
  add("Decision " + (i + 1), a.join(" — "), 8);
for (const [i, a] of rows(
  "| Role | Anatomy/education | Synthetic simulations | Clinical records | Clinical sign-off | Administration |",
).entries())
  add("Role " + (i + 1), a.join(" — "), 1);
for (const [i, m] of [
  ...spec.matchAll(/^### (2\.[2-5]) (.+)\n\n(.+)$/gm),
].entries())
  add("Journey " + (i + 1), m[2] + " " + m[3], [2, 5, 4, 4][i]);
for (const [i, m] of [
  ...spec
    .split("### Required final handoff")[1]
    .split("### Final definition")[0]
    .matchAll(/^- (.+)$/gm),
].entries())
  add("Handoff " + (i + 1), m[1], 8);
for (const [id, scenario, result] of rows(
  "| Test ID | Scenario | Expected passing evidence |",
))
  add(
    id,
    scenario + " → " + result,
    [
      1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 5, 4, 4, 4,
      7, 4, 7, 8, 8, 3, 6, 8, 7, 3,
    ][Number(id.slice(3)) - 1],
  );
for (const [i, a] of systems.entries())
  add("Scope " + (i + 1), a.join(" — "), 2);
for (const [i, a] of rows(
  "| Process | Expected visual teaching interaction |",
).entries())
  add("Process " + (i + 1), a.join(" — "), 3);
for (const [i, m] of [...spec.matchAll(/^\*\*Gate:\*\* (.+)$/gm)].entries())
  add("Gate " + i, m[1], i);
for (const [i, a] of rows("| Domain | Entity | Minimum semantics |").entries())
  add(
    "Model " + (i + 1),
    a.join(" — "),
    [1, 2, 3, 3, 4, 4, 4, 5, 5, 5, 5, 6, 6, 5, 8, 8][i],
  );
for (const id of new Set(spec.match(/\b[A-Z]+-\d{2,3}\b/g)))
  if (id !== "ICD-11" && !entries.some((e) => e.startsWith(id + " | ")))
    throw Error("Missing " + id);
if (new Set(entries.map((x) => x.split(" | ")[0])).size !== entries.length)
  throw Error("Duplicate requirement");
write(
  "requirement-tracker",
  "# Requirements and acceptance evidence\n\nEach row includes its detailed acceptance conditions in the corresponding master specification section. Status applies to the whole row. Code references indicate work areas only.\n\nRequirement ID | Requirement | Phase | Owner | Status | Code/PR reference | Test/evidence | Reviewer | Blocker/notes\n---|---|---|---|---|---|---|---|---\n" +
    entries.join("\n"),
);
console.log(entries.length, "rows");
