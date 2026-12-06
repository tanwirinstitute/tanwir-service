import { applicationDefault, cert, getApps, initializeApp, type Credential } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

/**
 * Firebase Auth only (login session cookies). Admin never touches Firestore:
 * every data read and write goes through the api service (api/src).
 */
function buildCredential(): Credential {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const json = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf-8");
    return cert(JSON.parse(json));
  }

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }

  return applicationDefault();
}

export function getAdminAuth(): Auth {
  if (!getApps().length) {
    initializeApp({ credential: buildCredential() });
  }
  return getAuth();
}
