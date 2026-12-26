"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { identifyUser } from "@/lib/browserMonitoring";
import { getClientAuth } from "@/lib/firebaseClient";
import { useAuthUser } from "@/lib/adminSession";
import { authErrorMessage, sessionErrorMessage, sessionErrorSchema } from "./login";

type SignInState = { status: "idle" } | { status: "busy" } | { status: "error"; message: string };

export function useGoogleSignIn(next: string) {
  const router = useRouter();
  const [state, setState] = useState<SignInState>({ status: "idle" });
  const authReady = useAuthUser() !== undefined;

  async function signIn() {
    setState({ status: "busy" });
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const cred = await signInWithPopup(getClientAuth(), provider);
      const idToken = await cred.user.getIdToken();

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      if (!res.ok) {
        const body = sessionErrorSchema.parse(await res.json().catch(() => null));
        await signOut(getClientAuth());
        setState({ status: "error", message: sessionErrorMessage(body) });
        return;
      }

      identifyUser({ id: cred.user.uid, email: cred.user.email });

      router.replace(next);
      setState({ status: "idle" });
    } catch (err) {
      const message = authErrorMessage(err);
      setState(message === null ? { status: "idle" } : { status: "error", message });
    }
  }

  return {
    signIn,
    authReady,
    busy: state.status === "busy",
    error: state.status === "error" ? state.message : null,
  };
}
