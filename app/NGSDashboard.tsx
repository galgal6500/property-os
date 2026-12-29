"use client";
import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { Icon } from "./icons";
import { WorkLogPricing, PriceListTab, printWorkLog, PRICED_STATUS } from "./ngs-pricing";
import { QuotesTab } from "./ngs-quotes";
import { BillingTab } from "./ngs-billing";
import { VehicleCardModal, VehicleReminders, VehicleMonthBadges } from "./VehicleCard";
import { SECTION, IconChip, SectionTitle, EmptyState, Toaster, notify, check, PhotoStrip, PendingPhotos, uploadPhotos, exportWorkLogsCSV, loadLastWorkLog, saveLastWorkLog, todayISO, daysUntil } from "./ngs-ui";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

function formatSerial(n: number | null | undefined) {
  if (!n) return "0000";
  return String(n).padStart(4, "0");
}

function badgeClass(value: string) {
  if (["מושכר", "פעיל", "נסגרה"].includes(value)) return "badge badge-success";
  if (["פנוי", "חדשה", "בינונית"].includes(value)) return "badge badge-warning";
  if (["גבוהה"].includes(value)) return "badge badge-danger";
  if (["דחוף מאוד"].includes(value)) return "badge" + " " + "badge-urgent";
  return "badge badge-default";
}

// צבעי סטטוס חיוב ליומן
// יומן מטופל = תומחר או יצאה פרפורמה
const isLogHandled = (w: any) => w.performa === PRICED_STATUS || w.performa === "יצאה פרפורמה";
function perfStyle(p?: string) {
  if (p === "יצאה פרפורמה") return { bg: "var(--tint-green)", fg: "var(--green)", label: "יצאה פרפורמה" };
  if (p === "מתומחר") return { bg: "var(--tint-blue)", fg: "var(--blue-ink)", label: "מתומחר" };
  return { bg: "var(--tint-red)", fg: "var(--red)", label: "לא טופל" };
}

function Badge({ value }: { value: string }) { return <span className={badgeClass(value)}>{value}</span>; }

