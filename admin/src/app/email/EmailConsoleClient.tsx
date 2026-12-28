"use client";

import type { CourseCatalogEntry, EventCatalogEntry, SectionCatalogEntry } from "@tanwir/shared/types/email";
import { PageShell } from "@/components/page";
import AudiencePicker from "./_components/AudiencePicker";
import ComposeForm from "./_components/ComposeForm";
import EmailPreview from "./_components/EmailPreview";
import RecipientList from "./_components/RecipientList";
import ScheduledEmails from "./_components/ScheduledEmails";
import SendConfirmDialog from "./_components/SendConfirmDialog";
import SendHistory from "./_components/SendHistory";
import SendProgress from "./_components/SendProgress";
import { DoneSummary, ScheduledSummary } from "./_components/SendSummary";
import ViewTabs from "./_components/ViewTabs";
import { useEmailConsole } from "./_lib/useEmailConsole";

interface Props {
  adminEmail: string | null;
  courses: CourseCatalogEntry[];
  sections: SectionCatalogEntry[];
  events: EventCatalogEntry[];
}

export default function EmailConsoleClient({ adminEmail, courses, sections, events }: Props) {
  const vm = useEmailConsole({ courses, sections, events });
  const { view, setView, audience, preview, flow, startOver } = vm;
  const { state } = flow;
  const composing = view === "compose";

  return (
    <PageShell title="Email Console" subtitle="Compose and send email to students">
      <ViewTabs view={view} onChange={setView} historyDisabled={state.phase === "sending"} />

      {!composing ? (
        <>
          <ScheduledEmails />
          <SendHistory />
        </>
      ) : state.phase === "scheduled" ? (
        <ScheduledSummary
          subject={vm.subject}
          audienceLabel={audience.label}
          at={state.at}
          onViewScheduled={() => setView("history")}
          onStartOver={startOver}
        />
      ) : state.phase === "done" ? (
        <DoneSummary progress={state.progress} historySaved={state.historySaved} onStartOver={startOver} />
      ) : (
        <div className="ec-layout">
          <ComposeForm
            templates={vm.templates}
            editorVersion={vm.editorVersion}
            bodyHtml={vm.bodyHtml}
            audienceFields={<AudiencePicker audience={audience} />}
            subject={vm.subject}
            onSubjectChange={vm.setSubject}
            onBodyChange={vm.setBodyHtml}
            error={state.phase === "idle" ? state.error : null}
            canCompose={vm.canCompose}
            canSend={vm.canSend}
            test={vm.test}
            adminEmail={adminEmail}
            onSendTest={() => void vm.sendTest()}
            resolving={preview.loading}
            audienceLabel={audience.label}
            onSend={flow.open}
          />
          <div className="ec-side">
            <RecipientList hasSelection={audience.hasSelection} preview={preview} />
            <EmailPreview layout={vm.layout} subject={vm.subject} bodyHtml={vm.bodyHtml} />
          </div>
        </div>
      )}

      {composing && state.phase === "confirming" && (
        <SendConfirmDialog
          recipientCount={preview.recipients?.length ?? 0}
          audienceLabel={audience.label}
          draft={state.draft}
          scheduling={state.scheduling}
          scheduleError={state.scheduleError}
          onModeChange={flow.setMode}
          onScheduleAtChange={flow.setScheduleAt}
          onCancel={flow.cancel}
          onSendNow={() => void flow.sendNow()}
          onSchedule={() => void flow.schedule()}
        />
      )}

      {composing && state.phase === "sending" && <SendProgress progress={state.progress} />}
    </PageShell>
  );
}
