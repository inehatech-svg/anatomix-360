import Fastify from "fastify";
import cookie from "@fastify/cookie";
import limits from "@fastify/rate-limit";
import statics from "@fastify/static";
import { resolve } from "node:path";
import { z } from "zod";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { digest, hex, fail, matches, rows, hashPassword } from "./db.ts";
import {
  type Role,
  type Identity,
  identity,
  signup,
  empty,
  id,
  ok,
  auditRow,
  roles,
} from "../../packages/core.ts";
export type Context = Identity & {
  tx: Transaction;
  privileges: string[];
  entity?: string;
  reason?: string;
};
export function router(db: PGlite, port: number) {
  const app = Fastify({
    bodyLimit: 150000,
    logger: false,
    genReqId: () => crypto.randomUUID(),
  });
  const paths: Record<string, unknown> = {};
  app.register(cookie);
  app.register(limits, {
    max: Number(process.env.REQUESTS_PER_MINUTE || 600),
    timeWindow: 60000,
  });
  app.register(statics, { root: resolve("dist"), wildcard: false });
  app.setNotFoundHandler((req, res) =>
    req.method === "GET" &&
    !req.url.startsWith("/api/") &&
    !req.url.includes(".")
      ? res.sendFile("index.html")
      : res.code(404).send({ error: "Unavailable" }),
  );
  app.addHook("onRequest", async (req, res) => {
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff")
      .header("Referrer-Policy", "no-referrer")
      .header(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob:; worker-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
    if (
      !["localhost:" + port, "127.0.0.1:" + port].includes(req.host) ||
      (req.headers.origin && req.headers.origin !== "http://" + req.host) ||
      (req.method === "POST" && req.headers["x-anatomix"] !== "1")
    )
      fail();
  });
  app.setErrorHandler((err: Error & { statusCode?: number }, req, res) => {
    const s = err instanceof z.ZodError ? 400 : err.statusCode || 500;
    if (s >= 500) console.error("Server failure", req.id, err.name);
    res.code(s).send({
      error:
        (
          {
            400: "Invalid input",
            401: "Session unavailable",
            403: "Access denied",
            409: "Revision conflict",
            429: "Request limit reached",
          } as Record<number, string>
        )[s] || "Service unavailable",
    });
  });
  async function auth(tx: Transaction, token: string, allowReset = false) {
    const [u] = await rows<Identity & { privileges: string[] }>(
      tx,
      'SELECT s.org,actor,role,roles,privileges,reset_required AS "resetRequired" FROM session s JOIN member m ON (s.org,s.actor)=(m.org,m.username) WHERE token=$1 AND expires>now() AND enabled AND role=ANY(roles)',
      digest(token),
    );
    if (!u) fail(401);
    if (u.resetRequired && !allowReset) fail();
    return { ...u, tx, clinical: false as const } as Context;
  }
  function describe(
    path: string,
    method: string,
    input: z.ZodType,
    output: z.ZodType,
    write: boolean,
  ) {
    const json = (s: z.ZodType) => ({
      "application/json": {
        schema: z.toJSONSchema(s, { io: "input", unrepresentable: "any" }),
      },
    });
    paths["/api/v1/" + path] = {
      [method]: {
        ...(method === "post"
          ? { requestBody: { required: true, content: json(input) } }
          : {}),
        parameters: [
          {
            in: "header",
            name: "X-Anatomix",
            required: true,
            schema: { type: "string" },
          },
          ...(write
            ? [
                {
                  in: "header",
                  name: "Idempotency-Key",
                  required: true,
                  schema: { type: "string", format: "uuid" },
                },
              ]
            : []),
        ],
        responses: {
          200: { description: "Success", content: json(output) },
          default: { description: "Request rejected" },
        },
      },
    };
  }
  function route<I extends z.ZodType, O extends z.ZodType>(
    path: string,
    allowed: readonly Role[],
    input: I,
    output: O,
    work: (c: Context, b: z.infer<I>) => Promise<z.input<O>> | z.input<O>,
    write = false,
    log = true,
  ) {
    const get = path === "me";
    describe(path, get ? "get" : "post", input, output, write);
    app.route({
      method: get ? "GET" : "POST",
      url: "/api/v1/" + path,
      ...(path === "account/password"
        ? { config: { rateLimit: { max: 10, timeWindow: 60000 } } }
        : {}),
      handler: async (req) => {
        let who: Context | undefined;
        try {
          return await db.transaction(async (tx) => {
            const c = (who = await auth(
              tx,
              req.cookies.sid || "",
              get || path === "account/password",
            ));
            if (!allowed.includes(c.role)) fail();
            const b = input.parse(get ? {} : req.body);
            const key = write
              ? id.parse(req.headers["idempotency-key"])
              : undefined;
            // Password-bearing receipts must never store a fast password verifier.
            const secret =
              b !== null && typeof b === "object" && "password" in b;
            const payload = path + JSON.stringify(b);
            if (key) {
              const [seen] = await rows<{ digest: string; result: unknown }>(
                tx,
                "SELECT digest,result FROM receipt WHERE (org,actor,role,key)=($1,$2,$3,$4)",
                c.org,
                c.actor,
                c.role,
                key,
              );
              if (seen) {
                if (
                  secret
                    ? !seen.digest.includes(".") ||
                      !matches(payload, seen.digest)
                    : seen.digest !== digest(payload)
                )
                  fail(409);
                return seen.result;
              }
            }
            const result = output.parse(await work(c, b));
            if (key)
              await tx.query("INSERT INTO receipt VALUES($1,$2,$3,$4,$5,$6)", [
                c.org,
                c.actor,
                c.role,
                key,
                secret ? hashPassword(payload) : digest(payload),
                JSON.stringify(result),
              ]);
            if (log)
              await tx.query(
                "INSERT INTO audit(org,actor,role,action,entity,outcome,correlation,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
                [
                  c.org,
                  c.actor,
                  c.role,
                  path,
                  c.entity || null,
                  "ok",
                  req.id,
                  c.reason || null,
                ],
              );
            return result;
          });
        } catch (e) {
          if (who)
            await db.query(
              "INSERT INTO audit(org,actor,role,action,outcome,correlation) VALUES($1,$2,$3,$4,'rejected',$5)",
              [who.org, who.actor, who.role, path, req.id],
            );
          throw e;
        }
      },
    });
  }
  describe("login", "post", signup, identity, false);
  app.post(
    "/api/v1/login",
    { config: { rateLimit: { max: 15, timeWindow: 60000 } } },
    async (req, res) => {
      const { org, actor, password, role } = signup.parse(req.body);
      const token = hex();
      const user = await db.transaction(async (tx) => {
        const [u] = await rows<{
          hash: string;
          roles: Role[];
          resetRequired: boolean;
        }>(
          tx,
          'SELECT hash,roles,reset_required AS "resetRequired" FROM member WHERE org=$1 AND username=$2 AND enabled FOR UPDATE',
          org,
          actor,
        );
        if (!matches(password, u?.hash || "dummy." + "0".repeat(64)) || !u)
          fail(401);
        const active = role || u.roles[0];
        if (!u.roles.includes(active)) fail(401);
        await tx.query("DELETE FROM session WHERE expires<=now() OR token=$1", [
          digest(req.cookies.sid || ""),
        ]);
        await tx.query(
          "INSERT INTO session VALUES ($1,$2,$3,$4,now()+interval '2 hours')",
          [digest(token), org, actor, active],
        );
        await tx.query(
          "INSERT INTO audit(org,actor,role,action,outcome,correlation) VALUES ($1,$2,$3,'login','ok',$4)",
          [org, actor, active, req.id],
        );
        return identity.parse({
          org,
          actor,
          role: active,
          roles: u.roles,
          resetRequired: u.resetRequired,
          clinical: false,
        });
      });
      res.setCookie("sid", token, {
        path: "/",
        httpOnly: true,
        sameSite: "strict",
        maxAge: 7200,
      });
      return user;
    },
  );
  describe("logout", "post", empty, ok, false);
  app.post("/api/v1/logout", async (req, res) => {
    await db.query("DELETE FROM session WHERE token=$1", [
      digest(req.cookies.sid || ""),
    ]);
    res.clearCookie("sid", { path: "/" });
    return { ok: true };
  });
  route(
    "me",
    roles,
    empty,
    identity,
    ({ org, actor, role, roles, resetRequired }) => ({
      org,
      actor,
      role,
      roles,
      resetRequired,
      clinical: false as const,
    }),
    false,
    false,
  );
  route("audit", ["auditor"], empty, z.array(auditRow), (c) =>
    rows<z.input<typeof auditRow>>(
      c.tx,
      "SELECT * FROM audit WHERE org=$1 ORDER BY at DESC LIMIT 200",
      c.org,
    ),
  );
  paths["/api/v1/anatomy/files/{hash}"] = {
    get: {
      parameters: [
        {
          in: "path",
          name: "hash",
          required: true,
          schema: { type: "string", pattern: "^[0-9a-f]{64}$" },
        },
      ],
      responses: {
        200: {
          description: "Reviewed GLB",
          content: {
            "model/gltf-binary": {
              schema: { type: "string", format: "binary" },
            },
          },
        },
        default: { description: "Unavailable" },
      },
    },
  };
  return {
    database: db,
    app,
    route,
    auth,
    openapi: {
      openapi: "3.1.0",
      info: { title: "ANATOMIX synthetic API", version: "1.0" },
      paths,
    },
  };
}
export type Router = ReturnType<typeof router>;
