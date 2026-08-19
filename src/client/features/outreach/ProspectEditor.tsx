import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AiDraftSection,
  MessageReviewSection,
  MessageHistorySection,
  ProspectDetailsSection,
  ResendSection,
} from "./ProspectEditorSections";
import type { OutreachProspect, OutreachProspectList } from "./types";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  deleteOutreachProspect,
  generateOutreachDraft,
  saveOutreachDraft,
  sendOutreachMessage,
  updateOutreachProspect,
} from "@/serverFunctions/outreach";
import type {
  OutreachModelId,
  OutreachProspectStatus,
  OutreachTemplateId,
} from "@/shared/outreach";

export function ProspectEditor({
  projectId,
  prospect,
  lists,
  onChanged,
  onDeleted,
}: {
  projectId: string;
  prospect: OutreachProspect;
  lists: OutreachProspectList[];
  onChanged: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [contactName, setContactName] = useState(prospect.contactName ?? "");
  const [listId, setListId] = useState(prospect.listId ?? "");
  const [contactEmail, setContactEmail] = useState(prospect.contactEmail ?? "");
  const [sourceUrl, setSourceUrl] = useState(prospect.sourceUrl ?? "");
  const [targetUrl, setTargetUrl] = useState(prospect.targetUrl ?? "");
  const [notes, setNotes] = useState(prospect.notes ?? "");
  const [status, setStatus] = useState<OutreachProspectStatus>(prospect.status);
  const [templateId, setTemplateId] =
    useState<OutreachTemplateId>("competitor_gap");
  const [model, setModel] = useState<OutreachModelId>("minimax/minimax-m3");
  const [senderName, setSenderName] = useState("");
  const [senderCompany, setSenderCompany] = useState("");
  const [valueReason, setValueReason] = useState("");
  const [messageId, setMessageId] = useState(
    prospect.latestDraft?.id ?? undefined,
  );
  const [subject, setSubject] = useState(prospect.latestDraft?.subject ?? "");
  const [body, setBody] = useState(prospect.latestDraft?.body ?? "");
  const [fromName, setFromName] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const prospectData = {
    projectId,
    prospectId: prospect.id,
    listId: listId || undefined,
    contactName,
    contactEmail,
    sourceUrl,
    targetUrl,
    notes,
    status,
  };
  const updateMutation = useMutation({
    mutationFn: () => updateOutreachProspect({ data: prospectData }),
    onSuccess: async () => {
      await onChanged();
      toast.success("Prospect updated");
    },
    onError: (error) =>
      toast.error(getStandardErrorMessage(error, "Could not update prospect.")),
  });
  const deleteMutation = useMutation({
    mutationFn: () =>
      deleteOutreachProspect({
        data: { projectId, prospectId: prospect.id },
      }),
    onSuccess: async () => {
      await onDeleted();
      toast.success("Prospect removed");
    },
    onError: (error) =>
      toast.error(getStandardErrorMessage(error, "Could not remove prospect.")),
  });
  const generateMutation = useMutation({
    mutationFn: async () => {
      await updateOutreachProspect({ data: prospectData });
      return generateOutreachDraft({
        data: {
          projectId,
          prospectId: prospect.id,
          model,
          templateId,
          senderName,
          senderCompany,
          valueReason,
        },
      });
    },
    onSuccess: async (draft) => {
      setMessageId(draft.id);
      setSubject(draft.subject);
      setBody(draft.body);
      await onChanged();
      toast.success("Draft generated");
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(
          error,
          "Could not generate a draft. Check the server key and model.",
        ),
      ),
  });
  const saveDraftMutation = useMutation({
    mutationFn: () =>
      saveOutreachDraft({
        data: {
          projectId,
          prospectId: prospect.id,
          messageId,
          subject,
          body,
        },
      }),
    onSuccess: async (draft) => {
      setMessageId(draft.id);
      await onChanged();
      toast.success("Draft saved");
    },
    onError: (error) =>
      toast.error(getStandardErrorMessage(error, "Could not save draft.")),
  });
  const sendMutation = useMutation({
    mutationFn: async () => {
      await updateOutreachProspect({ data: prospectData });
      const draft = await saveOutreachDraft({
        data: {
          projectId,
          prospectId: prospect.id,
          messageId,
          subject,
          body,
        },
      });
      setMessageId(draft.id);
      return sendOutreachMessage({
        data: {
          projectId,
          prospectId: prospect.id,
          messageId: draft.id,
          fromName,
          subject,
          body,
        },
      });
    },
    onSuccess: async () => {
      setMessageId(undefined);
      setStatus("contacted");
      await onChanged();
      toast.success("Message sent");
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(
          error,
          "Could not send the message. Check the server key and sender.",
        ),
      ),
  });

  const canGenerate = useMemo(
    () => Boolean(valueReason.trim().length >= 5 && targetUrl.trim()),
    [targetUrl, valueReason],
  );
  const canSend = Boolean(contactEmail.trim() && subject.trim() && body.trim());

  return (
    <div className="space-y-5">
      <section className="space-y-6 rounded-xl border border-base-300 p-5 shadow-sm md:p-6">
        <ProspectDetailsSection
          {...{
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
          }}
          deletePending={deleteMutation.isPending}
          updatePending={updateMutation.isPending}
          onDelete={() => deleteMutation.mutate()}
          onUpdate={() => updateMutation.mutate()}
        />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-base-300 p-5 shadow-sm md:p-6">
          <AiDraftSection
            {...{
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
            }}
            pending={generateMutation.isPending}
            onGenerate={() => generateMutation.mutate()}
          />
        </section>
        <section className="rounded-xl border border-base-300 p-5 shadow-sm md:p-6">
          <MessageReviewSection
            {...{ subject, setSubject, body, setBody }}
            pending={saveDraftMutation.isPending}
            onSave={() => saveDraftMutation.mutate()}
          />
        </section>
        <section className="rounded-xl border border-base-300 p-5 shadow-sm md:p-6">
          <ResendSection
            {...{
              fromName,
              setFromName,
              canSend,
            }}
            toEmail={contactEmail}
            pending={sendMutation.isPending}
            onSend={() => sendMutation.mutate()}
          />
        </section>
        <section className="rounded-xl border border-base-300 p-5 shadow-sm md:p-6">
          <MessageHistorySection messages={prospect.messages} />
        </section>
      </div>
    </div>
  );
}
