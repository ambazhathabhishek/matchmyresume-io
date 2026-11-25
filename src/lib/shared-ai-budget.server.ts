// Server-only atomic quota. Stores random call IDs and timestamps, never resume data or IPs.
export function sharedBudgetConfig(environment: Record<string, string | undefined>) {
  const raw = environment.AI_BUDGET_REST_URL;
  const token = environment.AI_BUDGET_REST_TOKEN;
  if (!raw || !token || token.length < 16 || token.length > 4096 || /\s/.test(token)) return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !/^[a-z0-9-]+\.upstash\.io$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      !["", "/"].includes(url.pathname)
    )
      return null;
    return { url: url.origin, token };
  } catch {
    return null;
  }
}

// Redis TIME is authoritative. EVAL makes pruning, checking and reserving indivisible
// across instances. Same hash tag keeps both keys in one Redis cluster slot.
export const SHARED_RESERVATION_SCRIPT = `
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - 86400000)
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
if redis.call('ZCARD', KEYS[2]) >= 2
  or redis.call('ZCARD', KEYS[1]) >= 60
  or redis.call('ZCOUNT', KEYS[1], now - 600000, '+inf') >= 10 then
  return 0
end
redis.call('ZADD', KEYS[1], now, ARGV[1])
redis.call('EXPIRE', KEYS[1], 86460)
redis.call('ZADD', KEYS[2], now + 90000, ARGV[1])
redis.call('EXPIRE', KEYS[2], 120)
return 1
`;
export const SHARED_ATTEMPTS_KEY = "matchmyresume:{ai-budget}:attempts:v1";
export const SHARED_LEASES_KEY = "matchmyresume:{ai-budget}:leases:v1";

export async function reserveSharedAiBudget(
  environment: Record<string, string | undefined>,
  fetchImplementation: typeof fetch = fetch,
) {
  const config = sharedBudgetConfig(environment);
  if (!config) throw new Error("SERVICE_UNAVAILABLE");
  async function command(args: (string | number)[]) {
    try {
      const response = await fetchImplementation(config!.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${config!.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(args),
        redirect: "error",
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new Error("SERVICE_UNAVAILABLE");
      const json: unknown = await response.json();
      if (!json || typeof json !== "object" || "error" in json || !("result" in json))
        throw new Error("SERVICE_UNAVAILABLE");
      return (json as { result: unknown }).result;
    } catch {
      throw new Error("SERVICE_UNAVAILABLE");
    }
  }
  const callId = crypto.randomUUID();
  const result = await command([
    "EVAL",
    SHARED_RESERVATION_SCRIPT,
    2,
    SHARED_ATTEMPTS_KEY,
    SHARED_LEASES_KEY,
    callId,
  ]);
  if (result === 0) throw new Error("RATE_LIMIT");
  if (result !== 1) throw new Error("SERVICE_UNAVAILABLE");
  let released = false;
  return async () => {
    if (released) return;
    released = true;
    // Attempts are never refunded: even a failed/ambiguous provider call consumes budget.
    // Failed cleanup leaves the lease in place until its 90-second expiry, failing safely.
    try {
      await command(["ZREM", SHARED_LEASES_KEY, callId]);
    } catch {
      /* Lease expires. */
    }
  };
}
