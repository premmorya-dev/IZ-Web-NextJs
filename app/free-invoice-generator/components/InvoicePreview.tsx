"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { InvoiceState } from "./invoiceTypes";

/**
 * Invoicezy – live invoice preview (hero-style design)
 *
 * - Always drawn as a real A4-style sheet (794px wide) and scaled to fit the screen.
 * - Layout matches the hero sample: header, date band, party boxes, itemised table,
 *   QR + signature, summary box, amount in words, notes & terms.
 * - Parties: with a ship-to address -> Bill To (left) + Ship To (right);
 *   without -> From (left) + Bill To (right).
 * - UPI QR is generated from the UPI ID (qrcode.react).
 * - Three templates (premium / modern / minimal) driven by state.design.
 * - HSN/SAC is read from item.extra.hsn, optional description from item.extra.desc.
 */

export const INVOICE_PAGE_WIDTH = 794;
const PAGE_MIN_HEIGHT = 1123;

const LOGO_MAX_W = 132;
const LOGO_MAX_H = 64;
const SIGN_MAX_W = 200;
const SIGN_MAX_H = 64;

/* ------------------------------- extra types ------------------------------ */

export type ShipTo = { name: string; address: string; phone: string };
export type ShipMode = "none" | "same" | "different";
export type InvoiceStateX = InvoiceState & { shipMode?: ShipMode; shipTo?: ShipTo };

/* --------------------------- image upload helper --------------------------- */

/**
 * Use this in your upload handler so big images are shrunk BEFORE they are
 * stored in state:
 *   const url = await resizeImageToDataUrl(file, 400, 400);   // logo
 *   const url = await resizeImageToDataUrl(file, 500, 200);   // signature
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

/* ---------------------------------- UPI ---------------------------------- */

export function isValidUpi(id: string | undefined | null) {
  return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]{1,}$/.test((id || "").trim());
}

export function buildUpiUrl(upiId: string, payeeName: string, amount: number) {
  const parts = [`pa=${encodeURIComponent(upiId.trim())}`];
  if (payeeName.trim()) parts.push(`pn=${encodeURIComponent(payeeName.trim())}`);
  if (amount > 0) parts.push(`am=${amount.toFixed(2)}`);
  parts.push("cu=INR");
  return `upi://pay?${parts.join("&")}`;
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
  let s = `Indian Rupees ${rupeesInWords(rupees)}`;
  if (paise) s += ` and ${below100(paise)} Paise`;
  return `${s} Only`;
}

const LABELS = {
  English: {
    invoice: "INVOICE", from: "From", billTo: "Bill to", shipTo: "Ship to", date: "Issue date",
    due: "Due date", amountDue: "Amount due", desc: "Description", hsn: "HSN/SAC", qty: "Qty", rate: "Rate",
    discount: "Disc.", taxable: "Taxable", amount: "Amount", subtotal: "Subtotal", discountLbl: "Discount",
    cgst: "CGST", sgst: "SGST", igst: "IGST", totalTax: "Total tax", shipping: "Shipping",
    other: "Other charges", roundOff: "Round off", grand: "Grand total", paid: "Paid", balance: "Total due",
    notes: "Notes", terms: "Terms & conditions", payment: "Payment details", scan: "Scan to pay",
    bank: "Bank", holder: "Account holder", accNo: "Account no.", ifsc: "IFSC", upi: "UPI ID",
    sign: "Authorised signature", words: "Total amount in words", gstin: "GSTIN",
    paidS: "PAID", unpaidS: "UNPAID", partialS: "PART PAID", thanks: "Thank you for your business",
    placeholderSeller: "Your business name", placeholderBuyer: "Client name", placeholderItem: "Item description",
    addShip: "Add delivery address",
  },
  Hindi: {
    invoice: "इनवॉइस", from: "विक्रेता", billTo: "ग्राहक", shipTo: "डिलीवरी पता", date: "दिनांक",
    due: "देय तिथि", amountDue: "देय राशि", desc: "विवरण", hsn: "HSN/SAC", qty: "मात्रा", rate: "दर",
    discount: "छूट", taxable: "कर योग्य", amount: "राशि", subtotal: "उप-योग", discountLbl: "कुल छूट",
    cgst: "CGST", sgst: "SGST", igst: "IGST", totalTax: "कुल कर", shipping: "शिपिंग",
    other: "अन्य शुल्क", roundOff: "राउंड ऑफ", grand: "कुल योग", paid: "भुगतान किया", balance: "बकाया राशि",
    notes: "नोट्स", terms: "नियम व शर्तें", payment: "भुगतान विवरण", scan: "भुगतान के लिए स्कैन करें",
    bank: "बैंक", holder: "खाता धारक", accNo: "खाता संख्या", ifsc: "IFSC", upi: "UPI ID",
    sign: "अधिकृत हस्ताक्षर", words: "कुल राशि शब्दों में", gstin: "GSTIN",
    paidS: "भुगतान हो गया", unpaidS: "बकाया", partialS: "आंशिक भुगतान", thanks: "आपके व्यवसाय के लिए धन्यवाद",
    placeholderSeller: "आपके व्यवसाय का नाम", placeholderBuyer: "ग्राहक का नाम", placeholderItem: "वस्तु / सेवा का विवरण",
    addShip: "डिलीवरी पता जोड़ें",
  },
};

