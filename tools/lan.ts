// Optional Windows HTTPS front end for one ANATOMIX synthetic lab.
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { X509Certificate, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { gateway, port, subnet } from "./lan-gateway.ts";

const root = ".local/lan";
mkdirSync(root, { recursive: true });
const stop = join(root, "stop");
const stopToken = () => (existsSync(stop) ? readFileSync(stop, "utf8") : "");
if (process.argv[2] === "stop") {
  writeFileSync(stop, randomUUID());
  console.log(
    "LAN stop requested. Allow two seconds for the listener to close.",
  );
  process.exit(0);
}
if (
  process.env.NODE_ENV === "production" ||
  process.env.NODE_ENV === "test" ||
  process.env.CLINICAL_ENABLED === "true" ||
  (process.env.PORT && process.env.PORT !== "4173")
)
  throw Error("Only the local synthetic lab on port 4173 can be shared.");

async function privateInterfaces() {
  const { stdout: json } = await promisify(execFile)(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; ConvertTo-Json -Compress -InputObject @(Get-NetConnectionProfile -NetworkCategory Private | Select-Object -ExpandProperty InterfaceAlias)",
    ],
    { windowsHide: true, encoding: "utf8", timeout: 15000 },
  );
  return JSON.parse(json) as string[];
}
const interfaces = await privateInterfaces();
const candidates = Object.entries(networkInterfaces()).flatMap(([nic, ips]) =>
  (ips ?? [])
    .filter(
      (i) =>
        interfaces.includes(nic) &&
        !i.internal &&
        i.family === "IPv4" &&
        i.cidr &&
        (!process.argv[2] || process.argv[2] === i.address),
    )
    .map((i) => ({ nic, address: i.address, cidr: i.cidr! })),
);
if (candidates.length !== 1)
  throw Error(
    "Use one trusted Windows Private network. For multiple interfaces specify the IP with npm.cmd run lan -- <IPv4>.",
  );
const [{ address, cidr, nic }] = candidates;
const prefix = Number(cidr.split("/")[1]);
subnet(address, prefix);
const folder = join(root, address);
mkdirSync(folder, { recursive: true });
const crt = join(folder, "server.crt"),
  pem = join(folder, "server.key");
if (!existsSync(crt) && !existsSync(pem)) {
  const gitSSL = "C:/Program Files/Git/usr/bin/openssl.exe";
  execFileSync(
    existsSync(gitSSL) ? gitSSL : "openssl.exe",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-noenc",
      "-days",
      "365",
      "-sha256",
      "-subj",
      "/CN=ANATOMIX 360 Local Lab",
      "-addext",
      "subjectAltName=IP:" + address,
      "-addext",
      "basicConstraints=critical,CA:FALSE",
      "-addext",
      "keyUsage=critical,digitalSignature",
      "-addext",
      "extendedKeyUsage=serverAuth",
      "-keyout",
      pem,
      "-out",
      crt,
    ],
    { windowsHide: true },
  );
}
const cert = readFileSync(crt),
  identity = new X509Certificate(cert);
if (!identity.checkIP(address) || Date.parse(identity.validTo) <= Date.now())
  throw Error("Renew the local certificate before sharing.");
const html = readFileSync("dist/index.html", "utf8");
const marker = stopToken();
const server = gateway(address, prefix, cert, readFileSync(pem));
const origin = "https://" + address + ":" + port;
const check = async () => {
  const response = await fetch("http://127.0.0.1:4173/", {
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (
    !response.ok ||
    (await response.text()) !== html ||
    !html.includes("ANATOMIX 360")
  )
    throw Error(
      "Unexpected local application on port 4173. Restart the local lab first.",
    );
};
let closeLab: (() => Promise<void>) | undefined;
try {
  await check();
} catch (err) {
  if ((err as { cause?: NodeJS.ErrnoException }).cause?.code !== "ECONNREFUSED")
    throw err;
  ({ closeLab } = await import("../apps/api/main.ts"));
  await check();
}
await new Promise<void>((ready, reject) => {
  server.once("error", reject);
  server.listen(port, address, ready);
});
console.log("ANATOMIX 360 • synthetic data only • " + nic + " " + cidr);
console.log(origin);
console.log("Certificate SHA-256", identity.fingerprint256);
console.log("Stop sharing with npm.cmd run lan:stop");
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  clearInterval(poll);
  clearInterval(profile);
  server.close();
  server.closeAllConnections();
  console.log("LAN listener closed.");
  void closeLab?.();
}
const poll = setInterval(() => {
  if (
    stopToken() !== marker ||
    !networkInterfaces()[nic]?.some((i) => i.cidr === cidr)
  )
    shutdown();
}, 1000);
const profile = setInterval(async () => {
  try {
    if (!(await privateInterfaces()).includes(nic)) shutdown();
  } catch {
    shutdown();
  }
}, 60000);
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
