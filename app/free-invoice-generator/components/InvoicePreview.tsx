"use client";

import { useEffect, useRef, useState } from "react";
import type { InvoiceState } from "./invoiceTypes";

/**
 * Invoicezy – live invoice preview
 *
 * - The invoice is always drawn as a real A4-style sheet (794px wide) and is
 *   scaled to fit the screen, so on a phone the customer sees the WHOLE invoice
 *   exactly as it will print, never a squeezed or broken layout.
 * - Zoom controls (+ / − / Fit) and double-tap zoom let people read every detail.
 * - Three templates (premium / modern / minimal) driven by state.design.
 * - Logo & signature images are size-capped with INLINE styles (no Tailwind
 *   dependency), so a huge upload can never stretch the invoice.
 * - Pass `onChange` to enable the "Remove logo / Remove signature" buttons.
 * - HSN/SAC column is shown for every item (read from item.extra.hsn).
 */

export const INVOICE_PAGE_WIDTH = 794;
const PAGE_MIN_HEIGHT = 1123;

const LOGO_MAX_W = 132;
const LOGO_MAX_H = 64;
const SIGN_MAX_W = 200;
const SIGN_MAX_H = 64;

/* --------------------------- image upload helper --------------------------- */

/**
 * Use this in your upload handler so big images are shrunk BEFORE they are
 * stored in state (smaller data URL, faster preview/PDF, no layout issues):
 *
 *   const url = await resizeImageToDataUrl(file, 400, 400);          // logo
 *   const url = await resizeImageToDataUrl(file, 500, 200);          // signature
 */
export function resizeImageToDataUrl(
  file: File,
  maxW = 400,
  maxH = 400,
  type: "image/png" | "image/jpeg" = "image/png"
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Canvas not supported"));
        return;
      }
      if (type === "image/jpeg") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL(type, 0.92));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid image"));
    };
    img.src = objectUrl;
  });
}

/* --------------------------------- totals --------------------------------- */

export function computeInvoiceTotals(state: InvoiceState) {
  let subtotal = 0;
  let discount = 0;
  let tax = 0;

  for (const item of state.items) {
    const gross = (item.qty || 0) * (item.rate || 0);
    const disc = gross * ((item.discountPercent || 0) / 100);
    subtotal += gross;
    discount += disc;
    if (state.gstMode !== "none") tax += (gross - disc) * ((item.taxPercent || 0) / 100);
  }

  const taxable = subtotal - discount;
  const shipping = state.optional?.showShipping === false ? 0 : state.shippingCharge || 0;
  const other = state.otherCharge || 0;
  const beforeRound = taxable + tax + shipping + other;
  const total = state.roundOffEnabled ? Math.round(beforeRound) : beforeRound;
  const roundOff = total - beforeRound;
  const paid =
    state.status === "paid" ? total : state.status === "partial" ? Math.min(state.amountPaid || 0, total) : 0;

  return {
    subtotal,
    discount,
    taxable,
    tax,
    cgst: tax / 2,
    sgst: tax / 2,
    igst: tax,
    shipping,
    other,
    roundOff,
    total,
    paid,
    balance: total - paid,
  };
}

/* --------------------------------- helpers -------------------------------- */

function makeMoney(currency: string) {
  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return (n: number) => fmt.format(n || 0);
}

function formatDate(value: string) {
  if (!value) return "—";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below100(n: number) {
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "");
}
function below1000(n: number) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? below100(r) : ""].filter(Boolean).join(" ");
}
function rupeesInWords(n: number) {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  const lakh = Math.floor((n % 1e7) / 1e5);
  const thousand = Math.floor((n % 1e5) / 1e3);
  const rest = n % 1e3;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}
function amountInWords(amount: number) {
  const cents = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(cents / 100);
  const paise = cents % 100;
  let s = `Rupees ${rupeesInWords(rupees)}`;
  if (paise) s += ` and ${below100(paise)} Paise`;
  return `${s} Only`;
}

