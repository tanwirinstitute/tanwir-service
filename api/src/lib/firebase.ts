import { applicationDefault, cert, getApps, initializeApp, type Credential } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { parseServiceAccount } from "@tanwir/shared/firebaseServiceAccount";
import type { Thrown } from "@tanwir/shared/errors";

const firestoreErrorSchema = z.object({ code: z.number() });

export function firestoreErrorCode(error: Thrown): number | null {
  const parsed = firestoreErrorSchema.safeParse(error);
  return parsed.success ? parsed.data.code : null;
}

function buildCredential(): Credential {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const json = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf-8");
    return cert(parseServiceAccount(json));
  }

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }

  return applicationDefault();
}

function ensureInitialized(): void {
  if (!getApps().length) {
    initializeApp({ credential: buildCredential() });
  }
}

export function getDb(): Firestore {
  ensureInitialized();
  return getFirestore();
}

export function getAdminAuth(): Auth {
  ensureInitialized();
  return getAuth();
}
