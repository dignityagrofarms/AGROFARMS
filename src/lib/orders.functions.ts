import { resolveAdminRole } from "./admin-auth";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Normalize Nigerian phone numbers to a comparable digits-only form.
// "08167099492", "+2348167099492", "234 708 347 6366" all become "2347083476366".
function normalizePhone(input: string): string {
  const digits = input.replace(/\D+/g, "");
  if (digits.startsWith("234")) return digits;
  if (digits.startsWith("0") && digits.length >= 11) return "234" + digits.slice(1);
  if (digits.length === 10) return "234" + digits;
  return digits;
}

function makeOrderCode(): string {
  const n = Math.floor(10000 + Math.random() * 90000);
  return `DAF-${n}`;
}

// The order code doubles as the tracking code and the receipt number, so a
// customer only ever has one simple code to remember (e.g. DAF-12345).

export const MIN_ORDER_SUBTOTAL = 5000;

// Codes are used inside PostgREST .or() filters, so keep them to safe chars.
function safeCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
}

const itemSchema = z.object({
  productId: z.string().optional(),
  optionId: z.string().optional(),
  product: z.string().min(1).max(200),
  option: z.string().min(1).max(200),
  qty: z.number().int().min(1).max(500),
  unitPrice: z.number().int().min(0),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(3).max(300),
  deliveryZone: z.enum(["owerri", "outside"]),
  items: z.array(itemSchema).min(1).max(20),
  subtotal: z
    .number()
    .int()
    .min(MIN_ORDER_SUBTOTAL, {
      message: `Minimum order is ${"\u20a6"}5,000. Please add a little more to your order.`,
    }),
  deliveryFee: z.number().int().min(0),
  total: z.number().int().min(0),
  notes: z.string().trim().max(1000).optional().nullable(),
  voucherCode: z.string().trim().max(40).optional().nullable(),
  placedBy: z
    .object({
      username: z.string().trim().min(1).max(60),
      role: z.enum(["owner", "manager", "staff"]),
    })
    .optional()
    .nullable(),
});

const normalizeVoucherCode = (input: string) =>
  input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");

type VoucherRow = {
  code: string;
  discount_type: string;
  discount_value: number;
  expires_at: string | null;
  max_uses: number | null;
  uses_count: number;
  active: boolean;
};

function calculateVoucherDiscount(voucher: VoucherRow, subtotal: number): number {
  if (voucher.discount_type === "percent")
    return Math.min(subtotal, Math.floor((subtotal * voucher.discount_value) / 100));
  return Math.min(subtotal, voucher.discount_value);
}

function voucherIsUsable(voucher: VoucherRow): boolean {
  return (
    voucher.active &&
    (!voucher.expires_at || new Date(voucher.expires_at).getTime() >= Date.now()) &&
    (voucher.max_uses === null || voucher.uses_count < voucher.max_uses)
  );
}

async function findUsableVoucher(code: string): Promise<VoucherRow | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("discount_vouchers")
    .select("code, discount_type, discount_value, expires_at, max_uses, uses_count, active")
    .eq("code", normalizeVoucherCode(code))
    .maybeSingle();
  if (error) throw new Error("Could not validate that voucher right now.");
  if (!data || !voucherIsUsable(data as VoucherRow)) return null;
  return data as VoucherRow;
}

const voucherCheckSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.number().int().min(0),
});

export const validateVoucher = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => voucherCheckSchema.parse(data))
  .handler(async ({ data }) => {
    const code = normalizeVoucherCode(data.code);
    const voucher = await findUsableVoucher(code);
    if (!voucher)
      return {
        valid: false as const,
        code,
        discountAmount: 0,
        message: "That voucher is invalid, expired, inactive, or fully used.",
      };
    const discountAmount = calculateVoucherDiscount(voucher, data.subtotal);
    return {
      valid: true as const,
      code: voucher.code,
      discountAmount,
      discountType: voucher.discount_type,
      discountValue: voucher.discount_value,
      message:
        voucher.discount_type === "percent"
          ? `${voucher.discount_value}% discount applied.`
          : `Discount of ${"\u20a6"}${voucher.discount_value.toLocaleString("en-NG")} applied.`,
    };
  });

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createOrderSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getCatalog } = await import("./offering.functions");
    const catalog = await getCatalog();

    // RECALCULATE SUBTOTAL FROM TRUE BACKEND PRICES
    let trueSubtotal = 0;
    const validatedItems = data.items.map((item) => {
      // Find base product name (strip out "PRE-ORDER · " prefix if present)
      const baseProductName = item.product.replace(/^PRE-ORDER · /, "");
      const product = catalog.find((p) =>
        item.productId ? p.id === item.productId : p.name === baseProductName,
      );
      const optionMatch = product?.options.find((o) =>
        item.optionId
          ? o.id === item.optionId
          : item.option === o.label || item.option.startsWith(o.label + " · Pre-order for "),
      );
      if (!product || !optionMatch || optionMatch.soldOut)
        throw new Error("This offering is unavailable. Refresh and select an available option.");
      if (optionMatch.available !== null && item.qty > optionMatch.available)
        throw new Error(`Only ${optionMatch.available} available for this selection.`);
      const label = optionMatch.displayName ?? product.name;
      const scheduled = item.product === "PRE-ORDER · " + label;
      if (item.unitPrice !== optionMatch.price || (!scheduled && item.product !== label))
        throw new Error(
          "The offering changed. Refresh to review the current name and price before submitting.",
        );
      const suffix =
        scheduled && item.option.startsWith(optionMatch.label + " · Pre-order for ")
          ? item.option.slice(optionMatch.label.length)
          : "";
      const truePrice = optionMatch.price;
      trueSubtotal += truePrice * item.qty;

      return {
        productId: product.id,
        optionId: optionMatch.id,
        product: scheduled ? "PRE-ORDER · " + label : label,
        option: optionMatch.label + suffix,
        qty: item.qty,
        unitPrice: truePrice, // Overwrite with true backend price
      };
    });

    if (trueSubtotal < MIN_ORDER_SUBTOTAL) {
      throw new Error(
        `Minimum order is ₦${MIN_ORDER_SUBTOTAL.toLocaleString("en-NG")}. Please add a little more to your order.`,
      );
    }

    const trueDeliveryFee = data.deliveryZone === "owerri" ? 0 : 1000;
    const phone = normalizePhone(data.phone);

    let discountAmount = 0;
    let voucherCode: string | null = null;
    if (data.voucherCode?.trim()) {
      const voucher = await findUsableVoucher(data.voucherCode);
      if (!voucher) throw new Error("That voucher is invalid, expired, inactive, or fully used.");
      discountAmount = calculateVoucherDiscount(voucher, trueSubtotal);
      voucherCode = voucher.code;
    }
    const finalTotal = trueSubtotal + trueDeliveryFee - discountAmount;

    // Retry a few times on the unlikely event of an order_code collision.
    for (let attempt = 0; attempt < 5; attempt++) {
      const orderCode = makeOrderCode();
      const trackCode = orderCode;
      const { data: row, error } = await supabaseAdmin
        .from("orders")
        .insert({
          order_code: orderCode,
          track_code: trackCode,
          customer_name: data.customerName,
          phone,
          address: data.address,
          delivery_zone: data.deliveryZone,
          items: validatedItems,
          subtotal: trueSubtotal,
          delivery_fee: trueDeliveryFee,
          total: finalTotal,
          discount_amount: discountAmount,
          voucher_code: voucherCode,
          notes: data.notes ?? null,
          status: "received",
        })
        .select("order_code, track_code")
        .single();

      if (!error && row) {
        if (voucherCode) {
          const { data: voucher } = await supabaseAdmin
            .from("discount_vouchers")
            .select("uses_count")
            .eq("code", voucherCode)
            .maybeSingle();
          if (voucher) {
            await supabaseAdmin
              .from("discount_vouchers")
              .update({ uses_count: voucher.uses_count + 1 })
              .eq("code", voucherCode);
          }
        }
        if (data.placedBy) {
          try {
            const { data: mapRow } = await supabaseAdmin
              .from("app_settings")
              .select("value")
              .eq("key", "order_placed_by_map")
              .maybeSingle();
            const existingMap = mapRow?.value ? JSON.parse(mapRow.value) : {};
            existingMap[row.order_code] = {
              username: data.placedBy.username.toLowerCase(),
              role: data.placedBy.role,
              at: new Date().toISOString(),
            };
            await supabaseAdmin.from("app_settings").upsert(
              {
                key: "order_placed_by_map",
                value: JSON.stringify(existingMap),
                updated_at: new Date().toISOString(),
              },
              { onConflict: "key" },
            );
          } catch (metaErr) {
            console.warn("Could not record order_placed_by_map metadata:", metaErr);
          }
        }
        return {
          orderCode: row.order_code,
          trackCode: row.track_code as string,
          total: finalTotal,
          discountAmount,
        };
      }
      if (error && !/duplicate key|unique/i.test(error.message)) {
        console.error("createOrder failed", error);
        throw new Error("Could not save your order. Please try again.");
      }
    }
    throw new Error("Could not generate an order code. Please try again.");
  });

