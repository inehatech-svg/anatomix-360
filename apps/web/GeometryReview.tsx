import { lazy, Suspense, useMemo, useState } from "react";
import { AlertTriangle, Scan, RotateCcw, Search } from "lucide-react";
import { initial, type View } from "../../packages/atlas";
import type { Intake } from "../../packages/intake";
import { useLoad, useT } from "./client";
import "./inspection.css";

const Scene = lazy(() => import("./Scene"));
const reset = (hra: boolean): View => ({
  ...initial({
    datasetVersion: hra ? "HRA_7950003" : "BodyParts3D_4_0_ISA",
    variant: hra ? "adult_female_reference" : "adult_male_reference",
  }),
  camera: hra
    ? { position: [-0.008, 0.127, 0.56], target: [-0.008, 0.127, -0.09] }
    : { position: [0, 0.865, 3.02], target: [0, 0.865, 0] },
});
const colors: Record<string, string> = {
  Pelvis: "#e2d0ae",
  Kidneys: "#af4944",
  Ureters: "#efb95c",
  Bladder: "#61abb8",
  Uterus: "#cb6b84",
  Tubes: "#da8969",
  Ovaries: "#9f89d0",
  Bones: "#dfc495",
  Muscles: "#be6355",
  Venous: "#487bbd",
  Arterial: "#d83440",
  Neural: "#ddaf3d",
  Airway: "#67b1b4",
  Cartilage: "#8ab0c6",
  Dental: "#dacaaf",
  Other: "#af8279",
};
export function GeometryReview() {
  const [source, choose] = useState("geometry"),
    t = useT();
  return (
    <>
      <div className="row">
        <h2>{t("Mesh inspection", "جیومیٹری کا جائزہ")}</h2>
        <div
          className="row"
          role="group"
          aria-label={t("Reference source", "ماخذ")}
        >
          <button
            aria-pressed={source === "geometry"}
            onClick={() => choose("geometry")}
          >
            {t("Male", "مرد")} · BodyParts3D 4.0
          </button>
          <button aria-pressed={source === "hra"} onClick={() => choose("hra")}>
            {t("Female", "خاتون")} · HRA {t("(partial)", "(جزوی)")}
          </button>
        </div>
      </div>
      <div className="danger row">
        <AlertTriangle size={19} />
        {t(
          "Unreviewed geometry · Technical inspection only. Excluded from teaching and clinical use.",
          "طبی جائزہ باقی ہے۔ صرف تکنیکی معائنے کے لیے۔ تدریس اور علاج میں استعمال کی اجازت نہیں۔",
        )}
      </div>
      <Source key={source} source={source} />
    </>
  );
}
function Source({ source }: { source: string }) {
  const r = useLoad<Intake | null>("review/" + source);
  const t = useT();
  if (r.data === null)
    return (
      <article>
        {t(
          "No technical intake is staged for this reference.",
          "اس ماخذ کی فائلیں دستیاب نہیں ہیں۔",
        )}
      </article>
    );
  return r.data ? <Inspection report={r.data} /> : r.notice;
}
function Inspection({ report }: { report: Intake }) {
  const hra = "commit" in report;
  const layers = useMemo(
    () => [...new Set(report.batches.map((b) => b.layer))],
    [report],
  );
  const [active, show] = useState(
    hra ? layers : [layers.includes("Bones") ? "Bones" : layers[0]],
  );
  const [v, set] = useState(() => reset(hra)),
    [focus, frame] = useState(0),
    [query, search] = useState(""),
    [overlap, hits] = useState<string[]>([]);
  const [filter, restrict] = useState("");
  const all = useMemo(
    () =>
      report.batches.flatMap((b) =>
        b.structures.map((s) => ({
          ...s,
          layer: b.layer,
          systemId: b.layer,
          hash: b.sha256,
          source: "package" in b ? b : undefined,
        })),
      ),
    [report],
  );
  const selected = all.find((s) => s.id === v.selected);
  const batches = report.batches.filter((b) => active.includes(b.layer));
  const structures = all.filter((s) => active.includes(s.layer));
  const matching = all.filter(
    (s) =>
      (!filter || filter === s.layer) &&
      [
        s.id,
        s.canonicalName,
        s.representation,
        s.laterality,
        s.source?.package,
        "embeddedId" in s ? s.embeddedId : "",
        ...s.nodes,
      ]
        .join(" ")
        .toLowerCase()
        .replace(/[_-]/g, " ")
        .includes(query.trim().toLowerCase().replace(/[_-]/g, " ")),
  );
  function pick(ids: string[]) {
    const s = all.find((x) => x.id === ids[0]);
    if (!s) return;
    if (!active.includes(s.layer)) show([...active, s.layer]);
    hits(ids);
    set({
      ...v,
      selected: s.id,
      hidden: v.hidden.filter((i) => i !== s.id),
      isolated: v.isolated.length ? [s.id] : [],
    });
    frame((n) => n + 1);
  }
  function toggle(layer: string) {
    if (active.includes(layer)) {
      if (active.length === 1) return;
      show(active.filter((x) => x !== layer));
    } else show([...active, layer]);
    hits([]);
    frame(0);
    set({
      ...v,
      isolated: [],
      selected: layer === selected?.layer ? undefined : v.selected,
    });
  }
  function home() {
    set(reset(hra));
    frame(0);
    hits([]);
  }
  function preset(side: "back" | "left") {
    const { target, position } = reset(hra).camera;
    const distance = position[2] - target[2];
    frame(0);
    set({
      ...v,
      camera: {
        target,
        position:
          side === "back"
            ? [target[0], target[1], target[2] - distance]
            : [target[0] + distance, target[1], target[2]],
      },
    });
  }
  const cuts = {
    axial: hra ? [-0.05, 0.31, 0.127] : [0, 1.8, 0.865],
    coronal: hra ? [-0.19, 0.01, -0.09] : [-0.6, 0.6, 0],
    sagittal: hra ? [-0.17, 0.16, -0.008] : [-0.6, 0.6, 0],
    off: [0, 0, 0],
  };
  return (
    <>
      <div className="inspection">
        <div className="panel">
          <div className="row">
            <h3>Source groups</h3>
            <small>{active.length} visible</small>
          </div>
          {layers.map((layer) => (
            <div key={layer} className="group">
              <label>
                <input
                  type="checkbox"
                  checked={active.includes(layer)}
                  disabled={active.length === 1 && active.includes(layer)}
                  onChange={() => toggle(layer)}
                />{" "}
                <i style={{ background: colors[layer] }} />
                {layer}
                <small>{all.filter((s) => s.layer === layer).length}</small>
              </label>
              {active.includes(layer) && (
                <input
                  type="range"
                  aria-label={layer + " opacity"}
                  value={v.opacity[layer] ?? 1}
                  min=".05"
                  max="1"
                  step=".05"
                  onChange={(e) =>
                    set({
                      ...v,
                      opacity: { ...v.opacity, [layer]: +e.target.value },
                    })
                  }
                />
              )}
            </div>
          ))}
          <p>
            {hra
              ? "Partial pelvic and urinary reference."
              : "Group membership comes from the archive tables."}{" "}
            Colors are inspection aids.
          </p>
          {hra ? (
            <>
              <strong>{all.length} selectable meshes</strong>
              <p>
                {new Set(all.map((s) => s.representation)).size} distinct
                crosswalk codes · {report.sourceFiles} GLBs ·{" "}
                {report.rejected.length} meshes excluded · 0 medically approved
              </p>
            </>
          ) : (
            <>
              <strong>{all.length.toLocaleString()} candidate concepts</strong>
              <p>
                {report.sourceFiles.toLocaleString()} OBJ files in source ·{" "}
                {report.rejected.length} excluded · 0 medically approved
              </p>
            </>
          )}
        </div>
        <section>
          <div className="viewbox">
            <Suspense fallback="Loading renderer…">
              <Scene
                d={{ status: "unreviewed", batches, structures }}
                v={v}
                focus={focus}
                pick={pick}
                update={set}
              />
            </Suspense>
            <span className="watermark">
              UNREVIEWED　/　{hra ? "HRA · Partial" : "BodyParts3D"} · CC BY 4.0
            </span>
          </div>
          <div className="row">
            <button onClick={home}>
              <RotateCcw />
              Reset view
            </button>
            <button onClick={() => preset("back")}>Posterior</button>
            <button onClick={() => preset("left")}>Left</button>
            <select
              aria-label="Section plane"
              value={v.clipping}
              onChange={(e) =>
                set({
                  ...v,
                  clipping: e.target.value as View["clipping"],
                  offset: cuts[e.target.value as View["clipping"]][2],
                })
              }
            >
              {["off", "sagittal", "coronal", "axial"].map((k) => (
                <option key={k} value={k}>
                  {k === "off" ? "No cutaway" : k}
                </option>
              ))}
            </select>
          </div>
          {v.clipping !== "off" && (
            <label>
              Plane position · {v.offset.toFixed(3)} m
              <input
                type="range"
                min={cuts[v.clipping][0]}
                max={cuts[v.clipping][1]}
                step=".001"
                value={v.offset}
                onChange={(e) => set({ ...v, offset: +e.target.value })}
              />
            </label>
          )}
          <small>
            Drag to orbit · Right drag to pan · Scroll to zoom · Keyboard
            arrows, Shift and +/−
          </small>
        </section>
        <div className="panel">
          <div className="row">
            <Scan size={18} />
            <h3>Inspect a mesh</h3>
          </div>
          {selected ? (
            <>
              <h3>{selected.canonicalName}</h3>
              <p>
                {selected.id} · {selected.representation} ·{" "}
                {selected.laterality} · {selected.layer}
              </p>
              <small>
                {selected.triangles.toLocaleString()} triangles ·{" "}
                {!hra && selected.nodes.join(", ") + " · "}
                {[...new Set(selected.mapping)].join(", ")}
              </small>
              {selected.source && (
                <p>
                  <a
                    href={selected.source.doi}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selected.source.package} {selected.source.version}
                  </a>
                </p>
              )}
              {"embeddedId" in selected && selected.embeddedId && (
                <p className="danger">
                  Embedded ID {selected.embeddedId} differs from the crosswalk.
                  Review both IDs.
                </p>
              )}
              <div className="row">
                <button
                  aria-pressed={!!v.isolated.length}
                  onClick={() =>
                    set({
                      ...v,
                      isolated: v.isolated.length ? [] : [selected.id],
                    })
                  }
                >
                  {v.isolated.length ? "Reveal others" : "Isolate"}
                </button>
                <button
                  onClick={() => set({ ...v, dim: !v.dim })}
                  aria-pressed={v.dim}
                >
                  Dim others
                </button>
                <button
                  onClick={() => {
                    hits([]);
                    set({
                      ...v,
                      isolated: [],
                      hidden: [...v.hidden, selected.id],
                      selected: undefined,
                      dim: false,
                    });
                  }}
                >
                  Hide
                </button>
              </div>
              {overlap.length > 1 && (
                <details>
                  <summary>{overlap.length} overlapping hits</summary>
                  {overlap.map((i) => (
                    <button key={i} onClick={() => pick([i])}>
                      {all.find((a) => a.id === i)?.canonicalName}{" "}
                      {hra && <small>{i}</small>}
                    </button>
                  ))}
                </details>
              )}
            </>
          ) : (
            <p>
              Select a mesh or search the source labels. Choosing a result loads
              its group.
            </p>
          )}
          {v.hidden.length > 0 && (
            <button onClick={() => set({ ...v, hidden: [] })}>
              Restore hidden ({v.hidden.length})
            </button>
          )}
          <div className="row">
            <Search size={16} />
            <strong>Source search</strong>
          </div>
          <input
            type="search"
            placeholder={
              hra ? "Name, node, UBERON or FMA" : "Name, FMA, BP or FJ ID"
            }
            aria-label="Source search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Filter by group"
            value={filter}
            onChange={(e) => restrict(e.target.value)}
          >
            <option value="">All groups</option>
            {layers.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <p>
            {matching.length} results{" "}
            {matching.length > 80
              ? "· Showing first 80. Refine search for more."
              : ""}
          </p>
          <div className="matching">
            {matching.slice(0, 80).map((s) => (
              <button
                key={s.id}
                aria-pressed={selected?.id === s.id}
                onClick={() => pick([s.id])}
              >
                {s.canonicalName}
                <small>{s.id}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
      <article>
        <strong>{report.credit}</strong>
        <p>{report.changes}</p>
        <a
          href={
            hra
              ? report.archive +
                "/tree/" +
                report.commit +
                "/digital-objects/ref-organ"
              : "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html"
          }
          rel="noreferrer"
          target="_blank"
        >
          Source archive
        </a>
        {" · "}
        <a href={report.license} rel="noreferrer" target="_blank">
          CC BY 4.0
        </a>
        {hra && (
          <details>
            <summary>Source packages and DOI links</summary>
            {report.batches.map((b) => (
              <p key={b.package}>
                <a href={b.doi} target="_blank" rel="noreferrer">
                  {b.package} {b.version}
                </a>{" "}
                · {b.structures.length} meshes
              </p>
            ))}
            <p>
              The uterus package path says v1.2. Its citation text says v1.1.
              Verify before release.
            </p>
          </details>
        )}
        <details>
          <summary>Intake diagnostics</summary>
          <p>
            {report.batches.length} technical batches ·{" "}
            {hra
              ? report.sourceMeshes + " source meshes"
              : report.missingElements.length + " missing table elements"}
          </p>
          {Object.entries(report.sourceHashes).map(([k, h]) => (
            <p key={k}>
              {k}
              <br />
              <code>{h}</code>
            </p>
          ))}
          {report.rejected.map(([id, why]) => (
            <p key={id}>
              {id} · {why}
            </p>
          ))}
        </details>
      </article>
    </>
  );
}
