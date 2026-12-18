import { Words } from "./Words";
import { useState } from "react";
import {
  elapsed,
  trajectory,
  type Room,
  type Practice,
} from "../../packages/education";
import { Wave, Action, field, go, api, useLoad, useT } from "./client";
import { Atlas } from "./Atlas";
import type { View } from "../../packages/atlas";
export function Teaching({ role, path }: { role: string; path: string }) {
  const teacher = role === "instructor",
    id = path.split("/")[2];
  if (path.startsWith("/simulation"))
    return <Simulation student={role === "student"} />;
  return id ? (
    <Class key={id} id={id} teacher={teacher} />
  ) : (
    <Directory teacher={teacher} />
  );
}
function Directory({ teacher }: { teacher: boolean }) {
  const rooms = useLoad<
      {
        id: string;
        title: string;
        joined: boolean;
        scheduled: string;
        ended: boolean;
      }[]
    >("classrooms", {}, 5000),
    t = useT();
  return (
    <>
      <h2>{t("Classroom", "کمرہ جماعت")}</h2>
      {teacher && <NewLesson />}
      {rooms.notice}
      {!rooms.data?.length && (
        <p>{t("No assigned sessions.", "کوئی کلاس تفویض نہیں ہوئی۔")}</p>
      )}
      <div className="cards">
        {rooms.data?.map((r) => (
          <article key={r.id}>
            <span className="badge">{r.ended ? "Closed" : "Scheduled"}</span>
            <h3>{r.title}</h3>
            <p>{new Date(r.scheduled).toLocaleString()}</p>
            {r.joined ? (
              <button
                className="primary"
                onClick={() => go("/classroom/" + r.id)}
              >
                Open session
              </button>
            ) : (
              !r.ended && (
                <Action
                  label="Join"
                  submit={async (f, k) => {
                    await api(
                      "classrooms/join",
                      { id: r.id, code: field(f, "code") },
                      k,
                    );
                    go("/classroom/" + r.id);
                  }}
                >
                  <label>
                    Room code
                    <input name="code" required />
                  </label>
                </Action>
              )
            )}
          </article>
        ))}
      </div>
    </>
  );
}
function NewLesson() {
  const roster = useLoad<{ username: string }[]>("roster");
  return (
    <details>
      <summary>
        <Words text="Schedule a lesson" />
      </summary>
      {roster.notice}
      <Action
        label="Create session"
        submit={async (f, k) => {
          const val = (s: string) => field(f, s);
          const result = await api<{ id: string }>(
            "classrooms/create",
            {
              lesson: {
                title: val("title"),
                course: val("course"),
                objective: val("objective"),
                scheduled: new Date(val("scheduled")).toISOString(),
                question: val("question"),
                rubric: val("rubric"),
                mode: val("mode"),
                options:
                  val("mode") === "choice"
                    ? val("options")
                        .split("|")
                        .map((x) => x.trim())
                    : [],
                scenario: f.has("scenario"),
              },
              answer: val("answer"),
              roster: f.getAll("student"),
            },
            k,
          );
          go("/classroom/" + result.id);
        }}
      >
        <div className="fields">
          {["title", "course", "objective", "scheduled"].map((k) => (
            <label key={k}>
              {k}
              <input
                type={k === "scheduled" ? "datetime-local" : "text"}
                name={k}
                required
              />
            </label>
          ))}
        </div>
        <div className="row">
          Assign{" "}
          {roster.data?.map(({ username: u }) => (
            <label key={u}>
              <input type="checkbox" name="student" value={u} /> {u}
            </label>
          ))}
          <label>
            <input type="checkbox" name="scenario" /> Include fictional case A
          </label>
        </div>
        <label>
          Question type
          <select name="mode">
            {["reasoning", "structure", "function", "sequence", "choice"].map(
              (k) => (
                <option key={k}>{k}</option>
              ),
            )}
          </select>
        </label>
        <div className="fields">
          {["question", "options", "answer", "rubric"].map((k) => (
            <label key={k}>
              {k === "options" ? "Choices separated by |" : k}
              <textarea name={k} required={k !== "options"} />
            </label>
          ))}
        </div>
      </Action>
    </details>
  );
}
function Class({ teacher, id }: { teacher: boolean; id: string }) {
  const remote = useLoad<Room>("classrooms/state", { id }, 900),
    r = remote.data,
    [follow, setFollow] = useState(true),
    [scene, stage] = useState<View>();
  if (!r) return remote.notice;
  const { lesson: l, state: s, revision } = r,
    canTeach = teacher && !s.ended;
  const update = async (patch: object, clock?: string) => {
    await api("classrooms/update", { id, revision, patch, clock });
    remote.refresh();
  };
  return (
    <>
      {remote.notice}
      <div className="row">
        <button onClick={() => go("/classroom")}>
          <Words text="All sessions" />
        </button>
        <span className="badge">
          Revision {revision} ·{" "}
          {s.ended ? "Closed" : remote.error ? "Stale" : "Connected"}
        </span>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          Full screen
        </button>
      </div>
      <section className="welcome">
        <Wave />
        <span className="eyebrow">
          {l.course} / {l.title}
        </span>
        <h1>{s.caption}</h1>
        {l.objective !== s.caption && <p>{l.objective}</p>}
      </section>
      {canTeach && (
        <article>
          <div className="row">
            <strong>Join code　{r.code}</strong>
            <small>Expires {new Date(r.expires!).toLocaleString()}</small>
            <Action
              label="Rotate code"
              submit={async () => {
                await api("classrooms/code", { id });
                remote.refresh();
              }}
            />
          </div>
          <Action
            label="Publish changes"
            reset={false}
            submit={(f) =>
              update({
                caption: field(f, "caption"),
                allowExplore: f.has("explore"),
                open: f.has("open"),
                scene,
              })
            }
          >
            <label>
              Presenter note
              <input required name="caption" defaultValue={s.caption} />
            </label>
            <div className="row">
              <label>
                <input type="checkbox" name="open" defaultChecked={s.open} />{" "}
                Accept answers
              </label>
              <label>
                <input
                  type="checkbox"
                  name="explore"
                  defaultChecked={s.allowExplore}
                />{" "}
                Independent exploration
              </label>
            </div>
          </Action>
          <div className="row">
            {["start", "pause", "reset", "end"].map((clock) => (
              <Action
                key={clock}
                label={clock === "end" ? "End session" : clock + " clock"}
                submit={() => update({}, clock)}
              />
            ))}
          </div>
        </article>
      )}
      {!teacher && s.allowExplore && (
        <button onClick={() => setFollow(!follow)}>
          {follow ? "Explore independently" : "Follow instructor"}
        </button>
      )}
      <details>
        <summary>
          Shared atlas · {s.scene?.datasetVersion || "No view published"}
        </summary>
        <Atlas
          shared={teacher ? undefined : s.scene}
          readonly={!teacher && (follow || !s.allowExplore)}
          publish={teacher ? stage : undefined}
        />
      </details>
      <div className="grid">
        <article>
          <span className="badge">
            {l.mode} · {s.open ? "Open" : "Closed"}
          </span>
          <h2>{l.question}</h2>
          {teacher ? (
            <p>Key · {r.answer}</p>
          ) : (
            s.open &&
            !r.participants[0].submission && (
              <Action
                label="Submit answer"
                submit={async (f, k) => {
                  await api(
                    "classrooms/submit",
                    { id, response: field(f, "response") },
                    k,
                  );
                  remote.refresh();
                }}
              >
                {l.mode === "choice" ? (
                  l.options.map((a) => (
                    <label key={a}>
                      <input required type="radio" name="response" value={a} />{" "}
                      {a}
                    </label>
                  ))
                ) : (
                  <textarea required aria-label="Answer" name="response" />
                )}
              </Action>
            )
          )}
          <p>Rubric v1 · {l.rubric}</p>
        </article>
        <article>
          <h3>{teacher ? "Connections & results" : "Your progress"}</h3>
          {r.participants.map((p) => (
            <div key={p.actor}>
              <p>
                {p.actor} ·{" "}
                {p.joined ? new Date(p.joined).toLocaleString() : "Not joined"}
              </p>
              {p.submission && (
                <>
                  <strong>
                    {p.submission.response} ·{" "}
                    {p.submission.score ?? "Pending review"}
                  </strong>
                  <p>{p.submission.feedback}</p>
                  {teacher && (
                    <Action
                      label="Return feedback"
                      submit={async (f, k) => {
                        await api(
                          "classrooms/grade",
                          {
                            id,
                            actor: p.actor,
                            score: Number(field(f, "score")),
                            feedback: field(f, "feedback"),
                          },
                          k,
                        );
                        remote.refresh();
                      }}
                    >
                      <label>
                        Score out of 1
                        <input
                          name="score"
                          required
                          type="number"
                          min="0"
                          max="1"
                          step=".01"
                        />
                      </label>
                      <label>
                        Feedback
                        <input required name="feedback" />
                      </label>
                    </Action>
                  )}
                </>
              )}
            </div>
          ))}
        </article>
      </div>
      {l.scenario && <Simulation student={!teacher} room={r} />}
      <Action
        label="Print class report"
        success="Report prepared. Check print destination."
        submit={async () => {
          const data = await api<Room>("classrooms/report", { id });
          printReport("Classroom · " + l.title, [
            l.course,
            l.objective,
            l.question,
            ...data.participants.map(
              (p) =>
                p.actor +
                " · connection " +
                (p.joined || "none") +
                " · " +
                (p.submission?.score ?? "ungraded") +
                " " +
                (p.submission?.feedback || ""),
            ),
          ]);
        }}
      />
    </>
  );
}
export function printReport(title: string, lines: string[]) {
  const node = document.createElement("section");
  node.className = "print";
  for (const text of [
    "ANATOMIX 360 · Ibn-e-Zaman Hospital",
    title,
    "Synthetic development only · v1 · " +
      new Date().toLocaleString() +
      " " +
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...lines,
  ]) {
    const block = document.createElement("p");
    block.textContent = text;
    block.dir = "auto";
    node.append(block);
  }
  document.body.append(node);
  try {
    window.print();
  } finally {
    node.remove();
  }
}
function Simulation({ room, student }: { room?: Room; student: boolean }) {
  const list = useLoad<(Practice & { room?: string })[]>(
      "simulations",
      {},
      room ? 0 : 2000,
    ),
    [id, select] = useState(""),
    t = useT();
  const active = list.data?.find(
      (r) => r.id === id && (!room || room.id === r.room),
    ),
    seconds = room
      ? elapsed(room.state, room.now)
      : active
        ? Math.max(0, (Date.now() - new Date(active.started).getTime()) / 1000)
        : 0;
  const events = trajectory(seconds);
  return (
    <section>
      <h2>{t("Simulation", "فرضی مشق")}</h2>
      <p className="danger">
        {t(
          "Fictional case · Simulated values · Unreviewed training exercise only",
          "فرضی مثال اور فرضی اعداد۔ صرف غیر منظور شدہ مشق۔",
        )}
      </p>
      {list.notice}
      {(!student || room) && !room?.state.ended ? (
        <Action
          label="Start practice A"
          submit={async (_, k) => {
            const x = await api<{ id: string }>(
              "simulations/start",
              { room: room?.id },
              k,
            );
            list.refresh();
            select(x.id);
          }}
        />
      ) : (
        <p>New assignments start in the classroom.</p>
      )}
      <div className="row">
        {list.data
          ?.filter((s) => !room || s.room === room.id)
          .map((s) => (
            <button
              key={s.id}
              aria-pressed={s.id === id}
              onClick={() => select(s.id)}
            >
              {s.case_id} · {new Date(s.started).toLocaleString()} ·{" "}
              {s.reasoning ? "Submitted" : "Open"}
            </button>
          ))}
      </div>
      {(room || active) && (
        <article>
          <span className="badge">Simulated · {Math.floor(seconds)} s</span>
          {events.map((e) => (
            <p key={e.second}>
              +{e.second}s　{e.label}{" "}
              <strong>Pulse {e.pulse} beats/min · simulated</strong>
            </p>
          ))}
        </article>
      )}
      {active && !active.reasoning && (
        <Action
          key={id}
          label="Submit for debrief"
          submit={async (f, k) => {
            await api(
              "simulations/submit",
              { id, reasoning: Object.fromEntries(f) },
              k,
            );
            list.refresh();
          }}
        >
          <div className="fields">
            {[
              "history",
              "location",
              "observations",
              "hypothesis",
              "reasoning",
            ].map((x) => (
              <label key={x}>
                {x}
                <textarea name={x} required />
              </label>
            ))}
          </div>
        </Action>
      )}
      {active?.reasoning && (
        <article>
          <h3>Debrief · Case A</h3>
          {Object.entries(active.reasoning).map(([k, v]) => (
            <p key={k}>
              {k} · {v}
            </p>
          ))}
          <p>
            Separate reported symptoms from timed observations. Identify missing
            history and explain what remains uncertain. Review with an
            instructor.
          </p>
          <Action
            label="Print fictional debrief"
            success="Report prepared. Check print destination."
            submit={async () => {
              const s = await api<Practice>("simulations/report", {
                id: active.id,
              });
              printReport("Fictional debrief · " + s.case_id, [
                new Date(s.started).toLocaleString(),
                ...Object.entries(s.reasoning!).map(([k, v]) => k + " · " + v),
              ]);
            }}
          />
        </article>
      )}
    </section>
  );
}
