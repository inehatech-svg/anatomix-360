import test from "node:test";
import assert from "node:assert/strict";
import { allowed, subnet } from "../tools/lan-gateway.ts";

test("LAN listener accepts only directly attached private IPv4 hosts", () => {
  const permits = subnet("192.168.12.50", 25);
  assert.ok(permits("192.168.12.1"));
  assert.ok(permits("192.168.12.126"));
  for (const host of [
    "192.168.12.127",
    "192.168.12.0",
    "192.168.12.128",
    "192.168.13.1",
    "10.0.0.1",
    "127.0.0.1",
    "::1",
    "invalid",
  ])
    assert.equal(permits(host), false);
  assert.throws(() => subnet("0.0.0.0", 0));
  assert.throws(() => subnet("203.0.113.71", 24));
  assert.throws(() => subnet("172.16.0.1", 8));
  assert.throws(() => subnet("192.168.12.50", 15));
  assert.ok(subnet("172.18.1.50", 24)("172.18.1.20"));
  assert.ok(subnet("10.0.0.50", 24)("10.0.0.20"));
});
test("LAN binds requests to one host and origin and keeps the app POST guard", () => {
  const host = "192.168.12.50:8443";
  const headers = { host, origin: "https://" + host, "x-anatomix": "1" };
  const req = { url: "/api/v1/login", headers, method: "POST" };
  assert.ok(allowed(req, host));
  assert.ok(
    allowed({ url: "/geometry", method: "GET", headers: { host } }, host),
  );
  for (const other of [
    { ...req, headers: { host } },
    { ...req, headers: { ...headers, origin: "null" } },
    { ...req, headers: { ...headers, origin: "http://" + host } },
    { ...req, headers: { ...headers, host: "localhost:4173" } },
    { ...req, url: "//example.test" },
    { ...req, url: "http://example.test/" },
    { ...req, url: "/api/v1/../test" },
    { ...req, method: "PUT" },
    { ...req, url: "/geometry" },
  ])
    assert.equal(allowed(other, host), false);
});
