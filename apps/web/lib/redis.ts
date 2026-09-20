import { createClient, type RedisClientType } from "redis";

let client: RedisClientType | undefined;
let connecting: Promise<unknown> | undefined;

export async function getRedis() {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL required");
  client ??= createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true, socket: { connectTimeout: 5_000, reconnectStrategy: false } })
    .on("error", () => console.error("redis.connection_failed"));
  if (!client.isOpen) connecting ??= client.connect().finally(() => { connecting = undefined; });
  if (connecting) await connecting;
  return client;
}