const INK = "#111827";
const MUTE = "#6b7280";
const SOFT = "#9ca3af";
const LINE = "#e5e7eb";
const ZEBRA = "#f8fafc";
const NAVY = "#1e1b4b";

const splitLines = (s: string | undefined) =>
  (s || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/* -------------------------------- component ------------------------------- */

export default function InvoicePreview({
  state,
  onChange,
}: {
  state: InvoiceStateX;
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
  const displayFont = font === "Inter" || font === "Space Grotesk" ? "Space Grotesk" : font;
  const bodyStack = `"${font}", "Inter", ui-sans-serif, system-ui, "Noto Sans Devanagari", sans-serif`;
  const displayStack = `"${displayFont}", "Inter", ui-sans-serif, system-ui, "Noto Sans Devanagari", sans-serif`;
  const tint = `${accent}14`;
  const tintBorder = `${accent}30`;

  const gstOn = state.gstMode !== "none";
  const intra = state.gstMode === "intra";
  const showDisc = !!opt.showDiscountColumn;
  const showTax = !!opt.showTaxColumn && gstOn;
  const customCols = state.customColumns;
  const validCustomFields = state.customFields.filter((f) => f.label.trim() && f.value.trim());

  const pay = state.payment;
  const hasBank = !!(pay.bankName || pay.accountName || pay.accountNumber || pay.ifsc);
  const showBank = !!opt.showPaymentDetails && hasBank;
  const upiValid = isValidUpi(pay.upiId);
  const showQr = !!opt.showQr && state.currency === "INR" && upiValid;
  const showPaymentBox = showBank || showQr;
  const upiUrl = showQr ? buildUpiUrl(pay.upiId, state.seller.name || "", t.balance) : "";

  // Ship To is shown ONLY when the visitor adds a delivery address.
  //  - "same"      -> Ship To repeats the billing details
  //  - "different" -> Ship To uses the separate delivery details
  const ship = state.shipTo;
  const shipMode = state.shipMode ?? "none";
  const shipOn = shipMode !== "none";
  const shipName = shipMode === "same" ? state.buyer.name : ship?.name || "";
  const shipLines = (
    shipMode === "same"
      ? [...splitLines(state.buyer.address), state.buyer.phone || ""]
      : [...splitLines(ship?.address), ship?.phone || ""]
  ).filter(Boolean);

  const statusMeta =
    state.status === "paid"
      ? { text: L.paidS, bg: "#DCFCE7", fg: "#166534" }
      : state.status === "partial"
        ? { text: L.partialS, bg: "#FEF3C7", fg: "#92400E" }
        : null;

  const hasLogo = !!state.logoDataUrl;
  const hasSignature = !!state.signatureDataUrl;

  const label: CSSProperties = {
    fontSize: 9.5,
    fontWeight: 700,
    letterSpacing: state.language === "Hindi" ? 0 : "0.08em",
    color: accent,
    textTransform: "uppercase",
  };

  /* table styling per template */
  const headRow: CSSProperties =
    tpl === "premium"
      ? { background: accent, color: "#fff" }
      : tpl === "modern"
        ? { background: `${accent}1A`, color: accent }
        : { borderBottom: `2px solid ${accent}`, color: accent };
  const th = (align: "left" | "right"): CSSProperties => ({
    padding: "10px 6px",
    textAlign: align,
    fontSize: 9.5,
    fontWeight: 700,
    letterSpacing: state.language === "Hindi" ? 0 : "0.05em",
    textTransform: "uppercase",
    color: "inherit",
  });
  const td = (align: "left" | "right"): CSSProperties => ({
    padding: "12px 6px",
    textAlign: align,
    fontSize: 11,
    color: MUTE,
    verticalAlign: "top",
  });

  /* column widths (description takes the rest) */
  const cols: number[] = [64, 36, 84];
  if (showDisc) cols.push(58);
  if (showTax) cols.push(84, ...(intra ? [66, 66] : [74]));
  customCols.forEach(() => cols.push(70));
  cols.push(94);

  const sellerLines = splitLines(state.seller.address);
  const contact = [state.seller.phone, state.seller.email].filter(Boolean).join("  |  ");

  const zoomBtn =
    "flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 bg-white text-lg font-semibold text-gray-700 active:bg-gray-100 disabled:opacity-40";

  const removeBtnStyle: CSSProperties = {
    border: "1px solid #FCA5A5",
    background: "#FEF2F2",
    color: "#B91C1C",
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  };

  const muted = (text: string) => <span style={{ opacity: 0.5 }}>{text}</span>;

  const bandStyle: CSSProperties =
    tpl === "minimal"
      ? { borderTop: `1px solid ${LINE}`, borderBottom: `1px solid ${LINE}` }
      : { borderTop: `3px solid ${accent}`, background: tint };

  const hasNotes = !!opt.showNotes && !!state.notes.trim();
  const hasTerms = !!opt.showTerms && !!state.terms.trim();

  return (
    <div>
      {/* Zoom controls */}
      <div className="no-print mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-gray-800">Invoice preview</span>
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
            style={{
              width: INVOICE_PAGE_WIDTH,
              minHeight: PAGE_MIN_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
              background: "#fff",
              color: INK,
              fontFamily: bodyStack,
              padding: "40px 0 0",
              border: `1px solid ${LINE}`,
              boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
            }}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 24,
                padding: "0 40px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 20, minWidth: 0 }}>
                {opt.showLogo &&
                  (hasLogo ? (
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
                  ) : (
                    <div
                      aria-hidden="true"
                      style={{
                        flexShrink: 0,
                        width: 62,
                        height: 62,
                        borderRadius: "50%",
                        background: tint,
                        border: `2px solid ${accent}`,
                        color: accent,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: displayStack,
                        fontSize: 28,
                        fontWeight: 800,
                      }}
                    >
                      {(state.seller.name.trim()[0] || "I").toUpperCase()}
                    </div>
                  ))}
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: displayStack,
                      fontSize: 22,
                      fontWeight: 700,
                      lineHeight: 1.25,
                      wordBreak: "break-word",
                    }}
                  >
                    {state.seller.name || muted(L.placeholderSeller)}
                  </div>
                  <div style={{ marginTop: 6 }}>
                    {sellerLines.map((l, i) => (
                      <div key={i} style={{ fontSize: 11, color: MUTE, lineHeight: 1.75 }}>
                        {l}
                      </div>
                    ))}
                    {contact && <div style={{ fontSize: 11, color: MUTE, lineHeight: 1.75 }}>{contact}</div>}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div
                  style={{
                    fontFamily: displayStack,
                    fontSize: 26,
                    fontWeight: 800,
                    letterSpacing: state.language === "Hindi" ? 0 : "0.2em",
                    color: tpl === "premium" ? NAVY : accent,
                    marginRight: state.language === "Hindi" ? 0 : -4,
                  }}
                >
                  {L.invoice}
                </div>
                <div style={{ height: 3, width: 84, background: accent, marginLeft: "auto", marginTop: 5 }} />
                <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: accent }}>
                  {state.invoiceNumber || "—"}
                </div>
                {opt.showGstin && state.seller.gstin && (
                  <div style={{ marginTop: 2, fontSize: 10.5, color: SOFT }}>
                    {L.gstin}: {state.seller.gstin}
                  </div>
                )}
                {statusMeta && (
                  <span
                    style={{
                      display: "inline-block",
                      marginTop: 6,
                      borderRadius: 9999,
                      padding: "2px 10px",
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      background: statusMeta.bg,
                      color: statusMeta.fg,
                    }}
                  >
                    {statusMeta.text}
                  </span>
                )}
              </div>
            </div>

            {/* Dates + amount due */}
            <div
              style={{
                ...bandStyle,
                marginTop: 24,
                padding: "18px 40px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", gap: 90 }}>
                <div>
                  <div style={{ ...label, color: MUTE, fontWeight: 600 }}>{L.date}</div>
                  <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{formatDate(state.invoiceDate)}</div>
                </div>
                <div>
                  <div style={{ ...label, color: MUTE, fontWeight: 600 }}>{L.due}</div>
                  <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{formatDate(state.dueDate)}</div>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={label}>{L.amountDue}</div>
                <div
                  style={{
                    marginTop: 2,
                    fontFamily: displayStack,
                    fontSize: 24,
                    fontWeight: 700,
                    color: accent,
                    whiteSpace: "nowrap",
                  }}
                >
                  {money(t.balance)}
                </div>
              </div>
            </div>

            {/* Parties */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 28,
                padding: "24px 40px 0",
              }}
            >
              {shipOn ? (
                <>
                  <Party
                    primary
                    accent={accent}
                    labelStyle={label}
                    title={L.billTo}
                    name={state.buyer.name || muted(L.placeholderBuyer)}
                    lines={[
                      opt.showGstin && state.buyer.gstin ? `${L.gstin}: ${state.buyer.gstin}` : "",
                      ...splitLines(state.buyer.address),
                      state.buyer.email,
                      state.buyer.phone,
                    ]}
                  />
                  <Party
                    accent={accent}
                    labelStyle={label}
                    title={L.shipTo}
                    name={shipName || muted(L.placeholderBuyer)}
                    lines={shipLines.length ? shipLines : [L.addShip]}
                  />
                </>
              ) : (
                <>
                  <Party
                    accent={accent}
                    labelStyle={label}
                    title={L.from}
                    name={state.seller.name || muted(L.placeholderSeller)}
                    lines={[
                      opt.showGstin && state.seller.gstin ? `${L.gstin}: ${state.seller.gstin}` : "",
                      ...sellerLines,
                      state.seller.email,
                      state.seller.phone,
                    ]}
                  />
                  <Party
                    primary
                    accent={accent}
                    labelStyle={label}
                    title={L.billTo}
                    name={state.buyer.name || muted(L.placeholderBuyer)}
                    lines={[
                      opt.showGstin && state.buyer.gstin ? `${L.gstin}: ${state.buyer.gstin}` : "",
                      ...splitLines(state.buyer.address),
                      state.buyer.email,
                      state.buyer.phone,
                    ]}
                  />
                </>
              )}
            </div>

            {validCustomFields.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "8px 24px",
                  padding: "16px 40px 0",
                  fontSize: 11,
                }}
              >
                {validCustomFields.map((f) => (
                  <div key={f.id}>
                    <span style={{ color: MUTE, fontWeight: 500 }}>{f.label}: </span>
                    <span style={{ fontWeight: 600 }}>{f.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Items table */}
            <div style={{ padding: "22px 40px 0" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                <colgroup>
                  <col />
                  {cols.map((c, i) => (
                    <col key={i} style={{ width: c }} />
                  ))}
                </colgroup>
                <thead>
                  <tr style={headRow}>
                    <th style={{ ...th("left"), paddingLeft: 8 }}>{L.desc}</th>
                    <th style={th("left")}>{L.hsn}</th>
                    <th style={th("right")}>{L.qty}</th>
                    <th style={th("right")}>{L.rate}</th>
                    {showDisc && <th style={th("right")}>{L.discount}</th>}
                    {showTax && <th style={th("right")}>{L.taxable}</th>}
                    {showTax && intra && <th style={th("right")}>{L.cgst}</th>}
                    {showTax && intra && <th style={th("right")}>{L.sgst}</th>}
                    {showTax && !intra && <th style={th("right")}>{L.igst}</th>}
                    {customCols.map((c) => (
                      <th key={c.id} style={th("right")}>
                        {c.label}
                      </th>
                    ))}
                    <th style={{ ...th("right"), paddingRight: 8 }}>{L.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.items.map((item, i) => {
                    const gross = (item.qty || 0) * (item.rate || 0);
                    const disc = gross * ((item.discountPercent || 0) / 100);
                    const taxable = gross - disc;
                    const pct = gstOn ? item.taxPercent || 0 : 0;
                    const taxAmt = (taxable * pct) / 100;
                    const lineAmount = taxable + taxAmt;
                    const last = i === state.items.length - 1;
                    const desc = item.extra?.desc || "";
                    return (
                      <tr
                        key={item.id}
                        style={{
                          background: tpl !== "minimal" && i % 2 === 1 ? ZEBRA : "#fff",
                          borderBottom: last ? `2px solid ${accent}` : `1px solid ${LINE}`,
                        }}
                      >
                        <td style={{ ...td("left"), paddingLeft: 8, paddingRight: 12 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: INK, wordBreak: "break-word", whiteSpace: "pre-line" }}>
                            {item.description || muted(L.placeholderItem)}
                          </div>
                          {desc && (
                            <div
                              style={{
                                marginTop: 5,
                                fontSize: 10,
                                lineHeight: 1.7,
                                color: MUTE,
                                wordBreak: "break-word",
                                whiteSpace: "pre-line",
                              }}
                            >
                              {desc}
                            </div>
                          )}
                        </td>
                        <td style={{ ...td("left"), wordBreak: "break-all" }}>{item.extra?.hsn || muted("—")}</td>
                        <td style={td("right")}>{item.qty || 0}</td>
                        <td style={{ ...td("right"), whiteSpace: "nowrap" }}>{money(item.rate)}</td>
                        {showDisc && (
                          <td style={td("right")}>
                            <div>{item.discountPercent ? `${item.discountPercent}%` : "-"}</div>
                            {disc > 0 && <div style={{ marginTop: 2 }}>{money(disc)}</div>}
                          </td>
                        )}
                        {showTax && <td style={{ ...td("right"), whiteSpace: "nowrap" }}>{money(taxable)}</td>}
                        {showTax && intra && (
                          <>
                            <td style={td("right")}>
                              <div>{pct ? `${pct / 2}%` : "-"}</div>
                              {taxAmt > 0 && <div style={{ marginTop: 2 }}>{money(taxAmt / 2)}</div>}
                            </td>
                            <td style={td("right")}>
                              <div>{pct ? `${pct / 2}%` : "-"}</div>
                              {taxAmt > 0 && <div style={{ marginTop: 2 }}>{money(taxAmt / 2)}</div>}
                            </td>
                          </>
                        )}
                        {showTax && !intra && (
                          <td style={td("right")}>
                            <div>{pct ? `${pct}%` : "-"}</div>
                            {taxAmt > 0 && <div style={{ marginTop: 2 }}>{money(taxAmt)}</div>}
                          </td>
                        )}
                        {customCols.map((c) => (
                          <td key={c.id} style={{ ...td("right"), wordBreak: "break-word" }}>
                            {item.extra?.[c.id] || ""}
                          </td>
                        ))}
                        <td
                          style={{
                            ...td("right"),
                            paddingRight: 8,
                            fontWeight: 700,
                            color: INK,
                            fontSize: 11.5,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {money(lineAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Payment (QR + bank) + signature + summary */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 28,
                padding: "26px 40px 0",
              }}
            >
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 22 }}>
                {showPaymentBox && (
                  <div style={{ border: `1px solid ${LINE}`, borderRadius: 10, padding: 14 }}>
                    <div style={label}>{L.payment}</div>
                    <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 16 }}>
                      {showQr && (
                        <div style={{ flexShrink: 0, textAlign: "center" }}>
                          <div style={{ border: `1px solid ${LINE}`, padding: 5, background: "#fff", lineHeight: 0 }}>
                            <QRCodeSVG value={upiUrl} size={92} level="M" bgColor="#ffffff" fgColor="#111827" />
                          </div>
                          <div style={{ marginTop: 4, fontSize: 9.5, fontWeight: 600, color: MUTE }}>{L.scan}</div>
                        </div>
                      )}
                      <div style={{ minWidth: 0, fontSize: 11, lineHeight: 1.8 }}>
                        {showQr && <Row k={L.upi} v={pay.upiId.trim()} />}
                        {showBank && pay.bankName && <Row k={L.bank} v={pay.bankName} />}
                        {showBank && pay.accountName && <Row k={L.holder} v={pay.accountName} />}
                        {showBank && pay.accountNumber && <Row k={L.accNo} v={pay.accountNumber} />}
                        {showBank && pay.ifsc && <Row k={L.ifsc} v={pay.ifsc} />}
                      </div>
                    </div>
                  </div>
                )}

                {opt.showSignature && (
                  <div style={{ width: 210, textAlign: "center" }}>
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
                    <div style={{ borderTop: `1px solid ${LINE}`, paddingTop: 6, fontSize: 10, color: SOFT }}>
                      {L.sign}
                    </div>
                  </div>
                )}
              </div>

              {/* Summary */}
              <div style={{ width: 300, flexShrink: 0 }}>
                <div style={{ border: `1px solid ${LINE}`, borderBottom: "none" }}>
                  <div
                    style={{
                      ...label,
                      background: ZEBRA,
                      padding: "8px 12px",
                      color: MUTE,
                      borderBottom: `1px solid ${LINE}`,
                    }}
                  >
                    {state.language === "Hindi" ? "इनवॉइस सारांश" : "INVOICE SUMMARY"}
                  </div>
                  <SumRow k={L.subtotal} v={money(t.subtotal)} />
                  {t.discount > 0 && <SumRow k={L.discountLbl} v={`-${money(t.discount)}`} />}
                  {t.tax > 0 && intra && (
                    <>
                      <SumRow k={L.cgst} v={money(t.cgst)} />
                      <SumRow k={L.sgst} v={money(t.sgst)} />
                    </>
                  )}
                  {t.tax > 0 && !intra && gstOn && <SumRow k={L.igst} v={money(t.igst)} />}
                  {t.tax > 0 && <SumRow k={L.totalTax} v={money(t.tax)} />}
                  {t.shipping > 0 && <SumRow k={L.shipping} v={money(t.shipping)} />}
                  {t.other > 0 && <SumRow k={L.other} v={money(t.other)} />}
                  {Math.abs(t.roundOff) >= 0.005 && (
                    <SumRow
                      k={L.roundOff}
                      v={`${t.roundOff > 0 ? "+" : "-"}${money(Math.abs(t.roundOff))}`}
                    />
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "11px 12px",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  <span>{L.grand}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{money(t.total)}</span>
                </div>
                {t.paid > 0 && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "0 12px 10px",
                      fontSize: 12,
                      color: MUTE,
                    }}
                  >
                    <span>{L.paid}</span>
                    <span style={{ whiteSpace: "nowrap", color: INK }}>-{money(t.paid)}</span>
                  </div>
                )}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "13px 12px",
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#fff",
                    background: accent,
                  }}
                >
                  <span>{L.balance}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{money(t.balance)}</span>
                </div>
              </div>
            </div>

            {/* Amount in words */}
            {state.currency === "INR" && t.total > 0 && (
              <div style={{ padding: "20px 40px 0" }}>
                <div
                  style={{
                    background: tint,
                    border: `1px solid ${tintBorder}`,
                    padding: "10px 16px",
                    textAlign: "right",
                  }}
                >
                  <div style={label}>{L.words}</div>
                  <div style={{ marginTop: 4, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}>
                    {amountInWords(t.total)}
                  </div>
                </div>
              </div>
            )}

            {/* Notes + terms */}
            {(hasNotes || hasTerms) && (
              <div
                style={{
                  margin: "26px 40px 0",
                  borderTop: `1px solid ${LINE}`,
                  paddingTop: 16,
                  display: "grid",
                  gridTemplateColumns: hasNotes && hasTerms ? "1fr 1fr" : "1fr",
                }}
              >
                {hasNotes && (
                  <div style={{ paddingRight: hasTerms ? 18 : 0 }}>
                    <div style={label}>{L.notes}</div>
                    <p style={{ margin: "8px 0 0", fontSize: 10.5, lineHeight: 1.75, color: MUTE, whiteSpace: "pre-line" }}>
                      {state.notes}
                    </p>
                  </div>
                )}
                {hasTerms && (
                  <div style={{ paddingLeft: hasNotes ? 18 : 0, borderLeft: hasNotes ? `1px solid ${LINE}` : "none" }}>
                    <div style={label}>{L.terms}</div>
                    <p style={{ margin: "8px 0 0", fontSize: 10.5, lineHeight: 1.75, color: MUTE, whiteSpace: "pre-line" }}>
                      {state.terms}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div style={{ flex: 1 }} />

            {/* Footer */}
            <div
              style={{
                marginTop: 28,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 40px",
                fontSize: 10.5,
                color: SOFT,
                borderTop: `3px solid ${accent}`,
              }}
            >
              <span>{L.thanks}</span>
              <span>Created with Invoicezy</span>
            </div>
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

function Party({
  title,
  name,
  lines,
  primary = false,
  accent,
  labelStyle,
}: {
  title: string;
  name: ReactNode;
  lines: string[];
  primary?: boolean;
  accent: string;
  labelStyle: CSSProperties;
}) {
  const shown = lines.filter((l) => l && l.trim() !== "");
  return (
    <div style={{ borderLeft: `4px solid ${primary ? accent : "#cbd5e1"}`, paddingLeft: 14, minWidth: 0 }}>
      <div style={primary ? labelStyle : { ...labelStyle, color: "#64748b" }}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700, wordBreak: "break-word", color: primary ? INK : "#475569" }}>
        {name}
      </div>
      <div style={{ marginTop: 3 }}>
        {shown.map((l, i) => (
          <div key={i} style={{ fontSize: 10.5, color: MUTE, lineHeight: 1.8, wordBreak: "break-word" }}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <span style={{ width: 84, flexShrink: 0, color: SOFT }}>{k}</span>
      <span style={{ fontWeight: 600, color: INK, wordBreak: "break-all" }}>{v}</span>
    </div>
  );
}

function SumRow({ k, v }: { k: string; v: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        padding: "8px 12px",
        fontSize: 12,
        color: MUTE,
        borderBottom: `1px solid ${LINE}`,
      }}
    >
      <span>{k}</span>
      <span style={{ color: INK, whiteSpace: "nowrap" }}>{v}</span>
    </div>
  );
}