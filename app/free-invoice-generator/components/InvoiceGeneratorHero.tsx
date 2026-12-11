"use client";

import { Fragment, useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Inline styles + a small <style> block for responsive rules (no Tailwind / styled-jsx).
 *
 * Hero goals: get the visitor to CREATE an invoice and then REGISTER.
 *  - Benefit-led headline
 *  - Primary CTA + secondary "See sample invoice" (opens the full popup)
 *  - Right side: fixed-height PREVIEW card, "View Full Invoice" opens the A4 popup
 *  - 6 top features as tiny chips directly under the CTA (no scrolling needed)
 *  - Mobile-first spacing so nothing feels cramped on phones
 */

const COLORS = {
  bg: "#0A0E1A",
  card: "#0F1524",
  cyan: "#22D3EE",
  violet: "#8B5CF6",
  amber: "#FBBF24",
  emerald: "#34D399",
  indigo: "#4338CA",
};

/* ------------------------------ Invoice data ------------------------------ */

const INV = {
  indigo: "#4338CA",
  navy: "#1e1b4b",
  tint: "#EEF2FF",
  ink: "#111827",
  mute: "#6b7280",
  soft: "#9ca3af",
  line: "#e5e7eb",
  zebra: "#f8fafc",
};

const DISPLAY_FONT = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const BODY_FONT = "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const DATA = {
  seller: {
    name: "Global Design Pvt Ltd",
    lines: ["C-276 Noida Sector-62 Noida", "Chandigarh India 201301", "91 8750101087  |  prem.morya@invoicezy.com"],
  },
  number: "IZY-26-0015",
  gstin: "GSTIN: GKGKVD1233425",
  issue: "13-11-2026",
  due: "13-11-2026",
  amountDue: "₹132529.00",
  billTo: {
    name: "ABC LTD",
    lines: [
      "RC 290 Bharat nagar khora ghaziabad up Delhi",
      "ghaziabad Delhi India 201301",
      "premmorya1996@gmail.com | 8750101087",
      "GSTIN: 07AABCS1234D1ZV",
    ],
  },
  shipTo: {
    name: "Kiran Kumari",
    lines: ["RC 290 Bharat nagar khora ghaziabad up", "Delhi India 201301", "8750101087"],
  },
  items: [
    {
      name: "Office Notebook (A5)",
      desc: "Premium A5 ruled notebook with 200 pages, durable hardcover, and smooth paper. Ideal for office, school, and personal note-taking.",
      hsn: "234567",
      qty: "1",
      rate: "₹50000.00",
      disc: "-",
      discAmt: "",
      taxable: "₹50000",
      igst: "18.00%",
      igstAmt: "₹9000",
      amount: "₹59000.00",
    },
    {
      name: "Website Development",
      desc: "Molestiae sapiente aliquid ab omnis veritatis. Enim et exercitationem odit in rem aut. Non dolorem reiciendis ea quos aut ex.",
      hsn: "114766",
      qty: "2",
      rate: "₹32796.00",
      disc: "5.00%",
      discAmt: "₹3279.6",
      taxable: "₹62312.4",
      igst: "18.00%",
      igstAmt: "₹11216.232",
      amount: "₹73528.63",
    },
  ],
  summary: [
    ["Subtotal", "₹115592.00"],
    ["Discount", "-₹3279.60"],
    ["CGST", "₹0.00"],
    ["SGST", "₹0.00"],
    ["IGST", "₹20216.23"],
    ["Total Tax", "₹20216.23"],
    ["Round Off", "₹0.37"],
  ] as [string, string][],
  grand: "₹132528.63",
  totalDue: "₹132529.00",
  words: "Indian Rupees One Lakh Thirty Two Thousand Five Hundred Twenty Eight and Sixty Three Paise Only",
  notes: [
    "Thank you for your business! We appreciate your prompt payment.",
    "Please include the invoice number when making payment.",
  ],
  terms: [
    "Payment Terms: Payment is due within 30 days from the date of invoice unless otherwise agreed upon in writing. Late payments may incur a 2% monthly interest charge.",
    "Delivery of Goods/Services: All goods/services are delivered as specified in the invoice. Any discrepancies must be reported within 7 days of receipt.",
  ],
};

