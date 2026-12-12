import { getCatalog } from "@/lib/offering.functions";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  Zap,
  CheckCircle2,
  PhoneCall,
  ShoppingBag,
  Copy,
  AlertTriangle,
  MessageCircle,
  CalendarClock,
  Truck,
  Clock,
} from "lucide-react";
import { SiteLayout } from "@/components/site/Layout";
import {
  createOrder,
  markPaymentSubmitted,
  MIN_ORDER_SUBTOTAL,
  validateVoucher,
} from "@/lib/orders.functions";
import { getPreorderSettings } from "@/lib/preorders.functions";
import { decemberOffering } from "@/lib/products";
import { DecemberPreorderForm } from "@/components/DecemberPreorderForm";

export const Route = createFileRoute("/order")({
  loader: async () => {
    const [catalog, saleSettings] = await Promise.all([getCatalog(), getPreorderSettings()]);
    return { catalog, saleSettings };
  },
  head: () => ({
    meta: [
      { title: "Checkout & Place Order | Dignity Agro Farms" },
      {
        name: "description",
        content:
          "Order live or dressed broilers by the Kg, fresh eggs and more. Transparent pricing with quick home delivery in Owerri town.",
      },
      { property: "og:title", content: "Checkout & Place Order | Dignity Agro Farms" },
      {
        property: "og:description",
        content:
          "Pick your product, choose your Kg, and see your total instantly. Free delivery within Owerri town.",
      },
      { property: "og:url", content: "/order" },
      { property: "og:image", content: "https://dignityagrofarms.com/favicon.png" },
    ],
    links: [{ rel: "canonical", href: "/order" }],
  }),
  validateSearch: (search: Record<string, unknown>): { mode?: "now" | "preorder" | "flash-sale" } => {
    return {
      mode: search.mode === "december" ? "flash-sale" : (search.mode as "now" | "preorder" | "flash-sale") || undefined,
    };
  },
  component: OrderPage,
});

// Locations inside Owerri town where delivery is free. Anywhere else adds a fee.
const OWERRI_TOWNS = [
  "Ikenegbu",
  "New Owerri",
  "Aladinma",
  "Wetheral Road",
  "Douglas Road",
  "Works Layout",
  "World Bank Housing Estate",
  "Egbu Road",
  "Okigwe Road",
  "Amakohia",
  "Orji",
  "Uratta",
  "Naze",
  "Prefab / Umuguma",
  "Akwakuma",
  "Mbaise Road",
  "Control Post",
  "Relief Market Area",
  "Owerri Municipal (other)",
];
const OUTSIDE_TOWN = "Somewhere else (outside Owerri town)";

const naira = (n: number) => "\u20a6" + n.toLocaleString("en-NG");

