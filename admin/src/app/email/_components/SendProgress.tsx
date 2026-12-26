"use client";

import { useEffect, useState } from "react";
import { Hint } from "@/components/ui";
import { GMAIL_SENDS_PER_MINUTE } from "@tanwir/shared/emailRateLimit";
import type { BlastProgress } from "../_lib/runBlast";

export default function SendProgress({ progress }: { progress: BlastProgress }) {
  return (
    <div className="ec-modal-backdrop">
      <div className="ec-modal">
        <h2>Sending…</h2>
        <div className="ec-progress-bar">
          <div className="ec-progress-fill" style={{ width: `${((progress.sent + progress.failed) / progress.total) * 100}%` }} />
        </div>
        <p>
          {progress.sent + progress.failed} of {progress.total} processed ({progress.sent} sent
          {progress.failed > 0 ? `, ${progress.failed} failed` : ""})
        </p>
        {progress.resumeAt !== null && <ResumeCountdown resumeAt={progress.resumeAt} />}
        <Hint>Gmail allows about {GMAIL_SENDS_PER_MINUTE} emails a minute, so large sends pause between batches. Keep this tab open.</Hint>
      </div>
    </div>
  );
}

function ResumeCountdown({ resumeAt }: { resumeAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((resumeAt - now) / 1000));
  return <Hint>Pausing for Gmail&apos;s sending limit. Resuming in {seconds}s…</Hint>;
}
