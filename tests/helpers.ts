import { connect } from "../apps/api/db.ts";
import { create } from "../apps/api/server.ts";
export async function boot() {
  const { db, passwords } = await connect();
  const { app } = create(db);
  const send = (
    path: string,
    body: object = {},
    cookie = "",
    key: string = crypto.randomUUID(),
  ) =>
    app.inject({
      method: path === "me" ? "GET" : "POST",
      url: "/api/v1/" + path,
      headers: {
        host: "127.0.0.1:4173",
        "x-anatomix": "1",
        "idempotency-key": key,
        cookie,
      },
      ...(path === "me" ? {} : { payload: body }),
    });
  async function login(actor: string, org = "lab", role?: string) {
    const r = await send("login", {
      actor,
      org,
      password: passwords[org + "/" + actor],
      role,
    });
    if (r.statusCode !== 200) throw Error(r.body);
    const cookie = "sid=" + r.cookies[0].value;
    return (path: string, body: object = {}, key?: string) =>
      send(path, body, cookie, key);
  }
  return {
    db,
    passwords,
    app,
    login,
    send,
    close: async () => {
      await app.close();
      await db.close();
    },
  };
}
