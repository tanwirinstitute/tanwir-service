"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Stack } from "@/components/ui";
import { safeNext } from "./_lib/login";
import { useGoogleSignIn } from "./_lib/useGoogleSignIn";

export default function LoginClient() {
  const next = safeNext(useSearchParams().get("next"));
  const { signIn, authReady, busy, error } = useGoogleSignIn(next);

  return (
    <main className="login-shell">
      <div className="login-card">
        <Image src="/logo.webp" alt="Tanwir Institute" width={46} height={50} className="brand-logo" priority />
        <h1>Tanwir Admin</h1>
        <p>Sign in with your authorized Google account.</p>

        <Stack>
          <Button block onClick={signIn} loading={busy} disabled={!authReady}>
            {busy ? "Signing in…" : "Sign in with Google"}
          </Button>
          {error && <Alert>{error}</Alert>}
        </Stack>
      </div>
    </main>
  );
}
