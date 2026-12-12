import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkOwner, checkPasscode, parseAdminCredential } from "./orders.functions";

const auth = z.object({ passcode: z.string().min(1) });
const itemName = z.string().trim().min(1).max(80).toLowerCase();
const dashboard = z.object({
  batches: z.array(
    z.object({
      batch_id: z.string(),
      batch_name: z.string(),
      status: z.string(),
      live: z.number(),
      live_reserved: z.number(),
      dressed: z.number(),
      dressed_reserved: z.number(),
      eggs: z.number(),
      eggs_reserved: z.number(),
      feed: z.number(),
    }),
  ),
  thresholds: z.array(z.object({ batch_id: z.string(), item: z.string(), minimum: z.number() })),
  supplies: z.array(
    z.object({ batch_id: z.string(), item: z.string(), unit: z.string(), available: z.number() }),
  ),
  movements: z.array(
    z.object({
      batch_id: z.string(),
      item: z.string(),
      unit: z.string(),
      quantity: z.number(),
      reason: z.string(),
      actor: z.string(),
      created_at: z.string(),
    }),
  ),
  unassigned: z.number(),
});

export const inventoryDashboard = createServerFn({ method: "POST" })
  .inputValidator(auth)
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("inventory_dashboard");
    if (result.error) throw new Error(result.error.message);
    return dashboard.parse(result.data);
  });

export const saveInventoryMovement = createServerFn({ method: "POST" })
  .inputValidator(
    auth.extend({
      id: z.string().uuid(),
      batch: z.string().uuid(),
      item: itemName,
      unit: z.string().trim().min(1).max(24).toLowerCase(),
      quantity: z
        .number()
        .finite()
        .min(-1000000)
        .max(1000000)
        .refine((n) => n !== 0),
      reason: z.string().trim().min(1).max(200),
    }),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("record_inventory_movement", {
      movement_id: data.id,
      batch: data.batch,
      stock_item: data.item,
      stock_unit: data.unit,
      delta: data.quantity,
      note: data.reason,
      username: parseAdminCredential(data.passcode).username,
    });
    if (result.error) throw new Error(result.error.message);
  });

export const saveInventoryThreshold = createServerFn({ method: "POST" })
  .inputValidator(
    auth.extend({
      batch: z.string().uuid(),
      item: itemName,
      minimum: z.number().finite().min(0).max(1000000),
    }),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin
      .from("inventory_thresholds")
      .upsert({ batch_id: data.batch, item: data.item, minimum: data.minimum });
    if (result.error) throw new Error(result.error.message);
  });

export const saveLiveBirdRecount = createServerFn({ method: "POST" })
  .inputValidator(
    auth.extend({
      id: z.string().uuid(),
      batch: z.string().uuid(),
      expected: z.number().finite(),
      counted: z.number().int().min(0).max(2147483647),
    }),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_live_bird_recount", {
      recount_id: data.id,
      batch: data.batch,
      expected: data.expected,
      counted_birds: data.counted,
      username: parseAdminCredential(data.passcode).username,
    });
    if (error) throw new Error(error.message);
  });
