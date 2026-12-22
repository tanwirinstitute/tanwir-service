import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateDiscountCode } from "@/lib/discountCode";
import { createDiscount, SquarespaceApiError } from "@/lib/squarespace";
import { discountCreateCounter } from "@/lib/telemetry";
import { errorMessage } from "@tanwir/shared/errors";
import { z } from "zod";
import { parseBody } from "@tanwir/shared/http";

const VALID_DISCOUNTS = [25, 50, 75, 100];
const CODE_SEGMENT_PATTERN = /^[A-Z0-9]{2,6}$/;
const DEFAULT_TYPE = "FAID";
const DEFAULT_VALID_DAYS = 14;
const MAX_PROMO_CODE_ATTEMPTS = 3;

const codeSegment = (fallback: string, message: string) =>
  z
    .string()
    .nullish()
    .transform((value) => (value || fallback).toUpperCase())
    .pipe(z.string().regex(CODE_SEGMENT_PATTERN, message));

const discountPercentageMessage = `discountPercentage must be one of ${VALID_DISCOUNTS.join(", ")}`;
const validDaysMessage = "validDays must be a positive integer";

const createDiscountCodeRequestSchema = z.object({
  type: codeSegment(DEFAULT_TYPE, "type must be 2-6 uppercase letters/digits"),
  programCode: codeSegment("", "programCode must be 2-6 uppercase letters/digits"),
  discountPercentage: z
    .number({ error: discountPercentageMessage })
    .refine((value) => VALID_DISCOUNTS.includes(value), discountPercentageMessage),
  name: z.string().optional(),
  validDays: z
    .number({ error: validDaysMessage })
    .int(validDaysMessage)
    .positive(validDaysMessage)
    .default(DEFAULT_VALID_DAYS),
  maxUsesAllowed: z.number().optional(),
});

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;

  const parsed = await parseBody(request, createDiscountCodeRequestSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  const { type, programCode, discountPercentage, validDays } = body;

  const validFrom = new Date();
  const validTo = new Date(validFrom.getTime() + validDays * 24 * 60 * 60 * 1000);
  const name = body.name || `${type} ${discountPercentage}% - ${programCode}`;

  for (let attempt = 1; attempt <= MAX_PROMO_CODE_ATTEMPTS; attempt++) {
    const code = generateDiscountCode({ type, programCode, discountPercentage });

    try {
      const discount = await createDiscount({
        name,
        promoCode: code,
        percentage: discountPercentage,
        validFrom,
        validTo,
        isOncePerCustomer: true,
        maxUsesAllowed: body.maxUsesAllowed,
      });

      discountCreateCounter.add(1, { outcome: "created" });
      return NextResponse.json({ success: true, code, discount });
    } catch (error) {
      const isCodeConflict = error instanceof SquarespaceApiError && error.payload?.subtype === "PROMO_CODE_CONFLICT";
      if (isCodeConflict && attempt < MAX_PROMO_CODE_ATTEMPTS) {
        continue;
      }

      console.error("Failed to create Squarespace discount:", error);
      if (error instanceof SquarespaceApiError) {
        discountCreateCounter.add(1, { outcome: "rejected" });
        return NextResponse.json(
          { success: false, message: "Squarespace API rejected the discount", error: error.payload ?? error.message },
          { status: error.status }
        );
      }
      discountCreateCounter.add(1, { outcome: "error" });
      return NextResponse.json(
        { success: false, message: "Failed to create discount", error: errorMessage(error) },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ success: false, message: "Failed to create discount" }, { status: 500 });
}