const LABELS = {
  English: {
    invoice: "INVOICE", from: "From", billTo: "Bill to", invoiceNo: "Invoice no.", date: "Issue date",
    due: "Due date", status: "Status", desc: "Description", hsn: "HSN/SAC", qty: "Qty", rate: "Rate", discount: "Disc.",
    tax: "Tax", amount: "Amount", subtotal: "Subtotal", discountLbl: "Discount", cgst: "CGST", sgst: "SGST",
    igst: "IGST", shipping: "Shipping", other: "Other charges", roundOff: "Round off", total: "Total",
    paid: "Paid", balance: "Balance due", notes: "Notes", terms: "Terms & conditions",
    payment: "Payment details", bank: "Bank", holder: "Account holder", accNo: "Account no.", ifsc: "IFSC",
    upi: "UPI ID", sign: "Authorised signatory", words: "Amount in words", gstin: "GSTIN",
    paidS: "Paid", unpaidS: "Unpaid", partialS: "Part paid", thanks: "Thank you for your business",
    placeholderSeller: "Your business name", placeholderBuyer: "Client name", placeholderItem: "Item description",
  },
  Hindi: {
    invoice: "इनवॉइस", from: "विक्रेता", billTo: "ग्राहक", invoiceNo: "इनवॉइस नं.", date: "दिनांक",
    due: "देय तिथि", status: "स्थिति", desc: "विवरण", hsn: "HSN/SAC", qty: "मात्रा", rate: "दर", discount: "छूट",
    tax: "कर", amount: "राशि", subtotal: "उप-योग", discountLbl: "कुल छूट", cgst: "CGST", sgst: "SGST",
    igst: "IGST", shipping: "शिपिंग", other: "अन्य शुल्क", roundOff: "राउंड ऑफ", total: "कुल राशि",
    paid: "भुगतान किया", balance: "बकाया राशि", notes: "नोट्स", terms: "नियम व शर्तें",
    payment: "भुगतान विवरण", bank: "बैंक", holder: "खाता धारक", accNo: "खाता संख्या", ifsc: "IFSC",
    upi: "UPI ID", sign: "अधिकृत हस्ताक्षर", words: "राशि शब्दों में", gstin: "GSTIN",
    paidS: "भुगतान हो गया", unpaidS: "बकाया", partialS: "आंशिक भुगतान", thanks: "आपके व्यवसाय के लिए धन्यवाद",
    placeholderSeller: "आपके व्यवसाय का नाम", placeholderBuyer: "ग्राहक का नाम", placeholderItem: "वस्तु / सेवा का विवरण",
  },
};

/**
 * UPI QR slot.
 * The old preview drew a scannable QR here. Paste the same QR code you used
 * before (for example <QRCodeSVG value={upiUrl} size={92} />) and return it.
 */
function UpiQr({ upiUrl }: { upiUrl: string }) {
  void upiUrl;
  return null;
}

/* -------------------------------- component ------------------------------- */

