// Isolated, actual Redis/Lua checks. No provider, credentials, resume data or network listener.
// Requires redis-server and redis-cli on PATH or REDIS_SERVER_PATH / REDIS_CLI_PATH.
import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { setTimeout } from "node:timers/promises";
import {
  reserveSharedAiBudget,
  SHARED_ATTEMPTS_KEY,
  SHARED_LEASES_KEY,
} from "../src/lib/shared-ai-budget.server.ts";
const dir = await mkdtemp(path.join(tmpdir(), "mmr-quota-"));
const socket = path.join(dir, "redis.sock");
const server = spawn(
  process.env.REDIS_SERVER_PATH || "redis-server",
  [
    "--port",
    "0",
    "--unixsocket",
    socket,
    "--unixsocketperm",
    "700",
    "--save",
    "",
    "--appendonly",
    "no",
    "--dir",
    dir,
  ],
  { stdio: "ignore" },
);
let startError;
server.on("error", (error) => {
  startError = error;
});
const exec = promisify(execFile);
const command = async (args) =>
  (
    await exec(process.env.REDIS_CLI_PATH || "redis-cli", [
      "-s",
      socket,
      "--raw",
      ...args.map(String),
    ])
  ).stdout.trim();
const env = {
  AI_BUDGET_REST_URL: "https://synthetic-budget.upstash.io",
  AI_BUDGET_REST_TOKEN: "synthetic-counter-token",
};
const redisAdapter = async (_url, options) => {
  const value = await command(JSON.parse(String(options.body)));
  if (!/^-?\d+$/.test(value)) throw new Error("Unexpected local Redis result");
  return Response.json({ result: Number(value) });
};
const reserve = () => reserveSharedAiBudget(env, redisAdapter);
const reset = () => command(["DEL", SHARED_ATTEMPTS_KEY, SHARED_LEASES_KEY]);
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (startError) throw startError;
    try {
      ready = (await command(["PING"])) === "PONG";
    } catch {
      /* Starting. */
    }
    if (ready) break;
    await setTimeout(30);
  }
  assert.ok(ready, "An isolated Redis server must be available; this test never silently skips");
  const concurrent = await Promise.allSettled(Array.from({ length: 12 }, reserve));
  const accepted = concurrent.filter((result) => result.status === "fulfilled");
  assert.equal(accepted.length, 2);
  for (const result of concurrent.filter((result) => result.status === "rejected"))
    assert.equal(result.reason.message, "RATE_LIMIT");
  for (const result of accepted) await result.value();
  assert.equal(await command(["ZCARD", SHARED_ATTEMPTS_KEY]), "2");
  assert.equal(await command(["ZCARD", SHARED_LEASES_KEY]), "0");
  // A new client has no local counter state, but sees the prior accepted attempts.
  const releaseNewClient = await reserveSharedAiBudget(env, redisAdapter);
  await releaseNewClient();
  assert.equal(await command(["ZCARD", SHARED_ATTEMPTS_KEY]), "3");
  await reset();
  const clock = Number((await command(["TIME"])).split("\n")[0]) * 1000;
  await command([
    "ZADD",
    SHARED_ATTEMPTS_KEY,
    ...Array.from({ length: 10 }, (_, i) => [clock - 1000, `recent-${i}`]).flat(),
  ]);
  await assert.rejects(reserve(), /RATE_LIMIT/);
  await reset();
  await command([
    "ZADD",
    SHARED_ATTEMPTS_KEY,
    ...Array.from({ length: 60 }, (_, i) => [clock - 700000, `daily-${i}`]).flat(),
  ]);
  await assert.rejects(reserve(), /RATE_LIMIT/);
  await reset();
  await command(["ZADD", SHARED_ATTEMPTS_KEY, clock - 86410000, "expired-attempt"]);
  await command(["ZADD", SHARED_LEASES_KEY, clock - 1000, "expired-lease"]);
  const release = await reserve();
  assert.equal(await command(["ZCARD", SHARED_ATTEMPTS_KEY]), "1");
  assert.equal(await command(["ZCARD", SHARED_LEASES_KEY]), "1");
  assert.ok(Number(await command(["TTL", SHARED_ATTEMPTS_KEY])) > 86400);
  assert.ok(Number(await command(["TTL", SHARED_LEASES_KEY])) > 90);
  await release();
  assert.equal(await command(["ZCARD", SHARED_ATTEMPTS_KEY]), "1", "attempts are never refunded");
  console.log(
    "PASS actual Redis/Lua: atomic concurrent reservations, shared client state, rolling and daily quotas, expiry and no refunds",
  );
} finally {
  if (server.pid && server.exitCode === null) {
    const ended = once(server, "exit");
    server.kill("SIGTERM");
    await ended;
  }
  await rm(dir, { recursive: true, force: true });
}
