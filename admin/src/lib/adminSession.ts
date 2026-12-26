"use client";

import { useCallback, useSyncExternalStore } from "react";
import { redirect, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { clearUser } from "@/lib/browserMonitoring";
import { getClientAuth } from "@/lib/firebaseClient";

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

export async function endSession(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  await firebaseSignOut(getClientAuth()).catch(() => {});
  clearUser();
}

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
