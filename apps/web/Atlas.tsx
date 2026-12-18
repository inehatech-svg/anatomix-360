import { lazy, Suspense, useState } from "react";
import { Library } from "./Library";
import { Box } from "lucide-react";
import {
  initial,
  change,
  trace,
  search,
  type Dataset,
  type View,
} from "../../packages/atlas";
import { Action, field, api, useLoad, useT } from "./client";
const Scene = lazy(() => import("./Scene"));
export type Inventory = { datasets: Dataset[]; rejected: string[] };
export function Atlas({
  admin = false,
  shared,
  publish,
  readonly = false,
}: {
  admin?: boolean;
  shared?: View;
  publish?: (v: View) => void;
  readonly?: boolean;
}) {
  const t = useT(),
    inv = useLoad<Inventory>("anatomy/datasets"),
    [index, choose] = useState(0);
  const variant =
    shared?.variant ||
    (["adult_male_reference", "adult_female_reference"] as const)[index];
  const available =
    inv.data?.datasets.filter((d) => d.variant === variant && !d.pathologyOf) ||
    [];
  const [hash, setHash] = useState("");
  const d = shared
    ? available.find((x) => x.datasetVersion === shared.datasetVersion)
    : available.find((x) => x.sha256 === hash) || available[0];
  return (
    <>
      <div className="row">
        <h2>
          {admin
            ? t("Asset inventory", "وسائل کی فہرست")
            : t("Anatomy atlas", "تشریح الاعضا")}
        </h2>
        {!shared &&
          [t("Adult male", "بالغ مرد"), t("Adult female", "بالغ عورت")].map(
            (a, i) => (
              <button
                key={a}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                {a}
              </button>
            ),
          )}
        {available.length > 1 && !shared && (
          <select
            aria-label="Package"
            onChange={(e) => setHash(e.target.value)}
          >
            {available.map((a) => (
              <option key={a.sha256} value={a.sha256}>
                {a.datasetVersion} · LOD {a.lod}
              </option>
            ))}
          </select>
        )}
      </div>
      {inv.notice}
      {inv.data && !d && (
        <section className="blank">
          <Box size={54} />
          <h2>
            {t(
              "Anatomical dataset not installed",
              "جسمانی ساخت کا ڈیٹا نصب نہیں ہے",
            )}
          </h2>
          <p>
            {t(
              "This reference requires licensed meshes and independent medical review.",
              "اس نمونے کے لیے لائسنس اور طبی جائزہ درکار ہے۔",
            )}
          </p>
          <span className="badge">
            0 {t("selectable structures", "دستیاب ساختیں")}
          </span>
        </section>
      )}
      {admin ? (
        <article>
          <h3>Import diagnostics</h3>
          <p>
            {inv.data?.rejected.length || 0} rejected · Production locked ·
            Clinical, licensing and security approvals pending
          </p>
          {available.map((a) => (
            <div key={a.sha256}>
              <strong>
                {a.datasetVersion} · {a.reviewer} · {a.reviewDate}
              </strong>
              <p>
                {a.source} · {a.attribution} · {a.grant}
              </p>
              {[...new Set(a.structures.flatMap((s) => s.regionIds))].map(
                (r) => (
                  <div key={r}>
                    {r} ·{" "}
                    {a.structures.filter((s) => s.regionIds.includes(r)).length}{" "}
                    reviewed
                  </div>
                ),
              )}
            </div>
          ))}
        </article>
      ) : (
        d && (
          <Bench
            key={d.sha256}
            d={d}
            inventory={inv.data?.datasets || []}
            shared={shared}
            publish={publish}
            readonly={readonly}
          />
        )
      )}
    </>
  );
}
function Bench({
  d,
  shared,
  publish,
  readonly,
  inventory,
}: {
  inventory: Dataset[];
  d: Dataset;
  shared?: View;
  publish?: (v: View) => void;
  readonly: boolean;
}) {
  const deep = location.pathname.split("/structure/")[1];
  const [local, set] = useState<View>(() => ({
      ...initial(d),
      selected: deep,
    })),
    [future, redo] = useState<View[]>([]),
    [q, query] = useState(""),
    [hits, overlap] = useState<string[]>([]),
    [focus, frame] = useState(deep ? 1 : 0);
  const [compare, comparison] = useState(
    location.pathname.endsWith("/compare") ? "paired" : "",
  );
  const paired = inventory.find((x) =>
    compare === "paired"
      ? x.variant !== d.variant && !x.pathologyOf
      : x.sha256 === compare,
  );
  const v = readonly && shared ? shared : local;
  const save = (x: View) => {
    if (!readonly) {
      set(x);
      publish?.(x);
    }
  };
  const edit = (patch: Partial<View>) => {
    redo([]);
    save(change(v, patch));
  };
  const pick = (ids: string[]) => {
    if (readonly) return;
    overlap(ids);
    save({ ...v, selected: ids[0] });
    frame((n) => n + 1);
  };
  const s = d.structures.find((a) => a.id === v.selected),
    bookmarks = useLoad<{ id: string; title: string; view: View }[]>("views");
  const partner = paired?.structures.find((x) => x.id === s?.pair);
  const peel = Math.min(
    ...d.structures
      .filter(
        (a) =>
          !v.hidden.includes(a.id) &&
          (!v.isolated.length || v.isolated.includes(a.id)),
      )
      .map((a) => a.depth),
  );
  const hide = (ids: string[], off: boolean) =>
    edit({
      hidden: off
        ? [...new Set([...v.hidden, ...ids])]
        : v.hidden.filter((id) => !ids.includes(id)),
    });
  return (
    <div className="bench">
      <div className="panel">
        <strong>
          {d.datasetVersion} · {d.structures.length} structures
        </strong>
        <p>
          {d.attribution} · {d.units}
        </p>
        {!readonly && (
          <>
            <input
              type="search"
              placeholder="Structure, region, side…"
              aria-label="Search"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <details>
              <summary>Regions</summary>
              {[...new Set(d.structures.flatMap((x) => x.regionIds))].map(
                (r) => {
                  const ids = d.structures
                    .filter((x) => x.regionIds.includes(r))
                    .map((x) => x.id);
                  return (
                    <label key={r}>
                      <input
                        type="checkbox"
                        checked={ids.some((x) => !v.hidden.includes(x))}
                        onChange={(e) => hide(ids, !e.target.checked)}
                      />{" "}
                      {r}{" "}
                    </label>
                  );
                },
              )}
            </details>
            <button
              disabled={!Number.isFinite(peel)}
              onClick={() =>
                hide(
                  d.structures.filter((a) => a.depth === peel).map((a) => a.id),
                  true,
                )
              }
            >
              Peel outer layer
            </button>
            {[...new Set(d.structures.map((a) => a.systemId))].map((sys) => (
              <details key={sys} open={!!q}>
                <summary>{sys}</summary>
                <div className="row">
                  {["Hide system", "Reveal system"].map((label, i) => (
                    <button
                      key={label}
                      onClick={() =>
                        hide(
                          d.structures
                            .filter((a) => a.systemId === sys)
                            .map((a) => a.id),
                          i === 0,
                        )
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {[
                  ...new Set(
                    d.structures
                      .filter((a) => a.systemId === sys)
                      .map((a) => a.layer),
                  ),
                ].map((l) => {
                  const ids = d.structures
                    .filter((a) => a.layer === l)
                    .map((a) => a.id);
                  return (
                    <div key={l}>
                      <label>
                        <input
                          type="checkbox"
                          checked={ids.some((i) => !v.hidden.includes(i))}
                          onChange={(e) => hide(ids, !e.target.checked)}
                        />{" "}
                        {l}
                        <input
                          type="range"
                          max={1}
                          min={0}
                          step=".05"
                          value={v.opacity[l] ?? 1}
                          onChange={(e) =>
                            edit({
                              opacity: { ...v.opacity, [l]: +e.target.value },
                            })
                          }
                        />
                      </label>
                      {search(d, q)
                        .filter((a) => a.layer === l && a.systemId === sys)
                        .map((a) => (
                          <button
                            key={a.id}
                            aria-pressed={s === a}
                            onClick={() => pick([a.id])}
                          >
                            {a.canonicalName} · {a.laterality}
                          </button>
                        ))}
                    </div>
                  );
                })}
              </details>
            ))}
          </>
        )}
        {!readonly && v.annotations.length > 0 && (
          <button
            onClick={() =>
              save({ ...v, annotations: v.annotations.slice(0, -1) })
            }
          >
            Undo annotation
          </button>
        )}
        {v.annotations.map((a, i) => (
          <p key={i}>
            {a.structure} · {a.text}
          </p>
        ))}
      </div>
      <div>
        {!readonly && (
          <label>
            Compare references
            <select
              value={compare}
              onChange={(e) => comparison(e.target.value)}
            >
              <option value="">Single view</option>
              <option value="paired">Other adult reference</option>
              {inventory
                .filter(
                  (x) =>
                    x.pathologyOf === d.datasetVersion &&
                    x.variant === d.variant,
                )
                .map((x) => (
                  <option key={x.sha256} value={x.sha256}>
                    {x.condition} · educational reference
                  </option>
                ))}
            </select>
          </label>
        )}
        <Suspense fallback="Loading…">
          <Scene d={d} v={v} focus={focus} pick={pick} update={save} />
          {compare &&
            (paired ? (
              <>
                <strong>
                  {paired.condition || paired.variant} · {paired.datasetVersion}{" "}
                  · Generic educational reference
                </strong>
                {s && !partner && <p>Paired structure not available</p>}
                <Scene
                  d={paired}
                  v={{
                    ...initial(paired),
                    camera: v.camera,
                    clipping: v.clipping,
                    offset: v.offset,
                    selected: partner?.id,
                  }}
                  focus={0}
                  update={(other) => save({ ...v, camera: other.camera })}
                  pick={(ids) => {
                    const match = d.structures.find((a) => a.pair === ids[0]);
                    if (match) pick([match.id]);
                  }}
                />
              </>
            ) : (
              <p>Comparison dataset unavailable</p>
            ))}
        </Suspense>
        {!readonly && (
          <div className="row">
            {(
              ["Anterior", "Posterior", "Left", "Right", "Superior"] as const
            ).map((a, i) => (
              <button
                key={a}
                onClick={() =>
                  save({
                    ...v,
                    camera: {
                      position: (
                        [
                          [0, 1, 3],
                          [0, 1, -3],
                          [3, 1, 0],
                          [-3, 1, 0],
                          [0, 4, 0.001],
                        ] as View["camera"]["position"][]
                      )[i],
                      target: [0, 1, 0],
                    },
                  })
                }
              >
                {a}
              </button>
            ))}
            <button
              disabled={!v.history.length}
              onClick={() => {
                redo([...future, v]);
                save({
                  ...v,
                  ...v.history.at(-1),
                  history: v.history.slice(0, -1),
                });
              }}
            >
              Undo
            </button>
            <button
              disabled={!future.length}
              onClick={() => {
                save(future.at(-1)!);
                redo(future.slice(0, -1));
              }}
            >
              Redo
            </button>
            <button
              onClick={() => {
                save(initial(d));
                redo([]);
                overlap([]);
              }}
            >
              Reset
            </button>
            <select
              aria-label="Cutaway"
              value={v.clipping}
              onChange={(e) =>
                edit({ clipping: e.target.value as View["clipping"] })
              }
            >
              {["off", "axial", "coronal", "sagittal"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            {v.clipping !== "off" && (
              <input
                aria-label="Plane position in metres"
                type="range"
                min="-3"
                max="3"
                step=".001"
                value={v.offset}
                onChange={(e) => edit({ offset: +e.target.value })}
              />
            )}
          </div>
        )}
      </div>
      <div className="panel">
        <h3>{s?.canonicalName || "Inspector"}</h3>
        {s && (
          <>
            <p>
              {s.id} · {s.laterality} · {s.systemId}
            </p>
            {!readonly && (
              <>
                <div className="row">
                  <button
                    onClick={() => edit({ isolated: [s.id], hidden: [] })}
                  >
                    Isolate
                  </button>
                  <button onClick={() => hide([s.id], true)}>Hide</button>
                  <button onClick={() => edit({ dim: !v.dim })}>Dim</button>
                  {trace(d, s.id).length > 1 ? (
                    <button
                      onClick={() =>
                        edit({ isolated: trace(d, s.id), hidden: [] })
                      }
                    >
                      Trace
                    </button>
                  ) : (
                    <small>Curated path unavailable</small>
                  )}
                  <button
                    onClick={() =>
                      edit({
                        isolated: [],
                        hidden: [],
                        dim: false,
                        opacity: {},
                      })
                    }
                  >
                    Restore
                  </button>
                </div>
                {hits.length > 1 && (
                  <details>
                    <summary>Overlapping meshes</summary>
                    {hits.map((i) => (
                      <button key={i} onClick={() => pick([i])}>
                        {i}
                      </button>
                    ))}
                  </details>
                )}
                <Action
                  label="Annotate"
                  submit={async (f) =>
                    save({
                      ...v,
                      annotations: [
                        ...v.annotations,
                        { structure: s.id, text: field(f, "text") },
                      ],
                    })
                  }
                >
                  <input required name="text" aria-label="Annotation" />
                </Action>
              </>
            )}
            {s.edges.map((e, i) => (
              <p key={i}>
                {e.type} · {e.target}
              </p>
            ))}
            {v.isolated.length > 1 && (
              <ol>
                {v.isolated.map((x) => (
                  <li key={x}>
                    {d.structures.find((a) => a.id === x)?.canonicalName}
                  </li>
                ))}
              </ol>
            )}
            <Library structure={s.id} dataset={d.datasetVersion} />
          </>
        )}
        {!readonly && (
          <>
            <Action
              label="Save private view"
              submit={async (f, k) => {
                await api(
                  "views/save",
                  { title: field(f, "title"), view: v },
                  k,
                );
                bookmarks.refresh();
              }}
            >
              <input required name="title" aria-label="View name" />
            </Action>
            {bookmarks.notice}
            {bookmarks.data?.map((b) =>
              b.view.datasetVersion === v.datasetVersion &&
              b.view.variant === v.variant ? (
                <button key={b.id} onClick={() => save(b.view)}>
                  {b.title}
                </button>
              ) : (
                <p key={b.id}>{b.title} · Different dataset</p>
              ),
            )}
          </>
        )}
      </div>
    </div>
  );
}
