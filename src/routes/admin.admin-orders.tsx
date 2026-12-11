import { stableAdminCredential, isSessionDenied } from "@/lib/admin-session";
import { getFinancialAccess } from "@/lib/financial-access.functions";
import { OperationalWorkspace } from "@/components/admin/OperationalWorkspace";
import { StaffClockInGate } from "@/components/admin/StaffClockInGate";
import React, { useEffect, useState, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import {
  LogOut,
  RefreshCw,
  ShieldCheck,
  Shield,
  Calendar,
  MessageCircle,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Ban,
  AlertTriangle,
  FileArchive,
  Users,
  TicketPercent,
  Copy,
  ImageDown,
  Share2,
  Sparkles,
  X,
  Pencil,
  Trash2,
  Gift,
  Loader2,
  TrendingUp,
  Activity,
  UserPlus,
  ChevronDown,
  ChevronUp,
  Bell,
  KeyRound,
  Layers,
  ShieldAlert,
  Menu,
  Home,
  ChevronLeft,
  ChevronRight,
  Eye,
  Phone,
  Plus,
  Handshake,
  Contact,
  Flag,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PwaInstallPrompt } from "@/components/site/PwaInstallPrompt";
import { OrderTimeline } from "@/components/site/OrderTimeline";
import {
  receiptHtml,
  preorderPaymentReceiptHtml,
  preorderCompleteReceiptHtml,
} from "@/lib/receipt-html";
import {
  adminListOrders,
  adminUpdateOrder,
  adminDecidePayment,
  adminGetPasscode,
  adminSetPasscode,
  adminListClients,
  adminListVouchers,
  adminCreateVoucher,
  adminToggleVoucher,
  adminUpdateVoucher,
  adminDeleteVoucher,
  adminCorrectOrder,
  adminDeleteOrder,
  adminAssignOrderBatch,
  adminVerifyLogin,
  parseAdminCredential,
  ADMIN_STORAGE_KEY,
  type AdminOrder,
  type ClientRecord,
  type AdminVoucher,
  type AdminRole,
} from "@/lib/orders.functions";
import {
  adminListPreorders,
  adminGetPreorderDetail,
  adminConfirmPreorderPayment,
  adminDeletePreorderPayment,
  adminUpdatePreorderDelivery,
  adminAddPreorderPayment,
  adminListPendingPayments,
  adminDeletePreorder,
  adminCorrectPreorder,
  adminAssignPreorderBatch,
  getPreorderSettings,
  adminUpdatePreorderSettings,
  type Preorder,
  type PreorderPayment,
} from "@/lib/preorders.functions";
import {
  adminListBatches,
  adminEnsureLeadAndLogComm,
  adminGetPendingApprovalsCount,
  adminListMySubmissions,
  type FarmActivity,
  type FarmBatch,
  type FarmFinancial,
  type MySubmissionItem,
} from "@/lib/farm.functions";
import { downloadPdf } from "@/lib/pdf";
import {
  BatchFinancialsPanel,
  LeadCrmPanel,
  DailyActivitiesPanel,
} from "@/components/admin/FarmManagementPanels";
import { OrganizedOrdersList } from "@/components/admin/OrganizedOrdersList";
import { ReminderModal } from "@/components/admin/ReminderModal";
import { UserAccountsPanel } from "@/components/admin/UserAccountsPanel";
import { PendingApprovalsPanel } from "@/components/admin/PendingApprovalsPanel";
import { DailyLogModal } from "@/components/admin/DailyLogModal";
import { ActivityEditModal, FinancialEditModal } from "@/components/admin/SubmissionEditModals";
import { PasswordRecoveryModal } from "@/components/admin/PasswordRecoveryModal";
import { FlyerGeneratorModal, type FlyerOrderData } from "@/components/admin/FlyerGeneratorModal";
import { drawSocialProofFlyerCanvas } from "@/lib/flyer-generator";
import { StaffTasksPanel } from "@/components/admin/StaffTasksPanel";
import { PendingTasksModal } from "@/components/admin/PendingTasksModal";
import { UnprocessedOrdersBanner } from "@/components/admin/UnprocessedOrdersBanner";
import { ComplaintsDashboardPanel } from "@/components/admin/ComplaintsDashboardPanel";
import { HrManagementPanel } from "@/components/admin/HrManagementPanel";
import { PreorderFinancialChart } from "@/components/admin/PreorderFinancialChart";
import { AdminLoginView } from "@/components/admin/AdminLoginView";
import { OfferingEditor } from "@/components/admin/OfferingEditor";
import { AdminQuickOrderModal } from "@/components/admin/AdminQuickOrderModal";
import { PartnersManagementPanel } from "@/components/admin/PartnersManagementPanel";
import { SpecialContactsPanel } from "@/components/admin/SpecialContactsPanel";
import { adminGetPartnerSettings } from "@/lib/partners.functions";
import { NumberField } from "@/components/ui/number-field";

// Global context to bypass background autoplay restrictions
let globalAudioCtx: AudioContext | null = null;

export function initGlobalAudio() {
  if (typeof window !== "undefined" && !globalAudioCtx) {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) globalAudioCtx = new AudioCtx();
  }
  if (globalAudioCtx && globalAudioCtx.state === "suspended") {
    globalAudioCtx.resume();
  }
}

if (typeof window !== "undefined") {
  const unlockAudio = () => {
    initGlobalAudio();
    document.removeEventListener("click", unlockAudio);
    document.removeEventListener("touchstart", unlockAudio);
  };
  document.addEventListener("click", unlockAudio);
  document.addEventListener("touchstart", unlockAudio);
}

function playNewOrderChime() {
  try {
    if (!globalAudioCtx) initGlobalAudio();
    const ctx = globalAudioCtx;
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(880, now);
    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(1174.66, now + 0.15);
    gain2.gain.setValueAtTime(0.4, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.15);
    osc2.stop(now + 0.6);
  } catch {
    // Autoplay policy fallback
  }
}

function triggerDesktopNotification(order: AdminOrder) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    try {
      new Notification(`🔔 New Order Received: #${order.orderCode}`, {
        body: `Customer: ${order.customerName}\nTotal: ₦${order.total.toLocaleString()} (${order.items.length} item(s))`,
        icon: "/favicon.ico",
      });
    } catch {
      // Notification fallback
    }
  }
}

