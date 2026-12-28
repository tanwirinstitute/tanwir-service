import type { Templates } from "../_lib/useTemplates";
import TemplateControls from "./TemplateControls";
import type { ReactNode } from "react";
import { Alert, Button, Field, Stack, TextInput } from "@/components/ui";
import type { TestState } from "../_lib/useEmailConsole";
import RichTextEditor from "./RichTextEditor";

interface Props {
  templates: Templates;
  editorVersion: number;
  bodyHtml: string;
  audienceFields: ReactNode;
  subject: string;
  onSubjectChange: (value: string) => void;
  onBodyChange: (html: string) => void;
  error: string | null;
  canCompose: boolean;
  canSend: boolean;
  test: TestState;
  adminEmail: string | null;
  onSendTest: () => void;
  resolving: boolean;
  audienceLabel: string;
  onSend: () => void;
}

export default function ComposeForm({
  templates,
  editorVersion,
  bodyHtml,
  audienceFields,
  subject,
  onSubjectChange,
  onBodyChange,
  error,
  canCompose,
  canSend,
  test,
  adminEmail,
  onSendTest,
  resolving,
  audienceLabel,
  onSend,
}: Props) {
  return (
    <Stack gap="lg" className="ec-panel">
      <Stack gap="lg">
        {audienceFields}
        <TemplateControls templates={templates} canCompose={canCompose} />

        <Field label="Subject" htmlFor="ec-subject">
          <TextInput id="ec-subject" value={subject} onValueChange={onSubjectChange} placeholder="Subject line" />
        </Field>

        <Field
          label="Message"
          hint="Use the name tag to insert each recipient's first/last name where you want a personalized greeting."
        >
          <RichTextEditor key={editorVersion} initialHtml={bodyHtml} onChange={onBodyChange} />
        </Field>
      </Stack>

      {error && <Alert>{error}</Alert>}

      <div className="ec-actions">
        <div className="ec-test-action">
          <Button disabled={!canCompose} loading={test.status === "sending"} onClick={onSendTest}>
            {test.status === "sending" ? "Sending test…" : "Send test to myself"}
          </Button>
          {test.status === "sent" && <span className="ec-test-status ec-test-ok">Sent to {adminEmail}</span>}
          {test.status === "error" && <span className="ec-test-status ec-test-fail">{test.error}</span>}
        </div>

        <Button variant="primary" disabled={!canSend} loading={resolving} onClick={onSend}>
          {resolving ? "Resolving recipients…" : `Send to ${audienceLabel}`}
        </Button>
      </div>
    </Stack>
  );
}
