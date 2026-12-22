import { z } from "zod";
import { jsonValueSchema } from "./firestore";

export const serviceAccountSchema = z
  .object({
    project_id: z.string(),
    client_email: z.string(),
    private_key: z.string(),
  })
  .transform((account) => ({
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key,
  }));
export type ServiceAccountCredentials = z.output<typeof serviceAccountSchema>;

export function parseServiceAccount(json: string): ServiceAccountCredentials {
  return serviceAccountSchema.parse(jsonValueSchema.parse(JSON.parse(json)));
}
