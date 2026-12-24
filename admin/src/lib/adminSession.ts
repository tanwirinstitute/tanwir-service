"use client";

import { useCallback, useSyncExternalStore } from "react";
import { redirect, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebaseClient";

// Firebase auth exposed as an external store, so components read it during render
// instead of mirroring it into state from an effect.
// Snapshot: undefined = auth not resolved yet, null = signed out, User = signed in.
let authResolved = false;

function subscribeAuth(onChange: () => void): () => void {
  return onAuthStateChanged(getClientAuth(), () => {
    authResolved = true;
    onChange();
  });
}

function getAuthSnapshot(): User | null | undefined {
  return authResolved ? getClientAuth().currentUser : undefined;
}

function getServerAuthSnapshot(): undefined {
  return undefined;
}

export function useAuthUser(): User | null | undefined {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
}

/** Clears the server session cookie and the Firebase client session. */
export async function endSession(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  await firebaseSignOut(getClientAuth()).catch(() => {});
}

/**
 * Auth gate for admin pages. Redirects to /login during render once Firebase reports
 * no user. A 401/403 from the data store ends the session (see adminDataClient), which
 * flips the user to null and lands here, so pages don't need to watch for it.
 */
export function useAdminSession(path: string) {
  const router = useRouter();
  const user = useAuthUser();

  if (user === null) redirect(`/login?next=${encodeURIComponent(path)}`);

  const signOutAndRedirect = useCallback(async () => {
    await endSession();
    router.replace("/login");
  }, [router]);

  return { signedIn: user != null, signOutAndRedirect };
}
