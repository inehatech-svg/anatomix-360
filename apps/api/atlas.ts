import { z } from "zod";
import { readFile } from "node:fs/promises";
import { readers, empty, str, ok, id } from "../../packages/core.ts";
import { manifest, view } from "../../packages/atlas.ts";
import { fail, digest, rows } from "./db.ts";
import { inventory, root } from "../../tools/import.ts";
import type { Router } from "./router.ts";
export function atlas({ route, app, auth, database }: Router) {
  const { datasets, rejected } = inventory();
  const list = (org: string) => datasets.filter((d) => d.org === org);
  route(
    "anatomy/datasets",
    [...readers, "admin", "platform"],
    empty,
    z.object({ datasets: z.array(manifest), rejected: z.array(str) }),
    (c) => ({
      datasets: list(c.org),
      rejected: ["admin", "platform"].includes(c.role) ? rejected : [],
    }),
  );
  app.get("/api/v1/anatomy/files/:hash", async (req, res) => {
    const hash = (req.params as { hash: string }).hash;
    const c = await dbAuth(req.cookies.sid || "");
    if (
      !readers.includes(c.role) ||
      !list(c.org).some((d) => d.sha256 === hash)
    )
      fail();
    const bytes = await readFile(root + "/" + hash + "/model.glb");
    if (digest(bytes) !== hash) fail(503);
    return res.type("model/gltf-binary").send(bytes);
  });
  async function dbAuth(sid: string) {
    return database.transaction((tx) => auth(tx, sid));
  }
  const bookmark = z.strictObject({ view, title: str });
  route("views", readers, empty, z.array(bookmark.extend({ id })), (c) =>
    rows<z.infer<typeof bookmark> & { id: string }>(
      c.tx,
      "SELECT id,title,view FROM bookmark WHERE org=$1 AND actor=$2 ORDER BY at DESC LIMIT 80",
      c.org,
      c.actor,
    ),
  );
  route(
    "views/save",
    readers,
    bookmark,
    ok,
    async (c, b) => {
      if (
        !list(c.org).some(
          (d) =>
            d.datasetVersion === b.view.datasetVersion &&
            d.variant === b.view.variant,
        )
      )
        fail();
      await c.tx.query(
        "INSERT INTO bookmark(org,actor,title,view) VALUES ($1,$2,$3,$4)",
        [c.org, c.actor, b.title, b.view],
      );
      return { ok: true as const };
    },
    true,
  );
  return list;
}