function OrderPage() {
  const router = useRouter();
  const { catalog: liveCatalog, saleSettings } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const [placedCatalog, setPlacedCatalog] = useState<typeof liveCatalog | null>(null);
  const catalog = placedCatalog ?? liveCatalog;
  const [productId, setProductId] = useState(catalog[0].id);
  const [optionIdx, setOptionIdx] = useState(
    Math.max(
      0,
      catalog[0].options.findIndex((o) => !o.soldOut),
    ),
  );
  const [qty, setQty] = useState(1);
  const [town, setTown] = useState(OWERRI_TOWNS[0]!);
  const zone: "owerri" | "outside" = town === OUTSIDE_TOWN ? "outside" : "owerri";
  const search = Route.useSearch();
  const setMode = (mode: "now" | "preorder" | "flash-sale") =>
    navigate({ search: { mode }, replace: true, resetScroll: false });
  const [decState, setDecState] = useState<any>(null);
  const [preorderDate, setPreorderDate] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", address: "", notes: "" });
  const [sent, setSent] = useState(false);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentClaimed, setPaymentClaimed] = useState(false);
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucherCode, setAppliedVoucherCode] = useState("");
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [voucherMessage, setVoucherMessage] = useState<string | null>(null);
  const createOrderFn = useServerFn(createOrder);
  const markPaidFn = useServerFn(markPaymentSubmitted);
  const validateVoucherFn = useServerFn(validateVoucher);
  const getPreorderSettingsFn = useServerFn(getPreorderSettings);

  const preorderSettingsQuery = useQuery({
    queryKey: ["preorder-settings"],
    queryFn: () => getPreorderSettingsFn(),
    initialData: saleSettings,
    staleTime: 15000,
    refetchInterval: 30000,
  });
  const preorderActive = preorderSettingsQuery.data.isActive;
  const mode = preorderActive ? search.mode || "now" : "now";
  const sale = decemberOffering(catalog);

  const product = useMemo(() => catalog.find((p) => p.id === productId)!, [catalog, productId]);
  const option = product.options[Math.min(optionIdx, product.options.length - 1)];
  const subtotal = option.price * Math.max(1, qty);
  const delivery = zone === "owerri" ? 0 : 1000;
  const total = subtotal + delivery - voucherDiscount;
  const belowMinimum = subtotal < MIN_ORDER_SUBTOTAL;
  const exceedsStock = option.available !== null && qty > option.available;
  const isSoldOut = option.soldOut === true;
  // Calculate minPreorderDate safely for SSR
  const [minPreorderDate, setMinPreorderDate] = useState("");
  const [preorderLabel, setPreorderLabel] = useState<string | null>(null);

  useEffect(() => {
    setMinPreorderDate(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
    if (mode === "preorder" && preorderDate) {
      setPreorderLabel(
        `Pre-order for ${new Date(preorderDate + "T00:00:00").toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`,
      );
    }
  }, [mode, preorderDate]);

  const voucherMutation = useMutation({
    mutationFn: () => validateVoucherFn({ data: { code: voucherInput, subtotal } }),
    onSuccess: (result) => {
      setVoucherMessage(result.message);
      if (result.valid) {
        setAppliedVoucherCode(result.code);
        setVoucherDiscount(result.discountAmount);
      } else {
        setAppliedVoucherCode("");
        setVoucherDiscount(0);
      }
    },
    onError: (err: Error) => {
      setAppliedVoucherCode("");
      setVoucherDiscount(0);
      setVoucherMessage(err.message);
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (belowMinimum) {
      setErrorMsg(
        `Minimum order is ${naira(MIN_ORDER_SUBTOTAL)}. Please add a little more before checking out.`,
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await createOrderFn({
        data: {
          customerName: form.name,
          phone: form.phone,
          address: `${form.address}, ${town}`,
          deliveryZone: zone,
          items: [
            {
              productId: product.id,
              optionId: option.id,
              product:
                mode === "preorder"
                  ? `PRE-ORDER · ${option.displayName ?? product.name}`
                  : (option.displayName ?? product.name),
              option: preorderLabel ? `${option.label} · ${preorderLabel}` : option.label,
              qty,
              unitPrice: option.price,
            },
          ],
          subtotal,
          deliveryFee: delivery,
          total,
          voucherCode: appliedVoucherCode || null,
          notes: [preorderLabel, form.notes].filter(Boolean).join(" · ") || null,
        },
      });
      setPlacedCatalog(catalog);
      setOrderCode(res.orderCode);
      setTrackCode(res.trackCode);
      setSent(true);
    } catch (err) {
      let msg = err instanceof Error ? err.message : "Could not send order. Please try again.";
      if (msg.startsWith("[")) {
        try {
          const parsed = JSON.parse(msg);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].message) {
            msg = parsed.map((e: any) => e.message).join(", ");
          }
        } catch {
          /* ignore parse error */
        }
      }
      if (msg.startsWith("The offering changed")) {
        await router.invalidate();
        setVoucherDiscount(0);
        setAppliedVoucherCode("");
        msg = "The offering changed. Review the updated price and submit again.";
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const claimPayment = async () => {
    if (!trackCode) return;
    setClaimSubmitting(true);
    setClaimError(null);
    try {
      await markPaidFn({ data: { trackCode, phone: form.phone } });
      setPaymentClaimed(true);
      const msg = encodeURIComponent(
        `Payment Submitted — Dignity Agro Farms\n\n` +
          `Order ID: ${orderCode}\n` +
          `Track Code: ${trackCode}\n` +
          `Amount: ${naira(total)}\n` +
          `Name: ${form.name}\n` +
          `Phone: ${form.phone}\n` +
          `Address: ${form.address}\n\n` +
          `I have transferred ${naira(total)} to Moniepoint MFB 4006179439 (Dignity Agro Farms Limited). Please confirm and process my order.`,
      );
      window.open(`https://wa.me/2348167099492?text=${msg}`, "_blank");
    } catch (err) {
      let msg = err instanceof Error ? err.message : "Could not mark as paid.";
      if (msg.startsWith("[")) {
        try {
          const parsed = JSON.parse(msg);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].message) {
            msg = parsed.map((e: any) => e.message).join(", ");
          }
        } catch {
          /* ignore parse error */
        }
      }
      setClaimError(msg);
    } finally {
      setClaimSubmitting(false);
    }
  };

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText("4006179439");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* noop */
    }
  };

  const copyTrackCode = async () => {
    if (!trackCode) return;
    try {
      await navigator.clipboard.writeText(trackCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      /* noop */
    }
  };

  const adminWaLink = () => {
    const enrichedForm = {
      ...form,
      customerName: form.name,
      deliveryZone: zone,
      items: [
        {
          product:
            mode === "preorder"
              ? `PRE-ORDER · ${option.displayName ?? product.name}`
              : (option.displayName ?? product.name),
          option: preorderLabel ? `${option.label} · ${preorderLabel}` : option.label,
          qty,
        },
      ],
    };
    const itemsText = enrichedForm.items
      .map((item) => `- ${item.qty}x ${item.product} (${item.option})`)
      .join("\n");
    const text = encodeURIComponent(
      `New Website Order — Dignity Agro Farms\n\n` +
        `Order ID: ${orderCode}\n` +
        `Customer: ${enrichedForm.customerName}\n` +
        `Phone: ${enrichedForm.phone}\n` +
        `Address: ${enrichedForm.address} (${enrichedForm.deliveryZone})\n\n` +
        `Items Ordered:\n${itemsText}\n\n` +
        `Amount Due: ${naira(total)}\n\n` +
        `Payment is being made now. Receipt to follow.`,
    );
    return `https://wa.me/2348167099492?text=${text}`;
  };

  const sendToAdminWhatsApp = () => {
    window.open(adminWaLink(), "_blank");
  };

  return (
    <SiteLayout>
      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        {preorderActive && !sent ? (
          <div className="relative isolate overflow-hidden rounded-3xl bg-[#0F3D24] text-white">
            <img src="/assets/live-broiler.jpg" alt="" fetchPriority="high"
              className="absolute inset-y-0 right-0 -z-20 h-full w-2/3 object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_24%)] sm:w-1/2" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#103d28] via-[#103d28]/95 to-[#103d28]/20 sm:via-[#103d28]/90 sm:to-transparent" />
            <div className="max-w-xl p-5 sm:p-8 lg:max-w-2xl lg:px-10">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#d5edaa]">
                <Zap size={15} aria-hidden="true" /> Flash sale · 3 kg live broiler
              </p>
              <h1 className="mt-2 max-w-[22ch] break-words font-display text-3xl font-semibold leading-tight sm:text-4xl">
                {sale.label}
              </h1>
              <p className="mt-2 text-sm text-white/90"><strong className="text-xl text-white">{naira(sale.price)}</strong> per bird</p>
              <Link to="/order" search={{ mode: "flash-sale" }} hash="checkout"
                onClick={() => document.getElementById("checkout")?.scrollIntoView()}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d5edaa] px-5 py-2.5 text-sm font-bold text-[#103d28] hover:bg-white focus-visible:outline-offset-4">
                Order flash sale <ArrowDown size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : <h1 className="font-display text-3xl font-semibold text-[#0F3D24]">Place an order</h1>}
      </section>
      <section id="checkout" className="mx-auto grid max-w-7xl scroll-mt-28 gap-5 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:px-8">
        <div className="min-w-0 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#0F3D24]/10 sm:p-7">
          {sent ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto text-[#3F8F3F]" size={56} />
              <h3 className="mt-4 text-2xl font-semibold">Order placed!</h3>
              {orderCode && (
                <p className="mt-2 text-sm text-[#0F3D24]/70">
                  Order ID:{" "}
                  <span className="font-mono font-semibold text-[#0F3D24]">{orderCode}</span> ·
                  Amount due: <span className="font-semibold text-[#0F3D24]">{naira(total)}</span>
                </p>
              )}
              {trackCode && (
                <div className="mx-auto mt-4 max-w-md rounded-2xl bg-[#3F8F3F]/10 p-4 ring-1 ring-[#3F8F3F]/30">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3F8F3F]">
                    Your order / tracking / receipt number
                  </p>
                  <div className="mt-2 flex items-center justify-center gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#0F3D24]">
                      {trackCode}
                    </span>
                    <button
                      type="button"
                      onClick={copyTrackCode}
                      className="rounded-full bg-[#0F3D24]/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider hover:bg-[#0F3D24]/20"
                    >
                      <Copy size={12} className="inline" /> {codeCopied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[#0F3D24]/70">
                    Save this number. It is your tracking code and your receipt number. If you lose
                    it, you can look it up on the Track Your Order page with your phone number.
                  </p>
                </div>
              )}

              {form.phone && (
                <div className="mt-4">
                  <button
                    onClick={sendToAdminWhatsApp}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#25D366] bg-[#25D366] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#128C7E]"
                  >
                    <MessageCircle size={16} /> Send order details to our WhatsApp
                  </button>
                  <p className="mt-2 text-xs font-medium text-[#0F3D24]/80 text-center">
                    Tap the button above to notify us, then{" "}
                    <strong className="text-[#0F3D24]">
                      drop your payment receipt in the chat
                    </strong>{" "}
                    so we can confirm your order immediately.
                  </p>
                </div>
              )}

              <div className="mt-6 rounded-2xl bg-[#0F3D24] p-6 text-left text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a8e6a8]">
                  Send payment to
                </p>
                <div className="mt-3 grid gap-1 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-white/60">Bank</span>
                    <span className="font-semibold">Moniepoint MFB</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-white/60">Account name</span>
                    <span className="font-semibold">Dignity Agro Farms Limited</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-white/60">Account number</span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-lg font-semibold">4006179439</span>
                      <button
                        type="button"
                        onClick={copyAccount}
                        className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider hover:bg-white/20"
                      >
                        <Copy size={12} className="inline" /> {copied ? "Copied" : "Copy"}
                      </button>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-white/60">Amount</span>
                    <span className="font-display text-xl font-semibold">{naira(total)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-left ring-1 ring-red-200">
                <AlertTriangle className="mt-0.5 shrink-0 text-red-600" size={18} />
                <p className="text-xs text-red-800">
                  <span className="font-bold">Security warning:</span> Only send payment to the
                  account above (Moniepoint MFB · 4006179439 · Dignity Agro Farms Limited). Do not
                  pay any other account you may be sent. Dignity Agro Farms will never ask you to
                  pay a different account. If in doubt, call{" "}
                  <a href="tel:+2348167099492" className="font-semibold underline">
                    081 6709 9492
                  </a>{" "}
                  before paying.
                </p>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-left ring-1 ring-amber-200">
                <Clock className="mt-0.5 shrink-0 text-amber-600" size={18} />
                <p className="text-xs text-amber-900">
                  <span className="font-bold">Please note:</span> Orders typically take up to{" "}
                  <strong>3 to 5 hours</strong> to be confirmed, processed, and delivered. Please
                  exercise patience while we prepare your fresh order.
                </p>
              </div>

              {paymentClaimed ? (
                <div className="mt-6 rounded-2xl bg-[#3F8F3F]/10 p-5 text-left ring-1 ring-[#3F8F3F]/30">
                  <p className="text-sm font-semibold text-[#0F3D24]">
                    Thank you, we have been notified.
                  </p>
                  <p className="mt-1 text-xs text-[#0F3D24]/70">
                    Our team is checking the bank alert. Once approved, you'll be able to track live
                    status. This usually takes a few minutes during business hours.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to="/track-order"
                      className="rounded-full bg-[#3F8F3F] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Track this order
                    </Link>
                    <button
                      onClick={() => {
                        setPlacedCatalog(null);
                        setSent(false);
                        setOrderCode(null);
                        setTrackCode(null);
                        setPaymentClaimed(false);
                      }}
                      className="rounded-full bg-[#0F3D24] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Place another order
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6">
                  <button
                    onClick={claimPayment}
                    disabled={claimSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#1eb856] disabled:opacity-60"
                  >
                    <MessageCircle size={16} />{" "}
                    {claimSubmitting ? "Notifying..." : "I have made payment"}
                  </button>
                  <p className="mt-2 text-xs text-[#0F3D24]/60">
                    Tap after transferring. This notifies us on WhatsApp so we can approve your
                    order.
                  </p>
                  {claimError && <p className="mt-2 text-sm text-red-600">{claimError}</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                  Choose your order type
                </div>
                <div
                  className={`mt-3 grid gap-1.5 ${preorderActive ? "grid-cols-3" : ""}`}
                >
                  <button
                    type="button"
                    aria-pressed={mode === "now"}
                    onClick={() => setMode("now")}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2.5 text-center text-xs font-semibold transition sm:flex-row sm:text-sm ${
                      mode === "now"
                        ? "border-[#3F8F3F] bg-[#3F8F3F]/10"
                        : "border-[#0F3D24]/15 hover:border-[#3F8F3F]"
                    }`}
                  >
                    <Truck size={16} /> Standard order
                  </button>
                  {preorderActive && (
                    <>
                      <button
                        type="button"
                        aria-pressed={mode === "preorder"}
                        onClick={() => setMode("preorder")}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2.5 text-center text-xs font-semibold transition sm:flex-row sm:text-sm ${
                          mode === "preorder"
                            ? "border-[#3F8F3F] bg-[#3F8F3F]/10"
                            : "border-[#0F3D24]/15 hover:border-[#3F8F3F]"
                        }`}
                      >
                        <CalendarClock size={16} /> Scheduled order
                      </button>
                      <button
                        type="button"
                        aria-pressed={mode === "flash-sale"}
                        onClick={() => setMode("flash-sale")}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2.5 text-xs font-bold transition sm:flex-row sm:text-sm ${
                          mode === "flash-sale"
                            ? "border-[#0F3D24] bg-[#0F3D24] text-white"
                            : "border-[#629044]/35 bg-[#eff6e7] text-[#285438] hover:bg-[#e4efd8]"
                        }`}
                      >
                        <Zap size={16} aria-hidden="true" /> Flash Sale
                      </button>
                    </>
                  )}
                </div>
              </div>

              {mode === "flash-sale" ? (
                <DecemberPreorderForm offering={sale} onStateChange={setDecState} />
              ) : (
                <form onSubmit={submit} className="space-y-6">
                  {mode === "preorder" && (
                    <div className="mt-3 rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/10">
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                        Delivery date
                        <input
                          required
                          type="date"
                          min={minPreorderDate}
                          value={preorderDate}
                          onChange={(e) => setPreorderDate(e.target.value)}
                          className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#3F8F3F]"
                        />
                      </label>
                      <p className="mt-2 text-xs text-[#0F3D24]/70">
                        Reserve ahead for events and festive seasons. Pre-orders are confirmed once
                        payment is approved, and we hold your birds for the date you pick (from 2
                        days up to 8 weeks ahead).
                      </p>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      1. Choose a product
                    </div>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      {catalog.map((p) => {
                        const imgSrc = p.image.startsWith("http")
                          ? new URL(p.image).pathname
                          : p.image;
                        const isSelected = productId === p.id;
                        const lowestPrice = Math.min(...p.options.map((o) => o.price));
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setProductId(p.id);
                              const avail = p.options.findIndex((opt) => !opt.soldOut);
                              setOptionIdx(avail >= 0 ? avail : 0);
                            }}
                            className={`flex items-center gap-3 rounded-2xl border p-2.5 text-left text-sm font-semibold transition ${
                              isSelected
                                ? "border-[#3F8F3F] bg-[#3F8F3F]/10 text-[#0F3D24] ring-2 ring-[#3F8F3F]/30"
                                : "border-[#0F3D24]/15 bg-white text-[#0F3D24] hover:border-[#3F8F3F]"
                            }`}
                          >
                            <img
                              src={imgSrc}
                              alt={p.name}
                              className="h-12 w-12 shrink-0 rounded-xl object-cover"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="truncate font-semibold text-xs sm:text-sm">
                                {p.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      2. Choose an option (with price)
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {product.options.map((o, i) => {
                        const active = i === optionIdx;
                        return (
                          <button
                            key={o.label}
                            type="button"
                            onClick={() => setOptionIdx(i)}
                            disabled={o.soldOut}
                            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                              o.soldOut
                                ? "bg-slate-100 text-slate-400 cursor-not-allowed border border-transparent"
                                : active
                                  ? "bg-[#3F8F3F] text-white shadow border border-transparent"
                                  : "border border-[#0F3D24]/15 bg-white text-[#0F3D24] hover:border-[#3F8F3F]"
                            }`}
                          >
                            {o.displayName ?? o.label} · {naira(o.price)}{" "}
                            {o.soldOut && "(Sold out)"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      3. Quantity ({product.unitLabel})
                      {option.available !== null && !isSoldOut && <span className="ml-2 font-normal normal-case">{option.available} available</span>}
                    </div>
                    <div className="mt-3 flex items-center gap-3 flex-nowrap">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="shrink-0 grid h-10 w-10 place-items-center rounded-full border border-[#0F3D24]/15 text-lg font-bold hover:bg-[#0F3D24] hover:text-white"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={Math.min(200, option.available ?? 200)}
                        value={qty}
                        onChange={(e) =>
                          setQty(Math.max(1, Math.min(200, parseInt(e.target.value || "1", 10))))
                        }
                        className="w-20 shrink-0 rounded-xl border border-[#0F3D24]/15 px-3 py-2 text-center text-sm font-semibold outline-none focus:border-[#3F8F3F]"
                      />
                      <button
                        type="button"
                        disabled={isSoldOut || qty >= Math.min(200, option.available ?? 200)}
                        onClick={() => setQty((q) => Math.min(200, q + 1))}
                        className="shrink-0 grid h-10 w-10 place-items-center rounded-full border border-[#0F3D24]/15 text-lg font-bold hover:bg-[#0F3D24] hover:text-white"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      4. Select your exact town
                    </div>
                    <select
                      value={town}
                      onChange={(e) => setTown(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-[#0F3D24]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#3F8F3F]"
                    >
                      <optgroup label="Owerri town (free delivery)">
                        {OWERRI_TOWNS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Outside Owerri town">
                        <option value={OUTSIDE_TOWN}>
                          {OUTSIDE_TOWN} (add {naira(1000)})
                        </option>
                      </optgroup>
                    </select>
                    <p className="mt-2 text-xs text-[#0F3D24]/60">
                      {zone === "owerri"
                        ? "Delivery is free to this location."
                        : `Locations outside Owerri town attract a ${naira(1000)} delivery fee. Add the full address below and we will confirm.`}
                    </p>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      5. Your details
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <input
                        required
                        placeholder="Full name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-[#3F8F3F] focus:ring-4 focus:ring-[#3F8F3F]/20"
                      />
                      <input
                        required
                        type="tel"
                        placeholder="Phone (WhatsApp)"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-[#3F8F3F] focus:ring-4 focus:ring-[#3F8F3F]/20"
                      />
                      <input
                        required
                        placeholder="Street address (house number, street)"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        className="sm:col-span-2 rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-[#3F8F3F] focus:ring-4 focus:ring-[#3F8F3F]/20"
                      />
                      <textarea
                        rows={3}
                        maxLength={500}
                        placeholder="Notes (e.g. dress the bird, delivery time…)"
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                        className="sm:col-span-2 rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-[#3F8F3F] focus:ring-4 focus:ring-[#3F8F3F]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                      6. Voucher code (optional)
                    </div>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        value={voucherInput}
                        onChange={(e) => {
                          setVoucherInput(e.target.value.toUpperCase());
                          setAppliedVoucherCode("");
                          setVoucherDiscount(0);
                          setVoucherMessage(null);
                        }}
                        placeholder="Enter voucher code"
                        className="min-w-0 flex-1 rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm uppercase outline-none transition-all duration-300 focus:border-[#3F8F3F] focus:ring-4 focus:ring-[#3F8F3F]/20"
                      />
                      <button
                        type="button"
                        onClick={() => voucherMutation.mutate()}
                        disabled={!voucherInput.trim() || voucherMutation.isPending}
                        className="rounded-full bg-[#3F8F3F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4ea94e] disabled:opacity-50"
                      >
                        {voucherMutation.isPending ? "Checking..." : "Apply voucher"}
                      </button>
                    </div>
                    {voucherMessage && (
                      <p
                        className={`mt-2 text-xs font-semibold ${voucherDiscount > 0 ? "text-[#3F8F3F]" : "text-red-600"}`}
                      >
                        {voucherMessage}
                      </p>
                    )}
                  </div>

                  {belowMinimum && (
                    <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
                      Minimum order is {naira(MIN_ORDER_SUBTOTAL)}. Your items currently come to{" "}
                      {naira(subtotal)}, so please add a little more.
                    </div>
                  )}
                  {errorMsg && (
                    <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
                      {errorMsg}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={submitting || belowMinimum || isSoldOut || exceedsStock}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F3D24] px-6 py-4 text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#134a2c] hover:shadow-[0_10px_20px_rgba(15,61,36,0.3)] disabled:transform-none disabled:opacity-60 disabled:shadow-none"
                  >
                    <ShoppingBag size={16} />{" "}
                    {submitting
                      ? "Sending..."
                      : isSoldOut
                        ? "Currently sold out"
                        : exceedsStock ? `Only ${option.available} available` : `Place order · ${naira(total)}`}
                  </button>
                  <p className="mt-4 text-center text-xs text-[#0F3D24]/70">
                    By placing an order, you agree to our{" "}
                    <Link
                      to="/order-policy"
                      className="font-semibold underline hover:text-[#3F8F3F]"
                    >
                      Order Policy
                    </Link>
                    .
                  </p>
                </form>
              )}
            </div>
          )}
        </div>

        <aside className="h-max mb-20 sm:mb-0 rounded-3xl bg-gradient-to-br from-[#0F3D24] to-[#1a5a3a] p-6 text-white shadow-2xl shadow-[#0F3D24]/20 ring-1 ring-white/10 sm:p-8 lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a8e6a8]">
            Order summary
          </p>
          <div className="mt-4 space-y-3 text-sm">
            {mode === "flash-sale" && decState ? (
              <>
                <Row label="Product" value={decState.product || "Select a product"} />
                <Row label="Type" value="Flash Sale" />
                <Row label="Quantity" value={decState.qty || "0"} />
                <Row label="Subtotal" value={naira(decState.totalAmount || 0)} />
                <Row label="Location" value={decState.zone || "Select an area"} />
                {decState.reservationType === "slot_reserved" && (
                  <Row label="Reservation Fee" value={naira(decState.depositAmount)} />
                )}
              </>
            ) : (
              <>
                <Row label="Product" value={option.displayName ?? product.name} />
                <Row
                  label="Type"
                  value={
                    preorderLabel ??
                    (mode === "preorder" ? "Pre-order (pick a date)" : "Deliver now")
                  }
                />
                <Row label="Option" value={option.label} />
                <Row label="Quantity" value={`${qty} ${product.unitLabel}`} />
                <Row label="Subtotal" value={naira(subtotal)} />
                {voucherDiscount > 0 && (
                  <Row
                    label={`Discount${appliedVoucherCode ? ` (${appliedVoucherCode})` : ""}`}
                    value={`-${naira(voucherDiscount)}`}
                  />
                )}
                <Row label="Town" value={town} />
                <Row
                  label="Delivery"
                  value={
                    zone === "owerri"
                      ? "FREE (Owerri town)"
                      : `${naira(1000)} (outside Owerri town)`
                  }
                />
              </>
            )}
          </div>
          <div className="mt-5 flex items-end justify-between border-t border-white/15 pt-5">
            <span className="text-sm uppercase tracking-wider text-[#a8e6a8]">
              {mode === "flash-sale" ? "Pay Now" : "Total"}
            </span>
            <span className="font-display text-3xl font-semibold">
              {mode === "flash-sale" && decState ? naira(decState.depositAmount || 0) : naira(total)}
            </span>
          </div>
          <div className="mt-6 rounded-2xl bg-white/5 p-4 text-sm ring-1 ring-white/10">
            <p className="font-semibold text-[#a8e6a8]">Prefer to call?</p>
            <a
              href="tel:+2348167099492"
              className="mt-1 inline-flex items-center gap-2 text-white hover:text-[#a8e6a8]"
            >
              <PhoneCall size={14} /> 081 6709 9492
            </a>
            <p className="mt-3 text-white/70">
              Quick delivery within Owerri town. Live birds are weighed in your presence at pickup.
              {mode !== "flash-sale" && `Minimum order ${naira(MIN_ORDER_SUBTOTAL)}.`}
            </p>
          </div>
          <Link
            to="/products"
            className="mt-4 block text-center text-xs font-semibold uppercase tracking-wider text-[#a8e6a8] hover:text-white"
          >
            See full price list →
          </Link>
        </aside>
      </section>
    </SiteLayout>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-white/60">{label}</span>
      <span className="min-w-0 break-words text-right font-semibold">{value}</span>
    </div>
  );
}
