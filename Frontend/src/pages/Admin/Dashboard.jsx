import { Activity, Bell, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, CreditCard, Eye, IndianRupee, LayoutDashboard, LockKeyhole, LogOut, Menu, MessageSquare, Package, Phone, RefreshCw, Search, Settings, ShieldCheck, Store, Truck, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import toast from "react-hot-toast";

import { useAuth } from "../../context/AuthContext";
import {
  getPendingRiders,
  getPendingShops,
  getRejectedRiders,
  getRejectedShops,
  getVerifiedRiders,
  getVerifiedShops,
  getRiderDetails,
  getShopDetails,
  getAdminActivityLogs,
  getAdminAccounts,
  getAdminComplaints,
  getAdminOrders,
  getAdminOverview,
  getAdminPermissionProfile,
  getAdminUserDetails,
  getAdminUsers,
  getManualPayoutQueue,
  getManualPayoutDetails,
  getManualPayoutRequestDetails,
  approveManualPayoutRequest,
  clearAdminSensitiveActionToken,
  rejectManualPayoutRequest,
  markManualPayoutRequestPaid,
  rejectRider,
  rejectShop,
  suspendRider,
  suspendShop,
  updateAdminComplaint,
  updateAdminUserStatus,
  unverifyRider,
  unverifyShop,
  verifyRider,
  verifyShop,
  reviewMedicineCompliance,
  getShopVerificationDocuments,
  getRiderVerificationDocuments,
  requestAdminSensitiveOtp,
  updateAdminAccessLevel,
  updateAdminShop,
  updateAdminUserProfile,
  verifyAdminSensitiveOtp,
} from "../../api/adminApi";

const getId = (item) => item?._id || item?.id;
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const dateLabel = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const isSuspended = (item, type) => type === "shop" ? item.status === "suspended" : item.isSuspended === true;

const StatusBadge = ({ status }) => {
  const normalized = String(status || "unknown").toLowerCase().replaceAll("_", " ");
  const tone = ["approved", "verified", "delivered", "resolved", "paid", "active"].includes(normalized)
    ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
    : ["rejected", "cancelled", "suspended", "failed", "blocked"].includes(normalized)
      ? "bg-rose-50 text-rose-700 ring-rose-100"
      : ["in progress", "processing", "preparing", "pending", "placed", "accepted"].includes(normalized)
        ? "bg-amber-50 text-amber-800 ring-amber-100"
        : "bg-slate-100 text-slate-600 ring-slate-200";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${tone}`}>{normalized}</span>;
};

const EmptyState = ({ title, detail }) => (
  <div className="rounded-2xl border border-dashed border-[#dce4dc] bg-white px-6 py-12 text-center">
    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#f1f5f1] text-[#52705a]"><Package size={20} /></div>
    <p className="mt-3 font-semibold text-[#26352A]">{title}</p>
    {detail && <p className="mt-1 text-sm text-[#778276]">{detail}</p>}
  </div>
);

const OrderDetails = ({ order, onClose }) => {
  if (!order) return null;
  const address = order.deliveryAddress || {};
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#102016]/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="order-details-heading" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
      <header className="flex items-start justify-between gap-4 border-b border-[#edf0eb] pb-4"><div><p className="text-xs font-medium uppercase tracking-wide text-[#778276]">Order details</p><h2 id="order-details-heading" className="mt-1 text-lg font-bold text-[#26352A]">#{order._id}</h2></div><button type="button" onClick={onClose} className="rounded-lg p-2 text-[#778276] hover:bg-[#f1f5f1]" aria-label="Close order details"><X size={18} /></button></header>
      <div className="mt-4 grid gap-3 sm:grid-cols-2"><DetailRow label="Shop" value={`${order.shopName || "—"} · ${order.shopPhone || "No phone"}`} /><DetailRow label="Customer" value={order.deliveryAddress?.fullName} /><DetailRow label="Order status" value={order.status} /><DetailRow label="Payment" value={`${order.paymentMethod || "—"} · ${order.paymentStatus || "—"}`} /><DetailRow label="Created" value={order.createdAt ? new Date(order.createdAt).toLocaleString("en-IN") : "—"} /><DetailRow label="Total" value={money(order.totalAmount)} /><DetailRow label="Rider" value={order.riderName || "Not assigned"} /><DetailRow label="Delivery address" value={address.formattedAddress || "—"} /></div>
      <div className="mt-5"><h3 className="mb-2 text-sm font-semibold text-[#26352A]">Items</h3>{order.items?.length ? <div className="divide-y divide-[#edf0eb] rounded-xl border border-[#eae4d8] px-3">{order.items.map((item, index) => <div key={`${item.itemId || item.name}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium text-[#26352A]">{item.name || "Item"}</p><p className="mt-0.5 text-xs text-[#778276]">Qty {item.quantity || 0}</p></div><span className="font-semibold text-[#26352A]">{money(item.total ?? Number(item.price || 0) * Number(item.quantity || 0))}</span></div>)}</div> : <p className="rounded-xl bg-[#f7f9f7] p-4 text-sm text-[#778276]">No item details were returned.</p>}</div>
      {order.cancellation?.reason && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Cancellation: {order.cancellation.reason}</div>}
    </section>
  </div>;
};

const TableFrame = ({ children }) => (
  <div className="overflow-x-auto rounded-xl border border-[#eae4d8]">
    <table className="w-full min-w-[680px] border-collapse text-left text-sm">{children}</table>
  </div>
);

const SortableTable = ({ rows, columns, rowKey, pageSize = 10 }) => {
  const [sortKey, setSortKey] = useState(columns[0]?.key);
  const [sortDirection, setSortDirection] = useState(1);
  const [page, setPage] = useState(0);
  const sorted = useMemo(() => [...rows].sort((a, b) => {
    const column = columns.find((item) => item.key === sortKey);
    const left = column?.sortValue ? column.sortValue(a) : a[sortKey];
    const right = column?.sortValue ? column.sortValue(b) : b[sortKey];
    if (left == null) return 1;
    if (right == null) return -1;
    return (typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right), "en", { sensitivity: "base" })) * sortDirection;
  }), [rows, columns, sortKey, sortDirection]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const activePage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(activePage * pageSize, (activePage + 1) * pageSize);

  return <>
    <TableFrame><thead className="bg-[#f7f9f7] text-[11px] uppercase tracking-wide text-[#778276]"><tr>{columns.map((column) => <th key={column.key} className={`px-4 py-3 ${column.align === "right" ? "text-right" : ""}`}><button type="button" onClick={() => { if (sortKey === column.key) setSortDirection((value) => value * -1); else { setSortKey(column.key); setSortDirection(1); } }} className="inline-flex items-center gap-1 font-semibold hover:text-[#26352A]">{column.label}{sortKey === column.key ? (sortDirection > 0 ? "↑" : "↓") : ""}</button></th>)}</tr></thead><tbody>{pageRows.map((row) => <tr key={rowKey(row)} className="border-t border-[#edf0eb] hover:bg-[#fbfcfb]">{columns.map((column) => <td key={column.key} className={`px-4 py-3 ${column.align === "right" ? "text-right" : ""}`}>{column.render ? column.render(row) : row[column.key] ?? "—"}</td>)}</tr>)}</tbody></TableFrame>
    <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[#778276]"><span>Showing {sorted.length ? activePage * pageSize + 1 : 0}–{Math.min((activePage + 1) * pageSize, sorted.length)} of {sorted.length}</span><div className="flex items-center gap-2"><button type="button" disabled={activePage === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e7e2] px-2.5 disabled:opacity-40"><ChevronLeft size={14} />Previous</button><button type="button" disabled={activePage >= pageCount - 1} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e7e2] px-2.5 disabled:opacity-40">Next<ChevronRight size={14} /></button></div></div>
  </>;
};

const EntityManagement = ({ type, pending, verified, rejected, onDetails, onSuspend, busy, search, setSearch, canManage }) => {
  const [status, setStatus] = useState("all");
  const title = type === "shop" ? "Shops management" : "Riders management";
  const entityLabel = type === "shop" ? "shop" : "rider";
  const rejectedItems = rejected.map((item) => ({ ...item, status: "rejected" }));
  const all = [...pending, ...verified, ...rejectedItems];
  const activeItems = status === "pending" ? pending : status === "rejected" ? rejectedItems : status === "suspended" ? verified.filter((item) => isSuspended(item, type)) : status === "verified" ? verified.filter((item) => !isSuspended(item, type)) : all;
  const filtered = activeItems.filter((item) => !search || [item.name, item.businessName, item.phone, item.phoneNumber, item.shopType, item.autoLocation?.formattedAddress].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())));
  const statuses = [["all", "All", all.length], ["pending", "Pending", pending.length], ["verified", "Verified", verified.filter((item) => !isSuspended(item, type)).length], ["rejected", "Rejected", rejectedItems.length], ["suspended", "Suspended", verified.filter((item) => isSuspended(item, type)).length]];
  const columns = [
    { key: "name", label: type === "shop" ? "Shop / owner" : "Rider", sortValue: (item) => item.name || item.businessName, render: (item) => <div><p className="font-semibold text-[#26352A]">{item.name || item.businessName || "Unnamed"}</p><p className="mt-0.5 text-xs text-[#899389]">{type === "shop" ? `${item.ownerId?.fullName || "Owner name unavailable"} · ${item.ownerId?.phone || item.phone || "No phone"}` : item.phoneNumber || "Contact unavailable"}</p></div> },
    { key: "category", label: type === "shop" ? "Category & location" : "Verification", sortValue: (item) => item.shopType || item.verificationStatus, render: (item) => <div><p className="capitalize text-[#546357]">{type === "shop" ? (item.shopType || "—") : (item.verificationStatus || (item.isVerified ? "approved" : "pending"))}</p><p className="mt-0.5 max-w-56 truncate text-xs text-[#899389]">{type === "shop" ? (item.autoLocation?.formattedAddress || "Location not provided") : "Identity document details restricted"}</p></div> },
    { key: "createdAt", label: "Applied", sortValue: (item) => new Date(item.createdAt || 0).getTime(), render: (item) => <span className="text-[#778276]">{dateLabel(item.createdAt)}</span> },
    { key: "status", label: "Status", sortValue: (item) => isSuspended(item, type) ? "suspended" : item.status || item.verificationStatus || (item.isVerified ? "approved" : "pending"), render: (item) => <StatusBadge status={isSuspended(item, type) ? "suspended" : item.status || item.verificationStatus || (item.isVerified ? "approved" : "pending")} /> },
    { key: "actions", label: "Actions", align: "right", render: (item) => <div className="flex justify-end gap-2"><button type="button" onClick={() => onDetails(item, item.isVerified === true)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef]">View details</button>{canManage && item.isVerified && <button type="button" disabled={busy === `${type}:${getId(item)}`} onClick={() => onSuspend(type, getId(item), item)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#546357] hover:bg-[#f7f9f7] disabled:opacity-50">{isSuspended(item, type) ? "Activate" : "Suspend"}</button>}</div> },
  ];

  return <section className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-[#26352A]">{title}</h2><p className="mt-1 text-xs text-[#778276]">Review applications, inspect verification documents, and manage active {entityLabel}s.</p></div><div className="relative w-full sm:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#899389]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${entityLabel}s`} className="h-10 w-full rounded-xl border border-[#e2e7e2] pl-9 pr-3 text-sm outline-none focus:border-[#059669]" /></div></div>
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-[#edf0eb]">{statuses.map(([key, label, count]) => <button key={key} type="button" onClick={() => setStatus(key)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold ${status === key ? "border-[#059669] text-[#17734d]" : "border-transparent text-[#778276] hover:text-[#26352A]"}`}>{label}<span className="rounded-full bg-[#f1f5f1] px-1.5 py-0.5 text-[10px]">{count}</span></button>)}</div>
    {filtered.length === 0 ? <EmptyState title={search ? `No matching ${entityLabel}s` : `No ${status === "all" ? "" : `${status} `}${entityLabel}s`} detail="Applications and verified accounts will appear here." /> : <SortableTable rows={filtered} columns={columns} rowKey={getId} />}
  </section>;
};

const NavButton = ({ active, icon: Icon, children, count, onClick, collapsed }) => (
  <button
    type="button"
    onClick={onClick}
    title={collapsed ? children : undefined}
    aria-current={active ? "page" : undefined}
    className={`group flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-medium transition ${active ? "bg-white/12 text-white shadow-sm" : "text-white/70 hover:bg-white/8 hover:text-white"}`}
  >
    <Icon size={18} className="shrink-0" />
    {!collapsed && <><span className="flex-1">{children}</span>{count > 0 && <span className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-white/15 text-white" : "bg-white/10 text-white/75"}`}>{count}</span>}</>}
  </button>
);

const AdminActionDialog = ({ dialog, setDialog, onConfirm, busy }) => {
  if (!dialog) return null;
  const needsReason = ["reject", "medicineReject", "suspend", "block"].includes(dialog.action);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#102016]/55 p-4" role="presentation">
      <form onSubmit={onConfirm} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="text-lg font-bold text-[#26352A]">{dialog.title}</h2><p className="mt-1 text-sm leading-5 text-[#778276]">{dialog.description}</p></div>
          <button type="button" onClick={() => setDialog(null)} className="rounded-lg p-2 text-[#778276] hover:bg-[#f3f5f3]" aria-label="Close dialog"><X size={18} /></button>
        </div>
        {needsReason && <label className="mt-5 block text-sm font-medium text-[#26352A]">Reason <span className="text-rose-600">*</span>
          <textarea autoFocus value={dialog.reason || ""} onChange={(event) => setDialog((current) => ({ ...current, reason: event.target.value }))} required maxLength={500} rows={3} className="mt-2 w-full resize-y rounded-xl border border-[#dfe5df] px-3 py-2.5 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/10" placeholder="Enter a clear reason" />
        </label>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => setDialog(null)} className="min-h-10 rounded-xl border border-[#e2e7e2] px-4 text-sm font-semibold text-[#546357] hover:bg-[#f7f9f7]">Cancel</button>
          <button type="submit" disabled={busy || (needsReason && !dialog.reason?.trim())} className="min-h-10 rounded-xl bg-[#173B25] px-4 text-sm font-semibold text-white hover:bg-[#245536] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Working…" : dialog.confirmLabel || "Confirm"}</button>
        </div>
      </form>
    </div>
  );
};

const SensitiveOtpDialog = ({ dialog, otp, setOtp, onClose, onSubmit, busy, error }) => {
  if (!dialog) return null;
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#102016]/60 p-4">
    <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole size={19} /></span><div><h2 className="font-bold text-[#26352A]">Sensitive action verification</h2><p className="mt-1 text-sm leading-5 text-[#778276]">{dialog.description}</p></div></div>
      <label className="mt-5 block text-sm font-medium text-[#26352A]">Fresh OTP
        <input autoFocus inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} required pattern="\d{6}" placeholder="6-digit code" className="mt-2 h-11 w-full rounded-xl border border-[#dfe5df] px-3 text-sm tracking-[0.3em] outline-none focus:border-[#059669]" />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
      <p className="mt-2 text-xs text-[#778276]">This authorization is single-use and expires after five minutes.</p>
      <div className="mt-6 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="min-h-10 rounded-xl border border-[#e2e7e2] px-4 text-sm font-semibold text-[#546357]">Cancel</button><button type="submit" disabled={busy || otp.length !== 6} className="min-h-10 rounded-xl bg-[#173B25] px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Verifying…" : "Verify & continue"}</button></div>
    </form>
  </div>;
};

const VerificationCard = ({ item, type, verified, onDetails, onUnverify, onSuspend, unverifyLoading, canManage }) => {
  const isShop = type === "shop";
  const name = item.name || item.businessName || "Unnamed applicant";
  const secondary = isShop
    ? `${item.shopType || "Shop"} · ${item.ownerId?.fullName || item.ownerId?.phone || item.phone || "Owner details unavailable"}`
    : item.phoneNumber || item.userId || "Rider application";

  return (
    <article className="rounded-xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#26352A]">{name}</h3>
          <p className="mt-1 text-xs text-[#778276]">{secondary}</p>
          <p className="mt-1 text-[11px] text-[#899389]">Applied {dateLabel(item.createdAt)}{isShop && item.autoLocation?.formattedAddress ? ` · ${item.autoLocation.formattedAddress}` : ""}</p>
        </div>
        <StatusBadge status={verified ? "verified" : "pending"} />
      </div>
      <button
        type="button"
        onClick={() => onDetails(item, verified)}
        className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#173B25] px-4 text-sm font-semibold text-white transition hover:bg-[#245536]"
      >
        <Eye size={16} />
        Review application
      </button>
      {canManage && verified && (
        <>
          <button type="button" disabled={unverifyLoading} onClick={() => onUnverify(getId(item), item)} className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-red-200 px-4 py-3 font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
            {unverifyLoading ? "Unverifying..." : "Unverify"}
          </button>
          <button type="button" disabled={unverifyLoading} onClick={() => onSuspend(getId(item), item)} className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-orange-200 px-4 py-3 font-medium text-orange-700 hover:bg-orange-50 disabled:opacity-60">
            {unverifyLoading ? "Updating..." : (item.status === "suspended" || item.isSuspended ? "Activate" : "Suspend")}
          </button>
        </>
      )}
    </article>
  );
};

const AdminPermissionManagement = ({ profile, admins, loading, onUpdateAdmin, onSensitiveAction }) => {
  const [changes, setChanges] = useState({});
  const [busyAdmin, setBusyAdmin] = useState("");

  const saveAccess = async (admin) => {
    const id = getId(admin);
    const change = changes[id] || {};
    if (!change.level || !change.reason?.trim()) {
      toast.error("Choose an access level and provide a reason.");
      return;
    }
    onSensitiveAction(`Change access for ${admin.fullName || admin.phone || "this admin"}`, async () => {
      setBusyAdmin(id);
      try {
        await onUpdateAdmin(id, change.level, change.reason);
        setChanges((current) => ({ ...current, [id]: { level: change.level, reason: "" } }));
      } finally {
        setBusyAdmin("");
      }
    });
  };

  return <section className="rounded-2xl border border-[#eae4d8] bg-white p-5 shadow-[0_1px_3px_rgba(27,51,33,0.04)]">
    <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf6ef] text-[#17734d]"><ShieldCheck size={19} /></span><div><h2 className="font-semibold text-[#26352A]">Admin permissions</h2><p className="mt-1 text-sm leading-5 text-[#778276]">Your access level is <strong className="capitalize text-[#26352A]">{profile?.level || "Loading…"}</strong>. Existing admins without a tier retain Manage access.</p></div></div>
    {!profile?.isPlatformOwner ? <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Only the database-provisioned platform owner can assign admin access levels. The owner flag is not editable from this panel.</div> : loading ? <div className="mt-5 space-y-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-xl bg-[#f2f5f2]" />)}</div> : admins.length === 0 ? <div className="mt-5"><EmptyState title="No admin accounts found" /></div> : <div className="mt-5 space-y-3">{admins.map((admin) => {
      const id = getId(admin);
      const current = changes[id] || { level: admin.adminAccessLevel, reason: "" };
      return <article key={id} className="rounded-xl border border-[#edf0eb] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-[#26352A]">{admin.fullName || "Administrator"}{admin.isPlatformOwner && <span className="ml-2 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">Platform owner</span>}</p><p className="mt-1 text-xs text-[#778276]">{admin.phone || "No phone"}{admin.email ? ` · ${admin.email}` : ""}</p></div><StatusBadge status={admin.isPlatformOwner ? "owner" : admin.adminAccessLevel} /></div>
        {!admin.isPlatformOwner && <div className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr_auto]">
          <select aria-label={`Access level for ${admin.fullName || admin.phone}`} value={current.level} onChange={(event) => setChanges((values) => ({ ...values, [id]: { ...current, level: event.target.value } }))} className="h-10 rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm"><option value="view">View</option><option value="manage">Manage</option><option value="sensitive">Sensitive Actions</option></select>
          <input value={current.reason} onChange={(event) => setChanges((values) => ({ ...values, [id]: { ...current, reason: event.target.value } }))} maxLength={500} placeholder="Reason required for audit log" className="h-10 rounded-lg border border-[#e2e7e2] px-3 text-sm outline-none focus:border-[#059669]" />
          <button type="button" disabled={busyAdmin === id || !current.reason.trim() || current.level === admin.adminAccessLevel} onClick={() => saveAccess(admin)} className="min-h-10 rounded-lg bg-[#173B25] px-4 text-sm font-semibold text-white disabled:opacity-50">{busyAdmin === id ? "Saving…" : "Update access"}</button>
        </div>}
      </article>;
    })}</div>}
  </section>;
};

