import { isIPv4, Socket } from "node:net";
import {
  request,
  type IncomingMessage,
  type OutgoingHttpHeaders,
} from "node:http";
import { createServer } from "node:https";

export const port = 8443;
const upstream = "127.0.0.1:4173";
const toNumber = (ip: string) =>
  ip.split(".").reduce((n, octet) => n * 256 + Number(octet), 0);

export function subnet(address: string, prefix: number) {
  if (
    !isIPv4(address) ||
    !Number.isInteger(prefix) ||
    prefix < 8 ||
    prefix > 30
  )
    throw Error("Expected an IPv4 LAN with a valid prefix");
  const [a, b] = address.split(".").map(Number);
  const min =
    a === 10
      ? 8
      : a === 172 && b >= 16 && b <= 31
        ? 12
        : a === 192 && b === 168
          ? 16
          : 33;
  if (prefix < min) throw Error("Choose a private LAN address and subnet");
  const size = 2 ** (32 - prefix);
  const network = Math.floor(toNumber(address) / size) * size;
  return (peer: string) =>
    isIPv4(peer) &&
    toNumber(peer) > network &&
    toNumber(peer) < network + size - 1;
}

export function allowed(
  req: Pick<IncomingMessage, "url" | "method" | "headers">,
  authority: string,
) {
  const { url = "", method, headers } = req;
  if (
    headers.host !== authority ||
    (headers.origin !== undefined && headers.origin !== "https://" + authority)
  )
    return false;
  if (!/^\/(?!\/)/.test(url) || /[\\%?#]|\.\./.test(url)) return false;
  if (method === "POST")
    return headers["x-anatomix"] === "1" && url.startsWith("/api/v1/");
  return method === "GET" || method === "HEAD";
}

// Forward only the app's own routes and headers, always to the loopback lab.
export function gateway(
  address: string,
  prefix: number,
  cert: Buffer,
  key: Buffer,
) {
  const local = subnet(address, prefix);
  const server = createServer(
    {
      cert,
      key,
      minVersion: "TLSv1.2",
      requestTimeout: 30000,
      headersTimeout: 10000,
    },
    (req, res) => {
      const peer = req.socket.remoteAddress || "";
      if (!local(peer) || !allowed(req, address + ":" + port)) {
        res.writeHead(403, { Connection: "close" }).end("Unavailable");
        return;
      }
      const headers: OutgoingHttpHeaders = { host: upstream };
      for (const name of [
        "content-type",
        "content-length",
        "x-anatomix",
        "idempotency-key",
        "cookie",
        "accept",
      ]) {
        if (req.headers[name] !== undefined) headers[name] = req.headers[name];
      }
      if (req.headers.origin) headers.origin = "http://" + upstream;
      const unavailable = () => {
        if (!res.headersSent)
          res
            .writeHead(502, {
              "Content-Type": "text/plain",
              "Cache-Control": "no-store",
            })
            .end("ANATOMIX local server unavailable");
        else res.destroy();
      };
      const proxy = request(
        {
          host: "127.0.0.1",
          port: 4173,
          path: req.url,
          method: req.method,
          headers,
        },
        (reply) => {
          const output = { ...reply.headers };
          delete output.connection;
          delete output["keep-alive"];
          if (output["set-cookie"])
            output["set-cookie"] = output["set-cookie"].map(
              (s) => s + "; Secure",
            );
          res.writeHead(reply.statusCode || 502, output);
          reply.on("error", unavailable);
          reply.pipe(res);
        },
      );
      proxy.setTimeout(60000, () =>
        proxy.destroy(new Error("Upstream timeout")),
      );
      proxy.on("error", unavailable);
      req.on("error", () => proxy.destroy());
      res.on("close", () => {
        if (!res.writableFinished) proxy.destroy();
      });
      req.pipe(proxy);
    },
  );
  server.prependListener("connection", (socket) => {
    if (!(socket instanceof Socket) || !local(socket.remoteAddress || ""))
      socket.destroy();
  });
  return server;
}
