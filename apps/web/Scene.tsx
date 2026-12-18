import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Batch } from "../../packages/intake";
import type { Dataset, View } from "../../packages/atlas";
import { useT } from "./client";
type Piece = {
  mesh: T.Mesh;
  material: T.MeshStandardMaterial;
  id: string;
  layer: string;
};
export default function Scene({
  d,
  v,
  update,
  pick,
  focus,
}: {
  d:
    | Dataset
    | {
        status: "unreviewed";
        batches: Batch[];
        structures: (Batch["structures"][number] & {
          layer: string;
          systemId: string;
        })[];
      };
  v: View;
  update: (v: View) => void;
  pick: (ids: string[]) => void;
  focus: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    label = useRef<HTMLSpanElement>(null),
    latest = useRef({ v, update, pick, focus });
  latest.current = { v, update, pick, focus };
  const [message, status] = useState(""),
    [retry, again] = useState(0),
    [light, bg] = useState(false),
    t = useT();
  const sceneKey =
    "batches" in d
      ? "review/" + d.batches.map((b) => b.sha256).join("/")
      : d.sha256;
  useEffect(() => {
    const el = host.current!,
      abort = new AbortController(),
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(36, 1, 0.001, 30);
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      status("gpu");
      return;
    }
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    const canvas = renderer.domElement;
    el.append(canvas);
    const orbit = new OrbitControls(cam, canvas);
    orbit.minDistance = 0.005;
    orbit.maxDistance = 10;
    let dirty = true;
    orbit.addEventListener("change", () => {
      dirty = true;
    });
    const regional = v.variant === "adult_female_reference" && "batches" in d;
    const resize = new ResizeObserver(() => {
      dirty = true;
      cam.aspect = el.clientWidth / el.clientHeight;
      if (regional) {
        // Keep the regional reference in frame in portrait layouts.
        cam.fov = T.MathUtils.radToDeg(
          2 * Math.atan(Math.tan(Math.PI / 10) / Math.min(cam.aspect, 1)),
        );
      }
      cam.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    resize.observe(el);
    scene.add(new T.HemisphereLight(0xffffff, 0x78899b, 1.8));
    const key = new T.DirectionalLight(0xfff4e5, 2.4);
    cam.add(key);
    key.position.set(2, 3, 2);
    scene.add(cam);
    const pieces: Piece[] = [],
      ray = new T.Raycaster(),
      bounds = new T.Box3();
    let pointer = [0, 0],
      prev: View | undefined,
      lastFocus = 0,
      previousCamera = "",
      frame = 0;
    const commit = () => {
      const { v, update } = latest.current;
      update({
        ...v,
        camera: {
          position: cam.position.toArray(),
          target: orbit.target.toArray(),
        },
      });
    };
    orbit.addEventListener("end", commit);
    canvas.onpointerdown = (e) => {
      pointer = [e.clientX, e.clientY];
    };
    canvas.onclick = (e) => {
      if (Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1]) > 5)
        return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        cam,
      );
      const hits = ray
        .intersectObjects(
          pieces.filter((p) => p.mesh.visible).map((p) => p.mesh),
          false,
        )
        .filter(
          (h) =>
            !((h.object as T.Mesh).material as T.Material).clippingPlanes?.some(
              (p) => p.distanceToPoint(h.point) < 0,
            ),
        );
      if (hits.length)
        latest.current.pick([
          ...new Set(hits.map((h) => h.object.userData.id as string)),
        ]);
    };
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "3D reference. Use arrow keys to orbit, Shift with arrows to pan, plus or minus to zoom.",
    );
    canvas.onkeydown = (e) => {
      if (
        ![
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "+",
          "-",
          "=",
        ].includes(e.key)
      )
        return;
      e.preventDefault();
      const delta = cam.position.clone().sub(orbit.target),
        s = new T.Spherical().setFromVector3(delta);
      const x = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"),
        y = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
      if (e.shiftKey)
        orbit.target.add(
          new T.Vector3(x * 0.04, y * 0.04, 0).applyQuaternion(cam.quaternion),
        );
      else {
        s.theta += x * 0.14;
        s.phi -= y * 0.14;
        s.makeSafe();
      }
      s.radius *= e.key === "-" ? 1.2 : ["+", "="].includes(e.key) ? 0.84 : 1;
      cam.position.copy(orbit.target).add(delta.setFromSpherical(s));
      orbit.update();
      commit();
    };
    const edges = new T.Box3Helper(bounds, 0x54fce2);
    scene.add(edges);
    edges.visible = false;
    function draw() {
      const { v, focus } = latest.current;
      if (!dirty && prev === v && focus === lastFocus) {
        frame = requestAnimationFrame(draw);
        return;
      }
      if (prev !== v || focus !== lastFocus) {
        const k = JSON.stringify(v.camera);
        if (k !== previousCamera) {
          cam.position.fromArray(v.camera.position);
          orbit.target.fromArray(v.camera.target);
          previousCamera = k;
        }
        bounds.makeEmpty();
        const normal = {
          axial: [0, 1, 0],
          coronal: [0, 0, 1],
          sagittal: [1, 0, 0],
          off: [0, 0, 0],
        }[v.clipping];
        const planes =
          v.clipping === "off"
            ? []
            : [new T.Plane(new T.Vector3().fromArray(normal), -v.offset)];
        for (const p of pieces) {
          const chosen = p.id === v.selected;
          p.material.opacity =
            (v.opacity[p.layer] ?? 1) * (v.dim && !chosen ? 0.15 : 1);
          p.material.transparent = p.material.opacity < 1;
          p.material.depthWrite = !p.material.transparent;
          p.material.clippingPlanes = planes;
          p.mesh.visible =
            p.material.opacity > 0 &&
            !v.hidden.includes(p.id) &&
            (!v.isolated.length || v.isolated.includes(p.id));
          p.material.emissive.set(chosen ? 0x036a62 : 0);
          if (chosen && p.mesh.visible) bounds.expandByObject(p.mesh);
        }
        edges.visible = !bounds.isEmpty();
        if (edges.visible && focus > 0 && focus !== lastFocus) {
          const dir = cam.position.clone().sub(orbit.target).normalize();
          bounds.getCenter(orbit.target);
          cam.position
            .copy(orbit.target)
            .addScaledVector(
              dir,
              (bounds.getSize(new T.Vector3()).length() * 1.9) /
                (regional ? 1 : Math.min(cam.aspect, 1)),
            );
          commit();
        }
        prev = v;
        lastFocus = focus;
      }
      orbit.update();
      renderer.render(scene, cam);
      dirty = false;
      if (label.current) {
        const p = bounds.getCenter(new T.Vector3()).project(cam);
        label.current.hidden = !edges.visible || Math.abs(p.z) > 1;
        label.current.style.left =
          Math.max(22, Math.min(78, 50 + 50 * p.x)) + "%";
        label.current.style.top =
          Math.max(6, Math.min(90, 48 - 50 * p.y)) + "%";
      }
      frame = requestAnimationFrame(draw);
    }
    async function loadOne(
      pkg: Dataset | Batch,
      position: number,
      total: number,
    ) {
      const path =
        "package" in pkg
          ? "/api/v1/review/hra/"
          : "batches" in d
            ? "/api/v1/review/geometry/"
            : "/api/v1/anatomy/files/";
      const response = await fetch(path + pkg.sha256, {
        signal: abort.signal,
      });
      if (!response.ok || !response.body) throw Error();
      const reader = response.body.getReader(),
        chunks: BlobPart[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(new Uint8Array(value));
        received += value.byteLength;
        status(
          Math.floor(
            ((position +
              received /
                Number(response.headers.get("Content-Length") || received)) /
              total) *
              100,
          ) + "%",
        );
      }
      const model = await new GLTFLoader().parseAsync(
        await new Blob(chunks).arrayBuffer(),
        "",
      );
      for (const s of pkg.structures)
        for (const node of s.nodes) {
          const mesh = model.scene.getObjectByName(node) as T.Mesh;
          if (!mesh?.isMesh) throw Error();
          const old = mesh.material as T.MeshStandardMaterial,
            material = old.clone();
          old.dispose();
          mesh.material = material;
          mesh.userData.id = s.id;
          mesh.geometry.computeBoundingBox();
          pieces.push({
            mesh,
            material,
            id: s.id,
            layer:
              "layer" in pkg
                ? pkg.layer
                : (s as Dataset["structures"][number]).layer,
          });
        }
      if (abort.signal.aborted) {
        dispose();
        return;
      }
      scene.add(model.scene);
      prev = undefined;
    }
    async function load() {
      status("0%");
      const batches = "batches" in d ? d.batches : [d];
      for (const [i, pkg] of batches.entries()) {
        await loadOne(pkg, i, batches.length);
        if (abort.signal.aborted) return;
      }
      status("");
      draw();
    }
    function dispose() {
      for (const p of pieces) {
        p.mesh.geometry.dispose();
        p.material.dispose();
      }
    }
    load().catch(() => {
      dispose();
      if (!abort.signal.aborted) status("failed");
    });
    return () => {
      abort.abort();
      cancelAnimationFrame(frame);
      resize.disconnect();
      orbit.dispose();
      dispose();
      edges.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [sceneKey, retry]);
  const s = d.structures.find((a) => a.id === v.selected);
  return (
    <div
      className="stage"
      style={{ background: light ? "#c8d7df" : "#102433" }}
      ref={host}
    >
      <span className="tag" ref={label} hidden>
        {s?.canonicalName} · {s?.laterality} · {s?.systemId}
      </span>
      <div className="overlay">
        <button onClick={() => bg(!light)}>{t("Background", "پس منظر")}</button>
        {message &&
          (message.endsWith("%") ? (
            message
          ) : (
            <button onClick={() => again(retry + 1)}>
              {message === "gpu" ? "WebGL2 unavailable" : "Model failed"} ·
              Retry
            </button>
          ))}
      </div>
    </div>
  );
}
