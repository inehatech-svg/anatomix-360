import { initial } from "../../packages/atlas";
import { lazy, Suspense, useState, useEffect } from "react";
import { states, type Revision } from "../../packages/knowledge";
import { Action, api, field, useLoad, useT } from "./client";
import type { Inventory } from "./Atlas";
const Scene = lazy(() => import("./Scene"));
function Player({ r }: { r: Revision }) {
  const [isolate, solo] = useState(true),
    [camera, move] = useState(
      initial({ variant: "adult_male_reference", datasetVersion: "none" })
        .camera,
    );
  const [i, step] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [loop, repeat] = useState(false);
  const inv = useLoad<Inventory>("anatomy/datasets"),
    steps = r.record.steps;
  const d = inv.data?.datasets.find(
    (d) =>
      d.datasetVersion === r.record.dataset &&
      steps.every((s) => d.structures.some((a) => a.id === s.structure)),
  );
  useEffect(() => {
    if (playing) {
      const timer = setTimeout(() => {
        if (i < steps.length - 1) step(i + 1);
        else if (loop) step(0);
        else play(false);
      }, 2000 / speed);
      return () => clearTimeout(timer);
    }
  }, [playing, i, speed, loop, steps.length]);
  if (!d || !steps.length) return <p>Illustrative animation unavailable</p>;
  return (
    <div>
      <Suspense fallback="Loading reference…">
        <Scene
          d={d}
          v={{
            ...initial(d),
            camera,
            selected: steps[i].structure,
            isolated: isolate ? steps.map((s) => s.structure) : [],
            dim: true,
          }}
          update={(v) => move(v.camera)}
          focus={0}
          pick={(ids) => {
            const phase = steps.findIndex((s) => s.structure === ids[0]);
            if (phase >= 0) step(phase);
          }}
        />
      </Suspense>
      <button aria-pressed={isolate} onClick={() => solo(!isolate)}>
        Isolate participants
      </button>
      <strong>Illustrative sequence · {steps[i].structure}</strong>
      <p>{steps[i].caption}</p>
      <input
        aria-label="Time"
        type="range"
        min="0"
        max={steps.length - 1}
        value={i}
        onChange={(e) => step(+e.target.value)}
      />
      <div className="row">
        <button onClick={() => play(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
        <button onClick={() => step(0)}>Restart</button>
        <button onClick={() => repeat(!loop)} aria-pressed={loop}>
          Loop
        </button>
        <button onClick={() => rate(speed === 2 ? 0.5 : speed * 2)}>
          {speed}×
        </button>
      </div>
      {steps.map((s, j) => (
        <button key={j} onClick={() => step(j)}>
          {s.caption}
        </button>
      ))}
    </div>
  );
}
export function Library({
  role,
  review = false,
  structure,
  dataset,
}: {
  role?: string;
  review?: boolean;
  structure?: string;
  dataset?: string;
}) {
  const items = useLoad<Revision[]>(review ? "review" : "library"),
    t = useT(),
    [prior, edit] = useState<Revision>(),
    [filter, level] = useState("");
  const list = items.data?.filter(
    (r) =>
      (!structure ||
        (r.record.dataset === dataset &&
          r.record.structures.includes(structure))) &&
      (!filter || r.record.level === filter),
  );
  const a = prior?.record;
  return (
    <>
      {!structure && (
        <h2>
          {review
            ? t("Editorial review", "مواد کا جائزہ")
            : t("Learning library", "کتب خانہ")}
        </h2>
      )}
      {review && (
        <p className="danger">
          {t(
            "Editorial sandbox. Publishing here requires a separate signed approval for learner access.",
            "صرف مشق۔ طبی منظوری موجود نہیں۔",
          )}
        </p>
      )}
      {review && role === "instructor" && (
        <details open={!!prior}>
          <summary>{prior ? "Revise " + a?.title : "Author a draft"}</summary>
          <Action
            key={prior?.id}
            label="Save new revision"
            submit={async (f, k) => {
              const val = (n: string) => field(f, n);
              await api(
                "review/draft",
                {
                  previous: prior?.id,
                  record: {
                    title: val("title"),
                    kind: val("kind"),
                    language: val("language"),
                    level: val("level"),
                    text: val("text"),
                    limitations: val("limitations"),
                    structures: val("structures")
                      .split(/[, ]+/)
                      .filter(Boolean),
                    dataset: val("dataset") || undefined,
                    steps: val("steps")
                      .split("\n")
                      .filter(Boolean)
                      .map((s) => ({
                        structure: s.split("|")[0].trim(),
                        caption: s.split("|")[1]?.trim(),
                      })),
                    source: {
                      title: val("source"),
                      edition: val("edition"),
                      location: val("location"),
                      published: val("published"),
                      accessed: val("accessed"),
                    },
                  },
                },
                k,
              );
              edit(undefined);
              items.refresh();
            }}
          >
            <div className="fields">
              {Object.entries({
                kind: ["anatomy", "physiology", "pathology"],
                language: ["en", "ur"],
                level: ["introductory", "student", "advanced"],
              }).map(([k, opts]) => (
                <label key={k}>
                  {k}
                  <select name={k} defaultValue={a?.[k as "kind"]}>
                    {opts.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              ))}
              {Object.entries({
                title: a?.title,
                dataset: a?.dataset,
                structures: a?.structures.join(", "),
                source: a?.source.title,
                edition: a?.source.edition,
                location: a?.source.location,
                published: a?.source.published,
                accessed: a?.source.accessed,
              }).map(([k, x]) => (
                <label key={k}>
                  {k}
                  <input
                    name={k}
                    type={
                      ["published", "accessed"].includes(k) ? "date" : "text"
                    }
                    defaultValue={x}
                    required={!["dataset", "structures"].includes(k)}
                  />
                </label>
              ))}
            </div>
            <label>
              Source-backed explanation
              <textarea name="text" required defaultValue={a?.text} />
            </label>
            <label>
              Applicability and limitations
              <textarea
                name="limitations"
                required
                defaultValue={a?.limitations}
              />
            </label>
            <label>
              Steps, one structure ID | caption per line
              <textarea
                name="steps"
                defaultValue={a?.steps
                  .map((s) => s.structure + "|" + s.caption)
                  .join("\n")}
              />
            </label>
          </Action>
        </details>
      )}
      {items.notice}
      {!review && (
        <select
          aria-label="Learner level"
          onChange={(e) => level(e.target.value)}
        >
          <option value="">All levels</option>
          {["introductory", "student", "advanced"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      {list?.length === 0 && (
        <article>
          {t(
            "Content not reviewed / unavailable",
            "مواد کا جائزہ نہیں ہوا یا دستیاب نہیں",
          )}
        </article>
      )}
      {list?.map((r) => (
        <article key={r.id}>
          <span className="badge">
            {r.state} · {r.record.kind} · {r.record.level}
          </span>
          <h3>{r.record.title}</h3>
          <p dir="auto">{r.record.text}</p>
          <p>{r.record.limitations}</p>
          {r.record.kind === "pathology" && (
            <p>Educational reference only · Comparison assets unavailable</p>
          )}
          <small>
            {Object.values(r.record.source).join(" · ")} · {r.reviewer}{" "}
            {r.reviewed && new Date(r.reviewed).toLocaleDateString()} · {r.id}
          </small>
          {r.fingerprint && <p>SHA-256 · {r.fingerprint}</p>}
          {r.medicalReviewer && (
            <p>
              Medical review · {r.medicalReviewer} · Expires {r.approvedUntil}
            </p>
          )}
          {r.record.kind === "physiology" && r.state === "published" && (
            <Player r={r} />
          )}
          {review && role === "instructor" && (
            <button
              onClick={() => {
                edit(r);
                window.scrollTo(0, 0);
              }}
            >
              Revise
            </button>
          )}
          {review &&
            r.state !== "retired" &&
            (role === "instructor"
              ? r.state === "draft"
              : r.state !== "draft") && (
              <Action
                label={"Move to " + states[states.indexOf(r.state) + 1]}
                submit={async (_, k) => {
                  await api("review/advance", { id: r.id, state: r.state }, k);
                  items.refresh();
                }}
              />
            )}
        </article>
      ))}
    </>
  );
}
