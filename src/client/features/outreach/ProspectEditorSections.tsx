/* eslint-disable max-lines -- colocates the four presentational sections for one outreach editor */
import type { ReactNode } from "react";
import { History, Loader2, Mail, Save, Sparkles, Trash2 } from "lucide-react";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import {
  OUTREACH_PROSPECT_STATUSES,
  OUTREACH_MODELS,
  OUTREACH_STATUS_LABELS,
  OUTREACH_TEMPLATES,
  type OutreachProspectStatus,
  type OutreachModelId,
  type OutreachTemplateId,
} from "@/shared/outreach";
import type { OutreachProspect, OutreachProspectList } from "./types";

export function ProspectDetailsSection({
  prospect,
  lists,
  listId,
  setListId,
  contactName,
  setContactName,
  contactEmail,
  setContactEmail,
  sourceUrl,
  setSourceUrl,
  targetUrl,
  setTargetUrl,
  notes,
  setNotes,
  status,
  setStatus,
  confirmingDelete,
  setConfirmingDelete,
  deletePending,
  updatePending,
  onDelete,
  onUpdate,
}: {
  prospect: OutreachProspect;
  lists: OutreachProspectList[];
  listId: string;
  setListId: (value: string) => void;
  contactName: string;
  setContactName: (value: string) => void;
  contactEmail: string;
  setContactEmail: (value: string) => void;
  sourceUrl: string;
  setSourceUrl: (value: string) => void;
  targetUrl: string;
  setTargetUrl: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
  status: OutreachProspectStatus;
  setStatus: (value: OutreachProspectStatus) => void;
  confirmingDelete: boolean;
  setConfirmingDelete: (value: boolean) => void;
  deletePending: boolean;
  updatePending: boolean;
  onDelete: () => void;
  onUpdate: () => void;
}) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{prospect.domain}</h3>
          <p className="mt-1 text-xs text-base-content/50">
            Linked to {prospect.competitorDomains.join(", ") || "a competitor"}
          </p>
        </div>
        {confirmingDelete ? (
          <span className="flex items-center gap-1">
            <button
              type="button"
              className="btn btn-error btn-xs"
              disabled={deletePending}
              onClick={onDelete}
            >
              Remove
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={deletePending}
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm text-error"
            aria-label="Remove prospect"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field label="Campaign">
          <select
            className="select select-bordered w-full"
            value={listId}
            onChange={(event) => setListId(event.target.value)}
          >
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Contact name">
          <input
            className="input input-bordered w-full"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label="Contact email">
          <input
            className="input input-bordered w-full"
            type="email"
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            maxLength={320}
          />
        </Field>
        <Field label="Relevant page">
          <input
            className="input input-bordered w-full"
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            maxLength={2048}
          />
        </Field>
        <Field label="Your page to suggest">
          <input
            className="input input-bordered w-full"
            type="url"
            value={targetUrl}
            onChange={(event) => setTargetUrl(event.target.value)}
            maxLength={2048}
          />
        </Field>
        <Field label="Status">
          <select
            className="select select-bordered w-full"
            value={status}
            onChange={(event) => {
              const next = OUTREACH_PROSPECT_STATUSES.find(
                (value) => value === event.target.value,
              );
              if (next) setStatus(next);
            }}
          >
            {OUTREACH_PROSPECT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {OUTREACH_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notes">
          <input
            className="input input-bordered w-full"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={5000}
          />
        </Field>
      </div>
      <div className="flex justify-between gap-3">
        {sourceUrl ? (
          <SafeExternalLink
            url={sourceUrl}
            label="Visit page"
            className="btn btn-ghost btn-sm"
          />
        ) : (
          <span />
        )}
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={updatePending}
          onClick={onUpdate}
        >
          <Save className="size-4" /> Save details
        </button>
      </div>
    </>
  );
}

export function AiDraftSection({
  templateId,
  setTemplateId,
  model,
  setModel,
  senderName,
  setSenderName,
  senderCompany,
  setSenderCompany,
  valueReason,
  setValueReason,
  canGenerate,
  pending,
  onGenerate,
}: {
  templateId: OutreachTemplateId;
  setTemplateId: (value: OutreachTemplateId) => void;
  model: OutreachModelId;
  setModel: (value: OutreachModelId) => void;
  senderName: string;
  setSenderName: (value: string) => void;
  senderCompany: string;
  setSenderCompany: (value: string) => void;
  valueReason: string;
  setValueReason: (value: string) => void;
  canGenerate: boolean;
  pending: boolean;
  onGenerate: () => void;
}) {
  return (
    <div className="space-y-4">
      <SectionHeading
        icon={<Sparkles className="mt-0.5 size-5 text-primary" />}
        title="Write with your AI provider"
        help="Uses OPENROUTER_API_KEY from the server environment. Review every draft before sending it."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Template">
          <select
            className="select select-bordered w-full"
            value={templateId}
            onChange={(event) => {
              const next = OUTREACH_TEMPLATES.find(
                (template) => template.id === event.target.value,
              );
              if (next) setTemplateId(next.id);
            }}
          >
            {OUTREACH_TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Model">
          <select
            className="select select-bordered w-full"
            value={model}
            onChange={(event) => {
              const next = OUTREACH_MODELS.find(
                (option) => option.id === event.target.value,
              );
              if (next) setModel(next.id);
            }}
          >
            {OUTREACH_MODELS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sender name">
          <input
            className="input input-bordered w-full"
            value={senderName}
            onChange={(event) => setSenderName(event.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label="Sender company">
          <input
            className="input input-bordered w-full"
            value={senderCompany}
            onChange={(event) => setSenderCompany(event.target.value)}
            maxLength={160}
          />
        </Field>
        <Field label="Why your page is useful">
          <textarea
            className="textarea textarea-bordered min-h-20 w-full"
            value={valueReason}
            onChange={(event) => setValueReason(event.target.value)}
            maxLength={1000}
            placeholder="State one specific reason."
          />
        </Field>
      </div>
      <ActionButton
        label="Generate draft"
        pending={pending}
        disabled={!canGenerate}
        icon={<Sparkles className="size-4" />}
        onClick={onGenerate}
      />
    </div>
  );
}

export function MessageReviewSection({
  subject,
  setSubject,
  body,
  setBody,
  pending,
  onSave,
}: {
  subject: string;
  setSubject: (value: string) => void;
  body: string;
  setBody: (value: string) => void;
  pending: boolean;
  onSave: () => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Review message</h3>
        <p className="mt-1 text-xs text-base-content/50">
          Edit the subject and body until every claim is accurate.
        </p>
      </div>
      <Field label="Subject">
        <input
          className="input input-bordered w-full"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          maxLength={200}
        />
      </Field>
      <Field label="Message">
        <textarea
          className="textarea textarea-bordered min-h-40 w-full"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={5000}
        />
      </Field>
      <ActionButton
        label="Save draft"
        pending={pending}
        disabled={!subject.trim() || !body.trim()}
        icon={<Save className="size-4" />}
        onClick={onSave}
        outline
      />
    </div>
  );
}

export function ResendSection({
  fromEmail,
  setFromEmail,
  fromName,
  setFromName,
  toEmail,
  canSend,
  pending,
  onSend,
}: {
  fromEmail: string;
  setFromEmail: (value: string) => void;
  fromName: string;
  setFromName: (value: string) => void;
  toEmail: string;
  canSend: boolean;
  pending: boolean;
  onSend: () => void;
}) {
  return (
    <div className="space-y-4">
      <SectionHeading
        icon={<Mail className="mt-0.5 size-5 text-primary" />}
        title="Send through Resend"
        help="Uses RESEND_API_KEY from the server environment. Enter a verified sender address before sending."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From email">
          <input
            className="input input-bordered w-full"
            type="email"
            value={fromEmail}
            onChange={(event) => setFromEmail(event.target.value)}
            maxLength={320}
          />
        </Field>
        <Field label="From name">
          <input
            className="input input-bordered w-full"
            value={fromName}
            onChange={(event) => setFromName(event.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label="To">
          <input
            className="input input-bordered w-full bg-base-200/50"
            value={toEmail}
            readOnly
          />
        </Field>
      </div>
      <ActionButton
        label="Send reviewed message"
        pending={pending}
        disabled={!canSend}
        icon={<Mail className="size-4" />}
        onClick={onSend}
      />
    </div>
  );
}

export function MessageHistorySection({
  messages,
}: {
  messages: OutreachProspect["messages"];
}) {
  const sentMessages = messages.filter((message) => message.status === "sent");
  return (
    <div className="space-y-4">
      <SectionHeading
        icon={<History className="mt-0.5 size-5 text-primary" />}
        title="Conversation history"
        help="Sent backlink requests stay attached to this prospect. Update the prospect status when a reply arrives."
      />
      {sentMessages.length === 0 ? (
        <p className="rounded-lg bg-base-200/60 px-3 py-4 text-sm text-base-content/55">
          No messages sent yet.
        </p>
      ) : (
        <div className="space-y-2">
          {sentMessages.map((message) => (
            <details
              key={message.id}
              className="rounded-lg border border-base-300 px-3 py-2"
            >
              <summary className="cursor-pointer list-none">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {message.subject}
                    </span>
                    <span className="block truncate text-xs text-base-content/50">
                      To {message.recipientEmail ?? "saved contact"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-base-content/50">
                    {formatMessageDate(message.sentAt ?? message.updatedAt)}
                  </span>
                </span>
              </summary>
              <p className="mt-3 whitespace-pre-wrap border-t border-base-300 pt-3 text-sm text-base-content/70">
                {message.body}
              </p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

function formatMessageDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function SectionHeading({
  icon,
  title,
  help,
}: {
  icon: ReactNode;
  title: string;
  help: string;
}) {
  return (
    <div className="flex items-start gap-3">
      {icon}
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-base-content/50">{help}</p>
      </div>
    </div>
  );
}

function ActionButton({
  label,
  pending,
  disabled,
  icon,
  onClick,
  outline = false,
}: {
  label: string;
  pending: boolean;
  disabled: boolean;
  icon: ReactNode;
  onClick: () => void;
  outline?: boolean;
}) {
  return (
    <div className="flex justify-end">
      <button
        type="button"
        className={`btn btn-sm ${outline ? "btn-outline" : "btn-primary"}`}
        disabled={disabled || pending}
        onClick={onClick}
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : icon}
        {label}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}
