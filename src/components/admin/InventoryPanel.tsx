import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  inventoryDashboard,
  saveLiveBirdRecount,
  saveInventoryMovement,
  saveInventoryThreshold,
} from "@/lib/inventory.functions";

const field = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm";
const button =
  "rounded-lg bg-[#0F3D24] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const units = new Map(
  Object.entries({
    "dressed loss": "birds",
    live: "birds",
    dressed: "birds",
    eggs: "eggs",
    feed: "kg",
  }),
);
const names = new Map(
  Object.entries({
    "dressed loss": "Dressed bird loss",
    live: "Live birds",
    dressed: "Dressed birds",
    eggs: "Eggs",
    feed: "Feed",
  }),
);
const number = (value: number) => value.toLocaleString("en-NG", { maximumFractionDigits: 3 });

export function InventoryPanel({ passcode, role }: { passcode: string; role: string }) {
  const query = useQuery({
    queryKey: ["inventory", passcode],
    queryFn: () => inventoryDashboard({ data: { passcode } }),
    refetchInterval: 30000,
  });
  const [batchId, setBatchId] = useState("");
  const [item, setItem] = useState("dressed");
  const [custom, setCustom] = useState("");
  const [unit, setUnit] = useState("");
  const [direction, setDirection] = useState("in");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [minimum, setMinimum] = useState("");
  const [thresholdItem, setThresholdItem] = useState("live");
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const data = query.data;
  const batch =
    data?.batches.find((b) => b.batch_id === batchId) ??
    data?.batches.find((b) => b.status === "active") ??
    data?.batches[0];
  const supplies = data?.supplies.filter((s) => s.batch_id === batch?.batch_id) ?? [];
  const stockItem = item === "" ? custom.trim().toLowerCase() : item;
  const stockUnit = units.get(item) ?? supplies.find((s) => s.item === item)?.unit ?? unit;
  const save = useMutation({
    mutationFn: () =>
      saveInventoryMovement({
        data: {
          passcode,
          id: requestId,
          batch: batch!.batch_id,
          item: stockItem,
          unit: stockUnit,
          quantity:
            Number(qty) *
            (item !== "dressed loss" && (item === "dressed" || direction === "in") ? 1 : -1),
          reason,
        },
      }),
    onSuccess: () => {
      setQty("");
      setReason("");
      setRequestId(crypto.randomUUID());
      setMessage("Movement recorded.");
      void query.refetch();
    },
  });
  const threshold = useMutation({
    mutationFn: () =>
      saveInventoryThreshold({
        data: { passcode, batch: batch!.batch_id, item: thresholdItem, minimum: Number(minimum) },
      }),
    onSuccess: () => {
      setMinimum("");
      setMessage("Alert level saved.");
      void query.refetch();
    },
  });
  if (query.error) return <p role="alert">{query.error.message}</p>;
  if (!data) return <p>Loading inventory…</p>;
  if (!batch) return <p>Create a farm batch to start tracking inventory.</p>;
  const rows = [
    { item: "live", physical: batch.live, reserved: batch.live_reserved },
    { item: "dressed", physical: batch.dressed, reserved: batch.dressed_reserved },
    { item: "eggs", physical: batch.eggs, reserved: batch.eggs_reserved },
    { item: "feed", physical: batch.feed, reserved: 0 },
    ...supplies.map((s) => ({ item: s.item, physical: s.available, reserved: 0 })),
  ];
  return (
    <section className="space-y-5 rounded-2xl border bg-white p-4 text-[#173c28] sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Inventory</h2>
          <p className="text-sm text-stone-600">
            Approved farm records and orders update these quantities automatically.
          </p>
        </div>
        <label className="text-sm">
          Farm batch
          <select
            className={field}
            value={batch.batch_id}
            onChange={(e) => {
              setBatchId(e.target.value);
              setItem("dressed");
              setThresholdItem("live");
              setMessage("");
              setRequestId(crypto.randomUUID());
            }}
          >
            {data.batches.map((b) => (
              <option key={b.batch_id} value={b.batch_id}>
                {b.batch_name} · {b.status}
              </option>
            ))}
          </select>
        </label>
      </div>
      {data.unassigned > 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm">
          {data.unassigned} paid or dispatched order(s) need a batch assignment. Review them in
          Orders and Flash Sale before relying on available quantities.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50">
            <tr>
              {["Item", "On hand", "Reserved", "Available", "Alert level"].map((t) => (
                <th key={t} className="p-2">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const limit =
                data.thresholds.find((t) => t.batch_id === batch.batch_id && t.item === r.item)
                  ?.minimum ?? 0;
              const available = r.physical - r.reserved;
              return (
                <tr key={r.item} className="border-t">
                  <th className="p-2">
                    {names.get(r.item) ?? r.item}{" "}
                    <small>
                      ({units.get(r.item) ?? supplies.find((s) => s.item === r.item)?.unit})
                    </small>
                  </th>
                  <td className="p-2">{number(r.physical)}</td>
                  <td className="p-2">{number(r.reserved)}</td>
                  <td className="p-2">
                    {number(available)}{" "}
                    {available <= limit && (
                      <span className="text-xs text-amber-800">Low stock</span>
                    )}
                  </td>
                  <td className="p-2">{number(limit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {role === "owner" && batch.status === "active" && (
        <>
          <LiveBirdRecount
            key={batch.batch_id}
            passcode={passcode}
            batchId={batch.batch_id}
            live={batch.live}
            reserved={batch.live_reserved}
            refresh={() => query.refetch()}
          />
          <form
            className="space-y-3 rounded-xl border p-4"
            onSubmit={(e) => {
              e.preventDefault();
              setMessage("");
              save.mutate();
            }}
          >
            <h3 className="font-semibold">Record a stock movement</h3>
            <p className="text-sm text-stone-600">
              Use farm activities for egg collections and feed use. Record dressing, breakage,
              physical count adjustments and supplies here.
            </p>
            <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-3">
              <label>
                Item
                <select className={field} value={item} onChange={(e) => setItem(e.target.value)}>
                  {[
                    "live",
                    "dressed",
                    "dressed loss",
                    "eggs",
                    "feed",
                    ...supplies.map((s) => s.item),
                  ].map((k) => (
                    <option key={k} value={k}>
                      {names.get(k) ?? k}
                    </option>
                  ))}
                  <option value="">New supply…</option>
                </select>
              </label>
              {item === "" && (
                <>
                  <label>
                    Supply name
                    <input
                      required
                      className={field}
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                    />
                  </label>
                  <label>
                    Unit
                    <input
                      required
                      className={field}
                      placeholder="e.g. boxes"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    />
                  </label>
                </>
              )}
              {!["dressed", "dressed loss"].includes(item) && (
                <label>
                  Movement
                  <select
                    className={field}
                    value={direction}
                    onChange={(e) => setDirection(e.target.value)}
                  >
                    <option value="in">Add to stock</option>
                    <option value="out">Remove from stock</option>
                  </select>
                </label>
              )}
              <label>
                {item === "dressed" ? "Live birds dressed" : "Quantity"}
                <input
                  className={field}
                  type="number"
                  min={["live", "eggs", "dressed", "dressed loss"].includes(item) ? 1 : 0.001}
                  step={["live", "eggs", "dressed", "dressed loss"].includes(item) ? 1 : 0.001}
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </label>
              <label className="sm:col-span-2">
                Reason
                <input
                  className={field}
                  required
                  maxLength={200}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            </fieldset>
            <button className={button} disabled={save.isPending}>
              Record movement
            </button>
            {save.error && <p role="alert">{save.error.message}</p>}
          </form>
          <details className="rounded-xl border p-4">
            <summary className="cursor-pointer font-semibold">Set a low-stock alert</summary>
            <form
              className="mt-3 flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                threshold.mutate();
              }}
            >
              <label>
                Item
                <select
                  className={field}
                  value={thresholdItem}
                  onChange={(e) => setThresholdItem(e.target.value)}
                >
                  {rows.map((r) => (
                    <option key={r.item} value={r.item}>
                      {names.get(r.item) ?? r.item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Alert at or below
                <input
                  required
                  className={field}
                  type="number"
                  min="0"
                  step="any"
                  value={minimum}
                  onChange={(e) => setMinimum(e.target.value)}
                />
              </label>
              <button className={button} disabled={threshold.isPending}>
                Save alert level
              </button>
              {threshold.error && <p role="alert">{threshold.error.message}</p>}
            </form>
          </details>
        </>
      )}
      {message && <p role="status">{message}</p>}
      <h3 className="font-semibold">Recent movements</h3>
      <ul className="divide-y text-sm">
        {data.movements
          .filter((m) => m.batch_id === batch.batch_id)
          .map((m, i) => (
            <li key={i} className="py-2">
              <strong>
                {names.get(m.item) ?? m.item} · {m.quantity > 0 ? "+" : ""}
                {number(m.quantity)} {m.unit}
              </strong>{" "}
              · {m.reason}
              <br />
              <small>
                {m.actor} ·{" "}
                {new Date(m.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}
              </small>
            </li>
          ))}
      </ul>
      {!data.movements.some((m) => m.batch_id === batch.batch_id) && (
        <p className="text-sm text-stone-600">No movements recorded for this batch.</p>
      )}
    </section>
  );
}

function LiveBirdRecount({
  passcode,
  batchId,
  live,
  reserved,
  refresh,
}: {
  passcode: string;
  batchId: string;
  live: number;
  reserved: number;
  refresh: () => Promise<unknown>;
}) {
  const [entry, setEntry] = useState<{ value: string; expected: number; id: string } | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      if (!entry) return;
      await saveLiveBirdRecount({
        data: {
          passcode,
          batch: batchId,
          counted: Number(entry.value),
          expected: entry.expected,
          id: entry.id,
        },
      });
    },
    onSuccess: async () => {
      setEntry(null);
      await refresh();
    },
    onError: async () => {
      await refresh();
    },
  });
  return (
    <form
      className="space-y-3 rounded-xl border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h3 className="font-semibold">Count live birds</h3>
      <p className="text-sm text-stone-600">
        Count every live bird physically in this batch, including birds held for customers. The
        system deducts assigned reservations when calculating availability.
      </p>
      <label className="block text-sm">
        Live birds counted
        <input
          className={field}
          type="number"
          required
          min="0"
          step="1"
          max="2147483647"
          disabled={save.isPending}
          value={entry?.value ?? ""}
          onChange={(e) => {
            save.reset();
            setEntry({ value: e.target.value, expected: live, id: crypto.randomUUID() });
          }}
        />
      </label>
      {entry?.value && (
        <p className="text-sm">
          {Number(entry.value) < reserved
            ? `Review the ${reserved} birds reserved before entering a lower count.`
            : `Available after saving: ${number(Number(entry.value) - reserved)} birds.`}
        </p>
      )}
      <button
        className={button}
        disabled={!entry?.value || save.isPending || Number(entry.value) < reserved}
      >
        Save physical count
      </button>
      {save.isSuccess && <p role="status">Physical count recorded.</p>}
      {save.error && <p role="alert">{save.error.message}</p>}
    </form>
  );
}
