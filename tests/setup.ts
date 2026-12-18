import { connect } from "../apps/api/db.ts";
import { create } from "../apps/api/server.ts";
export default async function setup() {
  const { db } = await connect(".local/test");
  const { app } = create(db, 4184);
  await app.listen({ host: "127.0.0.1", port: 4184 });
  return async () => {
    await app.close();
    await db.close();
  };
}
