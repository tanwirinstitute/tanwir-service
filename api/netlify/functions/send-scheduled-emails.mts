import { z } from "zod";

const RUNS_PER_MINUTE = 2;

const runResponseSchema = z
  .object({
    success: z.boolean().optional(),
    outcome: z.string().optional(),
    rateLimited: z.boolean().optional(),
    message: z.string().optional(),
  })
  .catch({});

export default async function sendScheduledEmails(): Promise<void> {
  const origin = (process.env.URL ?? "https://api.tanwir.institute").replace(/\/$/, "");
  const token = process.env.SYNC_API_TOKEN;
  if (!token) {
    console.error("SYNC_API_TOKEN is not set; scheduled emails cannot run");
    return;
  }

  for (let run = 0; run < RUNS_PER_MINUTE; run += 1) {
    const response = await fetch(`${origin}/api/email/scheduled/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = runResponseSchema.parse(await response.json().catch(() => null));
    if (!response.ok || !body.success) {
      console.error(`Scheduled email run failed (${response.status}):`, body.message ?? "no message");
      return;
    }
    console.log(`Scheduled email run: ${body.outcome}${body.rateLimited ? " (rate limited)" : ""}`);
    if (body.outcome !== "progress" || body.rateLimited) return;
  }
}

export const config = {
  schedule: "* * * * *",
};