export default function InvoicePreview({
  state,
  onChange,
}: {
  state: InvoiceState;
  /** Optional. When provided, "Remove logo" / "Remove signature" buttons appear under the preview. */
  onChange?: (patch: Partial<InvoiceState>) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [wrapW, setWrapW] = useState(0);
  const [pageH, setPageH] = useState(PAGE_MIN_HEIGHT);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWrapW(el.clientWidth);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const update = () => setPageH(el.offsetHeight);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = wrapW > 0 ? Math.min(1, wrapW / INVOICE_PAGE_WIDTH) : 1;
  const scale = fit * zoom;

  const L = LABELS[state.language === "Hindi" ? "Hindi" : "English"];
  const t = computeInvoiceTotals(state);
  const money = makeMoney(state.currency);
  const opt = state.optional;
  const accent = state.design.accentColor || "#4338CA";
  const tpl = state.design.template;
  const font = state.design.fontFamily || "Inter";

  const showDisc = !!opt.showDiscountColumn;
  const showTax = !!opt.showTaxColumn && state.gstMode !== "none";
  const customCols = state.customColumns;
  const validCustomFields = state.customFields.filter((f) => f.label.trim() && f.value.trim());

  const pay = state.payment;
  const hasBank = !!(pay.bankName || pay.accountName || pay.accountNumber || pay.ifsc);
  const hasPayment = !!opt.showPaymentDetails && (hasBank || !!pay.upiId);
  const upiUrl = pay.upiId
    ? `upi://pay?pa=${encodeURIComponent(pay.upiId)}&pn=${encodeURIComponent(state.seller.name || "")}&am=${t.balance.toFixed(2)}&cu=INR`
    : "";

  const statusMeta =
    state.status === "paid"
      ? { text: L.paidS, bg: "#DCFCE7", fg: "#166534" }
      : state.status === "partial"
        ? { text: L.partialS, bg: "#FEF3C7", fg: "#92400E" }
        : { text: L.unpaidS, bg: "#FEE2E2", fg: "#991B1B" };

  const headerStyle: React.CSSProperties =
    tpl === "premium"
      ? { background: accent, color: "#fff" }
      : tpl === "modern"
        ? { background: `${accent}14`, borderLeft: `10px solid ${accent}` }
        : { borderBottom: `2px solid ${accent}` };
  const titleColor = tpl === "premium" ? "#fff" : accent;

  const thStyle: React.CSSProperties =
    tpl === "premium"
      ? { background: accent, color: "#fff" }
      : tpl === "modern"
        ? { background: `${accent}1A`, color: accent }
        : { borderBottom: `2px solid ${accent}`, color: accent };

  const zoomBtn =
    "flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 bg-white text-lg font-semibold text-gray-700 active:bg-gray-100 disabled:opacity-40";

  const muted = (text: string) => <span style={{ opacity: 0.5 }}>{text}</span>;

  const hasLogo = !!state.logoDataUrl;
  const hasSignature = !!state.signatureDataUrl;

  const removeBtnStyle: React.CSSProperties = {
    border: "1px solid #FCA5A5",
    background: "#FEF2F2",
    color: "#B91C1C",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div>
      {/* Zoom controls */}
      <div className="no-print mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-white">Invoice preview</span>
        <div className="flex items-center gap-1.5" role="group" aria-label="Zoom">
          <button
            type="button"
            className={zoomBtn}
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
          >
            −
          </button>
          <span className="min-w-[3.25rem] text-center text-xs tabular-nums text-gray-700">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            className={zoomBtn}
            aria-label="Zoom in"
            disabled={zoom >= 3}
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(2)))}
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 active:bg-gray-100"
          >
            Fit
          </button>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="overflow-auto rounded-xl"
        style={{ touchAction: "pan-x pan-y pinch-zoom" }}
        onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
      >
        <div className="mx-auto" style={{ width: INVOICE_PAGE_WIDTH * scale, height: pageH * scale }}>
          <div
            id="izy-invoice-print-area"
            ref={pageRef}
            className="flex flex-col border border-gray-200 bg-white text-[13px] leading-[1.55] text-gray-900 shadow-md"
            style={{
              width: INVOICE_PAGE_WIDTH,
              minHeight: PAGE_MIN_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              fontFamily: `"${font}", ui-sans-serif, system-ui, "Noto Sans Devanagari", sans-serif`,
            }}
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-6 px-10 py-8" style={headerStyle}>
              <div className="flex min-w-0 items-center gap-4">
                {opt.showLogo && hasLogo && (
                  <div
                    style={{
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: LOGO_MAX_H + 8,
                      maxWidth: LOGO_MAX_W + 8,
                      padding: 4,
                      boxSizing: "border-box",
                      overflow: "hidden",
                      borderRadius: 8,
                      background: "#fff",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={state.logoDataUrl as string}
                      alt=""
                      style={{
                        display: "block",
                        width: "auto",
                        height: "auto",
                        maxWidth: LOGO_MAX_W,
                        maxHeight: LOGO_MAX_H,
                        objectFit: "contain",
                      }}
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="break-words text-[22px] font-bold leading-tight">
                    {state.seller.name || muted(L.placeholderSeller)}
                  </div>
                  {opt.showGstin && state.seller.gstin && (
                    <div className="mt-1 text-xs" style={{ opacity: 0.85 }}>
                      {L.gstin}: {state.seller.gstin}
                    </div>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div
                  className="text-[32px] font-extrabold leading-none"
                  style={{ color: titleColor, letterSpacing: state.language === "Hindi" ? 0 : "0.1em" }}
                >
                  {L.invoice}
                </div>
                <div className="mt-2 text-sm font-medium" style={{ color: titleColor, opacity: 0.9 }}>
                  #{state.invoiceNumber || "—"}
                </div>
              </div>
            </header>

            <main className="flex-1 px-10 pb-6 pt-7">
              {/* Meta strip */}
              <div
                className="grid grid-cols-4 gap-4 rounded-xl px-5 py-4 mt-5"
                style={{ background: `${accent}0F`, border: `1px solid ${accent}26` }}
              >
                <Meta label={L.invoiceNo} value={state.invoiceNumber || "—"} />
                <Meta label={L.date} value={formatDate(state.invoiceDate)} />
                <Meta label={L.due} value={formatDate(state.dueDate)} />
                <div>
                  <div className="text-[11px] font-medium text-gray-500">{L.status}</div>
                  <span
                    className="mt-1 inline-block rounded-full px-3 py-0.5 text-xs font-semibold"
                    style={{ background: statusMeta.bg, color: statusMeta.fg }}
                  >
                    {statusMeta.text}
                  </span>
                </div>
              </div>

              {/* Parties */}
              <div className="mt-7 grid grid-cols-2 gap-10">
                <Party
                  title={L.from}
                  accent={accent}
                  name={state.seller.name || muted(L.placeholderSeller)}
                  gstin={opt.showGstin && state.seller.gstin ? `${L.gstin}: ${state.seller.gstin}` : ""}
                  address={state.seller.address}
                  email={state.seller.email}
                  phone={state.seller.phone}
                />
                <Party
                  title={L.billTo}
                  accent={accent}
                  name={state.buyer.name || muted(L.placeholderBuyer)}
                  gstin={opt.showGstin && state.buyer.gstin ? `${L.gstin}: ${state.buyer.gstin}` : ""}
                  address={state.buyer.address}
                  email={state.buyer.email}
                  phone={state.buyer.phone}
                />
              </div>

              {validCustomFields.length > 0 && (
                <div className="mt-5 grid grid-cols-3 gap-x-6 gap-y-2 text-xs">
                  {validCustomFields.map((f) => (
                    <div key={f.id}>
                      <span className="font-medium text-gray-500">{f.label}: </span>
                      <span className="font-semibold text-gray-900">{f.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Items */}
              <table className="mt-7 w-full border-collapse text-[13px]">
                <thead>
                  <tr style={thStyle} className="text-left text-xs font-semibold">
                    <th className="w-9 px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">{L.desc}</th>
                    <th className="w-24 px-3 py-2.5">{L.hsn}</th>
                    {customCols.map((c) => (
                      <th key={c.id} className="px-3 py-2.5">
                        {c.label}
                      </th>
                    ))}
                    <th className="w-14 px-3 py-2.5 text-right">{L.qty}</th>
                    <th className="w-24 px-3 py-2.5 text-right">{L.rate}</th>
                    {showDisc && <th className="w-16 px-3 py-2.5 text-right">{L.discount}</th>}
                    {showTax && <th className="w-14 px-3 py-2.5 text-right">{L.tax}</th>}
                    <th className="w-28 px-3 py-2.5 text-right">{L.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.items.map((item, i) => {
                    const gross = (item.qty || 0) * (item.rate || 0);
                    const line = gross - gross * ((item.discountPercent || 0) / 100);
                    return (
                      <tr
                        key={item.id}
                        className="align-top"
                        style={{
                          background: tpl !== "minimal" && i % 2 === 1 ? "#F9FAFB" : undefined,
                          borderBottom: "1px solid #E5E7EB",
                        }}
                      >
                        <td className="px-3 py-3 text-gray-500">{i + 1}</td>
                        <td className="whitespace-pre-line break-words px-3 py-3 font-medium">
                          {item.description || muted(L.placeholderItem)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">{item.extra?.hsn || muted("—")}</td>
                        {customCols.map((c) => (
                          <td key={c.id} className="px-3 py-3">
                            {item.extra[c.id] || ""}
                          </td>
                        ))}
                        <td className="whitespace-nowrap px-3 py-3 text-right">{item.qty || 0}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">{money(item.rate)}</td>
                        {showDisc && (
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            {item.discountPercent ? `${item.discountPercent}%` : "—"}
                          </td>
                        )}
                        {showTax && (
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            {item.taxPercent ? `${item.taxPercent}%` : "—"}
                          </td>
                        )}
                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{money(line)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Totals + side info */}
              <div className="mt-6 grid grid-cols-[1fr_300px] gap-8">
                <div className="space-y-4">
                  {state.currency === "INR" && t.total > 0 && (
                    <div>
                      <div className="text-[11px] font-medium text-gray-500">{L.words}</div>
                      <div className="mt-0.5 text-[13px] font-semibold">{amountInWords(t.total)}</div>
                    </div>
                  )}

                  {hasPayment && (
                    <div className="rounded-xl border border-gray-200 p-4">
                      <div className="text-xs font-semibold" style={{ color: accent }}>
                        {L.payment}
                      </div>
                      <div className="mt-2 flex items-start justify-between gap-4">
                        <dl className="space-y-1 text-xs">
                          {pay.bankName && <Row k={L.bank} v={pay.bankName} />}
                          {pay.accountName && <Row k={L.holder} v={pay.accountName} />}
                          {pay.accountNumber && <Row k={L.accNo} v={pay.accountNumber} />}
                          {pay.ifsc && <Row k={L.ifsc} v={pay.ifsc} />}
                          {pay.upiId && <Row k={L.upi} v={pay.upiId} />}
                        </dl>
                        {opt.showQr && upiUrl && <UpiQr upiUrl={upiUrl} />}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <div className="space-y-1.5 text-[13px]">
                    <TotalRow k={L.subtotal} v={money(t.subtotal)} />
                    {t.discount > 0 && <TotalRow k={L.discountLbl} v={`− ${money(t.discount)}`} />}
                    {t.tax > 0 && state.gstMode === "intra" && (
                      <>
                        <TotalRow k={L.cgst} v={money(t.cgst)} />
                        <TotalRow k={L.sgst} v={money(t.sgst)} />
                      </>
                    )}
                    {t.tax > 0 && state.gstMode === "inter" && <TotalRow k={L.igst} v={money(t.igst)} />}
                    {t.shipping > 0 && <TotalRow k={L.shipping} v={money(t.shipping)} />}
                    {t.other > 0 && <TotalRow k={L.other} v={money(t.other)} />}
                    {Math.abs(t.roundOff) >= 0.005 && (
                      <TotalRow k={L.roundOff} v={`${t.roundOff > 0 ? "+" : "−"} ${money(Math.abs(t.roundOff))}`} />
                    )}
                  </div>

                  <div
                    className="mt-3 flex items-center justify-between gap-3 rounded-xl px-4 py-3"
                    style={{ background: accent, color: "#fff" }}
                  >
                    <span className="text-sm font-semibold">{L.total}</span>
                    <span className="whitespace-nowrap text-lg font-extrabold">{money(t.total)}</span>
                  </div>

                  {t.paid > 0 && (
                    <div className="mt-3 space-y-1.5 text-[13px]">
                      <TotalRow k={L.paid} v={`− ${money(t.paid)}`} />
                      <div className="flex items-center justify-between border-t border-gray-300 pt-2 font-bold">
                        <span>{L.balance}</span>
                        <span className="whitespace-nowrap">{money(t.balance)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes & terms */}
              {((opt.showNotes && state.notes.trim()) || (opt.showTerms && state.terms.trim())) && (
                <div className="mt-7 grid grid-cols-2 gap-8 border-t border-gray-200 pt-5 text-xs">
                  {opt.showNotes && state.notes.trim() && (
                    <div>
                      <div className="font-semibold" style={{ color: accent }}>
                        {L.notes}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-gray-700">{state.notes}</p>
                    </div>
                  )}
                  {opt.showTerms && state.terms.trim() && (
                    <div>
                      <div className="font-semibold" style={{ color: accent }}>
                        {L.terms}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-gray-700">{state.terms}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Signature */}
              {opt.showSignature && (
                <div className="mt-8 flex justify-end">
                  <div style={{ width: 224, textAlign: "center" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "center",
                        height: SIGN_MAX_H,
                        overflow: "hidden",
                      }}
                    >
                      {hasSignature && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={state.signatureDataUrl as string}
                          alt=""
                          style={{
                            display: "block",
                            width: "auto",
                            height: "auto",
                            maxWidth: SIGN_MAX_W,
                            maxHeight: SIGN_MAX_H,
                            objectFit: "contain",
                          }}
                        />
                      )}
                    </div>
                    <div className="mt-1 border-t border-gray-400 pt-1 text-xs text-gray-600">{L.sign}</div>
                  </div>
                </div>
              )}
            </main>

            <footer
              className="flex items-center justify-between px-10 py-4 text-[11px] text-gray-500"
              style={{ borderTop: `3px solid ${accent}` }}
            >
              <span>{L.thanks}</span>
              <span>Created with Invoicezy</span>
            </footer>
          </div>
        </div>
      </div>

      {/* Remove buttons (not part of the printed invoice) */}
      {onChange && (hasLogo || hasSignature) && (
        <div className="no-print mt-3 flex flex-wrap items-center justify-center gap-2">
          {hasLogo && (
            <button
              type="button"
              style={removeBtnStyle}
              onClick={() => onChange({ logoDataUrl: "" } as Partial<InvoiceState>)}
            >
              ✕ Remove logo
            </button>
          )}
          {hasSignature && (
            <button
              type="button"
              style={removeBtnStyle}
              onClick={() => onChange({ signatureDataUrl: "" } as Partial<InvoiceState>)}
            >
              ✕ Remove signature
            </button>
          )}
        </div>
      )}

      <p className="no-print mt-3 text-center text-[11px] text-gray-500">
        Live preview. Tap + to zoom, or double-tap the invoice.
      </p>
    </div>
  );
}

/* ------------------------------- small parts ------------------------------ */

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-gray-500">{label}</div>
      <div className="mt-0.5 break-words text-[13px] font-semibold">{value}</div>
    </div>
  );
}

function Party({
  title,
  accent,
  name,
  gstin,
  address,
  email,
  phone,
}: {
  title: string;
  accent: string;
  name: React.ReactNode;
  gstin: string;
  address: string;
  email: string;
  phone: string;
}) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-semibold" style={{ color: accent }}>
        {title}
      </div>
      <div className="mt-1.5 break-words text-[15px] font-bold">{name}</div>
      <div className="mt-1 space-y-0.5 text-xs text-gray-700">
        {gstin && <div>{gstin}</div>}
        {address && <div className="whitespace-pre-line break-words">{address}</div>}
        {email && <div className="break-all">{email}</div>}
        {phone && <div>{phone}</div>}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-gray-500">{k}</dt>
      <dd className="break-all font-medium text-gray-900">{v}</dd>
    </div>
  );
}

function TotalRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-gray-700">
      <span>{k}</span>
      <span className="whitespace-nowrap font-medium text-gray-900">{v}</span>
    </div>
  );
}