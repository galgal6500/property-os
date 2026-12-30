"use client";
// הצעות מחיר לפי מחירון (נ.ג.ש מור)
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { check, notify } from "./ngs-ui";
import { loadPriceData, PricedLinesEditor, PRICING_CSS, VAT_PCT, lineTotal, unitFinal, isFreeLine, money, r2, type PriceList, type PriceItem, type PricedLine } from "./ngs-pricing";

import { renderQuotePages, quotePdfFile } from "./ngs-quote-pdf";

const fmtSerial = (n: any) => String(n ?? "").padStart(4, "0");
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fmtDate = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString("he-IL") : "-");

type Quote = {
  id?: string; serial_number?: number; quote_date: string; client_name: string; contact?: string | null; site: string; subject: string;
  price_list_id: string | null; discount_pct: number; terms: string; created_by?: string;
};

// "סניף רמת גן", "רמת גן " ו"רמת  גן" הם אותו אתר
const siteKey = (s: any) => String(s ?? "").trim().replace(/\s+/g, " ").replace(/^סניף[\s:]+/, "");
const clientKey = (s: any) => String(s ?? "").trim().replace(/\s+/g, " ");

export function quoteTotals(lines: { qty: number; base_price: number; line_pct: number }[], discountPct: number) {
  const sub = r2(lines.reduce((s, l) => s + lineTotal(l), 0));
  const disc = r2(sub * (Number(discountPct) || 0) / 100);
  const net = r2(sub - disc);
  const vat = r2(net * VAT_PCT / 100);
  return { sub, disc, net, vat, total: r2(net + vat) };
}

async function loadTerms(supabase: any): Promise<string> {
  const r = await supabase.from("ngs_settings").select("value").eq("key", "quote_terms").maybeSingle();
  return r.data?.value || "";
}