const ShopEditPanel = ({ shop, onSave, onCancel }) => {
    const [form, setForm] = useState({
      name: shop.name || "",
      description: shop.description || "",
      image: shop.image || "",
      phone: String(shop.phone || ""),
      address: shop.autoLocation?.formattedAddress || "",
      isOpen: shop.isOpen === true,
      reason: "",
    });
    const [saving, setSaving] = useState(false);

    const submit = async (event) => {
      event.preventDefault();
      setSaving(true);
      try {
        await onSave({
          name: form.name,
          description: form.description,
          image: form.image,
          phone: form.phone,
          address: form.address,
          isOpen: form.isOpen,
          reason: form.reason,
        });
        onCancel();
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Unable to update shop");
      } finally {
        setSaving(false);
      }
    };

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    return <form onSubmit={submit} className="mt-5 rounded-2xl border border-[#dce8dd] bg-[#f7faf7] p-4">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-[#26352A]">Edit shop information</h3><p className="mt-1 text-xs text-[#778276]">Ownership and shop category are intentionally not editable here.</p></div><button type="button" onClick={onCancel} className="rounded-lg p-2 text-[#778276] hover:bg-white" aria-label="Close shop editor"><X size={16} /></button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-[#546357]">Shop name<input required maxLength={100} value={form.name} onChange={(event) => update("name", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
        <label className="text-xs font-medium text-[#546357]">Contact number<input required inputMode="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
        <label className="text-xs font-medium text-[#546357] sm:col-span-2">Address<input required maxLength={300} value={form.address} onChange={(event) => update("address", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
        <label className="text-xs font-medium text-[#546357] sm:col-span-2">Shop description<textarea maxLength={2000} rows={3} value={form.description} onChange={(event) => update("description", event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium text-[#546357] sm:col-span-2">Shop image URL<input type="url" value={form.image} onChange={(event) => update("image", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
        <label className="flex min-h-10 items-center gap-2 text-sm font-medium text-[#26352A]"><input type="checkbox" checked={form.isOpen} onChange={(event) => update("isOpen", event.target.checked)} className="h-4 w-4 accent-[#059669]" />Shop is accepting orders</label>
        <label className="text-xs font-medium text-[#546357] sm:col-span-2">Reason for edit<input required minLength={5} maxLength={500} value={form.reason} onChange={(event) => update("reason", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={onCancel} className="min-h-10 rounded-lg border border-[#e2e7e2] px-4 text-sm font-semibold text-[#546357]">Cancel</button><button type="submit" disabled={saving} className="min-h-10 rounded-lg bg-[#173B25] px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button></div>
    </form>;
};

const UserDetailsDialog = ({ record, onClose, canSensitive, onSensitiveAction, onUpdate }) => {
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
      fullName: record?.user?.fullName || "",
      phone: record?.user?.phone || "",
      email: record?.user?.email || "",
      reason: "",
    });
    if (!record) return null;

    const user = record.user;
    const submit = (event) => {
      event.preventDefault();
      onSensitiveAction("Edit restricted user profile fields", async () => {
        setSaving(true);
        try {
          await onUpdate(user._id, { ...form });
          setEditing(false);
        } finally {
          setSaving(false);
        }
      });
    };
    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#102016]/55 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="user-details-heading" className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <header className="flex items-start justify-between gap-4 border-b border-[#edf0eb] pb-4"><div><p className="text-xs font-medium uppercase tracking-wide text-[#778276]">User account</p><h2 id="user-details-heading" className="mt-1 text-lg font-bold text-[#26352A]">{user.fullName || user.phone || "User details"}</h2></div><button type="button" onClick={onClose} className="rounded-lg p-2 text-[#778276] hover:bg-[#f1f5f1]" aria-label="Close user details"><X size={18} /></button></header>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><StatusBadge status={user.isBlocked ? "suspended" : user.isDeleted ? "deleted" : "active"} /><StatusBadge status={user.role} /></div>{canSensitive && <button type="button" onClick={() => setEditing((value) => !value)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c]">{editing ? "Cancel profile edit" : "Edit restricted profile fields"}</button>}</div>
        {editing && <form onSubmit={submit} className="mt-4 grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-[#546357]">Name<input required maxLength={100} value={form.fullName} onChange={(event) => update("fullName", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
          <label className="text-xs font-medium text-[#546357]">Phone<input required inputMode="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
          <label className="text-xs font-medium text-[#546357] sm:col-span-2">Email<input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
          <label className="text-xs font-medium text-[#546357] sm:col-span-2">Reason for edit<input required minLength={5} maxLength={500} value={form.reason} onChange={(event) => update("reason", event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#e2e7e2] bg-white px-3 text-sm" /></label>
          <p className="text-xs text-[#778276] sm:col-span-2">A fresh OTP is required. Passwords are never displayed or editable here.</p>
          <button type="submit" disabled={saving} className="min-h-10 rounded-lg bg-[#173B25] px-4 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">{saving ? "Saving…" : "Verify and save profile"}</button>
        </form>}
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><DetailRow label="Phone" value={user.phone} /><DetailRow label="Email" value={user.email} /><DetailRow label="Joined" value={dateLabel(user.createdAt)} /><DetailRow label="Last active" value={dateLabel(user.lastLogin)} /></div>
        <div className="mt-5"><h3 className="mb-2 text-sm font-semibold text-[#26352A]">Saved addresses</h3>{record.addresses?.length ? <div className="grid gap-2 sm:grid-cols-2">{record.addresses.map((address) => <article key={address._id} className="rounded-xl border border-[#eae4d8] p-3 text-sm"><div className="flex items-center justify-between gap-2"><span className="font-semibold text-[#26352A]">{address.addressType || "Address"}</span>{address.isDefault && <StatusBadge status="default" />}</div><p className="mt-1 text-[#546357]">{[address.buildingName, address.locality, address.formattedAddress, address.city, address.state, address.pinCode].filter(Boolean).join(", ")}</p></article>)}</div> : <EmptyState title="No saved addresses" />}</div>
        <div className="mt-5"><h3 className="mb-2 text-sm font-semibold text-[#26352A]">Recent orders</h3>{record.orders?.length ? <div className="space-y-2">{record.orders.map((order) => <div key={order._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eae4d8] px-3 py-2 text-sm"><span className="font-medium text-[#26352A]">#{String(order._id).slice(-7)} · {order.shopName || "Shop"}</span><StatusBadge status={order.status} /><span className="text-[#546357]">{money(order.totalAmount)}</span><span className="text-xs text-[#778276]">{dateLabel(order.createdAt)}</span></div>)}</div> : <EmptyState title="No order history" />}</div>
        <div className="mt-5"><h3 className="mb-2 text-sm font-semibold text-[#26352A]">Complaints</h3>{record.complaints?.length ? <div className="space-y-2">{record.complaints.map((complaint) => <article key={complaint._id} className="rounded-xl border border-[#eae4d8] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[#26352A]">{complaint.subject || complaint.category || "Complaint"}</p><StatusBadge status={complaint.status} /></div><p className="mt-1 text-sm text-[#546357]">{complaint.description}</p></article>)}</div> : <EmptyState title="No complaints" />}</div>
      </section>
    </div>;
};

const DetailRow = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 wrap-break-word text-sm text-slate-900">{value || "Not provided"}</p>
  </div>
);

const ApplicationDetails = ({ application, onClose, onVerify, onReject, onUnverify, onSuspend, onReviewMedicine, onUpdateShop, medicineReviewing, verifying, canManage, onViewDocuments, verificationDocuments }) => {
  const [editingShop, setEditingShop] = useState(false);
  if (!application) return null;

  const { item, type } = application;
  const isShop = type === "shop";
  const id = getId(item);
  const verified = application.verified;
  const phone = isShop ? item.phone : item.phoneNumber;
  const applicantName = item.name || item.businessName || "Applicant";
  const image = item.image || item.picture;
  const docs = verificationDocuments?.type === type && verificationDocuments?.id === id
    ? verificationDocuments.documents
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-emerald-700">{verified ? "Verified" : item.status === "rejected" || item.verificationStatus === "rejected" ? "Rejected" : "Pending"} {isShop ? "shop" : "rider"} review</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{applicantName}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close details">
            <X size={22} />
          </button>
        </div>

        {isShop && canManage && !editingShop && <button type="button" onClick={() => setEditingShop(true)} className="mt-4 min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef]">Edit shop information</button>}
        {isShop && editingShop && <ShopEditPanel shop={item} onCancel={() => setEditingShop(false)} onSave={(payload) => onUpdateShop(id, payload)} />}

        {image && <img src={image} alt={`${applicantName} profile`} className="mt-6 h-48 w-full rounded-2xl object-cover" />}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <DetailRow label={isShop ? "Shop name" : "Rider name"} value={item.name} />
          {isShop && <DetailRow label="Owner name" value={item.ownerId?.fullName} />}
          {isShop && <DetailRow label="Owner contact" value={item.ownerId?.phone || item.phone} />}
          <DetailRow label={isShop ? "Shop category" : "User ID"} value={isShop ? item.shopType : item.userId} />
          <DetailRow label="Application date" value={dateLabel(item.createdAt)} />
          <DetailRow label="Phone" value={phone} />
          {isShop ? (
            <>
              <DetailRow label="Description" value={item.description} />
              <DetailRow label="Address" value={item.autoLocation?.formattedAddress} />
              <DetailRow label="Status" value={item.status} />
              {item.shopType === "medicine" && <>
                <DetailRow label="Drug licence type" value={item.medicineCompliance?.licenseType} />
                <DetailRow label="Drug licence number" value={docs?.medicineCompliance?.licenseNumber || (canManage ? "Open restricted documents to review" : "Restricted to Manage permission")} />
                <DetailRow label="Issuing state / union territory" value={item.medicineCompliance?.licenseState} />
                <DetailRow label="Licence expiry" value={item.medicineCompliance?.licenseExpiry ? new Date(item.medicineCompliance.licenseExpiry).toLocaleDateString("en-IN") : ""} />
                <DetailRow label="Registered pharmacist number" value={docs?.medicineCompliance?.pharmacistRegistrationNumber || (canManage ? "Open restricted documents to review" : "Restricted to Manage permission")} />
                <DetailRow label="Pharmacy review status" value={item.medicineCompliance?.status} />
                {item.medicineCompliance?.rejectionReason && <DetailRow label="Pharmacy rejection reason" value={item.medicineCompliance.rejectionReason} />}
              </>}
            </>
          ) : (
            <>
              <DetailRow label="Driving license" value={docs?.drivingLicenseNumber || (canManage ? "Open restricted documents to review" : "Restricted to Manage permission")} />
              <DetailRow label="Availability" value={item.isAvailable ? "Available" : "Unavailable"} />
            </>
          )}
          <DetailRow label="Aadhaar number" value={docs?.aadharNumber || (canManage ? "Open restricted documents to review" : "Restricted to Manage permission")} />
          {item.verificationReason && <DetailRow label="Verification note" value={item.verificationReason} />}
        </div>

        {canManage && <button type="button" onClick={() => onViewDocuments(type, id)} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 text-sm font-semibold text-amber-900 hover:bg-amber-100"><LockKeyhole size={15} />{docs ? "Refresh restricted documents" : "View restricted verification documents"}</button>}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Aadhaar document</p>
            {docs?.aadharImage ? <img src={docs.aadharImage} alt="Restricted Aadhaar document" className="h-56 w-full rounded-xl border object-contain" /> : <div className="rounded-xl bg-slate-100 p-8 text-center text-sm text-slate-500">{canManage ? "Use the restricted-document action to view this file." : "Restricted to Manage permission."}</div>}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Applicant image</p>
            {image ? <img src={image} alt={`${applicantName} document`} className="h-56 w-full rounded-xl border object-contain" /> : <div className="rounded-xl bg-slate-100 p-8 text-center text-sm text-slate-500">No image</div>}
          </div>
        </div>

        {isShop && item.shopType === "medicine" && item.medicineCompliance?.status === "pending" && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-950">Pharmacy licence review</p>
            <p className="mt-1 text-sm text-amber-900">Confirm licence scope, current validity, and pharmacist registration against the issuing authority before approving.</p>
            {docs?.medicineCompliance?.licenseDocument && <a href={docs.medicineCompliance.licenseDocument} target="_blank" rel="noreferrer" className="mt-3 inline-flex font-semibold text-emerald-800 underline">Open submitted drug licence</a>}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              {canManage && <button type="button" disabled={medicineReviewing} onClick={() => onReviewMedicine(id, "reject")} className="flex-1 rounded-xl border border-red-200 px-4 py-3 font-semibold text-red-700 disabled:opacity-60">Reject licence</button>}
              {canManage && <button type="button" disabled={medicineReviewing} onClick={() => onReviewMedicine(id, "approve")} className="flex-1 rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{medicineReviewing ? "Reviewing..." : "Approve pharmacy licence"}</button>}
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          {phone && <a href={`tel:${phone}`} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-600 px-4 py-3 font-semibold text-emerald-700 hover:bg-emerald-50"><Phone size={18} /> Call applicant</a>}
          {verified && canManage ? (
            <>
              <button type="button" disabled={verifying} onClick={() => onUnverify(type, id)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60">{verifying ? "Unverifying..." : "Unverify"}</button>
              <button type="button" disabled={verifying} onClick={() => onSuspend(type, id, item)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 font-semibold text-white hover:bg-orange-600 disabled:opacity-60">{item.status === "suspended" || item.isSuspended ? "Activate" : "Suspend"}</button>
            </>
          ) : !verified && canManage ? (
            <>
              <button type="button" disabled={verifying} onClick={() => onReject(type, id)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">Reject</button>
              <button type="button" disabled={verifying} onClick={() => onVerify(type, id)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"><Check size={18} />{verifying ? "Verifying..." : `Verify ${isShop ? "shop" : "rider"}`}</button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const AdminTools = ({ overview, users, orders, complaints, logs, search, setSearch, orderStatus, setOrderStatus, onUserStatus, onUserProfileUpdated, onComplaintStatus, activeTab, userLoading, permissions, onSensitiveAction, adminProfile, adminAccounts, adminAccountsLoading, onUpdateAdmin }) => {
  const canManage = permissions?.manage === true;
  const canSensitive = permissions?.sensitive === true;
  const [payoutQueue, setPayoutQueue] = useState(null);
  const [payoutAttempted, setPayoutAttempted] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [revealedPayouts, setRevealedPayouts] = useState({});
  const [revealingPayout, setRevealingPayout] = useState("");
  const [payoutAction, setPayoutAction] = useState("");
  const [payoutReasons, setPayoutReasons] = useState({});
  const [transferReferences, setTransferReferences] = useState({});
  const [complaintFilter, setComplaintFilter] = useState("all");
  const [complaintReplies, setComplaintReplies] = useState({});
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [selectedUserRecord, setSelectedUserRecord] = useState(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState("");
  const filteredUsers = users.filter((user) => !search || user.phone?.includes(search) || user.role?.includes(search));
  const filteredOrders = orders.filter((order) =>
    (!orderStatus || order.status === orderStatus) &&
    (!search || [order._id, order.shopName, order.status, order.paymentStatus].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())))
  );
  const filteredPayments = orders.filter((order) =>
    (paymentFilter === "all" || order.paymentStatus === paymentFilter) &&
    (!search || [order._id, order.shopName, order.paymentMethod, order.paymentStatus, order.paymentId].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())))
  );
  const filteredComplaints = complaints.filter((complaint) =>
    (complaintFilter === "all" || complaint.status === complaintFilter) &&
    (!search || [complaint.subject, complaint.description, complaint.category, complaint.raisedBy?.phone].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())))
  );
  const totalEarning = Number(overview.totalEarning ?? overview.revenue?.amount ?? 0);
  const todayEarning = Number(overview.todayEarning ?? 0);
  const [chartRange, setChartRange] = useState("daily");
  const chartData = useMemo(() => {
    const now = new Date();
    const config = chartRange === "daily" ? { count: 7, unit: "day" } : chartRange === "weekly" ? { count: 8, unit: "week" } : { count: 6, unit: "month" };
    const buckets = Array.from({ length: config.count }, (_, index) => {
      const start = new Date(now);
      if (config.unit === "day") start.setDate(now.getDate() - (config.count - index - 1));
      if (config.unit === "week") start.setDate(now.getDate() - ((config.count - index - 1) * 7) - ((now.getDay() + 6) % 7));
      if (config.unit === "month") start.setMonth(now.getMonth() - (config.count - index - 1), 1);
      start.setHours(0, 0, 0, 0);
      return { start, label: config.unit === "day" ? start.toLocaleDateString("en-IN", { weekday: "short" }) : config.unit === "week" ? start.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : start.toLocaleDateString("en-IN", { month: "short" }), revenue: 0, platform: 0, orders: 0 };
    });
    orders.forEach((order) => {
      const createdAt = new Date(order.createdAt);
      const bucketIndex = buckets.findIndex((bucket, index) => createdAt >= bucket.start && createdAt < (buckets[index + 1]?.start || new Date(now.getTime() + 86400000)));
      if (bucketIndex >= 0) {
        buckets[bucketIndex].revenue += Number(order.totalAmount || 0);
        buckets[bucketIndex].platform += Number(order.platformRevenue || 0);
        buckets[bucketIndex].orders += 1;
      }
    });
    return buckets;
  }, [orders, chartRange]);
  const performanceStats = useMemo(() => {
    const aggregate = (getName) => {
      const entries = new Map();
      orders.forEach((order) => {
        const name = getName(order);
        if (!name) return;
        const entry = entries.get(name) || { name, orders: 0, revenue: 0 };
        entry.orders += 1;
        entry.revenue += Number(order.totalAmount || 0);
        entries.set(name, entry);
      });
      return [...entries.values()].sort((a, b) => b.orders - a.orders || b.revenue - a.revenue).slice(0, 5);
    };
    return { shops: aggregate((order) => order.shopName), riders: aggregate((order) => order.riderName) };
  }, [orders]);
  const filteredLogs = logs.filter((log) => !search || [log.action, log.entityType, log.entityId, log.reason, log.adminId?.phone].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase())));
  const openUserDetails = async (user) => {
    setUserDetailsLoading(getId(user));
    try {
      setSelectedUserRecord(await getAdminUserDetails(getId(user)));
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load user details");
    } finally {
      setUserDetailsLoading("");
    }
  };
  const updateUserProfile = async (userId, payload) => {
    const response = await updateAdminUserProfile(userId, payload);
    setSelectedUserRecord((current) => current ? { ...current, user: response.user } : current);
    onUserProfileUpdated(response.user);
    toast.success("User profile updated");
  };

  const loadPayoutQueue = useCallback(async () => {
    setPayoutLoading(true);
    setPayoutAttempted(true);
    try {
      setPayoutQueue(await getManualPayoutQueue());
      setPayoutError("");
    } catch (error) {
      const message = error.response?.data?.message || "Unable to load manual payout list";
      setPayoutError(message);
      toast.error(message);
    } finally {
      setPayoutLoading(false);
    }
  }, []);

  const revealPayoutDetails = async (type, item) => {
    const key = item.requestId ? `seller:${item.requestId}` : `${type}:${item.entityId}`;
    if (revealedPayouts[key]) {
      setRevealedPayouts((current) => ({ ...current, [key]: null }));
      return;
    }

    setRevealingPayout(key);
    try {
      const response = item.requestId
        ? await getManualPayoutRequestDetails(item.requestId)
        : await getManualPayoutDetails(type, item.entityId);
      setRevealedPayouts((current) => ({ ...current, [key]: response.payoutDetails }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to reveal payout details");
    } finally {
      setRevealingPayout("");
    }
  };

  const updatePayoutRequest = async (item, action) => {
    const requestId = item.requestId;
    setPayoutAction(requestId);
    try {
      if (action === "approve") {
        await approveManualPayoutRequest(requestId, payoutReasons[requestId] || "");
        toast.success("Payout request approved");
      } else if (action === "reject") {
        await rejectManualPayoutRequest(requestId, payoutReasons[requestId] || "");
        toast.success("Payout request rejected");
      } else {
        await markManualPayoutRequestPaid(requestId, transferReferences[requestId] || "", payoutReasons[requestId] || "");
        toast.success("Payout marked as paid");
      }
      setRevealedPayouts({});
      await loadPayoutQueue();
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update payout request");
    } finally {
      setPayoutAction("");
    }
  };

  const payoutRows = [
    ...(payoutQueue?.sellers || []).map((item) => ({ ...item, payoutType: "seller", completedCount: item.completedOrders })),
    ...(payoutQueue?.riders || []).map((item) => ({ ...item, payoutType: "rider", completedCount: item.completedDeliveries })),
  ];

  useEffect(() => {
    if (activeTab !== "payouts" || payoutQueue || payoutLoading || payoutAttempted) return undefined;
    const timer = setTimeout(loadPayoutQueue, 0);
    return () => clearTimeout(timer);
  }, [activeTab, payoutQueue, payoutLoading, payoutAttempted, loadPayoutQueue]);

  const payoutTotal = Number(overview.pendingPayouts || 0);
  const metrics = [
    ["Total users", overview.users, Users, "Registered accounts"],
    ["Total shops", overview.shops, Store, "Marketplace merchants"],
    ["Total riders", overview.riders, Truck, "Delivery partners"],
    ["Total orders", overview.orders, Package, "All-time orders"],
    ["Pending shop approvals", overview.pendingShops, Store, "Needs verification"],
    ["Pending rider approvals", overview.pendingRiders, Truck, "Needs verification"],
    ["Active orders", overview.activeOrders, Activity, "In progress now"],
    ["Total revenue", money(overview.revenue?.amount), CreditCard, `${overview.revenue?.count || 0} paid orders`],
    ["Platform earnings", money(totalEarning), IndianRupee, `Today ${money(todayEarning)}`],
    ["Pending payouts", money(payoutTotal), IndianRupee, `${overview.pendingPayoutRequests || 0} seller requests · riders reconcile manually`],
  ];

  return <section className="space-y-5">
    {activeTab === "overview" && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map(([label, value, Icon, caption], index) => <article key={label} className={`rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] ${index >= 4 ? "xl:mt-0" : ""}`}>
          <div className="flex items-start justify-between gap-2"><p className="text-xs font-medium leading-5 text-[#778276]">{label}</p><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#edf6ef] text-[#17734d]"><Icon size={16} /></span></div>
          <p className="mt-3 text-[26px] font-semibold tracking-tight text-[#26352A]">{value ?? "—"}</p><p className="mt-1 text-[11px] text-[#899389]">{caption}</p>
        </article>)}
      </div>
      <section className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-[#26352A]">Revenue & order activity</h2><p className="mt-1 text-xs text-[#778276]">Based on the latest 100 orders returned by the existing admin API.</p></div>
          <div className="flex rounded-lg border border-[#eae4d8] p-1">
            {[["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]].map(([value, label]) => <button type="button" key={value} onClick={() => setChartRange(value)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${chartRange === value ? "bg-[#173B25] text-white" : "text-[#778276] hover:bg-[#f4f7f4]"}`}>{label}</button>)}
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#059669" stopOpacity={0.18} /><stop offset="95%" stopColor="#059669" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="#edf0eb" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#899389", fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: "#899389", fontSize: 11 }} tickFormatter={(value) => value >= 1000 ? `₹${Math.round(value / 1000)}k` : `₹${value}`} width={48} />
              <Tooltip formatter={(value, name) => [money(value), name === "revenue" ? "Revenue" : "Platform earnings"]} contentStyle={{ borderRadius: 12, borderColor: "#eae4d8", fontSize: 12 }} />
              <Area type="monotone" dataKey="revenue" stroke="#059669" strokeWidth={2.5} fill="url(#revenueFill)" />
              <Area type="monotone" dataKey="platform" stroke="#F59E0B" strokeWidth={2} fill="transparent" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-5 grid gap-4 border-t border-[#edf0eb] pt-5 lg:grid-cols-2">
          {[["Shop performance", performanceStats.shops], ["Rider performance", performanceStats.riders]].map(([label, rows]) => <div key={label}><h3 className="mb-2 text-sm font-semibold text-[#26352A]">{label}</h3>{rows.length ? <div className="space-y-2">{rows.map((row) => <div key={row.name} className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f9f7] px-3 py-2 text-xs"><span className="min-w-0 truncate font-medium text-[#546357]">{row.name}</span><span className="shrink-0 text-[#778276]">{row.orders} orders</span><span className="shrink-0 font-semibold text-[#26352A]">{money(row.revenue)}</span></div>)}</div> : <p className="rounded-lg bg-[#f7f9f7] px-3 py-4 text-xs text-[#899389]">No order performance records available.</p>}</div>)}
        </div>
      </section>
    </>}

    {activeTab === "users" && <div className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#26352A]">User accounts</h2><p className="mt-1 text-xs text-[#778276]">Search and review account status · up to 100 matches.</p></div><div className="relative w-full sm:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#899389]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search phone or role" className="h-10 w-full rounded-xl border border-[#e2e7e2] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#059669]" /></div></div>
      {userLoading ? <div className="space-y-2 py-2">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-[#f2f5f2]" />)}</div> : filteredUsers.length === 0 ? <EmptyState title="No users found" detail={search ? "Try another search." : "User accounts will appear here."} /> : <SortableTable rows={filteredUsers} rowKey={getId} columns={[
        { key: "phone", label: "Phone", render: (user) => <span className="font-medium text-[#26352A]">{user.phone || "—"}</span> },
        { key: "role", label: "Role", render: (user) => <span className="capitalize text-[#546357]">{user.role || "—"}</span> },
        { key: "createdAt", label: "Joined", sortValue: (user) => new Date(user.createdAt || 0).getTime(), render: (user) => <span className="text-[#778276]">{dateLabel(user.createdAt)}</span> },
        { key: "lastLogin", label: "Last active", sortValue: (user) => new Date(user.lastLogin || 0).getTime(), render: (user) => <span className="text-[#778276]">{dateLabel(user.lastLogin)}</span> },
        { key: "status", label: "Status", sortValue: (user) => user.isBlocked ? "blocked" : user.isDeleted ? "deleted" : "active", render: (user) => <StatusBadge status={user.isBlocked ? "blocked" : user.isDeleted ? "deleted" : "active"} /> },
        { key: "action", label: "Actions", align: "right", render: (user) => <div className="flex justify-end gap-2"><button type="button" disabled={userDetailsLoading === getId(user)} onClick={() => openUserDetails(user)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef] disabled:opacity-50">{userDetailsLoading === getId(user) ? "Loading…" : "View details"}</button>{canManage ? <button type="button" onClick={() => onUserStatus(user)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef]">{user.isBlocked ? "Restore access" : "Suspend"}</button> : null}</div> },
      ]} />}
    </div>}

    {activeTab === "orders" && <div className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#26352A]">Orders</h2><p className="mt-1 text-xs text-[#778276]">Most recent 100 records.</p></div><select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)} className="h-10 rounded-xl border border-[#e2e7e2] bg-white px-3 text-sm text-[#546357]"><option value="">All statuses</option>{["placed", "accepted", "preparing", "ready_for_rider", "rider_assigned", "picked_up", "delivered", "cancelled", "return_requested", "returned"].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></div>
      {filteredOrders.length === 0 ? <EmptyState title="No matching orders" detail="Try another order status." /> : <SortableTable rows={filteredOrders} rowKey={getId} columns={[
        { key: "id", label: "Order", sortValue: (order) => order._id, render: (order) => <span className="font-semibold text-[#26352A]">#{order._id?.slice(-7)}</span> },
        { key: "shopName", label: "Shop", render: (order) => <span className="text-[#546357]">{order.shopName || "—"}</span> },
        { key: "createdAt", label: "Placed", sortValue: (order) => new Date(order.createdAt || 0).getTime(), render: (order) => <span className="text-[#778276]">{dateLabel(order.createdAt)}</span> },
        { key: "status", label: "Order status", render: (order) => <StatusBadge status={order.status} /> },
        { key: "paymentStatus", label: "Payment", render: (order) => <StatusBadge status={order.paymentStatus} /> },
        { key: "totalAmount", label: "Amount", align: "right", sortValue: (order) => Number(order.totalAmount || 0), render: (order) => <span className="font-semibold text-[#26352A]">{money(order.totalAmount)}</span> },
        { key: "details", label: "Details", align: "right", render: (order) => <button type="button" onClick={() => setSelectedOrder(order)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef]">View</button> },
      ]} />}
    </div>}

    {activeTab === "complaints" && <div className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-[#26352A]">Customer & marketplace complaints</h2><p className="mt-1 text-xs text-[#778276]">Latest 100 records · {complaints.filter((item) => ["open", "in_progress"].includes(item.status)).length} require attention.</p></div><select value={complaintFilter} onChange={(event) => setComplaintFilter(event.target.value)} className="h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs text-[#546357]"><option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select></div>{filteredComplaints.length === 0 ? <EmptyState title={complaints.length ? "No matching complaints" : "You’re all caught up"} detail={complaints.length ? "Try another status or search term." : "New complaints will appear here."} /> : <div className="space-y-3">{filteredComplaints.map((complaint) => <article key={complaint._id} className="rounded-xl border border-[#edf0eb] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-[#26352A]">{complaint.subject}</p><p className="mt-1 text-xs text-[#778276]">{complaint.category || "Other"} · {complaint.raisedBy?.phone || "Customer"} · {dateLabel(complaint.createdAt)}</p></div><StatusBadge status={complaint.status} /></div><p className="mt-3 text-sm leading-6 text-[#546357]">{complaint.description}</p>{complaint.adminReply && <p className="mt-2 rounded-lg bg-[#f7f9f7] p-3 text-sm text-[#546357]">Admin response: {complaint.adminReply}</p>}{canManage && !["resolved", "rejected"].includes(complaint.status) && <div className="mt-3"><label className="block text-xs font-medium text-[#546357]">Admin response <span className="font-normal text-[#899389]">(optional)</span><textarea value={complaintReplies[complaint._id] || ""} onChange={(event) => setComplaintReplies((current) => ({ ...current, [complaint._id]: event.target.value }))} maxLength={1000} rows={2} className="mt-1.5 w-full resize-y rounded-lg border border-[#e2e7e2] px-3 py-2 text-sm outline-none focus:border-[#059669]" placeholder="Add a response for the reporter" /></label><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => onComplaintStatus(complaint, "in_progress", complaintReplies[complaint._id] || "")} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#546357] hover:bg-[#f7f9f7]">Mark in progress</button><button type="button" onClick={() => onComplaintStatus(complaint, "resolved", complaintReplies[complaint._id] || "")} className="min-h-9 rounded-lg bg-[#173B25] px-3 text-xs font-semibold text-white hover:bg-[#245536]">Resolve complaint</button></div></div>}</article>)}</div>}</div>}

    {activeTab === "logs" && <div className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5"><div className="mb-4"><h2 className="font-semibold text-[#26352A]">Admin activity</h2><p className="mt-1 text-xs text-[#778276]">Latest 200 recorded actions · use the global search to filter.</p></div>{filteredLogs.length === 0 ? <EmptyState title={logs.length ? "No matching activity" : "No activity recorded"} /> : <SortableTable rows={filteredLogs} rowKey={getId} columns={[
      { key: "action", label: "Action", sortValue: (log) => log.action, render: (log) => <span className="font-semibold capitalize text-[#26352A]">{String(log.action || "").replaceAll("_", " ")}</span> },
      { key: "entityType", label: "Record", sortValue: (log) => log.entityType, render: (log) => <span className="text-[#546357]">{log.entityType}{log.entityId ? ` · ${String(log.entityId).slice(-7)}` : ""}</span> },
      { key: "admin", label: "Admin", render: (log) => <span className="text-[#778276]">{log.adminId?.phone || "Admin"}</span> },
      { key: "reason", label: "Reason", render: (log) => <span className="max-w-72 truncate text-[#778276]">{log.reason || "—"}</span> },
      { key: "createdAt", label: "Date", sortValue: (log) => new Date(log.createdAt || 0).getTime(), render: (log) => <span className="text-[#778276]">{log.createdAt ? new Date(log.createdAt).toLocaleString("en-IN") : "—"}</span> },
    ]} />}</div>}

    {activeTab === "settings" && <AdminPermissionManagement profile={adminProfile} admins={adminAccounts} loading={adminAccountsLoading} onUpdateAdmin={onUpdateAdmin} onSensitiveAction={onSensitiveAction} />}

    {activeTab === "payouts" && <div className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold text-[#26352A]">Payments & payouts</h2><p className="mt-1 max-w-3xl text-xs leading-5 text-[#778276]">{payoutQueue?.note || "Review payout requests and reconcile manual transfers."}</p></div>
        <button type="button" onClick={loadPayoutQueue} disabled={payoutLoading} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#546357] disabled:opacity-60"><RefreshCw size={14} className={payoutLoading ? "animate-spin" : ""} />Refresh</button>
      </div>
      <section className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#26352A]">Payment history</h3><p className="mt-1 text-xs text-[#778276]">Payment status from the latest 100 orders.</p></div><select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className="h-9 rounded-lg border border-[#e2e7e2] bg-white px-3 text-xs text-[#546357]"><option value="all">All payment statuses</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option></select></div>
        {filteredPayments.length === 0 ? <EmptyState title="No matching payment records" detail="Payments are reflected when orders are returned by the admin API." /> : <SortableTable rows={filteredPayments} rowKey={getId} columns={[
          { key: "id", label: "Order / transaction", sortValue: (order) => order._id, render: (order) => <div><p className="font-semibold text-[#26352A]">#{order._id?.slice(-7)}</p><p className="mt-0.5 text-xs text-[#899389]">{order.paymentId || "No transaction ID"}</p></div> },
          { key: "shopName", label: "Shop", render: (order) => <span className="text-[#546357]">{order.shopName || "—"}</span> },
          { key: "createdAt", label: "Date", sortValue: (order) => new Date(order.createdAt || 0).getTime(), render: (order) => <span className="text-[#778276]">{dateLabel(order.createdAt)}</span> },
          { key: "paymentMethod", label: "Method", render: (order) => <span className="capitalize text-[#546357]">{order.paymentMethod || "—"}</span> },
          { key: "paymentStatus", label: "Status", render: (order) => <StatusBadge status={order.paymentStatus} /> },
          { key: "totalAmount", label: "Amount", align: "right", sortValue: (order) => Number(order.totalAmount || 0), render: (order) => <span className="font-semibold text-[#26352A]">{money(order.totalAmount)}</span> },
          { key: "details", label: "Details", align: "right", render: (order) => <button type="button" onClick={() => setSelectedOrder(order)} className="min-h-9 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#34513c] hover:bg-[#edf6ef]">View</button> },
        ]} />}
      </section>
      {payoutLoading && !payoutQueue ? <div className="space-y-3 py-2">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-xl bg-[#f2f5f2]" />)}</div> : payoutError && !payoutQueue ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{payoutError}</p><button type="button" onClick={loadPayoutQueue} className="mt-2 font-semibold underline underline-offset-2">Retry payout records</button></div> : payoutRows.length === 0 ? <EmptyState title="No payout records" detail="Payout requests and eligible rider settlements will show here." /> : <div className="space-y-3">
        {payoutRows.map((item) => {
          const key = item.requestId ? `seller:${item.requestId}` : `${item.payoutType}:${item.entityId}`;
          const fullDetails = revealedPayouts[key];
          return <article key={key} className="rounded-xl border border-[#eae4d8] bg-[#fbfcfb] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-semibold text-[#26352A]">{item.name} <span className="ml-1 rounded-full bg-white px-2 py-1 text-[10px] uppercase tracking-wide text-[#778276] ring-1 ring-[#eae4d8]">{item.requestId ? "seller request" : item.payoutType}</span></p><p className="mt-1 text-sm text-[#778276]">{item.phone || "No phone listed"} · {item.requestId ? `${item.status} · requested ${new Date(item.requestedAt).toLocaleString("en-IN")}` : `${item.completedCount} completed deliveries`}</p></div>
              <p className="text-lg font-bold text-[#17734d]">{money(item.requestId ? item.amount : item.cumulativeEarnings)}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <p className="text-xs text-slate-600">{item.payoutDetails ? `${item.payoutDetails.method === "upi" ? "UPI" : "Bank"} · ${item.payoutDetails.method === "upi" ? item.payoutDetails.upiIdMasked : `•••• ${item.payoutDetails.accountLast4}`}` : "Payout details not provided"}</p>
              {canSensitive && item.payoutDetails && <button type="button" onClick={() => fullDetails ? setRevealedPayouts((current) => ({ ...current, [key]: null })) : onSensitiveAction("Reveal protected payout details", () => revealPayoutDetails(item.payoutType, item))} disabled={revealingPayout === key} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{revealingPayout === key ? "Loading…" : fullDetails ? "Hide full details" : "Reveal for transfer"}</button>}
            </div>
            {fullDetails && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">{fullDetails.accountHolderName}</p>{fullDetails.method === "upi" ? <p className="mt-1 font-mono">UPI ID: {fullDetails.upiId}</p> : <><p className="mt-1 font-mono">Account: {fullDetails.accountNumber}</p><p className="mt-1 font-mono">IFSC: {fullDetails.ifsc}</p></>}<p className="mt-3 text-xs">Sensitive details shown for manual transfer. Do not copy them into a shared sheet.</p></div>}
            {canSensitive && item.requestId && item.status === "pending" && <div className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row">
              <input value={payoutReasons[item.requestId] || ""} onChange={(event) => setPayoutReasons((current) => ({ ...current, [item.requestId]: event.target.value }))} maxLength={500} placeholder="Reason required for approval / rejection" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="button" disabled={payoutAction === item.requestId || !payoutReasons[item.requestId]?.trim()} onClick={() => onSensitiveAction("Approve payout request", () => updatePayoutRequest(item, "approve"))} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{payoutAction === item.requestId ? "Updating…" : "Approve"}</button>
              <button type="button" disabled={payoutAction === item.requestId || !payoutReasons[item.requestId]?.trim()} onClick={() => onSensitiveAction("Reject payout request", () => updatePayoutRequest(item, "reject"))} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Reject</button>
            </div>}
            {canSensitive && item.requestId && item.status === "approved" && <div className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row">
              <input value={transferReferences[item.requestId] || ""} onChange={(event) => setTransferReferences((current) => ({ ...current, [item.requestId]: event.target.value }))} maxLength={120} placeholder="Bank/UPI transfer reference (UTR)" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input value={payoutReasons[item.requestId] || ""} onChange={(event) => setPayoutReasons((current) => ({ ...current, [item.requestId]: event.target.value }))} maxLength={500} placeholder="Reason required to mark paid" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="button" disabled={payoutAction === item.requestId || !transferReferences[item.requestId]?.trim() || !payoutReasons[item.requestId]?.trim()} onClick={() => onSensitiveAction("Mark payout as paid", () => updatePayoutRequest(item, "paid"))} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{payoutAction === item.requestId ? "Updating…" : "Mark paid"}</button>
            </div>}
          </article>;
        })}
      </div>}
    </div>}
    <OrderDetails order={selectedOrder} onClose={() => setSelectedOrder(null)} />
    <UserDetailsDialog key={selectedUserRecord?.user?._id || "none"} record={selectedUserRecord} onClose={() => setSelectedUserRecord(null)} canSensitive={canSensitive} onSensitiveAction={onSensitiveAction} onUpdate={updateUserProfile} />
  </section>;
};

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [shops, setShops] = useState([]);
  const [riders, setRiders] = useState([]);
  const [verifiedShops, setVerifiedShops] = useState([]);
  const [verifiedRiders, setVerifiedRiders] = useState([]);
  const [rejectedShops, setRejectedShops] = useState([]);
  const [rejectedRiders, setRejectedRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [verifying, setVerifying] = useState("");
  const [application, setApplication] = useState(null);
  const [actionDialog, setActionDialog] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [userLoading, setUserLoading] = useState(false);
  const [overview, setOverview] = useState({});
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [logs, setLogs] = useState([]);
  const [adminProfile, setAdminProfile] = useState(null);
  const [adminAccounts, setAdminAccounts] = useState([]);
  const [adminAccountsLoading, setAdminAccountsLoading] = useState(false);
  const [sensitiveOtpDialog, setSensitiveOtpDialog] = useState(null);
  const [sensitiveOtp, setSensitiveOtp] = useState("");
  const [sensitiveOtpBusy, setSensitiveOtpBusy] = useState(false);
  const [sensitiveOtpError, setSensitiveOtpError] = useState("");
  const [verificationDocuments, setVerificationDocuments] = useState(null);
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("");

  const loadApplications = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else {
      setLoading(true);
      setLoadError("");
    }

    const labels = ["pending shops", "pending riders", "rejected shops", "rejected riders", "verified shops", "verified riders", "overview", "users", "orders", "complaints", "activity logs"];
    const results = await Promise.allSettled([
      getPendingShops(),
      getPendingRiders(),
      getRejectedShops(),
      getRejectedRiders(),
      getVerifiedShops(),
      getVerifiedRiders(),
      getAdminOverview(),
      getAdminUsers(),
      getAdminOrders(),
      getAdminComplaints(),
      getAdminActivityLogs(),
    ]);
    const setters = [
      (data) => setShops(data.shops || []),
      (data) => setRiders(data.riders || []),
      (data) => setRejectedShops(data.shops || []),
      (data) => setRejectedRiders(data.riders || []),
      (data) => setVerifiedShops(data.shops || []),
      (data) => setVerifiedRiders(data.riders || []),
      (data) => setOverview(data || {}),
      (data) => setUsers(data.users || []),
      (data) => setOrders(data.orders || []),
      (data) => setComplaints(data.complaints || []),
      (data) => setLogs(data.logs || []),
    ];
    const failures = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") setters[index](result.value);
      else failures.push(labels[index]);
    });
    const errorMessage = failures.length ? `Could not load: ${failures.join(", ")}.` : "";
    setLoadError(errorMessage);
    if (failures.length) toast.error(errorMessage);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    let cancelled = false;
    const loadPermissions = async () => {
      try {
        const profile = await getAdminPermissionProfile();
        if (cancelled) return;
        setAdminProfile(profile);
        if (profile.isPlatformOwner) {
          setAdminAccountsLoading(true);
          const response = await getAdminAccounts();
          if (!cancelled) setAdminAccounts(response.admins || []);
        }
      } catch (error) {
        if (!cancelled) toast.error(error.response?.data?.message || "Unable to load admin permissions");
      } finally {
        if (!cancelled) setAdminAccountsLoading(false);
      }
    };
    loadPermissions();
    return () => { cancelled = true; };
  }, []);

  const beginSensitiveAction = useCallback(async (description, action) => {
    if (sensitiveOtpDialog) return;
    try {
      await requestAdminSensitiveOtp();
      setSensitiveOtp("");
      setSensitiveOtpError("");
      setSensitiveOtpDialog({ description, action });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to request a fresh OTP");
    }
  }, [sensitiveOtpDialog]);

  const confirmSensitiveAction = async (event) => {
    event.preventDefault();
    if (!sensitiveOtpDialog || sensitiveOtpBusy) return;
    setSensitiveOtpBusy(true);
    setSensitiveOtpError("");
    try {
      const { action } = sensitiveOtpDialog;
      await verifyAdminSensitiveOtp(sensitiveOtp);
      setSensitiveOtpDialog(null);
      setSensitiveOtp("");
      try {
        await action();
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Sensitive action failed");
      }
    } catch (error) {
      setSensitiveOtpError(error.response?.data?.message || error.message || "OTP verification failed");
    } finally {
      clearAdminSensitiveActionToken();
      setSensitiveOtpBusy(false);
    }
  };

  const viewVerificationDocuments = (type, id) => beginSensitiveAction(
    `View restricted ${type} verification documents`,
    async () => {
      try {
        const response = type === "shop"
          ? await getShopVerificationDocuments(id)
          : await getRiderVerificationDocuments(id);
        setVerificationDocuments({ type, id, documents: response.documents });
      } catch (error) {
        toast.error(error.response?.data?.message || "Unable to load restricted verification documents");
      }
    },
  );

  const handleUpdateAdminAccess = async (adminId, level, reason) => {
    try {
      await updateAdminAccessLevel(adminId, level, reason);
      setAdminAccounts((current) => current.map((admin) => getId(admin) === adminId ? { ...admin, adminAccessLevel: level } : admin));
      toast.success("Admin access level updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update admin permissions");
    }
  };

  const handleUpdateShop = async (shopId, payload) => {
    const response = await updateAdminShop(shopId, payload);
    setApplication((current) => current && getId(current.item) === shopId
      ? { ...current, item: { ...current.item, ...response.shop } }
      : current);
    await loadApplications(true);
    toast.success("Shop details updated");
    return response.shop;
  };

  useEffect(() => {
    if (activeTab !== "users") return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setUserLoading(true);
      try {
        const response = await getAdminUsers(search.trim());
        if (!cancelled) setUsers(response.users || []);
      } catch (error) {
        if (!cancelled) toast.error(error.response?.data?.message || "Unable to search users");
      } finally {
        if (!cancelled) setUserLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, search]);

  const askForAction = (action, type, id, entityName) => {
    if (!id) {
      toast.error("This record has no valid ID");
      return;
    }
    const titles = {
      approve: [`Approve ${type}?`, `This will verify ${entityName || `this ${type}`} and grant marketplace access.`, "Approve"],
      reject: [`Reject ${type}?`, `This will reject ${entityName || `this ${type}`} application.`, "Reject"],
      suspend: [`Suspend ${type}?`, `This will temporarily disable ${entityName || `this ${type}`}.`, "Suspend"],
      activate: [`Reactivate ${type}?`, `This will restore ${entityName || `this ${type}`} access.`, "Reactivate"],
      unverify: [`Unverify ${type}?`, `This will return ${entityName || `this ${type}`} to pending review.`, "Unverify"],
      block: ["Suspend user account?", `This will block ${entityName || "this user"} from using the marketplace.`, "Suspend account"],
      unblock: ["Restore user access?", `This will allow ${entityName || "this user"} to use the marketplace again.`, "Restore access"],
      medicineApprove: ["Approve pharmacy licence?", "Confirm the submitted pharmacy licence has been reviewed and is valid.", "Approve licence"],
      medicineReject: ["Reject pharmacy licence?", "The pharmacy must receive a reason for this decision.", "Reject licence"],
    };
    const [title, description, confirmLabel] = titles[action];
    setActionDialog({ action, type, id, entityName, title, description, confirmLabel });
  };

  const handleVerify = (type, id) => askForAction("approve", type, id, application?.item?.name || application?.item?.businessName);
  const handleReject = (type, id) => askForAction("reject", type, id, application?.item?.name || application?.item?.businessName);
  const handleReviewMedicine = (id, action) => askForAction(action === "approve" ? "medicineApprove" : "medicineReject", "medicine", id, application?.item?.name);
  const handleUserStatus = (user) => askForAction(user.isBlocked ? "unblock" : "block", "user", user._id, user.phone);
  const handleUserProfileUpdated = (updatedUser) => {
    setUsers((current) => current.map((item) => getId(item) === getId(updatedUser) ? { ...item, ...updatedUser } : item));
  };

  const handleComplaintStatus = async (complaint, status, reply = "") => {
    if (status === "resolved") {
      setActionDialog({ action: "resolveComplaint", type: "complaint", id: complaint._id, reply, title: "Resolve complaint?", description: `Mark “${complaint.subject}” as resolved and notify the reporter.`, confirmLabel: "Resolve complaint" });
      return;
    }
    try { await updateAdminComplaint(complaint._id, { status, adminReply: reply || "" }); setComplaints((current) => current.map((item) => item._id === complaint._id ? { ...item, status, adminReply: reply || null } : item)); toast.success("Complaint updated"); } catch (error) { toast.error(error.response?.data?.message || "Unable to update complaint"); }
  };

  const handleUnverify = async (type, id, selectedItem = application?.item) => {
    if (!id) return toast.error("This record has no valid ID");
    askForAction("unverify", type, id, selectedItem?.name || selectedItem?.businessName);
  };

  const handleSuspend = async (type, id, selectedItem) => {
    if (!id) return toast.error("This record has no valid ID");
    const action = isSuspended(selectedItem, type) ? "activate" : "suspend";
    askForAction(action, type, id, selectedItem?.name || selectedItem?.businessName);
  };

  const confirmAction = async (event) => {
    event.preventDefault();
    if (!actionDialog || verifying) return;
    const { action, type, id, reason = "" } = actionDialog;
    const key = type === "medicine" ? `medicine:${id}` : `${type}:${id}`;
    setVerifying(key);
    try {
      if (action === "approve") {
        if (type === "shop") await verifyShop(id, reason);
        else await verifyRider(id, reason);
        toast.success(`${type === "shop" ? "Shop" : "Rider"} verified`);
      } else if (action === "reject") {
        if (type === "shop") await rejectShop(id, reason);
        else await rejectRider(id, reason);
        toast.success(`${type === "shop" ? "Shop" : "Rider"} rejected`);
      } else if (action === "medicineApprove" || action === "medicineReject") {
        const medicineAction = action === "medicineApprove" ? "approve" : "reject";
        await reviewMedicineCompliance(id, medicineAction, reason);
        toast.success(`Pharmacy licence ${medicineAction}d`);
        setApplication((current) => current ? { ...current, item: { ...current.item, medicineCompliance: { ...current.item.medicineCompliance, status: medicineAction === "approve" ? "verified" : "rejected", rejectionReason: reason || null } } } : current);
      } else if (action === "suspend" || action === "activate") {
        const suspended = action === "suspend";
        if (type === "shop") await suspendShop(id, suspended, reason);
        else await suspendRider(id, suspended, reason);
        toast.success(`${type === "shop" ? "Shop" : "Rider"} ${suspended ? "suspended" : "activated"}`);
      } else if (action === "unverify") {
        if (type === "shop") await unverifyShop(id);
        else await unverifyRider(id);
        toast.success(`${type === "shop" ? "Shop" : "Rider"} returned to pending review`);
      } else if (action === "block" || action === "unblock") {
        const blocked = action === "block";
        await updateAdminUserStatus(id, blocked, reason);
        setUsers((current) => current.map((item) => getId(item) === id ? { ...item, isBlocked: blocked } : item));
        toast.success(blocked ? "User account suspended" : "User access restored");
      } else if (action === "resolveComplaint") {
        await updateAdminComplaint(id, { status: "resolved", adminReply: actionDialog.reply || "" });
        setComplaints((current) => current.map((item) => getId(item) === id ? { ...item, status: "resolved", adminReply: actionDialog.reply || null } : item));
        toast.success("Complaint resolved");
      }
      setActionDialog(null);
      if (["approve", "reject", "suspend", "activate", "unverify"].includes(action)) {
        if (["approve", "reject", "unverify"].includes(action)) setApplication(null);
        await loadApplications(true);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to complete this action");
    } finally {
      setVerifying("");
    }
  };

  const openDetails = async (item, type, verified = false) => {
    setVerificationDocuments(null);
    setApplication({ item, type, verified });
    try {
      const details = type === "shop" ? await getShopDetails(getId(item)) : await getRiderDetails(getId(item));
      if (details) setApplication({ item: details, type, verified });
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load full details");
    }
  };

  const section = (title, Icon, items, type, verified = false) => (
    <section className="rounded-2xl border border-[#eae4d8] bg-white p-4 shadow-[0_1px_3px_rgba(27,51,33,0.04)] sm:p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf6ef] text-[#17734d]"><Icon size={18} /></span>
        <div className="min-w-0 flex-1"><h2 className="font-semibold text-[#26352A]">{title}</h2><p className="mt-0.5 text-xs text-[#778276]">Review applicant information and verification documents.</p></div>
        <span className="rounded-full bg-[#f1f5f1] px-2.5 py-1 text-xs font-semibold text-[#546357]">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <EmptyState title={`No pending ${type} applications`} detail="New applications will appear here." />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {items.map((item) => {
            const id = getId(item);
            return (
              <VerificationCard
                key={id}
                item={item}
                type={type}
                verified={verified}
                onDetails={(selectedItem, isVerified) => openDetails(selectedItem, type, isVerified)}
                onUnverify={(itemId) => handleUnverify(type, itemId)}
                onSuspend={(itemId, selectedItem) => handleSuspend(type, itemId, selectedItem)}
                unverifyLoading={verifying === `${type}:${id}`}
                canManage={adminProfile?.permissions?.manage === true}
              />
            );
          })}
        </div>
      )}
    </section>
  );

  const navItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "shops", label: "Shops management", icon: Store, count: overview.pendingShops },
    { key: "riders", label: "Riders management", icon: Truck, count: overview.pendingRiders },
    { key: "users", label: "Users management", icon: Users },
    { key: "orders", label: "Orders management", icon: Package },
    { key: "payouts", label: "Payments & payouts", icon: CreditCard },
    { key: "complaints", label: "Complaints", icon: MessageSquare, count: overview.openComplaints },
    { key: "logs", label: "Activity logs", icon: ClipboardList },
    { key: "settings", label: "Settings", icon: Settings },
  ];
  const title = navItems.find((item) => item.key === activeTab)?.label || "Overview";
  const pageDescription = activeTab === "overview" ? "Marketplace operations at a glance." : activeTab === "shops" || activeTab === "riders" ? "Review applications and keep marketplace partners in good standing." : `Manage ${title.toLowerCase()} using current marketplace records.`;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not log out cleanly");
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className={`flex h-[72px] items-center ${!isMobile && sidebarCollapsed ? "justify-center px-2" : "justify-between px-5"}`}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-sm font-black text-[#173B25]">G</div>
          {(isMobile || !sidebarCollapsed) && <div className="min-w-0"><p className="truncate text-sm font-bold tracking-wide text-white">GaliMart</p><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/55">Admin console</p></div>}
        </div>
        {!isMobile && <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>{sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button>}
        {isMobile && <button type="button" onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Close navigation"><X size={18} /></button>}
      </div>
      <div className="mx-4 h-px bg-white/10" />
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {!isMobile && !sidebarCollapsed && <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-white/40">Workspace</p>}
        {navItems.map((item) => <NavButton key={item.key} active={activeTab === item.key} icon={item.icon} count={item.count} collapsed={!isMobile && sidebarCollapsed} onClick={() => { setActiveTab(item.key); setSearch(""); setMobileMenuOpen(false); }}>{item.label}</NavButton>)}
      </nav>
      <div className="mx-4 h-px bg-white/10" />
      <div className="p-3">
        <NavButton active={false} icon={LogOut} collapsed={!isMobile && sidebarCollapsed} onClick={handleLogout}>Log out</NavButton>
      </div>
      {(isMobile || !sidebarCollapsed) && <div className="px-5 pb-4 text-[10px] text-white/35">GaliMart Admin · Secure workspace</div>}
    </>
  );

  const showAdminTools = ["overview", "users", "orders", "payouts", "complaints", "logs", "settings"].includes(activeTab);

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#26352A] md:flex">
      <aside className={`sticky top-0 hidden h-screen shrink-0 flex-col bg-[#173B25] transition-[width] duration-200 md:flex ${sidebarCollapsed ? "w-[76px]" : "w-[248px]"}`}>{renderSidebarContent()}</aside>
      {mobileMenuOpen && <div className="fixed inset-0 z-50 md:hidden"><button type="button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} className="absolute inset-0 bg-[#102016]/50" /><aside className="relative flex h-full w-[min(82vw,300px)] flex-col bg-[#173B25] shadow-2xl">{renderSidebarContent(true)}</aside></div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-[#eae4d8] bg-white/95 backdrop-blur">
          <div className="flex min-h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="rounded-lg p-2 text-[#546357] hover:bg-[#f1f5f1] md:hidden" aria-label="Open navigation"><Menu size={19} /></button>
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-[11px] text-[#899389]"><span>Admin</span><span>/</span><span className="truncate text-[#546357]">{title}</span></div><h1 className="truncate text-base font-semibold text-[#26352A] sm:text-lg">{title}</h1></div>
            <label className="relative hidden w-full max-w-[330px] lg:block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#899389]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search users, shops, riders…" className="h-10 w-full rounded-xl border border-[#e2e7e2] bg-[#fbfcfb] pl-9 pr-3 text-sm outline-none transition focus:border-[#059669] focus:bg-white" /></label>
            <button type="button" onClick={() => setActiveTab("complaints")} className="relative rounded-lg p-2.5 text-[#546357] hover:bg-[#f1f5f1]" aria-label="Open complaints"><Bell size={18} />{overview.openComplaints > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#F59E0B] ring-2 ring-white" />}</button>
            <div className="relative">
              <button type="button" onClick={() => setProfileOpen((value) => !value)} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-[#f7f9f7]" aria-expanded={profileOpen}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#edf6ef] text-xs font-bold uppercase text-[#17734d]">{String(user?.fullName || user?.phone || "A").slice(0, 1)}</span><span className="hidden max-w-[120px] truncate text-left text-xs font-semibold text-[#26352A] xl:block">{user?.fullName || user?.phone || "Administrator"}</span><ChevronDown size={14} className="hidden text-[#778276] xl:block" />
              </button>
              {profileOpen && <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-[#eae4d8] bg-white p-2 shadow-xl"><div className="border-b border-[#edf0eb] px-3 py-2"><p className="truncate text-sm font-semibold text-[#26352A]">{user?.fullName || "Administrator"}</p><p className="mt-0.5 truncate text-xs text-[#778276]">{user?.phone || "Admin account"}</p></div><button type="button" onClick={handleLogout} className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50"><LogOut size={15} />Sign out</button></div>}
            </div>
            <button type="button" onClick={() => loadApplications(true)} disabled={refreshing} className="hidden min-h-9 items-center gap-2 rounded-lg border border-[#e2e7e2] px-3 text-xs font-semibold text-[#546357] hover:bg-[#f7f9f7] disabled:opacity-50 sm:inline-flex"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />Refresh</button>
          </div>
          <div className="px-4 pb-3 lg:hidden"><label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#899389]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search current records…" className="h-9 w-full rounded-lg border border-[#e2e7e2] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#059669]" /></label></div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium text-[#899389]">Marketplace operations</p><p className="mt-1 text-sm text-[#778276]">{pageDescription}</p></div><button type="button" onClick={() => loadApplications(true)} disabled={refreshing} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#e2e7e2] bg-white px-3 text-xs font-semibold text-[#546357] hover:bg-[#f7f9f7] disabled:opacity-50 sm:hidden"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />Refresh</button></div>
          {loadError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{loadError}</span><button type="button" onClick={() => loadApplications(true)} className="font-semibold underline underline-offset-2">Retry</button></div>}
          {loading ? <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 10 }, (_, index) => <div key={index} className="h-[112px] animate-pulse rounded-2xl border border-[#eae4d8] bg-white" />)}</div><div className="h-[300px] animate-pulse rounded-2xl border border-[#eae4d8] bg-white" /></div> : <>
            {showAdminTools && <AdminTools overview={overview} users={users} orders={orders} complaints={complaints} logs={logs} search={search} setSearch={setSearch} orderStatus={orderStatus} setOrderStatus={setOrderStatus} onUserStatus={handleUserStatus} onUserProfileUpdated={handleUserProfileUpdated} onComplaintStatus={handleComplaintStatus} activeTab={activeTab} userLoading={userLoading} permissions={adminProfile?.permissions} onSensitiveAction={beginSensitiveAction} adminProfile={adminProfile} adminAccounts={adminAccounts} adminAccountsLoading={adminAccountsLoading} onUpdateAdmin={handleUpdateAdminAccess} />}
            {activeTab === "overview" && <div className="mt-5 grid gap-5 xl:grid-cols-2">{section("Pending shop approvals", Store, shops, "shop")}{section("Pending rider approvals", Truck, riders, "rider")}</div>}
            {activeTab === "shops" && <EntityManagement type="shop" pending={shops} verified={verifiedShops} rejected={rejectedShops} onDetails={openDetails} onSuspend={handleSuspend} busy={verifying} search={search} setSearch={setSearch} canManage={adminProfile?.permissions?.manage === true} />}
            {activeTab === "riders" && <EntityManagement type="rider" pending={riders} verified={verifiedRiders} rejected={rejectedRiders} onDetails={openDetails} onSuspend={handleSuspend} busy={verifying} search={search} setSearch={setSearch} canManage={adminProfile?.permissions?.manage === true} />}
          </>}
        </main>
      </div>
      <ApplicationDetails
        key={application ? getId(application.item) : "closed"}
        application={application}
        onClose={() => setApplication(null)}
        onVerify={handleVerify}
        onReject={handleReject}
        onUnverify={handleUnverify}
        onSuspend={handleSuspend}
        onReviewMedicine={handleReviewMedicine}
        onUpdateShop={handleUpdateShop}
        canManage={adminProfile?.permissions?.manage === true}
        onViewDocuments={viewVerificationDocuments}
        verificationDocuments={verificationDocuments}
        medicineReviewing={application ? verifying === `medicine:${getId(application.item)}` : false}
        verifying={application ? verifying === `${application.type}:${getId(application.item)}` : false}
      />
      <AdminActionDialog dialog={actionDialog} setDialog={setActionDialog} onConfirm={confirmAction} busy={Boolean(verifying)} />
      <SensitiveOtpDialog dialog={sensitiveOtpDialog} otp={sensitiveOtp} setOtp={setSensitiveOtp} onClose={() => setSensitiveOtpDialog(null)} onSubmit={confirmSensitiveAction} busy={sensitiveOtpBusy} error={sensitiveOtpError} />
    </div>
  );
};

export default Dashboard;
