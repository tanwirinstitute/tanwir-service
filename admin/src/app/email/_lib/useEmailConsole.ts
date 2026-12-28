"use client";

import { useCallback, useMemo, useState } from "react";
import { errorMessage } from "@tanwir/shared/errors";
import { useUrlParam } from "@/lib/useUrlState";
import { sendTestEmail, type EmailContent } from "./emailApi";
import { useAudience, type AudienceCatalog } from "./useAudience";
import { useRecipientPreview } from "./useRecipientPreview";
import { useTemplates } from "./useTemplates";
import { useSendFlow } from "./useSendFlow";

export type ConsoleView = "compose" | "history";
const CONSOLE_VIEWS: readonly ConsoleView[] = ["compose", "history"];

export type TestState = { status: "idle" } | { status: "sending" } | { status: "sent" } | { status: "error"; error: string };
const TEST_IDLE: TestState = { status: "idle" };

function useSendTest(content: EmailContent) {
  const [test, setTest] = useState<TestState>(TEST_IDLE);
  const sendTest = useCallback(async () => {
    setTest({ status: "sending" });
    try {
      await sendTestEmail(content);
      setTest({ status: "sent" });
    } catch (err) {
      setTest({ status: "error", error: errorMessage(err) });
    }
  }, [content]);
  const resetTest = useCallback(() => setTest(TEST_IDLE), []);
  return { test, sendTest, resetTest };
}

export function useEmailConsole(catalog: AudienceCatalog) {
  const [view, setView] = useUrlParam("view", "compose", CONSOLE_VIEWS);
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [layout, setLayout] = useState<EmailContent["layout"]>("standard");
  const content = useMemo(() => ({ subject, bodyHtml, layout }), [subject, bodyHtml, layout]);

  const audience = useAudience(catalog);
  const preview = useRecipientPreview(audience.request);
  const { test, sendTest, resetTest } = useSendTest(content);
  const [editorVersion, setEditorVersion] = useState(0);
  const templates = useTemplates(content, (draft) => {
    setLayout(draft.layout);
    setSubject(draft.subject);
    setBodyHtml(draft.bodyHtml);
    setEditorVersion((version) => version + 1);
    resetTest();
  });
  const flow = useSendFlow({
    content,
    recipients: preview.recipients,
    audience: audience.request,
    audienceLabel: audience.label,
  });

  const { reset: resetFlow } = flow;
  const startOver = useCallback(() => {
    resetFlow();
    setLayout("standard");
    setSubject("");
    setBodyHtml("");
    resetTest();
  }, [resetFlow, resetTest]);

  const canCompose = subject.trim().length > 0 && bodyHtml.trim().length > 0;
  const canSend =
    canCompose && audience.hasSelection && preview.recipients !== null && preview.recipients.length > 0;

  return {
    templates: {
      ...templates,
      layout,
      changeLayout(value: string) {
        setLayout(value === "newsletter" ? "newsletter" : "standard");
        resetTest();
      },
    },
    layout,
    editorVersion,
    view,
    setView,
    subject,
    setSubject,
    bodyHtml,
    setBodyHtml,
    canCompose,
    canSend,
    audience,
    preview,
    test,
    sendTest,
    flow,
    startOver,
  };
}
