import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PRODUCTS } from "./products";
import { checkOwner, checkPasscode } from "./orders.functions";

const offer = z.object({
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

export const saveOffering = createServerFn({ method: "POST" })
  .inputValidator(
    offer.extend({ passcode: z.string(), productId: z.string(), optionId: z.string() }),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    if (!PRODUCTS.find((p) => p.id === data.productId)?.options.some((o) => o.id === data.optionId))
      throw new Error("Unknown offering");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({
        key: offerKey(data.productId, data.optionId),
        value: JSON.stringify(offer.parse(data)),
        updated_at: new Date().toISOString(),
      });
    if (error) throw new Error(error.message);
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
