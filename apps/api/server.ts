import type { PGlite } from "@electric-sql/pglite";
import { reviewAssets } from "./intake.ts";
import { atlas } from "./atlas.ts";
import { knowledge } from "./knowledge.ts";
import { education } from "./education.ts";
import { clinical } from "./clinical.ts";
import { adapter } from "./adapter.ts";
import { router } from "./router.ts";
import { administration } from "./accounts.ts";
export function create(db: PGlite, port = 4173) {
  const api = router(db, port);
  administration(api);
  const catalog = atlas(api);
  reviewAssets(api);
  knowledge(api);
  education(api);
  clinical(api, catalog);
  adapter(api);
  return api;
}
