"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  CloudUpload,
  Eye,
  FileText,
  Flag,
  PenLine,
  QrCode,
  Receipt,
  RefreshCw,
  Sparkles,
  Zap
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Content                                                                    */
/* -------------------------------------------------------------------------- */

const TRUST_POINTS = [
  { icon: BadgeCheck, label: "No Credit Card Required" },
  { icon: Sparkles, label: "Free Forever Plan" },
  { icon: Zap, label: "Setup in 30 Seconds" },
  { icon: Flag, label: "Made in India" },
  { icon: FileText, label: "GST Ready" },
  { icon: CloudUpload, label: "Secure Cloud Storage" }
];

const FLOATING_CARDS = [
  {
    icon: FileText,
    label: "GST Ready",
    position: "left-2 top-4 lg:-left-10 lg:top-6",
    initial: { opacity: 0, x: -32, y: -16 }
  },
  {
    icon: QrCode,
    label: "UPI Payments",
    position: "right-0 top-16 lg:-right-10 lg:top-20",
    initial: { opacity: 0, x: 32, y: -16 }
  },
  {
    icon: RefreshCw,
    label: "Recurring Invoices",
    position: "left-4 bottom-24 lg:-left-12 lg:bottom-28",
    initial: { opacity: 0, x: -32, y: 16 }
  },
  {
    icon: PenLine,
    label: "Digital Signature",
    position: "right-2 bottom-6 lg:-right-8 lg:bottom-8",
    initial: { opacity: 0, x: 32, y: 16 }
  }
];

const CAPABILITY_CHIPS = [
  { icon: Boxes, label: "Inventory" },
  { icon: CloudUpload, label: "Cloud Backup" },
  { icon: BadgeCheck, label: "Payment Reminders" }
];

const PRICING_PREVIEW = [
  {
    name: "Free",
    price: "\u20B90",
    suffix: "/ forever",
    detail: "10 invoices / month",
    recommended: false
  },
  {
    name: "Pro",
    price: "\u20B9299",
    suffix: "/ month",
    detail: "Unlimited invoices & clients",
    recommended: true
  }
];

const particles = [
  "left-[4%] top-[12%]",
  "left-[12%] top-[75%]",
  "left-[26%] top-[32%]",
  "left-[38%] top-[14%]",
  "left-[52%] top-[82%]",
  "left-[67%] top-[18%]",
  "left-[74%] top-[58%]",
  "left-[88%] top-[28%]",
  "left-[92%] top-[72%]"
];

/* -------------------------------------------------------------------------- */
/*  Invoice data + design tokens                                              */
/* -------------------------------------------------------------------------- */

const INV = {
  indigo: "#4338CA",
  navy: "#1e1b4b",
  tint: "#EEF2FF",
  ink: "#111827",
  mute: "#6b7280",
  soft: "#9ca3af",
  line: "#e5e7eb",
  zebra: "#f8fafc"
};

