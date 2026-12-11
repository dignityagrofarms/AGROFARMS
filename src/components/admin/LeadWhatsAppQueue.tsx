import { personalizeFollowUp, whatsappDigits } from "@/lib/lead-follow-up";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { adminLogLeadCommunication, type CrmLead } from "@/lib/farm.functions";

export type Recipient = Pick<CrmLead, "id" | "fullName" | "phone">;
export function LeadWhatsAppQueue({
  recipients,
  template,
  passcode,
  onClose,
}: {
  recipients: Recipient[];
  template: string;
  passcode: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [drafts, setDrafts] = useState(() =>
    recipients.map((lead) => ({
      lead,
      text: personalizeFollowUp(template, lead.fullName),
      consent: false,
      stage: "draft" as "draft" | "launched" | "opened" | "sent",
      openId: crypto.randomUUID(),
      sentId: crypto.randomUUID(),
    })),
  );
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const draft = drafts[index];
  const update = (patch: Partial<typeof draft>) =>
    setDrafts((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  async function record(sent: boolean) {
    setBusy(true);
    setError("");
    try {
      await adminLogLeadCommunication({
        data: {
          passcode,
          leadId: draft.lead.id,
          activityId: sent ? draft.sentId : draft.openId,
          activityType: "WhatsApp Message",
          messageSummary: sent ? "Marked sent by staff" : "Opened WhatsApp",
          content: draft.text,
          updateStatusToContacted: sent,
        },
      });
      update({ stage: sent ? "sent" : "opened" });
      void client.invalidateQueries({ queryKey: ["crm-leads"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save activity. Retry below.");
    } finally {
      setBusy(false);
    }
  }
  function launch() {
    const digits = whatsappDigits(draft.lead.phone);
    if (!/^[1-9]\d{7,14}$/.test(digits)) {
      setError("Check the recipient’s international phone number.");
      return;
    }
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      setError("Allow pop-ups and open WhatsApp again.");
      return;
    }
    tab.opener = null;
    tab.location.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(draft.text);
    update({ stage: "launched" });
    void record(false);
  }
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp follow-up"
      className="fixed inset-0 z-[65] grid place-items-center bg-black/60 p-4"
    >
      <section className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-auto rounded-2xl bg-white p-5">
        <div className="flex justify-between">
          <h3 className="font-bold">WhatsApp follow-up</h3>
          <button disabled={busy} onClick={onClose}>
            Close
          </button>
        </div>
        <nav aria-label="Recipients" className="flex flex-wrap gap-2">
          {drafts.map((row, i) => (
            <button
              key={row.lead.id}
              disabled={busy}
              aria-pressed={index === i}
              className="rounded border px-2 aria-pressed:bg-emerald-100"
              onClick={() => {
                setIndex(i);
                setError("");
              }}
            >
              {row.lead.fullName?.trim() || row.lead.phone}
              {row.stage === "sent" ? " ✓" : ""}
            </button>
          ))}
        </nav>
        <label className="block">
          Message to {draft.lead.phone}
          <textarea
            rows={8}
            className="mt-1 w-full rounded border p-2"
            value={draft.text}
            disabled={busy || draft.stage !== "draft"}
            onChange={(e) => update({ text: e.target.value })}
          />
        </label>
        <label className="flex gap-2">
          <input
            type="checkbox"
            checked={draft.consent}
            disabled={busy || draft.stage !== "draft"}
            onChange={(e) => update({ consent: e.target.checked })}
          />
          This contact opted in to promotional WhatsApp messages.
        </label>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {draft.stage === "sent" ? (
          <p role="status">Marked sent by staff.</p>
        ) : (
          <button
            className="rounded bg-emerald-800 px-4 py-2 text-white disabled:opacity-50"
            disabled={busy || !draft.consent || !draft.text.trim()}
            onClick={() =>
              draft.stage === "draft" ? launch() : void record(draft.stage === "opened")
            }
          >
            {busy
              ? "Saving…"
              : draft.stage === "draft"
                ? "Open WhatsApp"
                : draft.stage === "launched"
                  ? "Retry activity log"
                  : "Mark Sent"}
          </button>
        )}
      </section>
    </div>
  );
}
