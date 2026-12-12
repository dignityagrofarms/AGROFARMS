import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFlashSaleDraft } from "@/lib/offering.functions";
import {
  adminUpdatePreorderSettings,
  getPreorderSettings,
  type PreorderSettings,
} from "@/lib/preorders.functions";

export function FlashSaleEditor({ passcode }: { passcode: string }) {
  const catalog = useQuery({
    queryKey: ["flash-sale-draft", passcode],
    queryFn: () => getFlashSaleDraft({ data: { passcode } }),
  });
  const settings = useQuery({
    queryKey: ["preorder-settings"],
    queryFn: () => getPreorderSettings(),
  });
  if (catalog.error || settings.error)
    return <p role="alert">{(catalog.error ?? settings.error)?.message}</p>;
  if (!catalog.data || !settings.data) return <p>Loading flash sale…</p>;
  return <CampaignForm passcode={passcode} sale={catalog.data} settings={settings.data} />;
}

function localTime(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function CampaignForm({
  passcode,
  sale,
  settings,
}: {
  passcode: string;
  sale: { label: string; price: number };
  settings: PreorderSettings;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(sale.label);
  const [price, setPrice] = useState(String(sale.price));
  const [enabled, setEnabled] = useState(settings.enabled);
  const [ends, setEnds] = useState(localTime(settings.endDateTime));
  const save = useMutation({
    mutationFn: () =>
      adminUpdatePreorderSettings({
        data: {
          passcode,
          enabled,
          endDateTime: ends ? new Date(ends).toISOString() : null,
          campaign: { label: name, price: Number(price) },
        },
      }),
    onSuccess: () =>
      Promise.all(
        ["flash-sale-draft", "offering-catalog", "preorder-settings"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
  const input = "mt-1 block w-full rounded-xl border bg-white px-3 py-2";
  return (
    <form
      onChange={() => save.reset()}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-4 rounded-2xl bg-[#F7F5F0] p-5"
    >
      <h3 className="font-bold">Flash sale settings</h3>
      <p className="text-sm">Live broiler · 3 kg per bird</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Campaign name
          <input
            className={input}
            required
            maxLength={140}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Christmas Broiler Flash Sale"
          />
        </label>
        <label>
          Sale price per bird (₦)
          <input
            className={input}
            required
            type="number"
            min="1"
            max="1000000"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Open for flash sale orders
      </label>
      <label className="block">
        Sale ends (optional)
        <input
          className={input}
          type="datetime-local"
          value={ends}
          onChange={(e) => setEnds(e.target.value)}
        />
      </label>
      <button disabled={save.isPending} className="rounded-full bg-[#0F3D24] px-5 py-2 text-white">
        {save.isPending ? "Saving…" : "Save flash sale"}
      </button>
      <p role="status">{save.error?.message ?? (save.isSuccess ? "Flash sale saved." : "")}</p>
    </form>
  );
}