const FULL_WIDTH = 794; // A4 at 96dpi
const A4_HEIGHT = 1123;
const COMPACT_BELOW = 480; // preview columns narrower than this use the phone layout
const PREVIEW_H_DESKTOP = 440;
const PREVIEW_H_MOBILE = 360;

/* ------------------------------ Feature content ------------------------------ */

// Top 6 features, shown as tiny chips right under the main CTA (no scrolling needed)
const FEATURES: { icon: ReactNode; label: string }[] = [
  {
    icon: (
      <>
        <rect width="5" height="5" x="3" y="3" rx="1" />
        <rect width="5" height="5" x="16" y="3" rx="1" />
        <rect width="5" height="5" x="3" y="16" rx="1" />
        <path d="M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1" />
      </>
    ),
    label: "UPI QR payments",
  },
  {
    icon: (
      <>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </>
    ),
    label: "Auto payment reminders",
  },
  {
    icon: (
      <>
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </>
    ),
    label: "Email invoices",
  },
  {
    icon: (
      <>
        <path d="m17 2 4 4-4 4" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <path d="m7 22-4-4 4-4" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </>
    ),
    label: "Recurring invoices",
  },
  {
    icon: (
      <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" />
    ),
    label: "Unlimited invoices & clients",
  },
  {
    icon: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
    label: "Cloud backup",
  },
];

/* --------------------------------- Hero ---------------------------------- */

export default function InvoiceGeneratorHero() {
  const [hovering, setHovering] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({ event: "view_free_invoice_generator" });
  }, []);

  const push = (event: string) => {
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({ event });
  };

  const openModal = () => {
    push("view_full_invoice_click");
    setOpen(true);
  };

  return (
    <section style={styles.hero}>
      <style>{`
        @keyframes izyPing {
          75%, 100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes izyPop {
          from { opacity: 0; transform: translateY(12px) scale(0.98); }
          to { opacity: 1; transform: none; }
        }
        @keyframes izyWord {
          from { opacity: 0; transform: translateY(14px); filter: blur(6px); }
          to { opacity: 1; transform: none; filter: blur(0); }
        }
        .izy-word {
          opacity: 0;
          animation: izyWord 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .izy-word { animation: none; opacity: 1; }
        }
        .izy-cta-row { display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .izy-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
        @media (max-width: 560px) {
          .izy-cta-primary { width: 100% !important; box-sizing: border-box; }
        }
      `}</style>

      <div aria-hidden="true" style={styles.glow} />
      <div aria-hidden="true" style={styles.fade} />

      <div style={styles.inner}>
        {/* Copy column */}
        <div style={styles.copyCol}>
          <div style={styles.badge}>
            <span style={styles.pingWrap}>
              <span style={styles.pingPulse} />
              <span style={styles.pingDot} />
            </span>
            GST Compliant · UPI QR · Pro PDFs
          </div>

          <RotatingHeadline />

          <p style={styles.sub}>
            Add your items and GST and totals calculate automatically. Preview a client-ready invoice,
            then download the PDF. Free, no credit card, no design skills needed.
          </p>

          <div className="izy-cta-row" style={{ marginTop: 22 }}>
            <a
              href="#invoice-tool"
              className="izy-cta-primary"
              style={{ ...styles.ctaBtn, transform: hovering ? "scale(1.02)" : "scale(1)" }}
              onMouseEnter={() => setHovering(true)}
              onMouseLeave={() => setHovering(false)}
              onClick={() => push("click_create_invoice_btn")}
            >
              Create My Invoice Free
              <span style={{ transform: hovering ? "translateX(2px)" : "none" }}>→</span>
            </a>
            <button type="button" onClick={openModal} style={styles.secondaryBtn}>
              👀 See how your invoice will look →
            </button>
            <p style={styles.ctaNote}>Takes under a minute · No signup needed to try it</p>
          </div>

 <ul style={styles.trustList}>
            <li style={styles.trustItem}>
              <CheckIcon /> No credit card required
            </li>
            <li style={styles.trustItem}>
              <CheckIcon /> Free forever plan
            </li>
            <li style={styles.trustItem}>
              <CheckIcon /> GST &amp; HSN ready
            </li>
          </ul>

          {/* Top features: tiny chips, visible without scrolling */}
          <div style={styles.chipsBlock}>
            <p style={styles.chipsCaption}>Free signup unlocks:</p>
            <div className="izy-chips">
              {FEATURES.map((f) => (
                <span key={f.label} style={styles.chip}>
                  <svg
                    viewBox="0 0 24 24"
                    width="13"
                    height="13"
                    fill="none"
                    stroke={COLORS.cyan}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0 }}
                  >
                    {f.icon}
                  </svg>
                  {f.label}
                </span>
              ))}
              <span style={{ ...styles.chip, borderStyle: "dashed", color: "rgba(255,255,255,0.55)" }}>
                + Expenses, Inventory, Reports
              </span>
            </div>
          </div>

         
        </div>

        {/* Product visual */}
        <div style={styles.visualCol}>
          <InvoicePreview onOpen={openModal} />

          <div style={styles.floatingBadge}>
            <span style={styles.floatingCheck}>
              <CheckIcon />
            </span>
            <div>
              <p style={styles.floatingTitle}>PDF Ready</p>
              <p style={styles.floatingSub}>in 2.4 seconds</p>
            </div>
          </div>
        </div>
      </div>

      {open && <InvoiceModal onClose={() => setOpen(false)} />}
    </section>
  );
}