// ---- לשונית הצעות מחיר ----
export function QuotesTab({ supabase, clients, userName }: { supabase: any; clients: any[]; userName: string }) {
  const [quotes, setQuotes] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Quote | null>(null);
  const [view, setView] = useState<"clients" | "all">("clients");
  const [branches, setBranches] = useState<{ client: string; site: string }[]>([]);

  async function load() {
    const r = await supabase.from("ngs_quotes").select("*, ngs_quote_lines(qty,base_price,line_pct)").order("serial_number", { ascending: false });
    if (r.error) { notify("שגיאה בטעינת הצעות: " + r.error.message, "error"); setQuotes([]); return; }
    setQuotes(r.data || []);
  }
  useEffect(() => {
    supabase.from("ngs_work_logs").select("project_name,branch").not("branch", "is", null).then((r: any) =>
      setBranches((r.data || []).map((w: any) => ({ client: clientKey(w.project_name), site: siteKey(w.branch) }))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function newQuote() {
    const terms = await loadTerms(supabase);
    setEditing({ quote_date: todayISO(), client_name: "", site: "", subject: "", price_list_id: null, discount_pct: 0, terms });
  }

  const shown = useMemo(() => {
    const all = quotes || [];
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return all;
    return all.filter(x => { const hay = `${fmtSerial(x.serial_number)} ${x.client_name || ""} ${x.contact || ""} ${x.site || ""} ${x.subject || ""}`.toLowerCase(); return words.every(w => hay.includes(w)); });
  }, [quotes, q]);

  const totalOf = (x: any) => quoteTotals((x.ngs_quote_lines || []).map((l: any) => ({ qty: Number(l.qty), base_price: Number(l.base_price), line_pct: Number(l.line_pct) })), Number(x.discount_pct)).total;

  // תיוק: לקוח ← סניף/אתר ← הצעות
  const folders = useMemo(() => {
    const m = new Map<string, Map<string, any[]>>();
    for (const x of quotes || []) {
      const c = clientKey(x.client_name) || "ללא לקוח", st = siteKey(x.site) || "כללי";
      if (!m.has(c)) m.set(c, new Map());
      const sites = m.get(c)!;
      sites.set(st, [...(sites.get(st) || []), x]);
    }
    const he = (a: [string, any], b: [string, any]) => a[0].localeCompare(b[0], "he");
    return Array.from(m.entries()).sort(he).map(([client, sites]) => ({ client, sites: Array.from(sites.entries()).sort(he), count: Array.from(sites.values()).reduce((n, l) => n + l.length, 0) }));
  }, [quotes]);

  const siteOptions = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    for (const b of [...branches, ...(quotes || []).map(x => ({ client: clientKey(x.client_name), site: siteKey(x.site) }))]) if (b.client && b.site) (m[b.client] ||= new Set()).add(b.site);
    return m;
  }, [branches, quotes]);

  const row = (x: any) => (
    <button key={x.id} type="button" className="ngs-q-row" onClick={() => setEditing({ ...x, site: x.site || "", subject: x.subject || "", client_name: x.client_name || "", terms: x.terms || "", discount_pct: Number(x.discount_pct) })}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <b>#{fmtSerial(x.serial_number)} · {x.client_name || "ללא לקוח"}</b>
        <b style={{ whiteSpace: "nowrap" }}>{money(totalOf(x))}</b>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, color: "var(--muted)" }}>
        <span className="ngs-clamp1">{[x.subject, x.site].filter(Boolean).join(" · ") || "-"}</span>
        <span style={{ whiteSpace: "nowrap" }}>{fmtDate(x.quote_date)} · {(x.ngs_quote_lines || []).length} סעיפים</span>
      </div>
    </button>
  );
  const byClient = view === "clients" && !q.trim();

  return (
    <div className="card" style={{ padding: 16 }}>
      {PRICING_CSS}{QUOTES_CSS}
      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
        <div style={{ fontWeight: 800, fontSize: 18 }}>הצעות מחיר</div>
        <button className="btn btn-primary" style={{ minHeight: 44 }} onClick={newQuote}>+ הצעה חדשה</button>
      </div>
      <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש לפי לקוח, סניף, נושא או מספר הצעה" />
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button type="button" className={`btn ${view === "clients" ? "btn-primary" : "btn-outline"}`} style={{ flex: 1, minHeight: 40 }} onClick={() => setView("clients")}>לפי לקוחות</button>
        <button type="button" className={`btn ${view === "all" ? "btn-primary" : "btn-outline"}`} style={{ flex: 1, minHeight: 40 }} onClick={() => setView("all")}>כל ההצעות</button>
      </div>
      {!quotes ? <div style={{ padding: 16, color: "var(--muted)" }}>טוען...</div>
        : shown.length === 0 ? <div style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>{quotes.length ? "לא נמצאו הצעות" : "אין עדיין הצעות מחיר"}</div>
        : <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
            {!byClient ? shown.map(row) : folders.map(f => (
              <details key={f.client} className="ngs-q-folder">
                <summary><b>{f.client}</b><span>{f.count}</span></summary>
                {f.sites.map(([st, list]) => (
                  <details key={st} className="ngs-q-folder ngs-q-site" open={f.sites.length === 1 || undefined}>
                    <summary><b>{st}</b><span>{list.length}</span></summary>
                    <div style={{ display: "grid", gap: 6, padding: "0 8px 8px" }}>{list.map(row)}</div>
                  </details>
                ))}
              </details>
            ))}
          </div>}
      {editing && <QuoteEditor supabase={supabase} initial={editing} clients={clients} siteOptions={siteOptions} userName={userName} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

// ---- עורך הצעת מחיר (מסך מלא) ----
function QuoteEditor({ supabase, initial, clients, siteOptions, userName, onClose, onSaved }: {
  supabase: any; initial: Quote; clients: any[]; siteOptions: Record<string, Set<string>>; userName: string; onClose: () => void; onSaved: () => void;
}) {
  const [quote, setQuote] = useState<Quote>(initial);
  const [data, setData] = useState<{ lists: PriceList[]; items: PriceItem[] } | null>(null);
  const [lines, setLines] = useState<PricedLine[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdf, setPdf] = useState<{ file: File; images: string[] } | null>(null);
  const [making, setMaking] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const clientNames = clients.map(c => c.name);
  const [otherClient, setOtherClient] = useState(!!initial.client_name && !clientNames.includes(initial.client_name));

  useEffect(() => {
    let alive = true;
    (async () => {
      const [d, res] = await Promise.all([
        loadPriceData(supabase),
        initial.id ? supabase.from("ngs_quote_lines").select("*").eq("quote_id", initial.id).order("sort_order") : Promise.resolve({ data: [] }),
      ]);
      if (!alive) return;
      setData(d);
      setQuote(qq => qq.price_list_id || !d.lists.length ? qq : { ...qq, price_list_id: d.lists[0].id });
      setLines((res.data || []).map((l: any) => ({ key: l.id, price_item_id: l.price_item_id, code: l.code, description: l.description, unit: l.unit, qty: Number(l.qty), base_price: Number(l.base_price), line_pct: Number(l.line_pct) })));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // נעילת גלילה מאחור + התאמת גובה לאזור הנראה מעל המקלדת
  const pzRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const vv = window.visualViewport;
    const fit = () => { const el = pzRef.current; if (!el || !vv) return; el.style.top = vv.offsetTop + "px"; el.style.height = vv.height + "px"; };
    fit();
    vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
    return () => { document.body.style.overflow = prev; vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); };
  }, []);

  const set = (patch: Partial<Quote>) => { setQuote(qq => ({ ...qq, ...patch })); setDirty(true); };
  const setLinesDirty = (fn: (ls: PricedLine[]) => PricedLine[]) => { setLines(fn); setDirty(true); };
  const listItems = useMemo(() => (data?.items || []).filter(i => i.price_list_id === quote.price_list_id), [data, quote.price_list_id]);
  const t = quoteTotals(lines, quote.discount_pct);

  async function save(): Promise<Quote | null> {
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (lines.some(l => isFreeLine(l) && !l.description.trim())) { notify("יש שורה חופשית בלי תיאור", "error"); return null; }
    setSaving(true);
    try {
      const contact = (quote.contact || "").trim();
      const row = {
        ...(contact || initial.contact ? { contact: contact || null } : {}),
        quote_date: quote.quote_date || todayISO(), client_name: quote.client_name.trim() || null, site: quote.site.trim() || null, subject: quote.subject.trim() || null,
        price_list_id: quote.price_list_id, discount_pct: Number(quote.discount_pct) || 0, terms: quote.terms, updated_at: new Date().toISOString(),
      };
      let saved: any;
      if (quote.id) {
        const r = await supabase.from("ngs_quotes").update(row).eq("id", quote.id).select().single();
        if (!check(r)) return null; saved = r.data;
      } else {
        const r = await supabase.from("ngs_quotes").insert({ ...row, created_by: userName }).select().single();
        if (!check(r)) return null; saved = r.data;
      }
      const del = await supabase.from("ngs_quote_lines").delete().eq("quote_id", saved.id);
      if (!check(del)) return null;
      if (lines.length) {
        const ins = await supabase.from("ngs_quote_lines").insert(lines.map((l, idx) => ({
          quote_id: saved.id, price_item_id: l.price_item_id, code: l.code, description: l.description, unit: l.unit,
          qty: Number(l.qty) || 0, base_price: Number(l.base_price) || 0, line_pct: Number(l.line_pct) || 0, sort_order: idx,
        })));
        if (!check(ins)) return null;
      }
      const next = { ...quote, id: saved.id, serial_number: saved.serial_number };
      setQuote(next); setDirty(false); onSaved();
      notify(`הצעה #${fmtSerial(saved.serial_number)} נשמרה`);
      return next;
    } catch (e: any) {
      notify("שגיאה בשמירה: " + (e?.message || "בדוק חיבור לאינטרנט"), "error"); return null;
    } finally { setSaving(false); }
  }

  async function saveAndPdf() {
    if (!lines.length) return notify("עוד לא נבחרו סעיפים", "error");
    const saved = dirty || !quote.id ? await save() : quote;
    if (!saved) return;
    setMaking(true);
    try {
      const serial = fmtSerial(saved.serial_number);
      const tt = quoteTotals(lines, saved.discount_pct);
      const pages = await renderQuotePages({
        serial, date: fmtDate(saved.quote_date), client: saved.client_name, contact: saved.contact || "", site: saved.site,
        address: clients.find(c => c.name === saved.client_name)?.address || "", subject: saved.subject,
        lines: lines.map(l => ({ code: l.code, description: l.description, unit: l.unit, qty: Number(l.qty) || 0, price: unitFinal(l), total: lineTotal(l), noPrice: isFreeLine(l) && !Number(l.base_price) })),
        ...tt, discPct: Number(saved.discount_pct) || 0, vatPct: VAT_PCT, terms: saved.terms,
      });
      const file = await quotePdfFile(pages, `הצעת מחיר ${serial}${saved.client_name ? " - " + saved.client_name.trim() : ""}`);
      setPdf({ file, images: pages.map(p => p.toDataURL("image/jpeg", 0.8)) });
    } catch (e: any) { notify("שגיאה בהפקת ה-PDF: " + (e?.message || ""), "error"); }
    finally { setMaking(false); }
  }

  async function remove() {
    if (!quote.id) { onClose(); return; }
    if (!window.confirm(`למחוק את הצעה #${fmtSerial(quote.serial_number)}? אי אפשר לשחזר.`)) return;
    if (!check(await supabase.from("ngs_quotes").delete().eq("id", quote.id), "ההצעה נמחקה")) return;
    onSaved(); onClose();
  }

  function duplicate() {
    if (dirty && !window.confirm("יש שינויים שלא נשמרו בהצעה הנוכחית. לשכפל בכל זאת?")) return;
    setQuote(qq => ({ ...qq, id: undefined, serial_number: undefined, quote_date: todayISO() }));
    setLines(ls => ls.map((l, i) => ({ ...l, key: `dup${Date.now()}_${i}` })));
    setDirty(true);
    notify("נוצר עותק – בחר לקוח, ערוך ושמור");
  }

  async function saveTermsAsDefault() {
    if (!window.confirm("לשמור את הנוסח הזה כברירת מחדל לכל ההצעות החדשות?")) return;
    check(await supabase.from("ngs_settings").upsert({ key: "quote_terms", value: quote.terms, updated_at: new Date().toISOString() }), "נשמר כברירת מחדל");
  }

  const breakdown = (
    <div style={{ display: "grid", gap: 2, fontSize: 14 }}>
      <div className="ngs-q-tl"><span>סה״כ</span><b>{money(t.sub)}</b></div>
      {t.disc > 0 && <div className="ngs-q-tl" style={{ color: "var(--red)" }}><span>הנחה {quote.discount_pct}%</span><span>-{money(t.disc)}</span></div>}
      {t.disc > 0 && <div className="ngs-q-tl"><span>סה״כ אחרי הנחה</span><b>{money(t.net)}</b></div>}
      <div className="ngs-q-tl" style={{ color: "var(--muted)", fontSize: 13 }}><span>מע״מ {VAT_PCT}%</span><span>{money(t.vat)}</span></div>
      <div className="ngs-q-tl" style={{ fontSize: 16 }}><span>סה״כ כולל מע״מ</span><b>{money(t.total)}</b></div>
    </div>
  );

  return createPortal(
    <div className="ngs-pz" ref={pzRef} role="dialog" aria-label="הצעת מחיר">
      {PRICING_CSS}{QUOTES_CSS}
      <div className="ngs-pz-head">
        <button type="button" className="btn btn-outline" style={{ minHeight: 40 }} onClick={() => { if (!dirty || window.confirm("יש שינויים שלא נשמרו. לסגור בלי לשמור?")) onClose(); }}>✕ סגור</button>
        <div style={{ fontWeight: 800, fontSize: 15, flex: 1, textAlign: "center", whiteSpace: "nowrap" }}>{quote.serial_number ? `הצעה #${fmtSerial(quote.serial_number)}` : "הצעת מחיר חדשה"}</div>
        {data && data.lists.length > 1 ? (
          <select className="input" style={{ width: "auto", maxWidth: 190, height: 40 }} value={quote.price_list_id || ""} onChange={e => set({ price_list_id: e.target.value })}>
            {data.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        ) : <span />}
      </div>

      <div className="ngs-pz-body ngs-q-body">
        <section className="ngs-pz-items ngs-q-items">
          {/* פרטי ההצעה */}
          <div className="ngs-pz-line ngs-q-details">
            <label>לקוח
              {!otherClient ? (
                <select className="input" value={quote.client_name} onChange={e => { if (e.target.value === "__other") { setOtherClient(true); set({ client_name: "" }); } else set({ client_name: e.target.value }); }}>
                  <option value="">בחר לקוח</option>
                  {clientNames.map(n => <option key={n} value={n}>{n}</option>)}
                  <option value="__other">לקוח אחר (הקלדה)</option>
                </select>
              ) : (
                <span style={{ display: "flex", gap: 6 }}>
                  <input className="input" value={quote.client_name} onChange={e => set({ client_name: e.target.value })} placeholder="שם הלקוח" />
                  <button type="button" className="btn btn-outline" style={{ whiteSpace: "nowrap" }} onClick={() => { setOtherClient(false); set({ client_name: "" }); }}>מהרשימה</button>
                </span>
              )}
            </label>
            <label>תאריך<input className="input" type="date" value={quote.quote_date} onChange={e => set({ quote_date: e.target.value })} /></label>
            <label>לידי (איש קשר)<input className="input" value={quote.contact || ""} onChange={e => set({ contact: e.target.value })} placeholder="לא חובה" /></label>
            <label>סניף / אתר<input className="input" list="ngs-q-sites" value={quote.site} onChange={e => set({ site: e.target.value })} placeholder="למשל: סניף הרצליה" /></label>
            <label>הנדון<input className="input" value={quote.subject} onChange={e => set({ subject: e.target.value })} placeholder="למשל: צביעת סניף והחלפת שקעים" /></label>
          </div>

          <datalist id="ngs-q-sites">{Array.from(siteOptions[clientKey(quote.client_name)] || []).sort((a, b) => a.localeCompare(b, "he")).map(n => <option key={n} value={n} />)}</datalist>

          <div style={{ fontWeight: 800, fontSize: 14, marginTop: 4 }}>סעיפים{lines.length > 0 && <span style={{ fontWeight: 400, color: "var(--muted)", fontSize: 13 }}> · {lines.length}</span>}</div>
          {data && data.lists.length === 0 && <div style={{ color: "var(--red)", fontSize: 13 }}>אין עדיין מחירון במערכת.</div>}
          {data ? <PricedLinesEditor allowFree lines={lines} setLines={setLinesDirty} items={listItems} /> : <div style={{ color: "var(--muted)", fontSize: 13 }}>טוען מחירון...</div>}

          {/* הנחה כללית, סיכום ותנאים */}
          <div className="ngs-pz-line" style={{ display: "grid", gap: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700 }}>הנחה כללית (מוצגת ללקוח) %
              <input className="input" dir="ltr" type="number" inputMode="decimal" min="0" max="100" step="any" value={quote.discount_pct} onFocus={e => e.target.select()} onChange={e => set({ discount_pct: e.target.value as any })} style={{ width: 80, height: 38 }} />
            </label>
            {breakdown}
          </div>
          <div className="ngs-pz-line" style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <b style={{ fontSize: 14 }}>הערות ותנאים</b>
              <button type="button" className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px" }} onClick={saveTermsAsDefault}>שמור כברירת מחדל</button>
            </div>
            <textarea className="input" rows={5} value={quote.terms} onChange={e => set({ terms: e.target.value })} style={{ height: "auto", lineHeight: 1.5, resize: "vertical" }} />
          </div>
          {quote.id && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-outline" onClick={duplicate}>שכפל להצעה חדשה</button>
              <button type="button" className="btn btn-outline" style={{ color: "var(--red)" }} onClick={remove}>מחק הצעה</button>
            </div>
          )}
        </section>
      </div>

      <div className="ngs-pz-foot">
        <button type="button" onClick={() => setShowBreakdown(s => !s)} style={{ all: "unset", cursor: "pointer", flex: "1 1 200px", fontSize: 15 }}>
          {showBreakdown ? breakdown : <span>סה״כ כולל מע״מ: <b>{money(t.total)}</b> <span style={{ color: "var(--muted)", fontSize: 12 }}>▾ פירוט</span></span>}
        </button>
        <div style={{ display: "flex", gap: 8, flex: "1 1 260px" }}>
          <button type="button" className="btn btn-outline" style={{ flex: 1, minHeight: 48 }} disabled={saving} onPointerDown={e => e.preventDefault()} onClick={() => save()}>{saving ? "שומר..." : dirty || !quote.id ? "שמור" : "נשמר ✓"}</button>
          <button type="button" className="btn btn-primary" style={{ flex: 1, minHeight: 48 }} disabled={saving || making} onPointerDown={e => e.preventDefault()} onClick={saveAndPdf}>{making ? "מכין PDF..." : "הפק PDF"}</button>
        </div>
      </div>
      {pdf && <PdfPreview {...pdf} onClose={() => setPdf(null)} />}
    </div>,
    document.body
  );
}

// ---- תצוגת ה-PDF המוכן: שיתוף (וואטסאפ / מייל), הורדה או פתיחה להדפסה ----
function PdfPreview({ file, images, onClose }: { file: File; images: string[]; onClose: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  async function share() {
    try { await navigator.share({ files: [file], title: file.name }); }
    catch (e: any) { if (e?.name !== "AbortError") notify("השיתוף נכשל, נסה הורדה", "error"); }
  }
  return (
    <div className="ngs-q-pdf" role="dialog" aria-label="הצעת מחיר מוכנה">
      <div className="ngs-pz-head">
        <button type="button" className="btn btn-outline" style={{ minHeight: 40 }} onClick={onClose}>✕ חזרה</button>
        <div className="ngs-clamp1" style={{ fontWeight: 800, fontSize: 14, flex: 1, textAlign: "center" }}>{file.name}</div>
      </div>
      <div className="ngs-q-pages">{images.map((src, i) => <img key={i} src={src} alt={`עמוד ${i + 1}`} />)}</div>
      <div className="ngs-pz-foot" style={{ flexWrap: "nowrap" }}>
        {canShare && <button type="button" className="btn btn-primary" style={{ flex: 1, minHeight: 48 }} onClick={share}>שתף</button>}
        <a className={`btn ${canShare ? "btn-outline" : "btn-primary"} ngs-q-a`} href={url} download={file.name}>הורדה</a>
        <a className="btn btn-outline ngs-q-a" href={url} target="_blank" rel="noopener">פתח להדפסה</a>
      </div>
    </div>
  );
}

const QUOTES_CSS = (
  <style>{`
    .ngs-q-row{display:grid;gap:4px;width:100%;text-align:right;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);color:var(--text);cursor:pointer;font-size:14px}
    .ngs-q-folder{border:1px solid var(--line);border-radius:12px;background:var(--card)}
    .ngs-q-folder>summary{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;cursor:pointer;list-style:none;min-height:46px}
    .ngs-q-folder>summary::-webkit-details-marker{display:none}
    .ngs-q-folder>summary b::before{content:"◂";display:inline-block;margin-inline-end:8px;color:var(--muted)}
    .ngs-q-folder[open]>summary b::before{content:"▾"}
    .ngs-q-folder>summary span{background:var(--tint-blue);border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700}
    .ngs-q-site{margin:0 10px 8px;background:var(--surface-2)}.ngs-q-site>summary{padding:9px 12px;font-size:14px}
    .ngs-q-pdf{position:absolute;inset:0;z-index:5;background:var(--bg,#F5F7FA);display:flex;flex-direction:column}
    .ngs-q-pages{flex:1;min-height:0;overflow:auto;padding:12px;display:grid;gap:12px;justify-items:center;align-content:start}
    .ngs-q-pages img{width:100%;max-width:720px;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.18)}
    .ngs-q-a{flex:1;min-height:48px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
    .ngs-q-body{display:flex !important;flex-direction:column}
    .ngs-q-items{flex:1;min-height:0;width:100%;max-width:900px;margin:0 auto}
    .ngs-q-details{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:var(--card)}
    .ngs-q-details label{display:grid;gap:4px;font-size:12px;color:var(--muted);font-weight:700}
    .ngs-q-tl{display:flex;justify-content:space-between;gap:12px}
    @media (max-width: 800px){ .ngs-q-details{grid-template-columns:1fr} }
  `}</style>
);
