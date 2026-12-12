import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PRODUCTS, decemberOffering, readBaseCatalog } from "./products";
import { checkOwner, checkPasscode } from "./orders.functions";

export const offer = z.object({
  label: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .regex(/^[^<>]+$/, "Use plain text for the label."),
  price: z.number().int().positive().max(1000000),
});
const offerKey = (product: string, option: string) => `offering:${product}:${option}`;
const baseCatalogKey = "catalog:base:v1";
const catalogKeys = [
  baseCatalogKey,
  ...PRODUCTS.flatMap((p) => p.options.map((o) => offerKey(p.id, o.id))),
];
const templateKey = "crm_default_follow_up";
const message = z.string().trim().min(1).max(4000);

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("app_settings")
    .select("key,value")
    .in("key", catalogKeys);
  if (error) throw new Error(error.message);
  const settings = new Map<string, string>(data.map((row) => [row.key, row.value]));
  const { readPreorderSettingsFromDb } = await import("./preorders.functions");
  const catalog = readBaseCatalog(settings.get(baseCatalogKey));
  const campaign = decemberOffering(catalog);
  if (!(await readPreorderSettingsFromDb()).isActive) {
    settings.delete(offerKey(campaign.productId, campaign.optionId));
  }
  const { data: stock, error: stockError } = await supabaseAdmin.rpc("catalog_inventory").single();
  // Old installations and a refreshing PostgREST schema cache can lack this RPC.
  // Preserve the pre-inventory availability flags only in that rollout window.
  if (stockError && !["PGRST202", "42883"].includes(stockError.code))
    throw new Error(stockError.message);
  const packSizes: Record<string, number> = { dozen: 12, half_crate: 15, crate: 30 };
  return catalog.map((product) => ({
    ...product,
    options: product.options.map((option) => {
      const raw = settings.get(offerKey(product.id, option.id));
      const saved = raw ? offer.parse(JSON.parse(raw)) : undefined;
      const available = !stock
        ? null
        : product.id === "eggs"
          ? Math.floor(stock.eggs / packSizes[option.id])
          : product.id === "live"
            ? stock.live
            : product.id === "dressed"
              ? stock.dressed
              : null;
      return {
        ...option,
        ...(saved && { displayName: saved.label, price: saved.price }),
        available,
        soldOut:
          ((!stock || product.id !== "eggs") && !!option.soldOut) ||
          (available !== null && available < 1),
      };
    }),
  }));
});

export const getFlashSaleDraft = createServerFn({ method: "POST" })
  .inputValidator(z.object({ passcode: z.string() }))
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const campaign = decemberOffering(PRODUCTS);
    const key = offerKey(campaign.productId, campaign.optionId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("app_settings")
      .select("key,value")
      .in("key", [baseCatalogKey, key]);
    if (error) throw new Error(error.message);
    const settings = new Map<string, string>(rows.map((row) => [row.key, row.value]));
    const base = decemberOffering(readBaseCatalog(settings.get(baseCatalogKey)));
    const raw = settings.get(key);
    const saved = raw ? offer.parse(JSON.parse(raw)) : base;
    return {
      label: saved.label === base.label ? "Broiler Flash Sale" : saved.label,
      price: saved.price,
    };
  });

export const getFollowUp = createServerFn({ method: "POST" })
  .inputValidator(z.object({ passcode: z.string() }))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", templateKey)
      .single();
    if (error) throw new Error(error.message);
    return row.value;
  });

export const saveFollowUp = createServerFn({ method: "POST" })
  .inputValidator(z.object({ passcode: z.string(), value: message }))
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ key: templateKey, value: data.value, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
  });