const trackSchema = z.object({
  phone: z.string().max(30).optional(),
  trackCode: z.string().trim().min(4).max(20),
});

export type TrackedOrder = {
  orderCode: string;
  trackCode: string;
  customerName: string;
  phone: string;
  address: string;
  status: "received" | "preparing" | "out_for_delivery" | "delivered" | "cancelled";
  statusNote: string | null;
  eta: string | null;
  items: { product: string; option: string; qty: number; unitPrice: number }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryZone: string;
  createdAt: string;
  updatedAt: string;
  paymentStatus: "pending" | "submitted" | "approved" | "rejected";
  paymentRejectionReason: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
};

export const trackByCode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => trackSchema.parse(data))
  .handler(async ({ data }): Promise<{ orders: TrackedOrder[] }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (
      await import("./customer-access.server")
    ).requireCustomerAccess(supabaseAdmin, data.trackCode, data.phone);
    const code = safeCode(data.trackCode);

    const { data: rows, error } = await supabaseAdmin
      .from("orders")
      .select(
        "order_code, track_code, customer_name, phone, address, status, status_note, eta, items, subtotal, delivery_fee, total, delivery_zone, created_at, updated_at, payment_status, payment_rejection_reason, cancelled_at, cancelled_by, cancel_reason",
      )
      .or(`track_code.eq.${code},order_code.eq.${code}`)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      console.error("trackByCode failed", error);
      throw new Error("Could not look up that order. Please try again.");
    }

    return {
      orders: (rows ?? []).map((r) => ({
        orderCode: r.order_code,
        trackCode: (r as any).track_code ?? "",
        customerName: (r as any).customer_name ?? "",
        phone: (r as any).phone ?? "",
        address: (r as any).address ?? "",
        status: r.status as TrackedOrder["status"],
        statusNote: r.status_note,
        eta: r.eta,
        items: (r.items as TrackedOrder["items"]) ?? [],
        subtotal: r.subtotal,
        deliveryFee: r.delivery_fee,
        total: r.total,
        deliveryZone: r.delivery_zone,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        paymentStatus: (r as any).payment_status,
        paymentRejectionReason: (r as any).payment_rejection_reason,
        cancelledAt: r.cancelled_at,
        cancelledBy: r.cancelled_by,
        cancelReason: r.cancel_reason,
      })),
    };
  });

// ---- Unified tracker: searches BOTH orders and preorders by any code ----

export type TrackedPreorder = {
  type: "preorder";
  preorderCode: string;
  customerName: string;
  phone: string;
  address: string;
  product: string;
  quantity: number;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  reservationType: string;
  paymentStatus: string;
  deliveryStatus: string;
  preferredDeliveryDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TrackedOrderResult = (TrackedOrder & { type: "order" }) | TrackedPreorder;

export const trackUnified = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => trackSchema.parse(data))
  .handler(async ({ data }): Promise<{ result: TrackedOrderResult | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (
      await import("./customer-access.server")
    ).requireCustomerAccess(supabaseAdmin, data.trackCode, data.phone);
    const code = safeCode(data.trackCode);

    // Try regular orders table first
    const { data: orderRows, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(
        "order_code, track_code, customer_name, phone, address, status, status_note, eta, items, subtotal, delivery_fee, total, delivery_zone, created_at, updated_at, payment_status, payment_rejection_reason, cancelled_at, cancelled_by, cancel_reason",
      )
      .or(`track_code.eq.${code},order_code.eq.${code}`)
      .order("created_at", { ascending: false })
      .limit(1);

    if (orderError) console.error("trackUnified orders query failed", orderError);

    if (orderRows && orderRows.length > 0) {
      const r = orderRows[0];
      return {
        result: {
          type: "order",
          orderCode: r.order_code,
          trackCode: (r as any).track_code ?? "",
          customerName: (r as any).customer_name ?? "",
          phone: (r as any).phone ?? "",
          address: (r as any).address ?? "",
          status: r.status as TrackedOrder["status"],
          statusNote: r.status_note,
          eta: r.eta,
          items: (r.items as TrackedOrder["items"]) ?? [],
          subtotal: r.subtotal,
          deliveryFee: r.delivery_fee,
          total: r.total,
          deliveryZone: r.delivery_zone,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          paymentStatus: (r as any).payment_status,
          paymentRejectionReason: (r as any).payment_rejection_reason,
          cancelledAt: r.cancelled_at,
          cancelledBy: r.cancelled_by,
          cancelReason: r.cancel_reason,
        },
      };
    }

    // Try preorders table
    const { data: preorderRow, error: preorderError } = await supabaseAdmin
      .from("preorders")
      .select(
        "preorder_code, customer_name, phone, address, product, quantity, total_amount, amount_paid, balance, reservation_type, payment_status, delivery_status, preferred_delivery_date, notes, created_at, updated_at",
      )
      .eq("preorder_code", code)
      .maybeSingle();

    if (preorderError) console.error("trackUnified preorders query failed", preorderError);

    if (preorderRow) {
      return {
        result: {
          type: "preorder",
          preorderCode: preorderRow.preorder_code,
          customerName: preorderRow.customer_name,
          phone: preorderRow.phone,
          address: preorderRow.address,
          product: preorderRow.product,
          quantity: preorderRow.quantity,
          totalAmount: preorderRow.total_amount,
          amountPaid: preorderRow.amount_paid,
          balance: preorderRow.balance,
          reservationType: preorderRow.reservation_type,
          paymentStatus: preorderRow.payment_status,
          deliveryStatus: preorderRow.delivery_status,
          preferredDeliveryDate: preorderRow.preferred_delivery_date,
          notes: preorderRow.notes,
          createdAt: preorderRow.created_at,
          updatedAt: preorderRow.updated_at,
        },
      };
    }

    return { result: null };
  });

// ---------- Customer cancellation ----------

// Lost your code? Look it up with the phone number used on the order.
export const recoverCodesByPhone = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ phone: z.string().trim().min(7).max(30) }).parse(data),
  )
  .handler(
    async ({
      data,
    }): Promise<{
      codes: { code: string; status: string; createdAt: string; total: number }[];
    }> => {
      throw new Error(
        "For privacy, phone-only recovery is unavailable. Enter your order reference and phone, or contact the farm for help.",
      );
    },
  );

const cancelSchema = z.object({
  phone: z.string().max(30).optional(),
  trackCode: z.string().trim().min(4).max(20),
  reason: z.string().trim().min(1).max(300),
});

export const cancelOrderByCustomer = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => cancelSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (
      await import("./customer-access.server")
    ).requireCustomerAccess(supabaseAdmin, data.trackCode, data.phone);
    const { data: row, error } = await supabaseAdmin
      .from("orders")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancelled_by: "customer",
        cancel_reason: data.reason,
        status_note: `Cancelled by customer: ${data.reason}`,
      })
      .or(`track_code.eq.${safeCode(data.trackCode)},order_code.eq.${safeCode(data.trackCode)}`)
      .in("status", ["received", "preparing"])
      .in("payment_status", ["pending", "submitted", "rejected"])
      .select("order_code")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row)
      throw new Error("This order can no longer be cancelled online. Please call 081 6709 9492.");
    return { ok: true };
  });

