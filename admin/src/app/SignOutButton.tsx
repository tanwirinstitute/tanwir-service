"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { faro } from "@grafana/faro-web-sdk";
import { getClientAuth } from "@/lib/firebaseClient";
import { Button } from "@/components/ui";

/** `className` is for layout/spacing only. */
export default function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const onClick = useCallback(async () => {
    setBusy(true);
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    await signOut(getClientAuth()).catch(() => {});
    try {
      faro?.api?.resetUser();
    } catch {
    }
    router.replace("/login");
  }, [router]);

  return (
    <Button size="sm" className={className} onClick={onClick} loading={busy}>
      {busy ? "Signing out…" : "Sign out"}
    </Button>
  );
}