/* ------------------------- Rotating animated headline ------------------------- */

// [text, highlighted?] segments. Each is ~35 characters so it fits in 3 lines on phones and 2 lines on desktop.
const HEADLINES: [string, boolean][][] = [
  [
    ["Send Your First ", false],
    ["GST Invoice", true],
    [" in the Next in 60 Seconds", false],
  ],
  [
    ["Get Paid Faster", true],
    [" with UPI QR Invoices", false],
  ],
  [
    ["Stop Chasing. ", false],
    ["Let Reminders Work.", true],
  ],
];

const HOLD_MS = 6000; // time each headline stays
const LEAVE_MS = 1000; // fade-out before the next one types in

function toWords(segments: [string, boolean][]) {
  const out: { t: string; hl: boolean }[] = [];
  segments.forEach(([text, hl]) => {
    text
      .split(" ")
      .filter(Boolean)
      .forEach((t) => out.push({ t, hl }));
  });
  return out;
}

function RotatingHeadline() {
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0); // bumps on every change so the word animation restarts
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let leaveTimer: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      setLeaving(true);
      leaveTimer = setTimeout(() => {
        setIndex((i) => (i + 1) % HEADLINES.length);
        setCycle((c) => c + 1);
        setLeaving(false);
      }, LEAVE_MS);
    }, HOLD_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(leaveTimer);
    };
  }, []);

  return (
    // All headlines sit in the same grid cell, so the box is as tall as the tallest one
    // and nothing below it ever jumps when the text changes.
    <h1 style={{ ...styles.h1, display: "grid" }}>
      {HEADLINES.map((segments, i) => {
        const active = i === index;
        return (
          <span
            key={i}
            aria-hidden={!active}
            style={{
              gridArea: "1 / 1",
              visibility: active ? "visible" : "hidden",
              opacity: active && leaving ? 0 : 1,
              transition: `opacity ${LEAVE_MS}ms ease`,
            }}
          >
            {toWords(segments).map((w, wi) => (
              <Fragment key={active ? `a${cycle}-${wi}` : `i-${wi}`}>
                <span
                  className={active ? "izy-word" : undefined}
                  style={{
                    display: "inline-block",
                    animationDelay: `${wi * 200}ms`,
                    ...(w.hl ? styles.gradientText : null),
                  }}
                >
                  {w.t}
                </span>{" "}
              </Fragment>
            ))}
          </span>
        );
      })}
    </h1>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="14" height="14" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="rgba(52,211,153,0.2)" />
      <path
        d="M6 10.5 8.5 13 14 7.5"
        stroke={COLORS.emerald}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ------------------------------ Shared hooks ------------------------------ */

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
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
  return [ref, width] as const;
}

