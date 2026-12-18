import { writeFileSync } from "node:fs";
import { connect } from "../apps/api/db.ts";
import { create } from "../apps/api/server.ts";
const { db } = await connect();
const r = create(db);
writeFileSync("docs/openapi.json", JSON.stringify(r.openapi, null, 2));
await r.app.close();
await db.close();
