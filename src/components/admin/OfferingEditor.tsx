import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCatalog, saveOffering } from "@/lib/offering.functions";
import type { ProductOption } from "@/lib/products";

export function OfferingEditor({ passcode }: { passcode: string }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("live:3kg");
  const catalog = useQuery({
    queryKey: ["offering-catalog"],
    queryFn: () => getCatalog(),
    enabled: open,
  });
  const options = catalog.data?.flatMap((p) =>
    p.options.map((o) => ({ key: p.id + ":" + o.id, name: p.name, productId: p.id, option: o })),
  );
  const selected = options?.find((o) => o.key === key);
  return (
    <details
      className="mb-4 rounded-2xl border bg-white p-4"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">Edit offering name and price</summary>
      {open && (
        <div className="mt-3 space-y-3">
          {catalog.error && <p role="alert">{catalog.error.message}</p>}
          <label>
            Offering{" "}
            <select value={key} onChange={(e) => setKey(e.target.value)}>
              {options?.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.name} · {o.option.label}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <OfferForm
              key={key}
              name={selected.name}
              option={selected.option}
              productId={selected.productId}
              passcode={passcode}
            />
          )}
        </div>
      )}
    </details>
  );
}

function OfferForm({
  passcode,
  productId,
  option,
  name,
}: {
  passcode: string;
  productId: string;
  option: ProductOption;
  name: string;
}) {
  const [label, setLabel] = useState(option.displayName ?? name);
  const [price, setPrice] = useState(String(option.price));
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      saveOffering({
        data: { passcode, productId, optionId: option.id, label, price: Number(price) },
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["offering-catalog"] }),
  });
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label>
        Display name{" "}
        <input
          required
          maxLength={140}
          className="block rounded border p-2"
          value={label}
          onChange={(e) => {
            save.reset();
            setLabel(e.target.value);
          }}
        />
      </label>
      <label>
        Unit price (₦){" "}
        <input
          required
          type="number"
          min="1"
          max="1000000"
          className="block rounded border p-2"
          value={price}
          onChange={(e) => {
            save.reset();
            setPrice(e.target.value);
          }}
        />
      </label>
      <button disabled={save.isPending} className="rounded bg-emerald-800 p-2 text-white">
        Save offering
      </button>
      <span role="status">{save.error?.message ?? (save.isSuccess ? "Offering saved." : "")}</span>
    </form>
  );
}