/* ------------------------- Preview card (fixed height) ------------------------- */

function InvoicePreview({ onOpen }: { onOpen: () => void }) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();

  const measured = width > 0;
  const compact = measured && width < COMPACT_BELOW;
  const scale = Math.min(1, width / FULL_WIDTH);
  const previewH = compact ? PREVIEW_H_MOBILE : PREVIEW_H_DESKTOP;

  return (
    <div
      ref={wrapRef}
      style={{ ...styles.card, height: previewH }}
      aria-label="Sample GST invoice made with Invoicezy"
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
          pointerEvents: "none",
        }}
      >
        <button type="button" onClick={onOpen} style={styles.viewBtn}>
          <EyeIcon /> View Full Invoice
        </button>
      </div>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/* ------------------------------ Popup (full A4) ------------------------------ */

function InvoiceModal({ onClose }: { onClose: () => void }) {
  const [areaRef, areaWidth] = useElementWidth<HTMLDivElement>();
  const fullRef = useRef<HTMLDivElement>(null);
  const [fullHeight, setFullHeight] = useState(A4_HEIGHT);
  const [zoom, setZoom] = useState(1);

  // Esc to close + lock page scroll while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Measure real invoice height (never shorter than A4)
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

  const zoomBtn: CSSProperties = {
    width: 32,
    height: 32,
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.15)",
    background: "rgba(255,255,255,0.06)",
    color: "#fff",
    fontSize: 18,
    lineHeight: 1,
    cursor: "pointer",
  };

  return (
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
        padding: "clamp(0px, 2vw, 24px)",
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
          background: COLORS.card,
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "clamp(0px, 2vw, 16px)",
          overflow: "hidden",
          boxShadow: "0 30px 80px -20px rgba(0,0,0,0.7)",
          animation: "izyPop 0.22s ease-out",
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
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: DISPLAY_FONT, fontSize: 15, fontWeight: 600, color: "#fff" }}>Your invoice will look like this</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{DATA.number} · A4</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" aria-label="Zoom out" style={zoomBtn} onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}>
              −
            </button>
            <span style={{ minWidth: 44, textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
              {Math.round(scale * 100)}%
            </span>
            <button type="button" aria-label="Zoom in" style={zoomBtn} onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}>
              +
            </button>
            <button type="button" aria-label="Close" style={{ ...zoomBtn, marginLeft: 6, fontSize: 20 }} onClick={onClose}>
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
            background: "#1a2033",
          }}
        >
          <div
            style={{
              width: FULL_WIDTH * scale,
              height: fullHeight * scale,
              margin: "0 auto",
              boxShadow: "0 10px 40px rgba(0,0,0,0.5)",
              background: "#fff",
            }}
          >
            <div
              ref={fullRef}
              style={{
                width: FULL_WIDTH,
                minHeight: A4_HEIGHT,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            >
              <FullInvoice />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- small drawings (no image files needed) ---- */

function Logo({ size = 64 }: { size?: number }) {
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
        Logo
      </span>
    </div>
  );
}

function QrArt({ size = 72 }: { size?: number }) {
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
      let dark: boolean;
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

function Signature({ width = 80 }: { width?: number }) {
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

/* ---- shared tiny pieces ---- */

const labelStyle: CSSProperties = {
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: "0.08em",
  color: INV.indigo,
  textTransform: "uppercase",
};

function SummaryBox({ compact = false }: { compact?: boolean }) {
  const fs = compact ? 13 : 12;
  return (
    <div style={{ width: compact ? "100%" : 300 }}>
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
              padding: compact ? "9px 12px" : "8px 12px",
              fontSize: fs,
              color: INV.mute,
              borderBottom: `1px solid ${INV.line}`,
            }}
          >
            <span>{k}</span>
            <span style={{ color: INV.ink, whiteSpace: "nowrap" }}>{v}</span>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          padding: "11px 12px",
          fontSize: compact ? 14 : 13,
          fontWeight: 700,
          color: INV.ink,
        }}
      >
        <span>Grand Total</span>
        <span style={{ whiteSpace: "nowrap" }}>{DATA.grand}</span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          padding: compact ? "14px 12px" : "13px 12px",
          fontSize: compact ? 15 : 14,
          fontWeight: 700,
          color: "#fff",
          background: INV.indigo,
        }}
      >
        <span>Total Due</span>
        <span style={{ whiteSpace: "nowrap" }}>{DATA.totalDue}</span>
      </div>
    </div>
  );
}

