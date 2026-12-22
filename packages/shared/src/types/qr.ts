import { z } from "zod";
import { qrDesignInputSchema, storedQrDesignSchema } from "../qrDesign";

export const qrLinkActorSchema = z.object({
  uid: z.string(),
  email: z.string().nullable(),
  name: z.string().nullable(),
});
export type QrLinkActor = z.infer<typeof qrLinkActorSchema>;

export const qrLinkRecordSchema = z.object({
  slug: z.string(),
  label: z.string(),
  targetUrl: z.string(),
  design: storedQrDesignSchema,
  scanCount: z.number(),
  lastScannedAt: z.string().nullable(),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
  createdBy: qrLinkActorSchema,
});
export type QrLinkRecord = z.infer<typeof qrLinkRecordSchema>;

export const createQrLinkRequestSchema = z.object({
  label: z.string({ error: "label and targetUrl are required" }),
  targetUrl: z.string({ error: "label and targetUrl are required" }),
  slug: z.string().optional(),
  design: qrDesignInputSchema.optional(),
});
export type CreateQrLinkRequest = z.input<typeof createQrLinkRequestSchema>;

export const updateQrLinkRequestSchema = z.object({
  label: z.string().optional(),
  targetUrl: z.string().optional(),
  design: qrDesignInputSchema.optional(),
});
export type UpdateQrLinkRequest = z.input<typeof updateQrLinkRequestSchema>;