function VehicleServicesModal({ vehicleId, licensePlate, onClose }: { vehicleId: string; licensePlate: string; onClose: () => void }) {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [form, setForm] = useState({ service_type: "", date: "", notes: "" });
  async function load() {
    setLoading(true);
    const { data } = await supabase.from("ngs_vehicle_services").select("*").eq("vehicle_id", vehicleId).order("date", { ascending: false });
    setServices(data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);
  async function addService() {
    if (!form.service_type || !form.date) return;
    setSaving(true);
    const res = await supabase.from("ngs_vehicle_services").insert({ vehicle_id: vehicleId, ...form });
    if (!check(res, "הטיפול נשמר")) { setSaving(false); return; }
    setForm({ service_type: "", date: "", notes: "" });
    setShowForm(false);
    await load();
    setSaving(false);
  }
  async function deleteService(id: string) {
    if (!confirm("למחוק?")) return;
    check(await supabase.from("ngs_vehicle_services").delete().eq("id", id));
    await load();
  }
  const serviceTypes = ["טיפול שמן", "טסט", "גלגלים", "בלמים", "מצבר", "מזגן", "תיקון כללי", "אחר"];
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ background: "var(--card)", borderRadius: 20, width: "100%", maxWidth: 640, maxHeight: "85vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div><h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>היסטוריית טיפולים</h3><div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>רכב: {licensePlate}</div></div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-primary" style={{ fontSize: 13 }} onClick={() => setShowForm(!showForm)}>+ טיפול חדש</button>
            <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "var(--muted)" }}>×</button>
          </div>
        </div>
        {showForm && (
          <div style={{ padding: "16px 24px", background: "var(--surface-2)", borderBottom: "1px solid var(--line)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              <div className="field"><label>סוג טיפול *</label><select className="input" value={form.service_type} onChange={e => setForm({...form, service_type: e.target.value})}><option value="">בחר סוג</option>{serviceTypes.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
              <div className="field"><label>תאריך *</label><input className="input" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} /></div>
              <div className="field" style={{ gridColumn: "span 2" }}><label>הערות</label><input className="input" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="פרטים נוספים..." /></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-primary" onClick={addService} disabled={saving}>{saving ? "שומר..." : "שמור"}</button>
              <button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button>
            </div>
          </div>
        )}
        <div style={{ flex: 1, overflow: "auto", padding: "16px 24px" }}>
          {loading ? <div style={{ padding: 30, textAlign: "center" }}>טוען...</div> : services.length === 0 ? (
            <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="service" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין טיפולים עדיין</div></div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {services.map(s => (
                <div key={s.id} style={{ border: "1px solid var(--line)", borderRadius: 14, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span style={{ fontWeight: 800 }}>{s.service_type}</span>
                    <span style={{ fontSize: 13, color: "var(--muted)", marginRight: 8 }}>{s.date ? new Date(s.date).toLocaleDateString("he-IL") : "-"}</span>
                    {s.notes && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{s.notes}</div>}
                  </div>
                  <button className="btn btn-outline" style={{ fontSize: 12, padding: "3px 8px", color: "var(--red)" }} onClick={() => deleteService(s.id)}>מחק</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InventoryTab({ isWorker, workerName }: { isWorker: boolean; workerName: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("הכל");
  const [form, setForm] = useState({ item: "", quantity: "", category: "כללי", notes: "" });

  const categories = ["כללי", "כלי עבודה", "חומרי גלם", "ציוד בטיחות", "חשמל", "אינסטלציה", "רכב", "אחר"];

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("ngs_inventory").select("*").order("created_at", { ascending: false });
    setItems(data || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addItem() {
    if (!form.item) return;
    setSaving(true);
    const res = await supabase.from("ngs_inventory").insert({
      item: form.item,
      quantity: form.quantity,
      category: form.category,
      notes: form.notes,
      status: "חסר",
      added_by: workerName || "מנהל",
    });
    if (!check(res, "הפריט נוסף")) { setSaving(false); return; }
    setForm({ item: "", quantity: "", category: "כללי", notes: "" });
    setShowForm(false);
    await load();
    setSaving(false);
  }

  async function updateStatus(id: string, status: string) {
    check(await supabase.from("ngs_inventory").update({ status }).eq("id", id));
    await load();
  }

  async function deleteItem(id: string) {
    if (!confirm("למחוק?")) return;
    check(await supabase.from("ngs_inventory").delete().eq("id", id));
    await load();
  }

  const filtered = filter === "הכל" ? items : items.filter(i => i.status === filter);
  const missing = items.filter(i => i.status === "חסר").length;
  const ordered = items.filter(i => i.status === "הוזמן").length;
  const received = items.filter(i => i.status === "התקבל").length;

  const statusColor: Record<string, string> = {
    "חסר": "var(--red)", "הוזמן": "#f59e0b", "התקבל": "var(--green)"
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* כרטיסי סיכום */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
        {[
          { label: "פריטים חסרים", value: missing, color: "var(--red)", bg: "var(--tint-red)" },
          { label: "הוזמנו", value: ordered, color: "#d97706", bg: "var(--tint-amber)" },
          { label: "התקבלו", value: received, color: "var(--green)", bg: "var(--tint-green)" },
        ].map(s => (
          <div key={s.label} style={{ background: s.bg, borderRadius: 16, padding: "16px 20px", textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 13, color: s.color, marginTop: 4, fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="section-top">
          <div>
            <SectionTitle icon="inventory">ציוד חסר / רשימת קניות</SectionTitle>
            <div className="muted" style={{ marginTop: 4 }}>רשום כאן כל פריט שחסר — כולם רואים ויכולים לעדכן</div>
          </div>
          <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ הוסף פריט</button>
        </div>

        {showForm && (
          <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16, display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              <div className="field"><label>שם הפריט *</label><input className="input" value={form.item} onChange={e => setForm({...form, item: e.target.value})} placeholder="למשל: ברגים M6" autoFocus /></div>
              <div className="field"><label>כמות</label><input className="input" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} placeholder="למשל: 100 יח׳" /></div>
              <div className="field">
                <label>קטגוריה</label>
                <select className="input" value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
                  {categories.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="field" style={{ gridColumn: "span 3" }}><label>הערות</label><input className="input" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="פרטים נוספים, איפה נמצא, למה נחוץ..." /></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-primary" onClick={addItem} disabled={saving}>{saving ? "שומר..." : "הוסף לרשימה"}</button>
              <button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button>
            </div>
          </div>
        )}

        {/* סינון */}
        <div className="chips" style={{ marginBottom: 16 }}>
          {["הכל", "חסר", "הוזמן", "התקבל"].map(f => (
            <button key={f} className={`btn ${filter === f ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>

        {loading ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}>טוען...</div>
        : filtered.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="inventory" size={56} /></div>
            <div style={{ fontWeight: 700, marginTop: 8 }}>{filter === "חסר" ? "אין פריטים חסרים כרגע! " : "אין פריטים"}</div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {filtered.map(item => (
              <div key={item.id} style={{ border: `2px solid ${"color-mix(in srgb, " + (statusColor[item.status] || "var(--line)") + " 19%, transparent)"}`, borderRight: `4px solid ${statusColor[item.status] || "var(--line)"}`, borderRadius: 14, padding: 14, background: "var(--card)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
                    <span style={{ fontWeight: 800, fontSize: 15 }}>{item.item}</span>
                    {item.quantity && <span style={{ background: "var(--surface-3)", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>כמות: {item.quantity}</span>}
                    <span style={{ background: "var(--surface-3)", borderRadius: 999, padding: "2px 10px", fontSize: 12, color: "var(--muted)" }}>{item.category}</span>
                    <span style={{ background: `${"color-mix(in srgb, " + (statusColor[item.status]) + " 12%, transparent)"}`, color: statusColor[item.status], borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>{item.status}</span>
                  </div>
                  {item.notes && <div style={{ fontSize: 13, color: "var(--muted)" }}>{item.notes}</div>}
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginTop: 4 }}>נוסף ע"י: {item.added_by || "-"} · {new Date(item.created_at).toLocaleDateString("he-IL")}</div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <select value={item.status} onChange={e => updateStatus(item.id, e.target.value)}
                    style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "5px 8px", fontSize: 12, background: `${"color-mix(in srgb, " + (statusColor[item.status]) + " 6%, transparent)"}` }}>
                    <option value="חסר">חסר</option>
                    <option value="הוזמן">הוזמן</option>
                    <option value="התקבל">התקבל</option>
                  </select>
                  {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem(item.id)}>מחק</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TasksTab({ tasks, employees, isWorker, workerName, onRefresh }: { tasks: any[]; employees: any[]; isWorker: boolean; workerName: string; onRefresh: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", assigned_to: "all", priority: "רגילה", due_date: "" });
  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([]);
  const [assignMode, setAssignMode] = useState<"all" | "specific">("all");

  async function addTask() {
    if (!form.title) return;
    setSaving(true);
    const assignedTo = isWorker ? workerName : (assignMode === "all" ? "all" : selectedWorkers.join(","));
    const res = await supabase.from("ngs_tasks").insert({
      title: form.title,
      description: form.description,
      assigned_to: assignedTo,
      priority: form.priority,
      due_date: form.due_date || null,
      status: "פתוח",
      created_by: workerName || "מנהל",
    });
    if (!check(res, "המשימה נוצרה")) { setSaving(false); return; }
    setForm({ title: "", description: "", assigned_to: "all", priority: "רגילה", due_date: "" });
    setSelectedWorkers([]);
    setAssignMode("all");
    setShowForm(false);
    onRefresh();
    setSaving(false);
  }

  async function updateTaskStatus(id: string, status: string) {
    check(await supabase.from("ngs_tasks").update({ status }).eq("id", id));
    onRefresh();
  }

  async function deleteTask(id: string) {
    if (!confirm("למחוק את המשימה?")) return;
    check(await supabase.from("ngs_tasks").delete().eq("id", id));
    onRefresh();
  }

  const open = tasks.filter(t => t.status === "פתוח");
  const done = tasks.filter(t => t.status === "הושלם");
  const priorityColor: Record<string, string> = { "דחופה": "var(--red)", "גבוהה": "#f59e0b", "רגילה": "#3b82f6", "נמוכה": "var(--muted-2)" };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <div className="section-top">
          <div>
            <SectionTitle icon="tasks">{isWorker ? "המשימות שלי" : "משימות"}</SectionTitle>
            <div className="muted" style={{ marginTop: 4 }}>{isWorker ? "משימות שהוקצו לך + משימות שפתחת לעצמך" : "ניהול משימות לעובדים"}</div>
          </div>
          <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ {isWorker ? "משימה חדשה" : "משימה חדשה"}</button>
        </div>

        {showForm && (
          <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 20, marginBottom: 16, display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
              <div className="field"><label>כותרת משימה *</label><input className="input" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="תאר את המשימה..." /></div>
              {!isWorker && (
                <div className="field" style={{ gridColumn: "span 2" }}>
                  <label>שייך למי?</label>
                  <div style={{ display: "flex", gap: 8, marginBottom: 10, marginTop: 6 }}>
                    <button type="button" onClick={() => { setAssignMode("all"); setSelectedWorkers([]); }}
                      style={{ padding: "6px 16px", borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: "pointer", border: assignMode === "all" ? "2px solid #2563EB" : "1px solid var(--line)", background: assignMode === "all" ? "var(--tint-blue)" : "var(--surface-2)", color: assignMode === "all" ? "var(--blue-ink)" : "var(--text-3)" }}>
                      כל העובדים
                    </button>
                    <button type="button" onClick={() => setAssignMode("specific")}
                      style={{ padding: "6px 16px", borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: "pointer", border: assignMode === "specific" ? "2px solid #2563EB" : "1px solid var(--line)", background: assignMode === "specific" ? "var(--tint-blue)" : "var(--surface-2)", color: assignMode === "specific" ? "var(--blue-ink)" : "var(--text-3)" }}>
                      עובדים ספציפיים
                    </button>
                  </div>
                  {assignMode === "specific" && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {employees.filter(e => e.status === "פעיל").map(e => {
                        const selected = selectedWorkers.includes(e.name);
                        return (
                          <button key={e.id} type="button"
                            onClick={() => setSelectedWorkers(selected ? selectedWorkers.filter(n => n !== e.name) : [...selectedWorkers, e.name])}
                            style={{ padding: "6px 14px", borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: "pointer", border: selected ? "2px solid #3b82f6" : "1px solid var(--line)", background: selected ? "var(--tint-blue)" : "var(--surface-2)", color: selected ? "var(--blue-ink)" : "var(--text-3)" }}>
                            {selected ? "✓ " : ""}{e.name}
                          </button>
                        );
                      })}
                      {selectedWorkers.length === 0 && <div style={{ fontSize: 12, color: "var(--muted-2)", padding: "6px 0" }}>בחר עובד אחד או יותר</div>}
                    </div>
                  )}
                </div>
              )}
              <div className="field">
                <label>עדיפות</label>
                <select className="input" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
                  <option>דחופה</option><option>גבוהה</option><option>רגילה</option><option>נמוכה</option>
                </select>
              </div>
              <div className="field"><label>תאריך יעד</label><input className="input" type="date" value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} /></div>
              <div className="field" style={{ gridColumn: "span 2" }}><label>תיאור</label><textarea className="input" value={form.description} onChange={e => setForm({...form, description: e.target.value})} style={{ minHeight: 70, resize: "vertical" }} placeholder="פרטים נוספים..." /></div>
            </div>
            {isWorker && <div style={{ fontSize: 13, color: "var(--muted)", background: "var(--surface-3)", borderRadius: 10, padding: "8px 12px" }}>המשימה תיווצר על שמך — המנהל יוכל לראות אותה</div>}
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-primary" onClick={addTask} disabled={saving}>{saving ? "שומר..." : "צור משימה"}</button>
              <button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: "var(--text)" }}>פתוחות ({open.length})</div>
          {open.length === 0 ? (
            <div style={{ padding: 20, textAlign: "center", color: "var(--muted)", background: "var(--surface-2)", borderRadius: 12 }}>אין משימות פתוחות </div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {open.map(t => (
                <div key={t.id} style={{ borderRight: `4px solid ${priorityColor[t.priority] || "var(--line)"}`, borderRadius: 14, padding: 16, background: "var(--card)", border: `1px solid var(--line)`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 800, fontSize: 15 }}>{t.title}</span>
                      <span style={{ background: `${"color-mix(in srgb, " + (priorityColor[t.priority]) + " 12%, transparent)"}`, color: priorityColor[t.priority], borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>{t.priority}</span>
                      {t.assigned_to === "all" ? <span style={{ fontSize: 12, color: "var(--muted)" }}>כולם</span> : <span style={{ fontSize: 12, color: "var(--muted)" }}>{t.assigned_to?.split(",").map((s: string) => s.trim()).join(", ")}</span>}
                      {t.created_by && t.created_by !== "מנהל" && <span style={{ fontSize: 11, color: "var(--muted-2)" }}>נפתח ע"י: {t.created_by}</span>}
                    </div>
                    {t.description && <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 6 }}>{t.description}</div>}
                    {t.due_date && <div style={{ fontSize: 12, color: new Date(t.due_date) < new Date() ? "var(--red)" : "var(--muted)" }}>יעד: {new Date(t.due_date).toLocaleDateString("he-IL")}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button className="btn btn-primary" style={{ fontSize: 12, padding: "5px 14px" }} onClick={() => updateTaskStatus(t.id, "הושלם")}>סיימתי</button>
                    {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "5px 10px", color: "var(--red)" }} onClick={() => deleteTask(t.id)}>מחק</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {done.length > 0 && (
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: "var(--green)" }}>הושלמו ({done.length})</div>
            <div style={{ display: "grid", gap: 8 }}>
              {done.map(t => (
                <div key={t.id} style={{ border: "1px solid var(--tint-green)", borderRadius: 14, padding: 14, background: "var(--tint-green)", display: "flex", justifyContent: "space-between", alignItems: "center", opacity: 0.8 }}>
                  <div>
                    <span style={{ fontWeight: 700, textDecoration: "line-through", color: "var(--muted)" }}>{t.title}</span>
                    {t.assigned_to !== "all" && <span style={{ fontSize: 12, color: "var(--muted-2)", marginRight: 10 }}>{t.assigned_to}</span>}
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => updateTaskStatus(t.id, "פתוח")}>פתח מחדש</button>}
                    {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteTask(t.id)}>מחק</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NGSDashboard({ userProfile, userRole }: { userProfile?: any; userRole?: string }) {
  const isWorker = userRole === "ngs_worker";
  const workerName = userProfile?.full_name || "";

  const [tab, setTab] = useState(isWorker ? "worklogs" : "overview");
  // הרשאת תמחור (רק גל ונסים – נבדק גם במסד הנתונים)
  const [canPrice, setCanPrice] = useState(false);
  useEffect(() => { if (!isWorker) supabase.rpc("app_can_price").then(({ data }: any) => setCanPrice(!!data)); }, [isWorker]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [serviceCalls, setServiceCalls] = useState<any[]>([]);
  const [workLogs, setWorkLogs] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingVehicleId, setUploadingVehicleId] = useState<string | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<any>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  // כרטיס רכב (קילומטראז', אוריאה, נזקים, ליסינג)
  const [cardVehicle, setCardVehicle] = useState<{ v: any; tab: string } | null>(null);
  const [selectedWorkLog, setSelectedWorkLog] = useState<any>(null);
  const [editingWorkLog, setEditingWorkLog] = useState<any>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [selectedServiceCall, setSelectedServiceCall] = useState<any>(null);
  // עריכת קריאת שירות (מנהלים)
  const [editCall, setEditCall] = useState<any>(null);
  const [workLogFilter, setWorkLogFilter] = useState("לא טופל");
  // חיפוש ביומני עבודה
  const [wlSearch, setWlSearch] = useState("");
  const [wlClient, setWlClient] = useState("");
  const [wlDateFrom, setWlDateFrom] = useState("");
  const [wlDateTo, setWlDateTo] = useState("");
  // הסכמי שעות
  const [hourAgreements, setHourAgreements] = useState<any[]>([]);
  const [agreementForm, setAgreementForm] = useState({ client_name: "", station_name: "", approved_hours: "", notes: "" });
  const [editingAgreement, setEditingAgreement] = useState<any>(null);
  const [selectedAgreement, setSelectedAgreement] = useState<any>(null);
  const [serviceCallFilter, setServiceCallFilter] = useState("חדשה");
  const [vehicleForm, setVehicleForm] = useState({ license_plate: "", model: "", year: "", status: "פעיל", test_date: "", next_test_date: "", driver: "", notes: "" });
  const [employeeForm, setEmployeeForm] = useState({ name: "", phone: "", role: "", status: "פעיל" });
  const [clientForm, setClientForm] = useState({ name: "", phone: "", email: "", address: "", notes: "" });
  const [projectForm, setProjectForm] = useState({ client_name: "", name: "", status: "פעיל", start_date: "", end_date: "", description: "" });
  const [serviceCallForm, setServiceCallForm] = useState({ client_name: "", issue: "", urgency: "בינונית", status: "חדשה", assigned_to: "", location: "", description: "", notes: "", contact_name: "", contact_phone: "" });
  // טופס יומן חדש: תאריך של היום + הלקוח/האתר/התחנה מהיומן הקודם
  function emptyWorkLog() {
    const last = loadLastWorkLog();
    return { agreement_id: last.agreement_id || "", filled_by: isWorker ? workerName : (last.filled_by || ""), employee_name: isWorker ? workerName : "", workers: "", branch: last.branch || "", date: todayISO(), hours: "", project_name: last.project_name || "", client_notes: "", performa: "לא טופל", line1: "", line2: "", line3: "", line4: "", line5: "", line6: "", line7: "", line8: "", line9: "", line10: "" };
  }
  const [workLogForm, setWorkLogForm] = useState(emptyWorkLog);
  const [wlMonth, setWlMonth] = useState("");
  // תמונות שנבחרו בטופס פתיחה, לפני השמירה
  const [newCallPhotos, setNewCallPhotos] = useState<File[]>([]);
  const [newLogPhotos, setNewLogPhotos] = useState<File[]>([]);
  // אחרי שמירה: מעלה את התמונות ומצרף אותן לשורה החדשה
  async function attachPhotos(table: "ngs_service_calls" | "ngs_work_logs", id: string | undefined, files: File[]) {
    if (!id || !files.length) return;
    const urls = await uploadPhotos(supabase, table, id, files);
    if (urls.length) check(await supabase.from(table).update({ photos: urls }).eq("id", id));
  }
  // בטלפון החיפוש מקופל כברירת מחדל כדי שהיומנים יופיעו מיד
  const [showWlFilters, setShowWlFilters] = useState(() => typeof window === "undefined" || window.innerWidth > 640);

  async function load() {
    setLoading(true);
    const [v, e, c, p, s, w, t, inv, ha] = await Promise.all([
      supabase.from("ngs_vehicles").select("*").order("created_at", { ascending: false }),
      supabase.from("ngs_employees").select("*").order("name"),
      supabase.from("ngs_clients").select("*").order("name"),
      supabase.from("ngs_projects").select("*").order("created_at", { ascending: false }),
      supabase.from("ngs_service_calls").select("*").order("created_at", { ascending: false }),
      supabase.from("ngs_work_logs").select("*").order("serial_number", { ascending: false }),
      supabase.from("ngs_tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("ngs_inventory").select("*").order("created_at", { ascending: false }),
      supabase.from("ngs_hour_agreements").select("*").order("created_at", { ascending: true }),
    ]);
    const failed = [v, e, c, p, s, w, t, inv, ha].find((r: any) => r.error);
    if (failed) notify("שגיאה בטעינת הנתונים: " + failed.error!.message, "error");

    // סינון לפי עובד
    const allVehicles = v.data || [];
    const allWorkLogs = w.data || [];
    const allTasks = t.data || [];

    if (isWorker && workerName) {
      setVehicles(allVehicles.filter((v: any) => v.driver === workerName));
      setWorkLogs(allWorkLogs.filter((l: any) =>
        l.employee_name?.split(",").map((s: string) => s.trim()).some((n: string) => n === workerName) ||
        l.filled_by?.trim() === workerName?.trim() ||
        l.workers?.split(",").map((s: string) => s.trim()).some((n: string) => n === workerName)
      ));
      setTasks(allTasks.filter((t: any) => t.assigned_to === "all" || t.assigned_to?.split(",").map((s: string) => s.trim()).includes(workerName)));
    } else {
      setVehicles(allVehicles);
      setWorkLogs(allWorkLogs);
      setTasks(allTasks);
    }

    setEmployees(e.data || []); setClients(c.data || []);
    setProjects(p.data || []); setServiceCalls(s.data || []);
    setInventoryItems(inv.data || []);
    setHourAgreements(ha.data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function saveVehicle() {
    if (!vehicleForm.license_plate) return; setSaving(true);
    if (!check(await supabase.from("ngs_vehicles").insert({ ...vehicleForm, test_date: vehicleForm.test_date || null, next_test_date: vehicleForm.next_test_date || null }), "הרכב נשמר")) { setSaving(false); return; }
    setVehicleForm({ license_plate: "", model: "", year: "", status: "פעיל", test_date: "", next_test_date: "", driver: "", notes: "" });
    setShowForm(false); await load(); setSaving(false);
  }
  async function updateVehicle() {
    if (!editingVehicle) return; setSaving(true);
    if (!check(await supabase.from("ngs_vehicles").update({ license_plate: editingVehicle.license_plate, model: editingVehicle.model, year: editingVehicle.year, status: editingVehicle.status, test_date: editingVehicle.test_date || null, next_test_date: editingVehicle.next_test_date || null, notes: editingVehicle.notes, driver: editingVehicle.driver || null }).eq("id", editingVehicle.id), "הרכב עודכן")) { setSaving(false); return; }
    setEditingVehicle(null); await load(); setSaving(false);
  }
  async function uploadGarageDoc(vehicleId: string, file: File) {
    setUploadingVehicleId(vehicleId);
    const ext = file.name.split(".").pop();
    // תיקון: פעם נוצרו שני שמות קובץ שונים, אז הקישור שנשמר לא עבד
    const path = `garage-docs/${vehicleId}-${Date.now()}.${ext}`;
    const up = await supabase.storage.from("documents").upload(path, file, { upsert: true });
    if (check(up)) {
      const { data: u } = supabase.storage.from("documents").getPublicUrl(path);
      if (check(await supabase.from("ngs_vehicles").update({ garage_doc_url: u.publicUrl }).eq("id", vehicleId), "המסמך הועלה")) await load();
    }
    setUploadingVehicleId(null);
  }
  async function saveEmployee() {
    if (!employeeForm.name) return; setSaving(true);
    if (!check(await supabase.from("ngs_employees").insert(employeeForm), "העובד נשמר")) { setSaving(false); return; }
    setEmployeeForm({ name: "", phone: "", role: "", status: "פעיל" }); setShowForm(false); await load(); setSaving(false);
  }
  async function saveClient() {
    if (!clientForm.name) return; setSaving(true);
    if (!check(await supabase.from("ngs_clients").insert(clientForm), "הלקוח נשמר")) { setSaving(false); return; }
    setClientForm({ name: "", phone: "", email: "", address: "", notes: "" }); setShowForm(false); await load(); setSaving(false);
  }
  async function saveProject() {
    if (!projectForm.name) return; setSaving(true);
    if (!check(await supabase.from("ngs_projects").insert({ ...projectForm, start_date: projectForm.start_date || null, end_date: projectForm.end_date || null }), "הפרויקט נשמר")) { setSaving(false); return; }
    setProjectForm({ client_name: "", name: "", status: "פעיל", start_date: "", end_date: "", description: "" }); setShowForm(false); await load(); setSaving(false);
  }
  async function saveServiceCall() {
    if (!serviceCallForm.issue) return; setSaving(true);
    const scRes = await supabase.from("ngs_service_calls").insert(serviceCallForm).select("id").single();
    if (!check(scRes, "הקריאה נפתחה")) { setSaving(false); return; }
    await attachPhotos("ngs_service_calls", scRes.data?.id, newCallPhotos);
    setNewCallPhotos([]);
    // שליחת מייל התראה
    fetch("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "new_ngs_service_call",
        data: serviceCallForm
      })
    }).catch(() => {});
    setServiceCallForm({ client_name: "", issue: "", urgency: "בינונית", status: "חדשה", assigned_to: "", location: "", description: "", notes: "", contact_name: "", contact_phone: "" }); setShowForm(false); await load(); setSaving(false);
  }
  async function saveEditWorkLog() {
    if (!editingWorkLog) return;
    setSavingEdit(true);
    const res = await supabase.from("ngs_work_logs").update({
      branch: editingWorkLog.branch || "",
      project_name: editingWorkLog.project_name || "",
      agreement_id: editingWorkLog.agreement_id || null,
      date: editingWorkLog.date || null,
      hours: parseFloat(editingWorkLog.hours) || 0,
      client_notes: editingWorkLog.client_notes || "",
      line1: editingWorkLog.line1 || "",
      line2: editingWorkLog.line2 || "",
      line3: editingWorkLog.line3 || "",
      line4: editingWorkLog.line4 || "",
      line5: editingWorkLog.line5 || "",
      line6: editingWorkLog.line6 || "",
      line7: editingWorkLog.line7 || "",
      line8: editingWorkLog.line8 || "",
      line9: editingWorkLog.line9 || "",
      line10: editingWorkLog.line10 || "",
    }).eq("id", editingWorkLog.id);
    if (!check(res, "היומן עודכן")) { setSavingEdit(false); return; }
    setEditingWorkLog(null);
    await load();
    setSavingEdit(false);
  }

  async function saveWorkLog() {
    if (!workLogForm.employee_name && !workLogForm.filled_by) return; setSaving(true);
    const wlRes = await supabase.from("ngs_work_logs").insert({ ...workLogForm, date: workLogForm.date || null, agreement_id: workLogForm.agreement_id || null, hours: parseFloat(workLogForm.hours) || 0 }).select("id").single();
    if (!check(wlRes, "היומן נשמר")) { setSaving(false); return; }
    await attachPhotos("ngs_work_logs", wlRes.data?.id, newLogPhotos);
    setNewLogPhotos([]);
    saveLastWorkLog({ project_name: workLogForm.project_name, branch: workLogForm.branch, agreement_id: workLogForm.agreement_id, filled_by: workLogForm.filled_by });
    setWorkLogForm(emptyWorkLog());
    setShowForm(false); await load(); setSaving(false);
  }
  async function saveEditedCall() {
    if (!editCall?.issue?.trim()) { notify("חסר נושא לקריאה", "error"); return; }
    const patch = { client_name: editCall.client_name || null, issue: editCall.issue.trim(), urgency: editCall.urgency, assigned_to: editCall.assigned_to || null, location: editCall.location || null, contact_name: editCall.contact_name || null, contact_phone: editCall.contact_phone || null, description: editCall.description || null };
    setSaving(true);
    const ok = check(await supabase.from("ngs_service_calls").update(patch).eq("id", editCall.id), "הקריאה עודכנה");
    setSaving(false);
    if (!ok) return;
    setSelectedServiceCall({ ...selectedServiceCall, ...patch }); setEditCall(null); await load();
  }
  async function updateServiceCallStatus(id: string, status: string, completedBy?: string) {
    const updateData: any = { status };
    if (status === "הושלם" && completedBy) updateData.completed_by = completedBy;
    if (!check(await supabase.from("ngs_service_calls").update(updateData).eq("id", id))) return;
    if (status === "הושלם") {
      const { data: ngsCall } = await supabase.from("ngs_service_calls").select("source_request_id").eq("id", id).single();
      if (ngsCall?.source_request_id) {
        await supabase.from("service_requests").update({ status: "הושלם" }).eq("id", ngsCall.source_request_id);
      }
    }
    await load();
  }
  async function deleteItem(table: string, id: string) {
    if (!confirm("למחוק?")) return;
    if (check(await supabase.from(table).delete().eq("id", id), "נמחק")) await load();
  }

  async function saveAgreement() {
    if (!agreementForm.client_name || !agreementForm.station_name || !agreementForm.approved_hours) {
      alert("יש למלא לקוח, שם תחנה ושעות מאושרות");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("ngs_hour_agreements").insert({
      client_name: agreementForm.client_name,
      station_name: agreementForm.station_name,
      approved_hours: parseFloat(agreementForm.approved_hours) || 0,
      notes: agreementForm.notes,
    });
    if (error) {
      alert("שגיאה בשמירת ההסכם: " + error.message);
      setSaving(false);
      return;
    }
    setAgreementForm({ client_name: "", station_name: "", approved_hours: "", notes: "" });
    setShowForm(false); await load(); setSaving(false);
  }
  async function updateAgreement() {
    if (!editingAgreement) return;
    setSaving(true);
    const { error } = await supabase.from("ngs_hour_agreements").update({
      client_name: editingAgreement.client_name,
      station_name: editingAgreement.station_name,
      approved_hours: parseFloat(editingAgreement.approved_hours) || 0,
      notes: editingAgreement.notes || "",
    }).eq("id", editingAgreement.id);
    if (error) {
      alert("שגיאה בעדכון ההסכם: " + error.message);
      setSaving(false);
      return;
    }
    setEditingAgreement(null); await load(); setSaving(false);
  }
  // חישוב ניצול שעות להסכם: סכום שעות כל היומנים ששויכו אליו
  function agreementUsage(a: any) {
    const logs = workLogs.filter((w: any) => w.agreement_id === a.id);
    const used = logs.reduce((sum: number, w: any) => sum + (parseFloat(w.hours) || 0), 0);
    const approved = parseFloat(a.approved_hours) || 0;
    return { logs, used, approved, remaining: approved - used, pct: approved > 0 ? (used / approved) * 100 : 0 };
  }

  const tabs = isWorker ? [
    { key: "overview", label: "סקירה" },
    { key: "worklogs", label: "יומני עבודה" },
    { key: "service", label: "קריאות שירות" },
    { key: "vehicles", label: "הרכב שלי" },
    { key: "tasks", label: "המשימות שלי" },
    { key: "inventory", label: "ציוד חסר" },
  ] : [
    { key: "overview", label: "סקירה" },
    { key: "vehicles", label: "רכבים" },
    { key: "employees", label: "עובדים" },
    { key: "clients", label: "לקוחות" },
    { key: "projects", label: "פרויקטים" },
    { key: "service", label: "קריאות שירות" },
    { key: "worklogs", label: "יומני עבודה" },
    { key: "billing", label: "לחיוב" },
    { key: "hours", label: "הסכמי שעות" },
    { key: "pricelist", label: "מחירון" },
    ...(canPrice ? [{ key: "quotes", label: "הצעות מחיר" }] : []),
    { key: "tasks", label: "משימות" },
    { key: "inventory", label: "ציוד חסר" },
  ];
  // רכבים שהטסט שלהם בעוד 30 יום או פחות (או שכבר עבר)
  const testsSoon = vehicles
    .map(v => ({ v, days: daysUntil(v.next_test_date) }))
    .filter(x => x.days !== null && (x.days as number) <= 30)
    .sort((a, b) => (a.days as number) - (b.days as number));
  // הסכמי שעות שניצלו 80% ומעלה
  const agreementsNearLimit = hourAgreements.map(a => ({ a, u: agreementUsage(a) })).filter(x => x.u.approved > 0 && x.u.pct >= 80).sort((x, y) => y.u.pct - x.u.pct);
  const openServiceCalls = serviceCalls.filter(s => s.status !== "הושלם");
  const activeProjects = projects.filter(p => p.status === "פעיל");

  // חיפוש וסינון יומני עבודה
  const wlHasFilters = !!(wlSearch.trim() || wlClient || wlDateFrom || wlDateTo);
  const openWorkLogs = workLogs.filter(w => !isLogHandled(w)).length;
  const filteredWorkLogs = workLogs.filter(w => {
    // סטטוס פרפורמה: רק למנהל
    if (!isWorker) {
      if (workLogFilter === "לא טופל" && isLogHandled(w)) return false;
      if (workLogFilter === PRICED_STATUS && w.performa !== PRICED_STATUS) return false;
      if (workLogFilter === "יצאה פרפורמה" && w.performa !== "יצאה פרפורמה") return false;
    }
    // לקוח
    if (wlClient && w.project_name !== wlClient) return false;
    // טווח תאריכים (date הוא בפורמט YYYY-MM-DD, אז השוואת מחרוזות עובדת)
    if (wlDateFrom && (!w.date || w.date < wlDateFrom)) return false;
    if (wlDateTo && (!w.date || w.date > wlDateTo)) return false;
    // טקסט חופשי: מיקום / לקוח / מספר יומן / ממלא
    const q = wlSearch.trim().toLowerCase();
    if (q) {
      const haystack = [w.branch, w.project_name, w.filled_by, formatSerial(w.serial_number)]
        .filter(Boolean).join(" ").toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <Toaster />
      {cardVehicle && <VehicleCardModal vehicle={cardVehicle.v} initialTab={cardVehicle.tab} isAdmin={!isWorker} reporterName={workerName || "מנהל"} onClose={() => setCardVehicle(null)} onOpenServices={() => setSelectedVehicle(cardVehicle.v)} onSaved={load} />}
      {selectedVehicle && <VehicleServicesModal vehicleId={selectedVehicle.id} licensePlate={selectedVehicle.license_plate} onClose={() => setSelectedVehicle(null)} />}

      {selectedServiceCall && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "var(--card)", borderRadius: 24, width: "100%", maxWidth: 540, maxHeight: "85vh", overflow: "auto" }}>
            <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>{selectedServiceCall.issue}</h3>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{selectedServiceCall.client_name || "-"}</div>
              </div>
              <button onClick={() => { setSelectedServiceCall(null); setEditCall(null); }} style={{ background: "none", border: "none", fontSize: 24, cursor: "pointer", color: "var(--muted)" }}>×</button>
            </div>
            {editCall ? (
              <div style={{ padding: "20px 24px", display: "grid", gap: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
                  <div className="field"><label>לקוח</label><select className="input" value={editCall.client_name || ""} onChange={e => setEditCall({ ...editCall, client_name: e.target.value })}><option value="">בחר לקוח</option>{clients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}{editCall.client_name && !clients.some(c => c.name === editCall.client_name) && <option value={editCall.client_name}>{editCall.client_name}</option>}</select></div>
                  <div className="field"><label>נושא *</label><input className="input" value={editCall.issue || ""} onChange={e => setEditCall({ ...editCall, issue: e.target.value })} /></div>
                  <div className="field"><label>דחיפות</label><select className="input" value={editCall.urgency || "בינונית"} onChange={e => setEditCall({ ...editCall, urgency: e.target.value })}><option>נמוכה</option><option>בינונית</option><option>גבוהה</option><option>דחוף מאוד</option></select></div>
                  <div className="field"><label>אחראי</label><select className="input" value={editCall.assigned_to || ""} onChange={e => setEditCall({ ...editCall, assigned_to: e.target.value })}><option value="">בחר עובד</option>{employees.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}{editCall.assigned_to && !employees.some(e => e.name === editCall.assigned_to) && <option value={editCall.assigned_to}>{editCall.assigned_to}</option>}</select></div>
                  <div className="field"><label>מיקום</label><input className="input" value={editCall.location || ""} onChange={e => setEditCall({ ...editCall, location: e.target.value })} placeholder="כתובת / אתר..." /></div>
                  <div className="field"><label>איש קשר</label><input className="input" value={editCall.contact_name || ""} onChange={e => setEditCall({ ...editCall, contact_name: e.target.value })} /></div>
                  <div className="field"><label>טלפון איש קשר</label><input className="input" type="tel" value={editCall.contact_phone || ""} onChange={e => setEditCall({ ...editCall, contact_phone: e.target.value })} /></div>
                </div>
                <div className="field"><label>תיאור</label><textarea className="input" value={editCall.description || ""} onChange={e => setEditCall({ ...editCall, description: e.target.value })} style={{ minHeight: 90, resize: "vertical" }} /></div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="btn btn-primary" style={{ flex: 1 }} disabled={saving} onClick={saveEditedCall}>{saving ? "שומר..." : "שמור שינויים"}</button>
                  <button className="btn btn-outline" onClick={() => setEditCall(null)}>ביטול</button>
                </div>
              </div>
            ) : (
            <div style={{ padding: "20px 24px", display: "grid", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 4 }}>סטטוס</div>
                  <Badge value={selectedServiceCall.status} />
                </div>
                <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 4 }}>דחיפות</div>
                  <Badge value={selectedServiceCall.urgency} />
                </div>
                <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 4 }}>אחראי</div>
                  <div style={{ fontWeight: 700 }}>{selectedServiceCall.assigned_to || "-"}</div>
                </div>
                <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 4 }}>תאריך פתיחה</div>
                  <div style={{ fontWeight: 700 }}>{selectedServiceCall.created_at ? new Date(selectedServiceCall.created_at).toLocaleDateString("he-IL") : "-"}</div>
                </div>
                {selectedServiceCall.location && (
                  <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14, gridColumn: "span 2" }}>
                    <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 4 }}>מיקום</div>
                    <div style={{ fontWeight: 700 }}>{selectedServiceCall.location}</div>
                  </div>
                )}
                {selectedServiceCall.contact_name && (
                  <div style={{ background: "var(--tint-blue)", borderRadius: 12, padding: 14, gridColumn: "span 2", border: "1px solid var(--tint-blue-line)" }}>
                    <div style={{ fontSize: 11, color: "var(--blue-ink)", marginBottom: 8, fontWeight: 700 }}>איש קשר</div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{selectedServiceCall.contact_name}</div>
                      {selectedServiceCall.contact_phone && (
                        <a href={`tel:${selectedServiceCall.contact_phone}`} className="btn btn-primary" style={{ fontSize: 13, padding: "6px 16px", textDecoration: "none" }}>
                          <Icon name="phone" size={16} />{selectedServiceCall.contact_phone}
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {selectedServiceCall.completed_by && (
                  <div style={{ background: "var(--tint-green)", borderRadius: 12, padding: 14, gridColumn: "span 2" }}>
                    <div style={{ fontSize: 11, color: "var(--green-ink)", marginBottom: 4 }}>טופל ע"י</div>
                    <div style={{ fontWeight: 700, color: "var(--green-ink)" }}>{selectedServiceCall.completed_by}</div>
                  </div>
                )}
              </div>
              <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                <PhotoStrip supabase={supabase} table="ngs_service_calls" row={selectedServiceCall} onChange={photos => { setSelectedServiceCall({ ...selectedServiceCall, photos }); setServiceCalls(list => list.map(x => x.id === selectedServiceCall.id ? { ...x, photos } : x)); }} />
              </div>
              {(selectedServiceCall.description || selectedServiceCall.notes) && (
                <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 11, color: "var(--muted-2)", marginBottom: 8 }}>תיאור / הערות</div>
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>{selectedServiceCall.description || selectedServiceCall.notes}</div>
                </div>
              )}
              <div style={{ display: "flex", gap: 10 }}>
                {!isWorker && (
                  <select value={selectedServiceCall.status} onChange={async e => { await updateServiceCallStatus(selectedServiceCall.id, e.target.value); setSelectedServiceCall({...selectedServiceCall, status: e.target.value}); }} style={{ flex: 1, border: "1px solid var(--line)", borderRadius: 10, padding: "8px 12px", fontSize: 14 }}>
                    <option>חדשה</option><option>בטיפול</option><option>הושלם</option>
                  </select>
                )}
                {!isWorker && <button className="btn btn-outline" onClick={() => setEditCall({ ...selectedServiceCall, description: selectedServiceCall.description || selectedServiceCall.notes || "" })}>ערוך</button>}
                <button className="btn btn-outline" onClick={() => setSelectedServiceCall(null)}>סגור</button>
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {editingWorkLog && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "var(--card)", borderRadius: 20, width: "100%", maxWidth: 660, maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>עריכת יומן #{formatSerial(editingWorkLog.serial_number)}</h3>
              <button onClick={() => setEditingWorkLog(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 24, color: "var(--muted)" }}>×</button>
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: "20px 24px", display: "grid", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field">
                  <label>לקוח</label>
                  <select className="input" value={editingWorkLog.project_name || ""} onChange={e => setEditingWorkLog({...editingWorkLog, project_name: e.target.value, agreement_id: ""})}>
                    <option value="">בחר לקוח</option>
                    {clients.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                    <option value="אחר">אחר</option>
                  </select>
                </div>
                <div className="field"><label>סניף / אתר</label><input className="input" value={editingWorkLog.branch || ""} onChange={e => setEditingWorkLog({...editingWorkLog, branch: e.target.value})} /></div>
                <div className="field"><label>תאריך</label><input className="input" type="date" value={editingWorkLog.date || ""} onChange={e => setEditingWorkLog({...editingWorkLog, date: e.target.value})} /></div>
                {hourAgreements.some((a: any) => a.client_name === editingWorkLog.project_name) && (
                  <div className="field">
                    <label>תחנה / הסכם שעות</label>
                    <select className="input" value={editingWorkLog.agreement_id || ""} onChange={e => setEditingWorkLog({...editingWorkLog, agreement_id: e.target.value})}>
                      <option value="">ללא שיוך</option>
                      {hourAgreements.filter((a: any) => a.client_name === editingWorkLog.project_name).map((a: any) => <option key={a.id} value={a.id}>{a.station_name}</option>)}
                    </select>
                  </div>
                )}
                <div className="field"><label>שעות עבודה</label><input className="input" type="number" value={editingWorkLog.hours || ""} onChange={e => setEditingWorkLog({...editingWorkLog, hours: e.target.value})} step="0.5" /></div>
              </div>
              <div className="field"><label>הערות ללקוח</label><textarea className="input" value={editingWorkLog.client_notes || ""} onChange={e => setEditingWorkLog({...editingWorkLog, client_notes: e.target.value})} style={{ minHeight: 70, resize: "vertical" }} /></div>
              <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-3)" }}>פירוט העבודה:</div>
              <div style={{ display: "grid", gap: 8 }}>
                {([1,2,3,4,5,6,7,8,9,10] as number[]).map(n => (
                  <div key={n} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 13, color: "var(--muted-2)", fontWeight: 700, minWidth: 24 }}>{n}.</span>
                    <input className="input" style={{ flex: 1 }} value={(editingWorkLog as any)[`line${n}`] || ""} onChange={e => setEditingWorkLog({...editingWorkLog, [`line${n}`]: e.target.value})} placeholder={`שורה ${n}...`} />
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: "14px 24px", borderTop: "1px solid var(--surface-3)", display: "flex", gap: 10 }}>
              <button className="btn btn-primary" onClick={saveEditWorkLog} disabled={savingEdit}>{savingEdit ? "שומר..." : "שמור שינויים"}</button>
              <button className="btn btn-outline" onClick={() => setEditingWorkLog(null)}>ביטול</button>
            </div>
          </div>
        </div>
      )}

      {selectedWorkLog && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "var(--card)", borderRadius: 20, width: "100%", maxWidth: 760, maxHeight: "88vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 22, fontWeight: 900 }}>#{formatSerial(selectedWorkLog.serial_number)} · {selectedWorkLog.date ? new Date(selectedWorkLog.date).toLocaleDateString("he-IL") : "-"}</div>
                <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
                  {selectedWorkLog.branch && <span>{selectedWorkLog.branch} · </span>}
                  {selectedWorkLog.project_name && <span>{selectedWorkLog.project_name} · </span>}
                  {selectedWorkLog.filled_by && <span>ממלא: {selectedWorkLog.filled_by}</span>}
                </div>
              </div>
              <button onClick={() => setSelectedWorkLog(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 24, color: "var(--muted)" }}>×</button>
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: "20px 24px" }}>
              {selectedWorkLog.client_notes && (
                <div style={{ marginBottom: 16, padding: 12, background: "var(--tint-amber)", borderRadius: 12, border: "1px solid #fde68a" }}>
                  <div style={{ fontSize: 11, color: "var(--amber-ink)", fontWeight: 700, marginBottom: 4 }}>הערות ללקוח</div>
                  <div style={{ fontSize: 14, color: "var(--amber-ink)" }}>{selectedWorkLog.client_notes}</div>
                </div>
              )}
              <div style={{ marginBottom: 16, background: "var(--surface-2)", borderRadius: 12, padding: 14 }}>
                <PhotoStrip supabase={supabase} table="ngs_work_logs" row={selectedWorkLog}
                  canEdit={!isWorker || selectedWorkLog.filled_by === workerName || selectedWorkLog.employee_name?.includes(workerName)}
                  onChange={photos => { setSelectedWorkLog({ ...selectedWorkLog, photos }); setWorkLogs(list => list.map(x => x.id === selectedWorkLog.id ? { ...x, photos } : x)); }} />
              </div>
              <div style={{ fontWeight: 700, marginBottom: 12 }}>פירוט העבודה:</div>
              <div style={{ display: "grid", gap: 6 }}>
                {[1,2,3,4,5,6,7,8,9,10].map(n => {
                  const line = selectedWorkLog[`line${n}`];
                  if (!line) return null;
                  return <div key={n} style={{ display: "flex", gap: 10, padding: "8px 12px", background: "var(--surface-2)", borderRadius: 10 }}><span style={{ color: "var(--muted-2)", fontWeight: 700, minWidth: 22 }}>{n}.</span><span style={{ fontSize: 14 }}>{line}</span></div>;
                })}
              </div>
              {!isWorker && (
                <WorkLogPricing key={selectedWorkLog.id} supabase={supabase} workLog={selectedWorkLog} canPrice={canPrice} userName={workerName} title={`#${formatSerial(selectedWorkLog.serial_number)}`}
                  onChanged={patch => { setSelectedWorkLog({ ...selectedWorkLog, ...patch }); setWorkLogs(list => list.map(x => x.id === selectedWorkLog.id ? { ...x, ...patch } : x)); }} />
              )}
            </div>
            <div style={{ padding: "14px 24px", borderTop: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ background: perfStyle(selectedWorkLog.performa).bg, color: perfStyle(selectedWorkLog.performa).fg, borderRadius: 999, padding: "4px 16px", fontSize: 13, fontWeight: 700 }}>
                {perfStyle(selectedWorkLog.performa).label}
              </span>
              <button className="btn btn-outline" onClick={() => setSelectedWorkLog(null)}>סגור</button>
            </div>
          </div>
        </div>
      )}

      <div className="card ngs-hero" style={{ color: "#fff", border: "none" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 13, color: "#DBEAFE", marginBottom: 4 }}>מחלקת חברה</div>
            <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>נ.ג.ש מור הנדסה</h2>
            <div style={{ color: "#DBEAFE", marginTop: 4, fontSize: 14 }}>ניהול רכבים, עובדים, לקוחות ופרויקטים</div>
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            <div style={{ textAlign: "center" }}><div style={{ fontSize: 24, fontWeight: 900, color: "#fff" }}>{employees.filter(e => e.status === "פעיל").length}</div><div style={{ fontSize: 12, color: "#DBEAFE" }}>עובדים</div></div>
            <div style={{ textAlign: "center" }}><div style={{ fontSize: 24, fontWeight: 900, color: "#fff" }}>{vehicles.length}</div><div style={{ fontSize: 12, color: "#DBEAFE" }}>רכבים</div></div>
            <div style={{ textAlign: "center" }}><div style={{ fontSize: 24, fontWeight: 900, color: openServiceCalls.length > 0 ? "#FECACA" : "#BBF7D0" }}>{openServiceCalls.length}</div><div style={{ fontSize: 12, color: "#DBEAFE" }}>קריאות פתוחות</div></div>
            <div style={{ textAlign: "center" }}><div style={{ fontSize: 24, fontWeight: 900, color: openWorkLogs > 0 ? "#FDE68A" : "#BBF7D0" }}>{openWorkLogs}</div><div style={{ fontSize: 12, color: "#DBEAFE" }}>יומנים לא מטופלים</div></div>
          </div>
        </div>
      </div>

      {isWorker && <VehicleReminders vehicles={vehicles} onOpen={(v, t) => setCardVehicle({ v, tab: t })} />}

      <div className="tab-bar">
        {tabs.map(t => {
          const sc = SECTION[t.key] || SECTION.overview;
          const on = tab === t.key;
          return (
            <button key={t.key} className={`tab-btn ngs-tab ${on ? "active" : ""}`} style={on ? { background: sc.solid, borderColor: sc.solid, color: "#fff" } : undefined} onClick={(ev) => { setTab(t.key); setShowForm(false); ev.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}>
              <span className="ngs-tab-ic" style={on ? { background: "rgba(255,255,255,0.2)", color: "#fff" } : { background: sc.bg, color: sc.c }}><Icon name={t.key} size={16} /></span>{t.label}
            </button>
          );
        })}
      </div>

      {loading && <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>טוען...</div>}

      {!loading && tab === "overview" && !isWorker && (
        <div style={{ display: "grid", gap: 16 }}>

          {/* 4 כרטיסים גדולים וברורים */}
          <div className="ov-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>

            {/* קריאות שירות */}
            <button className="ov-card" onClick={() => setTab("service")} style={{ background: "var(--card)", border: `2px solid ${openServiceCalls.filter(s => s.urgency === "דחוף מאוד").length > 0 ? "var(--red)" : "var(--line)"}`, borderRadius: 18, padding: "20px 16px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><IconChip name="service" size={52} /></div>
              <div style={{ fontSize: 32, fontWeight: 900, color: openServiceCalls.length > 0 ? "var(--red)" : "var(--green)" }}>{openServiceCalls.length}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>קריאות שירות</div>
              <div style={{ fontSize: 12, color: "var(--muted-2)", marginTop: 2 }}>פתוחות</div>
            </button>

            {/* יומני עבודה */}
            <button className="ov-card" onClick={() => setTab("worklogs")} style={{ background: "var(--card)", border: "2px solid var(--line)", borderRadius: 18, padding: "20px 16px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><IconChip name="worklogs" size={52} /></div>
              <div style={{ fontSize: 32, fontWeight: 900, color: "var(--text)" }}>{openWorkLogs}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>יומני עבודה</div>
              <div style={{ fontSize: 12, color: "var(--muted-2)", marginTop: 2 }}>לא טופלו</div>
            </button>

            {/* משימות */}
            <button className="ov-card" onClick={() => setTab("tasks")} style={{ background: "var(--card)", border: `2px solid ${tasks.filter(t => t.status === "פתוח").length > 0 ? "#f59e0b" : "var(--line)"}`, borderRadius: 18, padding: "20px 16px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><IconChip name="tasks" size={52} /></div>
              <div style={{ fontSize: 32, fontWeight: 900, color: tasks.filter(t => t.status === "פתוח").length > 0 ? "#d97706" : "var(--green)" }}>{tasks.filter(t => t.status === "פתוח").length}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>משימות</div>
              <div style={{ fontSize: 12, color: "var(--muted-2)", marginTop: 2 }}>פתוחות</div>
            </button>

            {/* ציוד חסר */}
            <button className="ov-card" onClick={() => setTab("inventory")} style={{ background: "var(--card)", border: `2px solid ${inventoryItems.filter((i: any) => i.status === "חסר").length > 0 ? "#a855f7" : "var(--line)"}`, borderRadius: 18, padding: "20px 16px", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><IconChip name="inventory" size={52} /></div>
              <div style={{ fontSize: 32, fontWeight: 900, color: "#7c3aed" }}>{inventoryItems.filter((i: any) => i.status === "חסר").length}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>ציוד חסר</div>
              <div style={{ fontSize: 12, color: "var(--muted-2)", marginTop: 2 }}>למחסן</div>
            </button>
          </div>

          {/* טסטים קרובים */}
          {testsSoon.length > 0 && (
            <div style={{ background: "var(--tint-blue)", borderRadius: 18, padding: 18, border: "1px solid var(--tint-blue-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: "var(--sky-ink)", marginBottom: 12 }}><IconChip name="vehicles" size={34} />טסטים קרובים</div>
              <div style={{ display: "grid", gap: 8 }}>
                {testsSoon.slice(0, 5).map(({ v, days }) => (
                  <button key={v.id} onClick={() => setTab("vehicles")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "var(--card)", border: "none", borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "right" }}>
                    <span><span style={{ fontWeight: 800, fontSize: 15 }}>{v.license_plate}</span><span style={{ color: "var(--text-3)", fontSize: 14 }}>{v.driver ? ` · ${v.driver}` : ""}</span></span>
                    <span style={{ fontWeight: 700, fontSize: 14, color: (days as number) < 0 ? "var(--red-ink)" : (days as number) <= 7 ? "var(--amber-ink)" : "var(--sky-ink)", background: (days as number) < 0 ? "var(--tint-red)" : (days as number) <= 7 ? "var(--tint-amber)" : "var(--tint-blue)", borderRadius: 999, padding: "4px 12px", whiteSpace: "nowrap" }}>
                      {(days as number) < 0 ? `עבר לפני ${-(days as number)} ימים` : days === 0 ? "היום!" : `בעוד ${days} ימים`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* הסכמי שעות שמתקרבים לסוף */}
          {agreementsNearLimit.length > 0 && (
            <div style={{ background: "var(--tint-teal)", borderRadius: 18, padding: 18, border: "1px solid var(--tint-teal-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: "var(--teal-ink)", marginBottom: 12 }}><IconChip name="hours" size={34} />הסכמי שעות שמתקרבים לסוף</div>
              <div style={{ display: "grid", gap: 8 }}>
                {agreementsNearLimit.slice(0, 5).map(({ a, u }) => (
                  <button key={a.id} onClick={() => setTab("hours")} style={{ background: "var(--card)", border: "none", borderRadius: 12, padding: "12px 14px", cursor: "pointer", fontFamily: "inherit", textAlign: "right", display: "grid", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontWeight: 800, fontSize: 15 }}>{a.station_name} <span style={{ fontWeight: 500, color: "var(--text-3)" }}>· {a.client_name}</span></span>
                      <span style={{ fontWeight: 700, fontSize: 14, color: u.pct >= 100 ? "var(--red-ink)" : "var(--amber-ink)" }}>{u.remaining < 0 ? `חריגה ${Math.round(-u.remaining * 10) / 10}` : `נותרו ${Math.round(u.remaining * 10) / 10}`} שעות</span>
                    </div>
                    <div style={{ height: 8, background: "var(--tint-teal)", borderRadius: 999, overflow: "hidden" }}><div style={{ width: `${Math.min(u.pct, 100)}%`, height: "100%", background: u.pct >= 100 ? "var(--red)" : "#F59E0B" }} /></div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* קריאות דחופות */}
          {openServiceCalls.filter(s => s.urgency === "דחוף מאוד" || s.urgency === "גבוהה").length > 0 && (
            <div style={{ background: "var(--tint-red)", borderRadius: 20, padding: 18, border: "2px solid var(--tint-red-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: "var(--red-ink)", marginBottom: 14 }}><IconChip name="alert" section="service" size={34} />דורש טיפול מיידי</div>
              {openServiceCalls.filter(s => s.urgency === "דחוף מאוד" || s.urgency === "גבוהה").slice(0, 3).map(s => (
                <div key={s.id} onClick={() => setSelectedServiceCall(s)} style={{ background: "var(--card)", borderRadius: 14, padding: "14px 16px", marginBottom: 10, cursor: "pointer", borderRight: "5px solid var(--red)" }}>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{s.issue}</div>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{s.client_name || "-"} {s.location ? `· ${s.location}` : ""}</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <Badge value={s.urgency} />
                    {s.assigned_to && <span style={{ fontSize: 12, color: "var(--text-3)", background: "var(--surface-3)", borderRadius: 999, padding: "2px 10px" }}>{s.assigned_to}</span>}
                    {s.contact_phone && (
                      <a href={`tel:${s.contact_phone}`} onClick={e => e.stopPropagation()} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "var(--tint-green)", color: "var(--green)", borderRadius: 999, padding: "4px 12px", fontSize: 13, fontWeight: 700, textDecoration: "none" }}><Icon name="phone" size={14} />{s.contact_phone}</a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* פעולות מהירות */}
          <div style={{ background: "var(--card)", borderRadius: 20, padding: 18, border: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 800, color: "var(--text)", marginBottom: 14 }}><Icon name="bolt" size={18} />פעולה מהירה</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
              <button className="btn btn-primary" style={{ height: 56, fontSize: 15, borderRadius: 16 }} onClick={() => { setTab("service"); setShowForm(true); }}>+ קריאת שירות</button>
              <button className="btn" style={{ height: 56, fontSize: 15, borderRadius: 16, background: SECTION.hours.solid, color: "#fff" }} onClick={() => { setTab("worklogs"); setShowForm(true); }}>+ יומן עבודה</button>
              <button className="btn" style={{ height: 56, fontSize: 15, borderRadius: 16, background: SECTION.tasks.bg, color: SECTION.tasks.c }} onClick={() => { setTab("tasks"); }}>+ משימה</button>
              <button className="btn" style={{ height: 56, fontSize: 15, borderRadius: 16, background: SECTION.employees.bg, color: SECTION.employees.c }} onClick={() => setTab("employees")}><Icon name="employees" size={18} />עובדים</button>
            </div>
          </div>

          {/* רשימת עובדים */}
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <SectionTitle icon="employees">הצוות שלי</SectionTitle>
              <button className="btn btn-outline" style={{ fontSize: 13 }} onClick={() => setTab("employees")}>הכל</button>
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              {employees.filter(e => e.status === "פעיל").slice(0, 5).map(e => {
                const empCalls = openServiceCalls.filter(s => s.assigned_to === e.name).length;
                const empLogs = workLogs.filter(w => w.employee_name?.includes(e.name) || w.filled_by === e.name).length;
                return (
                  <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", background: "var(--surface-2)", borderRadius: 14 }}>
                    <div style={{ width: 44, height: 44, borderRadius: "50%", background: SECTION.employees.bg, color: SECTION.employees.c, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 800, flexShrink: 0 }}>{e.name?.[0]}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{e.name}</div>
                      <div style={{ fontSize: 12, color: "var(--muted-2)" }}>{e.role || "עובד"} {e.phone ? <>· <span dir="ltr" style={{ whiteSpace: "nowrap" }}>{e.phone}</span></> : ""}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      {empCalls > 0 && <span style={{ background: "var(--tint-red)", color: "var(--red)", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>{empCalls} קריאות</span>}
                      {empLogs > 0 && <span style={{ background: "var(--surface-3)", color: "var(--text-3)", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>{empLogs} יומנים</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === "overview" && isWorker && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* כרטיס ברוך הבא */}
          <div className="ngs-hero" style={{ borderRadius: 20, padding: "24px 24px 20px", color: "#fff", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: -40, left: -40, width: 200, height: 200, background: "rgba(255,255,255,0.08)", borderRadius: "50%" }} />
            <div style={{ position: "relative" }}>
              <div style={{ fontSize: 14, color: "#DBEAFE" }}>שלום</div>
              <h1 style={{ margin: "4px 0 2px", fontSize: 28, fontWeight: 900 }}>{workerName}</h1>
              <div style={{ color: "#DBEAFE", fontSize: 13 }}>{new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" })}</div>
            </div>
          </div>

          {/* טסט קרוב לרכב שלי */}
          {testsSoon.length > 0 && (
            <button onClick={() => setTab("vehicles")} style={{ display: "flex", alignItems: "center", gap: 12, background: (testsSoon[0].days as number) < 0 ? "var(--tint-red)" : "var(--tint-amber)", border: `1px solid ${(testsSoon[0].days as number) < 0 ? "var(--tint-red-line)" : "var(--tint-amber-line)"}`, borderRadius: 16, padding: "14px 16px", cursor: "pointer", fontFamily: "inherit", textAlign: "right" }}>
              <IconChip name="alert" section={(testsSoon[0].days as number) < 0 ? "service" : "tasks"} size={40} />
              <span style={{ display: "grid", gap: 2 }}>
                <span style={{ fontWeight: 800, fontSize: 15 }}>טסט לרכב {testsSoon[0].v.license_plate}</span>
                <span style={{ fontSize: 14, color: "var(--text-3)" }}>{(testsSoon[0].days as number) < 0 ? `התוקף עבר לפני ${-(testsSoon[0].days as number)} ימים` : testsSoon[0].days === 0 ? "היום!" : `בעוד ${testsSoon[0].days} ימים`}</span>
              </span>
            </button>
          )}

          {/* כרטיסי פעולה מהירה */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button onClick={() => setTab("service")} style={{ background: serviceCalls.filter(s => s.status !== "הושלם").length > 0 ? "var(--tint-red)" : "var(--tint-green)", border: `2px solid ${serviceCalls.filter(s => s.status !== "הושלם").length > 0 ? "var(--tint-red-line)" : "var(--tint-green-line)"}`, borderRadius: 18, padding: "18px 16px", cursor: "pointer", textAlign: "right", fontFamily: "inherit" }}>
              <IconChip name="service" size={40} />
              <div style={{ fontSize: 26, fontWeight: 900, color: serviceCalls.filter(s => s.status !== "הושלם").length > 0 ? "var(--red)" : "var(--green)", marginTop: 6 }}>{serviceCalls.filter(s => s.status !== "הושלם").length}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)", marginTop: 2 }}>קריאות פתוחות</div>
            </button>

            <button onClick={() => setTab("tasks")} style={{ background: tasks.filter(t => t.status === "פתוח").length > 0 ? "var(--tint-amber)" : "var(--tint-green)", border: `2px solid ${tasks.filter(t => t.status === "פתוח").length > 0 ? "var(--tint-amber-line)" : "var(--tint-green-line)"}`, borderRadius: 18, padding: "18px 16px", cursor: "pointer", textAlign: "right", fontFamily: "inherit" }}>
              <IconChip name="tasks" size={40} />
              <div style={{ fontSize: 26, fontWeight: 900, color: tasks.filter(t => t.status === "פתוח").length > 0 ? "#d97706" : "var(--green)", marginTop: 6 }}>{tasks.filter(t => t.status === "פתוח").length}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)", marginTop: 2 }}>משימות פתוחות</div>
            </button>

            <button onClick={() => setTab("worklogs")} style={{ background: "var(--surface-2)", border: "2px solid var(--line)", borderRadius: 18, padding: "18px 16px", cursor: "pointer", textAlign: "right", fontFamily: "inherit" }}>
              <IconChip name="worklogs" size={40} />
              <div style={{ fontSize: 26, fontWeight: 900, color: "var(--text)", marginTop: 6 }}>{workLogs.length}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)", marginTop: 2 }}>יומני עבודה</div>
            </button>

            <button onClick={() => setTab("inventory")} style={{ background: "var(--tint-purple)", border: "2px solid var(--tint-purple-line)", borderRadius: 18, padding: "18px 16px", cursor: "pointer", textAlign: "right", fontFamily: "inherit" }}>
              <IconChip name="inventory" size={40} />
              <div style={{ fontSize: 26, fontWeight: 900, color: "#7c3aed", marginTop: 6 }}>{inventoryItems?.filter((i: any) => i.status === "חסר").length || 0}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-3)", marginTop: 2 }}>ציוד חסר</div>
            </button>
          </div>

          {/* כפתורי פעולה מהירה */}
          <div style={{ background: "var(--card)", borderRadius: 20, padding: 16, border: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "var(--text-3)", marginBottom: 12 }}><Icon name="bolt" size={16} />פעולה מהירה</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button className="btn btn-primary" style={{ height: 52, fontSize: 14, borderRadius: 14 }} onClick={() => { setTab("worklogs"); setShowForm(true); }}>+ יומן עבודה</button>
              <button className="btn btn-outline" style={{ height: 52, fontSize: 14, borderRadius: 14 }} onClick={() => { setTab("service"); setShowForm(true); }}>+ קריאת שירות</button>
            </div>
          </div>

          {/* קריאות דחופות */}
          {serviceCalls.filter(s => s.status !== "הושלם" && (s.urgency === "דחוף מאוד" || s.urgency === "גבוהה")).length > 0 && (
            <div style={{ background: "var(--tint-red)", borderRadius: 20, padding: 16, border: "1px solid var(--tint-red-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 800, color: "var(--red-ink)", marginBottom: 12 }}><Icon name="alert" size={18} />קריאות דחופות</div>
              {serviceCalls.filter(s => s.status !== "הושלם" && (s.urgency === "דחוף מאוד" || s.urgency === "גבוהה")).slice(0, 3).map(s => (
                <div key={s.id} onClick={() => { setSelectedServiceCall(s); }} style={{ background: "var(--card)", borderRadius: 12, padding: "12px 14px", marginBottom: 8, cursor: "pointer", borderRight: "4px solid var(--red)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontWeight: 800, fontSize: 14 }}>{s.issue}</span>
                    <Badge value={s.urgency} />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{s.client_name || "-"} {s.location ? `· ${s.location}` : ""}</div>
                  {s.contact_phone && (
                    <a href={`tel:${s.contact_phone}`} onClick={e => e.stopPropagation()} style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, background: "var(--tint-green)", color: "var(--green)", borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, textDecoration: "none" }}><Icon name="phone" size={14} />{s.contact_phone}</a>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* משימות דחופות */}
          {tasks.filter(t => t.status === "פתוח" && (t.priority === "דחופה" || t.priority === "גבוהה")).length > 0 && (
            <div style={{ background: "var(--tint-amber)", borderRadius: 20, padding: 16, border: "1px solid var(--tint-amber-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 800, color: "var(--amber-ink)", marginBottom: 12 }}><Icon name="tasks" size={18} />משימות דחופות</div>
              {tasks.filter(t => t.status === "פתוח" && (t.priority === "דחופה" || t.priority === "גבוהה")).slice(0, 3).map(t => (
                <div key={t.id} style={{ background: "var(--card)", borderRadius: 12, padding: "12px 14px", marginBottom: 8, borderRight: "4px solid #f59e0b" }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{t.title}</div>
                  {t.due_date && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{new Date(t.due_date).toLocaleDateString("he-IL")}</div>}
                </div>
              ))}
            </div>
          )}

          {/* הרכב שלי */}
          {vehicles.length > 0 && (
            <div style={{ background: "var(--tint-blue)", borderRadius: 20, padding: 16, border: "1px solid var(--tint-blue-line)", cursor: "pointer" }} onClick={() => setTab("vehicles")}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "var(--sky-ink)", marginBottom: 10 }}><Icon name="vehicles" size={18} />הרכב שלי</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: "var(--blue-ink)" }}>{vehicles[0]?.license_plate}</div>
                  <div style={{ fontSize: 13, color: "#3b82f6" }}>{vehicles[0]?.model} {vehicles[0]?.year}</div>
                </div>
                {vehicles[0]?.next_test_date && (
                  <div style={{ textAlign: "center", background: "var(--card)", borderRadius: 12, padding: "8px 14px" }}>
                    <div style={{ fontSize: 11, color: "var(--muted-2)" }}>טסט הבא</div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "var(--blue-ink)" }}>{new Date(vehicles[0].next_test_date).toLocaleDateString("he-IL")}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && tab === "vehicles" && (
        <div className="card">
          <div className="section-top"><SectionTitle icon="vehicles">רכבים</SectionTitle><button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ הוסף רכב</button></div>
          {showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>לוחית רישוי *</label><input className="input" value={vehicleForm.license_plate} onChange={e => setVehicleForm({...vehicleForm, license_plate: e.target.value})} placeholder="12-345-67" /></div>
                <div className="field"><label>דגם</label><input className="input" value={vehicleForm.model} onChange={e => setVehicleForm({...vehicleForm, model: e.target.value})} /></div>
                <div className="field"><label>שנה</label><input className="input" value={vehicleForm.year} onChange={e => setVehicleForm({...vehicleForm, year: e.target.value})} /></div>
                <div className="field"><label>סטטוס</label><select className="input" value={vehicleForm.status} onChange={e => setVehicleForm({...vehicleForm, status: e.target.value})}><option>פעיל</option><option>בתיקון</option><option>מושבת</option></select></div>
                <div className="field"><label>טסט אחרון</label><input className="input" type="date" value={vehicleForm.test_date} onChange={e => setVehicleForm({...vehicleForm, test_date: e.target.value})} /></div>
                <div className="field"><label>טסט הבא</label><input className="input" type="date" value={vehicleForm.next_test_date} onChange={e => setVehicleForm({...vehicleForm, next_test_date: e.target.value})} /></div>
                <div className="field"><label>נהג</label><select className="input" value={vehicleForm.driver} onChange={e => setVehicleForm({...vehicleForm, driver: e.target.value})}><option value="">-- בחר נהג --</option>{employees.filter(e => e.status === "פעיל").map(e => <option key={e.id} value={e.name}>{e.name}</option>)}</select></div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-primary" onClick={saveVehicle} disabled={saving}>{saving ? "שומר..." : "שמור"}</button><button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button></div>
            </div>
          )}
          {vehicles.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="vehicles" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין רכבים עדיין</div></div>
          : (
            <div style={{ display: "grid", gap: 12 }}>
              {vehicles.map(v => {
                const nextTest = v.next_test_date ? new Date(v.next_test_date) : null;
                const daysToTest = nextTest ? Math.ceil((nextTest.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;
                const testAlert = daysToTest !== null && daysToTest <= 30;
                return (
                  <div key={v.id} style={{ border: `1px solid ${testAlert ? "var(--tint-red-line)" : "var(--line)"}`, borderRadius: 16, padding: 16, background: testAlert ? "var(--tint-red)" : "var(--card)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                          <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 800 }}><IconChip name="vehicles" size={34} />{v.license_plate}</span>
                          <Badge value={v.status} />
                          {testAlert && <span style={{ background: "var(--red)", color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>טסט בקרוב!</span>}
                        </div>
                        <div style={{ fontSize: 14, color: "var(--muted)" }}>{v.model || "-"} · {v.year || "-"}{v.driver ? ` · ${v.driver}` : ""}</div>
                        <div style={{ marginTop: 6 }}><VehicleMonthBadges vehicle={v} /></div>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <button className="btn btn-primary" style={{ fontSize: 13 }} onClick={() => setCardVehicle({ v, tab: "overview" })}><Icon name="vehicles" size={16} />כרטיס רכב</button>
                        <button className="btn btn-secondary" style={{ fontSize: 13 }} onClick={() => setSelectedVehicle(v)}><Icon name="service" size={16} />טיפולים</button>
                        {v.garage_doc_url && <a className="btn btn-outline" style={{ fontSize: 13, textDecoration: "none" }} href={v.garage_doc_url} target="_blank" rel="noreferrer"><Icon name="file" size={16} />מסמך מוסך</a>}
                        <label className="btn btn-outline" style={{ fontSize: 13, cursor: "pointer" }}>
                          <Icon name="upload" size={16} />{uploadingVehicleId === v.id ? "מעלה..." : v.garage_doc_url ? "החלף מסמך" : "העלה מסמך מוסך"}
                          <input type="file" hidden accept="image/*,application/pdf" disabled={uploadingVehicleId === v.id} onChange={e => { const f = e.target.files?.[0]; if (f) uploadGarageDoc(v.id, f); e.target.value = ""; }} />
                        </label>
                        <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setEditingVehicle({...v, test_date: v.test_date || "", next_test_date: v.next_test_date || "", notes: v.notes || "", driver: v.driver || ""})}>עריכה</button>
                        <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_vehicles", v.id)}>מחק</button>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 24, marginTop: 12, borderTop: "1px solid var(--surface-3)", paddingTop: 10 }}>
                      <div><div style={{ fontSize: 11, color: "var(--muted-2)" }}>טסט אחרון</div><div style={{ fontSize: 14, fontWeight: 700 }}>{v.test_date ? new Date(v.test_date).toLocaleDateString("he-IL") : "-"}</div></div>
                      <div><div style={{ fontSize: 11, color: "var(--muted-2)" }}>טסט הבא</div><div style={{ fontSize: 14, fontWeight: 700, color: testAlert ? "var(--red)" : "var(--text)" }}>{nextTest ? `${new Date(v.next_test_date).toLocaleDateString("he-IL")} (${(daysToTest || 0) <= 0 ? "עבר!" : (daysToTest || 0) + " ימים"})` : "-"}</div></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {editingVehicle && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
              <div style={{ background: "var(--card)", borderRadius: 20, padding: 28, maxWidth: 520, width: "100%" }}>
                <h3 style={{ margin: "0 0 20px", fontSize: 18, fontWeight: 900 }}>עריכת רכב — {editingVehicle.license_plate}</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                  <div className="field"><label>לוחית רישוי</label><input className="input" value={editingVehicle.license_plate} onChange={e => setEditingVehicle({...editingVehicle, license_plate: e.target.value})} /></div>
                  <div className="field"><label>דגם</label><input className="input" value={editingVehicle.model} onChange={e => setEditingVehicle({...editingVehicle, model: e.target.value})} /></div>
                  <div className="field"><label>שנה</label><input className="input" value={editingVehicle.year} onChange={e => setEditingVehicle({...editingVehicle, year: e.target.value})} /></div>
                  <div className="field"><label>סטטוס</label><select className="input" value={editingVehicle.status} onChange={e => setEditingVehicle({...editingVehicle, status: e.target.value})}><option>פעיל</option><option>בתיקון</option><option>מושבת</option></select></div>
                  <div className="field"><label>טסט אחרון</label><input className="input" type="date" value={editingVehicle.test_date} onChange={e => setEditingVehicle({...editingVehicle, test_date: e.target.value})} /></div>
                  <div className="field"><label>טסט הבא</label><input className="input" type="date" value={editingVehicle.next_test_date} onChange={e => setEditingVehicle({...editingVehicle, next_test_date: e.target.value})} /></div>
                  <div className="field"><label>נהג</label><select className="input" value={editingVehicle.driver || ""} onChange={e => setEditingVehicle({...editingVehicle, driver: e.target.value})}><option value="">-- בחר נהג --</option>{employees.filter(e => e.status === "פעיל").map(e => <option key={e.id} value={e.name}>{e.name}</option>)}</select></div>
                  <div className="field" style={{ gridColumn: "span 2" }}><label>הערות</label><input className="input" value={editingVehicle.notes} onChange={e => setEditingVehicle({...editingVehicle, notes: e.target.value})} /></div>
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                  <button className="btn btn-primary" onClick={updateVehicle} disabled={saving}>{saving ? "שומר..." : "שמור"}</button>
                  <button className="btn btn-outline" onClick={() => setEditingVehicle(null)}>ביטול</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && tab === "employees" && (
        <div className="card">
          <div className="section-top"><SectionTitle icon="employees">עובדים</SectionTitle><button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ הוסף עובד</button></div>
          {showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>שם *</label><input className="input" value={employeeForm.name} onChange={e => setEmployeeForm({...employeeForm, name: e.target.value})} /></div>
                <div className="field"><label>טלפון</label><input className="input" value={employeeForm.phone} onChange={e => setEmployeeForm({...employeeForm, phone: e.target.value})} /></div>
                <div className="field"><label>תפקיד</label><input className="input" value={employeeForm.role} onChange={e => setEmployeeForm({...employeeForm, role: e.target.value})} /></div>
                <div className="field"><label>סטטוס</label><select className="input" value={employeeForm.status} onChange={e => setEmployeeForm({...employeeForm, status: e.target.value})}><option>פעיל</option><option>חופשה</option><option>לא פעיל</option></select></div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-primary" onClick={saveEmployee} disabled={saving}>{saving ? "שומר..." : "שמור"}</button><button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button></div>
            </div>
          )}
          {employees.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="employees" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין עובדים עדיין</div></div>
          : <div className="table-wrap"><table><thead><tr><th>שם</th><th>טלפון</th><th>תפקיד</th><th>סטטוס</th><th>פעולות</th></tr></thead><tbody>{employees.map(e => (<tr key={e.id}><td style={{ fontWeight: 800 }}>{e.name}</td><td>{e.phone || "-"}</td><td>{e.role || "-"}</td><td><Badge value={e.status} /></td><td><button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_employees", e.id)}>מחק</button></td></tr>))}</tbody></table></div>}
        </div>
      )}

      {!loading && tab === "clients" && (
        <div className="card">
          <div className="section-top"><SectionTitle icon="clients">לקוחות</SectionTitle><button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ הוסף לקוח</button></div>
          {showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>שם *</label><input className="input" value={clientForm.name} onChange={e => setClientForm({...clientForm, name: e.target.value})} /></div>
                <div className="field"><label>טלפון</label><input className="input" value={clientForm.phone} onChange={e => setClientForm({...clientForm, phone: e.target.value})} /></div>
                <div className="field"><label>אימייל</label><input className="input" value={clientForm.email} onChange={e => setClientForm({...clientForm, email: e.target.value})} /></div>
                <div className="field"><label>כתובת</label><input className="input" value={clientForm.address} onChange={e => setClientForm({...clientForm, address: e.target.value})} /></div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-primary" onClick={saveClient} disabled={saving}>{saving ? "שומר..." : "שמור"}</button><button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button></div>
            </div>
          )}
          {clients.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="clients" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין לקוחות עדיין</div></div>
          : <div className="table-wrap"><table><thead><tr><th>שם</th><th>טלפון</th><th>אימייל</th><th>כתובת</th><th>פעולות</th></tr></thead><tbody>{clients.map(c => (<tr key={c.id}><td style={{ fontWeight: 800 }}>{c.name}</td><td>{c.phone || "-"}</td><td>{c.email || "-"}</td><td>{c.address || "-"}</td><td><button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_clients", c.id)}>מחק</button></td></tr>))}</tbody></table></div>}
        </div>
      )}

      {!loading && tab === "projects" && (
        <div className="card">
          <div className="section-top"><SectionTitle icon="projects">פרויקטים</SectionTitle><button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ פרויקט חדש</button></div>
          {showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>שם פרויקט *</label><input className="input" value={projectForm.name} onChange={e => setProjectForm({...projectForm, name: e.target.value})} /></div>
                <div className="field"><label>לקוח</label><select className="input" value={projectForm.client_name} onChange={e => setProjectForm({...projectForm, client_name: e.target.value})}><option value="">בחר לקוח</option>{clients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}<option value="אחר">אחר</option></select></div>
                <div className="field"><label>סטטוס</label><select className="input" value={projectForm.status} onChange={e => setProjectForm({...projectForm, status: e.target.value})}><option>פעיל</option><option>הושלם</option><option>מושהה</option></select></div>
                <div className="field"><label>התחלה</label><input className="input" type="date" value={projectForm.start_date} onChange={e => setProjectForm({...projectForm, start_date: e.target.value})} /></div>
                <div className="field"><label>סיום</label><input className="input" type="date" value={projectForm.end_date} onChange={e => setProjectForm({...projectForm, end_date: e.target.value})} /></div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-primary" onClick={saveProject} disabled={saving}>{saving ? "שומר..." : "שמור"}</button><button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button></div>
            </div>
          )}
          {projects.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="projects" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין פרויקטים עדיין</div></div>
          : <div className="table-wrap"><table><thead><tr><th>שם פרויקט</th><th>לקוח</th><th>התחלה</th><th>סיום</th><th>סטטוס</th><th>פעולות</th></tr></thead><tbody>{projects.map(p => (<tr key={p.id}><td style={{ fontWeight: 800 }}>{p.name}</td><td>{p.client_name || "-"}</td><td>{p.start_date ? new Date(p.start_date).toLocaleDateString("he-IL") : "-"}</td><td>{p.end_date ? new Date(p.end_date).toLocaleDateString("he-IL") : "-"}</td><td><Badge value={p.status} /></td><td><button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_projects", p.id)}>מחק</button></td></tr>))}</tbody></table></div>}
        </div>
      )}

      {!loading && tab === "service" && (
        <div className="card">
          <div className="section-top">
            <SectionTitle icon="service">קריאות שירות</SectionTitle>
            {!isWorker && <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ קריאה חדשה</button>}
          </div>
          <div className="chips" style={{ marginBottom: 12, marginTop: 8 }}>
            {["הכל", "חדשה", "בטיפול", "הושלם"].map(f => (<button key={f} className={`btn ${serviceCallFilter === f ? "btn-primary" : "btn-outline"}`} onClick={() => setServiceCallFilter(f)}>{f}</button>))}
          </div>
          {!isWorker && showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>לקוח</label><select className="input" value={serviceCallForm.client_name} onChange={e => setServiceCallForm({...serviceCallForm, client_name: e.target.value})}><option value="">בחר לקוח</option>{clients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                <div className="field"><label>נושא *</label><input className="input" value={serviceCallForm.issue} onChange={e => setServiceCallForm({...serviceCallForm, issue: e.target.value})} /></div>
                <div className="field"><label>דחיפות</label><select className="input" value={serviceCallForm.urgency} onChange={e => setServiceCallForm({...serviceCallForm, urgency: e.target.value})}><option>נמוכה</option><option>בינונית</option><option>גבוהה</option><option>דחוף מאוד</option></select></div>
                <div className="field"><label>אחראי</label><select className="input" value={serviceCallForm.assigned_to} onChange={e => setServiceCallForm({...serviceCallForm, assigned_to: e.target.value})}><option value="">בחר עובד</option>{employees.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}</select></div>
                <div className="field"><label>מיקום</label><input className="input" value={serviceCallForm.location} onChange={e => setServiceCallForm({...serviceCallForm, location: e.target.value})} placeholder="כתובת / אתר..." /></div>
                <div className="field"><label>איש קשר</label><input className="input" value={serviceCallForm.contact_name} onChange={e => setServiceCallForm({...serviceCallForm, contact_name: e.target.value})} placeholder="שם איש הקשר" /></div>
                <div className="field"><label>טלפון איש קשר</label><input className="input" value={serviceCallForm.contact_phone} onChange={e => setServiceCallForm({...serviceCallForm, contact_phone: e.target.value})} placeholder="050-0000000" /></div>
              </div>
              <div className="field" style={{ marginTop: 10 }}><label>תיאור</label><textarea className="input" value={serviceCallForm.description} onChange={e => setServiceCallForm({...serviceCallForm, description: e.target.value})} style={{ minHeight: 70, resize: "vertical" }} /></div>
              <div style={{ marginTop: 10 }}><PendingPhotos files={newCallPhotos} onChange={setNewCallPhotos} /></div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}><button className="btn btn-primary" onClick={saveServiceCall} disabled={saving}>{saving ? (newCallPhotos.length ? "שומר ומעלה תמונות..." : "שומר...") : "שמור"}</button><button className="btn btn-outline" onClick={() => { setShowForm(false); setNewCallPhotos([]); }}>ביטול</button></div>
            </div>
          )}
          {serviceCalls.length > 0 && (() => {
            const thisMonth = new Date();
            const completedThisMonth = serviceCalls.filter(s => {
              if (s.status !== "הושלם" || !s.completed_at) return false;
              const d = new Date(s.completed_at);
              return d.getMonth() === thisMonth.getMonth() && d.getFullYear() === thisMonth.getFullYear();
            });
            const avgDays = (() => {
              const withBoth = serviceCalls.filter(s => s.completed_at && s.created_at);
              if (!withBoth.length) return null;
              const avg = withBoth.reduce((sum, s) => sum + (new Date(s.completed_at).getTime() - new Date(s.created_at).getTime()), 0) / withBoth.length;
              return Math.round(avg / (1000 * 60 * 60 * 24));
            })();
            const overdueCount = serviceCalls.filter(s => {
              if (s.status === "הושלם") return false;
              return (Date.now() - new Date(s.created_at).getTime()) / (1000 * 60 * 60 * 24) > 3;
            }).length;
            return (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 10, marginBottom: 16, background: "#1e293b", borderRadius: 16, padding: "14px 20px" }}>
                {[
                  { label: "סהג", value: serviceCalls.length, color: "#2563EB" },
                  { label: "חדשות", value: serviceCalls.filter(s => s.status === "חדשה").length, color: "#60a5fa" },
                  { label: "בטיפול", value: serviceCalls.filter(s => s.status === "בטיפול").length, color: "#fbbf24" },
                  { label: "הושלמו", value: serviceCalls.filter(s => s.status === "הושלם").length, color: "#34d399" },
                  { label: "טופלו החודש", value: completedThisMonth.length, color: "#a78bfa" },
                  { label: overdueCount > 0 ? "מעל 3 ימים" : "ממוצע ימים", value: overdueCount > 0 ? overdueCount : (avgDays !== null ? avgDays : "-"), color: overdueCount > 0 ? "#f87171" : "var(--muted-2)" },
                ].map(item => (
                  <div key={item.label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: item.color }}>{item.value}</div>
                    <div style={{ fontSize: 11, color: "var(--muted-2)", marginTop: 2 }}>{item.label}</div>
                  </div>
                ))}
              </div>
            );
          })()}
          {serviceCalls.length === 0 ? (
            <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="service" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין קריאות שירות</div></div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>תאריך</th><th>לקוח</th><th>נושא</th><th>מיקום</th><th>דחיפות</th><th>אחראי</th><th>סטטוס</th>{!isWorker && <th>טופל ע"י</th>}<th>פעולות</th></tr></thead>
                <tbody>
                  {serviceCalls.filter(s => serviceCallFilter === "הכל" ? true : s.status === serviceCallFilter).map(s => (
                    <tr key={s.id} style={{ background: s.status !== "הושלם" && s.created_at && (Date.now() - new Date(s.created_at).getTime()) / (1000*60*60*24) > 3 ? "var(--tint-red)" : "" }}>
                      <td>{s.created_at ? new Date(s.created_at).toLocaleDateString("he-IL") : "-"}</td>
                      <td>{s.client_name || "-"}</td>
                      <td style={{ fontWeight: 700 }}>{s.issue}</td>
                      <td>{s.location ? `${s.location}` : "-"}</td>
                      <td><Badge value={s.urgency} /></td>
                      <td>{s.assigned_to || "-"}</td>
                      <td>
                        {isWorker ? (
                          <button
                            className="btn btn-outline"
                            style={{ fontSize: 12, padding: "4px 12px", background: s.status === "הושלם" ? "var(--tint-green)" : "", color: s.status === "הושלם" ? "var(--green)" : "" }}
                            onClick={() => s.status !== "הושלם" && updateServiceCallStatus(s.id, "הושלם", workerName)}
                            disabled={s.status === "הושלם"}>
                            {s.status === "הושלם" ? "טופל" : "סמן טופל"}
                          </button>
                        ) : (
                          <select value={s.status} onChange={e => updateServiceCallStatus(s.id, e.target.value)} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "4px 8px", fontSize: 13 }}>
                            <option>חדשה</option><option>בטיפול</option><option>הושלם</option>
                          </select>
                        )}
                      </td>
                      {!isWorker && <td style={{ fontSize: 13, color: s.completed_by ? "var(--green)" : "var(--muted-2)", fontWeight: s.completed_by ? 700 : 400 }}>{s.completed_by || "-"}</td>}
                      <td style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-primary" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setSelectedServiceCall(s)}>צפייה</button>
                        {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_service_calls", s.id)}>מחק</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && tab === "hours" && !isWorker && (() => {
        const fmt = (n: number) => String(Math.round(n * 100) / 100);
        const clientNames = Array.from(new Set(hourAgreements.map((a: any) => a.client_name)));
        const barColor = (pct: number) => pct >= 100 ? "var(--red)" : pct >= 80 ? "#d97706" : "var(--green)";
        const selUsage = selectedAgreement ? agreementUsage(selectedAgreement) : null;
        return (
          <div style={{ display: "grid", gap: 16 }}>
            <div className="card">
              <div className="section-top">
                <div>
                  <SectionTitle icon="hours">הסכמי שעות</SectionTitle>
                  <div className="muted" style={{ marginTop: 4 }}>מכסה מאושרת לכל תחנה. השעות יורדות אוטומטית מיומני עבודה ששויכו להסכם.</div>
                </div>
                <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ תחנה / הסכם חדש</button>
              </div>
              {showForm && (
                <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 16, marginTop: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                    <div className="field"><label>לקוח *</label><select className="input" value={agreementForm.client_name} onChange={e => setAgreementForm({...agreementForm, client_name: e.target.value})}><option value="">בחר לקוח</option>{clients.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                    <div className="field"><label>שם התחנה *</label><input className="input" value={agreementForm.station_name} onChange={e => setAgreementForm({...agreementForm, station_name: e.target.value})} placeholder="למשל: תחנת חיפה מרכז" /></div>
                    <div className="field"><label>שעות מאושרות *</label><input className="input" type="number" step="0.5" value={agreementForm.approved_hours} onChange={e => setAgreementForm({...agreementForm, approved_hours: e.target.value})} placeholder="32" /></div>
                  </div>
                  <div className="field" style={{ marginTop: 10 }}><label>הערות</label><input className="input" value={agreementForm.notes} onChange={e => setAgreementForm({...agreementForm, notes: e.target.value})} placeholder="מספר הזמנה, אישור וכו׳..." /></div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button className="btn btn-primary" onClick={saveAgreement} disabled={saving}>{saving ? "שומר..." : "שמור"}</button>
                    <button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button>
                  </div>
                </div>
              )}
            </div>

            {clientNames.length === 0 ? (
              <div className="card" style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}>
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="hours" size={56} /></div>
                <div style={{ fontWeight: 700, marginTop: 8 }}>אין הסכמי שעות עדיין</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>הוסף תחנה עם מכסת שעות כדי להתחיל לעקוב</div>
              </div>
            ) : clientNames.map((cn: any) => {
              const list = hourAgreements.filter((a: any) => a.client_name === cn);
              const totals = list.reduce((acc: any, a: any) => { const u = agreementUsage(a); return { approved: acc.approved + u.approved, used: acc.used + u.used }; }, { approved: 0, used: 0 });
              const unlinked = workLogs.filter((w: any) => w.project_name === cn && !w.agreement_id);
              const unlinkedHours = unlinked.reduce((s: number, w: any) => s + (parseFloat(w.hours) || 0), 0);
              return (
                <div key={cn} className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    <SectionTitle icon="clients">{cn}</SectionTitle>
                    <div style={{ display: "flex", gap: 16, fontSize: 13, color: "var(--text-3)" }}>
                      <span>מאושר: <b>{fmt(totals.approved)}</b></span>
                      <span>בוצע: <b>{fmt(totals.used)}</b></span>
                      <span>נותר: <b style={{ color: totals.approved - totals.used < 0 ? "var(--red)" : "var(--green)" }}>{fmt(totals.approved - totals.used)}</b></span>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                    {list.map((a: any) => {
                      const u = agreementUsage(a);
                      const col = barColor(u.pct);
                      return (
                        <div key={a.id} style={{ border: `1px solid ${u.pct >= 80 ? `color-mix(in srgb, ${col} 40%, transparent)` : "var(--line)"}`, borderRadius: 16, padding: 16, background: u.pct >= 100 ? "var(--tint-red)" : "var(--card)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                            <div style={{ fontWeight: 900, fontSize: 16 }}>{a.station_name}</div>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button className="btn btn-outline" style={{ fontSize: 12, padding: "3px 8px" }} onClick={() => setEditingAgreement({ ...a, approved_hours: String(a.approved_hours ?? ""), notes: a.notes || "" })}><Icon name="workcontracts" size={14} />עריכה</button>
                              <button className="btn btn-outline" style={{ fontSize: 12, padding: "3px 8px", color: "var(--red)" }} onClick={() => deleteItem("ngs_hour_agreements", a.id)}>מחק</button>
                            </div>
                          </div>
                          {a.notes && <div style={{ fontSize: 12, color: "var(--muted-2)", marginTop: 4 }}>{a.notes}</div>}
                          <div style={{ marginTop: 14, height: 10, background: "var(--surface-3)", borderRadius: 999, overflow: "hidden" }}>
                            <div style={{ width: `${Math.min(u.pct, 100)}%`, height: "100%", background: col }} />
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, marginTop: 12, textAlign: "center" }}>
                            <div><div style={{ fontSize: 20, fontWeight: 900 }}>{fmt(u.approved)}</div><div style={{ fontSize: 11, color: "var(--muted-2)" }}>מאושר</div></div>
                            <div><div style={{ fontSize: 20, fontWeight: 900, color: col }}>{fmt(u.used)}</div><div style={{ fontSize: 11, color: "var(--muted-2)" }}>בוצע</div></div>
                            <div><div style={{ fontSize: 20, fontWeight: 900, color: u.remaining < 0 ? "var(--red)" : "var(--green)" }}>{fmt(Math.abs(u.remaining))}</div><div style={{ fontSize: 11, color: "var(--muted-2)" }}>{u.remaining < 0 ? "חריגה" : "נותר"}</div></div>
                          </div>
                          {u.pct >= 100 && <div style={{ marginTop: 10, background: "var(--tint-red)", color: "var(--red)", borderRadius: 10, padding: "6px 10px", fontSize: 12, fontWeight: 700, textAlign: "center" }}>{u.remaining < 0 ? "חרגת מהמכסה המאושרת" : "המכסה נגמרה"}</div>}
                          {u.pct >= 80 && u.pct < 100 && <div style={{ marginTop: 10, background: "var(--tint-amber)", color: "var(--amber-ink)", borderRadius: 10, padding: "6px 10px", fontSize: 12, fontWeight: 700, textAlign: "center" }}>נותרו {fmt(u.remaining)} שעות בלבד</div>}
                          <button className="btn btn-primary" style={{ width: "100%", marginTop: 12, fontSize: 13 }} onClick={() => setSelectedAgreement(a)}>יומנים ({u.logs.length})</button>
                        </div>
                      );
                    })}
                  </div>
                  {unlinked.length > 0 && (
                    <div style={{ marginTop: 14, background: "var(--surface-2)", border: "1px dashed var(--line-strong)", borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "var(--text-3)" }}>
                      {unlinked.length} יומנים של {cn} ({fmt(unlinkedHours)} שעות) לא משויכים לתחנה. אפשר לשייך דרך עריכה ביומן עבודה.
                    </div>
                  )}
                </div>
              );
            })}

            {editingAgreement && (
              <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                <div style={{ background: "var(--card)", borderRadius: 20, padding: 28, maxWidth: 520, width: "100%" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: 18, fontWeight: 900 }}>עריכת הסכם — {editingAgreement.station_name}</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                    <div className="field"><label>לקוח</label><select className="input" value={editingAgreement.client_name} onChange={e => setEditingAgreement({...editingAgreement, client_name: e.target.value})}>{clients.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}{!clients.some((c: any) => c.name === editingAgreement.client_name) && <option value={editingAgreement.client_name}>{editingAgreement.client_name}</option>}</select></div>
                    <div className="field"><label>שם התחנה</label><input className="input" value={editingAgreement.station_name} onChange={e => setEditingAgreement({...editingAgreement, station_name: e.target.value})} /></div>
                    <div className="field"><label>שעות מאושרות</label><input className="input" type="number" step="0.5" value={editingAgreement.approved_hours} onChange={e => setEditingAgreement({...editingAgreement, approved_hours: e.target.value})} /></div>
                    <div className="field"><label>הערות</label><input className="input" value={editingAgreement.notes} onChange={e => setEditingAgreement({...editingAgreement, notes: e.target.value})} /></div>
                  </div>
                  <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                    <button className="btn btn-primary" onClick={updateAgreement} disabled={saving}>{saving ? "שומר..." : "שמור"}</button>
                    <button className="btn btn-outline" onClick={() => setEditingAgreement(null)}>ביטול</button>
                  </div>
                </div>
              </div>
            )}

            {selectedAgreement && selUsage && (
              <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                <div style={{ background: "var(--card)", borderRadius: 20, width: "100%", maxWidth: 660, maxHeight: "88vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                  <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--surface-3)", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 900 }}>{selectedAgreement.station_name}</div>
                      <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{selectedAgreement.client_name} · מאושר {fmt(selUsage.approved)} · בוצע {fmt(selUsage.used)} · {selUsage.remaining < 0 ? `חריגה ${fmt(-selUsage.remaining)}` : `נותר ${fmt(selUsage.remaining)}`}</div>
                    </div>
                    <button onClick={() => setSelectedAgreement(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 24, color: "var(--muted)" }}>×</button>
                  </div>
                  <div style={{ flex: 1, overflow: "auto", padding: "16px 24px" }}>
                    {selUsage.logs.length === 0 ? (
                      <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="worklogs" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>אין יומנים משויכים לתחנה הזו</div></div>
                    ) : (
                      <div style={{ display: "grid", gap: 8 }}>
                        {selUsage.logs.map((w: any) => (
                          <div key={w.id} style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ fontSize: 12, fontWeight: 900, background: "var(--tint-blue)", color: "var(--blue-ink)", borderRadius: 999, padding: "2px 10px" }}>#{formatSerial(w.serial_number)}</span>
                                <span style={{ fontWeight: 800 }}>{w.date ? new Date(w.date).toLocaleDateString("he-IL") : "-"}</span>
                                <span style={{ background: "var(--tint-blue)", color: "var(--blue-ink)", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>{fmt(parseFloat(w.hours) || 0)} שעות</span>
                              </div>
                              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{w.branch ? `${w.branch}` : ""}{w.filled_by ? ` · ממלא: ${w.filled_by}` : ""}</div>
                            </div>
                            <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 12px" }} onClick={() => { setSelectedAgreement(null); setSelectedWorkLog(w); }}>פתח יומן</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ padding: "14px 24px", borderTop: "1px solid var(--surface-3)", display: "flex", justifyContent: "flex-end" }}>
                    <button className="btn btn-outline" onClick={() => setSelectedAgreement(null)}>סגור</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {!loading && tab === "tasks" && (
        <TasksTab tasks={tasks} employees={employees} isWorker={isWorker} workerName={workerName} onRefresh={load} />
      )}

      {tab === "pricelist" && !isWorker && <PriceListTab supabase={supabase} canPrice={canPrice} />}
      {tab === "quotes" && !isWorker && canPrice && <QuotesTab supabase={supabase} clients={clients} userName={workerName} />}
      {tab === "billing" && !isWorker && <BillingTab supabase={supabase} workLogs={workLogs} onChanged={load} formatSerial={formatSerial} />}

      {tab === "inventory" && (
        <InventoryTab isWorker={isWorker} workerName={workerName} />
      )}

      {!loading && tab === "worklogs" && (
        <div className="card">
          <div className="section-top">
            <SectionTitle icon="worklogs">יומני עבודה</SectionTitle>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {!isWorker && <button className="btn btn-outline" disabled={filteredWorkLogs.length === 0} onClick={() => exportWorkLogsCSV(filteredWorkLogs, hourAgreements, [wlClient, wlMonth || [wlDateFrom, wlDateTo].filter(Boolean).join("_")].filter(Boolean).join("-"), formatSerial)}><Icon name="download" size={18} />ייצוא לאקסל ({filteredWorkLogs.length})</button>}
              <button className="btn btn-primary" onClick={() => { if (!showForm) { setWorkLogForm(emptyWorkLog()); setNewLogPhotos([]); } setShowForm(!showForm); }}>+ יומן חדש</button>
            </div>
          </div>
          <div className="chips" style={{ marginBottom: 12, marginTop: 8 }}>
            {!isWorker && ["הכל", "לא טופל", PRICED_STATUS, "יצאה פרפורמה"].map(f => (<button key={f} className={`btn ${workLogFilter === f ? "btn-primary" : "btn-outline"}`} onClick={() => setWorkLogFilter(f)}>{f}</button>))}
          </div>

          {/* חיפוש יומנים */}
          {!showForm && !showWlFilters && (
            <button className="btn btn-outline" style={{ width: "100%", marginBottom: 14 }} onClick={() => setShowWlFilters(true)}>
              <Icon name="search" size={18} />חיפוש וסינון{wlHasFilters ? " (פעיל)" : ""}
            </button>
          )}
          {!showForm && showWlFilters && (
          <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 14, marginBottom: 14, display: "grid", gap: 10 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              <div className="field">
                <label>חודש</label>
                <input className="input" type="month" value={wlMonth} onChange={e => {
                  const m = e.target.value; setWlMonth(m);
                  if (m) { const [y, mo] = m.split("-").map(Number); const last = new Date(y, mo, 0).getDate(); setWlDateFrom(`${m}-01`); setWlDateTo(`${m}-${String(last).padStart(2, "0")}`); }
                  else { setWlDateFrom(""); setWlDateTo(""); }
                }} />
              </div>
              <div className="field">
                <label>חיפוש (מיקום / לקוח / מס׳ יומן)</label>
                <input className="input" value={wlSearch} onChange={e => setWlSearch(e.target.value)} placeholder="למשל: חיפה, 0042..." />
              </div>
              <div className="field">
                <label>לקוח</label>
                <select className="input" value={wlClient} onChange={e => setWlClient(e.target.value)}>
                  <option value="">כל הלקוחות</option>
                  {clients.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>מתאריך</label>
                <input className="input" type="date" value={wlDateFrom} onChange={e => { setWlDateFrom(e.target.value); setWlMonth(""); }} />
              </div>
              <div className="field">
                <label>עד תאריך</label>
                <input className="input" type="date" value={wlDateTo} onChange={e => { setWlDateTo(e.target.value); setWlMonth(""); }} />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 13, color: "var(--muted)" }}>
                {filteredWorkLogs.length} מתוך {workLogs.length} יומנים · {Math.round(filteredWorkLogs.reduce((sum, w) => sum + (parseFloat(w.hours) || 0), 0) * 10) / 10} שעות
              </span>
              {wlHasFilters && (
                <button className="btn btn-outline" style={{ fontSize: 12, padding: "4px 12px" }}
                  onClick={() => { setWlSearch(""); setWlClient(""); setWlDateFrom(""); setWlDateTo(""); setWlMonth(""); }}>
                  נקה חיפוש
                </button>
              )}
            </div>
          </div>
          )}

          {showForm && (
            <div style={{ background: "var(--surface-2)", borderRadius: 16, padding: 20, marginBottom: 16, display: "grid", gap: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 15, borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>יומן עבודה חדש</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                <div className="field"><label>ממלא היומן</label><input className="input" value={workLogForm.filled_by} onChange={e => !isWorker && setWorkLogForm({...workLogForm, filled_by: e.target.value})} placeholder="שם הממלא" readOnly={isWorker} style={isWorker ? { background: "var(--surface-3)", color: "var(--muted)" } : {}} /></div>
                <div className="field"><label>לקוח</label><select className="input" value={workLogForm.project_name} onChange={e => setWorkLogForm({...workLogForm, project_name: e.target.value, agreement_id: ""})}><option value="">בחר לקוח</option>{clients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}<option value="אחר">אחר</option></select></div>
                <div className="field"><label>סניף / אתר</label><input className="input" value={workLogForm.branch} onChange={e => setWorkLogForm({...workLogForm, branch: e.target.value})} placeholder="שם הסניף" /></div>
                <div className="field"><label>שעות עבודה</label><input className="input" type="number" value={workLogForm.hours} onChange={e => setWorkLogForm({...workLogForm, hours: e.target.value})} step="0.5" /></div>
                <div className="field"><label>תאריך</label><input className="input" type="date" value={workLogForm.date} onChange={e => setWorkLogForm({...workLogForm, date: e.target.value})} /></div>
                {hourAgreements.some((a: any) => a.client_name === workLogForm.project_name) && (
                  <div className="field">
                    <label>תחנה / הסכם שעות</label>
                    <select className="input" value={workLogForm.agreement_id} onChange={e => setWorkLogForm({...workLogForm, agreement_id: e.target.value})}>
                      <option value="">ללא שיוך</option>
                      {hourAgreements.filter((a: any) => a.client_name === workLogForm.project_name).map((a: any) => <option key={a.id} value={a.id}>{a.station_name}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="field"><label>הערות ללקוח</label><textarea className="input" value={workLogForm.client_notes} onChange={e => setWorkLogForm({...workLogForm, client_notes: e.target.value})} style={{ minHeight: 70, resize: "vertical" }} /></div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-3)", marginBottom: 8 }}>עובדים:</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  {employees.filter(e => e.status === "פעיל").map(e => {
                    const selected = workLogForm.employee_name.split(",").map((s: string) => s.trim()).includes(e.name);
                    return (
                      <button key={e.id} type="button"
                        style={{ padding: "6px 14px", borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: "pointer", border: selected ? "2px solid #2563EB" : "1px solid var(--line)", background: selected ? "var(--tint-blue)" : "var(--surface-2)", color: selected ? "var(--blue-ink)" : "var(--text-3)" }}
                        onClick={() => {
                          const current = workLogForm.employee_name ? workLogForm.employee_name.split(",").map((s: string) => s.trim()).filter(Boolean) : [];
                          const updated = selected ? current.filter((n: string) => n !== e.name) : [...current, e.name];
                          setWorkLogForm({...workLogForm, employee_name: updated.join(", ")});
                        }}>{selected ? "✓ " : ""}{e.name}</button>
                    );
                  })}
                </div>
                <input className="input" value={workLogForm.workers} onChange={e => setWorkLogForm({...workLogForm, workers: e.target.value})} placeholder="הוסף עובד ידנית..." />
              </div>
              <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-2)" }}>פירוט העבודה (עד 10 שורות):</div>
              <div style={{ display: "grid", gap: 8 }}>
                {(() => { let lastFilled = 0; for (let n = 1; n <= 10; n++) if ((workLogForm as any)[`line${n}`]) lastFilled = n; return Array.from({ length: Math.min(10, Math.max(3, lastFilled + 1)) }, (_, i) => i + 1); })().map(n => (
                  <div key={n} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 13, color: "var(--muted-2)", fontWeight: 700, minWidth: 24 }}>{n}.</span>
                    <input className="input" style={{ flex: 1 }} value={(workLogForm as any)[`line${n}`]} onChange={e => setWorkLogForm({...workLogForm, [`line${n}`]: e.target.value})} placeholder={`שורה ${n}...`} />
                  </div>
                ))}
              </div>
              <PendingPhotos files={newLogPhotos} onChange={setNewLogPhotos} />
              <div style={{ fontSize: 13, color: "var(--text-3)" }}>שורה חדשה נפתחת אוטומטית כשממלאים את האחרונה.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-primary" style={{ minHeight: 48, flex: "1 1 auto", maxWidth: 260 }} onClick={saveWorkLog} disabled={saving}>{saving ? (newLogPhotos.length ? "שומר ומעלה תמונות..." : "שומר...") : "שמור יומן"}</button>
                <button className="btn btn-outline" onClick={() => setShowForm(false)}>ביטול</button>
              </div>
            </div>
          )}
          {filteredWorkLogs.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}><div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}><IconChip name="worklogs" size={56} /></div><div style={{ fontWeight: 700, marginTop: 8 }}>{wlHasFilters ? "לא נמצאו יומנים לחיפוש הזה" : "אין יומני עבודה"}</div></div>
          : (
            <div style={{ display: "grid", gap: 10 }}>
              {filteredWorkLogs.map(w => (
                <div key={w.id} style={{ border: "1px solid var(--line)", borderRadius: 16, padding: "14px 18px", background: "var(--card)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 13, fontWeight: 900, background: "var(--tint-blue)", color: "var(--blue-ink)", borderRadius: 999, padding: "2px 10px" }}>#{formatSerial(w.serial_number)}</span>
                        <span style={{ fontSize: 18, fontWeight: 900 }}>{w.date ? new Date(w.date).toLocaleDateString("he-IL") : "-"}</span>
                      </div>
                      <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 2 }}>{w.branch ? `${w.branch}` : ""}{w.project_name ? ` · ${w.project_name}` : ""}</div>
                      {w.filled_by && <div style={{ fontSize: 13, color: "var(--text-3)" }}>ממלא: {w.filled_by}{Array.isArray(w.photos) && w.photos.length > 0 ? ` · ${w.photos.length} תמונות` : ""}</div>}
                      {w.agreement_id && (() => {
                        const ag = hourAgreements.find((a: any) => a.id === w.agreement_id);
                        return ag ? <div style={{ marginTop: 4 }}><span style={{ background: "var(--tint-blue)", color: "var(--blue-ink)", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>{ag.station_name}</span></div> : null;
                      })()}
                    </div>
                    {!isWorker && (
                      <span style={{ background: perfStyle(w.performa).bg, color: perfStyle(w.performa).fg, borderRadius: 999, padding: "3px 14px", fontSize: 12, fontWeight: 700 }}>
                        {w.performa === "יצאה פרפורמה" ? "פרפורמה" : perfStyle(w.performa).label}
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <button className="btn btn-primary" style={{ fontSize: 13, padding: "6px 16px" }} onClick={() => setSelectedWorkLog(w)}>פתח יומן</button>
                    {(isWorker ? (w.filled_by === workerName || w.employee_name?.includes(workerName)) : true) && (
                      <button className="btn btn-outline" style={{ fontSize: 13, padding: "6px 14px" }} onClick={() => setEditingWorkLog({...w})}>עריכה</button>
                    )}
                    <button className="btn btn-outline" style={{ fontSize: 13, padding: "6px 14px" }} onClick={() => printWorkLog(supabase, w, formatSerial(w.serial_number))}>הדפס</button>
                    {!isWorker && (
                      <select value={w.performa || "לא טופל"} onChange={async e => { if (check(await supabase.from("ngs_work_logs").update({ performa: e.target.value }).eq("id", w.id))) await load(); }} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "6px 8px", fontSize: 12, background: perfStyle(w.performa).bg }}>
                        <option value="לא טופל">לא טופל</option>
                        <option value={PRICED_STATUS}>{PRICED_STATUS}</option>
                        <option value="יצאה פרפורמה">יצאה פרפורמה</option>
                      </select>
                    )}
                    {!isWorker && <button className="btn btn-outline" style={{ fontSize: 12, padding: "6px 10px", color: "var(--red)" }} onClick={() => deleteItem("ngs_work_logs", w.id)}>מחק</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export { NGSDashboard };
