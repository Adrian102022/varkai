import { isIP } from "node:net";

const target = new URL(process.argv[2] ?? "http://127.0.0.1:3000/");
const total = Number(process.argv[3] ?? 60);
const concurrency = Number(process.argv[4] ?? 6);
if (!["127.0.0.1", "[::1]"].includes(target.hostname) ||
  !isIP(target.hostname.replace(/[\[\]]/g, "")) || target.protocol !== "http:" ||
  target.username || target.password || !Number.isInteger(total) || total < 1 || total > 2000 ||
  !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
  throw new Error("Usa una URL HTTP local, entre 1 y 2000 solicitudes y concurrencia de 1 a 32.");
}

const headers = process.env.VARK_LOAD_TEST_COOKIE ? { cookie: process.env.VARK_LOAD_TEST_COOKIE } : undefined;
const durations = [];
const statuses = {};
let started = 0;
const start = performance.now();
await Promise.all(Array.from({ length: Math.min(total, concurrency) }, async () => {
  while (started++ < total) {
    const before = performance.now();
    let status;
    try {
      const response = await fetch(target, { redirect: "manual", headers, signal: AbortSignal.timeout(10_000) });
      await response.arrayBuffer();
      status = response.status;
    } catch {
      status = "error";
    }
    statuses[status] = (statuses[status] ?? 0) + 1;
    durations.push(performance.now() - before);
  }
}));
const elapsed = (performance.now() - start) / 1000;
durations.sort((a, b) => a - b);
const percentile = p => Math.round(durations[Math.ceil(durations.length * p) - 1]);
console.log(JSON.stringify({ total, concurrency, statuses, requestsPerSecond: +(total / elapsed).toFixed(1),
  p50Ms: percentile(0.5), p95Ms: percentile(0.95) }, null, 2));
process.exitCode = Object.keys(statuses).every(status => status.startsWith("2")) ? 0 : 1;
