"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApolloClient, useMutation, useQuery } from "@apollo/client";
import {
  MessageSquare, Send, Archive, X, RotateCcw, ChevronLeft, Search,
  Paperclip, AlertCircle, CheckCheck, Check,
  CalendarPlus, Stethoscope, FileText,
} from "lucide-react";
import {
  ARCHIVE_CONVERSATION_MUTATION,
  CLOSE_CONVERSATION_MUTATION,
  CONVERSATION_THREAD_QUERY,
  CONSULTATION_TYPE_OPTIONS,
  CONVERSATION_MESSAGES_QUERY,
  CREATE_CLINICAL_NOTE_FROM_THREAD_MUTATION,
  MARK_CONVERSATION_READ_MUTATION,
  MESSAGE_PRIORITY_OPTIONS,
  MESSAGE_THREADS_QUERY,
  REOPEN_CONVERSATION_MUTATION,
  SCHEDULE_FOLLOWUP_FROM_THREAD_MUTATION,
  SEND_MESSAGE_MUTATION,
  START_CONSULTATION_FROM_THREAD_MUTATION,
  UNREAD_MESSAGES_PREVIEW_QUERY,
} from "@/lib/consultant/messages-graphql";
import { Badge } from "@/components/ui/badge";
import { DetailModal } from "@/components/ui/detail-modal";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import { MY_ENCOUNTERS_QUERY } from "@/lib/consultant/consultation-graphql";
import { cn } from "@/lib/utils/cn";
import { Input } from "@/components/ui/input";
import { getGraphQLErrorMessage } from "@/lib/auth/session";

// ─── Types ───────────────────────────────────────────────

type LastMessage = {
  id: string;
  sequenceNumber: number;
  senderUserId: string;
  senderName: string | null;
  senderIsPatient: boolean;
  body: string | null;
  priority: string | null;
  sentAt: string;
};

type Thread = {
  id: string;
  patientId: string;
  appointmentId: string | null;
  encounterId: string | null;
  status: string;
  patientName: string | null;
  unreadCount: number;
  unreadMessageCount: number;
  unreadThread: boolean;
  lastMessageAt: string | null;
  updatedAt: string;
  lastMessage: LastMessage | null;
};

type Attachment = {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  fileUrl: string;
};

type Message = {
  id: string;
  conversationId: string;
  sequenceNumber: number;
  senderUserId: string;
  senderName: string | null;
  senderIsPatient: boolean;
  patientName: string | null;
  body: string | null;
  priority: string | null;
  sentAt: string;
  deliveredAt: string | null;
  isReadByMe: boolean;
  readByMeAt: string | null;
  isReadByRecipient: boolean;
  readByRecipientAt: string | null;
  attachments: Attachment[];
};

type FilterTab = "all" | "unread" | "archived" | "closed";
type EncounterOption = {
  id: string;
  appointmentId: string;
  patientId: string;
  encounterType: string | null;
  status: string;
  startedAt: string;
};

// ─── Helpers ─────────────────────────────────────────────

function formatTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return d.toLocaleTimeString("en-ZM", { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString("en-ZM", { month: "short", day: "numeric" });
}

function formatFullTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-ZM", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function statusVariant(status: string): "success" | "secondary" | "warning" {
  const s = status.toUpperCase();
  if (s === "OPEN" || s === "ACTIVE") return "success";
  if (s === "CLOSED") return "secondary";
  return "warning";
}

// ─── Thread Row ───────────────────────────────────────────

