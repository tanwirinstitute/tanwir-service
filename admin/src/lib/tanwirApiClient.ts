"use client";

import { getClientAuth } from "@/lib/firebaseClient";

/**
 * The browser calls the api service directly (it owns every Firestore and
 * Squarespace call), authenticated with the signed-in admin's Firebase ID
 * token. The api checks the token and authorizedUsers on every request.
 */
const API_URL = (process.env.NEXT_PUBLIC_TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

/** fetch() against the api with the current user's ID token attached. Throws if nobody is signed in. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const auth = getClientAuth();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  return fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
}
