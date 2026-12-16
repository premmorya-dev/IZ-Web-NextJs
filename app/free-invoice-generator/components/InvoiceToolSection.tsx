"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import InvoicePreview, {
  buildUpiUrl,
  computeInvoiceTotals,
  isValidUpi,
  type InvoiceStateX,
  type ShipMode,
  type ShipTo,
} from "./InvoicePreview";
import type { CustomColumn, CustomField, InvoiceState, OptionalFieldToggles, TemplateId } from "./invoiceTypes";
import {
  clearDraftFromLocalStorage,
  createDefaultInvoiceState,
  decodeStateFromShareParam,
  emptyItem,
  fileToDataUrl,
  loadDraftFromLocalStorage,
  saveDraftToLocalStorage,
  uid,
} from "./invoiceUtils";

/**
 * Invoicezy – landing page invoice builder (conversion-optimised)
 *
 * - ONE scrolling flow with 3 clear steps (Who → What → Download).
 * - The tool opens with a SAMPLE invoice already filled in (same look as the hero),
 *   so the visitor can hit "Preview" immediately and then just replace the details.
 * - Funnel events / autosave only start after the visitor edits something, so the
 *   pre-filled sample never counts as a real invoice in Google Ads / GA.
 * - Optional "Different delivery address": Bill To (left) + Ship To (right).
 *   Without it: From (left) + Bill To (right).
 * - UPI ID -> live QR code, printed on the invoice.
 * - HSN/SAC is required on every item (stored in item.extra.hsn).
 */

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];
const LANGUAGES = ["English", "Hindi"];
const FONTS = ["Space Grotesk", "Inter", "IBM Plex Mono", "Georgia", "Arial"];
const TEMPLATES: { id: TemplateId; label: string; color: string }[] = [
  { id: "premium", label: "Premium", color: "#4338CA" },
  { id: "modern", label: "Modern", color: "#2563EB" },
  { id: "minimal", label: "Minimal", color: "#0E7490" },
];

const EMPTY_SHIP: ShipTo = { name: "", address: "", phone: "" };

/* --------------------------------- helpers -------------------------------- */

function track(event: string, extra: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...extra });
}

function lineBase(item: InvoiceState["items"][number]) {
  return (item.qty || 0) * (item.rate || 0) * (1 - (item.discountPercent || 0) / 100);
}

function lineTotal(item: InvoiceState["items"][number], gstMode: InvoiceState["gstMode"]) {
  const base = lineBase(item);
  const tax = gstMode === "none" ? 0 : (base * (item.taxPercent || 0)) / 100;
  return base + tax;
}

function makeMoney(currency: string) {
  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    });
  } catch {
    fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  }
  return (n: number) => fmt.format(n || 0);
}

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// HSN/SAC is mandatory for every item (kept in item.extra.hsn)
const isItemFilled = (i: InvoiceState["items"][number]) =>
  i.description.trim() !== "" && (i.rate || 0) > 0 && (i.extra?.hsn || "").trim() !== "";

const isUsableDraft = (d: InvoiceState) =>
  d.seller.name.trim() !== "" || d.buyer.name.trim() !== "" || d.items.some((i) => i.description.trim() !== "");

/**
 * Initial invoice. sample=true -> pre-filled demo data (what visitors see first),
 * sample=false -> same design/toggles but all text fields empty ("start blank").
 */
function createInitialState(sample: boolean): InvoiceStateX {
  const base = createDefaultInvoiceState();
  const today = new Date();
  const due = new Date();
  due.setDate(due.getDate() + 15);

  const item1 = {
    ...emptyItem(),
    description: sample ? "Website Design" : "",
    qty: 1,
    rate: sample ? 25000 : 0,
    discountPercent: 0,
    taxPercent: 18,
    extra: sample
      ? { hsn: "998314", desc: "5-page responsive business website with contact form and SEO setup." }
      : {},
  };
  const item2 = {
    ...emptyItem(),
    description: "Monthly Maintenance",
    qty: 3,
    rate: 2000,
    discountPercent: 0,
    taxPercent: 18,
    extra: { hsn: "998313", desc: "Hosting, security updates and 5 hours of support every month." },
  };

  return {
    ...base,
    seller: {
      ...base.seller,
      name: sample ? "Sharma Enterprises" : "",
      address: sample ? "Shop 12, Main Market, Sector 18\nNoida, Uttar Pradesh 201301" : "",
      gstin: sample ? "09ABCDE1234F1Z5" : "",
      email: sample ? "accounts@sharmaenterprises.in" : "",
      phone: sample ? "+91 98765 43210" : "",
    },
    buyer: {
      ...base.buyer,
      name: sample ? "Verma Traders" : "",
      address: sample ? "45 Civil Lines\nGhaziabad, Uttar Pradesh 201001" : "",
      gstin: sample ? "09AAACV1234K1ZP" : "",
      email: sample ? "accounts@vermatraders.in" : "",
      phone: sample ? "+91 98111 22334" : "",
    },
    invoiceDate: toIso(today),
    dueDate: toIso(due),
    currency: "INR",
    gstMode: "intra",
    items: sample ? [item1, item2] : [item1],
    notes: sample ? "Thank you for your business! Please include the invoice number when making payment." : "",
    terms: sample
      ? "Payment is due within 15 days of the invoice date. Late payments may attract interest."
      : "",
    payment: { ...base.payment, upiId: sample ? "yourname@upi" : "" },
    design: { ...base.design, template: "premium", accentColor: "#4338CA", fontFamily: "Inter" },
    optional: {
      ...base.optional,
      showLogo: true,
      showSignature: true,
      showGstin: true,
      showDiscountColumn: true,
      showTaxColumn: true,
      showShipping: true,
      showNotes: true,
      showTerms: true,
      showPaymentDetails: true,
      showQr: true,
    },
    shipMode: (sample ? "different" : "none") as ShipMode,
    shipTo: sample
      ? {
          name: "Kiran Kumari",
          address: "Plot 21, Industrial Area Phase 2\nNoida, Uttar Pradesh 201305",
          phone: "+91 98999 11223",
        }
      : { ...EMPTY_SHIP },
  };
}

