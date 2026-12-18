import { connect } from "./db.ts";
import { create } from "./server.ts";
const port = Number(process.env.PORT || 4173);
const home = process.env.NODE_ENV === "test" ? ".local/test" : ".local/lab";
const { db } = await connect(home);
const { app } = create(db, port);
await app.listen({ host: "127.0.0.1", port });
console.log(
  "Synthetic only. http://127.0.0.1:" +
    port +
    " • Local accounts in " +
    home +
    "/accounts.json",
);
let closing = false;
export async function closeLab() {
  if (closing) return;
  closing = true;
  await app.close();
  await db.close();
}
for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, closeLab);
