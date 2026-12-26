"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { endSession } from "@/lib/adminSession";
import { Button } from "@/components/ui";

export default function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const onClick = useCallback(async () => {
    setBusy(true);
    await endSession();
    router.replace("/login");
  }, [router]);

  return (
    <Button size="sm" className={className} onClick={onClick} loading={busy}>
      {busy ? "Signing out…" : "Sign out"}
    </Button>
  );
}
