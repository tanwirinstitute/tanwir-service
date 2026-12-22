"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { faro } from "@grafana/faro-web-sdk";
import { getClientAuth } from "@/lib/firebaseClient";
import { z } from "zod";
import { errorMessage } from "@tanwir/shared/errors";

const sessionErrorSchema = z.object({ error: z.string().optional() }).catch({});
const authErrorSchema = z.object({ code: z.string() });

function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/";
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getClientAuth()
      .authStateReady()
      .catch(() => {})
      .then(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function signIn() {
    setBusy(true);
    setError(null);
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
        setError(
          body.error === "not_authorized"
            ? "That account isn't authorized for the admin dashboard."
            : "Sign-in failed. Please try again."
        );
        return;
      }

      try {
        faro?.api?.setUser({ id: cred.user.uid, email: cred.user.email ?? undefined });
      } catch {
      }

      router.replace(next);
    } catch (err) {
      const code = authErrorSchema.safeParse(err).data?.code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        return;
      }
      if (code === "auth/popup-blocked") {
        setError("Your browser blocked the sign-in window. Allow popups for this site and try again.");
        return;
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-card">
        <Image src="/logo.webp" alt="Tanwir Institute" width={46} height={50} className="brand-logo" priority />
        <h1>Tanwir Admin</h1>
        <p>Sign in with your authorized Google account.</p>

        <button type="button" className="login-btn" onClick={signIn} disabled={busy || !authReady}>
          {busy ? "Signing in…" : "Sign in with Google"}
        </button>

        {error && <p className="login-error">{error}</p>}
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="login-shell" />}>
      <LoginForm />
    </Suspense>
  );
}