// ---------- Admin ----------

export const ADMIN_STORAGE_KEY = "daf_admin_passcode";
export type AdminRole = "owner" | "manager" | "staff";

type AdminCredential = { username: string; passcode: string };

export function parseAdminCredential(value: string): AdminCredential {
  try {
    const parsed = JSON.parse(value) as Partial<AdminCredential>;
    if (typeof parsed.username === "string" && typeof parsed.passcode === "string") {
      return { username: parsed.username.trim().toLowerCase(), passcode: parsed.passcode };
    }
  } catch {
    // Older browser sessions stored only the passcode. Treat those as owner
    // recovery credentials so existing admins are not locked out.
  }
  return { username: "owner", passcode: value };
}

async function hashPasscode(passcode: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(passcode));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Owner and staff use separate credentials. The permanent ADMIN_PASSCODE is
// the owner recovery credential; the saved app setting is the staff credential.
export async function checkPasscode(value: string): Promise<AdminRole> {
  if (!value) throw new Error("Invalid login details.");
  const credential = parseAdminCredential(value);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: account, error } = await supabaseAdmin
    .from("admin_access")
    .select("username,role,passcode_hash,active")
    .eq("username", credential.username)
    .maybeSingle();
  if (error) throw new Error("Login is temporarily unavailable.");
  const { data: legacy, error: legacyError } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "admin_passcode")
    .maybeSingle();
  if (legacyError) throw new Error("Login is temporarily unavailable.");
  const role = resolveAdminRole({
    username: credential.username,
    suppliedPasscode: credential.passcode,
    suppliedHash: await hashPasscode(credential.passcode),
    account,
    masterUsername: process.env.ADMIN_USERNAME || "owner",
    masterPasscode: process.env.ADMIN_PASSCODE,
    legacyStaffPasscode: legacy?.value,
  });
  await (await import("./request-actor.server")).setRequestActor(credential.username, role);
  return role;
}

export const adminVerifyLogin = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        username: z.string().trim().min(1).toLowerCase(),
        passcode: z.string().trim().min(1),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; role: AdminRole; username: string }> => {
    const credStr = JSON.stringify({ username: data.username, passcode: data.passcode });
    const role = await checkPasscode(credStr);
    return { ok: true, role, username: data.username };
  });

export async function checkOwner(value: string) {
  const role = await checkPasscode(value);
  if (role !== "owner") throw new Error("Owner access is required for this action.");
  return role;
}

// Lets a signed-in admin see the passcode currently in use and change it.
export const adminGetPasscode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ passcode: z.string().min(1).max(200) }).parse(data))
  .handler(async ({ data }): Promise<{ current: string; isMaster: boolean }> => {
    await checkOwner(data.passcode);
    return { current: "", isMaster: true };
  });

export const adminSetPasscode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string().min(1).max(200),
        newPasscode: z.string().trim().min(6).max(60),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const credential = parseAdminCredential(data.passcode);

    // Upsert owner's admin_access row with new hashed passcode without overwriting legacy staff app_settings
    const hash = await hashPasscode(data.newPasscode);
    const { error } = await supabaseAdmin.from("admin_access").upsert(
      {
        username: credential.username || "owner",
        role: "owner",
        passcode_hash: hash,
        active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "username" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface UserAccountItem {
  id: string;
  username: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  department?: string | null;
  status?: "active" | "suspended" | "on_leave" | "terminated";
  joinDate?: string | null;
  emergencyContact?: string | null;
  notes?: string | null;
}

export const adminListUserAccounts = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ passcode: z.string() }).parse(data))
  .handler(async ({ data }): Promise<UserAccountItem[]> => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const masterUser = (process.env.ADMIN_USERNAME || "owner").toLowerCase();

    const { data: rows, error } = await supabaseAdmin
      .from("admin_access")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const items: UserAccountItem[] = (rows || []).map((r: any) => ({
      id: r.id,
      username: r.username,
      role: r.role as AdminRole,
      active: r.active,
      createdAt: r.created_at,
      lastLoginAt: r.last_login_at ?? null,
      fullName: r.full_name ?? null,
      phone: r.phone ?? null,
      email: r.email ?? null,
      address: r.address ?? null,
      department: r.department ?? "Farm Operations",
      status: r.status ?? (r.active ? "active" : "suspended"),
      joinDate: r.join_date ?? r.created_at?.split("T")[0] ?? null,
      emergencyContact: r.emergency_contact ?? null,
      notes: r.notes ?? null,
    }));

    if (!items.some((i) => i.username === masterUser)) {
      items.unshift({
        id: "master-owner-account",
        username: masterUser,
        role: "owner",
        active: true,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        fullName: "Dignity Owner",
        department: "Management",
        status: "active",
      });
    }

    return items;
  });

export const adminCreateUserAccount = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(3).max(50).toLowerCase(),
        targetPasscode: z.string().trim().min(6).max(60),
        targetRole: z.enum(["owner", "manager", "staff"]),
        fullName: z.string().optional().nullable(),
        phone: z.string().optional().nullable(),
        email: z.string().optional().nullable(),
        address: z.string().optional().nullable(),
        department: z.string().optional().nullable(),
        emergencyContact: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      console.log("[adminCreateUserAccount] Validating access for account creation...");
      await checkOwner(data.passcode);

      const targetUsername = data.targetUsername.trim().toLowerCase();
      const masterUser = (process.env.ADMIN_USERNAME || "owner").toLowerCase();
      const reservedUsernames = new Set(["owner", "admin", "everyone", "system", masterUser]);

      if (reservedUsernames.has(targetUsername)) {
        throw new Error(
          `Username "${targetUsername}" already exists and is reserved for system administration! Please choose a different username.`,
        );
      }

      console.log(
        `[adminCreateUserAccount] Initializing Supabase to create user: ${targetUsername}`,
      );
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      // Check if username already exists so we never overwrite an existing user account
      const { data: existingUser } = await supabaseAdmin
        .from("admin_access")
        .select("username")
        .eq("username", targetUsername)
        .maybeSingle();

      if (existingUser) {
        throw new Error(
          `Username "${targetUsername}" already exists! Please choose a unique username.`,
        );
      }

      const hash = await hashPasscode(data.targetPasscode);

      console.log(`[adminCreateUserAccount] Executing insert for: ${targetUsername}`);
      const { error } = await (supabaseAdmin.from("admin_access" as any) as any).insert({
        username: targetUsername,
        role: data.targetRole,
        passcode_hash: hash,
        active: true,
        full_name: data.fullName ?? null,
        phone: data.phone ?? null,
        email: data.email ?? null,
        address: data.address ?? null,
        department: data.department ?? "Farm Operations",
        status: "active",
        emergency_contact: data.emergencyContact ?? null,
        notes: data.notes ?? null,
        updated_at: new Date().toISOString(),
      });

      if (error) {
        console.error("[adminCreateUserAccount] Supabase insert error:", error);
        if (/duplicate key|unique/i.test(error.message)) {
          throw new Error(
            `Username "${targetUsername}" already exists! Please choose a unique username.`,
          );
        }
        throw new Error(error.message);
      }

      console.log(`[adminCreateUserAccount] Successfully created user: ${targetUsername}`);
      return { ok: true };
    } catch (err: any) {
      console.error("[adminCreateUserAccount] Caught exception:", err);
      throw new Error(err.message || "Failed to create account");
    }
  });

