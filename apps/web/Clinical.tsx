import { Words } from "./Words";
import type { Job } from "../api/adapter";
import type { Inventory } from "./Atlas";
import { initial } from "../../packages/atlas";
import { lazy, Suspense, useState } from "react";
import {
  codes,
  units,
  symptomFields,
  type Summary,
  type Chart,
  type Person,
  type Observation,
} from "../../packages/clinical";
import { Action, api, field, go, useLoad, useT } from "./client";
import { printReport } from "./Teaching";
const local = (date: Date | string) =>
  new Date(date).toLocaleString(
    document.documentElement.lang === "ur" ? "ur-PK" : undefined,
  );
const iso = (f: FormData, k: string) => new Date(field(f, k)).toISOString();
const now = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const label = (s: string) =>
  s[0].toUpperCase() + s.slice(1).replace(/([A-Z])/g, " $1");
function Input({
  name,
  value,
  optional = false,
}: {
  name: string;
  value?: string;
  optional?: boolean;
}) {
  return (
    <label>
      <Words text={name} fallback={label(name)} />
      <input required={!optional} name={name} defaultValue={value} />
    </label>
  );
}
function Select({ name, items }: { name: string; items: readonly string[] }) {
  return (
    <label>
      <Words text={name} fallback={label(name)} />
      <select name={name}>
        {items.map((x) => (
          <option key={x} value={x}>
            <Words text={x} />
          </option>
        ))}
      </select>
    </label>
  );
}
export function Clinical({ role, path }: { role: string; path: string }) {
  const id = path.split("/")[3],
    t = useT();
  return (
    <>
      <div className="danger">
        {t(
          "Fictional documentation practice only. For emergencies use local procedures immediately, including during downtime.",
          "صرف فرضی تربیت۔ ہنگامی صورت میں فوری طور پر مقامی طریقۂ کار استعمال کریں۔",
        )}
      </div>
      {id && role !== "reception" ? (
        <RecordView id={id} role={role} />
      ) : (
        <>
          <Registration reception={role === "reception"} />
          {role !== "reception" && <Queue />}
        </>
      )}
    </>
  );
}
function Queue() {
  const q = useLoad<Summary[]>("queue", {}, 1700);
  return (
    <>
      <h2>
        <Words text="Assigned encounters" />
      </h2>
      {q.notice}
      {!q.data?.length && (
        <p>
          <Words text="No assigned encounters" />
        </p>
      )}
      <div className="cards">
        {q.data?.map((x) => (
          <button
            key={x.id}
            className="card"
            onClick={() => go("/clinical/encounters/" + x.id)}
          >
            <span className="badge">{x.status}</span>
            <strong>
              E{x.display_id} · {x.displayName}
            </strong>
            <p>{x.complaint}</p>
            <small>
              v{x.version} · {local(x.updated)}
            </small>
          </button>
        ))}
      </div>
    </>
  );
}
function Registration({ reception }: { reception: boolean }) {
  const [matches, set] = useState<Person[]>(),
    [p, select] = useState<Person>(),
    team = useLoad<{ username: string; doctor: boolean }[]>("team"),
    [created, receipt] = useState(false);
  return (
    <>
      <div className="grid">
        <article>
          <h3>
            <Words text="Find fictional patient" />
          </h3>
          <Action
            label="Search"
            success="Search complete"
            reset={false}
            submit={async (f) => {
              set(await api("patients/search", { query: field(f, "query") }));
            }}
          >
            <label>
              Name or number
              <input name="query" required minLength={2} />
            </label>
          </Action>
          {matches?.length === 0 && (
            <p>
              <Words text="No matching records" />
            </p>
          )}
          {matches?.map((x) => (
            <button key={x.id} onClick={() => select(x)}>
              P{x.display_id} · {x.demographics.displayName} ·{" "}
              {x.demographics.birthDate ||
                x.demographics.estimatedAge ||
                "Age unknown"}
            </button>
          ))}
          <details>
            <summary>
              <Words text="Register fictional patient" />
            </summary>
            <Action
              label="Register"
              submit={async (f, k) => {
                const d = Object.fromEntries(
                  [...f].filter(
                    ([key, value]) =>
                      value && !["reviewed", "estimatedAge"].includes(key),
                  ),
                );
                const x = await api<Person>(
                  "patients",
                  {
                    demographics: {
                      ...d,
                      fictional: true,
                      estimatedAge: field(f, "estimatedAge")
                        ? Number(field(f, "estimatedAge"))
                        : undefined,
                    },
                    duplicateReviewed: f.has("reviewed"),
                  },
                  k,
                );
                select(x);
                receipt(false);
              }}
            >
              <div className="fields">
                <Input name="displayName" />
                <label>
                  Birth date
                  <input type="date" name="birthDate" />
                </label>
                <label>
                  Or estimated age
                  <input type="number" min={0} name="estimatedAge" />
                </label>
                <Input name="sex" value="unknown" />
                <Select
                  name="consent"
                  items={["unknown", "granted", "declined"]}
                />
                {["contact", "emergencyContact", "communication"].map((x) => (
                  <Input key={x} name={x} optional />
                ))}
              </div>
              <label>
                <input type="checkbox" name="reviewed" /> Potential duplicates
                reviewed. Create separate record.
              </label>
            </Action>
          </details>
        </article>
        <article>
          <h3>
            <Words text="Create encounter" />
          </h3>
          {team.notice}
          {created && <p>Registered and assigned</p>}
          {!p ? (
            <p>
              <Words text="Select or register a fictional patient." />
            </p>
          ) : (
            <Action
              key={p.id}
              label="Create encounter"
              submit={async (f, k) => {
                const r = await api<{ id: string }>(
                  "encounters",
                  {
                    patient: p.id,
                    location: field(f, "location"),
                    arrival: iso(f, "arrival"),
                    complaint: field(f, "complaint"),
                    attending: field(f, "attending"),
                    kind: field(f, "kind"),
                    team: f.getAll("team"),
                    identityConfirmed: f.has("confirmed"),
                  },
                  k,
                );
                if (!reception) go("/clinical/encounters/" + r.id);
                else {
                  receipt(true);
                  select(undefined);
                }
              }}
            >
              <strong>
                P{p.display_id} · {p.demographics.displayName}
              </strong>
              <div className="fields">
                <Input name="location" />
                <Input name="kind" />
                <Input name="complaint" />
                <label>
                  Arrival
                  <input
                    required
                    type="datetime-local"
                    name="arrival"
                    defaultValue={now()}
                  />
                </label>
                <Select
                  name="attending"
                  items={
                    team.data?.filter((x) => x.doctor).map((x) => x.username) ||
                    []
                  }
                />
              </div>
              <div className="row">
                Additional team
                {team.data?.map((x) => (
                  <label key={x.username}>
                    <input type="checkbox" name="team" value={x.username} />{" "}
                    {x.username}
                  </label>
                ))}
              </div>
              <label>
                <input required name="confirmed" type="checkbox" /> I verified
                this fictional identity
              </label>
            </Action>
          )}
        </article>
      </div>
    </>
  );
}
type Save = (
  data: object,
  key?: ReturnType<typeof crypto.randomUUID>,
) => Promise<void>;
function Vitals({ save }: { save: Save }) {
  const [concept, choose] = useState<Observation["concept"]>("pulse"),
    [quality, set] = useState("recorded");
  return (
    <Action
      label="Record observation"
      reset={false}
      submit={(f, k) =>
        save(
          {
            type: "observation",
            concept,
            source: "manual",
            measuredAt: iso(f, "measuredAt"),
            unit: field(f, "unit"),
            quality,
            method: field(f, "method"),
            context: field(f, "context"),
            caveat: field(f, "caveat") || undefined,
            ...(quality === "absent"
              ? { absent: field(f, "absent") }
              : {
                  value:
                    concept === "AVPU"
                      ? field(f, "value")
                      : Number(field(f, "value")),
                }),
          },
          k,
        )
      }
    >
      <div className="fields">
        <label>
          Concept
          <select
            value={concept}
            onChange={(e) => choose(e.target.value as typeof concept)}
          >
            {codes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Quality
          <select value={quality} onChange={(e) => set(e.target.value)}>
            {["recorded", "absent", "invalid", "unverified"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {quality === "absent" ? (
          <Select
            name="absent"
            items={["unknown", "not_measured", "declined", "unavailable"]}
          />
        ) : concept === "AVPU" ? (
          <Select name="value" items={["A", "V", "P", "U"]} />
        ) : (
          <label>
            Value
            <input
              key={concept}
              type="number"
              step="any"
              name="value"
              required
            />
          </label>
        )}
        <Select key={concept} name="unit" items={units[concept]} />
        <label>
          Measured at
          <input
            type="datetime-local"
            name="measuredAt"
            required
            defaultValue={now()}
          />
        </label>
        <Input name="method" />
        <Input name="context" />
        <Input name="caveat" optional />
      </div>
    </Action>
  );
}
const Reference = lazy(() => import("./Scene"));
function MapSymptom({ save }: { save: Save }) {
  const inv = useLoad<Inventory>("anatomy/datasets"),
    [hash, choose] = useState(""),
    [selected, pick] = useState(""),
    [focus, frame] = useState(0);
  const datasets = inv.data?.datasets.filter((d) => !d.pathologyOf) || [],
    d = datasets.find((d) => d.sha256 === hash);
  const [camera, move] = useState(
    initial({ variant: "adult_male_reference", datasetVersion: "none" }).camera,
  );
  function select(id: string) {
    pick(id);
    frame((x) => x + 1);
  }
  return (
    <details>
      <summary>
        <Words text="Map symptom" />
      </summary>
      <p>
        Generic reference only. Location alone cannot establish a diagnosis.
        Referred symptoms and overlapping anatomy are possible.
      </p>
      {inv.notice}
      {datasets.length ? (
        <label>
          Reference
          <select
            value={hash}
            onChange={(e) => {
              choose(e.target.value);
              pick("");
            }}
          >
            <option value="">Reported location only</option>
            {datasets.map((d) => (
              <option key={d.sha256} value={d.sha256}>
                {d.variant} · {d.datasetVersion}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>
          <Words text="Reference dataset unavailable. Use reported location." />
        </p>
      )}
      {d && (
        <>
          <Suspense fallback="Loading reference…">
            <Reference
              v={{ ...initial(d), selected, camera }}
              focus={focus}
              d={d}
              pick={(ids) => select(ids[0])}
              update={(v) => move(v.camera)}
            />
          </Suspense>
          <label>
            Reference structure
            <select value={selected} onChange={(e) => select(e.target.value)}>
              <option value="">No precise mapping</option>
              {d.structures.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.canonicalName} · {s.laterality}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <Action
        label="Confirm symptom"
        submit={async (f, k) => {
          await save(
            {
              type: "symptom",
              ...(d && selected
                ? {
                    precision: "reference_structure",
                    dataset: d.datasetVersion,
                    variant: d.variant,
                    structure: selected,
                  }
                : { precision: "reported_general_location" }),
              ...Object.fromEntries(f),
            },
            k,
          );
          pick("");
        }}
      >
        <div className="fields">
          {symptomFields.map((x, i) => (
            <Input key={x} name={x} value={i > 1 ? "unknown" : undefined} />
          ))}
          <Select
            name="laterality"
            items={[
              "unknown",
              "left",
              "right",
              "bilateral",
              "midline",
              "not_applicable",
            ]}
          />
        </div>
        <label>
          <input type="checkbox" required /> Confirm subjective history and
          selected location
        </label>
      </Action>
    </details>
  );
}
function Forms({ save, role }: { save: Save; role: string }) {
  return (
    <>
      <details>
        <summary>
          <Words text="Vital signs · manual entry" />
        </summary>
        <Vitals save={save} />
      </details>
      <MapSymptom save={save} />
      <details>
        <summary>
          <Words text="History, examination & notes" />
        </summary>
        <Action
          label="Record entry"
          submit={(f, k) => save(Object.fromEntries(f), k)}
        >
          <Select
            name="type"
            items={[
              "history",
              "allergy",
              "medication",
              "family",
              "surgery",
              "chronic",
              "pregnancy",
              "finding",
              "test",
              "hypothesis",
              "nursing",
              ...(role === "doctor" ? ["management"] : []),
            ]}
          />
          <Select
            name="certainty"
            items={[
              "not_assessed",
              "reported",
              "observed",
              "unknown",
              "declined",
              "no",
            ]}
          />
          <Input name="source" />
          <Input name="text" />
        </Action>
      </details>
      {role === "nurse" && (
        <details>
          <summary>
            <Words text="Sign nursing documentation" />
          </summary>
          <Action
            label="Sign nursing note"
            submit={(f, k) =>
              save(
                {
                  type: "nursing_sign",
                  text: field(f, "text"),
                  confirmed: true,
                },
                k,
              )
            }
          >
            <Input name="text" />
            <label>
              <input type="checkbox" required /> Confirm nursing signature
            </label>
          </Action>
        </details>
      )}
      <Action
        label="Record protocol unavailability"
        submit={(_, k) => save({ type: "triage", result: "unavailable" }, k)}
      />
    </>
  );
}
function lines(e: Chart["events"][number]) {
  return [
    local(e.at) +
      " · " +
      e.actor +
      " / " +
      e.role +
      " · v" +
      e.revision +
      " · " +
      e.payload.type,
    ...Object.entries(e.payload)
      .filter(([k]) => k !== "type")
      .map(
        ([k, v]) => k + " = " + (typeof v === "object" ? JSON.stringify(v) : v),
      ),
  ];
}
function Trend({ chart }: { chart: Chart }) {
  const [key, set] = useState("pulse");
  const obs = chart.events
    .flatMap((e) =>
      e.payload.type === "observation" && e.payload.concept === key
        ? [e.payload]
        : [],
    )
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
  return (
    <details>
      <summary>
        Observation history · manual · freshness policy unavailable
      </summary>
      <select
        aria-label="Trend"
        value={key}
        onChange={(e) => set(e.target.value)}
      >
        {codes.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      {!obs.length && (
        <p>
          <Words text="No recorded observations" />
        </p>
      )}
      {[...new Set(obs.map((x) => x.unit))].map((unit) => {
        const group = obs.filter((o) => o.unit === unit),
          values = group.flatMap((o) =>
            typeof o.value === "number" && o.quality === "recorded"
              ? [o.value]
              : [],
          ),
          min = Math.min(...values),
          max = Math.max(...values),
          start = Date.parse(group[0].measuredAt),
          duration = Date.parse(group.at(-1)!.measuredAt) - start;
        return (
          <div key={unit}>
            <strong>{unit}</strong>
            {values.length > 0 && (
              <svg
                viewBox="0 0 340 115"
                role="img"
                aria-label={"Recorded " + key + " by time"}
              >
                {group.map((x, i) =>
                  x.quality === "recorded" && typeof x.value === "number" ? (
                    <circle
                      key={i}
                      cx={
                        12 +
                        (315 * (Date.parse(x.measuredAt) - start)) /
                          (duration || 1)
                      }
                      cy={100 - (85 * (x.value - min)) / (max - min || 1)}
                      r="4"
                      fill="var(--sea)"
                    />
                  ) : null,
                )}
              </svg>
            )}
            {group.map((x, i) => (
              <p key={i}>
                {local(x.measuredAt)} · {x.quality} · {x.value ?? x.absent}{" "}
                {unit} · {x.source}
              </p>
            ))}
          </div>
        );
      })}
    </details>
  );
}
function Outbox({ chart: c }: { chart: Chart }) {
  const jobs = useLoad<Job[]>("hms/jobs", { id: c.id });
  return (
    <details>
      <summary>
        <Words text="Synthetic HMS queue" />
      </summary>
      <p>Local delivery only. No external transmission.</p>
      {jobs.notice}
      <Action
        label="Queue signed snapshot"
        submit={async (_, k) => {
          await api("hms/queue", { id: c.id, version: c.version }, k);
          jobs.refresh();
        }}
      />
      {jobs.data?.map((j) => (
        <article key={j.job}>
          <strong>
            v{j.version} · {j.status} · {j.attempts} attempts
          </strong>
          {["pending", "failed"].includes(j.status) && (
            <div className="row">
              {["deliver", "simulate_failure", "revoke"].map((action) => (
                <Action
                  key={action}
                  label={action.replace("_", " ")}
                  submit={async (_, k) => {
                    await api(
                      "hms/process",
                      { id: c.id, job: j.job, action },
                      k,
                    );
                    jobs.refresh();
                  }}
                />
              ))}
            </div>
          )}
        </article>
      ))}
    </details>
  );
}
function RecordView({ id, role }: { id: string; role: string }) {
  const state = useLoad<Chart>("encounters/read", { id }),
    poll = useLoad<{ version: number }>("encounters/version", { id }, 1250),
    c = state.data,
    t = useT(),
    [known, ack] = useState(0);
  if (!c) return state.notice;
  const stale =
    !!poll.error ||
    !!state.error ||
    Math.max(known, poll.data?.version || 0) > c.version;
  const save: Save = async (payload, k) => {
    const x = await api<{ version: number }>(
      "encounters/events",
      { id, version: c.version, payload },
      k,
    );
    ack(x.version);
    state.refresh();
  };
  const reviewed = ["REVIEWED", "CLOSED"].includes(c.status);
  return (
    <>
      <div className="row">
        <button onClick={() => go("/clinical")}>
          <Words text="Queue" />
        </button>
        <span className="badge">
          {c.status} · v{c.version}
        </span>
        <small>Last update {local(c.updated)}</small>
        <button
          onClick={() => {
            state.refresh();
            poll.refresh();
          }}
        >
          Refresh record
        </button>
      </div>
      {state.notice}
      {poll.notice}
      {stale && (
        <div role="alert">
          Record stale. Refresh and reconcile any drafts before saving.
        </div>
      )}
      <h2>
        {c.displayName} · P{c.person.display_id} / E{c.display_id}
      </h2>
      <p>
        {c.complaint} · {c.location} · {local(c.arrival)} · {c.team.join(", ")}
      </p>
      <div className="danger">
        {t(
          "Clinical triage protocol unavailable — use local clinical workflow",
          "طبی ترجیح کا پروٹوکول دستیاب نہیں۔ مقامی طریقۂ کار اپنائیں۔",
        )}
        <br />
        {t(
          "AI unavailable · Manual review required",
          "مصنوعی ذہانت دستیاب نہیں۔ طبی جائزہ ضروری ہے۔",
        )}
      </div>
      <div className="grid">
        <section>
          <h3>
            <Words text="Assessment" />
          </h3>
          <fieldset disabled={stale}>
            {c.status === "OPEN" && (
              <Action
                label="Start assessment"
                submit={(_, k) =>
                  save({ type: "transition", to: "ASSESSING" }, k)
                }
              />
            )}
            {!reviewed && c.status !== "OPEN" && (
              <Forms save={save} role={role} />
            )}
            {c.status === "ASSESSING" && (
              <Action
                label="Request doctor review"
                submit={(_, k) =>
                  save({ type: "transition", to: "AWAITING_REVIEW" }, k)
                }
              />
            )}
            {c.status === "AWAITING_REVIEW" && role === "doctor" && (
              <article>
                <h3>Attending review · {c.attending}</h3>
                <Action
                  key={c.version}
                  label="Sign fictional record"
                  submit={(f, k) =>
                    save(
                      {
                        type: "sign",
                        diagnosis: field(f, "diagnosis"),
                        management: field(f, "management"),
                        confirmed: true,
                      },
                      k,
                    )
                  }
                >
                  <Input name="diagnosis" />
                  <Input name="management" />
                  <label>
                    <input type="checkbox" required /> I reviewed version{" "}
                    {c.version} independently and confirm my signature
                  </label>
                </Action>
              </article>
            )}
            {reviewed && (
              <>
                {role === "doctor" && <Outbox chart={c} />}
                <Action
                  label="Print signed assessment"
                  success="Report prepared. Check print destination."
                  submit={async () => {
                    const r = await api<Chart>("encounters/report", { id });
                    printReport(
                      "Fictional assessment · " +
                        r.displayName +
                        " · P" +
                        r.person.display_id +
                        " / E" +
                        r.display_id,
                      [
                        r.status + " v" + r.version + " · " + r.attending,
                        r.complaint + " · " + local(r.arrival),
                        "Protocol unavailable · Generic locations only",
                        ...r.events.flatMap(lines),
                      ],
                    );
                  }}
                />
                {role === "doctor" && c.status === "REVIEWED" && (
                  <Action
                    label="Close documentation"
                    submit={(_, k) =>
                      save({ type: "transition", to: "CLOSED" }, k)
                    }
                  >
                    <label>
                      <input required type="checkbox" /> Confirm closure. No
                      discharge decision.
                    </label>
                  </Action>
                )}
              </>
            )}
          </fieldset>
        </section>
        <section>
          <h3>
            <Words text="Timeline" />
          </h3>
          <Trend chart={c} />
          {!c.events.length && <p>No observations recorded.</p>}
          {c.events
            .slice()
            .reverse()
            .map((e) => (
              <article key={e.id}>
                <span className="badge">{e.payload.type}</span>
                <p>{lines(e).join(" · ")}</p>
                {role === e.role && e.payload.type !== "transition" && (
                  <details>
                    <summary>
                      <Words text="Append correction" />
                    </summary>
                    <Action
                      label="Sign amendment"
                      submit={(f, k) =>
                        save(
                          {
                            type: "amendment",
                            prior: e.id,
                            reason: field(f, "reason"),
                            correction: field(f, "correction"),
                            confirmed: true,
                          },
                          k,
                        )
                      }
                    >
                      <Input name="reason" />
                      <Input name="correction" />
                      <label>
                        <input type="checkbox" required /> Confirm amendment to
                        v{e.revision}
                      </label>
                    </Action>
                  </details>
                )}
              </article>
            ))}
        </section>
      </div>
    </>
  );
}