const MODAL_BG = "#0F1524";
const DISPLAY_FONT = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const BODY_FONT = "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const DATA = {
  seller: {
    name: "Global Design Pvt Ltd",
    lines: [
      "C-276 Noida Sector-62 Noida",
      "Chandigarh India 201301",
      "91 8750101087  |  prem.morya@invoicezy.com"
    ]
  },
  number: "IZY-26-0015",
  gstin: "GSTIN: GKGKVD1233425",
  issue: "13-11-2026",
  due: "13-11-2026",
  amountDue: "\u20B9132529.00",
  billTo: {
    name: "ABC LTD",
    lines: [
      "RC 290 Bharat nagar khora ghaziabad up Delhi",
      "ghaziabad Delhi India 201301",
      "premmorya1996@gmail.com | 8750101087",
      "GSTIN: 07AABCS1234D1ZV"
    ]
  },
  shipTo: {
    name: "Kiran Kumari",
    lines: ["RC 290 Bharat nagar khora ghaziabad up", "Delhi India 201301", "8750101087"]
  },
  items: [
    {
      name: "Office Notebook (A5)",
      desc: "Premium A5 ruled notebook with 200 pages, durable hardcover, and smooth paper. Ideal for office, school, and personal note-taking.",
      hsn: "234567",
      qty: "1",
      rate: "\u20B950000.00",
      disc: "-",
      discAmt: "",
      taxable: "\u20B950000",
      igst: "18.00%",
      igstAmt: "\u20B99000",
      amount: "\u20B959000.00"
    },
    {
      name: "Website Development",
      desc: "Molestiae sapiente aliquid ab omnis veritatis. Enim et exercitationem odit in rem aut. Non dolorem reiciendis ea quos aut ex.",
      hsn: "114766",
      qty: "2",
      rate: "\u20B932796.00",
      disc: "5.00%",
      discAmt: "\u20B93279.6",
      taxable: "\u20B962312.4",
      igst: "18.00%",
      igstAmt: "\u20B911216.232",
      amount: "\u20B973528.63"
    }
  ],
  summary: [
    ["Subtotal", "\u20B9115592.00"],
    ["Discount", "-\u20B93279.60"],
    ["CGST", "\u20B90.00"],
    ["SGST", "\u20B90.00"],
    ["IGST", "\u20B920216.23"],
    ["Total Tax", "\u20B920216.23"],
    ["Round Off", "\u20B90.37"]
  ],
  grand: "\u20B9132528.63",
  totalDue: "\u20B9132529.00",
  words:
    "Indian Rupees One Lakh Thirty Two Thousand Five Hundred Twenty Eight and Sixty Three Paise Only",
  notes: [
    "Thank you for your business! We appreciate your prompt payment.",
    "Please include the invoice number when making payment."
  ],
  terms: [
    "Payment Terms: Payment is due within 30 days from the date of invoice unless otherwise agreed upon in writing. Late payments may incur a 2% monthly interest charge.",
    "Delivery of Goods/Services: All goods/services are delivered as specified in the invoice. Any discrepancies must be reported within 7 days of receipt."
  ]
};

const FULL_WIDTH = 794; // A4 at 96dpi
const A4_HEIGHT = 1123;
const COMPACT_BELOW = 480; // preview columns narrower than this use the phone layout
const PREVIEW_H_DESKTOP = 440;
const PREVIEW_H_MOBILE = 360;

/* -------------------------------------------------------------------------- */
/*  Motion helpers                                                            */
/* -------------------------------------------------------------------------- */

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay, duration: 0.55, ease: "easeOut" }
  })
};

function Reveal({ children, delay = 0, className }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      custom={delay}
      variants={fadeUp}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small presentational pieces                                              */
/* -------------------------------------------------------------------------- */

function TrustStrip() {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs text-slate-400 light:text-slate-600 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-3 sm:text-sm">
      {TRUST_POINTS.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5 sm:gap-2">
          <item.icon className="h-3.5 w-3.5 shrink-0 text-success-light sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

function CapabilityChips() {
  return (
    <div className="hidden flex-wrap gap-2 sm:flex">
      {CAPABILITY_CHIPS.map((chip) => (
        <span
          key={chip.label}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-slate-300 light:border-slate-200 light:bg-slate-50 light:text-slate-600"
        >
          <chip.icon className="h-3.5 w-3.5" aria-hidden="true" />
          {chip.label}
        </span>
      ))}
    </div>
  );
}

function PricingPreview() {
  return (
    <div
      className="grid grid-cols-2 gap-2.5 sm:gap-3"
      role="group"
      aria-label="Invoicezy pricing preview"
    >
      {PRICING_PREVIEW.map((plan) => (
        <div
          key={plan.name}
          className={cn(
            "relative rounded-xl border p-3 sm:rounded-2xl sm:p-4",
            plan.recommended
              ? "border-primary/40 bg-primary/[0.08] shadow-[0_0_0_1px_rgba(99,102,241,0.15)]"
              : "border-white/10 bg-white/[0.03] light:border-slate-200 light:bg-slate-50"
          )}
        >
          {plan.recommended ? (
            <span className="absolute -top-2.5 right-3 rounded-full bg-primary px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white sm:right-4 sm:px-2.5 sm:text-[10px]">
              Recommended
            </span>
          ) : null}
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 sm:text-xs">{plan.name}</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-white light:text-slate-950">
            <span className="text-xl font-semibold sm:text-2xl">{plan.price}</span>
            <span className="text-[10px] text-slate-400 light:text-slate-500 sm:text-xs">{plan.suffix}</span>
          </p>
          <p className="mt-1 text-[10px] text-slate-400 light:text-slate-600 sm:text-xs">{plan.detail}</p>
        </div>
      ))}
    </div>
  );
}

function FloatingChip({ icon: Icon, label, position, initial, delay }) {
  return (
    <motion.div
      initial={initial}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ delay, duration: 0.5, ease: "easeOut" }}
      className={cn(
        "glass-card absolute z-20 hidden items-center gap-2 px-3 py-2 text-[11px] font-medium text-white shadow-glow md:flex lg:gap-2.5 lg:px-3.5 lg:py-2.5 lg:text-xs",
        position
      )}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-primary-light">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
     <span className="text-primary">{label}</span> 
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Invoice: shared hook + drawings                                           */
/* -------------------------------------------------------------------------- */

function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function Logo({ size = 64 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, width: size }}>
      <svg viewBox="0 0 40 40" width={size * 0.55} height={size * 0.55} aria-hidden="true">
        <defs>
          <linearGradient id="izyLogoG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22D3EE" />
            <stop offset="1" stopColor="#4338CA" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="19" fill="#EEF2FF" stroke="url(#izyLogoG)" strokeWidth="2" />
        <path d="M22.5 7 11 22h7l-2 11 13-16h-7.5z" fill="url(#izyLogoG)" />
      </svg>
      <span style={{ fontFamily: DISPLAY_FONT, fontSize: size * 0.2, fontWeight: 700, color: INV.indigo, lineHeight: 1 }}>
        InvoiceZy
      </span>
    </div>
  );
}

function QrArt({ size = 72 }) {
  const n = 25;
  let seed = 11;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const tl = r < 7 && c < 7;
      const tr = r < 7 && c >= n - 7;
      const bl = r >= n - 7 && c < 7;
      let dark;
      if (tl || tr || bl) {
        const lr = r % (n - 7 > 0 && r >= n - 7 ? n - 7 : 7);
        const lc = c >= n - 7 ? c - (n - 7) : c;
        const rr = r >= n - 7 ? r - (n - 7) : lr;
        dark = rr === 0 || rr === 6 || lc === 0 || lc === 6 || (rr >= 2 && rr <= 4 && lc >= 2 && lc <= 4);
      } else {
        dark = rnd() > 0.52;
      }
      if (dark) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#111827" />
    </svg>
  );
}