export const adminDeleteUserAccount = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      await checkOwner(data.passcode);
      if (data.targetUsername === "owner" || data.targetUsername === "admin") {
        throw new Error("Cannot delete primary Administrator account.");
      }
      const uname = data.targetUsername.trim().toLowerCase();
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      // Clean up all dependent staff HR records so recreated usernames start clean
      await Promise.all([
        (supabaseAdmin.from("staff_attendance" as any) as any).delete().ilike("username", uname),
        (supabaseAdmin.from("staff_documents" as any) as any).delete().ilike("username", uname),
        (supabaseAdmin.from("staff_suspensions" as any) as any).delete().ilike("staff_username", uname),
        (supabaseAdmin.from("staff_leave_requests" as any) as any).delete().ilike("username", uname),
        (supabaseAdmin.from("staff_payment_receipts" as any) as any).delete().ilike("username", uname),
      ]).catch(() => {});

      const { error } = await supabaseAdmin
        .from("admin_access")
        .delete()
        .ilike("username", uname);
      if (error) {
        console.error("[adminDeleteUserAccount] Supabase error:", error);
        throw new Error(error.message);
      }
      return { ok: true };
    } catch (err: any) {
      console.error("[adminDeleteUserAccount] Error:", err);
      throw new Error(err.message || "Failed to delete account");
    }
  });

export const adminResetUserPasscode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
        newPasscode: z.string().trim().min(6).max(60),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      await checkOwner(data.passcode);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const hash = await hashPasscode(data.newPasscode);
      const { error } = await supabaseAdmin
        .from("admin_access")
        .update({ passcode_hash: hash, updated_at: new Date().toISOString() })
        .eq("username", data.targetUsername);
      if (error) {
        console.error("[adminResetUserPasscode] Supabase error:", error);
        throw new Error(error.message);
      }
      return { ok: true };
    } catch (err: any) {
      console.error("[adminResetUserPasscode] Error:", err);
      throw new Error(err.message || "Failed to reset passcode");
    }
  });

export const adminToggleUserActive = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
        active: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      await checkOwner(data.passcode);
      if (data.targetUsername === "owner" || data.targetUsername === "admin") {
        throw new Error("Cannot deactivate primary Administrator account.");
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("admin_access")
        .update({ active: data.active, updated_at: new Date().toISOString() })
        .eq("username", data.targetUsername);
      if (error) {
        console.error("[adminToggleUserActive] Supabase error:", error);
        throw new Error(error.message);
      }
      return { ok: true };
    } catch (err: any) {
      console.error("[adminToggleUserActive] Error:", err);
      throw new Error(err.message || "Failed to toggle account status");
    }
  });

export async function verifyTotpCode(code: string, secretBase32: string): Promise<boolean> {
  if (!code || !secretBase32) return false;
  const cleanedCode = code.replace(/\s+/g, "").trim();
  if (cleanedCode.length !== 6 || !/^\d{6}$/.test(cleanedCode)) return false;

  try {
    const cryptoModule = await import("crypto");
    const crypto = cryptoModule.default || cryptoModule;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = "";
    const cleanB32 = secretBase32
      .toUpperCase()
      .replace(/=/g, "")
      .replace(/[^A-Z2-7]/g, "");
    for (let i = 0; i < cleanB32.length; i++) {
      const val = alphabet.indexOf(cleanB32.charAt(i));
      if (val >= 0) bits += val.toString(2).padStart(5, "0");
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.substr(i, 8), 2));
    }
    const key = Buffer.from(bytes);
    const now = Math.floor(Date.now() / 1000);

    for (let window = -1; window <= 1; window++) {
      const counter = Math.floor((now + window * 30) / 30);
      const buf = Buffer.alloc(8);
      buf.writeBigInt64BE(BigInt(counter), 0);

      const hmac = crypto.createHmac("sha1", key).update(buf).digest();
      const offset = hmac[hmac.length - 1] & 0xf;
      const binary =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);
      const otp = (binary % 1000000).toString().padStart(6, "0");

      if (otp === cleanedCode) return true;
    }
  } catch (e) {
    console.warn("TOTP verification error:", e);
  }

  return false;
}

export const adminRecoverPasscode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        recoveryMethod: z.enum(["key", "totp"]).default("key"),
        recoveryKey: z.string().trim().optional().nullable(),
        totpCode: z.string().trim().optional().nullable(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
        newPasscode: z.string().trim().min(6).max(60),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const masterRecovery = process.env.ADMIN_RECOVERY_KEY;
    const masterPasscode = process.env.ADMIN_PASSCODE;
    const masterTotpSecret = process.env.ADMIN_TOTP_SECRET;

    let authorized = false;

    if (data.recoveryMethod === "totp") {
      if (!data.totpCode) throw new Error("Please enter your 6-digit Authenticator code.");
      if (masterTotpSecret && (await verifyTotpCode(data.totpCode, masterTotpSecret))) {
        authorized = true;
      } else {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: userRow } = await (supabaseAdmin as any)
          .from("admin_access")
          .select("totp_secret")
          .eq("username", data.targetUsername)
          .single();

        if (userRow?.totp_secret && (await verifyTotpCode(data.totpCode, userRow.totp_secret))) {
          authorized = true;
        }
      }

      if (!authorized) {
        throw new Error("Invalid or expired 6-digit Authenticator code. Check your phone app.");
      }
    } else {
      if (!data.recoveryKey) throw new Error("Please enter your Master Recovery Key.");
      const matchesRecovery = Boolean(masterRecovery && data.recoveryKey === masterRecovery);
      const matchesMaster = Boolean(masterPasscode && data.recoveryKey === masterPasscode);
      if (matchesRecovery || matchesMaster) {
        authorized = true;
      }
      if (!authorized) {
        throw new Error("Invalid Master Recovery Key. Password recovery failed.");
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existingAccount } = await supabaseAdmin
      .from("admin_access")
      .select("role")
      .eq("username", data.targetUsername)
      .maybeSingle();

    const preservedRole: AdminRole =
      (existingAccount?.role as AdminRole) ||
      (data.targetUsername === "staff"
        ? "staff"
        : data.targetUsername === "manager"
          ? "manager"
          : "owner");

    const hash = await hashPasscode(data.newPasscode);
    const { error } = await supabaseAdmin.from("admin_access").upsert(
      {
        username: data.targetUsername,
        role: preservedRole,
        passcode_hash: hash,
        active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "username" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const adminListSchema = z.object({
  passcode: z.string().min(1).max(200),
  from: z.string().trim().max(40).optional().nullable(),
  to: z.string().trim().max(40).optional().nullable(),
  status: z.string().trim().max(40).optional().nullable(),
  paymentStatus: z.string().trim().max(40).optional().nullable(),
  zone: z.string().trim().max(40).optional().nullable(),
  search: z.string().trim().max(120).optional().nullable(),
  view: z.enum(["cancelled_customer", "cancelled_admin", "not_completed"]).optional().nullable(),
});

export type AdminOrder = TrackedOrder & {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  notes: string | null;
  paymentSubmittedAt: string | null;
  paymentApprovedAt: string | null;
  discountAmount: number;
  voucherCode: string | null;
  batchId?: string | null;
  batchName?: string | null;
  placedBy?: { username: string; role: AdminRole } | null;
};

function extractAndStripPlacedBy(
  rawNotes: string | null | undefined,
  orderCode: string,
  placedByMap: Record<string, { username: string; role: AdminRole }>,
): { cleanNotes: string | null; placedBy: { username: string; role: AdminRole } | null } {
  let placedBy: { username: string; role: AdminRole } | null = placedByMap[orderCode] || null;
  let cleanNotes = rawNotes ?? null;

  if (cleanNotes) {
    const match = cleanNotes.match(/\[Placed by (OWNER|MANAGER|STAFF):\s*@?([^\]]+)\]/i);
    if (match) {
      if (!placedBy) {
        placedBy = {
          role: match[1]!.toLowerCase() as AdminRole,
          username: match[2]!.trim().toLowerCase(),
        };
      }
      cleanNotes = cleanNotes
        .replace(/\s*·?\s*\[Placed by (?:OWNER|MANAGER|STAFF):\s*@?[^\]]+\]/gi, "")
        .trim();
      if (!cleanNotes) cleanNotes = null;
    }
  }

  return { cleanNotes, placedBy };
}

export const adminListOrders = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminListSchema.parse(data))
  .handler(async ({ data }): Promise<{ orders: AdminOrder[]; role: AdminRole; financialsRestricted?: boolean }> => {
    const role = await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("orders").select("*");
    if (data.from) q = q.gte("created_at", new Date(data.from + "T00:00:00").toISOString());
    if (data.to) q = q.lte("created_at", new Date(data.to + "T23:59:59.999").toISOString());
    if (data.status) q = q.eq("status", data.status as AdminOrder["status"]);
    if (data.paymentStatus)
      q = q.eq("payment_status", data.paymentStatus as AdminOrder["paymentStatus"]);
    if (data.zone) q = q.eq("delivery_zone", data.zone);
    if (data.view === "cancelled_customer")
      q = q.eq("status", "cancelled").eq("cancelled_by", "customer");
    if (data.view === "cancelled_admin")
      q = q.eq("status", "cancelled").neq("cancelled_by", "customer");
    if (data.view === "not_completed") {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      q = q
        .in("payment_status", ["pending", "rejected"])
        .not("status", "in", "(cancelled,delivered)")
        .lt("updated_at", cutoff);
    }
    if (data.search) {
      const s = data.search.replace(/[%,]/g, " ").trim();
      const phoneDigits = normalizePhone(s);
      q = q.or(
        `order_code.ilike.%${s}%,track_code.ilike.%${s}%,customer_name.ilike.%${s}%,phone.ilike.%${phoneDigits}%`,
      );
    }
    const { data: rows, error } = await q.order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);

    // Fetch batch names mapping
    const { data: batchRows } = await supabaseAdmin.from("farm_batches").select("id, batch_name");
    const batchMap = new Map<string, string>();
    (batchRows ?? []).forEach((b) => batchMap.set(b.id, b.batch_name));

    // Fetch order_placed_by_map metadata from app_settings
    let placedByMap: Record<string, { username: string; role: AdminRole }> = {};
    try {
      const { data: placedByRow } = await supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", "order_placed_by_map")
        .maybeSingle();
      if (placedByRow?.value) {
        placedByMap = JSON.parse(placedByRow.value);
      }
    } catch {
      // ignore parse errors
    }

    return {
      orders: (rows ?? []).map((r) => {
        const { cleanNotes, placedBy } = extractAndStripPlacedBy(
          r.notes,
          r.order_code,
          placedByMap,
        );
        return {
          id: r.id,
          orderCode: r.order_code,
          trackCode: (r as { track_code: string | null }).track_code ?? "",
          customerName: r.customer_name,
          phone: r.phone,
          address: r.address,
          notes: cleanNotes,
          status: r.status as AdminOrder["status"],
          statusNote: r.status_note,
          eta: r.eta,
          items: (r.items as AdminOrder["items"]) ?? [],
          subtotal: r.subtotal,
          deliveryFee: r.delivery_fee,
          total: r.total,
          deliveryZone: r.delivery_zone,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          paymentStatus: r.payment_status as AdminOrder["paymentStatus"],
          paymentRejectionReason: r.payment_rejection_reason,
          paymentSubmittedAt: r.payment_submitted_at,
          paymentApprovedAt: r.payment_approved_at,
          discountAmount: r.discount_amount ?? 0,
          voucherCode: r.voucher_code,
          cancelledAt: r.cancelled_at,
          cancelledBy: r.cancelled_by,
          cancelReason: r.cancel_reason,
          batchId: (r as any).batch_id ?? null,
          batchName: (r as any).batch_id ? (batchMap.get((r as any).batch_id) ?? null) : null,
          placedBy,
        };
      }),
      role,
    };
  });

