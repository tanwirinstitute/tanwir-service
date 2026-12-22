import { applicationDefault, cert, getApps, initializeApp, type Credential } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { parseServiceAccount } from "@tanwir/shared/firebaseServiceAccount";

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

export function getAdminAuth(): Auth {
  if (!getApps().length) {
    initializeApp({ credential: buildCredential() });
  }
  return getAuth();
}
