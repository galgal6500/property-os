// הפקת הצעת מחיר כקובץ PDF על דף הלוגו של נ.ג.ש
// הדפים מצוירים על canvas (הדפדפן מסדר עברית ומספרים נכון) ונארזים ל-PDF.

export type QuoteDoc = {
  serial: string; date: string; client: string; contact?: string; site?: string; address?: string; subject?: string;
  lines: { code?: string | null; description: string; unit?: string | null; qty: number; price: number; total: number; noPrice?: boolean }[];
  sub: number; discPct: number; disc: number; net: number; vatPct: number; vat: number; total: number; terms?: string;
};

const COMPANY = "נ.ג.ש מור הנדסה בע״מ";
const VAT_NO = "513035410";
const FOOT = [
  "כתובת למכתבים: רחוב דיקלה 10 ראשל״צ, מיקוד 7567610 | טלפון: 03-9416626 | פקס: 03-9416627",
  "כתובת משרד: רחוב משה לוי 14, ראשל״צ",
];

const W = 595.28, H = 841.89, SCALE = 3; // A4 בנקודות
const L = 40, R = W - 40, BOTTOM = H - 66;
const FONT = `Arial, "Arial Hebrew", "Noto Sans Hebrew", sans-serif`;
const nis = (n: number) => "₪" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i); i.onerror = () => fail(new Error("דף הלוגו לא נטען"));
    i.src = src;
  });
}