const adminAssignOrderBatchSchema = z.object({
  passcode: z.string().min(1).max(200),
  id: z.string().uuid(),
  batchId: z.string().uuid().optional().nullable(),
});

export const adminAssignOrderBatch = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminAssignOrderBatchSchema.parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.batchId) {
      const { assertBatchOpen } = await import("./farm.functions");
      await assertBatchOpen(supabaseAdmin, data.batchId);
    }
    const { error } = await (supabaseAdmin as any)
      .from("orders")
      .update({ batch_id: data.batchId || null, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const adminUpdateSchema = z.object({
  passcode: z.string().min(1).max(200),
  id: z.string().uuid(),
  status: z.enum(["received", "preparing", "out_for_delivery", "delivered", "cancelled"]),
  statusNote: z.string().trim().max(500).optional().nullable(),
  eta: z.string().trim().max(200).optional().nullable(),
});

export const adminUpdateOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminUpdateSchema.parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        status: data.status,
        status_note: data.statusNote ?? null,
        eta: data.eta ?? null,
        ...(data.status === "cancelled"
          ? {
              cancelled_at: new Date().toISOString(),
              cancelled_by: "admin",
              cancel_reason: data.statusNote ?? null,
            }
          : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const adminCorrectionSchema = z.object({
  passcode: z.string().min(1).max(500),
  id: z.string().uuid(),
  customerName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(3).max(300),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const adminCorrectOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminCorrectionSchema.parse(data))
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        customer_name: data.customerName,
        phone: normalizePhone(data.phone),
        address: data.address,
        notes: data.notes ?? null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const adminDeleteSchema = z.object({ passcode: z.string().min(1).max(500), id: z.string().uuid() });

export const adminDeleteOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminDeleteSchema.parse(data))
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("orders").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Client CRM ----------

export type ClientOrderSummary = {
  orderCode: string;
  createdAt: string;
  total: number;
  paymentStatus: AdminOrder["paymentStatus"];
  status: AdminOrder["status"];
  discountAmount: number;
  voucherCode: string | null;
};

export type ClientRecord = {
  key: string;
  customerName: string;
  phone: string;
  address: string;
  totalOrders: number;
  approvedOrders: number;
  amountPaid: number;
  amountOrdered: number;
  lastOrderAt: string;
  lastOrderCode: string;
  lastStatus: AdminOrder["status"];
  orders: ClientOrderSummary[];
};

const adminClientsSchema = z.object({
  passcode: z.string().min(1).max(200),
  search: z.string().trim().max(120).optional().nullable(),
});

export const adminListClients = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminClientsSchema.parse(data))
  .handler(async ({ data }): Promise<{ clients: ClientRecord[] }> => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Regular Orders
    const { data: rows, error } = await supabaseAdmin
      .from("orders")
      .select(
        "customer_name, phone, address, order_code, created_at, total, payment_status, status, discount_amount, voucher_code",
      )
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error(error.message);

    // 2. December Pre-Orders
    const { data: preRows } = await supabaseAdmin
      .from("preorders")
      .select(
        "customer_name, phone, address, preorder_code, created_at, total_amount, amount_paid, payment_status, delivery_status",
      )
      .order("created_at", { ascending: false })
      .limit(5000);

    const grouped = new Map<string, ClientRecord>();

    // Process Regular Orders
    for (const row of rows ?? []) {
      const phone = row.phone || "";
      const key = phone ? phone.replace(/\D/g, "") : row.customer_name.trim().toLowerCase();
      if (!key) continue;
      const existing = grouped.get(key);
      const order: ClientOrderSummary = {
        orderCode: row.order_code,
        createdAt: row.created_at,
        total: row.total,
        paymentStatus: row.payment_status as AdminOrder["paymentStatus"],
        status: row.status as AdminOrder["status"],
        discountAmount: row.discount_amount ?? 0,
        voucherCode: row.voucher_code,
      };
      if (existing) {
        existing.totalOrders += 1;
        existing.approvedOrders += row.payment_status === "approved" ? 1 : 0;
        existing.amountPaid += row.payment_status === "approved" ? row.total : 0;
        existing.amountOrdered += row.total;
        existing.orders.push(order);
      } else {
        grouped.set(key, {
          key,
          customerName: row.customer_name,
          phone: row.phone,
          address: row.address,
          totalOrders: 1,
          approvedOrders: row.payment_status === "approved" ? 1 : 0,
          amountPaid: row.payment_status === "approved" ? row.total : 0,
          amountOrdered: row.total,
          lastOrderAt: row.created_at,
          lastOrderCode: row.order_code,
          lastStatus: row.status as AdminOrder["status"],
          orders: [order],
        });
      }
    }

    // Process December Pre-Orders
    for (const prow of preRows ?? []) {
      const phone = prow.phone || "";
      const key = phone ? phone.replace(/\D/g, "") : prow.customer_name.trim().toLowerCase();
      if (!key) continue;
      const existing = grouped.get(key);
      const isPaid =
        prow.payment_status === "fully_paid" || prow.payment_status === "partially_paid";
      const preorderSummary: ClientOrderSummary = {
        orderCode: prow.preorder_code,
        createdAt: prow.created_at,
        total: prow.total_amount || 0,
        paymentStatus: (isPaid ? "approved" : "submitted") as AdminOrder["paymentStatus"],
        status: (prow.delivery_status === "delivered"
          ? "delivered"
          : "processing") as AdminOrder["status"],
        discountAmount: 0,
        voucherCode: null,
      };

      if (existing) {
        existing.totalOrders += 1;
        if (isPaid) existing.approvedOrders += 1;
        existing.amountPaid += prow.amount_paid ?? 0;
        existing.amountOrdered += prow.total_amount ?? 0;
        existing.orders.push(preorderSummary);
        if (new Date(prow.created_at).getTime() > new Date(existing.lastOrderAt).getTime()) {
          existing.lastOrderAt = prow.created_at;
          existing.lastOrderCode = prow.preorder_code;
          existing.lastStatus = (
            prow.delivery_status === "delivered" ? "delivered" : "processing"
          ) as AdminOrder["status"];
        }
      } else {
        grouped.set(key, {
          key,
          customerName: prow.customer_name,
          phone: prow.phone,
          address: prow.address,
          totalOrders: 1,
          approvedOrders: isPaid ? 1 : 0,
          amountPaid: prow.amount_paid ?? 0,
          amountOrdered: prow.total_amount ?? 0,
          lastOrderAt: prow.created_at,
          lastOrderCode: prow.preorder_code,
          lastStatus: (prow.delivery_status === "delivered"
            ? "delivered"
            : "processing") as AdminOrder["status"],
          orders: [preorderSummary],
        });
      }
    }

    const search = data.search?.trim().toLowerCase();
    const clients = Array.from(grouped.values()).filter(
      (client) =>
        !search ||
        client.customerName.toLowerCase().includes(search) ||
        client.phone.includes(search) ||
        client.address.toLowerCase().includes(search),
    );
    return { clients };
  });

// ---------- Discount vouchers ----------

export type AdminVoucher = {
  id: string;
  code: string;
  displayName: string | null;
  discountType: "percent" | "fixed";
  discountValue: number;
  recipientName: string | null;
  recipientPhone: string | null;
  note: string | null;
  expiresAt: string | null;
  maxUses: number | null;
  usesCount: number;
  active: boolean;
  createdAt: string;
  usedByOrders?: {
    orderCode: string;
    customerName: string;
    total: number;
    createdAt: string;
    status: string;
  }[];
};

const adminVoucherBase = z.object({ passcode: z.string().min(1).max(200) });

function mapVoucher(row: Record<string, unknown>): AdminVoucher {
  return {
    id: String(row.id),
    code: String(row.code),
    displayName: row.display_name as string | null,
    discountType: row.discount_type as AdminVoucher["discountType"],
    discountValue: Number(row.discount_value),
    recipientName: row.recipient_name as string | null,
    recipientPhone: row.recipient_phone as string | null,
    note: row.note as string | null,
    expiresAt: row.expires_at as string | null,
    maxUses: row.max_uses as number | null,
    usesCount: Number(row.uses_count),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
  };
}

export const adminListVouchers = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => adminVoucherBase.parse(data))
  .handler(async ({ data }): Promise<{ vouchers: AdminVoucher[] }> => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("discount_vouchers")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const vouchers = (rows ?? []).map((row) => mapVoucher(row as Record<string, unknown>));
    const voucherCodes = vouchers.map((v) => v.code);

    const usageMap = new Map<string, AdminVoucher["usedByOrders"]>();
    if (voucherCodes.length > 0) {
      const { data: ordersRows } = await supabaseAdmin
        .from("orders")
        .select("order_code, customer_name, total, created_at, status, voucher_code")
        .in("voucher_code", voucherCodes)
        .order("created_at", { ascending: false });

      for (const order of ordersRows ?? []) {
        if (!order.voucher_code) continue;
        if (!usageMap.has(order.voucher_code)) usageMap.set(order.voucher_code, []);
        usageMap.get(order.voucher_code)!.push({
          orderCode: String(order.order_code),
          customerName: String(order.customer_name),
          total: Number(order.total),
          createdAt: String(order.created_at),
          status: String(order.status),
        });
      }
    }

    return {
      vouchers: vouchers.map((v) => ({
        ...v,
        usedByOrders: usageMap.get(v.code) || [],
      })),
    };
  });