export const Route = createFileRoute("/admin/admin-orders")({
  head: () => ({
    meta: [
      { title: "Admin Orders · Dignity Agro Farms" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminOrders,
});

function PasscodePanel({
  passcode,
  onChanged,
}: {
  passcode: string;
  onChanged: (next: string) => void;
}) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const getFn = useServerFn(adminGetPasscode);
  const setFn = useServerFn(adminSetPasscode);

  const reveal = useMutation({
    mutationFn: () => getFn({ data: { passcode } }),
    onSuccess: (r) => setRevealed(r.current),
    onError: (e: Error) => setMsg(e.message),
  });

  const save = useMutation({
    mutationFn: () => setFn({ data: { passcode, newPasscode: next.trim() } }),
    onSuccess: () => {
      setMsg("Passcode updated. Keep it somewhere safe.");
      onChanged(next.trim());
      setRevealed(next.trim());
      setNext("");
      setConfirm("");
    },
    onError: (e: Error) => setMsg(e.message),
  });

  const canSave = next.trim().length >= 6 && next.trim() === confirm.trim();

  return (
    <div className="mb-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-[#0F3D24]">
        <ShieldCheck size={18} className="text-[#3F8F3F]" /> Staff passcode
      </h2>
      <p className="mt-1 text-sm text-[#0F3D24]/70">
        Review the passcode currently in use, or set a new one. If you ever forget it, sign in with
        the farm's permanent master passcode and set a new one here.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => reveal.mutate()}
          className="rounded-full bg-[#0F3D24]/5 px-4 py-2 text-xs font-semibold text-[#0F3D24] hover:bg-[#0F3D24]/10"
        >
          {reveal.isPending ? "Checking…" : "Show current passcode"}
        </button>
        {revealed && (
          <code className="rounded-lg bg-[#F7F5F0] px-3 py-2 font-mono text-sm">{revealed}</code>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          name="legacy_new_passcode"
          id="legacy_new_passcode"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          placeholder="New passcode (min 6 characters)"
          className="rounded-xl border border-[#0F3D24]/15 px-4 py-2.5 text-sm outline-none focus:border-[#3F8F3F]"
        />
        <input
          type="text"
          name="legacy_confirm_passcode"
          id="legacy_confirm_passcode"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Confirm new passcode"
          className="rounded-xl border border-[#0F3D24]/15 px-4 py-2.5 text-sm outline-none focus:border-[#3F8F3F]"
        />
        <button
          disabled={!canSave || save.isPending}
          onClick={() => save.mutate()}
          className="rounded-full bg-[#3F8F3F] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {save.isPending ? "Saving…" : "Update passcode"}
        </button>
      </div>
      {msg && <p className="mt-3 text-sm text-[#0F3D24]/80">{msg}</p>}
    </div>
  );
}

const STATUS_OPTIONS: { value: AdminOrder["status"]; label: string }[] = [
  { value: "received", label: "Received" },
  { value: "preparing", label: "Being Prepared" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const naira = (n: number) => "\u20a6" + n.toLocaleString("en-NG");
const STORAGE_KEY = ADMIN_STORAGE_KEY;

// An order that was started but never paid for, with no activity for 24h+.
function isNotCompleted(o: AdminOrder): boolean {
  if (o.status === "cancelled" || o.status === "delivered") return false;
  if (o.paymentStatus !== "pending" && o.paymentStatus !== "rejected") return false;
  return Date.now() - new Date(o.updatedAt).getTime() > 24 * 60 * 60 * 1000;
}

const STATUS_MESSAGES: Record<AdminOrder["status"], (o: AdminOrder) => string> = {
  received: (o) =>
    `Hi ${o.customerName.split(" ")[0]}, this is Dignity Agro Farms. We've received your order ${o.orderCode} (total ${naira(o.total)}). We'll start preparing it shortly.`,
  preparing: (o) =>
    `Hi ${o.customerName.split(" ")[0]}, your order ${o.orderCode} is now being prepared at the farm.${o.eta ? ` ETA: ${o.eta}.` : ""}${o.statusNote ? ` Note: ${o.statusNote}` : ""}`,
  out_for_delivery: (o) =>
    `Hi ${o.customerName.split(" ")[0]}, good news! Your order ${o.orderCode} is now OUT FOR DELIVERY.${o.eta ? ` ETA: ${o.eta}.` : ""}${o.statusNote ? ` ${o.statusNote}` : ""} Thank you!`,
  delivered: (o) =>
    `Hi ${o.customerName.split(" ")[0]}, your order ${o.orderCode} has been delivered. Thank you for choosing Dignity Agro Farms. We'd love to serve you again!`,
  cancelled: (o) =>
    `Hi ${o.customerName.split(" ")[0]}, your order ${o.orderCode} has been cancelled.${o.statusNote ? ` Reason: ${o.statusNote}` : ""} Please contact us on 08167099492 if you have questions.`,
};

function waLink(
  order: AdminOrder,
  overrides?: Partial<Pick<AdminOrder, "status" | "statusNote" | "eta">>,
): string {
  const merged = { ...order, ...overrides } as AdminOrder;
  const digits = merged.phone.replace(/\D+/g, "");
  const text = encodeURIComponent(STATUS_MESSAGES[merged.status](merged));
  return `https://wa.me/${digits}?text=${text}`;
}

// Plain SMS thank-you sent to the customer's phone once an order is delivered.
function thankYouSms(order: AdminOrder): string {
  const first = order.customerName.split(" ")[0];
  const body =
    `Hi ${first}, your order ${order.orderCode} has been delivered. ` +
    `Thank you for patronising Dignity Agro Farms. We hope you enjoy your farm-fresh order, and we'd love to serve you again! 081 6709 9492`;
  return `sms:+${order.phone.replace(/\D+/g, "")}?&body=${encodeURIComponent(body)}`;
}

const STATUS_LABEL: Record<AdminOrder["status"], string> = {
  received: "Order received",
  preparing: "Being prepared",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function paymentWaLink(
  order: AdminOrder,
  decision: "approved" | "rejected",
  reason?: string,
): string {
  const digits = order.phone.replace(/\D+/g, "");
  const first = order.customerName.split(" ")[0];
  const text =
    decision === "approved"
      ? `Hi ${first}, this is Dignity Agro Farms. Your payment of ${naira(order.total)} for order ${order.orderCode} has been CONFIRMED.\nCurrent status: ${STATUS_LABEL[order.status]}.${order.eta ? ` ETA: ${order.eta}.` : ""}\nTrack your order anytime on our website with your tracking code ${order.trackCode}. Thank you!`
      : `Hi ${first}, this is Dignity Agro Farms. We could not confirm your payment of ${naira(order.total)} for order ${order.orderCode}.${reason ? ` Reason: ${reason}.` : ""}\nCurrent status: ${STATUS_LABEL[order.status]}.\nPlease send payment to 4006179439 (Moniepoint MFB · Dignity Agro Farms Limited) only, then tap "I have made payment" again. Call 08167099492 for help.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function AdminOrders() {
  const [mounted, setMounted] = useState(false);
  const [passcode, setPasscode] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved) {
      setPasscode(stableAdminCredential(saved));
    }
  }, []);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [input, setInput] = useState("");
  const [username, setUsername] = useState("");
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "all" | "awaiting" | "cancelled_customer" | "cancelled_admin" | "not_completed"
  >("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [payFilter, setPayFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [showFlyerModal, setShowFlyerModal] = useState(false);
  const [selectedFlyerOrder, setSelectedFlyerOrder] = useState<FlyerOrderData | null>(null);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [showQuickOrderModal, setShowQuickOrderModal] = useState(false);
  const [activeTab, setActiveTab] = useState<
    | "orders"
    | "financials"
    | "activities"
    | "approvals"
    | "clients"
    | "leads"
    | "contacts"
    | "vouchers"
    | "flyers"
    | "december"
    | "tasks"
    | "complaints"
    | "hr"
    | "partners"
  >("orders");
  const [applied, setApplied] = useState({
    from: "",
    to: "",
    status: "",
    paymentStatus: "",
    zone: "",
    search: "",
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const currentUsername = passcode ? parseAdminCredential(passcode).username || "owner" : "owner";

  // Real-time Order Alerts & SMS Target state
  const [orderSmsTarget, setOrderSmsTarget] = useState<AdminOrder | null>(null);
  const [newOrderPopupAlert, setNewOrderPopupAlert] = useState<AdminOrder | null>(null);
  const initializedOrderIds = useRef<Set<string> | null>(null);

  const listFn = useServerFn(adminListOrders);
  const verifyLoginFn = useServerFn(adminVerifyLogin);
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-orders", passcode, applied],
    queryFn: () => listFn({ data: { passcode: passcode!, ...applied } }),
    enabled: !!passcode,
    refetchInterval: activeTab === "orders" ? 12000 : false,
    refetchOnWindowFocus: false,
    retry: 1,
    placeholderData: keepPreviousData,
  });

  const getAccessFn = useServerFn(getFinancialAccess);
  const accessQuery = useQuery({
    queryKey: ["financial-access", passcode],
    queryFn: () => getAccessFn({ data: { passcode: passcode! } }),
    enabled: !!passcode,
    refetchInterval: 60000,
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const previousAccess = useRef<boolean | null>(null);
  useEffect(() => {
    const permitted = query.data?.financialsRestricted
      ? false
      : accessQuery.data?.canViewFinancials;
    if (permitted === undefined) return;
    if (query.data?.financialsRestricted && accessQuery.data?.canViewFinancials)
      qc.setQueryData<typeof accessQuery.data>(["financial-access", passcode], (old) =>
        old ? { ...old, canViewFinancials: false } : old,
      );
    if (previousAccess.current === true && !permitted) {
      qc.cancelQueries({ predicate: (q) => q.queryKey[0] !== "financial-access" });
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "financial-access" });
    }
    previousAccess.current = permitted;
  }, [
    accessQuery.data?.canViewFinancials,
    accessQuery.isError,
    query.data?.financialsRestricted,
    passcode,
    qc,
  ]);
  const role = (accessQuery.data?.role as AdminRole) || (query.data?.role as AdminRole) || "staff";
  const canViewFinancials = accessQuery.data?.canViewFinancials ?? false;
  const isPrivilegedFinancialViewer =
    role === "owner" || (role === "manager" && canViewFinancials);

  const getPartnerSettingsFn = useServerFn(adminGetPartnerSettings);
  const partnerSettingsQuery = useQuery({
    queryKey: ["admin-partner-settings", passcode],
    queryFn: () => getPartnerSettingsFn({ data: { passcode: passcode! } }),
    enabled: !!passcode && (role === "owner" || role === "manager"),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const hidePartnersFromManager = partnerSettingsQuery.data?.hideFromManager ?? false;

  const getPendingApprovalsCountFn = useServerFn(adminGetPendingApprovalsCount);
  const pendingApprovalsCountQuery = useQuery({
    queryKey: ["pending-approvals-count", passcode],
    queryFn: () => getPendingApprovalsCountFn({ data: { passcode: passcode! } }),
    enabled: !!passcode && role === "owner",
    refetchInterval: 20_000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });
  const pendingApprovalsSummary = pendingApprovalsCountQuery.data;
  const pendingApprovalsCount = pendingApprovalsSummary?.count ?? 0;
  const partnerPendingCount = pendingApprovalsSummary?.partnerPendingCount ?? 0;
  const totalOwnerNotificationsCount = pendingApprovalsCount + partnerPendingCount;

  const listMySubmissionsFn = useServerFn(adminListMySubmissions);
  const mySubmissionsQuery = useQuery({
    queryKey: ["my-submissions", passcode],
    queryFn: () => listMySubmissionsFn({ data: { passcode: passcode! } }),
    enabled: !!passcode && role !== "owner",
    refetchInterval: 25_000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });
  const mySubmissions = mySubmissionsQuery.data || [];
  const myFlaggedItems = mySubmissions.filter((s) => s.approvalStatus === "flagged");
  const myFlaggedOrRejectedItems = mySubmissions.filter(
    (s) => s.approvalStatus === "flagged" || s.approvalStatus === "rejected",
  );
  const myPendingOrRejectedCount = mySubmissions.filter(
    (s) =>
      s.approvalStatus === "pending_approval" ||
      s.approvalStatus === "pending" ||
      s.approvalStatus === "flagged" ||
      s.approvalStatus === "rejected",
  ).length;

  const [showNotificationsMenu, setShowNotificationsMenu] = useState(false);
  useEffect(() => {
    if (!showNotificationsMenu) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target as Element)?.closest("[data-notification-menu]"))
        setShowNotificationsMenu(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowNotificationsMenu(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", key);
    };
  }, [showNotificationsMenu]);
  const [showOwnerArrivalModal, setShowOwnerArrivalModal] = useState(false);
  const [showStaffArrivalModal, setShowStaffArrivalModal] = useState(false);
  const [quickEditFin, setQuickEditFin] = useState<FarmFinancial | null>(null);
  const [quickEditAct, setQuickEditAct] = useState<FarmActivity | null>(null);
  const [quickEditDailyLog, setQuickEditDailyLog] = useState<{
    batchId: string | null;
    date: string;
  } | null>(null);
  const arrivalShownRef = useRef(false);
  const prevPendingCountRef = useRef<number | null>(null);
  const staffArrivalShownRef = useRef(false);
  const prevFlaggedCountRef = useRef<number | null>(null);

  const openQuickEditSubmission = (item: MySubmissionItem) => {
    setShowNotificationsMenu(false);
    setShowStaffArrivalModal(false);
    if (item.targetType === "financial" && item.financialRecord) {
      setQuickEditFin(item.financialRecord);
      return;
    }
    if (item.targetType === "activity" && item.activityRecord) {
      if (item.activityRecord.activityType === "Daily Log") {
        setQuickEditDailyLog({
          batchId: item.activityRecord.batchId ?? null,
          date: item.activityRecord.activityDate,
        });
      } else {
        setQuickEditAct(item.activityRecord);
      }
      return;
    }
    setActiveTab("approvals");
  };

  useEffect(() => {
    if (role !== "owner" || !pendingApprovalsSummary) return;
    const total = pendingApprovalsSummary.count + pendingApprovalsSummary.partnerPendingCount;

    if (!arrivalShownRef.current) {
      arrivalShownRef.current = true;
      prevPendingCountRef.current = total;
      if (total > 0) {
        setShowOwnerArrivalModal(true);
      }
      return;
    }

    if (prevPendingCountRef.current !== null && total > prevPendingCountRef.current) {
      const latest = pendingApprovalsSummary.recentItems[0];
      playNewOrderChime();
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        latest
      ) {
        new Notification(
          `New ${latest.submitterRole === "manager" ? "Manager" : "Staff"} Entry for Approval`,
          {
            body: `${latest.submitterName}: ${latest.title}`,
          },
        );
      }
    }
    prevPendingCountRef.current = total;
  }, [role, pendingApprovalsSummary]);

  useEffect(() => {
    if (role === "owner" || !mySubmissionsQuery.data) return;
    const flaggedCount = mySubmissionsQuery.data.filter(
      (s) => s.approvalStatus === "flagged",
    ).length;

    if (!staffArrivalShownRef.current) {
      staffArrivalShownRef.current = true;
      prevFlaggedCountRef.current = flaggedCount;
      if (flaggedCount > 0) {
        setShowStaffArrivalModal(true);
      }
      return;
    }

    if (prevFlaggedCountRef.current !== null && flaggedCount > prevFlaggedCountRef.current) {
      const latestFlagged = mySubmissionsQuery.data.find((s) => s.approvalStatus === "flagged");
      playNewOrderChime();
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        latestFlagged
      ) {
        new Notification("Farm Owner Flagged an Entry", {
          body: `${latestFlagged.title}${latestFlagged.rejectionReason ? ` — ${latestFlagged.rejectionReason}` : ""}`,
        });
      }
    }
    prevFlaggedCountRef.current = flaggedCount;
  }, [role, mySubmissionsQuery.data]);

  useEffect(() => {
    if (role === "staff") {
      if (
        [
          "december",
          "clients",
          "complaints",
          "vouchers",
          "flyers",
          "hr",
          "partners",
          "contacts",
        ].includes(activeTab)
      ) {
        setActiveTab("tasks");
      }
    } else if (role === "manager") {
      if (
        ["vouchers", "flyers"].includes(activeTab) ||
        (hidePartnersFromManager && activeTab === "partners")
      ) {
        setActiveTab("orders");
      }
    }
  }, [role, activeTab, hidePartnersFromManager]);

  // Effect to detect newly arrived orders during polling
  useEffect(() => {
    const orders = query.data?.orders;
    if (!orders || orders.length === 0) return;

    if (initializedOrderIds.current === null) {
      initializedOrderIds.current = new Set(orders.map((o) => o.id));
      return;
    }

    const newlyReceived = orders.find(
      (o) =>
        !initializedOrderIds.current!.has(o.id) &&
        (o.status === "received" || o.paymentStatus === "pending"),
    );

    orders.forEach((o) => initializedOrderIds.current!.add(o.id));

    if (newlyReceived) {
      playNewOrderChime();
      triggerDesktopNotification(newlyReceived);
      setNewOrderPopupAlert(newlyReceived);
    }
  }, [query.data?.orders]);

  // Request browser desktop notification permission
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission();
    }
  }, []);

  const listBatchesFn = useServerFn(adminListBatches);
  const batchesQuery = useQuery({
    queryKey: ["farm-batches", passcode],
    queryFn: () => listBatchesFn({ data: { passcode: passcode! } }),
    enabled: !!passcode,
  });

  const signOut = () => {
    if (typeof window !== "undefined") localStorage.removeItem(STORAGE_KEY);
    setPasscode(null);
    qc.clear();
  };

  useEffect(() => {
    if (isSessionDenied(accessQuery.error) || isSessionDenied(query.error)) {
      localStorage.removeItem(STORAGE_KEY);
      setPasscode(null);
      qc.clear();
    }
  }, [accessQuery.error, query.error, qc]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let throttleTimeout: NodeJS.Timeout | null = null;

    const checkSession = () => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved);
        if (!parsed.loginAt) {
          parsed.loginAt = Date.now();
          parsed.lastActive = Date.now();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        }

        const now = Date.now();
        // Use the last verified role; activity timestamps never change query identity.
        const role = accessQuery.data?.role || query.data?.role;

        if (role === "owner") {
          // Admin absolute expiry 24 hours
          if (now - parsed.loginAt > 24 * 60 * 60 * 1000) {
            signOut();
            return;
          }
        } else {
          // Staff idle expiry 7 hours
          if (now - parsed.lastActive > 7 * 60 * 60 * 1000) {
            signOut();
            return;
          }
        }
        setPasscode(stableAdminCredential(saved));
      } catch {
        // Fallback for old plaintext passcodes
        const migrated = JSON.stringify({
          username: parseAdminCredential(saved).username,
          passcode: saved,
          loginAt: Date.now(),
          lastActive: Date.now(),
        });
        localStorage.setItem(STORAGE_KEY, migrated);
        setPasscode(stableAdminCredential(migrated));
      }
    };

    const updateActivity = () => {
      if (throttleTimeout) return;
      throttleTimeout = setTimeout(() => {
        throttleTimeout = null;
      }, 5000);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          parsed.lastActive = Date.now();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch {
          /* ignore */
        }
      }
    };

    checkSession();
    const interval = setInterval(checkSession, 60000);

    window.addEventListener("mousemove", updateActivity, { passive: true });
    window.addEventListener("keydown", updateActivity, { passive: true });
    window.addEventListener("click", updateActivity, { passive: true });
    window.addEventListener("touchstart", updateActivity, { passive: true });

    return () => {
      clearInterval(interval);
      if (throttleTimeout) clearTimeout(throttleTimeout);
      window.removeEventListener("mousemove", updateActivity);
      window.removeEventListener("keydown", updateActivity);
      window.removeEventListener("click", updateActivity);
      window.removeEventListener("touchstart", updateActivity);
    };
  }, [accessQuery.data?.role, query.data?.role, qc]);

  const applyFilters = () => {
    setApplied({
      from,
      to,
      status: statusFilter,
      paymentStatus: payFilter,
      zone: zoneFilter,
      search: search.trim(),
    });
  };

  const setRange = (days: number | "month") => {
    const now = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const start =
      days === "month"
        ? new Date(now.getFullYear(), now.getMonth(), 1)
        : new Date(now.getTime() - (days - 1) * 86400000);
    setFrom(iso(start));
    setTo(iso(now));
    setApplied({
      from: iso(start),
      to: iso(now),
      status: statusFilter,
      paymentStatus: payFilter,
      zone: zoneFilter,
      search: search.trim(),
    });
  };

  const resetFilters = () => {
    setFrom("");
    setTo("");
    setStatusFilter("");
    setPayFilter("");
    setZoneFilter("");
    setSearch("");
    setReasonFilter("");
    setFilter("all");
    setApplied({ from: "", to: "", status: "", paymentStatus: "", zone: "", search: "" });
  };

  useEffect(() => {
    if (query.error && passcode) {
      const errMsg = (query.error as Error).message || "";
      if (
        errMsg.includes("UNAUTHORIZED") ||
        errMsg.includes("Invalid passcode") ||
        errMsg.includes("Invalid credential")
      ) {
        setAuthError(errMsg);
        localStorage.removeItem(STORAGE_KEY);
        setPasscode(null);
        qc.removeQueries({ queryKey: ["admin-orders"] });
      }
    }
  }, [query.error, passcode, qc]);

  const handleAdminLogin = async ({
    username: u,
    passcode: p,
    rememberMe,
  }: {
    username: string;
    passcode: string;
    rememberMe: boolean;
  }) => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      const res = await verifyLoginFn({ data: { username: u, passcode: p } });
      qc.clear();
      const credential = JSON.stringify({
        username: res.username,
        passcode: p,
        loginAt: Date.now(),
        lastActive: Date.now(),
      });
      const canonical = stableAdminCredential(credential);
      const access = await getAccessFn({ data: { passcode: canonical } });
      qc.setQueryData(["financial-access", canonical], access);
      if (rememberMe) {
        localStorage.setItem(STORAGE_KEY, credential);
        localStorage.setItem("daf_admin_passcode", credential);
        localStorage.setItem("agrofarms_admin_passcode", credential);
      } else {
        localStorage.setItem(STORAGE_KEY, credential);
      }
      setPasscode(canonical);
      setInput("");
      setUsername("");
    } catch (err: any) {
      setAuthError(err.message || "Invalid username or passcode.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F3D24]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-white/70">
            Dignity Agro Farms · Loading Admin...
          </p>
        </div>
      </div>
    );
  }

  if (!passcode) {
    return (
      <AdminLoginView
        onLogin={handleAdminLogin}
        isLoggingIn={isLoggingIn}
        authError={authError}
        onClearError={() => setAuthError(null)}
        initialUsername={username}
      />
    );
  }

  if (!accessQuery.data)
    return (
      <main
        className="min-h-dvh space-y-5 bg-[#f4f7f5] p-4"
        aria-busy="true"
        aria-label="Loading dashboard"
      >
        <div className="h-16 rounded-xl bg-white" />
        <div className="h-56 rounded-2xl bg-white" />
        {accessQuery.error && (
          <div role="alert">
            <p>The dashboard is temporarily unavailable.</p>
            <button className="min-h-11 underline" onClick={() => accessQuery.refetch()}>
              Retry
            </button>
            <button className="ml-4 min-h-11 underline" onClick={signOut}>
              Sign out
            </button>
          </div>
        )}
      </main>
    );
  if ((role === "staff" || role === "manager") && accessQuery.data.clockedInToday === false) {
    return (
      <StaffClockInGate
        passcode={passcode}
        username={currentUsername}
        onClockedIn={() => {
          accessQuery.refetch();
        }}
        onSignOut={signOut}
      />
    );
  }

  const awaitingApprovalOrdersCount = (query.data?.orders || []).filter(
    (o) =>
      o.paymentStatus === "submitted" ||
      (Boolean(o.paymentSubmittedAt) && o.paymentStatus !== "approved"),
  ).length;

  return (
    <div className="flex h-dvh w-full min-w-0 bg-[#f4f7f5] overflow-hidden text-[#0F3D24]">
      <PwaInstallPrompt />

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 transform bg-[#0F3D24] text-white transition-all duration-300 ease-in-out md:relative md:translate-x-0 flex shrink-0 flex-col shadow-xl ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } ${isSidebarCollapsed ? "w-20" : "w-64"}`}
      >
        {/* Logo Area */}
        <div className="flex h-20 items-center justify-between px-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 shrink-0 rounded-full shadow flex items-center justify-center overflow-hidden border border-white/10">
              <img src="/favicon.png" alt="Logo" className="w-full h-full object-cover scale-110" />
            </div>
            {!isSidebarCollapsed && (
              <div className="whitespace-nowrap">
                <h1 className="font-bold text-lg leading-tight">Dignity</h1>
                <p className="text-[10px] text-white/60 tracking-widest uppercase">Agro Farms</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden md:flex p-1 text-white/50 hover:text-white transition rounded-full hover:bg-white/10"
          >
            {isSidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-6 custom-scrollbar">
          {/* Quick Action: Place New Order (All Roles) */}
          <div>
            <button
              type="button"
              onClick={() => {
                setShowQuickOrderModal(true);
                setIsMobileMenuOpen(false);
              }}
              title="Place New Customer Order"
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-bold text-sm bg-[#3F8F3F] text-white hover:bg-[#347834] transition shadow-md whitespace-nowrap"
            >
              <Plus size={18} className="shrink-0" />
              {!isSidebarCollapsed && <span>New Order</span>}
            </button>
          </div>

          {/* Sales & CRM */}
          <div>
            {!isSidebarCollapsed && (
              <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#3F8F3F] mb-3 ml-2">
                Sales & CRM
              </h3>
            )}
            <ul className="space-y-1">
              <li>
                <button
                  onClick={() => {
                    setActiveTab("orders");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "orders" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <div className="flex items-center gap-3">
                    <FileText size={18} className="shrink-0" />
                    {!isSidebarCollapsed && (
                      <span>{role === "staff" ? "Customer Orders" : "Orders & Reports"}</span>
                    )}
                  </div>
                  {awaitingApprovalOrdersCount > 0 &&
                    (role === "owner" || role === "manager") &&
                    (!isSidebarCollapsed ? (
                      <span className="flex items-center gap-1 bg-red-500 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full animate-pulse shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                        {awaitingApprovalOrdersCount}
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#0F3D24] animate-pulse" />
                    ))}
                </button>
              </li>
              {(role === "owner" || role === "manager") && (
                <>
                  <li>
                    <button
                      onClick={() => {
                        setActiveTab("december");
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "december" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                    >
                      <Gift size={18} className="shrink-0" />
                      {!isSidebarCollapsed && <span>Dec Pre-Orders</span>}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => {
                        setActiveTab("clients");
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "clients" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                    >
                      <Users size={18} className="shrink-0" />
                      {!isSidebarCollapsed && <span>Order Clients</span>}
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => {
                        setActiveTab("contacts");
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "contacts" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                    >
                      <Contact size={18} className="shrink-0" />
                      {!isSidebarCollapsed && <span>Special Contacts</span>}
                    </button>
                  </li>
                </>
              )}
              <li>
                <button
                  onClick={() => {
                    setActiveTab("leads");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "leads" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <UserPlus size={18} className="shrink-0" />
                  {!isSidebarCollapsed && <span>Customer Leads</span>}
                </button>
              </li>
            </ul>
          </div>

          {/* Farm Operations */}
          <div>
            {!isSidebarCollapsed && (
              <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#3F8F3F] mb-3 ml-2">
                Farm Operations
              </h3>
            )}
            <ul className="space-y-1">
              <li>
                <button
                  onClick={() => {
                    setActiveTab("financials");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "financials" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <TrendingUp size={18} className="shrink-0" />
                  {!isSidebarCollapsed && (
                    <span>{isPrivilegedFinancialViewer ? "Batches & Finances" : "Record Expenses"}</span>
                  )}
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab("activities");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "activities" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <Activity size={18} className="shrink-0" />
                  {!isSidebarCollapsed && <span>Daily Activity</span>}
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab("approvals");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "approvals" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck size={18} className="shrink-0" />
                    {!isSidebarCollapsed && (
                      <span>{role === "owner" ? "Approvals" : "My Submissions"}</span>
                    )}
                  </div>
                  {role === "owner" &&
                    pendingApprovalsCount > 0 &&
                    (!isSidebarCollapsed ? (
                      <span className="flex items-center gap-1 bg-red-500 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full animate-pulse shadow-xs">
                        {pendingApprovalsCount}
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#0F3D24] animate-pulse" />
                    ))}
                  {role !== "owner" &&
                    myPendingOrRejectedCount > 0 &&
                    (!isSidebarCollapsed ? (
                      <span className="flex items-center gap-1 bg-amber-400 text-[#0F3D24] text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shadow-xs">
                        {myPendingOrRejectedCount}
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#0F3D24]" />
                    ))}
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab("tasks");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "tasks" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                >
                  <CheckCircle2 size={18} className="shrink-0" />
                  {!isSidebarCollapsed && (
                    <span>{role === "staff" ? "Staff Workspace" : "Staff Tasks"}</span>
                  )}
                </button>
              </li>
              {(role === "owner" || role === "manager") && (
                <li>
                  <button
                    onClick={() => {
                      setActiveTab("hr");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "hr" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                  >
                    <Users size={18} className="shrink-0" />
                    {!isSidebarCollapsed && <span>HR Management</span>}
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Tools & Support */}
          {role === "owner" && (
            <div>
              {!isSidebarCollapsed && (
                <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#3F8F3F] mb-3 ml-2">
                  Tools & Support
                </h3>
              )}
              <ul className="space-y-1">
                <li>
                  <button
                    onClick={() => {
                      setActiveTab("complaints");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "complaints" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                  >
                    <ShieldAlert size={18} className="shrink-0" />
                    {!isSidebarCollapsed && <span>Complaints</span>}
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setActiveTab("vouchers");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "vouchers" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                  >
                    <TicketPercent size={18} className="shrink-0" />
                    {!isSidebarCollapsed && <span>Discount Vouchers</span>}
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setActiveTab("flyers");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "flyers" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                  >
                    <Sparkles size={18} className="shrink-0" />
                    {!isSidebarCollapsed && <span>Social Flyers</span>}
                  </button>
                </li>
              </ul>
            </div>
          )}

          {/* Partnership & Investor Relations (Owner & Manager if not hidden) */}
          {(role === "owner" || (role === "manager" && !hidePartnersFromManager)) && (
            <div>
              {!isSidebarCollapsed && (
                <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#3F8F3F] mb-3 ml-2">
                  Partnership
                </h3>
              )}
              <ul className="space-y-1">
                <li>
                  <button
                    onClick={() => {
                      setActiveTab("partners");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === "partners" ? "bg-[#3F8F3F]/20 text-white border border-[#3F8F3F]/30 shadow-[0_0_15px_rgba(63,143,63,0.15)]" : "text-white/70 hover:bg-white/5"}`}
                  >
                    <Handshake size={18} className="shrink-0" />
                    {!isSidebarCollapsed && <span>For Partners</span>}
                  </button>
                </li>
              </ul>
            </div>
          )}
        </nav>

        {/* Bottom Profile / Logout */}
        <div className="border-t border-white/10 p-3 shrink-0">
          <div className="flex flex-col gap-2">
            <Link
              to="/admin/user-accounts"
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition text-white/80 hover:text-white"
            >
              <ShieldCheck size={18} className="shrink-0" />
              {!isSidebarCollapsed && (
                <span className="text-sm font-medium whitespace-nowrap">Settings & Roles</span>
              )}
            </Link>
            <button
              onClick={signOut}
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition text-white/80 hover:text-white w-full"
            >
              <LogOut size={18} className="shrink-0" />
              {!isSidebarCollapsed && (
                <span className="text-sm font-medium whitespace-nowrap">Sign Out</span>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
        {/* Top Header */}
        <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-2 py-2 border-b border-gray-200 bg-white/80 px-4 shadow-sm backdrop-blur-md md:px-8 sticky top-0 z-30">
          <div className="flex shrink-0 items-center gap-3">
            <button
              aria-label="Open navigation"
              onClick={() => setIsMobileMenuOpen(true)}
              className="mr-2 text-gray-500 hover:text-[#0F3D24] md:hidden"
            >
              <Menu size={24} />
            </button>
            <h2 className="text-lg font-bold text-gray-800 capitalize hidden lg:block">
              {activeTab === "partners"
                ? "For Partners"
                : activeTab === "financials" && !isPrivilegedFinancialViewer
                  ? "Record Expenses"
                  : `${activeTab.replace("-", " ")} Dashboard`}
            </h2>
          </div>

          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:gap-3">
            {(role === "staff" || role === "manager") && accessQuery.data?.clockInTime && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 sm:px-3 py-1 text-xs font-bold shadow-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                <span className="hidden sm:inline">Shift Active ·</span> Clocked in at{" "}
                {accessQuery.data.clockInTime.includes("T")
                  ? new Date(accessQuery.data.clockInTime).toLocaleTimeString("en-NG", {
                      timeZone: "Africa/Lagos",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : accessQuery.data.clockInTime}
              </span>
            )}
            {/* Top Plus (+) Button to Place Order for Owner, Manager & Staff */}
            <button
              type="button"
              onClick={() => setShowQuickOrderModal(true)}
              title="Place New Customer Order"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D24] px-3 sm:px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#165232] transition shadow-sm cursor-pointer"
            >
              <Plus size={15} className="stroke-[2.5]" />
              <span className="hidden xs:inline sm:inline">New Order</span>
            </button>
            {awaitingApprovalOrdersCount > 0 && (role === "owner" || role === "manager") && (
              <button
                onClick={() => {
                  setActiveTab("orders");
                  setFilter("awaiting");
                }}
                title={`${awaitingApprovalOrdersCount} order(s) awaiting payment approval`}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-300 px-2.5 sm:px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-100 transition shadow-xs cursor-pointer"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                </span>
                <span className="hidden sm:inline">Awaiting Approval:</span>
                <span className="sm:hidden">Approval:</span>
                <span className="bg-red-600 text-white rounded-full px-1.5 py-0.2 text-[10px] font-extrabold animate-pulse">
                  {awaitingApprovalOrdersCount}
                </span>
              </button>
            )}
            {role === "owner" && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotificationsMenu((v) => !v)}
                  data-notification-menu
                  aria-expanded={showNotificationsMenu}
                  title="Pending Approvals & Staff/Manager Notifications"
                  className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full border transition cursor-pointer ${
                    totalOwnerNotificationsCount > 0
                      ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                      : "bg-gray-100 border-transparent text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  <Bell
                    size={16}
                    className={totalOwnerNotificationsCount > 0 ? "animate-bounce" : ""}
                  />
                  {totalOwnerNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white shadow-xs">
                      {totalOwnerNotificationsCount}
                    </span>
                  )}
                </button>

                {showNotificationsMenu && (
                  <div
                    data-notification-menu
                    role="region"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-20 max-h-[calc(100dvh-6rem)] flex flex-col sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white shadow-2xl ring-1 ring-[#0F3D24]/15 z-50 overflow-hidden"
                  >
                    <div className="flex items-center justify-between bg-[#0F3D24] px-4 py-3 text-white">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider">
                          Approval Notifications
                        </h4>
                        <p className="text-[10px] text-white/75">
                          {totalOwnerNotificationsCount > 0
                            ? `${pendingApprovalsSummary?.managerCount ?? 0} Manager · ${pendingApprovalsSummary?.staffCount ?? 0} Staff${partnerPendingCount > 0 ? ` · ${partnerPendingCount} Partner` : ""}`
                            : "You are all caught up"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowNotificationsMenu(false)}
                        aria-label="Close notifications"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="min-h-0 max-h-[60dvh] sm:max-h-80 overflow-y-auto overscroll-contain divide-y divide-gray-100">
                      {totalOwnerNotificationsCount === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                          <CheckCircle2 size={22} className="mx-auto mb-1 text-emerald-600" />
                          No pending staff or manager entries right now.
                        </div>
                      ) : (
                        <>
                          {pendingApprovalsSummary &&
                            pendingApprovalsSummary.submitters.length > 0 && (
                              <div className="p-3 bg-[#F7F5F0]/70 flex flex-wrap gap-1.5">
                                {pendingApprovalsSummary.submitters.map((s) => (
                                  <button
                                    key={`${s.role}:${s.username}`}
                                    type="button"
                                    onClick={() => {
                                      setActiveTab("approvals");
                                      setShowNotificationsMenu(false);
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                      s.role === "manager"
                                        ? "bg-indigo-100 text-indigo-900"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    <span>{s.fullName}</span>
                                    <span className="uppercase opacity-75">
                                      ({s.role === "manager" ? "Mgr" : "Staff"}: {s.count})
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}

                          {pendingApprovalsSummary?.recentItems.map((item) => (
                            <button
                              key={`${item.targetType}-${item.id}`}
                              type="button"
                              onClick={() => {
                                setActiveTab("approvals");
                                setShowNotificationsMenu(false);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-amber-50/50 transition flex flex-col gap-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#0F3D24] truncate">
                                  {item.title}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                    item.submitterRole === "manager"
                                      ? "bg-indigo-100 text-indigo-800"
                                      : "bg-amber-100 text-amber-900"
                                  }`}
                                >
                                  {item.submitterRole === "manager" ? "Manager" : "Staff"}:{" "}
                                  {item.submitterName}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-gray-500">
                                <span className="truncate">{item.subtitle}</span>
                                <span className="shrink-0 ml-2">{item.date}</span>
                              </div>
                            </button>
                          ))}

                          {partnerPendingCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab("partners");
                                setShowNotificationsMenu(false);
                              }}
                              className="w-full text-left px-4 py-2.5 bg-indigo-50/50 hover:bg-indigo-100/50 transition text-xs font-bold text-indigo-900"
                            >
                              {partnerPendingCount} manager partner record(s) awaiting approval →
                              For Partners
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {pendingApprovalsCount > 0 && (
                      <div className="border-t bg-gray-50 p-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("approvals");
                            setShowNotificationsMenu(false);
                          }}
                          className="w-full min-h-11 rounded-full bg-[#0F3D24] py-2 text-xs font-bold text-white hover:bg-[#165232] transition"
                        >
                          Open Approvals Queue ({pendingApprovalsCount})
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {role !== "owner" && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotificationsMenu((v) => !v)}
                  data-notification-menu
                  aria-expanded={showNotificationsMenu}
                  title="Flagged & Submission Notifications"
                  className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full border transition cursor-pointer ${
                    myFlaggedItems.length > 0
                      ? "bg-orange-50 border-orange-300 text-orange-800 hover:bg-orange-100"
                      : myFlaggedOrRejectedItems.length > 0
                        ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                        : "bg-gray-100 border-transparent text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  <Bell size={16} className={myFlaggedItems.length > 0 ? "animate-bounce" : ""} />
                  {myFlaggedOrRejectedItems.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-extrabold text-white shadow-xs">
                      {myFlaggedOrRejectedItems.length}
                    </span>
                  )}
                </button>

                {showNotificationsMenu && (
                  <div
                    data-notification-menu
                    role="region"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-20 max-h-[calc(100dvh-6rem)] flex flex-col sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white shadow-2xl ring-1 ring-[#0F3D24]/15 z-50 overflow-hidden"
                  >
                    <div className="flex items-center justify-between bg-[#0F3D24] px-4 py-3 text-white">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider">
                          Submission Alerts
                        </h4>
                        <p className="text-[10px] text-white/75">
                          {myFlaggedItems.length > 0
                            ? `${myFlaggedItems.length} Flagged for Correction · ${myPendingOrRejectedCount} Total Open`
                            : myFlaggedOrRejectedItems.length > 0
                              ? `${myFlaggedOrRejectedItems.length} Rejected entry needs review`
                              : "No flagged or rejected entries"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowNotificationsMenu(false)}
                        aria-label="Close notifications"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="min-h-0 max-h-[60dvh] sm:max-h-80 overflow-y-auto overscroll-contain divide-y divide-gray-100">
                      {myFlaggedOrRejectedItems.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                          <CheckCircle2 size={22} className="mx-auto mb-1 text-emerald-600" />
                          No flagged or rejected submissions right now.
                        </div>
                      ) : (
                        myFlaggedOrRejectedItems.map((item) => (
                          <div
                            key={`${item.targetType}-${item.id}`}
                            className={`px-4 py-3 flex flex-col gap-1.5 ${
                              item.approvalStatus === "flagged"
                                ? "bg-orange-50/60"
                                : "bg-rose-50/30"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#0F3D24] truncate">
                                {item.title}
                                {item.amount !== null ? ` · ₦${item.amount.toLocaleString()}` : ""}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                  item.approvalStatus === "flagged"
                                    ? "bg-orange-100 text-orange-900"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {item.approvalStatus === "flagged" ? "Flagged" : "Rejected"}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-600 truncate">
                              {item.subtitle} · {item.date}
                            </div>
                            {item.rejectionReason && (
                              <div className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-orange-950 ring-1 ring-orange-200/70">
                                Owner Note: {item.rejectionReason}
                              </div>
                            )}
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => openQuickEditSubmission(item)}
                                className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-3 py-1 text-[10px] font-bold text-white hover:bg-orange-700 transition"
                              >
                                <Pencil size={10} /> Fix &amp; Resubmit
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-t bg-gray-50 p-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("approvals");
                          setShowNotificationsMenu(false);
                        }}
                        className="w-full min-h-11 rounded-full bg-[#0F3D24] py-2 text-xs font-bold text-white hover:bg-[#165232] transition"
                      >
                        Open My Submissions ({myPendingOrRejectedCount})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200 transition"
            >
              <Home size={14} /> <span className="hidden sm:inline">Back to Website</span>
            </Link>
            <button
              onClick={async () => {
                setManualRefreshing(true);
                try {
                  await query.refetch();
                } finally {
                  setManualRefreshing(false);
                }
              }}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition shadow-sm"
            >
              <RefreshCw
                size={14}
                className={manualRefreshing ? "animate-spin text-[#3F8F3F]" : ""}
              />
            </button>
            <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3F8F3F] font-bold text-white shadow-sm">
                {currentUsername.charAt(0).toUpperCase()}
              </div>
              <div className="hidden flex-col xl:flex">
                <span className="text-xs font-bold leading-tight text-gray-800">
                  {currentUsername}
                </span>
                <span className="text-[10px] font-medium text-gray-500">
                  {query.data?.role || "Admin"}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <div className="min-w-0 w-full flex-1 p-4 md:p-8">
          {(() => {
            const unprocessedOrders = (query.data?.orders || []).filter(
              (o) =>
                (!o.status || o.status === "received") &&
                (o.paymentStatus === "pending" ||
                  o.paymentStatus === "submitted" ||
                  !o.paymentStatus),
            );
            if (unprocessedOrders.length === 0 || role === "staff") return null;
            return (
              <div className="mb-6">
                <UnprocessedOrdersBanner
                  unprocessedOrders={unprocessedOrders}
                  role={role}
                  onViewOrders={() => {
                    setActiveTab("orders");
                    setFilter("all");
                    setStatusFilter("");
                    setApplied({
                      from: "",
                      to: "",
                      status: "",
                      paymentStatus: "",
                      zone: "",
                      search: "",
                    });
                  }}
                />
              </div>
            );
          })()}

          {role === "owner" && totalOwnerNotificationsCount > 0 && activeTab !== "approvals" && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-amber-950">
                <ShieldAlert size={18} className="text-amber-600 shrink-0" />
                <span>
                  <strong>{pendingApprovalsCount}</strong> pending record(s) awaiting your approval
                  {pendingApprovalsSummary &&
                    (pendingApprovalsSummary.managerCount > 0 ||
                      pendingApprovalsSummary.staffCount > 0) && (
                      <>
                        {" "}
                        ({pendingApprovalsSummary.managerCount} from Managers,{" "}
                        {pendingApprovalsSummary.staffCount} from Staff)
                      </>
                    )}
                  {partnerPendingCount > 0 ? ` + ${partnerPendingCount} Partner log(s)` : ""}.
                </span>
                {pendingApprovalsSummary?.submitters.map((s) => (
                  <span
                    key={`${s.role}:${s.username}`}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      s.role === "manager"
                        ? "bg-indigo-100 text-indigo-900"
                        : "bg-amber-200/80 text-amber-950"
                    }`}
                  >
                    {s.fullName} ({s.role === "manager" ? "Manager" : "Staff"} · {s.count})
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {partnerPendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("partners")}
                    className="rounded-full bg-indigo-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-800 transition cursor-pointer"
                  >
                    Partner Queue →
                  </button>
                )}
                {pendingApprovalsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("approvals")}
                    className="rounded-full bg-[#0F3D24] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#165232] transition cursor-pointer"
                  >
                    Review Approvals →
                  </button>
                )}
              </div>
            </div>
          )}

          {role !== "owner" && myFlaggedItems.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-orange-950">
                <Flag size={18} className="text-orange-600 shrink-0" />
                <span>
                  <strong>{myFlaggedItems.length}</strong> entry/entries flagged by the Farm Owner
                  for typo or record correction.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQuickEditSubmission(myFlaggedItems[0])}
                  className="rounded-full bg-orange-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-orange-700 transition cursor-pointer"
                >
                  Review &amp; Fix Entry →
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("approvals")}
                  className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-orange-900 ring-1 ring-orange-300 hover:bg-orange-100 transition cursor-pointer"
                >
                  View All Submissions ({myPendingOrRejectedCount})
                </button>
              </div>
            </div>
          )}

          {query.isLoading ? (
            <div className="flex items-center justify-center h-64">
              <p className="text-center text-[#0F3D24]/60 font-medium">Loading data…</p>
            </div>
          ) : query.data ? (
            (() => {
              const allOrders = query.data.orders;
              const reasonOptions = Array.from(
                new Set(allOrders.map((o) => (o.cancelReason ?? "").trim()).filter(Boolean)),
              ).sort();
              const scoped = reasonFilter
                ? allOrders.filter((o) => (o.cancelReason ?? "").trim() === reasonFilter)
                : allOrders;
              return (
                <>
                  {activeTab === "orders" ? (
                    <>
                      {role === "owner" && <OfferingEditor passcode={passcode} />}
                      <ReportsPanel
                        orders={scoped}
                        batches={batchesQuery.data || []}
                        role={role}
                        from={from}
                        setFrom={setFrom}
                        to={to}
                        setTo={setTo}
                        statusFilter={statusFilter}
                        setStatusFilter={setStatusFilter}
                        payFilter={payFilter}
                        setPayFilter={setPayFilter}
                        zoneFilter={zoneFilter}
                        setZoneFilter={setZoneFilter}
                        search={search}
                        setSearch={setSearch}
                        reasonFilter={reasonFilter}
                        setReasonFilter={setReasonFilter}
                        reasonOptions={reasonOptions}
                        onApply={applyFilters}
                        onReset={resetFilters}
                        onQuickRange={setRange}
                      />
                      <div className="mb-4 flex flex-wrap gap-2">
                        <FilterBtn
                          active={filter === "all"}
                          onClick={() => setFilter("all")}
                          count={scoped.length}
                        >
                          All orders
                        </FilterBtn>
                        <FilterBtn
                          active={filter === "awaiting"}
                          onClick={() => setFilter("awaiting")}
                          count={
                            scoped.filter(
                              (o) =>
                                o.paymentStatus === "submitted" ||
                                (Boolean(o.paymentSubmittedAt) && o.paymentStatus !== "approved"),
                            ).length
                          }
                          isAlert
                        >
                          Awaiting payment approval
                        </FilterBtn>
                        <FilterBtn
                          active={filter === "not_completed"}
                          onClick={() => setFilter("not_completed")}
                          count={scoped.filter(isNotCompleted).length}
                        >
                          Not completed
                        </FilterBtn>
                        <FilterBtn
                          active={filter === "cancelled_customer"}
                          onClick={() => setFilter("cancelled_customer")}
                          count={
                            scoped.filter(
                              (o) => o.status === "cancelled" && o.cancelledBy === "customer",
                            ).length
                          }
                        >
                          Cancelled by customer
                        </FilterBtn>
                        <FilterBtn
                          active={filter === "cancelled_admin"}
                          onClick={() => setFilter("cancelled_admin")}
                          count={
                            scoped.filter(
                              (o) => o.status === "cancelled" && o.cancelledBy !== "customer",
                            ).length
                          }
                        >
                          Cancelled by farm
                        </FilterBtn>
                      </div>
                      <div className="mt-4">
                        {(() => {
                          const all = scoped;
                          const filtered =
                            filter === "awaiting"
                              ? all.filter(
                                  (o) =>
                                    o.paymentStatus === "submitted" ||
                                    (Boolean(o.paymentSubmittedAt) &&
                                      o.paymentStatus !== "approved"),
                                )
                              : filter === "cancelled_customer"
                                ? all.filter(
                                    (o) => o.status === "cancelled" && o.cancelledBy === "customer",
                                  )
                                : filter === "cancelled_admin"
                                  ? all.filter(
                                      (o) =>
                                        o.status === "cancelled" && o.cancelledBy !== "customer",
                                    )
                                  : filter === "not_completed"
                                    ? all.filter(isNotCompleted)
                                    : all;
                          return (
                            <OrganizedOrdersList
                              orders={filtered}
                              passcode={passcode}
                              role={role}
                              batches={batchesQuery.data || []}
                              onSaved={() => query.refetch()}
                              onOpenSmsModal={(order) => setOrderSmsTarget(order)}
                              onResetFilters={resetFilters}
                            />
                          );
                        })()}
                      </div>
                    </>
                  ) : activeTab === "financials" ? (
                    <BatchFinancialsPanel
                      passcode={passcode}
                      role={role}
                      canViewFinancials={accessQuery.data?.canViewFinancials ?? false}
                      username={currentUsername}
                      onNavigateToContacts={() => setActiveTab("contacts")}
                      pendingApprovalsCount={pendingApprovalsCount}
                      onNavigateToApprovals={() => setActiveTab("approvals")}
                    />
                  ) : activeTab === "activities" ? (
                    <DailyActivitiesPanel
                      passcode={passcode}
                      role={role}
                      username={currentUsername}
                      pendingApprovalsCount={pendingApprovalsCount}
                      onNavigateToApprovals={() => setActiveTab("approvals")}
                    />
                  ) : activeTab === "approvals" ? (
                    <PendingApprovalsPanel
                      passcode={passcode!}
                      role={role}
                      username={currentUsername}
                    />
                  ) : activeTab === "clients" ? (
                    <ClientCrmPanel passcode={passcode} />
                  ) : activeTab === "leads" ? (
                    <LeadCrmPanel passcode={passcode} role={role} />
                  ) : activeTab === "contacts" && (role === "owner" || role === "manager") ? (
                    <SpecialContactsPanel
                      passcode={passcode!}
                      role={role}
                      batches={batchesQuery.data || []}
                    />
                  ) : activeTab === "vouchers" ? (
                    <VoucherPanel passcode={passcode} />
                  ) : activeTab === "december" ? (
                    <DecemberPreorderPanel passcode={passcode} />
                  ) : activeTab === "hr" && (role === "owner" || role === "manager") ? (
                    <HrManagementPanel passcode={passcode} role={role} />
                  ) : activeTab === "flyers" ? (
                    <div className="space-y-6">
                      <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-[#0F3D24]/10 space-y-4">
                        <Sparkles size={40} className="mx-auto text-[#3F8F3F]" />
                        <h3 className="text-xl font-extrabold text-[#0F3D24]">
                          Digital Promotion & Order Flyers
                        </h3>
                        <p className="text-xs text-[#0F3D24]/70 max-w-md mx-auto">
                          Generate branded promotional posters for Christmas specials or single
                          order verification graphics to post on WhatsApp and social media.
                        </p>
                        <button
                          onClick={() => {
                            setSelectedFlyerOrder(null);
                            setShowFlyerModal(true);
                          }}
                          className="rounded-full bg-[#0F3D24] px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-[#134a2c] transition"
                        >
                          Open Digital Flyer Generator
                        </button>
                      </div>

                      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/10">
                        <h4 className="text-lg font-bold text-[#0F3D24] mb-4">
                          Verified Customer Orders
                        </h4>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {allOrders
                            .filter((o) => o.status !== "cancelled")
                            .slice(0, 12)
                            .map((order) => (
                              <div
                                key={order.id}
                                className="rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/5 flex flex-col justify-between gap-4"
                              >
                                <div>
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-xs font-bold text-[#3F8F3F]">
                                      {order.orderCode}
                                    </span>
                                    <span className="text-[10px] font-semibold text-[#0F3D24]/60">
                                      {new Date(order.createdAt).toLocaleDateString()}
                                    </span>
                                  </div>
                                  <p className="mt-2 text-sm font-bold text-[#0F3D24]">
                                    {order.customerName}
                                  </p>
                                  <p className="text-xs text-[#0F3D24]/70">
                                    {order.items
                                      .map((i: any) => `${i.product} × ${i.qty}`)
                                      .join(", ")}
                                  </p>
                                </div>
                                <button
                                  onClick={() => {
                                    setSelectedFlyerOrder({
                                      orderCode: order.orderCode,
                                      customerName: order.customerName,
                                      location:
                                        order.address ||
                                        (order.deliveryZone === "owerri"
                                          ? "Owerri"
                                          : "Outside Owerri"),
                                      itemsText: order.items
                                        .map((i: any) => `${i.product} × ${i.qty}`)
                                        .join(", "),
                                      totalAmount: order.total || 0,
                                      paymentStatus: order.paymentStatus || "pending",
                                      phone: order.phone,
                                      orderDate: new Date(order.createdAt).toLocaleDateString(),
                                    });
                                    setShowFlyerModal(true);
                                  }}
                                  className="w-full flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/15 hover:bg-[#3F8F3F] hover:text-white hover:ring-transparent transition"
                                >
                                  <Sparkles size={14} /> Create Social Proof Flyer
                                </button>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  ) : activeTab === "tasks" ? (
                    <StaffTasksPanel
                      passcode={passcode!}
                      role={query.data.role}
                      username={currentUsername}
                    />
                  ) : activeTab === "complaints" ? (
                    <ComplaintsDashboardPanel passcode={passcode!} />
                  ) : activeTab === "partners" &&
                    (role === "owner" || (role === "manager" && !hidePartnersFromManager)) ? (
                    <PartnersManagementPanel passcode={passcode!} role={role} />
                  ) : null}
                </>
              );
            })()
          ) : null}
        </div>

        {showFlyerModal && (
          <FlyerGeneratorModal
            isOpen={showFlyerModal}
            onClose={() => {
              setShowFlyerModal(false);
              setSelectedFlyerOrder(null);
            }}
            initialOrderData={selectedFlyerOrder}
          />
        )}

        {/* Quick Order Modal for Owner, Manager & Staff */}
        <AdminQuickOrderModal
          open={showQuickOrderModal}
          onClose={() => setShowQuickOrderModal(false)}
          role={role}
          username={currentUsername}
          onOrderCreated={() => query.refetch()}
        />

        {/* Orders Tab SMS & WhatsApp Reminder Modal */}
        {orderSmsTarget && (
          <ReminderModal
            isOpen={Boolean(orderSmsTarget)}
            onClose={() => setOrderSmsTarget(null)}
            targetType="order"
            recipientName={orderSmsTarget.customerName}
            recipientPhone={orderSmsTarget.phone}
            orderCode={orderSmsTarget.orderCode}
            totalAmount={orderSmsTarget.total}
            amountPaid={orderSmsTarget.paymentStatus === "approved" ? orderSmsTarget.total : 0}
            balance={orderSmsTarget.paymentStatus === "approved" ? 0 : orderSmsTarget.total}
          />
        )}

        {/* Real-time Incoming Order Glowing Pop-Up Modal */}
        {newOrderPopupAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md animate-in fade-in duration-300">
            <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl ring-4 ring-emerald-500/80">
              {/* Header */}
              <div className="bg-gradient-to-r from-[#0F3D24] to-[#1a5d38] p-6 text-white text-center relative">
                <button
                  onClick={() => setNewOrderPopupAlert(null)}
                  className="absolute top-4 right-4 text-white/70 hover:text-white"
                >
                  <X size={20} />
                </button>
                <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg ring-4 ring-emerald-300 animate-pulse">
                  <Bell size={28} />
                </div>
                <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                  JUST IN · NEW ORDER RECEIVED
                </span>
                <h3 className="mt-2 text-2xl font-black tracking-tight text-white">
                  Order #{newOrderPopupAlert.orderCode}
                </h3>
                <p className="text-xs text-white/80">
                  Placed by{" "}
                  <span className="font-bold text-emerald-300">
                    {newOrderPopupAlert.customerName}
                  </span>
                </p>
              </div>

              {/* Body Details */}
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#F7F5F0] p-4 text-xs">
                  <div>
                    <span className="font-bold uppercase tracking-wider text-gray-500 text-[10px]">
                      Customer Phone
                    </span>
                    <p className="font-mono font-bold text-[#0F3D24] text-sm">
                      {newOrderPopupAlert.phone}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold uppercase tracking-wider text-gray-500 text-[10px]">
                      {role === "owner" ? "Total Order Amount" : "Order Quantity"}
                    </span>
                    <p className="font-black text-emerald-700 text-base">
                      {role === "owner"
                        ? `₦${newOrderPopupAlert.total.toLocaleString()}`
                        : `${newOrderPopupAlert.items.reduce((s, i) => s + i.qty, 0)} unit(s)`}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold uppercase tracking-wider text-gray-500 text-[10px]">
                      Delivery Zone
                    </span>
                    <p className="font-semibold text-gray-800">
                      {newOrderPopupAlert.deliveryZone || "Standard Delivery"}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold uppercase tracking-wider text-gray-500 text-[10px]">
                      Payment Status
                    </span>
                    <p className="font-bold uppercase text-amber-700">
                      {newOrderPopupAlert.paymentStatus}
                    </p>
                  </div>
                </div>

                {/* Item list */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F3D24]/70 mb-2">
                    Ordered Items ({newOrderPopupAlert.items.length})
                  </h4>
                  <div className="max-h-36 overflow-y-auto divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50/50 p-2 text-xs">
                    {newOrderPopupAlert.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between py-1.5 font-medium">
                        <span>
                          {it.product} × {it.qty}
                        </span>
                        <span className="font-bold text-[#0F3D24]">
                          ₦{(it.unitPrice * it.qty).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => {
                      setNewOrderPopupAlert(null);
                      setActiveTab("orders");
                      setApplied((prev) => ({ ...prev, search: newOrderPopupAlert.orderCode }));
                    }}
                    className="flex-1 rounded-full bg-[#0F3D24] py-3 text-xs font-bold text-white shadow-md hover:bg-[#134a2c] transition text-center"
                  >
                    Review Order Details
                  </button>
                  <button
                    onClick={() => setNewOrderPopupAlert(null)}
                    className="rounded-full bg-gray-100 px-5 py-3 text-xs font-semibold text-gray-700 hover:bg-gray-200 transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Owner Pending Approvals Arrival Notification Modal */}
        {role === "owner" && showOwnerArrivalModal && totalOwnerNotificationsCount > 0 && (
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden border border-amber-200 animate-in zoom-in-95 duration-200">
              <div className="bg-[#0F3D24] px-6 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-[#0F3D24]">
                    <Bell size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold">
                      Pending Entries Awaiting Your Approval
                    </h3>
                    <p className="text-[11px] text-white/75">
                      {pendingApprovalsSummary?.managerCount ?? 0} from Managers ·{" "}
                      {pendingApprovalsSummary?.staffCount ?? 0} from Staff
                      {partnerPendingCount > 0 ? ` · ${partnerPendingCount} Partner entries` : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOwnerArrivalModal(false)}
                  aria-label="Close notifications"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {pendingApprovalsSummary && pendingApprovalsSummary.submitters.length > 0 && (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Submitted By:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pendingApprovalsSummary.submitters.map((s) => (
                        <span
                          key={`${s.role}:${s.username}`}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            s.role === "manager"
                              ? "bg-indigo-100 text-indigo-900"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          <span>{s.fullName}</span>
                          <span className="rounded-full bg-white/70 px-1.5 py-0.2 text-[10px] uppercase">
                            {s.role === "manager" ? "Manager" : "Staff"} · {s.count}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {pendingApprovalsSummary && pendingApprovalsSummary.recentItems.length > 0 && (
                  <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 rounded-2xl border border-slate-200 bg-[#F7F5F0]/50">
                    {pendingApprovalsSummary.recentItems.slice(0, 6).map((item) => (
                      <div
                        key={`${item.targetType}-${item.id}`}
                        className="p-3 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F3D24] truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-600 truncate">{item.subtitle}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                              item.submitterRole === "manager"
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {item.submitterRole === "manager" ? "Manager" : "Staff"}:{" "}
                            {item.submitterName}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">{item.date}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {pendingApprovalsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOwnerArrivalModal(false);
                        setActiveTab("approvals");
                      }}
                      className="flex-1 rounded-full bg-[#0F3D24] py-2.5 px-4 text-xs font-bold text-white hover:bg-[#165232] transition"
                    >
                      Review &amp; Approve Entries ({pendingApprovalsCount})
                    </button>
                  )}
                  {partnerPendingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOwnerArrivalModal(false);
                        setActiveTab("partners");
                      }}
                      className="rounded-full bg-indigo-700 py-2.5 px-4 text-xs font-bold text-white hover:bg-indigo-800 transition"
                    >
                      Partner Queue ({partnerPendingCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowOwnerArrivalModal(false)}
                    className="rounded-full bg-gray-100 py-2.5 px-4 text-xs font-semibold text-gray-700 hover:bg-gray-200 transition"
                  >
                    Later
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Manager / Staff Arrival Alert: Flagged Entries Requiring Typo Fix */}
        {showStaffArrivalModal && role !== "owner" && myFlaggedItems.length > 0 && (
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl border border-orange-200">
              <div className="bg-orange-600 px-6 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Flag size={20} className="text-white" />
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider">
                      Owner Action Request
                    </h3>
                    <p className="text-xs text-white/85">
                      {myFlaggedItems.length} submission(s) flagged for review &amp; typo correction
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStaffArrivalModal(false)}
                  className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="max-h-60 overflow-y-auto divide-y divide-orange-100 rounded-2xl border border-orange-200 bg-orange-50/40">
                  {myFlaggedItems.slice(0, 6).map((item) => (
                    <div
                      key={`${item.targetType}-${item.id}`}
                      className="p-3 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F3D24]">
                          {item.title}
                          {item.amount !== null ? ` · ₦${item.amount.toLocaleString()}` : ""}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {item.subtitle} · {item.date}
                        </div>
                        {item.rejectionReason && (
                          <div className="mt-1 rounded-lg bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-950">
                            Owner Note: {item.rejectionReason}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openQuickEditSubmission(item)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-orange-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-orange-700 transition"
                      >
                        <Pencil size={11} /> Edit &amp; Fix
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowStaffArrivalModal(false);
                      setActiveTab("approvals");
                    }}
                    className="flex-1 rounded-full bg-[#0F3D24] py-2.5 px-4 text-xs font-bold text-white hover:bg-[#165232] transition"
                  >
                    Open My Submissions ({myPendingOrRejectedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStaffArrivalModal(false)}
                    className="rounded-full bg-gray-100 py-2.5 px-4 text-xs font-semibold text-gray-700 hover:bg-gray-200 transition"
                  >
                    Later
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {quickEditFin && passcode && (
          <FinancialEditModal
            passcode={passcode}
            role={role}
            record={quickEditFin}
            batches={batchesQuery.data || []}
            onClose={() => setQuickEditFin(null)}
          />
        )}

        {quickEditAct && passcode && (
          <ActivityEditModal
            passcode={passcode}
            role={role}
            activity={quickEditAct}
            batches={batchesQuery.data || []}
            onClose={() => setQuickEditAct(null)}
          />
        )}

        {quickEditDailyLog && passcode && (
          <DailyLogModal
            passcode={passcode}
            role={role}
            username={currentUsername}
            batches={batchesQuery.data || []}
            defaultBatchId={quickEditDailyLog.batchId}
            initialDate={quickEditDailyLog.date}
            onClose={() => setQuickEditDailyLog(null)}
            onSaved={() => setQuickEditDailyLog(null)}
          />
        )}

        {/* Staff Pending Tasks Notification on load */}
        {query.data?.role !== "owner" && currentUsername && passcode && (
          <PendingTasksModal passcode={passcode} username={currentUsername} />
        )}
      </div>
    </div>
  );
}

function AdminTab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-center text-xs font-semibold transition shrink-0 whitespace-nowrap snap-start ${
        active
          ? "bg-[#0F3D24] text-white shadow-sm ring-1 ring-[#0F3D24]"
          : "bg-white text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-[#F7F5F0]"
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

function ClientCrmPanel({ passcode }: { passcode: string }) {
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const listFn = useServerFn(adminListClients);
  const query = useQuery({
    queryKey: ["admin-clients", passcode, appliedSearch],
    queryFn: () => listFn({ data: { passcode, search: appliedSearch || null } }),
    retry: 1,
    placeholderData: (previousData) => previousData,
  });
  const clients = query.data?.clients ?? [];

  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#3F8F3F]">
            <Users size={18} />
            <span className="text-xs font-semibold uppercase tracking-widest">Client CRM</span>
          </div>
          <h2 className="mt-2 text-2xl font-semibold text-[#0F3D24]">Clients and order history</h2>
          <p className="mt-1 max-w-2xl text-sm text-[#0F3D24]/65">
            Review repeat customers, approved payments, order value, and the latest delivery status
            in one place.
          </p>
        </div>
        <div className="rounded-2xl bg-[#F7F5F0] px-4 py-3 text-right ring-1 ring-[#0F3D24]/5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-[#0F3D24]/55">
            Clients found
          </div>
          <div className="mt-1 text-xl font-semibold text-[#0F3D24]">{clients.length}</div>
        </div>
      </div>

      <form
        className="mt-6 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setAppliedSearch(search.trim());
          setSelectedKey(null);
        }}
      >
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search client name, phone or address"
          className="min-w-0 flex-1 rounded-xl border border-[#0F3D24]/15 px-4 py-3 text-sm outline-none focus:border-[#3F8F3F]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F3D24] px-5 py-3 text-sm font-semibold text-white hover:bg-[#134a2c]"
        >
          <Search size={15} /> Search clients
        </button>
      </form>

      {query.isLoading ? (
        <p className="py-10 text-center text-sm text-[#0F3D24]/60">Loading client records...</p>
      ) : query.error ? (
        <p className="py-10 text-center text-sm text-red-600">
          {query.error instanceof Error ? query.error.message : "Could not load client records."}
        </p>
      ) : clients.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#0F3D24]/60">
          No client records match this search.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-[#0F3D24]/10">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase tracking-widest text-[#0F3D24]/60">
              <tr>
                <th className="px-4 py-3 font-semibold">Client</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 font-semibold">Amount paid</th>
                <th className="px-4 py-3 font-semibold">Total ordered</th>
                <th className="px-4 py-3 font-semibold">Latest order</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F3D24]/10">
              {clients.map((client) => {
                const expanded = selectedKey === client.key;
                return (
                  <tr key={client.key} className="align-top">
                    <td colSpan={6} className="p-0">
                      <button
                        type="button"
                        onClick={() => setSelectedKey(expanded ? null : client.key)}
                        className="grid w-full grid-cols-[minmax(220px,1.6fr)_0.7fr_1fr_1fr_1fr_1fr] gap-0 text-left hover:bg-[#F7F5F0]/70"
                        aria-expanded={expanded}
                      >
                        <span className="px-4 py-4">
                          <span className="block font-semibold text-[#0F3D24]">
                            {client.customerName}
                          </span>
                          <span className="mt-1 block text-xs text-[#0F3D24]/60">
                            {client.phone}
                          </span>
                        </span>
                        <span className="px-4 py-4 text-[#0F3D24]">
                          {client.totalOrders}
                          <span className="block text-[10px] text-[#0F3D24]/55">
                            {client.approvedOrders} paid
                          </span>
                        </span>
                        <span className="px-4 py-4 font-semibold text-[#0F3D24]">
                          {naira(client.amountPaid)}
                        </span>
                        <span className="px-4 py-4 text-[#0F3D24]">
                          {naira(client.amountOrdered)}
                        </span>
                        <span className="px-4 py-4 text-xs text-[#0F3D24]/70">
                          <span className="font-mono font-semibold text-[#3F8F3F]">
                            {client.lastOrderCode}
                          </span>
                          <span className="mt-1 block">
                            {new Date(client.lastOrderAt).toLocaleDateString()}
                          </span>
                        </span>
                        <span className="px-4 py-4 text-xs font-semibold text-[#0F3D24]">
                          {STATUS_LABEL[client.lastStatus]}
                        </span>
                      </button>
                      {expanded && <ClientDetails client={client} passcode={passcode} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ClientDetails({ client, passcode }: { client: ClientRecord; passcode: string }) {
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);

  return (
    <div className="border-t border-[#0F3D24]/10 bg-[#F7F5F0]/65 px-4 py-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="grid gap-3 sm:grid-cols-3 flex-1">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#0F3D24]/55">
              Phone
            </div>
            <a href={`tel:${client.phone}`} className="mt-1 block font-semibold text-[#3F8F3F]">
              {client.phone}
            </a>
          </div>
          <div className="sm:col-span-2">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#0F3D24]/55">
              Latest address
            </div>
            <div className="mt-1 font-semibold text-[#0F3D24]">{client.address}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowFollowUpModal(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1ebf59] transition"
        >
          <MessageCircle size={14} /> Send WhatsApp Follow-Up
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-[#0F3D24]/10">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-[#0F3D24]/10 text-[10px] uppercase tracking-widest text-[#0F3D24]/55">
            <tr>
              <th className="px-3 py-2">Order</th>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Discount</th>
              <th className="px-3 py-2">Payment</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0F3D24]/10">
            {client.orders.map((order) => (
              <tr key={order.orderCode}>
                <td className="px-3 py-3 font-mono font-semibold text-[#3F8F3F]">
                  {order.orderCode}
                </td>
                <td className="px-3 py-3 text-[#0F3D24]/70">
                  {new Date(order.createdAt).toLocaleDateString()}
                </td>
                <td className="px-3 py-3 font-semibold text-[#0F3D24]">{naira(order.total)}</td>
                <td className="px-3 py-3 text-[#0F3D24]/70">
                  {order.discountAmount
                    ? `${naira(order.discountAmount)}${order.voucherCode ? ` · ${order.voucherCode}` : ""}`
                    : "None"}
                </td>
                <td className="px-3 py-3 capitalize text-[#0F3D24]/70">{order.paymentStatus}</td>
                <td className="px-3 py-3 font-semibold text-[#0F3D24]">
                  {STATUS_LABEL[order.status]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showFollowUpModal && (
        <ClientFollowUpModal
          client={client}
          passcode={passcode}
          onClose={() => setShowFollowUpModal(false)}
        />
      )}
    </div>
  );
}

function ClientFollowUpModal({
  client,
  passcode,
  onClose,
}: {
  client: ClientRecord;
  passcode: string;
  onClose: () => void;
}) {
  const logCommFn = useServerFn(adminEnsureLeadAndLogComm);
  const [templateKey, setTemplateKey] = useState("balance_reminder");
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const first = client.customerName.split(" ")[0];
    const totalBal = client.amountOrdered - client.amountPaid;
    if (templateKey === "balance_reminder") {
      setMessageText(
        `Hi ${first}, friendly update from Dignity Agro Farms regarding your order/reservation (${client.lastOrderCode}).\nTotal Amount: ₦${client.amountOrdered.toLocaleString()}\nAmount Paid: ₦${client.amountPaid.toLocaleString()}\nBalance Outstanding: ₦${totalBal.toLocaleString()}\n\nOrder Policy: https://dignityagrofarms.com/order-policy\n\nThank you for choosing Dignity Agro Farms!`,
      );
    } else if (templateKey === "delivery_check") {
      setMessageText(
        `Hi ${first}, update regarding your order (${client.lastOrderCode}) with Dignity Agro Farms: we are preparing your farm-fresh produce! Please let us know if you have specific delivery time preferences.`,
      );
    } else if (templateKey === "holiday_promo") {
      setMessageText(
        `Hi ${first}, Christmas & Holiday poultry pre-orders are currently active at Dignity Agro Farms! Reserve farm-fresh broilers and eggs early: https://dignityagrofarms.com/december-preorder`,
      );
    }
  }, [templateKey, client]);

  const handleSendAndLog = async () => {
    setSending(true);
    try {
      await logCommFn({
        data: {
          passcode,
          fullName: client.customerName,
          phone: client.phone,
          location: client.address,
          activityType: "WhatsApp Follow-Up",
          messageSummary: templateKey.replace(/_/g, " ").toUpperCase(),
          content: messageText,
        },
      });

      const cleanP = client.phone.replace(/\D+/g, "");
      const waPhone = cleanP.startsWith("0") ? "234" + cleanP.slice(1) : cleanP;
      window.open(
        `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`,
        "_blank",
        "noopener,noreferrer",
      );
      onClose();
    } catch (err: any) {
      alert("Error logging communication: " + (err?.message || String(err)));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col text-left">
        {/* Header */}
        <div className="bg-[#0F3D24] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="text-[#25D366]" />
            <h3 className="font-bold text-sm">Send WhatsApp Follow-Up</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-[#F7F5F0] p-3 rounded-2xl">
            <span className="block font-semibold text-[#0F3D24]">{client.customerName}</span>
            <span className="text-[11px] text-slate-600 font-mono">{client.phone}</span>
          </div>

          <div>
            <label className="block font-bold text-[#0F3D24] mb-1">
              Select Follow-Up Message Template
            </label>
            <select
              value={templateKey}
              onChange={(e) => setTemplateKey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F3D24] outline-none focus:border-[#3F8F3F]"
            >
              <option value="balance_reminder">Balance Payment & Pre-Order Reminder</option>
              <option value="delivery_check">Delivery Readiness & Location Check</option>
              <option value="holiday_promo">Holiday Special & Christmas Pre-Order Promotion</option>
              <option value="custom">Custom Message</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#0F3D24] mb-1">
              Message Content (Editable)
            </label>
            <textarea
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 outline-none focus:border-[#3F8F3F] leading-relaxed"
            />
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-full bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={handleSendAndLog}
            disabled={sending || !messageText.trim()}
            className="rounded-full bg-[#25D366] px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#1ebf59] disabled:opacity-50 transition flex items-center gap-1.5"
          >
            {sending ? <Loader2 size={13} className="animate-spin" /> : <MessageCircle size={13} />}
            <span>Open WhatsApp & Log CRM Activity</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function VoucherPanel({ passcode }: { passcode: string }) {
  const [form, setForm] = useState({
    code: "",
    displayName: "",
    discountType: "percent" as AdminVoucher["discountType"],
    discountValue: "",
    recipientName: "",
    recipientPhone: "",
    note: "",
    expiresAt: "",
    maxUses: "",
  });
  const [editingVoucher, setEditingVoucher] = useState<AdminVoucher | null>(null);
  const [expandedVoucher, setExpandedVoucher] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const listFn = useServerFn(adminListVouchers);
  const createFn = useServerFn(adminCreateVoucher);
  const toggleFn = useServerFn(adminToggleVoucher);
  const updateFn = useServerFn(adminUpdateVoucher);
  const deleteFn = useServerFn(adminDeleteVoucher);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-vouchers", passcode],
    queryFn: () => listFn({ data: { passcode } }),
    retry: 1,
    placeholderData: (previousData) => previousData,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFn({
        data: {
          passcode,
          code: form.code.trim() || null,
          displayName: form.displayName.trim() || null,
          discountType: form.discountType,
          discountValue: Number(form.discountValue),
          recipientName: form.recipientName.trim() || null,
          recipientPhone: form.recipientPhone.trim() || null,
          note: form.note.trim() || null,
          expiresAt: form.expiresAt || null,
          maxUses: form.maxUses ? Number(form.maxUses) : null,
        },
      }),
    onSuccess: (result) => {
      setMessage(`Voucher ${result.voucher.code} created.`);
      setForm({
        code: "",
        displayName: "",
        discountType: "percent",
        discountValue: "",
        recipientName: "",
        recipientPhone: "",
        note: "",
        expiresAt: "",
        maxUses: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-vouchers", passcode] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: (v: AdminVoucher) =>
      updateFn({
        data: {
          passcode,
          id: v.id,
          displayName: v.displayName || null,
          discountType: v.discountType,
          discountValue: v.discountValue,
          recipientName: v.recipientName || null,
          recipientPhone: v.recipientPhone || null,
          note: v.note || null,
          expiresAt: v.expiresAt || null,
          maxUses: v.maxUses || null,
          active: v.active,
        },
      }),
    onSuccess: (result) => {
      setMessage(`Voucher ${result.voucher.code} updated.`);
      setEditingVoucher(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-vouchers", passcode] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { passcode, id } }),
    onSuccess: () => {
      setMessage("Voucher deleted.");
      void queryClient.invalidateQueries({ queryKey: ["admin-vouchers", passcode] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (voucher: AdminVoucher) =>
      toggleFn({ data: { passcode, id: voucher.id, active: !voucher.active } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-vouchers", passcode] }),
    onError: (error: Error) => setMessage(error.message),
  });

  const vouchers = query.data?.vouchers ?? [];
  const inputClass =
    "mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#3F8F3F]";
  const canCreate =
    Number(form.discountValue) > 0 &&
    (form.discountType !== "percent" || Number(form.discountValue) <= 100) &&
    !createMutation.isPending;

  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/5 sm:p-8">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#3F8F3F]/10 text-[#3F8F3F]">
          <TicketPercent size={20} />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-[#3F8F3F]">
            Discount vouchers
          </div>
          <h2 className="mt-1 text-2xl font-semibold text-[#0F3D24]">Create and manage offers</h2>
          <p className="mt-1 text-sm text-[#0F3D24]/65">
            Generate a code for a customer, set its limits, edit existing ones, or delete outdated
            vouchers.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-[#F7F5F0] p-5 ring-1 ring-[#0F3D24]/10">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Voucher name (optional)
            <input
              value={form.displayName}
              onChange={(event) => setForm({ ...form, displayName: event.target.value })}
              placeholder="e.g. New customer offer"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Code (optional)
            <input
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
              placeholder="Auto generate if blank"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Discount type
            <select
              value={form.discountType}
              onChange={(event) =>
                setForm({
                  ...form,
                  discountType: event.target.value as AdminVoucher["discountType"],
                })
              }
              className={inputClass}
            >
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Value
            <NumberField
              required
              allowDecimal
              min={1}
              max={form.discountType === "percent" ? 100 : undefined}
              value={form.discountValue}
              onValueChange={(_, raw) => setForm({ ...form, discountValue: raw })}
              placeholder={form.discountType === "percent" ? "e.g. 10" : "e.g. 1000"}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Expires on
            <input
              type="date"
              value={form.expiresAt}
              onChange={(event) => setForm({ ...form, expiresAt: event.target.value })}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Recipient name
            <input
              value={form.recipientName}
              onChange={(event) => setForm({ ...form, recipientName: event.target.value })}
              placeholder="Optional"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Recipient phone
            <input
              type="tel"
              value={form.recipientPhone}
              onChange={(event) => setForm({ ...form, recipientPhone: event.target.value })}
              placeholder="Optional"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Maximum uses
            <NumberField
              min={1}
              value={form.maxUses}
              onValueChange={(_, raw) => setForm({ ...form, maxUses: raw })}
              placeholder="Unlimited"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
            Internal note
            <input
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              placeholder="Optional"
              className={inputClass}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canCreate}
            onClick={() => createMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F3D24] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#134a2c] disabled:opacity-50"
          >
            <TicketPercent size={15} />{" "}
            {createMutation.isPending ? "Creating..." : "Create voucher"}
          </button>
          {message && <span className="text-sm font-semibold text-[#0F3D24]/75">{message}</span>}
        </div>
      </div>

      {query.isLoading ? (
        <p className="py-10 text-center text-sm text-[#0F3D24]/60">Loading vouchers...</p>
      ) : query.error ? (
        <p className="py-10 text-center text-sm text-red-600">
          {query.error instanceof Error ? query.error.message : "Could not load vouchers."}
        </p>
      ) : vouchers.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#0F3D24]/60">No vouchers created yet.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-[#0F3D24]/10">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-[#F7F5F0] text-[10px] uppercase tracking-widest text-[#0F3D24]/60">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Uses</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F3D24]/10">
              {vouchers.map((voucher) => (
                <React.Fragment key={voucher.id}>
                  <tr>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 font-mono font-semibold text-[#3F8F3F]">
                        {voucher.code}
                        <button
                          type="button"
                          title="Copy voucher code"
                          aria-label={`Copy ${voucher.code}`}
                          onClick={() => void navigator.clipboard.writeText(voucher.code)}
                          className="text-[#0F3D24]/50 hover:text-[#3F8F3F]"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                      {voucher.displayName && (
                        <div className="text-xs font-semibold text-[#0F3D24]">
                          {voucher.displayName}
                        </div>
                      )}
                      {voucher.note && (
                        <div className="mt-1 text-xs text-[#0F3D24]/55">{voucher.note}</div>
                      )}
                    </td>
                    <td className="px-4 py-4 font-semibold text-[#0F3D24]">
                      {voucher.discountType === "percent"
                        ? `${voucher.discountValue}% off`
                        : `${naira(voucher.discountValue)} off`}
                    </td>
                    <td className="px-4 py-4 text-[#0F3D24]/70">
                      {voucher.recipientName || "Any customer"}
                      {voucher.recipientPhone && (
                        <span className="block text-xs">{voucher.recipientPhone}</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-[#0F3D24]/70">
                      <div className="flex items-center gap-2">
                        <span>
                          {voucher.usesCount}
                          {voucher.maxUses ? ` / ${voucher.maxUses}` : " / unlimited"}
                        </span>
                        {voucher.usedByOrders && voucher.usedByOrders.length > 0 && (
                          <button
                            onClick={() =>
                              setExpandedVoucher(expandedVoucher === voucher.id ? null : voucher.id)
                            }
                            className="p-1 rounded-full text-[#3F8F3F] hover:bg-[#3F8F3F]/10 transition"
                            title="View orders"
                          >
                            {expandedVoucher === voucher.id ? (
                              <ChevronUp size={14} />
                            ) : (
                              <ChevronDown size={14} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#0F3D24]/70">
                      {voucher.expiresAt
                        ? new Date(voucher.expiresAt).toLocaleDateString()
                        : "No expiry"}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${voucher.active ? "bg-[#3F8F3F]/10 text-[#0F3D24]" : "bg-[#F7F5F0] text-[#0F3D24]/55"}`}
                      >
                        {voucher.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          disabled={toggleMutation.isPending}
                          onClick={() => toggleMutation.mutate(voucher)}
                          className="rounded-full bg-[#F7F5F0] px-3 py-1 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white transition"
                        >
                          {voucher.active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVoucher(voucher)}
                          className="p-1.5 rounded-full text-[#3F8F3F] hover:bg-[#3F8F3F]/10 transition"
                          title="Edit voucher"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete voucher ${voucher.code}?`))
                              deleteMutation.mutate(voucher.id);
                          }}
                          className="p-1.5 rounded-full text-rose-600 hover:bg-rose-50 transition"
                          title="Delete voucher"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedVoucher === voucher.id &&
                    voucher.usedByOrders &&
                    voucher.usedByOrders.length > 0 && (
                      <tr
                        key={`${voucher.id}-orders`}
                        className="bg-[#F7F5F0]/50 border-t border-[#0F3D24]/5"
                      >
                        <td colSpan={7} className="px-8 py-4">
                          <div className="rounded-xl border border-[#0F3D24]/10 bg-white overflow-hidden shadow-sm">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#0F3D24]/5 text-[#0F3D24]/60 uppercase tracking-widest font-semibold">
                                <tr>
                                  <th className="px-4 py-2">Order Code</th>
                                  <th className="px-4 py-2">Customer</th>
                                  <th className="px-4 py-2">Date</th>
                                  <th className="px-4 py-2">Status</th>
                                  <th className="px-4 py-2 text-right">Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#0F3D24]/5">
                                {voucher.usedByOrders.map((order) => (
                                  <tr
                                    key={order.orderCode}
                                    className="hover:bg-[#F7F5F0]/50 transition"
                                  >
                                    <td className="px-4 py-2.5 font-mono font-bold text-[#3F8F3F]">
                                      {order.orderCode}
                                    </td>
                                    <td className="px-4 py-2.5 font-semibold text-[#0F3D24]">
                                      {order.customerName}
                                    </td>
                                    <td className="px-4 py-2.5 text-[#0F3D24]/70">
                                      {new Date(order.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full font-bold ${
                                          order.status === "received"
                                            ? "bg-amber-100 text-amber-800"
                                            : order.status === "processing"
                                              ? "bg-blue-100 text-blue-800"
                                              : order.status === "dispatched"
                                                ? "bg-purple-100 text-purple-800"
                                                : order.status === "delivered"
                                                  ? "bg-[#3F8F3F]/10 text-[#0F3D24]"
                                                  : "bg-rose-100 text-rose-800"
                                        }`}
                                      >
                                        {order.status}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-right font-bold text-[#0F3D24]">
                                      {naira(order.total)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Voucher Modal */}
      {editingVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold text-[#0F3D24]">
                Edit Voucher: {editingVoucher.code}
              </h3>
              <button
                onClick={() => setEditingVoucher(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Voucher Name
                <input
                  value={editingVoucher.displayName || ""}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, displayName: e.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Discount Type
                <select
                  value={editingVoucher.discountType}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, discountType: e.target.value as any })
                  }
                  className={inputClass}
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₦)</option>
                </select>
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Discount Value
                <NumberField
                  allowDecimal
                  min={1}
                  value={editingVoucher.discountValue}
                  onValueChange={(n) =>
                    setEditingVoucher({ ...editingVoucher, discountValue: n ?? 0 })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Expires On
                <input
                  type="date"
                  value={editingVoucher.expiresAt || ""}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, expiresAt: e.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Recipient Name
                <input
                  value={editingVoucher.recipientName || ""}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, recipientName: e.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Recipient Phone
                <input
                  value={editingVoucher.recipientPhone || ""}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, recipientPhone: e.target.value })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Max Uses
                <NumberField
                  min={1}
                  value={editingVoucher.maxUses ?? ""}
                  onValueChange={(n) =>
                    setEditingVoucher({ ...editingVoucher, maxUses: n ?? null })
                  }
                  className={inputClass}
                />
              </label>

              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Status
                <select
                  value={editingVoucher.active ? "true" : "false"}
                  onChange={(e) =>
                    setEditingVoucher({ ...editingVoucher, active: e.target.value === "true" })
                  }
                  className={inputClass}
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Internal Note
                <input
                  value={editingVoucher.note || ""}
                  onChange={(e) => setEditingVoucher({ ...editingVoucher, note: e.target.value })}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t">
              <button
                type="button"
                onClick={() => setEditingVoucher(null)}
                className="rounded-full bg-gray-100 px-5 py-2 text-xs font-semibold text-gray-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate(editingVoucher)}
                className="rounded-full bg-[#0F3D24] px-6 py-2 text-xs font-semibold text-white disabled:opacity-50 hover:bg-[#134a2c]"
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type FlyerStage = "received" | "delivered";

function maskedCustomerName(name: string): string {
  const first = name.trim().charAt(0).toUpperCase();
  return first ? `${first}. valued customer` : "Valued customer";
}

function maskedPhone(phone: string): string {
  const digits = phone.replace(/\D+/g, "");
  if (digits.length < 5) return "Private customer";
  return `${digits.slice(0, 2)}••••••${digits.slice(-2)}`;
}

function flyerCaption(order: AdminOrder, stage: FlyerStage): string {
  return stage === "delivered"
    ? `Thank you for choosing Dignity Agro Farms. Order ${order.orderCode} has been delivered. Farm fresh chicken, straight to your door.`
    : `Thank you for choosing Dignity Agro Farms. Order ${order.orderCode} has been received and is being prepared.`;
}

function FilterBtn({
  active,
  onClick,
  count,
  children,
  isAlert = false,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  children: React.ReactNode;
  isAlert?: boolean;
}) {
  const showAlert = isAlert && count > 0;
  return (
    <button
      onClick={onClick}
      className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
        active
          ? "bg-[#0F3D24] text-white shadow-sm ring-1 ring-[#0F3D24]"
          : showAlert
            ? "bg-red-50 text-red-700 ring-1 ring-red-300 hover:bg-red-100 shadow-xs"
            : "bg-white text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-[#F7F5F0]"
      }`}
    >
      {showAlert && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
        </span>
      )}
      {children}
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
          showAlert
            ? "bg-red-600 text-white animate-pulse"
            : active
              ? "bg-white/20 text-white"
              : "bg-[#0F3D24]/10 text-[#0F3D24]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function ReportsPanel({
  orders,
  batches,
  role,
  from,
  setFrom,
  to,
  setTo,
  statusFilter,
  setStatusFilter,
  payFilter,
  setPayFilter,
  zoneFilter,
  setZoneFilter,
  search,
  setSearch,
  reasonFilter,
  setReasonFilter,
  reasonOptions,
  onApply,
  onReset,
  onQuickRange,
}: {
  orders: AdminOrder[];
  batches: FarmBatch[];
  role: AdminRole;
  from: string;
  setFrom: (v: string) => void;
  to: string;
  setTo: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  payFilter: string;
  setPayFilter: (v: string) => void;
  zoneFilter: string;
  setZoneFilter: (v: string) => void;
  search: string;
  setSearch: (v: string) => void;
  reasonFilter: string;
  setReasonFilter: (v: string) => void;
  reasonOptions: string[];
  onApply: () => void;
  onReset: () => void;
  onQuickRange: (d: number | "month") => void;
}) {
  const [zipping, setZipping] = useState(false);
  const [batchFilter, setBatchFilter] = useState<string>("");
  const isOwner = role === "owner";
  const allPaidOrders = orders.filter((o) => o.paymentStatus === "approved");
  const allBatchesRevenue = allPaidOrders.reduce((s, o) => s + o.total, 0);

  const visibleOrders = batchFilter
    ? batchFilter === "__unassigned__"
      ? orders.filter((o) => !o.batchId)
      : orders.filter((o) => o.batchId === batchFilter)
    : orders;
  const paidOrders = visibleOrders.filter((o) => o.paymentStatus === "approved");
  const revenue = paidOrders.reduce((s, o) => s + o.total, 0);
  const fees = paidOrders.reduce((s, o) => s + o.deliveryFee, 0);
  const avg = paidOrders.length ? Math.round(revenue / paidOrders.length) : 0;

  const perBatchTotals = (() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const b of batches) {
      map.set(b.id, { name: b.batchName, count: 0, revenue: 0 });
    }
    let unassignedCount = 0;
    let unassignedRev = 0;
    for (const o of allPaidOrders) {
      if (o.batchId) {
        const entry = map.get(o.batchId) || {
          name: o.batchName || "Assigned Batch",
          count: 0,
          revenue: 0,
        };
        entry.count += 1;
        entry.revenue += o.total;
        map.set(o.batchId, entry);
      } else {
        unassignedCount += 1;
        unassignedRev += o.total;
      }
    }
    const list = Array.from(map.entries())
      .map(([id, v]) => ({ id, ...v }))
      .filter((x) => x.count > 0);
    if (unassignedCount > 0) {
      list.push({
        id: "__unassigned__",
        name: "Unassigned / Storefront",
        count: unassignedCount,
        revenue: unassignedRev,
      });
    }
    return list;
  })();

  const exportCsv = () => {
    const head = isOwner
      ? [
          "Order Code",
          "Date (ISO)",
          "Customer Name",
          "Phone",
          "Delivery Zone",
          "Items Breakdown",
          "Subtotal (NGN)",
          "Delivery Fee (NGN)",
          "Total Amount (NGN)",
          "Order Status",
          "Payment Status",
          "Paid At (ISO)",
          "Cancelled By",
          "Cancel Reason",
          "Cancelled At (ISO)",
          "Not Completed",
        ]
      : [
          "Order Code",
          "Date (ISO)",
          "Customer Name",
          "Phone",
          "Delivery Zone",
          "Items Breakdown",
          "Order Status",
          "Payment Status",
          "Paid At (ISO)",
          "Cancelled By",
          "Cancel Reason",
          "Cancelled At (ISO)",
          "Not Completed",
        ];

    let sumSub = 0;
    let sumFee = 0;
    let sumTot = 0;

    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = orders.map((o) => {
      const sub = Number(o.subtotal || 0);
      const fee = Number(o.deliveryFee || 0);
      const tot = Number(o.total || 0);

      sumSub += sub;
      sumFee += fee;
      sumTot += tot;

      const baseCols: (string | number)[] = [
        esc(o.orderCode),
        esc(o.createdAt ? new Date(o.createdAt).toISOString().replace("T", " ").slice(0, 19) : ""),
        esc(o.customerName),
        esc(o.phone),
        esc(o.deliveryZone === "owerri" ? "Owerri Town" : "Outside Owerri"),
        esc(o.items.map((i) => `${i.product} (${i.option}) x${i.qty}`).join("; ")),
      ];
      if (isOwner) {
        baseCols.push(sub, fee, tot);
      }
      baseCols.push(
        esc(STATUS_LABEL[o.status] || o.status),
        esc(o.paymentStatus ? o.paymentStatus.toUpperCase() : ""),
        esc(
          o.paymentApprovedAt
            ? new Date(o.paymentApprovedAt).toISOString().replace("T", " ").slice(0, 19)
            : "",
        ),
        esc(
          o.status === "cancelled"
            ? o.cancelledBy === "customer"
              ? "Customer"
              : "Farm Admin"
            : "",
        ),
        esc(o.cancelReason ?? ""),
        esc(
          o.cancelledAt ? new Date(o.cancelledAt).toISOString().replace("T", " ").slice(0, 19) : "",
        ),
        esc(isNotCompleted(o) ? "Yes" : "No"),
      );
      return baseCols.join(",");
    });

    const totalsRow = isOwner
      ? [
          esc("SUMMARY TOTALS"),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(`${orders.length} Total Orders`),
          sumSub,
          sumFee,
          sumTot,
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
        ].join(",")
      : [
          esc("SUMMARY TOTALS"),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(`${orders.length} Total Orders`),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
          esc(""),
        ].join(",");

    const csvString = "\uFEFF" + [head.map(esc).join(","), ...rows, "", totalsRow].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dignity-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    const XLSX = (await import("xlsx")).default;
    const wb = XLSX.utils.book_new();

    const finHeader = isOwner
      ? [
          "Order Code",
          "Date (ISO)",
          "Customer Name",
          "Phone",
          "Delivery Zone",
          "Items Breakdown",
          "Subtotal (NGN)",
          "Delivery Fee (NGN)",
          "Total Amount (NGN)",
          "Order Status",
          "Payment Status",
          "Paid At",
          "Cancelled By",
          "Cancel Reason",
          "Cancelled At",
          "Not Completed",
        ]
      : [
          "Order Code",
          "Date (ISO)",
          "Customer Name",
          "Phone",
          "Delivery Zone",
          "Items Breakdown",
          "Order Status",
          "Payment Status",
          "Paid At",
          "Cancelled By",
          "Cancel Reason",
          "Cancelled At",
          "Not Completed",
        ];

    let sumSub = 0;
    let sumFee = 0;
    let sumTot = 0;

    const rows = orders.map((o) => {
      const sub = Number(o.subtotal || 0);
      const fee = Number(o.deliveryFee || 0);
      const tot = Number(o.total || 0);

      sumSub += sub;
      sumFee += fee;
      sumTot += tot;

      const baseRow: (string | number)[] = [
        o.orderCode,
        o.createdAt ? new Date(o.createdAt).toISOString().replace("T", " ").slice(0, 19) : "",
        o.customerName,
        o.phone,
        o.deliveryZone === "owerri" ? "Owerri Town" : "Outside Owerri",
        o.items.map((i) => `${i.product} (${i.option}) x${i.qty}`).join("; "),
      ];
      if (isOwner) {
        baseRow.push(sub, fee, tot);
      }
      baseRow.push(
        STATUS_LABEL[o.status] || o.status,
        o.paymentStatus ? o.paymentStatus.toUpperCase() : "",
        o.paymentApprovedAt
          ? new Date(o.paymentApprovedAt).toISOString().replace("T", " ").slice(0, 19)
          : "",
        o.status === "cancelled" ? (o.cancelledBy === "customer" ? "Customer" : "Farm Admin") : "",
        o.cancelReason ?? "",
        o.cancelledAt ? new Date(o.cancelledAt).toISOString().replace("T", " ").slice(0, 19) : "",
        isNotCompleted(o) ? "Yes" : "No",
      );
      return baseRow;
    });

    const totalRows: (string | number)[][] = isOwner
      ? [
          [],
          [
            "SUMMARY TOTALS",
            "",
            "",
            "",
            "",
            `${orders.length} Total Orders`,
            sumSub,
            sumFee,
            sumTot,
          ],
        ]
      : [[], ["SUMMARY TOTALS", "", "", "", "", `${orders.length} Total Orders`]];

    const allData = [finHeader, ...rows, ...totalRows];
    const sheet = XLSX.utils.aoa_to_sheet(allData);
    sheet["!views"] = [{ state: "frozen", ySplit: 1, activeCell: "A2" }];

    const colWidths: number[] = [];
    allData.forEach((row) => {
      row.forEach((val, colIdx) => {
        const strVal = val != null ? String(val) : "";
        colWidths[colIdx] = Math.max(colWidths[colIdx] || 12, strVal.length + 4);
      });
    });
    sheet["!cols"] = colWidths.map((wch) => ({ wch: Math.min(wch, 60) }));

    if (isOwner) {
      for (let r = 1; r < allData.length; r++) {
        [6, 7, 8].forEach((c) => {
          const cellAddr = XLSX.utils.encode_cell({ r, c });
          if (sheet[cellAddr] && typeof sheet[cellAddr].v === "number") {
            sheet[cellAddr].z = '"₦"#,##0.00';
          }
        });
      }
    }

    XLSX.utils.book_append_sheet(wb, sheet, "Customer Orders");
    XLSX.writeFile(wb, `dignity-orders-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const byStatus = STATUS_OPTIONS.map((s) => ({
    label: s.label,
    count: orders.filter((o) => o.status === s.value).length,
  }));

  // Bundle a printable receipt/invoice for every order in the current range into one ZIP.
  const downloadZip = async () => {
    if (orders.length === 0) return;
    setZipping(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const folder = zip.folder("receipts")!;
      for (const o of orders) {
        const kind = o.paymentStatus === "approved" ? "receipt" : "invoice";
        const day = new Date(o.createdAt).toISOString().slice(0, 10);
        folder.file(`${day}_${o.orderCode}_${kind}.html`, receiptHtml(o));
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const range =
        from || to
          ? `${from || "start"}_to_${to || "today"}`
          : new Date().toISOString().slice(0, 10);
      a.download = `dignity-receipts-${range}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipping(false);
    }
  };

  const inputCls =
    "mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-[#0F3D24] outline-none focus:border-[#3F8F3F]";
  const labelCls = "text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]";

  return (
    <div className="mb-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#0F3D24]">Reports</h2>
        <div className="flex flex-wrap gap-2">
          <QuickBtn onClick={() => onQuickRange(1)}>Today</QuickBtn>
          <QuickBtn onClick={() => onQuickRange(7)}>Last 7 days</QuickBtn>
          <QuickBtn onClick={() => onQuickRange("month")}>This month</QuickBtn>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-full bg-[#3F8F3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea94e]"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={exportExcel}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F3D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#134a2c]"
          >
            <FileSpreadsheet size={14} /> Export Excel (.xlsx)
          </button>
          {isOwner && (
            <button
              onClick={downloadZip}
              disabled={zipping || orders.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F3D24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#134a2c] disabled:opacity-50"
            >
              <FileArchive size={14} />{" "}
              {zipping ? "Zipping…" : `Download all receipts (${orders.length}) ZIP`}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelCls}>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          Order status
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputCls}
          >
            <option value="">All</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Payment status
          <select
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value)}
            className={inputCls}
          >
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <label className={labelCls}>
          Delivery zone
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className={inputCls}
          >
            <option value="">All</option>
            <option value="owerri">Owerri town</option>
            <option value="outside">Outside Owerri</option>
          </select>
        </label>
        <label className={labelCls}>
          Cancellation reason
          <select
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value)}
            className={inputCls}
          >
            <option value="">All</option>
            {reasonOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Batch filter
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className={inputCls}
          >
            <option value="">All batches combined</option>
            <option value="__unassigned__">Unassigned / Storefront</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchName}
                {b.status !== "active" ? " (Closed)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Search
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onApply()}
            placeholder="Order code, name or phone"
            className={inputCls}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={onApply}
          className="inline-flex items-center gap-2 rounded-full bg-[#0F3D24] px-5 py-2 text-sm font-semibold text-white hover:bg-[#134a2c]"
        >
          <Search size={14} /> Apply filters
        </button>
        <button
          onClick={() => {
            setBatchFilter("");
            onReset();
          }}
          className="rounded-full bg-[#F7F5F0] px-5 py-2 text-sm font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
        >
          Reset
        </button>
      </div>

      {isOwner && (
        <div className="mt-5 rounded-2xl border border-[#3F8F3F]/25 bg-[#0F3D24] p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                Overall Orders Grand Total (All Batches Combined)
              </div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums">
                {naira(allBatchesRevenue)}
                <span className="ml-2 text-xs font-medium text-white/75">
                  ({allPaidOrders.length} approved orders across all batches)
                </span>
              </div>
            </div>
            {batchFilter && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                Showing filtered batch below: {naira(revenue)}
              </span>
            )}
          </div>
          {perBatchTotals.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 pt-3 border-t border-white/15 text-[11px]">
              {perBatchTotals.map((bt) => (
                <button
                  key={bt.id}
                  type="button"
                  onClick={() => setBatchFilter(batchFilter === bt.id ? "" : bt.id)}
                  className={`rounded-full px-3 py-1 font-semibold transition cursor-pointer ${
                    batchFilter === bt.id
                      ? "bg-[#3F8F3F] text-white"
                      : "bg-white/10 text-white/90 hover:bg-white/20"
                  }`}
                >
                  {bt.name}: <strong className="tabular-nums">{naira(bt.revenue)}</strong> (
                  {bt.count})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Orders" value={String(visibleOrders.length)} />
        {isOwner ? (
          <>
            <Stat
              label={batchFilter ? "Filtered Batch Revenue" : "Revenue (approved)"}
              value={naira(revenue)}
            />
            <Stat label="Delivery fees" value={naira(fees)} />
            <Stat label="Avg order value" value={naira(avg)} />
          </>
        ) : (
          <Stat label="Approved / Paid Orders" value={String(paidOrders.length)} />
        )}
        <Stat
          label="Cancelled"
          value={String(visibleOrders.filter((o) => o.status === "cancelled").length)}
        />
        <Stat label="Not completed" value={String(visibleOrders.filter(isNotCompleted).length)} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#0F3D24]/70">
        {byStatus.map((s) => (
          <span
            key={s.label}
            className="rounded-full bg-[#F7F5F0] px-3 py-1 ring-1 ring-[#0F3D24]/10"
          >
            {s.label}: <strong>{s.count}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function QuickBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/5">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-[#0F3D24]/60">
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-[#0F3D24]">{value}</div>
    </div>
  );
}

export function OrderRow({
  order,
  passcode,
  role,
  batches,
  onSaved,
  onOpenFlyerModal,
  onOpenSmsModal,
}: {
  order: AdminOrder;
  passcode: string;
  role: AdminRole;
  batches?: FarmBatch[];
  onSaved: () => void;
  onOpenFlyerModal?: (data: FlyerOrderData) => void;
  onOpenSmsModal?: (order: AdminOrder) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [note, setNote] = useState(order.statusNote ?? "");
  const [eta, setEta] = useState(order.eta ?? "");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [editing, setEditing] = useState(false);
  const [customerName, setCustomerName] = useState(order.customerName);
  const [phone, setPhone] = useState(order.phone);
  const [address, setAddress] = useState(order.address);
  const [notes, setNotes] = useState(order.notes ?? "");
  const updateFn = useServerFn(adminUpdateOrder);
  const decideFn = useServerFn(adminDecidePayment);
  const correctFn = useServerFn(adminCorrectOrder);
  const deleteFn = useServerFn(adminDeleteOrder);
  const assignOrderBatchFn = useServerFn(adminAssignOrderBatch);

  const assignBatchMut = useMutation({
    mutationFn: (batchId: string | null) =>
      assignOrderBatchFn({ data: { passcode, id: order.id, batchId } }),
    onSuccess: () => onSaved(),
  });

  const mutation = useMutation({
    mutationFn: () =>
      updateFn({
        data: { passcode, id: order.id, status, statusNote: note || null, eta: eta || null },
      }),
    onSuccess: () => onSaved(),
  });
  const paymentMutation = useMutation({
    mutationFn: (vars: { decision: "approved" | "rejected"; reason?: string }) =>
      decideFn({
        data: { passcode, id: order.id, decision: vars.decision, reason: vars.reason ?? null },
      }),
    onSuccess: () => {
      setShowReject(false);
      setRejectReason("");
      onSaved();
    },
  });
  const correctionMutation = useMutation({
    mutationFn: () =>
      correctFn({
        data: { passcode, id: order.id, customerName, phone, address, notes: notes || null },
      }),
    onSuccess: () => {
      setEditing(false);
      onSaved();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteFn({ data: { passcode, id: order.id } }),
    onSuccess: onSaved,
  });

  // Open WhatsApp synchronously on click (avoids popup blocking), then record the decision.
  const decideAndNotify = (decision: "approved" | "rejected", reason?: string) => {
    window.open(paymentWaLink(order, decision, reason), "_blank", "noopener,noreferrer");
    paymentMutation.mutate({ decision, reason });
  };

  const dirty =
    status !== order.status ||
    (note ?? "") !== (order.statusNote ?? "") ||
    (eta ?? "") !== (order.eta ?? "");

  // Save the pending edits and immediately open WhatsApp with the NEW status message.
  const saveAndNotify = () => {
    window.open(
      waLink(order, { status, statusNote: note || null, eta: eta || null }),
      "_blank",
      "noopener,noreferrer",
    );
    if (status === "delivered") {
      window.location.href = thankYouSms({ ...order, status });
    }
    mutation.mutate();
  };

  return (
    <div className="rounded-3xl bg-white shadow-sm ring-1 ring-[#0F3D24]/10 transition-all overflow-hidden">
      {/* Clickable Card Summary Header */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className={`w-full text-left p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-colors ${
          expanded ? "bg-[#F7F5F0]/60 border-b border-[#0F3D24]/10" : "hover:bg-[#F7F5F0]/30"
        }`}
      >
        <div className="min-w-0 space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base sm:text-lg font-extrabold text-[#0F3D24]">
              {order.orderCode}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D24]/10 px-2.5 py-0.5 text-xs font-bold text-[#0F3D24]">
              🛒 Store Order
            </span>
            {role === "owner" && order.placedBy && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-[#0F3D24]/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#0F3D24]/45"
                title={`Placed by @${order.placedBy.username} (${order.placedBy.role})`}
              >
                Placed by @{order.placedBy.username} ({order.placedBy.role})
              </span>
            )}
            {order.batchName ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                <Layers size={12} /> {order.batchName}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">
                Unassigned Batch
              </span>
            )}
            {/* Status Pill Badge */}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                order.status === "delivered"
                  ? "bg-emerald-100 text-emerald-800"
                  : order.status === "cancelled"
                    ? "bg-red-100 text-red-800"
                    : order.status === "preparing"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-amber-100 text-amber-800"
              }`}
            >
              {order.status.replace("_", " ")}
            </span>
          </div>

          <div className="text-sm">
            <span className="font-semibold text-[#0F3D24]">{order.customerName}</span> ·{" "}
            <a
              className="text-[#3F8F3F] font-semibold hover:underline"
              href={`tel:${order.phone}`}
              onClick={(e) => e.stopPropagation()}
            >
              {order.phone}
            </a>
          </div>
          <div className="text-xs text-[#0F3D24]/70 truncate max-w-md">
            {order.address} · {order.deliveryZone === "owerri" ? "Owerri town" : "Outside Owerri"}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest text-[#0F3D24]/60">
              {role === "owner" ? "Total" : "Quantity"}
            </div>
            <div className="text-base sm:text-lg font-bold text-[#0F3D24]">
              {role === "owner"
                ? naira(order.total)
                : `${order.items.reduce((s, i) => s + i.qty, 0)} unit(s)`}
            </div>
            <div className="text-[11px] text-[#0F3D24]/60">
              {new Date(order.createdAt).toLocaleDateString()}
            </div>
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0F3D24]/70 ring-1 ring-[#0F3D24]/10">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </div>
      </button>

      {/* Expanded Operational Content Body */}
      {expanded && (
        <div className="p-5 sm:p-6 space-y-4">
          {/* Move to Batch Dropdown Control */}
          {batches && batches.length > 0 && role !== "staff" && (
            <div className="flex items-center gap-2 text-xs bg-[#F7F5F0] p-3 rounded-2xl ring-1 ring-[#0F3D24]/10">
              <span className="font-bold text-[#0F3D24]">Move to Batch:</span>
              <select
                value={order.batchId || ""}
                onChange={(e) => assignBatchMut.mutate(e.target.value || null)}
                disabled={assignBatchMut.isPending}
                className="rounded-xl border border-[#0F3D24]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D24] outline-none focus:border-[#3F8F3F]"
              >
                <option value="">Unassigned</option>
                {batches
                  .filter((b) => b.status === "active" || b.id === order.batchId)
                  .map((b) => (
                    <option key={b.id} value={b.id} disabled={b.status !== "active"}>
                      {b.batchName} ({b.batchType}){b.status !== "active" ? " (Closed)" : ""}
                    </option>
                  ))}
              </select>
              {assignBatchMut.isPending && (
                <Loader2 size={12} className="animate-spin text-[#3F8F3F]" />
              )}
            </div>
          )}

          {order.status === "cancelled" && (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-red-50 p-3 text-xs font-semibold text-red-700 ring-1 ring-red-200 w-full">
              <Ban size={14} />
              {order.cancelledBy === "customer" ? "Cancelled by customer" : "Cancelled by farm"}
              {order.cancelReason ? `: ${order.cancelReason}` : ""}
              {order.cancelledAt ? ` · ${new Date(order.cancelledAt).toLocaleString()}` : ""}
            </div>
          )}

          {isNotCompleted(order) && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-amber-100 p-3 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 w-full">
              <AlertTriangle size={14} /> Not completed: no payment for over 24h
            </div>
          )}

          {order.notes && (
            <div className="text-xs italic text-[#0F3D24]/70 bg-amber-50/50 p-3 rounded-2xl ring-1 ring-amber-200/50">
              Note: "{order.notes}"
            </div>
          )}

          <PaymentSection
            order={order}
            role={role}
            onApprove={() => decideAndNotify("approved")}
            onReject={() => decideAndNotify("rejected", rejectReason)}
            showReject={showReject}
            setShowReject={setShowReject}
            rejectReason={rejectReason}
            setRejectReason={setRejectReason}
            pending={paymentMutation.isPending}
            error={paymentMutation.error instanceof Error ? paymentMutation.error.message : null}
          />

          <div className="rounded-2xl bg-[#F7F5F0] p-4 text-sm space-y-2">
            <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#0F3D24]/60">
              Items Breakdown
            </h4>
            {order.items.map((it, i) => (
              <div key={i} className="flex justify-between items-center text-xs sm:text-sm">
                <span className="font-semibold text-[#0F3D24]">
                  {it.product} · {it.option} × {it.qty}
                </span>
                {role === "owner" && (
                  <span className="text-[#0F3D24]/80 font-mono">
                    {naira(it.unitPrice * it.qty)}
                  </span>
                )}
              </div>
            ))}
            {role === "owner" ? (
              <div className="pt-2 border-t border-[#0F3D24]/10 flex justify-between text-xs text-[#0F3D24]/70">
                <span>Delivery Fee</span>
                <span className="font-semibold">
                  {order.deliveryFee === 0 ? "FREE" : naira(order.deliveryFee)}
                </span>
              </div>
            ) : (
              <div className="pt-2 border-t border-[#0F3D24]/10 flex justify-between text-xs text-[#0F3D24]/70">
                <span>Total Items</span>
                <span className="font-semibold">
                  {order.items.reduce((s, i) => s + i.qty, 0)} unit(s)
                </span>
              </div>
            )}
          </div>

          <OrderTimeline order={order} />

          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminOrder["status"])}
                className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal text-[#0F3D24] outline-none focus:border-[#3F8F3F]"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
              ETA (optional)
              <input
                value={eta}
                onChange={(e) => setEta(e.target.value)}
                placeholder="e.g. Today, before 6PM"
                className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
              />
            </label>
            <div className="flex items-end">
              <button
                onClick={() => mutation.mutate()}
                disabled={!dirty || mutation.isPending}
                className="w-full rounded-full bg-[#0F3D24] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#134a2c] disabled:opacity-50 sm:w-auto"
              >
                {mutation.isPending ? "Saving…" : "Save Status"}
              </button>
            </div>
            <label className="sm:col-span-3 text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
              Note to customer (optional)
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Rider just left the farm"
                className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
              />
            </label>
          </div>

          {mutation.isError && (
            <p className="mt-2 text-sm text-red-600">{(mutation.error as Error).message}</p>
          )}
          {mutation.isSuccess && !dirty && <p className="mt-2 text-sm text-[#3F8F3F]">Saved.</p>}

          <div className="flex flex-wrap items-center gap-3 border-t border-[#0F3D24]/10 pt-4">
            <button
              onClick={saveAndNotify}
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1eb856] disabled:opacity-50"
            >
              <MessageCircle size={15} />{" "}
              {dirty ? "Save & notify on WhatsApp" : "Notify customer on WhatsApp"}
            </button>
            {role === "owner" && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const cleanPhone = order.phone.replace(/\D+/g, "");
                    const waPhone = cleanPhone.startsWith("0")
                      ? "234" + cleanPhone.slice(1)
                      : cleanPhone;
                    const receiptUrl = `${window.location.origin}/receipt/${order.orderCode}?code=${order.trackCode}`;
                    const text = `🧾 *Dignity Agro Farms Official Receipt*\n\nCustomer: ${order.customerName}\nOrder Reference: ${order.orderCode}\nTotal Amount: ₦${order.total.toLocaleString()}\nPayment Status: ${(order.paymentStatus || "").toUpperCase()}\n\nView PDF Receipt: ${receiptUrl}\n\nThank you for choosing Dignity Agro Farms!`;

                    if (typeof navigator !== "undefined" && navigator.share) {
                      try {
                        await navigator.share({
                          title: `Receipt #${order.orderCode} - Dignity Agro Farms`,
                          text: text,
                          url: receiptUrl,
                        });
                        return;
                      } catch {
                        // Fallback to direct WhatsApp API link if share dismissed
                      }
                    }
                    window.open(
                      `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(text)}`,
                      "_blank",
                      "noopener,noreferrer",
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#25D366]/15 px-4 py-2 text-xs font-bold text-[#0F3D24] ring-1 ring-[#25D366]/30 hover:bg-[#25D366]/25 transition"
                >
                  <Share2 size={14} className="text-[#25D366]" /> Share Receipt to WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const receiptUrl = `${window.location.origin}/receipt/${order.orderCode}?code=${order.trackCode}`;
                    navigator.clipboard.writeText(receiptUrl);
                    alert(
                      `✅ Receipt Link for order #${order.orderCode} copied to clipboard!\n\n${receiptUrl}`,
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white transition"
                  title="Copy receipt link"
                >
                  <Copy size={14} className="text-[#3F8F3F]" /> Copy Link
                </button>
              </>
            )}
            {onOpenFlyerModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenFlyerModal({
                    orderCode: order.orderCode,
                    customerName: order.customerName,
                    location: order.address,
                    itemsText: order.items.map((i) => `${i.product} × ${i.qty}`).join(", "),
                    totalAmount: order.total,
                    paymentStatus: order.paymentStatus,
                  });
                }}
                className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100 transition"
              >
                <Sparkles size={14} className="text-amber-600" /> Generate Order Flyer
              </button>
            )}
            <a
              href={waLink(order)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#0F3D24]/60 underline hover:text-[#0F3D24]"
            >
              Resend status
            </a>
            <button
              type="button"
              onClick={() => onOpenSmsModal?.(order)}
              className="inline-flex items-center gap-2 rounded-full bg-[#3F8F3F] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#347834] transition"
            >
              <MessageSquare size={14} /> Send SMS / Notification
            </button>
            {role === "owner" && (
              <>
                <Link
                  to="/receipt/$orderCode"
                  params={{ orderCode: order.orderCode }}
                  search={{ code: order.trackCode }}
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
                >
                  <FileText size={14} />{" "}
                  {order.paymentStatus === "approved" ? "Receipt" : "Invoice"}
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing((value) => !value)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
                >
                  <Pencil size={14} /> {editing ? "Close correction" : "Correct details"}
                </button>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm(`Delete order ${order.orderCode}? This cannot be undone.`))
                      deleteMutation.mutate();
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 size={14} /> Delete order
                </button>
              </>
            )}
          </div>

          {role === "owner" && editing && (
            <div className="grid gap-3 rounded-2xl bg-[#F7F5F0] p-4 sm:grid-cols-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Customer name
                <input
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Phone
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F] sm:col-span-2">
                Address
                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F] sm:col-span-2">
                Notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="mt-1 block min-h-20 w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <button
                type="button"
                disabled={correctionMutation.isPending}
                onClick={() => correctionMutation.mutate()}
                className="rounded-full bg-[#3F8F3F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"
              >
                {correctionMutation.isPending ? "Saving correction…" : "Save correction"}
              </button>
              {correctionMutation.isError && (
                <p className="text-sm text-red-600 sm:col-span-2">
                  {(correctionMutation.error as Error).message}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PaymentSection({
  order,
  role,
  onApprove,
  onReject,
  showReject,
  setShowReject,
  rejectReason,
  setRejectReason,
  pending,
  error,
}: {
  order: AdminOrder;
  role?: AdminRole;
  onApprove: () => void;
  onReject: () => void;
  showReject: boolean;
  setShowReject: (v: boolean) => void;
  rejectReason: string;
  setRejectReason: (v: string) => void;
  pending: boolean;
  error: string | null;
}) {
  const badge =
    order.paymentStatus === "approved"
      ? {
          bg: "bg-[#3F8F3F]/10",
          ring: "ring-[#3F8F3F]/30",
          text: "text-[#0F3D24]",
          label: "Payment approved",
          icon: <CheckCircle2 size={14} className="text-[#3F8F3F]" />,
        }
      : order.paymentStatus === "submitted"
        ? {
            bg: "bg-amber-100",
            ring: "ring-amber-200",
            text: "text-amber-800",
            label: "Payment submitted, awaiting approval",
            icon: <Clock size={14} />,
          }
        : order.paymentStatus === "rejected"
          ? {
              bg: "bg-red-50",
              ring: "ring-red-200",
              text: "text-red-700",
              label: `Rejected${order.paymentRejectionReason ? ": " + order.paymentRejectionReason : ""}`,
              icon: <XCircle size={14} />,
            }
          : {
              bg: "bg-[#F7F5F0]",
              ring: "ring-[#0F3D24]/10",
              text: "text-[#0F3D24]/70",
              label: "Payment pending",
              icon: <Clock size={14} />,
            };

  const canDecide =
    role === "owner" &&
    (order.paymentStatus === "submitted" ||
      order.paymentStatus === "pending" ||
      order.paymentStatus === "rejected");

  return (
    <div className={`mt-4 rounded-2xl px-4 py-3 ring-1 ${badge.bg} ${badge.ring}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex items-center gap-2 text-xs font-semibold ${badge.text}`}>
          {badge.icon} {badge.label}
        </div>
        {order.paymentStatus !== "approved" && canDecide && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onApprove}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-full bg-[#3F8F3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4ea94e] disabled:opacity-60"
            >
              <CheckCircle2 size={14} /> Approve payment
            </button>
            <button
              onClick={() => setShowReject(!showReject)}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"
            >
              <XCircle size={14} /> Reject
            </button>
          </div>
        )}
      </div>
      {showReject && order.paymentStatus !== "approved" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason (e.g. no bank alert received)"
            className="flex-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-400"
          />
          <button
            onClick={onReject}
            disabled={pending}
            className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Confirm reject
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {order.paymentSubmittedAt && (
        <p className="mt-2 text-[10px] uppercase tracking-widest text-[#0F3D24]/50">
          Customer confirmed payment {new Date(order.paymentSubmittedAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}

function DecemberPreorderPanel({ passcode }: { passcode: string }) {
  const [filter, setFilter] = useState("all");
  const [selectedDate, setSelectedDate] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const listFn = useServerFn(adminListPreorders);
  const listBatchesFn = useServerFn(adminListBatches);
  const qc = useQueryClient();

  const batchesQuery = useQuery({
    queryKey: ["farm-batches", passcode],
    queryFn: () => listBatchesFn({ data: { passcode } }),
    placeholderData: (previousData) => previousData,
  });

  const query = useQuery({
    queryKey: ["admin-preorders", passcode, filter, appliedSearch],
    queryFn: () => {
      const data: any = { passcode, search: appliedSearch || undefined };
      if (filter === "slot_reserved") data.reservationType = "slot_reserved";
      if (filter === "free_reservation") data.reservationType = "free_reservation";
      if (filter === "outright") data.reservationType = "outright";
      if (filter === "pending") data.paymentStatus = "pending";
      if (filter === "partially_paid") data.paymentStatus = "partially_paid";
      if (filter === "fully_paid") data.paymentStatus = "fully_paid";
      if (filter === "delivery_pending") data.deliveryStatus = "pending";
      if (filter === "delivered") data.deliveryStatus = "delivered";
      return listFn({ data });
    },
    refetchInterval: 15000,
    retry: 1,
    placeholderData: (previousData) => previousData,
  });

  const confirmPaymentFn = useServerFn(adminConfirmPreorderPayment);
  const deletePaymentFn = useServerFn(adminDeletePreorderPayment);
  const updateDeliveryFn = useServerFn(adminUpdatePreorderDelivery);
  const addPaymentFn = useServerFn(adminAddPreorderPayment);
  const pendingPaymentsFn = useServerFn(adminListPendingPayments);
  const getPreorderSettingsFn = useServerFn(getPreorderSettings);
  const updatePreorderSettingsFn = useServerFn(adminUpdatePreorderSettings);

  const preorderSettingsQuery = useQuery({
    queryKey: ["preorder-settings"],
    queryFn: () => getPreorderSettingsFn(),
    refetchInterval: 30000,
  });

  const [settingsEnabled, setSettingsEnabled] = useState(true);
  const [settingsEndDateTime, setSettingsEndDateTime] = useState("");
  const [settingsInitialized, setSettingsInitialized] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preorderSettingsQuery.data && !settingsInitialized) {
      setSettingsEnabled(preorderSettingsQuery.data.enabled);
      if (preorderSettingsQuery.data.endDateTime) {
        const dt = new Date(preorderSettingsQuery.data.endDateTime);
        if (!Number.isNaN(dt.getTime())) {
          const pad = (n: number) => String(n).padStart(2, "0");
          const localIso = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
          setSettingsEndDateTime(localIso);
        }
      } else {
        setSettingsEndDateTime("");
      }
      setSettingsInitialized(true);
    }
  }, [preorderSettingsQuery.data, settingsInitialized]);

  const handleSavePreorderSettings = async (nextEnabled?: boolean, nextEndDt?: string) => {
    const enabledVal = nextEnabled !== undefined ? nextEnabled : settingsEnabled;
    const endRaw = nextEndDt !== undefined ? nextEndDt : settingsEndDateTime;
    const isoEnd = endRaw ? new Date(endRaw).toISOString() : null;

    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      await updatePreorderSettingsFn({
        data: {
          passcode,
          enabled: enabledVal,
          endDateTime: isoEnd,
        },
      });
      await qc.invalidateQueries({ queryKey: ["preorder-settings"] });
      setSettingsMsg("December Pre-Order settings saved.");
      setTimeout(() => setSettingsMsg(null), 3500);
    } catch (err: any) {
      setSettingsMsg(err instanceof Error ? err.message : "Could not update settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const pendingQuery = useQuery({
    queryKey: ["admin-preorders-pending-payments", passcode],
    queryFn: () => pendingPaymentsFn({ data: { passcode } }),
    refetchInterval: 15000,
    retry: 1,
    placeholderData: (previousData) => previousData,
  });

  const [selectedPendingPayment, setSelectedPendingPayment] = useState<{
    payment: any;
    preorder: any;
  } | null>(null);

  const allPreorders = query.data?.preorders || [];
  const role = query.data?.role || "owner";

  // Financial & Operational Metrics calculations
  const totalReceived = allPreorders.reduce((acc: number, o: any) => {
    const confirmedPaymentsSum = (o.payments || [])
      .filter((p: any) => p.confirmedByAdmin)
      .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
    return acc + Math.max(Number(o.amountPaid) || 0, confirmedPaymentsSum);
  }, 0);

  const totalPendingApproval = allPreorders.reduce((acc: number, o: any) => {
    return (
      acc +
      (o.payments || [])
        .filter((p: any) => !p.confirmedByAdmin)
        .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0)
    );
  }, 0);

  const totalExpectedValue = allPreorders.reduce(
    (acc: number, o: any) => acc + (Number(o.totalAmount) || 0),
    0,
  );
  const totalOwed = Math.max(0, totalExpectedValue - totalReceived);
  const totalBirds = allPreorders.reduce(
    (acc: number, o: any) => acc + (Number(o.quantity) || 0),
    0,
  );
  const totalCount = allPreorders.length;

  const slotReservedList = allPreorders.filter((o: any) => o.reservationType === "slot_reserved");
  const slotReservedCount = slotReservedList.length;
  const slotReservedBirds = slotReservedList.reduce(
    (acc: number, o: any) => acc + (Number(o.quantity) || 0),
    0,
  );

  const outrightList = allPreorders.filter((o: any) => o.reservationType === "outright");
  const outrightCount = outrightList.length;
  const outrightBirds = outrightList.reduce(
    (acc: number, o: any) => acc + (Number(o.quantity) || 0),
    0,
  );

  const freeList = allPreorders.filter((o: any) => o.reservationType === "free_reservation");
  const freeCount = freeList.length;
  const freeBirds = freeList.reduce((acc: number, o: any) => acc + (Number(o.quantity) || 0), 0);

  // Helper to format delivery date
  const formatDeliveryDate = (o: any) => {
    const raw = o.preferredDeliveryDate || o.preferredDate || o.deliveryDate;
    if (!raw || raw === "null" || raw === "undefined") return "Not Specified";
    try {
      const dObj = new Date(raw);
      if (!isNaN(dObj.getTime())) {
        return dObj.toLocaleDateString("en-NG", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
      return String(raw);
    } catch {
      return String(raw);
    }
  };

  // Extract unique delivery dates
  const uniqueDatesMap: { [date: string]: { date: string; count: number; birds: number } } = {};
  allPreorders.forEach((o: any) => {
    const d = formatDeliveryDate(o);
    if (!uniqueDatesMap[d]) {
      uniqueDatesMap[d] = { date: d, count: 0, birds: 0 };
    }
    uniqueDatesMap[d].count += 1;
    uniqueDatesMap[d].birds += Number(o.quantity) || 0;
  });
  const dateChips = Object.values(uniqueDatesMap).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#0F3D24]/5 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 text-[#3F8F3F]">
          <Gift size={18} />
          <span className="text-xs font-semibold uppercase tracking-widest">
            December Pre-Orders Overview
          </span>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-[#0F3D24]">
            December Holiday Pre-Orders Dashboard
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-[#0F3D24]/65">
            Track total reservations, amounts received, balance owed, and filter by customer chosen
            delivery dates.
          </p>
        </div>

        {/* Owner Campaign Settings Card */}
        {role === "owner" && (
          <div className="rounded-2xl border border-[#0F3D24]/15 bg-[#F7F5F0]/80 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F3D24]">
                    December Pre-Order Campaign Settings (Owner Only)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      preorderSettingsQuery.data?.isActive !== false
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {preorderSettingsQuery.data?.isActive !== false
                      ? "🟢 Active on Public Site & Admin"
                      : "🔴 Closed / Ended (Records Preserved)"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#0F3D24]/70">
                  Control when December Pre-Orders close. When deactivated or once the end date &
                  time passes, the public site banner and pre-order options are hidden automatically
                  while all existing records remain intact here.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => {
                    const next = !settingsEnabled;
                    setSettingsEnabled(next);
                    handleSavePreorderSettings(next, settingsEndDateTime);
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold transition shadow-sm ${
                    settingsEnabled
                      ? "bg-rose-600 text-white hover:bg-rose-700"
                      : "bg-[#3F8F3F] text-white hover:bg-[#347834]"
                  } disabled:opacity-50`}
                >
                  {settingsEnabled ? "Deactivate Pre-Orders Now" : "Activate Pre-Orders"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-[#0F3D24]/10">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-[11px] font-bold text-[#0F3D24] mb-1">
                  Automatic End Date & Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={settingsEndDateTime}
                  onChange={(e) => setSettingsEndDateTime(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D24]/20 bg-white px-3 py-2 text-xs font-semibold text-[#0F3D24] outline-none focus:border-[#3F8F3F]"
                />
              </div>
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => handleSavePreorderSettings(settingsEnabled, settingsEndDateTime)}
                className="rounded-xl bg-[#0F3D24] px-4 py-2 text-xs font-bold text-white hover:bg-[#165232] disabled:opacity-50 transition"
              >
                {savingSettings ? "Saving..." : "Save End Date & Time"}
              </button>
              {settingsEndDateTime && (
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => {
                    setSettingsEndDateTime("");
                    handleSavePreorderSettings(settingsEnabled, "");
                  }}
                  className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50 transition"
                >
                  Clear End Date
                </button>
              )}
              {settingsMsg && (
                <span className="text-xs font-bold text-[#3F8F3F]">{settingsMsg}</span>
              )}
            </div>
          </div>
        )}

        {/* Financial & Operational Summary Cards */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/10">
            <span className="text-[11px] font-extrabold text-[#0F3D24]/60 uppercase tracking-wider block">
              Total Pre-Orders
            </span>
            <p className="mt-1 text-2xl font-black text-[#0F3D24]">{totalCount}</p>
            <span className="text-[10px] text-[#0F3D24]/60 font-semibold">Active Reservations</span>
          </div>

          <div className="rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/10">
            <span className="text-[11px] font-extrabold text-[#0F3D24]/60 uppercase tracking-wider block">
              Total Birds Reserved
            </span>
            <p className="mt-1 text-2xl font-black text-[#3F8F3F]">{totalBirds.toLocaleString()}</p>
            <span className="text-[10px] text-[#3F8F3F] font-bold">Broilers & Poultry</span>
          </div>

          {role === "owner" ? (
            <>
              <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200/60">
                <span className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-wider block">
                  Total Received
                </span>
                <p className="mt-1 text-2xl font-black text-emerald-900">
                  ₦{totalReceived.toLocaleString()}
                </p>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  Deposits & Payments
                </span>
              </div>

              <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200/60">
                <span className="text-[11px] font-extrabold text-amber-800 uppercase tracking-wider block">
                  Total Balance Owed
                </span>
                <p className="mt-1 text-2xl font-black text-amber-900">
                  ₦{totalOwed.toLocaleString()}
                </p>
                <span className="text-[10px] text-amber-700 font-semibold">
                  Pending Fulfillment
                </span>
              </div>
            </>
          ) : (
            <div className="col-span-2 rounded-2xl bg-[#F7F5F0] p-4 ring-1 ring-[#0F3D24]/10 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-extrabold text-[#0F3D24]/60 uppercase tracking-wider block">
                  Financial Summary
                </span>
                <p className="text-xs font-semibold text-[#0F3D24]/70 mt-1">
                  Operational view active — ₦ amounts restricted for your account role.
                </p>
              </div>
              <Shield size={24} className="text-[#3F8F3F]" />
            </div>
          )}
        </div>

        {/* Visual Financial Donut Chart & Reservation Mode Breakdown */}
        <PreorderFinancialChart
          totalExpectedValue={totalExpectedValue}
          totalReceived={totalReceived}
          totalPendingApproval={totalPendingApproval}
          totalOwed={totalOwed}
          totalCount={totalCount}
          totalBirds={totalBirds}
          slotReservedCount={slotReservedCount}
          slotReservedBirds={slotReservedBirds}
          outrightCount={outrightCount}
          outrightBirds={outrightBirds}
          freeCount={freeCount}
          freeBirds={freeBirds}
          role={role}
        />

        {/* Delivery Date Timeline Selector */}
        <div className="space-y-2 pt-2 border-t border-[#0F3D24]/10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#0F3D24] uppercase tracking-wider flex items-center gap-1.5">
              <Calendar size={14} className="text-[#3F8F3F]" /> Preferred Delivery Date Timeline
            </span>
            {selectedDate !== "all" && (
              <button
                onClick={() => setSelectedDate("all")}
                className="text-[10px] font-bold text-[#3F8F3F] hover:underline"
              >
                Clear Date Filter (Show All)
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              onClick={() => setSelectedDate("all")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                selectedDate === "all"
                  ? "bg-[#0F3D24] text-white shadow-md ring-2 ring-[#3F8F3F]"
                  : "bg-[#F7F5F0] text-[#0F3D24]/70 hover:bg-[#0F3D24]/10"
              }`}
            >
              All Dates ({totalCount} orders · {totalBirds} birds)
            </button>
            {dateChips.map((chip) => (
              <button
                key={chip.date}
                onClick={() => setSelectedDate(chip.date)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                  selectedDate === chip.date
                    ? "bg-[#3F8F3F] text-white shadow-md ring-2 ring-[#0F3D24]"
                    : "bg-[#F7F5F0] text-[#0F3D24] hover:bg-[#3F8F3F]/20"
                }`}
              >
                <span>📅 {chip.date}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${selectedDate === chip.date ? "bg-white text-[#3F8F3F]" : "bg-[#0F3D24]/10 text-[#0F3D24]"}`}
                >
                  {chip.count} orders · {chip.birds} birds
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Pending Payments Alert */}
        {pendingQuery.data && pendingQuery.data.length > 0 && (
          <div className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <h3 className="font-semibold text-amber-800 mb-2">
              Payment Approvals Needed ({pendingQuery.data.length})
            </h3>
            <div className="space-y-2">
              {pendingQuery.data.map(({ payment, preorder }) => (
                <div
                  key={payment.id}
                  className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between rounded-xl bg-white p-3 text-sm ring-1 ring-amber-100"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-[#3F8F3F] text-base">
                        {preorder.preorderCode}
                      </span>
                      {role === "owner" && (
                        <span className="font-bold text-[#0F3D24]">
                          · ₦{payment.amount.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <span className="block text-xs text-slate-600 font-semibold">
                      {preorder.customerName} · {preorder.product} × {preorder.quantity}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPendingPayment({ payment, preorder })}
                      className="rounded-full bg-[#F7F5F0] px-3.5 py-1.5 text-xs font-bold text-[#0F3D24] ring-1 ring-[#0F3D24]/15 hover:bg-white transition flex items-center gap-1.5"
                    >
                      <Eye size={13} /> View Details
                    </button>
                    <button
                      onClick={async () => {
                        await confirmPaymentFn({ data: { passcode, paymentId: payment.id } });
                        pendingQuery.refetch();
                        query.refetch();
                      }}
                      className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
                    >
                      Approve
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm("Reject this payment?")) {
                          await deletePaymentFn({ data: { passcode, paymentId: payment.id } });
                          pendingQuery.refetch();
                          query.refetch();
                        }
                      }}
                      className="rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 transition"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedPendingPayment && (
        <PendingPaymentDetailsModal
          item={selectedPendingPayment}
          passcode={passcode}
          onClose={() => setSelectedPendingPayment(null)}
          onApproved={() => {
            pendingQuery.refetch();
            query.refetch();
          }}
          onRejected={() => {
            pendingQuery.refetch();
            query.refetch();
          }}
        />
      )}

      <div className="flex flex-col gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(search.trim());
          }}
          className="flex gap-2 w-full sm:max-w-md"
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone or code"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#3F8F3F] shadow-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#0F3D24] px-6 py-3 text-sm font-semibold text-white hover:bg-[#134a2c] transition shadow-sm"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All Orders", count: allPreorders.length },
            {
              id: "awaiting_approval",
              label: "Awaiting Payment Approval",
              count: allPreorders.filter(
                (o: any) =>
                  o.payments?.some((p: any) => !p.confirmedByAdmin) ||
                  o.paymentStatus === "submitted",
              ).length,
            },
            { id: "slot_reserved", label: "Slot Reserved", count: slotReservedCount },
            { id: "free_reservation", label: "Free", count: freeCount },
            { id: "outright", label: "Paid Outrightly", count: outrightCount },
            {
              id: "partially_paid",
              label: "Partially Paid",
              count: allPreorders.filter((o: any) => o.paymentStatus === "partially_paid").length,
            },
            {
              id: "fully_paid",
              label: "Fully Paid",
              count: allPreorders.filter((o: any) => o.paymentStatus === "fully_paid").length,
            },
            {
              id: "pending",
              label: "Pay Pending",
              count: allPreorders.filter((o: any) => o.paymentStatus === "pending").length,
            },
            {
              id: "delivery_pending",
              label: "Delivery Pending",
              count: allPreorders.filter((o: any) => o.deliveryStatus === "pending").length,
            },
            {
              id: "delivered",
              label: "Delivered",
              count: allPreorders.filter((o: any) => o.deliveryStatus === "delivered").length,
            },
          ].map((f) => {
            return (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-widest transition-all ${
                  filter === f.id
                    ? "bg-[#0F3D24] text-white shadow-md ring-2 ring-[#3F8F3F]"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {f.label}{" "}
                {f.count > 0 && (
                  <span
                    className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${filter === f.id ? "bg-white/20 text-white" : "bg-[#0F3D24]/10 text-[#0F3D24]"}`}
                  >
                    ({f.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {query.isError && !query.data && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <strong className="block mb-1">Failed to load pre-orders:</strong>
          {query.error instanceof Error ? query.error.message : "Unknown error occurred"}
        </div>
      )}

      {query.isLoading && (
        <p className="text-center text-sm text-[#0F3D24]/60 py-10">Loading pre-orders...</p>
      )}

      {query.data && (
        <div className="space-y-4">
          {(() => {
            const list = query.data.preorders.filter((o: any) => {
              if (selectedDate !== "all") {
                const dateVal = formatDeliveryDate(o);
                if (dateVal !== selectedDate) return false;
              }
              if (filter === "awaiting_approval") {
                return (
                  o.payments?.some((p: any) => !p.confirmedByAdmin) ||
                  o.paymentStatus === "submitted"
                );
              }
              return true;
            });
            return (
              <>
                {selectedDate !== "all" && (
                  <div className="rounded-2xl bg-[#3F8F3F]/10 p-4 text-xs font-bold text-[#0F3D24] ring-1 ring-[#3F8F3F]/30 flex items-center justify-between">
                    <span>
                      Showing {list.length} pre-orders scheduled for delivery on 📅 {selectedDate} (
                      {list.reduce((acc: number, item: any) => acc + (item.quantity || 0), 0)} total
                      birds)
                    </span>
                    <button
                      onClick={() => setSelectedDate("all")}
                      className="text-[#3F8F3F] underline text-[11px]"
                    >
                      Show All Dates
                    </button>
                  </div>
                )}
                {list.map((o: any) => (
                  <PreorderRow
                    key={o.id}
                    preorder={o}
                    passcode={passcode}
                    role={query.data.role}
                    batches={batchesQuery.data || []}
                    onSaved={() => query.refetch()}
                  />
                ))}
                {list.length === 0 && (
                  <p className="text-center text-sm text-[#0F3D24]/60 py-10">
                    No pre-orders found matching your filters.
                  </p>
                )}
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

function PreorderRow({
  preorder,
  passcode,
  role,
  batches,
  onSaved,
}: {
  preorder: any;
  passcode: string;
  role: string;
  batches?: FarmBatch[];
  onSaved: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState(preorder.deliveryStatus);
  const [customNote, setCustomNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [customerName, setCustomerName] = useState(preorder.customerName);
  const [phone, setPhone] = useState(preorder.phone);
  const [address, setAddress] = useState(preorder.address);
  const [notes, setNotes] = useState(preorder.notes ?? "");
  const [showReminderModal, setShowReminderModal] = useState(false);

  const updateDeliveryFn = useServerFn(adminUpdatePreorderDelivery);
  const addPaymentFn = useServerFn(adminAddPreorderPayment);
  const correctFn = useServerFn(adminCorrectPreorder);
  const deleteFn = useServerFn(adminDeletePreorder);
  const confirmPaymentFn = useServerFn(adminConfirmPreorderPayment);
  const deletePaymentFn = useServerFn(adminDeletePreorderPayment);
  const assignPreorderBatchFn = useServerFn(adminAssignPreorderBatch);

  const assignBatchMut = useMutation({
    mutationFn: (batchId: string | null) =>
      assignPreorderBatchFn({ data: { passcode, id: preorder.id, batchId } }),
    onSuccess: () => onSaved(),
  });

  const mutation = useMutation({
    mutationFn: () =>
      updateDeliveryFn({ data: { passcode, preorderId: preorder.id, deliveryStatus } }),
    onSuccess: () => onSaved(),
  });

  const correctionMutation = useMutation({
    mutationFn: () =>
      correctFn({
        data: {
          passcode,
          preorderId: preorder.id,
          customerName,
          phone,
          address,
          notes: notes || null,
        },
      }),
    onSuccess: () => {
      setEditing(false);
      onSaved();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteFn({ data: { passcode, preorderId: preorder.id } }),
    onSuccess: onSaved,
  });

  const dirty = deliveryStatus !== preorder.deliveryStatus;

  const getWaLink = (overrides?: any) => {
    const status = overrides?.deliveryStatus ?? preorder.deliveryStatus;
    const digits = preorder.phone.replace(/\D+/g, "");
    const first = preorder.customerName.split(" ")[0];
    let msg = `Hi ${first}, your December pre-order ${preorder.preorderCode} status update:\n`;
    if (status === "delivered") {
      msg +=
        "Your order has been delivered! Thank you for choosing Dignity Agro Farms. Happy Holidays!";
    } else {
      msg += "Your order is pending delivery. We will reach out when it is ready.";
    }
    if (customNote) msg += `\nNote: ${customNote}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const saveAndNotify = () => {
    window.open(getWaLink({ deliveryStatus }), "_blank", "noopener,noreferrer");
    mutation.mutate();
  };

  return (
    <div className="rounded-3xl bg-white shadow-sm ring-1 ring-[#0F3D24]/10 transition-all overflow-hidden">
      {/* Collapsed Header Button */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className={`w-full text-left p-4 sm:p-5 flex flex-col gap-3 transition-colors ${
          expanded ? "bg-[#F7F5F0]/60 border-b border-[#0F3D24]/10" : "hover:bg-[#F7F5F0]/30"
        }`}
      >
        {/* Top Row: Code, Badges & Chevron */}
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base sm:text-lg font-extrabold text-[#3F8F3F]">
              {preorder.preorderCode}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 ring-1 ring-amber-300">
              🎄 December Pre-Order
            </span>
            {preorder.batchName ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                <Layers size={12} /> {preorder.batchName}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">
                Unassigned Batch
              </span>
            )}
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0F3D24]/70 ring-1 ring-[#0F3D24]/10 ml-auto">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </div>

        {/* Second Row: Customer Details */}
        <div className="space-y-0.5">
          <div className="text-sm">
            <span className="font-bold text-[#0F3D24]">{preorder.customerName}</span> ·{" "}
            <a
              href={`tel:${preorder.phone}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[#3F8F3F] font-semibold hover:underline"
            >
              {preorder.phone}
            </a>
          </div>
          <div className="text-xs text-[#0F3D24]/70 truncate max-w-md">{preorder.address}</div>
          {preorder.notes && (
            <div className="text-xs italic text-[#0F3D24]/60">"{preorder.notes}"</div>
          )}
        </div>

        {/* Third Row: Financial & Reservation Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#0F3D24]/5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              {preorder.reservationType.replace("_", " ")}
            </span>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                preorder.paymentStatus === "fully_paid"
                  ? "bg-emerald-100 text-emerald-800"
                  : preorder.paymentStatus === "partially_paid"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              {preorder.paymentStatus.replace("_", " ")}
            </span>
          </div>

          <div className="text-xs flex items-center gap-3 font-medium">
            <span className="text-[#0F3D24]">
              Total: <strong>₦{preorder.totalAmount.toLocaleString()}</strong>
            </span>
            <span className="text-[#3F8F3F]">
              Paid: <strong>₦{preorder.amountPaid.toLocaleString()}</strong>
            </span>
            <span className="text-red-600">
              Bal: <strong>₦{preorder.balance.toLocaleString()}</strong>
            </span>
          </div>
        </div>
      </button>

      {/* Expanded Operational Section Body */}
      {expanded && (
        <div className="p-5 sm:p-6 space-y-4">
          {/* Move to Batch Dropdown Control */}
          {batches && batches.length > 0 && role !== "staff" && (
            <div className="flex items-center gap-2 text-xs bg-[#F7F5F0] p-3 rounded-2xl ring-1 ring-[#0F3D24]/10">
              <span className="font-bold text-[#0F3D24]">Move to Batch:</span>
              <select
                value={preorder.batchId || ""}
                onChange={(e) => assignBatchMut.mutate(e.target.value || null)}
                disabled={assignBatchMut.isPending}
                className="rounded-xl border border-[#0F3D24]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D24] outline-none focus:border-[#3F8F3F]"
              >
                <option value="">Unassigned</option>
                {batches
                  .filter((b) => b.status === "active" || b.id === preorder.batchId)
                  .map((b) => (
                    <option key={b.id} value={b.id} disabled={b.status !== "active"}>
                      {b.batchName} ({b.batchType}){b.status !== "active" ? " (Closed)" : ""}
                    </option>
                  ))}
              </select>
              {assignBatchMut.isPending && (
                <Loader2 size={12} className="animate-spin text-[#3F8F3F]" />
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#F7F5F0] p-4 text-sm space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#0F3D24]">
                {preorder.product} × {preorder.quantity}
              </span>
            </div>
            {preorder.preferredDeliveryDate && (
              <div className="flex justify-between text-xs text-[#0F3D24]/70 pt-1 border-t border-[#0F3D24]/5">
                <span>Preferred Delivery Date</span>
                <span className="font-semibold text-[#0F3D24]">
                  {new Date(preorder.preferredDeliveryDate).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>

          {preorder.payments && preorder.payments.length > 0 && (
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[#0F3D24]/10 space-y-3">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#0F3D24]/60">
                Payment Installments
              </h4>
              <div className="space-y-2">
                {preorder.payments.map((p: any, i: number) => (
                  <div
                    key={p.id}
                    className={`flex flex-col gap-2 sm:flex-row sm:items-center justify-between text-sm border-b pb-2 last:border-0 last:pb-0 ${p.confirmedByAdmin ? "border-[#0F3D24]/5" : "border-amber-200 bg-amber-50 rounded-xl p-3"}`}
                  >
                    <div>
                      <div
                        className={`font-semibold ${p.confirmedByAdmin ? "text-[#0F3D24]" : "text-amber-800"}`}
                      >
                        ₦{p.amount.toLocaleString()}{" "}
                        {p.confirmedByAdmin ? "" : "(Pending Approval)"}
                      </div>
                      <div className="text-[10px] text-[#0F3D24]/60">
                        {new Date(p.paymentDate).toLocaleDateString()} · Ref: {p.paymentReference}
                      </div>
                    </div>
                    {p.confirmedByAdmin ? (
                      <button
                        onClick={async () => {
                          setDownloadingPdf(p.id);
                          try {
                            // find the visual index of this confirmed payment among other confirmed payments
                            const visualIndex =
                              preorder.payments
                                .filter((x: any) => x.confirmedByAdmin)
                                .findIndex((x: any) => x.id === p.id) + 1;
                            await downloadPdf(
                              preorderPaymentReceiptHtml(preorder, p, visualIndex),
                              `receipt_${preorder.preorderCode}_${p.amount}.pdf`,
                            );
                          } catch (e: any) {
                            alert("PDF Error: " + (e.message || String(e)));
                          } finally {
                            setDownloadingPdf(null);
                          }
                        }}
                        disabled={downloadingPdf === p.id}
                        className="flex items-center gap-1 rounded bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#3F8F3F] hover:bg-[#3F8F3F]/10 disabled:opacity-50 transition-all"
                      >
                        {downloadingPdf === p.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Download size={12} />
                        )}
                        {downloadingPdf === p.id ? "Preparing PDF..." : "Receipt PDF"}
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            await confirmPaymentFn({ data: { passcode, paymentId: p.id } });
                            onSaved();
                          }}
                          className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
                        >
                          Approve
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm("Reject this payment?")) {
                              await deletePaymentFn({ data: { passcode, paymentId: p.id } });
                              onSaved();
                            }
                          }}
                          className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 transition"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
              Delivery Status
              <select
                value={deliveryStatus}
                onChange={(e) => setDeliveryStatus(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-[#F7F5F0] px-3 py-2 text-sm font-semibold outline-none focus:border-[#3F8F3F]"
              >
                <option value="pending">Pending</option>
                <option value="delivered">Delivered</option>
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
              WhatsApp Note (optional)
              <input
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. ETA tomorrow afternoon"
                className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#3F8F3F]"
              />
            </label>
            <div className="flex items-end">
              <button
                onClick={() => mutation.mutate()}
                disabled={!dirty || mutation.isPending}
                className="w-full rounded-full bg-[#0F3D24] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#134a2c] disabled:opacity-50 sm:w-auto"
              >
                {mutation.isPending ? "Saving…" : "Save Only"}
              </button>
            </div>
          </div>

          {mutation.isError && (
            <p className="mt-2 text-sm text-red-600">{(mutation.error as Error).message}</p>
          )}
          {mutation.isSuccess && !dirty && <p className="mt-2 text-sm text-[#3F8F3F]">Saved.</p>}

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#0F3D24]/10 pt-4">
            <button
              onClick={saveAndNotify}
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#1eb856] disabled:opacity-50"
            >
              <MessageCircle size={16} />{" "}
              {dirty ? "Save & notify on WhatsApp" : "Notify customer on WhatsApp"}
            </button>
            <button
              type="button"
              onClick={() => setShowReminderModal(true)}
              className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700 transition"
            >
              <MessageSquare size={16} /> Send SMS / Payment Reminder
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  setDownloadingPdf("complete");
                  const confirmedPayments =
                    preorder.payments?.filter((p: any) => p.confirmedByAdmin) || [];
                  await downloadPdf(
                    preorderCompleteReceiptHtml(preorder, confirmedPayments),
                    `receipt_${preorder.preorderCode}.pdf`,
                  );

                  const cleanPhone = preorder.phone.replace(/\D+/g, "");
                  const waPhone = cleanPhone.startsWith("0")
                    ? "234" + cleanPhone.slice(1)
                    : cleanPhone;
                  const receiptUrl = `${window.location.origin}/receipt/${preorder.preorderCode}?code=${preorder.preorderCode}`;
                  const text = `🧾 *Dignity Agro Farms Official Pre-Order Receipt*\n\nCustomer: ${preorder.customerName}\nPre-Order Code: ${preorder.preorderCode}\nProduct: ${preorder.product} × ${preorder.quantity}\nTotal Amount: ₦${preorder.totalAmount.toLocaleString()}\nAmount Paid: ₦${preorder.amountPaid.toLocaleString()}\nBalance Outstanding: ₦${preorder.balance.toLocaleString()}\n\n📄 *View & Print Web PDF Receipt:* ${receiptUrl}\n\nThank you for pre-ordering with Dignity Agro Farms! Happy Holidays! 🎄`;

                  window.open(
                    `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
                } catch (err: any) {
                  alert("Failed to generate PDF receipt: " + (err?.message || String(err)));
                } finally {
                  setDownloadingPdf(null);
                }
              }}
              disabled={downloadingPdf === "complete"}
              className="inline-flex items-center gap-2 rounded-full bg-[#25D366]/15 px-4 py-2 text-xs font-bold text-[#0F3D24] ring-1 ring-[#25D366]/30 hover:bg-[#25D366]/25 disabled:opacity-50 transition"
            >
              {downloadingPdf === "complete" ? (
                <Loader2 size={14} className="animate-spin text-[#25D366]" />
              ) : (
                <Share2 size={14} className="text-[#25D366]" />
              )}
              {downloadingPdf === "complete"
                ? "Generating PDF Receipt..."
                : "Share Receipt to WhatsApp"}
            </button>
            <a
              href={getWaLink()}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#0F3D24]/60 underline hover:text-[#0F3D24]"
            >
              Open message
            </a>
            <button
              onClick={async () => {
                const amt = prompt("Enter amount to add manually (e.g. 3500):");
                if (!amt) return;
                const ref = prompt("Enter payment reference (optional):");
                try {
                  await addPaymentFn({
                    data: {
                      passcode,
                      preorderId: preorder.id,
                      amount: parseInt(amt, 10),
                      paymentReference: ref || `MANUAL_ADD_${Date.now()}`,
                    },
                  });
                  onSaved();
                } catch (err) {
                  alert(err instanceof Error ? err.message : "Failed to add manual payment");
                }
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
            >
              <span className="text-emerald-700">＋ Add manual payment</span>
            </button>
            {role === "owner" && (
              <>
                <button
                  type="button"
                  onClick={() => setEditing((value) => !value)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#0F3D24] ring-1 ring-[#0F3D24]/10 hover:bg-white"
                >
                  <Pencil size={14} /> {editing ? "Close correction" : "Correct details"}
                </button>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete pre-order ${preorder.preorderCode}? This cannot be undone.`,
                      )
                    )
                      deleteMutation.mutate();
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 size={14} /> Delete pre-order
                </button>
              </>
            )}
            <div className="w-full mt-2">
              <button
                onClick={async () => {
                  setDownloadingPdf("complete");
                  try {
                    await downloadPdf(
                      preorderCompleteReceiptHtml(
                        preorder,
                        preorder.payments?.filter((p: any) => p.confirmedByAdmin) || [],
                      ),
                      `complete_receipt_${preorder.preorderCode}.pdf`,
                    );
                  } catch (e: any) {
                    alert("PDF Error: " + (e.message || String(e)));
                  } finally {
                    setDownloadingPdf(null);
                  }
                }}
                disabled={downloadingPdf === "complete"}
                className="inline-flex items-center gap-2 rounded-full bg-[#3F8F3F]/10 px-4 py-2 text-xs font-bold text-[#0F3D24] ring-1 ring-[#3F8F3F]/30 hover:bg-[#3F8F3F]/20 disabled:opacity-50 transition-all"
              >
                {downloadingPdf === "complete" ? (
                  <Loader2 size={14} className="text-[#3F8F3F] animate-spin" />
                ) : (
                  <FileText size={14} className="text-[#3F8F3F]" />
                )}
                {downloadingPdf === "complete"
                  ? "Generating Master PDF..."
                  : "Download Complete Receipt PDF"}
              </button>
            </div>
          </div>

          {role === "owner" && editing && (
            <div className="mt-4 grid gap-3 rounded-2xl bg-[#F7F5F0] p-4 sm:grid-cols-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Customer name
                <input
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F]">
                Phone
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F] sm:col-span-2">
                Address
                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#3F8F3F] sm:col-span-2">
                Notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="mt-1 block min-h-20 w-full rounded-xl border border-[#0F3D24]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#3F8F3F]"
                />
              </label>
              <button
                type="button"
                disabled={correctionMutation.isPending}
                onClick={() => correctionMutation.mutate()}
                className="rounded-full bg-[#3F8F3F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"
              >
                {correctionMutation.isPending ? "Saving correction…" : "Save correction"}
              </button>
              {correctionMutation.isError && (
                <p className="text-sm text-red-600 sm:col-span-2">
                  {(correctionMutation.error as Error).message}
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {showReminderModal && (
        <ReminderModal
          isOpen={showReminderModal}
          onClose={() => setShowReminderModal(false)}
          targetType="preorder"
          recipientName={preorder.customerName}
          recipientPhone={preorder.phone}
          orderCode={preorder.preorderCode}
          totalAmount={preorder.totalAmount}
          amountPaid={preorder.amountPaid}
          balance={preorder.balance}
          notes={preorder.notes}
        />
      )}
    </div>
  );
}

function PendingPaymentDetailsModal({
  item,
  passcode,
  onClose,
  onApproved,
  onRejected,
}: {
  item: { payment: any; preorder: any };
  passcode: string;
  onClose: () => void;
  onApproved: () => void;
  onRejected: () => void;
}) {
  const { payment, preorder } = item;
  const confirmPaymentFn = useServerFn(adminConfirmPreorderPayment);
  const deletePaymentFn = useServerFn(adminDeletePreorderPayment);
  const [loading, setLoading] = useState(false);

  const handleApprove = async () => {
    setLoading(true);
    try {
      await confirmPaymentFn({ data: { passcode, paymentId: payment.id } });
      onApproved();
      onClose();
    } catch (err: any) {
      alert("Failed to approve payment: " + (err?.message || String(err)));
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (
      !confirm(
        `Reject payment of ₦${payment.amount.toLocaleString()} for order ${preorder.preorderCode}?`,
      )
    )
      return;
    setLoading(true);
    try {
      await deletePaymentFn({ data: { passcode, paymentId: payment.id } });
      onRejected();
      onClose();
    } catch (err: any) {
      alert("Failed to reject payment: " + (err?.message || String(err)));
    } finally {
      setLoading(false);
    }
  };

  const cleanPhone = preorder.phone ? preorder.phone.replace(/\D+/g, "") : "";
  const waPhone = cleanPhone.startsWith("0") ? "234" + cleanPhone.slice(1) : cleanPhone;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#0F3D24] px-6 py-4 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-lg font-bold text-amber-300">
                {preorder.preorderCode}
              </span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/30">
                Awaiting Payment Approval
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">Pre-Order Payment Verification</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-sm">
          {/* Pending Payment Card Banner */}
          <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 border-l-4 border-amber-500 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
                Payment Submitted
              </span>
              <span className="text-xl font-extrabold text-[#0F3D24]">
                ₦{payment.amount?.toLocaleString()}
              </span>
              <span className="block text-xs text-amber-900/70 mt-0.5">
                Submitted on {new Date(payment.paymentDate || Date.now()).toLocaleDateString()}
              </span>
            </div>
            <span className="rounded-xl bg-amber-200/80 text-amber-900 px-3 py-1 text-xs font-extrabold uppercase">
              Pending Admin Approval
            </span>
          </div>

          {/* Customer Details */}
          <div className="rounded-2xl bg-[#F7F5F0] p-4 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#0F3D24]/60">
              Customer Information
            </h4>
            <div className="font-bold text-[#0F3D24] text-base">{preorder.customerName}</div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <a
                href={`tel:${preorder.phone}`}
                className="inline-flex items-center gap-1 font-mono font-bold text-[#3F8F3F] hover:underline"
              >
                <Phone size={13} /> {preorder.phone}
              </a>
              {waPhone && (
                <a
                  href={`https://wa.me/${waPhone}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#25D366] hover:underline"
                >
                  <MessageCircle size={13} /> Chat on WhatsApp
                </a>
              )}
            </div>
            <div className="text-xs text-slate-600 pt-1 border-t border-[#0F3D24]/5">
              <span className="font-semibold text-[#0F3D24]">Delivery Address:</span>{" "}
              {preorder.address || "Owerri, Imo State"}
            </div>
            {preorder.notes && (
              <div className="text-xs italic text-slate-500">"{preorder.notes}"</div>
            )}
          </div>

          {/* Order Summary */}
          <div className="rounded-2xl bg-white p-4 ring-1 ring-[#0F3D24]/10 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#0F3D24]/60">
              Order Summary
            </h4>
            <div className="flex justify-between items-center font-bold text-[#0F3D24]">
              <span>
                {preorder.product} × {preorder.quantity}
              </span>
              <span>
                ₦
                {(preorder.unitPrice
                  ? preorder.unitPrice * preorder.quantity
                  : preorder.totalAmount
                ).toLocaleString()}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs text-center font-medium">
              <div className="p-2 rounded-xl bg-slate-50">
                <span className="block text-[10px] text-slate-500 uppercase">Total Order</span>
                <span className="font-bold text-[#0F3D24]">
                  ₦{preorder.totalAmount?.toLocaleString()}
                </span>
              </div>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-800">
                <span className="block text-[10px] text-emerald-600 uppercase">Paid So Far</span>
                <span className="font-bold">₦{preorder.amountPaid?.toLocaleString()}</span>
              </div>
              <div className="p-2 rounded-xl bg-red-50 text-red-700">
                <span className="block text-[10px] text-red-500 uppercase">Balance Due</span>
                <span className="font-bold">₦{preorder.balance?.toLocaleString()}</span>
              </div>
            </div>
            {preorder.preferredDeliveryDate && (
              <div className="text-xs text-slate-500 pt-2 flex justify-between border-t border-slate-100 mt-2">
                <span>Preferred Delivery Date:</span>
                <span className="font-semibold text-[#0F3D24]">
                  {new Date(preorder.preferredDeliveryDate).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>

          {/* Payment System Reference */}
          <div className="text-xs text-slate-500 px-1">
            <span className="font-semibold text-slate-700">Bank Payment Reference:</span>{" "}
            <span className="font-mono text-[11px] text-slate-600">{payment.paymentReference}</span>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={handleReject}
            disabled={loading}
            className="rounded-full bg-red-50 px-5 py-2.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50 transition"
          >
            Reject Payment
          </button>
          <button
            onClick={handleApprove}
            disabled={loading}
            className="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-md disabled:opacity-50 transition flex items-center gap-2"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            <span>Approve Payment</span>
          </button>
        </div>
      </div>
    </div>
  );
}
