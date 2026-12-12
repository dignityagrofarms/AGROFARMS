import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PRODUCTS, decemberOffering } from "./products";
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
const templateKey = "crm_default_follow_up";
const message = z.string().trim().min(1).max(4000);

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("app_settings")
    .select("key,value")
    .like("key", "offering:%");
  if (error) throw new Error(error.message);
  const settings = new Map(data.map((row) => [row.key, row.value]));
  const { readPreorderSettingsFromDb } = await import("./preorders.functions");
  const campaign = decemberOffering(PRODUCTS);
  if (!(await readPreorderSettingsFromDb()).isActive) {
    settings.delete(offerKey(campaign.productId, campaign.optionId));
  }
  return PRODUCTS.map((product) => ({
    ...product,
    options: product.options.map((option) => {
      const raw = settings.get(offerKey(product.id, option.id));
      if (!raw) return option;
      const saved = offer.parse(JSON.parse(raw));
      return { ...option, displayName: saved.label, price: saved.price };
    }),
  }));
});

export const getFlashSaleDraft = createServerFn({ method: "POST" })
  .inputValidator(z.object({ passcode: z.string() }))
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const base = decemberOffering(PRODUCTS);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", offerKey(base.productId, base.optionId))
      .maybeSingle();
    if (error) throw new Error(error.message);
    const saved = row ? offer.parse(JSON.parse(row.value)) : base;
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