function WordsBand({ compact = false }: { compact?: boolean }) {
  return (
    <div
      style={{
        background: INV.tint,
        border: "1px solid #dbe3f5",
        padding: compact ? "12px 14px" : "10px 16px",
        textAlign: compact ? "left" : "right",
        borderRadius: compact ? 10 : 0,
      }}
    >
      <div style={labelStyle}>TOTAL AMOUNT IN WORDS</div>
      <div style={{ marginTop: 4, fontSize: compact ? 12.5 : 12, fontWeight: 700, color: INV.ink, lineHeight: 1.5 }}>
        {DATA.words}
      </div>
    </div>
  );
}

/* ---- Full A4 layout ---- */

function FullInvoice() {
  const cols = [190, 58, 34, 76, 58, 72, 34, 34, 74, 84];
  const th = (align: "left" | "right"): CSSProperties => ({
    padding: "10px 6px",
    textAlign: align,
    fontSize: 9.5,
    fontWeight: 700,
    letterSpacing: "0.05em",
    color: "#fff",
  });
  const td = (align: "left" | "right"): CSSProperties => ({
    padding: "12px 6px",
    textAlign: align,
    fontSize: 11,
    color: INV.mute,
    verticalAlign: "top",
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
          alignItems: "center",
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
                  borderBottom: i === DATA.items.length - 1 ? `2px solid ${INV.indigo}` : `1px solid ${INV.line}`,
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
        <WordsBand />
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

/* ---- Compact (phone) layout — used only for the small preview card ---- */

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
            gap: 8,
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

const styles: Record<string, CSSProperties> = {
  hero: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: COLORS.bg,
    padding: "clamp(48px, 9vw, 96px) 0 clamp(48px, 7vw, 80px)",
  },
  glow: {
    position: "absolute",
    left: "50%",
    top: "-220px",
    width: "clamp(420px, 45vw, 620px)",
    height: "clamp(420px, 45vw, 620px)",
    transform: "translateX(-50%)",
    borderRadius: "9999px",
    opacity: 0.25,
    filter: "blur(130px)",
    background: `radial-gradient(circle, ${COLORS.cyan} 0%, ${COLORS.violet} 60%, transparent 75%)`,
    pointerEvents: "none",
  },
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 160,
    background: `linear-gradient(to top, ${COLORS.bg}, transparent)`,
    pointerEvents: "none",
  },
  inner: {
    position: "relative",
    margin: "0 auto",
    maxWidth: "72rem",
    padding: "0 20px",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: "clamp(32px, 5vw, 48px)",
  },
  copyCol: {
    flex: "1 1 460px",
    maxWidth: "560px",
    minWidth: 0,
    textAlign: "center",
  },
  badge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: "9999px",
    border: "1px solid rgba(251, 191, 36, 0.3)",
    background: "rgba(251, 191, 36, 0.1)",
    padding: "6px 14px",
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: "0.02em",
    color: COLORS.amber,
    maxWidth: "100%",
  },
  pingWrap: { position: "relative", display: "inline-flex", height: 6, width: 6, flexShrink: 0 },
  pingPulse: {
    position: "absolute",
    inset: 0,
    borderRadius: "9999px",
    background: COLORS.amber,
    opacity: 0.75,
    animation: "izyPing 1.6s cubic-bezier(0,0,0.2,1) infinite",
  },
  pingDot: {
    position: "relative",
    display: "block",
    height: 6,
    width: 6,
    borderRadius: "9999px",
    background: COLORS.amber,
  },
  h1: {
    margin: "22px auto 0",
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: "clamp(1.75rem, 4vw, 2.9rem)",
    fontWeight: 600,
    lineHeight: 1.15,
    color: "#ffffff",
  },
  gradientText: {
    background: `linear-gradient(to right, ${COLORS.cyan}, ${COLORS.violet})`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
  },
  sub: {
    margin: "18px auto 0",
    maxWidth: "32rem",
    fontSize: "clamp(0.95rem, 1.4vw, 1.125rem)",
    lineHeight: 1.65,
    color: "rgba(255,255,255,0.65)",
  },
  ctaBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    background: `linear-gradient(to right, ${COLORS.cyan}, ${COLORS.violet})`,
    padding: "16px 36px",
    fontSize: 15,
    fontWeight: 600,
    color: COLORS.bg,
    boxShadow: "0 10px 40px -10px rgba(34,211,238,0.55)",
    transition: "transform 0.2s ease",
    textDecoration: "none",
    cursor: "pointer",
  },
  secondaryBtn: {
    background: "rgba(34,211,238,0.08)",
    border: "1px solid rgba(34,211,238,0.35)",
    borderRadius: 10,
    padding: "9px 16px",
    fontSize: 13,
    fontWeight: 600,
    color: COLORS.cyan,
    cursor: "pointer",
  },
  ctaNote: { fontSize: 12, color: "rgba(255,255,255,0.45)", margin: 0 },
  trustList: {
    margin: "16px auto 0",
    display: "flex",
    maxWidth: "28rem",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px 20px",
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
    listStyle: "none",
    padding: 0,
  },
  trustItem: { display: "flex", alignItems: "center", gap: 6 },
  visualCol: {
    position: "relative",
    flex: "1 1 340px",
    minWidth: 0,
    width: "100%",
    maxWidth: "560px",
    margin: "0 auto",
  },
  card: {
    position: "relative",
    width: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.1)",
    background: "#ffffff",
    boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
  },
  viewBtn: {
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
    boxShadow: "0 8px 24px -6px rgba(67,56,202,0.6)",
  },
  floatingBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.1)",
    backgroundColor: COLORS.card,
    padding: "10px 14px",
    boxShadow: "0 20px 25px -5px rgba(0,0,0,0.4)",
  },
  floatingCheck: {
    display: "flex",
    height: 28,
    width: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "9999px",
    background: "rgba(52,211,153,0.15)",
  },
  floatingTitle: { fontSize: 11, fontWeight: 600, color: "#ffffff", margin: 0 },
  floatingSub: { fontSize: 10, color: "rgba(255,255,255,0.4)", margin: 0 },

  /* compact feature chips */
  chipsBlock: { marginTop: 18 },
  chipsCaption: {
    margin: "0 0 8px",
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.45)",
  },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    borderRadius: 9999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.05)",
    padding: "4px 10px",
    fontSize: 11.5,
    lineHeight: 1.4,
    color: "rgba(255,255,255,0.82)",
    whiteSpace: "nowrap",
  },
};