function ThreadRow({
  thread,
  isSelected,
  href,
}: {
  thread: Thread;
  isSelected: boolean;
  href: string;
}) {
  const hasUnread = thread.unreadThread || thread.unreadMessageCount > 0;
  const displayName = thread.patientName ?? `Patient ${thread.patientId.slice(0, 8)}…`;
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <Link
      href={href}
      aria-current={isSelected ? "page" : undefined}
      className={cn(
        "flex w-full items-center gap-3 border-b border-border/60 px-4 py-3.5 text-left transition-colors",
        isSelected ? "bg-primary/[0.06] border-l-2 border-l-primary" : "hover:bg-primary/[0.025]",
        hasUnread && !isSelected ? "border-l-2 border-l-primary/40" : "",
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
        {initials || "P"}
      </span>
      <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2">
            <p className={cn("truncate text-sm", hasUnread ? "font-bold text-text" : "font-medium text-text")}>
              {displayName}
            </p>
            {thread.lastMessage?.priority === "URGENT" ? (
              <Badge variant="danger">Urgent</Badge>
            ) : null}
          </div>
          {thread.lastMessage?.body ? (
            <p className={cn("truncate text-xs", hasUnread ? "text-text" : "text-muted")}>
              {thread.lastMessage.senderIsPatient ? "" : "You: "}
              {thread.lastMessage.body}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {thread.lastMessageAt ? (
            <p className="text-xs text-muted">{formatTime(thread.lastMessageAt)}</p>
          ) : null}
          {thread.unreadMessageCount > 0 ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">
              {thread.unreadMessageCount}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

// ─── Message Bubble ───────────────────────────────────────

function MessageBubble({ message }: { message: Message }) {
  const fromPatient = message.senderIsPatient;

  return (
    <div className={cn("flex", fromPatient ? "justify-start" : "justify-end")}>
      <div className={cn(
        "max-w-[75%] space-y-1 rounded-2xl px-4 py-2.5",
        fromPatient
          ? "rounded-tl-md bg-white"
          : "rounded-tr-md bg-primary text-white",
      )}>
        {message.body ? (
          <p className={cn("text-sm leading-5 whitespace-pre-wrap", fromPatient ? "text-text" : "text-white")}>
            {message.body}
          </p>
        ) : null}

        {message.attachments.length > 0 ? (
          <div className="space-y-1 pt-1">
            {message.attachments.map((att) =>
              att.contentType.startsWith("image/") ? (
                <img
                  key={att.fileUrl}
                  src={att.fileUrl}
                  alt={att.originalName}
                  className="max-w-full rounded-lg"
                />
              ) : (
                <a
                  key={att.fileUrl}
                  href={att.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition",
                    fromPatient
                      ? "bg-background text-primary hover:underline"
                      : "bg-white/20 text-white hover:bg-white/30",
                  )}
                >
                  <Paperclip className="size-3 shrink-0" />
                  <span className="truncate">{att.originalName}</span>
                </a>
              )
            )}
          </div>
        ) : null}

        <div className={cn("flex items-center gap-1.5", fromPatient ? "justify-start" : "justify-end")}>
          <p className={cn("text-xs", fromPatient ? "text-muted" : "text-white/70")}>
            {formatFullTime(message.sentAt)}
            {message.priority === "URGENT" ? " · Urgent" : ""}
          </p>
          {!fromPatient ? (
            message.isReadByRecipient
              ? <CheckCheck className="size-3 text-white/70" />
              : <Check className="size-3 text-white/50" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ─── Conversation View ────────────────────────────────────

function ConversationView({
  thread,
  onBack,
  onThreadUpdated,
}: {
  thread: Thread;
  onBack: () => void;
  onThreadUpdated: () => void;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [activeAction, setActiveAction] = useState<null | "followup" | "note">(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, loading, error: messagesError, fetchMore, refetch } = useQuery<{ conversationMessages: Message[] }>(
    CONVERSATION_MESSAGES_QUERY,
    {
      variables: { conversationId: thread.id, limit: 30 },
      fetchPolicy: "network-only",
    },
  );

  const [sendMessage, { loading: sending }] = useMutation(SEND_MESSAGE_MUTATION);
  const [markRead] = useMutation(MARK_CONVERSATION_READ_MUTATION);
  const [archiveConversation, { loading: archiving }] = useMutation(ARCHIVE_CONVERSATION_MUTATION);
  const [closeConversation, { loading: closing }] = useMutation(CLOSE_CONVERSATION_MUTATION);
  const [reopenConversation, { loading: reopening }] = useMutation(REOPEN_CONVERSATION_MUTATION);
  const [startConsultation, { loading: startingConsult }] = useMutation(
    START_CONSULTATION_FROM_THREAD_MUTATION,
  );

  const messages = [...(data?.conversationMessages ?? [])].sort(
    (a, b) => a.sequenceNumber - b.sequenceNumber,
  );

  const isClosed = thread.status.toUpperCase() === "CLOSED";
  const isArchived = thread.status.toUpperCase() === "ARCHIVED";

  useEffect(() => {
    void markRead({ variables: { conversationId: thread.id } })
      .then(() => onThreadUpdated())
      .catch((error) => {
        setActionError(getGraphQLErrorMessage(error, "Could not mark these messages as read."));
      });
  }, [thread.id, markRead, onThreadUpdated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) {
      setAttachments((prev) => [...prev, ...picked]);
    }
    // reset so the same file can be re-selected after removal
    e.target.value = "";
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!body.trim() && attachments.length === 0) return;
    setActionError(null);
    try {
      await sendMessage({
        variables: {
          conversationId: thread.id,
          body: body.trim() || null,
          priority,
          attachments: attachments.length > 0 ? attachments : undefined,
        },
      });
      setBody("");
      setPriority("NORMAL");
      setAttachments([]);
      await refetch();
      onThreadUpdated();
    } catch (error) {
      setActionError(getGraphQLErrorMessage(error, "Message could not be sent. Please try again."));
    }
  }

  async function handleStartConsultation() {
    setActionError(null);
    try {
      const res = await startConsultation({ variables: { conversationId: thread.id } });
      const encounterId = res.data?.startConsultationFromThread?.id;
      onThreadUpdated();
      if (encounterId) router.push(`/consultant/consultations/${encounterId}`);
    } catch (error) {
      setActionError(getGraphQLErrorMessage(error, "Could not start the consultation."));
    }
  }

  async function handleLoadEarlier() {
    const oldest = messages[0]?.sentAt;
    if (!oldest) return;
    await fetchMore({
      variables: { conversationId: thread.id, limit: 30, before: oldest },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult) return prev;
        return {
          conversationMessages: [
            ...fetchMoreResult.conversationMessages,
            ...prev.conversationMessages,
          ],
        };
      },
    });
  }

  async function handleLifecycle(action: "archive" | "close" | "reopen") {
    setActionError(null);
    try {
      if (action === "archive") await archiveConversation({ variables: { conversationId: thread.id } });
      else if (action === "close") await closeConversation({ variables: { conversationId: thread.id } });
      else await reopenConversation({ variables: { conversationId: thread.id } });
      onThreadUpdated();
    } catch (error) {
      setActionError(getGraphQLErrorMessage(error, "Conversation could not be updated."));
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border/60 bg-white px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded-lg p-1 text-muted hover:text-text transition sm:hidden"
          aria-label="Back to threads"
        >
          <ChevronLeft className="size-5" />
        </button>

        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">
          {(thread.patientName ?? "Patient").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "P"}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-text">
            {thread.patientName ?? `Patient ${thread.patientId.slice(0, 8)}…`}
          </h1>
          <div className="flex items-center gap-2">
            <Badge variant={statusVariant(thread.status)}>{thread.status}</Badge>
            {thread.encounterId ? (
              <a
                href={`/consultant/consultations/${thread.encounterId}`}
                className="text-xs text-primary hover:underline"
              >
                View encounter
              </a>
            ) : null}
          </div>
        </div>

        {/* Thread actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isArchived ? (
            <>
              <button
                type="button"
                onClick={() => setActiveAction("followup")}
                title="Schedule follow-up appointment"
                aria-label="Schedule follow-up appointment"
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-primary transition"
              >
                <CalendarPlus className="size-4" />
              </button>
              {thread.appointmentId ? (
                <button
                  type="button"
                  onClick={() => void handleStartConsultation()}
                  disabled={startingConsult}
                  title="Start consultation from this thread"
                  aria-label="Start consultation from this thread"
                  className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-primary transition disabled:opacity-50"
                >
                  <Stethoscope className="size-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveAction("note")}
                title="Create clinical note from thread"
                aria-label="Create clinical note from thread"
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-primary transition"
              >
                <FileText className="size-4" />
              </button>
              <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />
            </>
          ) : null}
          {!isClosed && !isArchived ? (
            <>
              <button
                type="button"
                onClick={() => void handleLifecycle("close")}
                disabled={closing}
                title="Close conversation"
                aria-label="Close conversation"
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-text transition disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleLifecycle("archive")}
                disabled={archiving}
                title="Archive conversation"
                aria-label="Archive conversation"
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-text transition disabled:opacity-50"
              >
                <Archive className="size-4" />
              </button>
            </>
          ) : null}
          {isClosed || isArchived ? (
            <button
              type="button"
              onClick={() => void handleLifecycle("reopen")}
              disabled={reopening}
              title="Reopen conversation"
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition disabled:opacity-50"
            >
              <RotateCcw className="size-3" />
              Reopen
            </button>
          ) : null}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-background/70 px-4 py-4">
        {actionError ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
            <span>{actionError}</span>
            <button type="button" className="shrink-0 underline" onClick={() => setActionError(null)}>Dismiss</button>
          </div>
        ) : null}
        {messagesError ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
            <span>{getGraphQLErrorMessage(messagesError, "Could not load messages.")}</span>
            <button type="button" className="shrink-0 underline" onClick={() => void refetch()}>Retry</button>
          </div>
        ) : null}
        {messages.length >= 30 ? (
          <div className="text-center">
            <button
              type="button"
              onClick={() => void handleLoadEarlier()}
              className="text-xs text-primary hover:underline"
            >
              Load earlier messages
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={cn("h-12 w-2/3 animate-pulse rounded-lg bg-border/40", i % 2 === 0 ? "" : "ml-auto")} />
            ))}
          </div>
        ) : messagesError && messages.length === 0 ? null : messages.length === 0 ? (
          <p className="text-center text-sm text-muted">No messages yet. Send one to start the conversation.</p>
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        <div ref={bottomRef} />
      </div>

      {/* Compose */}
      {isClosed ? (
        <div className="bg-white px-4 py-3 text-center text-sm text-muted">
          This conversation is closed.{" "}
          <button
            type="button"
            onClick={() => void handleLifecycle("reopen")}
              disabled={reopening}
            className="font-medium text-primary hover:underline"
          >
            Reopen
          </button>{" "}
          to send messages.
        </div>
      ) : isArchived ? (
        <div className="bg-white px-4 py-3 text-center text-sm text-muted">
          This conversation is archived.{" "}
          <button
            type="button"
            onClick={() => void handleLifecycle("reopen")}
            disabled={reopening}
            className="font-medium text-primary hover:underline disabled:opacity-50"
          >
            Reopen
          </button>
          {reopening ? "…" : " to send messages."}
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="space-y-2 bg-white px-4 py-3"
        >
          {attachments.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {attachments.map((file, i) => (
                <span
                  key={`${file.name}-${i}`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-background px-2 py-1 text-xs text-text"
                >
                  <Paperclip className="size-3 shrink-0 text-muted" />
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(i)}
                    className="shrink-0 text-muted transition hover:text-danger"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <textarea
            placeholder="Type a message…"
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void handleSend(e as unknown as FormEvent);
            }}
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text outline-none placeholder:text-muted transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach files"
                aria-label="Attach files"
                className="inline-flex size-9 items-center justify-center rounded-xl bg-background text-muted transition hover:text-text hover:bg-primary/10"
              >
                <Paperclip className="size-4" />
              </button>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                aria-label="Message priority"
                className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-text outline-none transition focus:border-primary"
              >
                {MESSAGE_PRIORITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={sending || (!body.trim() && attachments.length === 0)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-white transition hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              <Send className="size-3.5" />
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
          <p className="text-xs text-muted">Ctrl+Enter to send · Patient is notified by email and in-app</p>
        </form>
      )}

      {activeAction === "followup" ? (
        <ScheduleFollowUpModal
          thread={thread}
          onClose={() => setActiveAction(null)}
          onDone={() => {
            setActiveAction(null);
            onThreadUpdated();
          }}
        />
      ) : null}

      {activeAction === "note" ? (
        <ClinicalNoteModal
          thread={thread}
          onClose={() => setActiveAction(null)}
          onDone={(encounterId) => {
            setActiveAction(null);
            onThreadUpdated();
            if (encounterId) router.push(`/consultant/consultations/${encounterId}`);
          }}
        />
      ) : null}
    </div>
  );
}

// ─── Schedule Follow-Up Modal ─────────────────────────────

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function ScheduleFollowUpModal({
  thread,
  onClose,
  onDone,
}: {
  thread: Thread;
  onClose: () => void;
  onDone: () => void;
}) {
  const defaultStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
  defaultStart.setMinutes(0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 30 * 60 * 1000);

  const [startTime, setStartTime] = useState(toLocalInputValue(defaultStart));
  const [endTime, setEndTime] = useState(toLocalInputValue(defaultEnd));
  const [consultationType, setConsultationType] = useState("telemedicine");
  const [error, setError] = useState<string | null>(null);

  const [scheduleFollowUp, { loading }] = useMutation(SCHEDULE_FOLLOWUP_FROM_THREAD_MUTATION);

  async function handleSubmit() {
    setError(null);
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setError("Please provide valid start and end times.");
      return;
    }
    if (end <= start) {
      setError("End time must be after the start time.");
      return;
    }
    try {
      await scheduleFollowUp({
        variables: {
          conversationId: thread.id,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          consultationType,
        },
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to schedule follow-up.");
    }
  }

  return (
    <DetailModal
      title="Schedule follow-up"
      subtitle={`A confirmed appointment will be created for ${thread.patientName ?? "this patient"}.`}
      onClose={onClose}
      className="sm:max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-text transition hover:bg-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary/90 disabled:opacity-50"
          >
            <CalendarPlus className="size-4" />
            {loading ? "Scheduling…" : "Schedule"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-text">Start time</label>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-text">End time</label>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-text">Consultation type</label>
          <select
            value={consultationType}
            onChange={(e) => setConsultationType(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary"
          >
            {CONSULTATION_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>
    </DetailModal>
  );
}

// ─── Clinical Note Modal ──────────────────────────────────

function ClinicalNoteModal({
  thread,
  onClose,
  onDone,
}: {
  thread: Thread;
  onClose: () => void;
  onDone: (encounterId?: string) => void;
}) {
  const [encounterId, setEncounterId] = useState(thread.encounterId ?? "");
  const [subjective, setSubjective] = useState("");
  const [objective, setObjective] = useState("");
  const [assessment, setAssessment] = useState("");
  const [plan, setPlan] = useState("");
  const [error, setError] = useState<string | null>(null);

  const encountersQuery = useQuery<{ myEncounters: EncounterOption[] }>(MY_ENCOUNTERS_QUERY, {
    skip: Boolean(thread.encounterId),
    fetchPolicy: "cache-and-network",
  });
  const [createNote, { loading }] = useMutation(CREATE_CLINICAL_NOTE_FROM_THREAD_MUTATION);

  const needsEncounterId = !thread.encounterId;
  const encounterOptions = (encountersQuery.data?.myEncounters ?? [])
    .filter((encounter) => !thread.patientId || encounter.patientId === thread.patientId)
    .map((encounter) => ({
      value: encounter.id,
      label: `${formatFullTime(encounter.startedAt)} consultation`,
      description: [encounter.encounterType?.replace(/_/g, " "), `Appointment ${encounter.appointmentId.slice(0, 8)}`]
        .filter(Boolean)
        .join(" · "),
      badge: encounter.status,
    }));

  async function handleSubmit() {
    setError(null);
    if (needsEncounterId && !encounterId.trim()) {
      setError("This thread isn't linked to an encounter. Select the encounter for the note.");
      return;
    }
    // Only send provided SOAP fields; omit empties so the backend can
    // fall back to thread messages for the subjective draft.
    const data: Record<string, string> = {};
    if (subjective.trim()) data.subjective = subjective.trim();
    if (objective.trim()) data.objective = objective.trim();
    if (assessment.trim()) data.assessment = assessment.trim();
    if (plan.trim()) data.plan = plan.trim();

    const targetEncounterId = thread.encounterId ?? (encounterId.trim() || undefined);

    try {
      const res = await createNote({
        variables: {
          conversationId: thread.id,
          encounterId: targetEncounterId ?? null,
          data: Object.keys(data).length > 0 ? data : null,
        },
      });
      onDone(res.data?.createClinicalNoteFromThread ? targetEncounterId : undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create clinical note.");
    }
  }

  return (
    <DetailModal
      title="Create clinical note"
      subtitle="Creates an append-only SOAP version. Leave subjective blank to draft from recent thread messages."
      onClose={onClose}
      className="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-text transition hover:bg-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary/90 disabled:opacity-50"
          >
            <FileText className="size-4" />
            {loading ? "Saving…" : "Create note"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
        {needsEncounterId ? (
          <SearchableSelector
            id="note-encounter"
            label="Encounter"
            value={encounterId}
            options={encounterOptions}
            placeholder="Search encounter"
            emptyLabel={encountersQuery.loading ? "Loading encounters..." : "No encounters found for this patient"}
            disabled={encountersQuery.loading}
            onChange={setEncounterId}
          />
        ) : null}
        {([
          ["Subjective", subjective, setSubjective, "Symptoms and history (blank = use thread messages)"],
          ["Objective", objective, setObjective, "Exam findings, vitals"],
          ["Assessment", assessment, setAssessment, "Diagnosis / clinical impression"],
          ["Plan", plan, setPlan, "Treatment and follow-up plan"],
        ] as const).map(([label, value, setter, placeholder]) => (
          <div key={label} className="space-y-1.5">
            <label className="text-xs font-medium text-text">{label}</label>
            <textarea
              rows={2}
              value={value}
              onChange={(e) => setter(e.target.value)}
              placeholder={placeholder}
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text outline-none placeholder:text-muted transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        ))}
      </div>
    </DetailModal>
  );
}

// ─── Main Inbox ───────────────────────────────────────────

function ThreadSidebar({ selectedId }: { selectedId?: string }) {
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const limit = 40;
  const includeArchived = activeTab === "archived" || activeTab === "closed" || activeTab === "unread";
  const { data, loading, error, refetch } = useQuery<{ messageThreads: Thread[] }>(MESSAGE_THREADS_QUERY, {
    variables: {
      limit: limit + 1,
      offset: page * limit,
      search: debouncedSearch.trim() || undefined,
      includeArchived,
      status: activeTab === "archived" ? "ARCHIVED" : activeTab === "closed" ? "CLOSED" : undefined,
      unreadOnly: activeTab === "unread",
    },
    fetchPolicy: "network-only",
  });
  const { data: unreadData, error: unreadError, refetch: refetchUnread } = useQuery<{
    unreadMessagesPreview: { unreadCount: number };
  }>(UNREAD_MESSAGES_PREVIEW_QUERY, {
    variables: { limit: 1 },
    fetchPolicy: "cache-and-network",
  });
  const threads = data?.messageThreads ?? [];
  const pageThreads = threads.slice(0, limit);
  const hasMore = threads.length > limit;
  const unreadCount = unreadData?.unreadMessagesPreview.unreadCount ?? 0;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  return (
    <aside className={cn(
      "flex w-full min-w-0 flex-col border-r border-border/60 bg-white sm:w-[22rem] sm:flex-shrink-0 lg:w-[24rem]",
      selectedId ? "hidden sm:flex" : "flex",
    )}>
      <div className="px-5 pb-4 pt-5">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-text">Patient messages</h1>
          {unreadCount > 0 ? <Badge variant="primary">{unreadCount} unread</Badge> : null}
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search patient or message"
            aria-label="Search patient messages"
            className="h-10 rounded-full pl-9"
          />
        </label>
        <div className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {(["all", "unread", "archived", "closed"] as FilterTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => { setActiveTab(tab); setPage(0); }}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                activeTab === tab ? "bg-white font-semibold text-primary" : "text-slate-600 hover:bg-white/70 hover:text-slate-900",
              )}
            >
              {tab}{tab === "unread" && unreadCount ? ` ${unreadCount}` : ""}
            </button>
          ))}
        </div>
        {unreadError ? (
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-danger" role="alert">
            <span>Unread count unavailable.</span>
            <button type="button" onClick={() => void refetchUnread()} className="font-medium underline">Retry</button>
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading && threads.length === 0 ? (
          <div className="space-y-1 p-3">
            {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-[4.5rem] animate-pulse rounded-xl bg-slate-100" />)}
          </div>
        ) : error ? (
          <div className="px-5 py-8 text-center">
            <AlertCircle className="mx-auto size-6 text-warning" />
            <p role="alert" className="mt-2 text-sm text-danger">{getGraphQLErrorMessage(error, "Unable to load conversations.")}</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 text-sm font-medium text-primary hover:underline">Try again</button>
          </div>
        ) : pageThreads.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
            <MessageSquare className="size-8 text-muted/40" />
            <p className="text-sm font-medium text-text">{search ? "No matching conversations" : "No conversations"}</p>
            <p className="text-xs text-muted">
              {search ? "Try another patient name or message." : activeTab === "unread" ? "You’re all caught up." : `Patient conversations in ${activeTab} will appear here.`}
            </p>
          </div>
        ) : (
          pageThreads.map((thread) => (
            <ThreadRow
              key={thread.id}
              thread={thread}
              isSelected={selectedId === thread.id}
              href={`/consultant/messages/${thread.id}`}
            />
          ))
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border/60 px-4 py-2 text-xs text-muted">
        <span>Page {page + 1}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-md px-2 py-1 hover:bg-background disabled:opacity-40">Previous</button>
          <button type="button" disabled={!hasMore || loading} onClick={() => setPage((value) => value + 1)} className="rounded-md px-2 py-1 hover:bg-background disabled:opacity-40">Next</button>
        </div>
      </div>
    </aside>
  );
}

export function GraphqlInbox() {
  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      <ThreadSidebar />
      <section className="hidden min-w-0 flex-1 items-center justify-center bg-background sm:flex">
        <div className="max-w-sm px-6 text-center">
          <MessageSquare className="mx-auto size-10 text-muted/40" />
          <h2 className="mt-4 text-base font-semibold text-text">Your patient conversations</h2>
          <p className="mt-1 text-sm text-muted">Select a conversation to read and reply.</p>
        </div>
      </section>
    </div>
  );
}

export function GraphqlConversationPage({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const client = useApolloClient();
  const threadQuery = useQuery<{ conversationThread: Thread }>(CONVERSATION_THREAD_QUERY, {
    variables: { conversationId },
    fetchPolicy: "network-only",
  });

  const refreshInbox = useCallback(() => {
    void client.refetchQueries({ include: [MESSAGE_THREADS_QUERY, UNREAD_MESSAGES_PREVIEW_QUERY] });
  }, [client]);
  const onThreadUpdated = useCallback(() => {
    void threadQuery.refetch();
    refreshInbox();
  }, [refreshInbox, threadQuery.refetch]);

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      <ThreadSidebar selectedId={conversationId} />
      <section className={cn("min-w-0 flex-1", "flex flex-col", "sm:flex")}>
        {threadQuery.loading && !threadQuery.data ? (
          <div className="m-auto w-full max-w-xl space-y-3 p-8">
            <div className="h-10 animate-pulse rounded bg-border/40" />
            <div className="h-32 animate-pulse rounded bg-border/40" />
          </div>
        ) : threadQuery.error || !threadQuery.data?.conversationThread ? (
          <div className="m-auto max-w-md px-6 text-center">
            <AlertCircle className="mx-auto size-8 text-warning" />
            <h2 className="mt-3 font-semibold text-text">Conversation unavailable</h2>
            <p role="alert" className="mt-1 text-sm text-muted">{getGraphQLErrorMessage(threadQuery.error, "This conversation could not be found or you don’t have access to it.")}</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" onClick={() => void threadQuery.refetch()} className="rounded-lg border border-border px-3 py-2 text-sm text-text hover:bg-background">Retry</button>
              <button type="button" onClick={() => router.push("/consultant/messages")} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white">Back to messages</button>
            </div>
          </div>
        ) : (
          <ConversationView
            key={conversationId}
            thread={threadQuery.data.conversationThread}
            onBack={() => router.push("/consultant/messages")}
            onThreadUpdated={onThreadUpdated}
          />
        )}
      </section>
    </div>
  );
}