const createVoucherSchema = adminVoucherBase.extend({
  code: z.string().trim().max(40).optional().nullable(),
  displayName: z.string().trim().max(100).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.number().int().positive().max(100000000),
  recipientName: z.string().trim().max(120).optional().nullable(),
  recipientPhone: z.string().trim().max(30).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  expiresAt: z.string().trim().max(40).optional().nullable(),
  maxUses: z.number().int().positive().max(100000).optional().nullable(),
});

function makeVoucherCode() {
  return `DAF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export const adminCreateVoucher = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createVoucherSchema.parse(data))
  .handler(async ({ data }): Promise<{ voucher: AdminVoucher }> => {
    await checkPasscode(data.passcode);
    if (data.discountType === "percent" && data.discountValue > 100)
      throw new Error("Percentage discount cannot exceed 100%.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = normalizeVoucherCode(data.code || makeVoucherCode());
    if (code.length < 3) throw new Error("Voucher code must be at least 3 characters.");
    const { data: row, error } = await supabaseAdmin
      .from("discount_vouchers")
      .insert({
        code,
        display_name: data.displayName || null,
        discount_type: data.discountType,
        discount_value: data.discountValue,
        recipient_name: data.recipientName || null,
        recipient_phone: data.recipientPhone ? normalizePhone(data.recipientPhone) : null,
        note: data.note || null,
        expires_at: data.expiresAt
          ? new Date(`${data.expiresAt}T23:59:59.999Z`).toISOString()
          : null,
        max_uses: data.maxUses ?? null,
      } as never)
      .select("*")
      .single();
    if (error) {
      if (/duplicate key|unique/i.test(error.message))
        throw new Error("That voucher code already exists.");
      throw new Error(error.message);
    }
    return { voucher: mapVoucher(row as Record<string, unknown>) };
  });

const toggleVoucherSchema = adminVoucherBase.extend({ id: z.string().uuid(), active: z.boolean() });

export const adminToggleVoucher = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => toggleVoucherSchema.parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("discount_vouchers")
      .update({ active: data.active })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const updateVoucherSchema = adminVoucherBase.extend({
  id: z.string().uuid(),
  code: z.string().trim().max(40).optional().nullable(),
  displayName: z.string().trim().max(100).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.number().min(0),
  recipientName: z.string().trim().max(100).optional().nullable(),
  recipientPhone: z.string().trim().max(40).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  expiresAt: z.string().trim().optional().nullable(),
  maxUses: z.number().int().min(1).optional().nullable(),
  active: z.boolean().default(true),
});

export const adminUpdateVoucher = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => updateVoucherSchema.parse(data))
  .handler(async ({ data }): Promise<{ voucher: AdminVoucher }> => {
    await checkPasscode(data.passcode);
    if (data.discountType === "percent" && data.discountValue > 100)
      throw new Error("Percentage discount cannot exceed 100%.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const updateObj: Record<string, any> = {
      discount_type: data.discountType,
      discount_value: data.discountValue,
      display_name: data.displayName || null,
      recipient_name: data.recipientName || null,
      recipient_phone: data.recipientPhone ? normalizePhone(data.recipientPhone) : null,
      note: data.note || null,
      expires_at: data.expiresAt ? new Date(`${data.expiresAt}T23:59:59.999Z`).toISOString() : null,
      max_uses: data.maxUses ?? null,
      active: data.active,
    };
    if (data.code) updateObj.code = normalizeVoucherCode(data.code);
    const { data: row, error } = await supabaseAdmin
      .from("discount_vouchers")
      .update(updateObj as never)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { voucher: mapVoucher(row as Record<string, unknown>) };
  });

const deleteVoucherSchema = adminVoucherBase.extend({ id: z.string().uuid() });

export const adminDeleteVoucher = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => deleteVoucherSchema.parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("discount_vouchers").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Receipt ----------

const receiptSchema = z.object({
  phone: z.string().max(30).optional(),
  orderCode: z.string().trim().min(1).max(20),
  trackCode: z.string().trim().min(4).max(20),
});

export type ReceiptOrder = AdminOrder;

export const getOrderReceipt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => receiptSchema.parse(data))
  .handler(
    async ({
      data,
    }): Promise<
      { type: "order"; order: ReceiptOrder } | { type: "preorder"; preorder: any; payments: any[] }
    > => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await (
        await import("./customer-access.server")
      ).requireCustomerAccess(supabaseAdmin, data.orderCode, data.phone);
      const { data: r, error } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("order_code", safeCode(data.orderCode))
        .or(`track_code.eq.${safeCode(data.trackCode)},order_code.eq.${safeCode(data.trackCode)}`)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!r) {
        // Try preorders
        const { data: preorder, error: preErr } = await supabaseAdmin
          .from("preorders")
          .select(`*, preorder_payments(*)`)
          .eq("preorder_code", safeCode(data.orderCode))
          .maybeSingle();
        if (preErr) throw new Error(preErr.message);
        if (!preorder) throw new Error("No order found for that tracking code.");

        return {
          type: "preorder",
          preorder: {
            id: preorder.id,
            preorderCode: preorder.preorder_code,
            customerName: preorder.customer_name,
            phone: preorder.phone,
            address: preorder.address,
            product: preorder.product,
            quantity: preorder.quantity,
            unitPrice: preorder.unit_price,
            totalAmount: preorder.total_amount,
            amountPaid: preorder.amount_paid,
            balance: preorder.balance,
            reservationType: preorder.reservation_type,
            paymentStatus: preorder.payment_status,
            deliveryStatus: preorder.delivery_status,
            preferredDeliveryDate: preorder.preferred_delivery_date,
            notes: preorder.notes,
            createdAt: preorder.created_at,
            updatedAt: preorder.updated_at,
          },
          payments: (preorder.preorder_payments || [])
            .filter((p: any) => p.confirmed_by_admin)
            .map((p: any) => ({
              id: p.id,
              amount: p.amount,
              paymentDate: p.payment_date,
              paymentReference: p.payment_reference,
              confirmedByAdmin: p.confirmed_by_admin,
            }))
            .sort(
              (a: any, b: any) =>
                new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime(),
            ),
        };
      }

      return {
        type: "order",
        order: {
          id: r.id,
          orderCode: r.order_code,
          trackCode: (r as { track_code: string | null }).track_code ?? "",
          customerName: r.customer_name,
          phone: r.phone,
          address: r.address,
          notes: r.notes,
          status: r.status as AdminOrder["status"],
          statusNote: r.status_note,
          eta: r.eta,
          items: (r.items as AdminOrder["items"]) ?? [],
          subtotal: r.subtotal,
          deliveryFee: r.delivery_fee,
          total: r.total,
          deliveryZone: r.delivery_zone,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          paymentStatus: r.payment_status as AdminOrder["paymentStatus"],
          paymentRejectionReason: r.payment_rejection_reason,
          paymentSubmittedAt: r.payment_submitted_at,
          paymentApprovedAt: r.payment_approved_at,
          discountAmount: r.discount_amount ?? 0,
          voucherCode: r.voucher_code,
          cancelledAt: r.cancelled_at,
          cancelledBy: r.cancelled_by,
          cancelReason: r.cancel_reason,
        },
      };
    },
  );

// ---------- Payment ----------

const markPaidSchema = z.object({
  phone: z.string().max(30).optional(),
  trackCode: z.string().trim().min(4).max(20),
});

export const markPaymentSubmitted = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => markPaidSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (
      await import("./customer-access.server")
    ).requireCustomerAccess(supabaseAdmin, data.trackCode, data.phone);
    const { data: row, error } = await supabaseAdmin
      .from("orders")
      .update({ payment_status: "submitted", payment_submitted_at: new Date().toISOString() })
      .or(`track_code.eq.${safeCode(data.trackCode)},order_code.eq.${safeCode(data.trackCode)}`)
      .in("payment_status", ["pending", "rejected"])
      .select("order_code")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Order not found or already submitted.");
    return { ok: true };
  });

const paymentDecisionSchema = z.object({
  passcode: z.string().min(1).max(200),
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const adminDecidePayment = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => paymentDecisionSchema.parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        payment_status: data.decision,
        payment_rejection_reason: data.decision === "rejected" ? (data.reason ?? null) : null,
        payment_approved_at: data.decision === "approved" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── HR MANAGEMENT SERVER FUNCTIONS ──────────────────────────────────────────

export const adminUpdateStaffMember = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
        fullName: z.string().optional().nullable(),
        phone: z.string().optional().nullable(),
        email: z.string().optional().nullable(),
        address: z.string().optional().nullable(),
        department: z.string().optional().nullable(),
        status: z.enum(["active", "suspended", "on_leave", "terminated"]).optional(),
        emergencyContact: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const updatePayload: any = { updated_at: new Date().toISOString() };
    if (data.fullName !== undefined) updatePayload.full_name = data.fullName;
    if (data.phone !== undefined) updatePayload.phone = data.phone;
    if (data.email !== undefined) updatePayload.email = data.email;
    if (data.address !== undefined) updatePayload.address = data.address;
    if (data.department !== undefined) updatePayload.department = data.department;
    if (data.status !== undefined) {
      updatePayload.status = data.status;
      updatePayload.active = data.status === "active";
    }
    if (data.emergencyContact !== undefined)
      updatePayload.emergency_contact = data.emergencyContact;
    if (data.notes !== undefined) updatePayload.notes = data.notes;

    const { error } = await (supabaseAdmin.from("admin_access" as any) as any)
      .update(updatePayload)
      .eq("username", data.targetUsername);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminRecordSuspension = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        staffUsername: z.string().trim().min(1).toLowerCase(),
        reason: z.string().trim().min(3),
        startDate: z.string().optional(),
        endDate: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Insert suspension record
    const { error: insertErr } = await (
      supabaseAdmin.from("staff_suspensions" as any) as any
    ).insert({
      staff_username: data.staffUsername,
      reason: data.reason,
      start_date: data.startDate || new Date().toISOString().split("T")[0],
      end_date: data.endDate || null,
      status: "active",
      recorded_by: "HR/Owner",
      notes: data.notes || null,
    });
    if (insertErr) throw new Error(insertErr.message);

    // Update staff account status to suspended
    await (supabaseAdmin.from("admin_access" as any) as any)
      .update({ status: "suspended", active: false, updated_at: new Date().toISOString() })
      .eq("username", data.staffUsername);

    return { ok: true };
  });

export const adminListSuspensions = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ passcode: z.string() }).parse(data))
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await (supabaseAdmin.from("staff_suspensions" as any) as any)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return (rows || []).map((r: any) => ({
      id: r.id,
      staffUsername: r.staff_username,
      reason: r.reason,
      startDate: r.start_date,
      endDate: r.end_date,
      status: r.status,
      recordedBy: r.recorded_by,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  });

export const adminUploadStaffDocument = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().trim().min(1).toLowerCase(),
        documentName: z.string().trim().min(1),
        documentType: z.enum(["contract", "nda", "guarantor_form", "id_card", "other"]),
        fileUrl: z.string().trim().min(1),
        fileSize: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_documents" as any) as any).insert({
      username: data.targetUsername,
      document_name: data.documentName,
      document_type: data.documentType,
      file_url: data.fileUrl,
      file_size: data.fileSize || "1.2 MB",
      uploaded_by: "HR/Owner",
    });

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListStaffDocuments = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        targetUsername: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = (supabaseAdmin.from("staff_documents" as any) as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (data.targetUsername) {
      q = q.eq("username", data.targetUsername.toLowerCase());
    }

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    return (rows || []).map((r: any) => ({
      id: r.id,
      username: r.username,
      documentName: r.document_name,
      documentType: r.document_type,
      fileUrl: r.file_url,
      fileSize: r.file_size,
      uploadedBy: r.uploaded_by,
      createdAt: r.created_at,
    }));
  });

export const adminDeleteStaffDocument = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        documentId: z.string().uuid(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_documents" as any) as any)
      .delete()
      .eq("id", data.documentId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── ATTENDANCE SERVER FUNCTIONS ──────────────────────────────────────────────

export const staffClockIn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().trim().min(1).toLowerCase(),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const cred = parseAdminCredential(data.passcode);
    const verifiedUsername = (
      cred.username && cred.username !== "unknown" ? cred.username : data.username
    ).toLowerCase();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

    const { data: existing } = await (supabaseAdmin.from("staff_attendance" as any) as any)
      .select("id, clock_in_time")
      .eq("username", verifiedUsername)
      .eq("attendance_date", today)
      .maybeSingle();

    if (existing) {
      return {
        ok: true,
        message: "Already clocked in today!",
        attendanceDate: today,
        clockInTime: existing.clock_in_time as string | null,
      };
    }

    const clockInTime = new Date().toISOString();
    const { error } = await (supabaseAdmin.from("staff_attendance" as any) as any).insert({
      username: verifiedUsername,
      attendance_date: today,
      status: "present",
      clock_in_time: clockInTime,
      notes: data.notes?.trim() || "Clocked in via Staff Portal",
    });

    if (error) throw new Error(error.message);
    return {
      ok: true,
      message: "Attendance clocked in successfully!",
      attendanceDate: today,
      clockInTime,
    };
  });

export const adminListAttendance = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = (supabaseAdmin.from("staff_attendance" as any) as any)
      .select("*")
      .order("attendance_date", { ascending: false })
      .order("clock_in_time", { ascending: false });
    if (data.username) {
      q = q.eq("username", data.username.toLowerCase());
    }
    if (data.startDate) {
      q = q.gte("attendance_date", data.startDate);
    }
    if (data.endDate) {
      q = q.lte("attendance_date", data.endDate);
    }

    const [{ data: rows, error }, { data: staffUsers }] = await Promise.all([
      q,
      supabaseAdmin.from("admin_access").select("username, full_name, role, department"),
    ]);
    if (error) throw new Error(error.message);

    const userMap = new Map<string, { fullName: string; role: string; department: string }>();
    for (const u of staffUsers || []) {
      const uname = String((u as any).username || "").trim().toLowerCase();
      if (!uname) continue;
      userMap.set(uname, {
        fullName: String((u as any).full_name || "").trim() || uname,
        role: String((u as any).role || "staff"),
        department: String((u as any).department || "Farm Operations"),
      });
    }

    return (rows || []).map((r: any) => {
      const meta = userMap.get(String(r.username || "").trim().toLowerCase());
      return {
        id: r.id,
        username: r.username,
        fullName: meta?.fullName || r.username,
        role: meta?.role || "staff",
        department: meta?.department || "Farm Operations",
        attendanceDate: r.attendance_date,
        status: r.status,
        clockInTime: r.clock_in_time,
        clockOutTime: r.clock_out_time,
        notes: r.notes,
        createdAt: r.created_at,
      };
    });
  });

export const adminMarkAttendance = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().trim().min(1).toLowerCase(),
        attendanceDate: z.string(),
        status: z.enum(["present", "absent", "late", "on_leave"]),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_attendance" as any) as any).upsert(
      {
        username: data.username,
        attendance_date: data.attendanceDate,
        status: data.status,
        notes: data.notes || "Recorded by HR",
        clock_in_time: new Date().toISOString(),
      },
      { onConflict: "username,attendance_date" },
    );

    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── PAYROLL RECEIPTS SERVER FUNCTIONS ───────────────────────────────────────

export const adminCreatePaymentReceipt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().trim().min(1).toLowerCase(),
        monthYear: z.string().trim().min(1),
        amount: z.number().min(0),
        paymentDate: z.string().optional(),
        notes: z.string().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_payment_receipts" as any) as any).insert({
      username: data.username,
      month_year: data.monthYear,
      amount: data.amount,
      payment_date: data.paymentDate || new Date().toISOString().split("T")[0],
      status: "pending_signature",
      notes: data.notes || null,
    });

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListPaymentReceipts = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = (supabaseAdmin.from("staff_payment_receipts" as any) as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (data.username) {
      q = q.eq("username", data.username.toLowerCase());
    }

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    return (rows || []).map((r: any) => ({
      id: r.id,
      username: r.username,
      monthYear: r.month_year,
      amount: r.amount,
      paymentDate: r.payment_date,
      status: r.status,
      signedAt: r.signed_at,
      receiptVoucherUrl: r.receipt_voucher_url,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  });

export const staffSignPaymentReceipt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        receiptId: z.string().uuid(),
        username: z.string().trim().min(1).toLowerCase(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const cred = parseAdminCredential(data.passcode);
    const verifiedUsername = (
      cred.username && cred.username !== "unknown" ? cred.username : data.username
    ).toLowerCase();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_payment_receipts" as any) as any)
      .update({ status: "signed", signed_at: new Date().toISOString() })
      .eq("id", data.receiptId)
      .eq("username", verifiedUsername);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── LEAVE REQUESTS SERVER FUNCTIONS ─────────────────────────────────────────

export const staffSubmitLeaveRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().trim().min(1).toLowerCase(),
        leaveType: z.enum(["annual", "sick", "emergency", "casual"]),
        startDate: z.string().min(1),
        endDate: z.string().min(1),
        reason: z.string().trim().min(3),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const cred = parseAdminCredential(data.passcode);
    const verifiedUsername = (
      cred.username && cred.username !== "unknown" ? cred.username : data.username
    ).toLowerCase();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await (supabaseAdmin.from("staff_leave_requests" as any) as any).insert({
      username: verifiedUsername,
      leave_type: data.leaveType,
      start_date: data.startDate,
      end_date: data.endDate,
      reason: data.reason,
      status: "pending",
    });

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListLeaveRequests = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        username: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkPasscode(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = (supabaseAdmin.from("staff_leave_requests" as any) as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (data.username) {
      q = q.eq("username", data.username.toLowerCase());
    }

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    return (rows || []).map((r: any) => ({
      id: r.id,
      username: r.username,
      leaveType: r.leave_type,
      startDate: r.start_date,
      endDate: r.end_date,
      reason: r.reason,
      status: r.status,
      reviewedBy: r.reviewed_by,
      reviewedAt: r.reviewed_at,
      createdAt: r.created_at,
    }));
  });

export const adminDecideLeaveRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        passcode: z.string(),
        requestId: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await checkOwner(data.passcode);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Fetch leave details
    const { data: leave } = await (supabaseAdmin.from("staff_leave_requests" as any) as any)
      .select("*")
      .eq("id", data.requestId)
      .single();

    if (!leave) throw new Error("Leave request not found");

    const { error } = await (supabaseAdmin.from("staff_leave_requests" as any) as any)
      .update({
        status: data.decision,
        reviewed_by: "HR/Owner",
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.requestId);

    if (error) throw new Error(error.message);

    // If approved, automatically update attendance status to 'on_leave' for the duration
    if (data.decision === "approved" && leave.start_date) {
      const start = new Date(leave.start_date);
      const end = new Date(leave.end_date || leave.start_date);

      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        await (supabaseAdmin.from("staff_attendance" as any) as any).upsert(
          {
            username: leave.username,
            attendance_date: dateStr,
            status: "on_leave",
            notes: `Approved Leave (${leave.leave_type})`,
          },
          { onConflict: "username,attendance_date" },
        );
      }

      // Also update staff account status to 'on_leave'
      await (supabaseAdmin.from("admin_access" as any) as any)
        .update({ status: "on_leave", updated_at: new Date().toISOString() })
        .eq("username", leave.username);
    }

    return { ok: true };
  });