export async function renderQuotePages(q: QuoteDoc): Promise<HTMLCanvasElement[]> {
  const logo = await loadImage("/ngs-letterhead.jpg");
  const pages: HTMLCanvasElement[] = [];
  let c!: CanvasRenderingContext2D;
  let y = 0;

  const font = (size: number, bold = false) => { c.font = `${bold ? "bold " : ""}${size}px ${FONT}`; };
  function text(s: string, x: number, yy: number, o: { size?: number; bold?: boolean; align?: CanvasTextAlign; ltr?: boolean; color?: string } = {}) {
    font(o.size ?? 11, o.bold);
    c.direction = o.ltr ? "ltr" : "rtl"; c.textAlign = o.align ?? "right"; c.fillStyle = o.color ?? "#111";
    c.fillText(s, x, yy);
  }
  function wrap(s: string, width: number, size: number, bold = false): string[] {
    font(size, bold);
    const out: string[] = [];
    for (const para of String(s ?? "").split(/\r?\n/)) {
      let cur = "";
      for (let word of para.split(/\s+/).filter(Boolean)) {
        const next = cur ? cur + " " + word : word;
        if (c.measureText(next).width <= width) { cur = next; continue; }
        if (cur) out.push(cur);
        while (c.measureText(word).width > width && word.length > 1) { // מילה ארוכה מהעמודה
          let n = word.length; while (n > 1 && c.measureText(word.slice(0, n)).width > width) n--;
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        cur = word;
      }
      out.push(cur);
    }
    return out;
  }
  function newPage() {
    const cv = document.createElement("canvas");
    cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
    c = cv.getContext("2d")!; c.scale(SCALE, SCALE);
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.textBaseline = "alphabetic";
    const lw = R - L, lh = lw * logo.height / logo.width;
    c.drawImage(logo, L, 22, lw, lh);
    text(`ע.מ ${VAT_NO}`, W / 2, 22 + lh + 13, { size: 9.5, bold: true, align: "center" });
    pages.push(cv); y = 22 + lh + 38;
  }
  const ensure = (h: number) => { if (y + h <= BOTTOM) return false; newPage(); return true; };

  newPage();
  text(`תאריך: ${q.date}`, L, y, { align: "left" });
  text(`לכבוד: ${q.client || "-"}`, R, y, { size: 12, bold: true }); y += 17;
  if (q.contact) { text(`לידי: ${q.contact}`, R, y, { size: 12, bold: true }); y += 17; }
  if (q.site) { text(`סניף / אתר: ${q.site}`, R, y); y += 16; }
  if (q.address) { text(`כתובת: ${q.address}`, R, y); y += 16; }
  y += 18;
  text(`הצעת מחיר מס׳ ${q.serial}`, W / 2, y, { size: 18, bold: true, align: "center" }); y += 21;
  if (q.subject) for (const s of wrap(`הנדון: ${q.subject}`, R - L, 12, true)) { text(s, W / 2, y, { size: 12, bold: true, align: "center" }); y += 16; }
  y += 6;

  // ---- טבלת סעיפים (עמודות מימין לשמאל) ----
  const hasCode = q.lines.some(l => l.code), hasUnit = q.lines.some(l => l.unit);
  const cols = [
    { k: "n", t: "#", w: 24 }, ...(hasCode ? [{ k: "code", t: "סעיף", w: 58 }] : []), { k: "desc", t: "תיאור", w: 0 },
    ...(hasUnit ? [{ k: "unit", t: "יח׳", w: 44 }] : []), { k: "qty", t: "כמות", w: 42 }, { k: "price", t: "מחיר יח׳", w: 72 }, { k: "total", t: "סה״כ", w: 78 },
  ];
  cols.find(x => x.k === "desc")!.w = R - L - cols.reduce((s, x) => s + x.w, 0);
  const row = (h: number, fill: string | null, cell: (k: string, x: number, w: number) => void) => {
    if (fill) { c.fillStyle = fill; c.fillRect(L, y, R - L, h); }
    c.strokeStyle = "#9aa3af"; c.lineWidth = 0.6;
    let x = R;
    for (const col of cols) { c.strokeRect(x - col.w, y, col.w, h); cell(col.k, x, col.w); x -= col.w; }
    y += h;
  };
  const head = () => row(22, "#e5e7eb", (k, x, w) => {
    const t = cols.find(z => z.k === k)!.t;
    if (k === "desc") text(t, x - 6, y + 15, { size: 10.5, bold: true }); else text(t, x - w / 2, y + 15, { size: 10.5, bold: true, align: "center" });
  });
  head();
  const descW = cols.find(x => x.k === "desc")!.w - 12;
  q.lines.forEach((l, i) => {
    let rest = wrap(l.description, descW, 10.5);
    let first = true;
    while (rest.length) {
      if (y + rest.length * 13.5 + 10 > BOTTOM && y + 24 + Math.min(rest.length, 3) * 13.5 > BOTTOM) { newPage(); head(); }
      const fit = Math.max(1, Math.floor((BOTTOM - y - 10) / 13.5)); // תיאור ארוך מדף נחתך לשני דפים
      const part = rest.slice(0, fit); rest = rest.slice(fit);
      const show = first; first = false;
      row(part.length * 13.5 + 10, null, (k, x, w) => {
        const mid = x - w / 2, by = y + 15.5;
        if (k === "desc") return part.forEach((s, n) => text(s, x - 6, by + n * 13.5, { size: 10.5 }));
        if (!show) return;
        if (k === "n") text(String(i + 1), mid, by, { size: 10, align: "center", ltr: true });
        if (k === "code") text(l.code || "", mid, by, { size: 9.5, align: "center", ltr: true });
        if (k === "unit") text(l.unit || "", mid, by, { size: 9.5, align: "center" });
        if (l.noPrice) return;
        if (k === "qty") text(String(l.qty), mid, by, { size: 10, align: "center", ltr: true });
        if (k === "price") text(nis(l.price), mid, by, { size: 10, align: "center", ltr: true });
        if (k === "total") text(nis(l.total), mid, by, { size: 10, align: "center", ltr: true });
      });
    }
  });

  // ---- סיכום ----
  const sums: [string, number, boolean?][] = [["סה״כ לפני מע״מ", q.sub]];
  if (q.disc > 0) sums.push([`הנחה ${q.discPct}%`, -q.disc], ["סה״כ אחרי הנחה", q.net]);
  sums.push([`מע״מ ${q.vatPct}%`, q.vat], ["סה״כ לתשלום כולל מע״מ", q.total, true]);
  y += 12; ensure(sums.length * 21);
  for (const [t, v, big] of sums) {
    const w = 250, vw = 90;
    if (big) { c.fillStyle = "#e5e7eb"; c.fillRect(L, y, w, 21); }
    c.strokeStyle = "#9aa3af"; c.lineWidth = 0.6; c.strokeRect(L, y, vw, 21); c.strokeRect(L + vw, y, w - vw, 21);
    text(t, L + w - 7, y + 14.5, { size: 11, bold: !!big });
    text((v < 0 ? "-" : "") + nis(Math.abs(v)), L + vw / 2, y + 14.5, { size: 11, bold: !!big, align: "center", ltr: true });
    y += 21;
  }

  if (q.terms?.trim()) {
    y += 24; ensure(34);
    text("הערות ותנאים:", R, y, { size: 11, bold: true }); y += 16;
    for (const s of wrap(q.terms.trim(), R - L, 10.5)) { ensure(14); text(s, R, y, { size: 10.5 }); y += 14.5; }
  }

  y += 26; ensure(60);
  text("בכבוד רב,", R, y); text(COMPANY, R, y + 16, { bold: true });
  text("אישור הלקוח (שם, חתימה ותאריך):", L + 200, y);
  c.strokeStyle = "#555"; c.beginPath(); c.moveTo(L, y + 38); c.lineTo(L + 200, y + 38); c.stroke();

  pages.forEach((cv, i) => {
    c = cv.getContext("2d")!;
    c.strokeStyle = "#9aa3af"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(L, H - 52); c.lineTo(R, H - 52); c.stroke();
    FOOT.forEach((s, n) => text(s, W / 2, H - 39 + n * 13, { size: 9.5, bold: true, align: "center" }));
    if (pages.length > 1) text(`עמוד ${i + 1} מתוך ${pages.length}`, L, H - 26, { size: 8.5, align: "left", color: "#555" });
  });
  return pages;
}

export async function quotePdfFile(pages: HTMLCanvasElement[], name: string): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(name);
  for (const cv of pages) {
    const img = await pdf.embedJpg(cv.toDataURL("image/jpeg", 0.92));
    pdf.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H });
  }
  const bytes = await pdf.save();
  return new File([bytes as any], name.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim() + ".pdf", { type: "application/pdf" });
}