function Signature({ width = 80 }) {
  return (
    <svg viewBox="0 0 60 34" width={width} height={(width * 34) / 60} aria-hidden="true">
      <path
        d="M4 26 C9 6 15 5 14 20 C13 30 21 9 27 16 C31 21 26 27 34 20 L52 17"
        fill="none"
        stroke="#1f2937"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const labelStyle = {
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: "0.08em",
  color: INV.indigo,
  textTransform: "uppercase"
};

function SummaryBox() {
  return (
    <div style={{ width: 300 }}>
      <div style={{ border: `1px solid ${INV.line}`, borderBottom: "none" }}>
        <div style={{ ...labelStyle, background: INV.zebra, padding: "8px 12px", color: INV.mute, borderBottom: `1px solid ${INV.line}` }}>
          INVOICE SUMMARY
        </div>
        {DATA.summary.map(([k, v]) => (
          <div
            key={k}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              padding: "8px 12px",
              fontSize: 12,
              color: INV.mute,
              borderBottom: `1px solid ${INV.line}`
            }}
          >
            <span>{k}</span>
            <span style={{ color: INV.ink, whiteSpace: "nowrap" }}>{v}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "11px 12px", fontSize: 13, fontWeight: 700, color: INV.ink }}>
        <span>Grand Total</span>
        <span style={{ whiteSpace: "nowrap" }}>{DATA.grand}</span>
      </div>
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
          background: INV.indigo
        }}
      >
        <span>Total Due</span>
        <span style={{ whiteSpace: "nowrap" }}>{DATA.totalDue}</span>
      </div>
    </div>
  );
}

/* ---- Full A4 invoice ---- */

