import { createHmac, timingSafeEqual } from "node:crypto";
const JOB_ID = /^[a-zA-Z0-9_-]{8,128}$/;
export function signJob(job: string, key: string, now = Date.now()): string {
  if (!JOB_ID.test(job)) throw new Error("Invalid job ID");
  const signed = job + "." + String(now + 15 * 60_000);
  return signed + "." + createHmac("sha256", key).update("nerpucode/document/" + signed).digest("hex");
}
export function verifyJob(token: string, key: string, now = Date.now()): string | null {
  const [job, expiration, signature, ...rest] = token.split(".");
  if (rest.length || !JOB_ID.test(job || "") || !/^\d+$/.test(expiration || "") || !/^[a-f0-9]{64}$/.test(signature || "") || Number(expiration) <= now) return null;
  const expected = createHmac("sha256", key).update("nerpucode/document/" + job + "." + expiration).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return null;
  return job;
}