/* -------------------------------- component ------------------------------- */

export default function InvoiceToolSection() {
  // SSR-safe placeholder; the real (sample / draft) state is set once on the client.
  const [state, setState] = useState<InvoiceStateX>(() => createDefaultInvoiceState());
  const [touched, setTouched] = useState(false); // true after the visitor edits anything
  const [showPreview, setShowPreview] = useState(false);
  const [showGate, setShowGate] = useState(false);
  const [nudge, setNudge] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [barVisible, setBarVisible] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  const hydrated = useRef(false);
  const started = useRef(false);
  const firedSteps = useRef<Set<string>>(new Set());
  const sectionRef = useRef<HTMLElement>(null);
  const step1Ref = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);

  // Restore shared link (?draft=...) first, else a real local draft, else the sample. Client only, once.
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    const params = new URLSearchParams(window.location.search);
    const shared = params.get("draft");
    if (shared) {
      const restored = decodeStateFromShareParam(shared);
      if (restored) {
        setState(restored);
        setTouched(true);
        return;
      }
    }
    const draft = loadDraftFromLocalStorage();
    if (draft && isUsableDraft(draft)) {
      setState(draft);
      setTouched(true);
      return;
    }
    setState(createInitialState(true));
  }, []);

  // Auto-save draft (debounced) – only after the visitor has changed something
  useEffect(() => {
    if (!touched) return;
    const timeout = setTimeout(() => saveDraftToLocalStorage(state), 500);
    return () => clearTimeout(timeout);
  }, [state, touched]);

  // Show the sticky bar only while the tool is on screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setBarVisible(entry.isIntersecting), {
      threshold: 0.05,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Phones/tablets show the whole invoice scaled to the screen width (no sideways scroll)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Close the "ready" dialog with Escape
  useEffect(() => {
    if (!showGate) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowGate(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showGate]);

  // Preview modal: close with Escape, and stop the page behind from scrolling
  useEffect(() => {
    if (!showPreview) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowPreview(false);
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [showPreview]);

  const totals = useMemo(() => computeInvoiceTotals(state), [state]);
  const money = useMemo(() => makeMoney(state.currency), [state.currency]);
  const grandTotal = totals.total;
  const ship = state.shipTo ?? EMPTY_SHIP;
  const shipMode: ShipMode = state.shipMode ?? "none";

  // Progress
  const step1Done = state.seller.name.trim() !== "" && state.buyer.name.trim() !== "";
  const step2Done = state.items.some(isItemFilled);
  const ready = step1Done && step2Done;

  const upiId = state.payment.upiId || "";
  const upiOk = isValidUpi(upiId);

  // Funnel tracking – one-time events, only for REAL edits (not the pre-filled sample)
  useEffect(() => {
    if (!touched) return;
    if (step1Done && !firedSteps.current.has("s1")) {
      firedSteps.current.add("s1");
      track("invoice_step_1_done");
    }
    if (step2Done && !firedSteps.current.has("s2")) {
      firedSteps.current.add("s2");
      track("invoice_step_2_done");
    }
    if (ready && !firedSteps.current.has("ready")) {
      firedSteps.current.add("ready");
      track("invoice_ready");
    }
  }, [touched, step1Done, step2Done, ready]);

  /* ----------------------------- state mutators ----------------------------- */

  // Google Ads events: each fires only once per invoice session
  const fireOnce = (event: string, extra: Record<string, unknown> = {}) => {
    if (firedSteps.current.has(event)) return;
    firedSteps.current.add(event);
    track(event, extra);
  };

  const mutate = (fn: (prev: InvoiceStateX) => InvoiceStateX) => {
    if (!started.current) {
      started.current = true;
      track("invoice_start");
    }
    setTouched(true);
    setNudge(null);
    setState(fn);
  };

  const patch = (p: Partial<InvoiceStateX>) => mutate((prev) => ({ ...prev, ...p }));

  const updateItem = (id: string, p: Partial<InvoiceState["items"][number]>) =>
    mutate((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...p } : item)),
    }));

  const addItem = () => {
    const item = emptyItem();
    setFocusId(item.id);
    mutate((prev) => ({ ...prev, items: [...prev.items, item] }));
  };

  const removeItem = (id: string) =>
    mutate((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((i) => i.id !== id) : prev.items,
    }));

  const toggleOptional = (key: keyof OptionalFieldToggles) =>
    mutate((prev) => ({ ...prev, optional: { ...prev.optional, [key]: !prev.optional[key] } }));

  const addCustomColumn = () => {
    const col: CustomColumn = { id: uid(), label: "New Column" };
    mutate((prev) => ({ ...prev, customColumns: [...prev.customColumns, col] }));
  };
  const removeCustomColumn = (id: string) =>
    mutate((prev) => ({
      ...prev,
      customColumns: prev.customColumns.filter((c) => c.id !== id),
      items: prev.items.map((item) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { [id]: _removed, ...rest } = item.extra;
        return { ...item, extra: rest };
      }),
    }));

  const addCustomField = () => {
    const field: CustomField = { id: uid(), label: "Field", value: "" };
    mutate((prev) => ({ ...prev, customFields: [...prev.customFields, field] }));
  };
  const removeCustomField = (id: string) =>
    mutate((prev) => ({ ...prev, customFields: prev.customFields.filter((f) => f.id !== id) }));

  const handleLogoUpload = async (file: File | null) => {
    if (!file) return;
    patch({ logoDataUrl: await fileToDataUrl(file) });
  };
  const handleSignatureUpload = async (file: File | null) => {
    if (!file) return;
    patch({ signatureDataUrl: await fileToDataUrl(file) });
  };

  const patchShip = (p: Partial<ShipTo>) =>
    mutate((prev) => ({ ...prev, shipTo: { ...EMPTY_SHIP, ...(prev.shipTo ?? {}), ...p } }));

  // Clear the pre-filled sample (no confirm needed: nothing of the visitor's is lost)
  const handleClearSample = () => {
    clearDraftFromLocalStorage();
    started.current = false;
    firedSteps.current = new Set();
    setTouched(false);
    setState(createInitialState(false));
    scrollTo(step1Ref);
  };

  const handleClearDraft = () => {
    if (!window.confirm("Clear everything and start a new invoice?")) return;
    clearDraftFromLocalStorage();
    started.current = false;
    firedSteps.current = new Set();
    setTouched(false);
    setState(createInitialState(false));
  };

  const scrollTo = (ref: React.RefObject<HTMLDivElement | null>) => {
    setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  // Open the live invoice preview in a modal (the form stays untouched behind it)
  const handleViewInvoice = () => {
    fireOnce("view_invoice", { invoice_ready: touched && ready });
    setShowPreview(true);
  };

  // Main CTA: straight to the register page, nothing in between
  const handleDownload = () => {
    track("download_pdf_click", { invoice_ready: touched && ready });
    // Fires on every click. We wait for GTM to finish (max 500ms) before leaving the page,
    // so the Google Ads tag is never cut off by the redirect.
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      window.location.href = "/register";
    };
    if (typeof window === "undefined") return go();
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({
      event: "download_invoice_pdf",
      invoice_ready: touched && ready,
      eventCallback: go,
      eventTimeout: 500,
    });
    setTimeout(go, 500);
  };

  const goRegister = () => {
    track("invoice_gate_register_click");
    window.location.href = "/register";
  };

  /* ---------------------------------- UI ---------------------------------- */

  const steps = [
    { n: 1, label: "Details", done: step1Done, ref: step1Ref },
    { n: 2, label: "Items", done: step2Done, ref: step2Ref },
    { n: 3, label: "Download", done: false, ref: step3Ref },
  ];

  return (
    <section
      id="invoice-tool"
      ref={sectionRef}
      className="izy-invoice-tool overflow-x-clip px-3 pb-28 pt-4 sm:px-6"
      aria-label="Free invoice generator tool"
    >
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #izy-invoice-print-area,
          #izy-invoice-print-area * {
            visibility: visible;
          }
          .izy-fit-inner {
            transform: none !important;
            width: 100% !important;
          }
          #izy-invoice-print-area {
            position: absolute;
            inset: 0;
            width: 100%;
          }
        }
      `}</style>

      <div className="mx-auto max-w-3xl">
        {/* Header + progress */}
        <div className="no-print mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-[Space_Grotesk] text-xl font-semibold text-white sm:text-2xl">
              Create your invoice in 3 steps
            </h2>
            <p className="mt-1 text-sm text-white/60">
              Free, no login to start. Your work saves automatically in this browser.
            </p>
          </div>

          <ol className="flex w-full items-center gap-2 sm:w-auto" aria-label="Progress">
            {steps.map((s, i) => (
              <li key={s.n} className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
                <button
                  type="button"
                  onClick={() => scrollTo(s.ref)}
                  className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-2 text-xs font-medium leading-5 tracking-[0.02em] transition-colors sm:w-auto sm:gap-2.5 sm:px-4 sm:text-[13px] ${
                    s.done
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : "border-white/15 text-white/70 hover:border-white/30 hover:text-white"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold leading-none sm:h-6 sm:w-6 ${
                      s.done ? "bg-emerald-400 text-[#0A0E1A]" : "bg-white/10 text-white"
                    }`}
                  >
                    {s.done ? "✓" : s.n}
                  </span>
                  <span>{s.label}</span>
                </button>
                {i < steps.length - 1 && <span className="hidden h-px w-4 bg-white/15 sm:block" aria-hidden="true" />}
              </li>
            ))}
          </ol>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm">
          {/* ------------------------------ Form (always visible) ------------------------------ */}
          <div
            className="no-print min-w-0 space-y-8 p-4 sm:p-8"
            onFocusCapture={(e) => {
              const tag = (e.target as HTMLElement).tagName;
              if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") fireOnce("start_invoicing");
            }}
          >
            {/* Sample banner: shown until the visitor changes something */}
            {!touched && (
              <div className="rounded-xl border border-cyan-400/30 bg-cyan-400/[0.07] p-4">
                <p className="text-sm font-semibold text-cyan-100">
                  We&apos;ve filled in a sample invoice for you
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/65">
                  Tap <span className="font-semibold text-white/85">Preview</span> to see how it looks, then
                  replace the sample details with your own. Everything below can be edited.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleViewInvoice}
                    className="rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-cyan-300"
                  >
                    Preview sample now
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSample}
                    className="rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-white/80 hover:bg-white/5"
                  >
                    Clear sample &amp; start blank
                  </button>
                </div>
              </div>
            )}

            {nudge && (
              <div
                role="alert"
                className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200"
              >
                {nudge}
              </div>
            )}

            {/* STEP 1 */}
            <div ref={step1Ref} className="scroll-mt-24">
              <StepTitle n={1} title="Who is this invoice for?" done={step1Done} />
              <div className="mt-4 space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-3">
                    <TextField
                      label="Your business name"
                      value={state.seller.name}
                      onChange={(v) => patch({ seller: { ...state.seller, name: v } })}
                      placeholder="e.g. Sharma Enterprises"
                      autoComplete="organization"
                    />
                    <TextArea
                      label="Your address"
                      value={state.seller.address}
                      onChange={(v) => patch({ seller: { ...state.seller, address: v } })}
                      rows={2}
                    />
                  </div>
                  <div className="space-y-3">
                    <TextField
                      label="Client name"
                      value={state.buyer.name}
                      onChange={(v) => patch({ buyer: { ...state.buyer, name: v } })}
                      placeholder="e.g. Verma Traders"
                    />
                    <TextArea
                      label="Client address (billing)"
                      value={state.buyer.address}
                      onChange={(v) => patch({ buyer: { ...state.buyer, address: v } })}
                      rows={2}
                    />
                  </div>
                </div>

                {/* Delivery address (optional, compact) */}
                <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
                  {shipMode === "none" ? (
                    <button
                      type="button"
                      onClick={() => patch({ shipMode: "same" })}
                      className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                    >
                      + Add delivery address <span className="font-normal text-white/40">(optional)</span>
                    </button>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-white/70">Delivery address</span>
                        <button
                          type="button"
                          onClick={() => patch({ shipMode: "none" })}
                          className="text-[11px] text-white/45 hover:text-white/80"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {(
                          [
                            ["same", "Same as billing"],
                            ["different", "Different address"],
                          ] as [ShipMode, string][]
                        ).map(([mode, text]) => (
                          <button
                            key={mode}
                            type="button"
                            aria-pressed={shipMode === mode}
                            onClick={() => patch({ shipMode: mode })}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                              shipMode === mode
                                ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-200"
                                : "border-white/10 text-white/60 hover:border-white/25"
                            }`}
                          >
                            {text}
                          </button>
                        ))}
                      </div>

                      {shipMode === "different" && (
                        <div className="mt-3 space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <TextField
                              label="Ship-to name"
                              value={ship.name}
                              onChange={(v) => patchShip({ name: v })}
                              placeholder="Receiver / site name"
                            />
                            <TextField
                              label="Ship-to phone"
                              type="tel"
                              value={ship.phone}
                              onChange={(v) => patchShip({ phone: v })}
                            />
                          </div>
                          <TextArea
                            label="Ship-to address"
                            value={ship.address}
                            onChange={(v) => patchShip({ address: v })}
                            rows={2}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Invoice no."
                    value={state.invoiceNumber}
                    onChange={(v) => patch({ invoiceNumber: v })}
                  />
                  <TextField
                    label="Invoice date"
                    type="date"
                    value={state.invoiceDate}
                    onChange={(v) => patch({ invoiceDate: v })}
                  />
                </div>

                <Details title="More business & client details" hint="GSTIN, logo, contact">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField
                      label="Your GSTIN"
                      value={state.seller.gstin}
                      onChange={(v) => patch({ seller: { ...state.seller, gstin: v } })}
                      placeholder="22AAAAA0000A1Z5"
                    />
                    <TextField
                      label="Client GSTIN"
                      value={state.buyer.gstin}
                      onChange={(v) => patch({ buyer: { ...state.buyer, gstin: v } })}
                    />
                    <TextField
                      label="Your email"
                      type="email"
                      value={state.seller.email}
                      onChange={(v) => patch({ seller: { ...state.seller, email: v } })}
                      placeholder="you@business.com"
                    />
                    <TextField
                      label="Your phone"
                      type="tel"
                      value={state.seller.phone}
                      onChange={(v) => patch({ seller: { ...state.seller, phone: v } })}
                      placeholder="+91 98765 43210"
                    />
                    <TextField
                      label="Client email"
                      type="email"
                      value={state.buyer.email}
                      onChange={(v) => patch({ buyer: { ...state.buyer, email: v } })}
                    />
                    <TextField
                      label="Client phone"
                      type="tel"
                      value={state.buyer.phone}
                      onChange={(v) => patch({ buyer: { ...state.buyer, phone: v } })}
                    />
                  </div>
                  <FileField label="Business logo" onChange={handleLogoUpload} preview={state.logoDataUrl} />
                </Details>
              </div>
            </div>

            {/* STEP 2 */}
            <div ref={step2Ref} className="scroll-mt-24">
              <StepTitle n={2} title="What are you billing for?" done={step2Done} />
              <div className="mt-4 space-y-4">
                <div className="grid gap-3">
                  <SelectField
                    label="GST"
                    value={state.gstMode}
                    options={["intra", "inter", "none"]}
                    labels={{
                      intra: "Same state (CGST + SGST)",
                      inter: "Other state (IGST)",
                      none: "No GST",
                    }}
                    onChange={(v) => patch({ gstMode: v as InvoiceState["gstMode"] })}
                  />
                </div>

                <div className="space-y-3">
                  {state.items.map((item, index) => (
                    <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex gap-2">
                        <input
                          value={item.description}
                          autoFocus={item.id === focusId}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder={index === 0 ? "e.g. Website design" : "Item / service"}
                          aria-label={`Item ${index + 1} name`}
                          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
                        />
                        {state.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove item ${index + 1}`}
                            className="rounded-lg px-3 text-lg text-white/40 hover:bg-white/5 hover:text-white/80"
                          >
                            ×
                          </button>
                        )}
                      </div>

                      <input
                        value={item.extra?.desc || ""}
                        onChange={(e) => updateItem(item.id, { extra: { ...item.extra, desc: e.target.value } })}
                        placeholder="Short description (optional)"
                        aria-label={`Item ${index + 1} description`}
                        className="mt-2 w-full min-w-0 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
                      />

                      <label className="mt-2 block">
                        <span className="mb-1 block text-[11px] text-white/60">
                          HSN / SAC code <span className="text-amber-300">*</span>
                        </span>
                        <input
                          value={item.extra?.hsn || ""}
                          onChange={(e) =>
                            updateItem(item.id, {
                              extra: { ...item.extra, hsn: e.target.value.replace(/[^\d]/g, "").slice(0, 8) },
                            })
                          }
                          inputMode="numeric"
                          required
                          placeholder="e.g. 998314"
                          aria-label={`Item ${index + 1} HSN or SAC code`}
                          className="w-full min-w-0 rounded-md border border-white/10 bg-white/[0.06] px-2 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
                        />
                      </label>

                      <div
                        className={`mt-2 grid gap-2 ${
                          state.gstMode === "none" ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
                        }`}
                      >
                        <NumField label="Qty" value={item.qty} onChange={(v) => updateItem(item.id, { qty: v })} />
                        <NumField label="Rate" value={item.rate} onChange={(v) => updateItem(item.id, { rate: v })} />
                        <NumField
                          label="Discount %"
                          value={item.discountPercent}
                          onChange={(v) => updateItem(item.id, { discountPercent: v })}
                        />
                        {state.gstMode !== "none" && (
                          <NumField
                            label="Tax %"
                            value={item.taxPercent}
                            onChange={(v) => updateItem(item.id, { taxPercent: v })}
                          />
                        )}
                      </div>

                      {state.customColumns.length > 0 && (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {state.customColumns.map((col) => (
                            <label key={col.id} className="block">
                              <span className="mb-1 block text-[11px] text-white/50">{col.label}</span>
                              <input
                                value={item.extra[col.id] || ""}
                                onChange={(e) =>
                                  updateItem(item.id, { extra: { ...item.extra, [col.id]: e.target.value } })
                                }
                                className="w-full rounded-md border border-white/10 bg-white/[0.06] px-2 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                              />
                            </label>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 text-right text-xs text-white/50">
                        Amount{state.gstMode !== "none" ? " (incl. tax)" : ""}{" "}
                        <span className="font-semibold text-white/90">{money(lineTotal(item, state.gstMode))}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addItem}
                  className="w-full rounded-xl border border-dashed border-cyan-400/40 py-3 text-sm font-medium text-cyan-300 transition-colors hover:bg-cyan-400/5"
                >
                  + Add another item
                </button>

                <div className="flex items-center justify-between rounded-xl bg-white/[0.06] px-4 py-3">
                  <span className="text-sm text-white/70">Total (incl. tax)</span>
                  <span className="font-[Space_Grotesk] text-lg font-semibold text-white">{money(grandTotal)}</span>
                </div>

                <Details title="Shipping, round-off & custom columns" hint="Optional">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <NumField
                      label="Shipping charge"
                      value={state.shippingCharge}
                      onChange={(v) => patch({ shippingCharge: v })}
                    />
                    <NumField
                      label="Other charges"
                      value={state.otherCharge}
                      onChange={(v) => patch({ otherCharge: v })}
                    />
                  </div>
                  <Checkbox
                    label="Round off total to nearest rupee"
                    checked={state.roundOffEnabled}
                    onChange={(v) => patch({ roundOffEnabled: v })}
                  />
                  <div>
                    <button
                      type="button"
                      onClick={addCustomColumn}
                      className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                    >
                      + Add custom column
                    </button>
                    {state.customColumns.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {state.customColumns.map((col) => (
                          <div key={col.id} className="flex items-center gap-2">
                            <input
                              value={col.label}
                              aria-label="Column name"
                              onChange={(e) =>
                                patch({
                                  customColumns: state.customColumns.map((c) =>
                                    c.id === col.id ? { ...c, label: e.target.value } : c
                                  ),
                                })
                              }
                              className="w-40 rounded-md border border-white/10 bg-white/[0.06] px-2 py-1.5 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => removeCustomColumn(col.id)}
                              className="text-xs text-white/50 hover:text-white/80"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Details>
              </div>
            </div>

            {/* STEP 3 */}
            <div ref={step3Ref} className="scroll-mt-24">
              <StepTitle n={3} title="Get paid faster & download" done={false} />
              <div className="mt-4 space-y-4">
                {/* UPI -> live QR */}
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-start gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-medium text-white">Add a UPI QR code to your invoice</p>
                      <TextField
                        label="Your UPI ID"
                        value={upiId}
                        onChange={(v) => patch({ payment: { ...state.payment, upiId: v.trim() } })}
                        placeholder="yourname@upi"
                      />
                      <p className={`text-[11px] ${upiId && !upiOk ? "text-amber-300" : "text-white/50"}`}>
                        {upiId && !upiOk
                          ? "That doesn't look like a UPI ID yet. It looks like name@bank."
                          : "Clients scan the QR on your invoice and pay you instantly."}
                      </p>
                    </div>
                    <div className="shrink-0 text-center">
                      <div className="flex h-[96px] w-[96px] items-center justify-center rounded-lg bg-white p-2">
                        {upiOk ? (
                          <QRCodeSVG
                            value={buildUpiUrl(upiId, state.seller.name || "", totals.balance)}
                            size={80}
                            level="M"
                          />
                        ) : (
                          <span className="px-1 text-[10px] leading-tight text-gray-400">QR appears here</span>
                        )}
                      </div>
                      <div className="mt-1 text-[10px] text-white/45">Scan to pay</div>
                    </div>
                  </div>
                  {state.currency !== "INR" && (
                    <p className="mt-2 text-[11px] text-amber-300">UPI QR is shown only when currency is INR.</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleViewInvoice}
                  className="w-full rounded-xl border border-cyan-400/60 bg-cyan-400/10 px-6 py-4 text-base font-semibold text-cyan-200 transition-transform hover:scale-[1.01] hover:bg-cyan-400/15"
                >
                  Preview Invoice
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-4 text-base font-semibold text-[#0A0E1A] shadow-lg shadow-cyan-500/10 transition-transform hover:scale-[1.01]"
                >
                  Download PDF
                </button>
                <p className="text-center text-xs text-white/50">
                  Free. A free account lets you download and keep this invoice.
                </p>
              </div>
            </div>

            {/* Optional extras */}
            <div className="space-y-3 border-t border-white/10 pt-6">
              <h3 className="text-xs font-medium text-white/50">Optional extras</h3>

              <Details title="Due date & currency" hint="Currency is INR by default">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Due date"
                    type="date"
                    value={state.dueDate}
                    onChange={(v) => patch({ dueDate: v })}
                  />
                  <SelectField
                    label="Currency"
                    value={state.currency}
                    options={CURRENCIES}
                    onChange={(v) => patch({ currency: v })}
                  />
                </div>
              </Details>

              <Details title="Bank details" hint="Optional, shown next to the QR">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Bank name"
                    value={state.payment.bankName}
                    onChange={(v) => patch({ payment: { ...state.payment, bankName: v } })}
                  />
                  <TextField
                    label="Account holder"
                    value={state.payment.accountName}
                    onChange={(v) => patch({ payment: { ...state.payment, accountName: v } })}
                  />
                  <TextField
                    label="Account number"
                    value={state.payment.accountNumber}
                    onChange={(v) => patch({ payment: { ...state.payment, accountNumber: v } })}
                  />
                  <TextField
                    label="IFSC code"
                    value={state.payment.ifsc}
                    onChange={(v) => patch({ payment: { ...state.payment, ifsc: v } })}
                  />
                </div>
              </Details>

              <Details title="Notes, terms & signature">
                <TextArea label="Notes" value={state.notes} onChange={(v) => patch({ notes: v })} rows={2} />
                <TextArea
                  label="Terms & conditions"
                  value={state.terms}
                  onChange={(v) => patch({ terms: v })}
                  rows={2}
                />
                <FileField
                  label="Signature image"
                  onChange={handleSignatureUpload}
                  preview={state.signatureDataUrl}
                />
              </Details>

              <Details title="Look & feel" hint="Template, colour, font">
                <DesignOptions state={state} patch={patch} toggleOptional={toggleOptional} />
              </Details>

              <Details title="Status, language & recurring">
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Payment status"
                    value={state.status}
                    options={["unpaid", "partial", "paid"]}
                    onChange={(v) => patch({ status: v as InvoiceState["status"] })}
                  />
                  <SelectField
                    label="Language"
                    value={state.language}
                    options={LANGUAGES}
                    onChange={(v) => patch({ language: v })}
                  />
                  {state.status === "partial" && (
                    <NumField
                      label="Amount already paid"
                      value={state.amountPaid}
                      onChange={(v) => patch({ amountPaid: v })}
                    />
                  )}
                </div>
                <Checkbox
                  label="Make this a recurring invoice"
                  checked={state.recurring.enabled}
                  onChange={(v) => patch({ recurring: { ...state.recurring, enabled: v } })}
                />
                {state.recurring.enabled && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <SelectField
                      label="Repeat"
                      value={state.recurring.frequency}
                      options={["weekly", "monthly", "quarterly", "yearly"]}
                      onChange={(v) =>
                        patch({
                          recurring: {
                            ...state.recurring,
                            frequency: v as InvoiceState["recurring"]["frequency"],
                          },
                        })
                      }
                    />
                    <TextField
                      label="Next invoice date"
                      type="date"
                      value={state.recurring.nextRunDate}
                      onChange={(v) => patch({ recurring: { ...state.recurring, nextRunDate: v } })}
                    />
                  </div>
                )}
              </Details>

              <Details title="Custom fields">
                <div className="space-y-2">
                  {state.customFields.map((field) => (
                    <div key={field.id} className="flex items-center gap-2">
                      <input
                        value={field.label}
                        aria-label="Field label"
                        onChange={(e) =>
                          patch({
                            customFields: state.customFields.map((f) =>
                              f.id === field.id ? { ...f, label: e.target.value } : f
                            ),
                          })
                        }
                        placeholder="Label"
                        className="w-28 rounded-md border border-white/10 bg-white/[0.06] px-2 py-2 text-xs text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
                      />
                      <input
                        value={field.value}
                        aria-label="Field value"
                        onChange={(e) =>
                          patch({
                            customFields: state.customFields.map((f) =>
                              f.id === field.id ? { ...f, value: e.target.value } : f
                            ),
                          })
                        }
                        placeholder="Value"
                        className="min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.06] px-2 py-2 text-xs text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeCustomField(field.id)}
                        aria-label="Remove field"
                        className="px-1 text-white/50 hover:text-white/80"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={addCustomField}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  + Add custom field
                </button>
              </Details>

              <button
                type="button"
                onClick={handleClearDraft}
                className="pt-2 text-xs text-white/40 underline-offset-2 hover:text-white/70 hover:underline"
              >
                Start over with a blank invoice
              </button>
            </div>
          </div>
        </div>

        <p className="no-print mt-4 text-center text-xs text-white/50">
          Your invoice is saved privately in this browser. Create a free account to store it in the cloud,
          reuse clients, and open it on any device.
        </p>
      </div>

      {/* Sticky action bar */}
      {barVisible && !showGate && !showPreview && (
        <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0A0E1A]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-white/50">
                {!touched ? "Sample invoice total" : ready ? "Invoice total" : step1Done ? "Next: add an item" : "Next: add names"}
              </div>
              <div className="truncate font-[Space_Grotesk] text-lg font-semibold text-white">
                {money(grandTotal)}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleViewInvoice}
                className="rounded-xl border border-cyan-400/50 px-4 py-3 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-400/10"
              >
                Preview
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className={`rounded-xl px-5 py-3 text-sm font-semibold transition-colors sm:px-8 ${
                  ready
                    ? "bg-gradient-to-r from-cyan-400 to-violet-500 text-[#0A0E1A]"
                    : "border border-white/20 text-white/80 hover:bg-white/5"
                }`}
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice preview modal */}
      {showPreview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 flex items-stretch justify-center bg-black/80 sm:items-center sm:p-6"
            style={{ zIndex: 2147483647 }}
            onClick={() => setShowPreview(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="izy-preview-title"
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-4xl flex-col overflow-hidden bg-gray-100 shadow-2xl sm:h-auto sm:max-h-full sm:rounded-2xl"
            >
              <div className="no-print flex items-center justify-between gap-3 border-b border-white/10 bg-[#0F1524] px-4 py-3">
                <h3 id="izy-preview-title" className="font-[Space_Grotesk] text-base font-semibold text-white sm:text-lg">
                  {touched ? "Your invoice will look like this" : "Sample invoice preview"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  aria-label="Close preview"
                  className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <span aria-hidden="true">✕</span> Close
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6" style={{ color: "black" }}>
                {isDesktop ? (
                  <InvoicePreview state={state} />
                ) : (
                  <FitToWidth>
                    <InvoicePreview state={state} />
                  </FitToWidth>
                )}
              </div>

              <div className="no-print grid grid-cols-2 gap-2 border-t border-white/10 bg-[#0F1524] p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white/85 hover:bg-white/5"
                >
                  ← {touched ? "Back to edit" : "Edit details"}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-4 py-3 text-sm font-semibold text-[#0A0E1A]"
                >
                  Download PDF
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* "Your invoice is ready" dialog */}
      {showGate && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          onClick={() => setShowGate(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="izy-gate-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0F1524] p-6 shadow-2xl"
          >
            <h3 id="izy-gate-title" className="font-[Space_Grotesk] text-xl font-semibold text-white">
              Your invoice is ready
            </h3>
            <div className="mt-4 rounded-xl bg-white/[0.06] p-4 text-sm">
              <div className="flex justify-between text-white/60">
                <span>Invoice {state.invoiceNumber}</span>
                <span>{state.buyer.name}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-white/60">Total</span>
                <span className="font-[Space_Grotesk] text-xl font-semibold text-white">
                  {money(grandTotal)}
                </span>
              </div>
            </div>
            <ul className="mt-4 space-y-1.5 text-sm text-white/75">
              <li>✓ Free account, takes under a minute</li>
              <li>✓ Your invoice is filled in and waiting for you</li>
              <li>✓ Download the PDF and keep every invoice in one place</li>
            </ul>
            <button
              type="button"
              onClick={goRegister}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-3.5 text-base font-semibold text-[#0A0E1A]"
            >
              Create free account & download
            </button>
            <button
              type="button"
              onClick={() => setShowGate(false)}
              className="mt-2 w-full rounded-xl py-2.5 text-sm text-white/60 hover:text-white"
            >
              Keep editing
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* --------------------------- Fit preview to screen -------------------------- */

// Lays the invoice out at a fixed A4-like width and scales it down to the
// available width, so on mobile the whole invoice is visible with no sideways scroll.
function FitToWidth({ children, baseWidth = 794 }: { children: React.ReactNode; baseWidth?: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    const update = () => {
      const w = wrap.clientWidth;
      if (w === 0) return;
      setScale(Math.min(1, w / baseWidth));
      setHeight(inner.offsetHeight);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [baseWidth]);

  return (
    <div ref={wrapRef} className="w-full overflow-hidden">
      <div style={{ width: baseWidth * scale, height: height ? height * scale : undefined }}>
        <div
          ref={innerRef}
          className="izy-fit-inner"
          style={{ width: baseWidth, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Design options ----------------------------- */

function DesignOptions({
  state,
  patch,
  toggleOptional,
}: {
  state: InvoiceStateX;
  patch: (p: Partial<InvoiceStateX>) => void;
  toggleOptional: (key: keyof OptionalFieldToggles) => void;
}) {
  const optionalLabels: { key: keyof OptionalFieldToggles; label: string }[] = [
    { key: "showLogo", label: "Show logo" },
    { key: "showSignature", label: "Show signature" },
    { key: "showGstin", label: "Show GSTIN" },
    { key: "showDiscountColumn", label: "Show discount column" },
    { key: "showTaxColumn", label: "Show tax columns" },
    { key: "showShipping", label: "Show shipping charge" },
    { key: "showNotes", label: "Show notes" },
    { key: "showTerms", label: "Show terms & conditions" },
    { key: "showPaymentDetails", label: "Show bank details" },
    { key: "showQr", label: "Show UPI QR code" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => patch({ design: { ...state.design, template: t.id, accentColor: t.color } })}
            aria-pressed={state.design.template === t.id}
            className={`rounded-lg border p-3 text-left transition-colors ${
              state.design.template === t.id
                ? "border-cyan-400/60 bg-white/[0.06]"
                : "border-white/10 hover:border-white/25"
            }`}
          >
            <span className="block h-2 w-full rounded-full" style={{ backgroundColor: t.color }} aria-hidden="true" />
            <span className="mt-2 block text-xs font-medium text-white">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="mb-1.5 block text-xs font-medium text-white/60">Accent colour</span>
          <input
            type="color"
            value={state.design.accentColor}
            onChange={(e) => patch({ design: { ...state.design, accentColor: e.target.value } })}
            className="h-10 w-full cursor-pointer rounded-lg border border-white/10 bg-white/[0.06]"
          />
        </label>
        <SelectField
          label="Font"
          value={state.design.fontFamily}
          options={FONTS}
          onChange={(v) => patch({ design: { ...state.design, fontFamily: v } })}
        />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {optionalLabels.map(({ key, label }) => (
          <Checkbox key={key} label={label} checked={state.optional[key]} onChange={() => toggleOptional(key)} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Building blocks ----------------------------- */

function StepTitle({ n, title, done }: { n: number; title: string; done: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          done ? "bg-emerald-400 text-[#0A0E1A]" : "bg-gradient-to-r from-cyan-400 to-violet-500 text-[#0A0E1A]"
        }`}
      >
        {done ? "✓" : n}
      </span>
      <h3 className="font-[Space_Grotesk] text-base font-semibold text-white sm:text-lg">{title}</h3>
    </div>
  );
}

function Details({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-white/10 bg-white/[0.02]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-white/85 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 break-words">
          {title}
          {hint && <span className="ml-2 text-xs font-normal text-white/40"> {hint}</span>}
        </span>
        <span className="text-white/50 transition-transform group-open:rotate-45" aria-hidden="true">
          +
        </span>
      </summary>
      <div className="space-y-3 border-t border-white/10 px-4 py-4">{children}</div>
    </details>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-white/70">{label}</span>
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 max-w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
      />
    </label>
  );
}

// Number input that keeps its own text, so "0", "0.5" and empty all behave naturally.
function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");

  useEffect(() => {
    if (Number(text || 0) !== value) setText(value ? String(value) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] text-white/60">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const next = e.target.value;
          if (!/^\d*\.?\d*$/.test(next)) return;
          setText(next);
          onChange(Number(next) || 0);
        }}
        className="w-full min-w-0 rounded-md border border-white/10 bg-white/[0.06] px-2 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-white/70">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full min-w-0 max-w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/60 focus:outline-none"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  labels?: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-white/70">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0 max-w-full rounded-lg border border-white/10 bg-[#0F1524] px-3 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt} value={opt} className="bg-[#0F1524] text-white">
            {labels?.[opt] ?? opt}
          </option>
        ))}
      </select>
    </label>
  );
}

function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-white/20 bg-white/10 accent-cyan-400"
      />
      {label}
    </label>
  );
}

function FileField({
  label,
  onChange,
  preview,
}: {
  label: string;
  onChange: (file: File | null) => void;
  preview: string | null;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-white/70">{label}</span>
      <div className="flex items-center gap-3">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-10 w-10 rounded bg-white/10 object-contain" />
        )}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          className="block w-full text-xs text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-white/20"
        />
      </div>
    </label>
  );
}