function FullInvoice() {
  const cols = [190, 58, 34, 76, 58, 72, 34, 34, 74, 84];
  const th = (align) => ({
    padding: "10px 6px",
    textAlign: align,
    fontSize: 9.5,
    fontWeight: 700,
    letterSpacing: "0.05em",
    color: "#fff"
  });
  const td = (align) => ({
    padding: "12px 6px",
    textAlign: align,
    fontSize: 11,
    color: INV.mute,
    verticalAlign: "top"
  });

  return (
    <div style={{ background: "#fff", color: INV.ink, fontFamily: BODY_FONT, padding: "40px 0 36px", boxSizing: "border-box", minHeight: A4_HEIGHT }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "0 40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Logo size={70} />
          <div>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: 700, color: INV.ink }}>{DATA.seller.name}</div>
            <div style={{ marginTop: 6 }}>
              {DATA.seller.lines.map((l) => (
                <div key={l} style={{ fontSize: 11, color: INV.mute, lineHeight: 1.75 }}>
                  {l}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 26, fontWeight: 800, letterSpacing: "0.2em", color: INV.navy, marginRight: -4 }}>
            INVOICE
          </div>
          <div style={{ height: 3, width: 84, background: INV.indigo, marginLeft: "auto", marginTop: 5 }} />
          <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: INV.indigo }}>{DATA.number}</div>
          <div style={{ marginTop: 2, fontSize: 10.5, color: INV.soft }}>{DATA.gstin}</div>
        </div>
      </div>

      {/* Dates + amount due */}
      <div
        style={{
          marginTop: 24,
          borderTop: `3px solid ${INV.indigo}`,
          background: INV.tint,
          padding: "18px 40px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <div style={{ display: "flex", gap: 90 }}>
          <div>
            <div style={{ ...labelStyle, color: INV.mute, fontWeight: 600 }}>Issue date</div>
            <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{DATA.issue}</div>
          </div>
          <div>
            <div style={{ ...labelStyle, color: INV.mute, fontWeight: 600 }}>Due date</div>
            <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{DATA.due}</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={labelStyle}>Amount due</div>
          <div style={{ marginTop: 2, fontFamily: DISPLAY_FONT, fontSize: 24, fontWeight: 700, color: INV.indigo }}>
            {DATA.amountDue}
          </div>
        </div>
      </div>

      {/* Parties */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, padding: "24px 40px 0" }}>
        <div style={{ borderLeft: `4px solid ${INV.indigo}`, paddingLeft: 14 }}>
          <div style={labelStyle}>Bill to</div>
          <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700 }}>{DATA.billTo.name}</div>
          <div style={{ marginTop: 3 }}>
            {DATA.billTo.lines.map((l) => (
              <div key={l} style={{ fontSize: 10.5, color: INV.mute, lineHeight: 1.8 }}>
                {l}
              </div>
            ))}
          </div>
        </div>
        <div style={{ borderLeft: "4px solid #cbd5e1", paddingLeft: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#64748b" }}>Ship To:</div>
          <div style={{ marginTop: 5, fontSize: 11, fontWeight: 700, color: "#475569" }}>{DATA.shipTo.name}</div>
          <div style={{ marginTop: 3 }}>
            {DATA.shipTo.lines.map((l) => (
              <div key={l} style={{ fontSize: 10.5, color: INV.mute, lineHeight: 1.8 }}>
                {l}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Items table */}
      <div style={{ padding: "22px 40px 0" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <colgroup>
            {cols.map((c, i) => (
              <col key={i} style={{ width: c }} />
            ))}
          </colgroup>
          <thead>
            <tr style={{ background: INV.indigo }}>
              <th style={{ ...th("left"), paddingLeft: 8 }}>DESCRIPTION</th>
              <th style={th("left")}>HSN/SAC</th>
              <th style={th("right")}>QTY</th>
              <th style={th("right")}>RATE</th>
              <th style={th("right")}>DISC.</th>
              <th style={th("right")}>TAXABLE</th>
              <th style={th("right")}>CGST</th>
              <th style={th("right")}>SGST</th>
              <th style={th("right")}>IGST</th>
              <th style={{ ...th("right"), paddingRight: 8 }}>AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            {DATA.items.map((it, i) => (
              <tr
                key={it.name}
                style={{
                  background: i % 2 === 1 ? INV.zebra : "#fff",
                  borderBottom: i === DATA.items.length - 1 ? `2px solid ${INV.indigo}` : `1px solid ${INV.line}`
                }}
              >
                <td style={{ ...td("left"), paddingLeft: 8, paddingRight: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: INV.ink }}>{it.name}</div>
                  <div style={{ marginTop: 6, fontSize: 10, lineHeight: 1.75, color: INV.mute }}>{it.desc}</div>
                </td>
                <td style={td("left")}>{it.hsn}</td>
                <td style={td("right")}>{it.qty}</td>
                <td style={{ ...td("right"), whiteSpace: "nowrap" }}>{it.rate}</td>
                <td style={td("right")}>
                  <div>{it.disc}</div>
                  {it.discAmt && <div style={{ marginTop: 2 }}>{it.discAmt}</div>}
                </td>
                <td style={td("right")}>{it.taxable}</td>
                <td style={td("right")}>-</td>
                <td style={td("right")}>-</td>
                <td style={td("right")}>
                  <div>{it.igst}</div>
                  <div style={{ marginTop: 2 }}>{it.igstAmt}</div>
                </td>
                <td style={{ ...td("right"), paddingRight: 8, fontWeight: 700, color: INV.ink, fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {it.amount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* QR + signature + summary */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 28, padding: "26px 40px 0" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 40, flex: 1, minWidth: 0 }}>
          <QrArt size={74} />
          <div style={{ flex: 1, textAlign: "center", maxWidth: 240 }}>
            <Signature width={74} />
            <div style={{ borderTop: `1px solid ${INV.line}`, paddingTop: 6, fontSize: 10, color: INV.soft }}>
              Authorized Signature
            </div>
          </div>
        </div>
        <SummaryBox />
      </div>

      {/* Words */}
      <div style={{ padding: "20px 40px 0" }}>
        <div style={{ background: INV.tint, border: "1px solid #dbe3f5", padding: "10px 16px", textAlign: "right" }}>
          <div style={labelStyle}>TOTAL AMOUNT IN WORDS</div>
          <div style={{ marginTop: 4, fontSize: 12, fontWeight: 700, color: INV.ink, lineHeight: 1.5 }}>{DATA.words}</div>
        </div>
      </div>

      {/* Notes + terms */}
      <div style={{ margin: "26px 40px 0", borderTop: `1px solid ${INV.line}`, paddingTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr" }}>
        <div style={{ paddingRight: 18 }}>
          <div style={labelStyle}>Notes</div>
          {DATA.notes.map((t) => (
            <p key={t} style={{ margin: "8px 0 0", fontSize: 10.5, lineHeight: 1.75, color: INV.mute }}>
              {t}
            </p>
          ))}
        </div>
        <div style={{ paddingLeft: 18, borderLeft: `1px solid ${INV.line}` }}>
          <div style={labelStyle}>Terms &amp; Conditions</div>
          {DATA.terms.map((t) => (
            <p key={t} style={{ margin: "8px 0 0", fontSize: 10.5, lineHeight: 1.75, color: INV.mute }}>
              {t}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---- Compact top-of-invoice (phone preview card only; popup always shows full A4) ---- */

function CompactInvoice() {
  return (
    <div style={{ background: "#fff", color: INV.ink, fontFamily: BODY_FONT, boxSizing: "border-box" }}>
      <div style={{ padding: "18px 16px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Logo size={52} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{DATA.seller.name}</div>
            <div style={{ marginTop: 4 }}>
              {DATA.seller.lines.map((l) => (
                <div key={l} style={{ fontSize: 11, color: INV.mute, lineHeight: 1.65, wordBreak: "break-word" }}>
                  {l}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: `1px solid ${INV.line}`,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 8
          }}
        >
          <div>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: 800, letterSpacing: "0.16em", color: INV.navy }}>
              INVOICE
            </div>
            <div style={{ height: 3, width: 56, background: INV.indigo, marginTop: 4 }} />
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: INV.indigo }}>{DATA.number}</div>
            <div style={{ marginTop: 2, fontSize: 10.5, color: INV.soft }}>{DATA.gstin}</div>
          </div>
        </div>
      </div>

      <div style={{ borderTop: `3px solid ${INV.indigo}`, background: INV.tint, padding: "14px 16px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <div style={{ ...labelStyle, color: INV.mute, fontWeight: 600 }}>Issue date</div>
            <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{DATA.issue}</div>
          </div>
          <div>
            <div style={{ ...labelStyle, color: INV.mute, fontWeight: 600 }}>Due date</div>
            <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700 }}>{DATA.due}</div>
          </div>
        </div>
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #dbe3f5", display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
          <div style={labelStyle}>Amount due</div>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: 700, color: INV.indigo }}>{DATA.amountDue}</div>
        </div>
      </div>

      <div style={{ padding: "16px 16px 18px" }}>
        <div style={{ borderLeft: `4px solid ${INV.indigo}`, paddingLeft: 12 }}>
          <div style={labelStyle}>Bill to</div>
          <div style={{ marginTop: 3, fontSize: 14, fontWeight: 700 }}>{DATA.billTo.name}</div>
          {DATA.billTo.lines.map((l) => (
            <div key={l} style={{ fontSize: 11.5, color: INV.mute, lineHeight: 1.7, wordBreak: "break-word" }}>
              {l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Preview card (fixed height) + popup (full A4)                             */
/* -------------------------------------------------------------------------- */

function InvoicePreview({ onOpen }) {
  const [wrapRef, width] = useElementWidth();

  const measured = width > 0;
  const compact = measured && width < COMPACT_BELOW;
  const scale = Math.min(1, width / FULL_WIDTH);
  const previewH = compact ? PREVIEW_H_MOBILE : PREVIEW_H_DESKTOP;

  return (
    <div
      ref={wrapRef}
      aria-label="Sample GST invoice made with Invoicezy"
      style={{
        position: "relative",
        width: "100%",
        height: previewH,
        boxSizing: "border-box",
        overflow: "hidden",
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.1)",
        background: "#ffffff",
        boxShadow: "0 30px 90px rgba(2,6,23,0.55)"
      }}
    >
      {measured && (
        <div onClick={onOpen} style={{ cursor: "pointer" }}>
          {compact ? (
            <CompactInvoice />
          ) : (
            <div style={{ width: FULL_WIDTH * scale, height: previewH }}>
              <div style={{ width: FULL_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                <FullInvoice />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom fade + button */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 150,
          background: "linear-gradient(to top, #ffffff 35%, rgba(255,255,255,0))",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          paddingBottom: 16,
          pointerEvents: "none"
        }}
      >
        <button
          type="button"
          onClick={onOpen}
          style={{
            pointerEvents: "auto",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            border: "none",
            borderRadius: 10,
            background: INV.indigo,
            color: "#fff",
            padding: "11px 20px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            boxShadow: "0 8px 24px -6px rgba(67,56,202,0.6)"
          }}
        >
          <Eye size={16} aria-hidden="true" /> View Full Invoice
        </button>
      </div>
    </div>
  );
}

function InvoiceModal({ onClose }) {
  const [areaRef, areaWidth] = useElementWidth();
  const fullRef = useRef(null);
  const [fullHeight, setFullHeight] = useState(A4_HEIGHT);
  const [zoom, setZoom] = useState(1);

  // Esc to close + lock page scroll while open
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Real invoice height (never shorter than A4)
  useEffect(() => {
    const el = fullRef.current;
    if (!el) return;
    const update = () => setFullHeight(el.offsetHeight);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [areaWidth]);

  const pad = areaWidth < 600 ? 12 : 24;
  const fit = areaWidth > 0 ? Math.min(1, (areaWidth - pad * 2) / FULL_WIDTH) : 0.5;
  const scale = fit * zoom;

  const ctrlBtn = {
    width: 32,
    height: 32,
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.15)",
    background: "rgba(255,255,255,0.06)",
    color: "#fff",
    fontSize: 18,
    lineHeight: 1,
    cursor: "pointer"
  };

  // Portal to <body>: the hero has animated (transformed) ancestors, which would break position:fixed.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full invoice preview"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(5,8,16,0.82)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "clamp(0px, 2vw, 24px)"
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 940,
          height: "100%",
          maxHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          background: MODAL_BG,
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "clamp(0px, 2vw, 16px)",
          overflow: "hidden",
          boxShadow: "0 30px 80px -20px rgba(0,0,0,0.7)"
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 16px",
            borderBottom: "1px solid rgba(255,255,255,0.08)"
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 15, fontWeight: 600, color: "#fff" }}>Sample Invoice</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{DATA.number} · A4</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" aria-label="Zoom out" style={ctrlBtn} onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}>
              −
            </button>
            <span style={{ minWidth: 44, textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
              {Math.round(scale * 100)}%
            </span>
            <button type="button" aria-label="Zoom in" style={ctrlBtn} onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}>
              +
            </button>
            <button type="button" aria-label="Close" style={{ ...ctrlBtn, marginLeft: 6, fontSize: 20 }} onClick={onClose}>
              ×
            </button>
          </div>
        </div>

        {/* Scroll area */}
        <div
          ref={areaRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            WebkitOverflowScrolling: "touch",
            padding: pad,
            background: "#1a2033"
          }}
        >
          <div
            style={{
              width: FULL_WIDTH * scale,
              height: fullHeight * scale,
              margin: "0 auto",
              boxShadow: "0 10px 40px rgba(0,0,0,0.5)",
              background: "#fff"
            }}
          >
            <div
              ref={fullRef}
              style={{ width: FULL_WIDTH, minHeight: A4_HEIGHT, transform: `scale(${scale})`, transformOrigin: "top left" }}
            >
              <FullInvoice />
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/*  Hero                                                                       */
/* -------------------------------------------------------------------------- */

export default function Hero() {
  const [open, setOpen] = useState(false);

  const openModal = () => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "view_full_invoice_click" });
    setOpen(true);
  };

  return (
    <section
      aria-label="Invoicezy — GST billing software for Indian businesses"
      className="relative flex min-h-screen items-center overflow-x-hidden pb-14 pt-28 sm:pb-24 sm:pt-32 lg:pt-36"
    >
      {/* Aurora / gradient lighting */}
      <div className="hero-orb left-1/2 top-12 h-72 w-72 -translate-x-1/2 bg-primary/30" aria-hidden="true" />
      <div className="hero-orb right-10 top-1/3 h-80 w-80 bg-accent/20" aria-hidden="true" />
      <div className="hero-orb left-0 top-1/2 h-72 w-72 bg-fuchsia-600/15" aria-hidden="true" />

      {/* Subtle particles */}
      <div aria-hidden="true">
        {particles.map((position, index) => (
          <motion.span
            key={position}
            animate={{ opacity: [0.2, 0.8, 0.2], y: [0, -10, 0] }}
            transition={{ delay: index * 0.2, duration: 4 + index * 0.2, repeat: Infinity }}
            className={cn("absolute h-2 w-2 rounded-full bg-white/20", position)}
          />
        ))}
      </div>

      <div className="section-shell relative z-10 grid w-full max-w-full gap-14 overflow-x-hidden lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:overflow-visible">
        {/* Left column */}
        <div className="min-w-0 max-w-2xl space-y-8">
          <Reveal delay={0}>
            <span className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 light:border-slate-200 light:bg-slate-50 light:text-slate-700 sm:text-sm">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary-light" aria-hidden="true" />
              <span className="truncate">GST billing for Indian businesses</span>
            </span>
          </Reveal>

          <div className="space-y-4">
            <h1 className="text-3xl font-bold leading-tight text-white sm:text-5xl md:text-6xl xl:text-7xl light:text-slate-950">
              <motion.span
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.55 }}
                className="block"
              >
                GST Billing &amp; Invoice Software
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.55 }}
                className="gradient-text block"
              >
                for Indian Businesses
              </motion.span>
            </h1>

            <Reveal delay={0.34}>
              <p className="max-w-xl text-base leading-7 text-slate-300 light:text-slate-600 sm:text-lg sm:leading-8">
                Create GST-compliant invoices, collect payments instantly with UPI QR
                codes, and track inventory and expenses — everything a growing Indian
                business needs to get paid faster, in one place.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.44} className="flex flex-col gap-4 sm:flex-row">
            <Link
              className={cn(buttonVariants({ size: "lg" }), "w-full justify-center sm:w-auto")}
              href="/register"
            >
              Start Free
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full justify-center sm:w-auto")}
              href="/pricing"
            >
              <Receipt className="h-5 w-5" aria-hidden="true" />
              See Pricing
            </Link>
          </Reveal>

          <Reveal delay={0.52}>
            <TrustStrip />
          </Reveal>

          <Reveal delay={0.58}>
            <CapabilityChips />
          </Reveal>

          <Reveal delay={0.64} className="max-w-md">
            <PricingPreview />
          </Reveal>
        </div>

        {/* Right column — invoice preview */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.7 }}
          className="relative mx-auto w-full min-w-0 max-w-xl"
        >
          <div className="absolute inset-8 rounded-full bg-primary/25 blur-[120px]" aria-hidden="true" />

          {FLOATING_CARDS.map((card, index) => (
            <FloatingChip
              key={card.label}
              icon={card.icon}
              label={card.label}
              position={card.position}
              initial={card.initial}
              delay={0.55 + index * 0.12}
            />
          ))}

          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 6, ease: "easeInOut", repeat: Infinity }}
            className="relative w-full max-w-full px-0 md:px-6 lg:px-0"
          >
            <InvoicePreview onOpen={openModal} />
          </motion.div>
        </motion.div>
      </div>

      {open && <InvoiceModal onClose={() => setOpen(false)} />}
    </section>
  );
}