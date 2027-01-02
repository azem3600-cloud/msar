// v126 [مدار] إيميلات استرجاع المتاجر: إرسال بموافقة المدير فقط + روابط موقعة (تجربة إضافية/رأي/إلغاء)
// انشر بدون Verify JWT؛ الإرسال يتحقق من دور owner، والروابط العامة برمز موقّع مخزّن مهشّمًا.
import { createClient } from "jsr:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const REASONS = ["السعر ما ناسبني","فيه ميزة احتجتها وما لقيتها","الإعداد كان صعب أو أخذ وقت","ما جاتني طلبات كفاية عشان أحكم","واجهت مشكلة تقنية","أستخدم نظام ثاني","ما كان عندي وقت أجرب","سبب ثاني"];
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const b64 = (s: string) => { const b = new TextEncoder().encode(s); let x = ""; for (const c of b) x += String.fromCharCode(c); return btoa(x); };
const b64wrap = (s: string) => b64(s).replace(/(.{76})/g, "$1\r\n");
const encWord = (s: string) => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;
async function sha256(s: string) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
function newToken() { const a = new Uint8Array(32); crypto.getRandomValues(a); return [...a].map((x) => x.toString(16).padStart(2, "0")).join(""); }
const fmtDate = (t: string | null) => t ? new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "long", timeZone: "Asia/Riyadh" }).format(new Date(t)) : "—";
function sanitizeHtml(html: string) {
  return String(html || "").slice(0, 30000)
    .replace(/<(script|iframe|object|embed|form|link|meta|base)[\s\S]*?(?:<\/\1\s*>|\/>)/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|data|vbscript):[^"']*\2/gi, '$1="#"');
}
async function isOwner(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return false;
  const { data: p } = await db.from("profiles").select("role,is_active").eq("id", data.user.id).maybeSingle();
  return p?.role === "owner" && p?.is_active;
}
// ---- SMTP (نفس أسلوب mail-lib) ----
async function smtpSend(s: any, m: { to: string; subject: string; text: string; html: string; unsub: string }) {
  const conn = await Deno.connectTls({ hostname: s.smtp_host, port: s.smtp_port });
  let buf = new Uint8Array(0);
  const readLine = async (): Promise<string> => {
    for (;;) { const i = buf.indexOf(10); if (i >= 0) { const l = new TextDecoder().decode(buf.subarray(0, i + 1)).replace(/\r?\n$/, ""); buf = buf.subarray(i + 1); return l; }
      const ch = new Uint8Array(16384); const n = await conn.read(ch); if (n === null) throw new Error("انقطع اتصال البريد");
      const nx = new Uint8Array(buf.length + n); nx.set(buf); nx.set(ch.subarray(0, n), buf.length); buf = nx; }
  };
  const write = async (d: string) => { const b = new TextEncoder().encode(d); let o = 0; while (o < b.length) o += await conn.write(b.subarray(o)); };
  const expect = async (codes: number[]) => { let l = await readLine(); const c = parseInt(l.slice(0, 3), 10); while (/^\d{3}-/.test(l)) l = await readLine(); if (!codes.includes(c)) throw new Error(`SMTP ${c}: ${l.slice(4, 160)}`); };
  const mid = `${crypto.randomUUID()}@msarpro.com`, bd = "msar-wb-" + mid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
  const mime = [
    `From: ${encWord("محمد من مسار برو")} <${s.username}>`, `To: <${m.to}>`, `Reply-To: <${s.username}>`,
    `Subject: ${encWord(m.subject)}`, `Date: ${new Date().toUTCString()}`, `Message-ID: <${mid}>`,
    `List-Unsubscribe: <${m.unsub}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${bd}"`, "",
    `--${bd}`, 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.text), "",
    `--${bd}`, 'Content-Type: text/html; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.html), "",
    `--${bd}--`, "",
  ].join("\r\n").replace(/^\./gm, "..");
  await expect([220]); await write("EHLO msarpro.com\r\n"); await expect([250]);
  await write("AUTH LOGIN\r\n"); await expect([334]);
  await write(b64(s.username) + "\r\n"); await expect([334]);
  await write(b64(s.password) + "\r\n"); await expect([235]);
  await write(`MAIL FROM:<${s.username}>\r\n`); await expect([250]);
  await write(`RCPT TO:<${m.to}>\r\n`); await expect([250, 251]);
  await write("DATA\r\n"); await expect([354]);
  await write(mime + "\r\n.\r\n"); await expect([250]);
  try { await write("QUIT\r\n"); } catch (_) { /* تجاهل */ }
  conn.close(); return mid;
}
function fill(tpl: string, v: Record<string, string>) { return tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ""); }
const STYLES = ["official", "simple", "dark", "friendly"];
function renderEmail(t: any, v: Record<string, string>, links: { main: string; unsub: string; feedback: string; pixel?: string }, style = "official") {
  const st = STYLES.includes(style) ? style : "official";
  const dark = st === "dark", friendly = st === "friendly", simple = st === "simple";
  const subject = fill(t.subject, v), pre = fill(t.preheader || "", v);
  let body = fill(t.body, v);
  const isHtml = /<[a-z][\s\S]*>/i.test(body);
  if (isHtml) body = sanitizeHtml(body);
  const paras = isHtml ? body : body.split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 14px;font-size:16px;line-height:1.9;color:${dark ? "#e8f2f6" : "#1F2D3A"}">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const btn = t.button_kind === "feedback"
    ? REASONS.map((r, i) => `<tr><td style="padding:4px 0"><a href="${links.feedback}&amp;r=${i}" style="display:block;padding:11px 16px;border:1px solid #159FC6;border-radius:10px;color:#144F74;text-decoration:none;font-size:15px;background:#F4F9FB">${esc(r)}</a></td></tr>`).join("")
    : (t.button_label && t.button_kind !== "none"
      ? `<tr><td align="center" style="padding:10px 0 4px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${dark ? "#F5A126" : friendly ? "#73AE46" : simple ? "#144F74" : "#159FC6"};border-radius:${dark || friendly ? "999px" : "12px"}"><a href="${links.main}" style="display:inline-block;padding:14px 34px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700">${esc(t.button_label)}</a></td></tr></table>
         <div style="margin-top:10px;font-size:13px"><a href="${links.main}" style="color:#159FC6">${esc(t.button_label)}</a></div></td></tr>` : "");
  const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:${dark ? "#0b1c26" : friendly ? "#eef7e9" : "#F4F9FB"};font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${dark ? "#123B3B" : "#ffffff"};border-radius:${friendly ? "24px" : "16px"};overflow:hidden;border:1px solid ${dark ? "#F5A126" : "#e2e8f0"}">
${simple ? `<tr><td style="padding:18px 28px;border-right:4px solid #73AE46"><span style="color:#144F74;font-size:20px;font-weight:800">مسار برو</span><span style="color:#73AE46;font-size:12px"> ● كل طلب في مساره</span></td></tr>`
  : friendly ? `<tr><td align="center" style="padding:20px"><span style="display:inline-block;background:#73AE46;color:#ffffff;font-size:18px;font-weight:800;padding:10px 28px;border-radius:999px">مسار برو 💚</span></td></tr>`
  : dark ? `<tr><td align="center" style="padding:28px"><div style="color:#F5A126;font-size:30px;font-weight:800">مسار برو</div><div style="color:#cfe8f3;font-size:13px;margin-top:6px">كل طلب في مساره</div></td></tr>`
  : `<tr><td style="background:linear-gradient(135deg,#144F74,#159FC6);padding:22px 28px"><span style="color:#ffffff;font-size:22px;font-weight:800">مسار برو <span style="color:#73AE46">●</span></span><div style="color:#cfe8f3;font-size:13px;margin-top:4px">كل طلب في مساره</div></td></tr>`}
<tr><td style="padding:28px">${paras}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${btn}</table>
<p style="margin:22px 0 0;font-size:15px;color:${dark ? "#e8f2f6" : "#1F2D3A"}">محمد من مسار برو</p></td></tr>
<tr><td style="padding:18px 28px;background:${dark ? "#0b1c26" : "#F4F9FB"};border-top:3px solid #73AE46;font-size:12px;line-height:1.9;color:${dark ? "#9fc3d4" : "#64748b"}">
مسار برو · msarpro.com · ترخيص مهني FL-615669949 · نظم تقنية المعلومات<br>
وصلك هذا الإيميل لأنك سجلت متجر في مسار برو. <a href="${links.unsub}" style="color:#159FC6">إيقاف هذه الإيميلات</a></td></tr>
${links.pixel ? `<img src="${links.pixel}" width="1" height="1" alt="" style="display:none">` : ""}</table></td></tr></table></body></html>`;
  const textBody = isHtml ? body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : body;
  const text = `${textBody}\n\n${t.button_label && t.button_kind !== "none" && t.button_kind !== "feedback" ? `${t.button_label}: ${links.main}\n\n` : ""}محمد من مسار برو\n\nمسار برو · msarpro.com · ترخيص مهني FL-615669949 · نظم تقنية المعلومات\nوصلك هذا الإيميل لأنك سجلت متجر في مسار برو. إيقاف هذه الإيميلات: ${links.unsub}`;
  return { subject, html, text };
}
async function makeToken(storeId: number, kind: string, payload: unknown, days: number) {
  const tok = newToken();
  await db.from("winback_tokens").insert({ token_hash: await sha256(tok), store_id: storeId, kind, payload, expires_at: new Date(Date.now() + days * 86400000).toISOString() });
  return tok;
}
async function doSend(b: any) {
  const { data: s } = await db.from("mail_settings").select("*").eq("id", 1).maybeSingle();
  if (!s?.password) throw new Error("بريد المنصة غير مهيأ: أدخل كلمة مرور صندوق info@msarpro.com في إعدادات البريد بلوحة المدير");
  const { data: t } = await db.from("winback_templates").select("*").eq("slug", String(b.template_slug || "")).maybeSingle();
  if (!t || !t.active) throw new Error("القالب غير موجود أو موقوف");
  const style = STYLES.includes(String(b.style || "")) ? String(b.style) : "official";
  const tpl = { ...t, subject: String(b.subject_override || t.subject).slice(0, 200), body: sanitizeHtml(String(b.body_override || t.body)).slice(0, 30000) };
  const extraDays = Math.min(30, Math.max(1, Number(b.extra_days || 7)));
  const features = String(b.features || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 3);
  const fnBase = `${Deno.env.get("SUPABASE_URL")}/functions/v1/winback`;
  const testEmail = String(b.test_email || "").trim().toLowerCase();
  const ids: number[] = testEmail ? [Number((b.store_ids || [])[0] || 3)] : [...new Set((b.store_ids || []).map(Number))].slice(0, 50);
  if (!ids.length) throw new Error("اختر متجرًا واحدًا على الأقل");
  const results: any[] = [];
  for (const id of ids) {
    const skip = (why: string) => results.push({ store_id: id, status: "skipped", detail: why });
    if (id === 5 && !testEmail) { skip("متجر عزم مستثنى"); continue; }
    const { data: st } = await db.from("stores").select("id,name,status,plan,plan_status,trial_ends_at,plan_ends_at,owner_email").eq("id", id).maybeSingle();
    if (!st) { skip("المتجر غير موجود"); continue; }
    if (!testEmail && st.status === "uninstalled") { skip("محذوف"); continue; }
    const paying = st.status === "active" && st.plan && !["trial","expired","cancelled","canceled","suspended","refunded"].includes(String(st.plan_status || "active").toLowerCase());
    if (!testEmail && paying) { skip("مشترك مدفوع — وقف الاسترجاع"); continue; }
    const { data: admin } = await db.from("store_members").select("full_name,user_id").eq("store_id", id).eq("role", "admin").order("created_at").limit(1).maybeSingle();
    let email = testEmail || String(st.owner_email || "").trim().toLowerCase();
    if (!testEmail && admin?.user_id) { const { data: u } = await db.auth.admin.getUserById(admin.user_id); const ue = String(u?.user?.email || "").toLowerCase(); if (ue && !ue.endsWith(".msar.app")) email = ue; }
    if (!EMAIL_RE.test(email)) { skip("لا بريد صالح"); continue; }
    if (!testEmail) {
      const { data: opt } = await db.from("winback_optout").select("store_id").eq("store_id", id).maybeSingle();
      if (opt) { skip("ألغى الإيميلات"); continue; }
      const { count } = await db.from("winback_sends").select("id", { count: "exact", head: true }).eq("store_id", id).eq("status", "sent").gt("sent_at", new Date(Date.now() - 30 * 86400000).toISOString());
      if ((count || 0) >= 4) { skip("بلغ حد 4 إيميلات/30 يوم"); continue; }
      const { data: last } = await db.from("winback_sends").select("sent_at").eq("store_id", id).eq("status", "sent").order("sent_at", { ascending: false }).limit(1).maybeSingle();
      if (last) { const { data: rep } = await db.from("mail_messages").select("id").eq("direction", "in").ilike("from_addr", email).gt("created_at", last.sent_at).limit(1).maybeSingle();
        if (rep) { skip("رد على إيميل سابق — وقف التسلسل"); continue; } }
    }
    const { count: orders } = await db.from("orders").select("id", { count: "exact", head: true }).eq("store_id", id);
    const end = st.trial_ends_at || st.plan_ends_at;
    const offerEnd = new Date(Date.now() + 7 * 86400000);
    const utm = `utm_source=email&utm_medium=winback&utm_campaign=${encodeURIComponent(t.slug)}`;
    const extendTok = await makeToken(id, "extend", { extra_days: extraDays }, 7);
    const fbTok = await makeToken(id, "feedback", {}, 90);
    const unTok = await makeToken(id, "unsub", { email }, 90);
    const v: Record<string, string> = {
      owner_name: String(admin?.full_name || "صاحب المتجر").trim().split(/\s+/)[0], store_name: st.name || "",
      trial_end: fmtDate(end), days_left: String(Math.max(0, Math.ceil((Date.parse(end || "") - Date.now()) / 86400000) || 0)),
      extra_days: String(extraDays), orders_count: String(orders || 0), offer_end: fmtDate(offerEnd.toISOString()),
      sender_name: "محمد من مسار برو", feature_1: (features[0] || "ميزات جديدة").split(":")[0],
      new_features: features.length ? features.map((f) => `- ${f}`).join("\n") : "- تحسينات على اللوحة والطلبات",
      orders_line: (orders || 0) > 0 ? `خلال التجربة استقبل متجرك ${orders} طلب عن طريق مسار برو.`
        : "لاحظت إن المتجر ما استقبل طلبات للحين، وهذا غالباً يكون لأن الإعداد ما اكتمل، مو لأن الفكرة ما تنفع.",
    };
    const { data: sendRow } = await db.from("winback_sends").insert({ store_id: id, store_name: st.name, template_slug: t.slug,
      email, status: "sending", utm_campaign: t.slug, style, is_test: !!testEmail }).select("id").maybeSingle();
    const sendId = sendRow?.id || null;
    if (sendId) { for (const tk of [extendTok, fbTok, unTok]) { const { data: tr } = await db.from("winback_tokens").select("payload").eq("token_hash", await sha256(tk)).maybeSingle(); await db.from("winback_tokens").update({ payload: { ...(tr?.payload || {}), send_id: sendId } }).eq("token_hash", await sha256(tk)); } }
    const trackTok = sendId ? await makeToken(id, "track", { send_id: sendId }, 180) : "";
    const clickWrap = (u: string) => trackTok ? `${fnBase}?a=click&t=${trackTok}&u=${encodeURIComponent(u)}` : u;
    const rawMain = tpl.button_kind === "extend" ? `${fnBase}?a=extend&t=${extendTok}&${utm}` : `https://msarpro.com/app?${utm}`;
    const links = {
      main: clickWrap(rawMain),
      feedback: `${fnBase}?a=feedback&t=${fbTok}&${utm}`, unsub: `${fnBase}?a=unsub&t=${unTok}`,
      pixel: trackTok ? `${fnBase}?a=open&t=${trackTok}` : "",
    };
    const r = renderEmail(tpl, v, links, style);
    const finalSubject = (testEmail ? "[تجريبي] " : "") + r.subject;
    try {
      const mid = await smtpSend(s, { to: email, subject: finalSubject, text: r.text, html: r.html, unsub: links.unsub });
      if (sendId) await db.from("winback_sends").update({ status: testEmail ? "test_sent" : "sent", subject: finalSubject, body_html: r.html, body_text: r.text, sent_at: new Date().toISOString() }).eq("id", sendId);
      await db.from("mail_messages").insert({ direction: "out", from_addr: s.username, to_addr: email, subject: finalSubject, body_text: r.text, body_html: r.html, message_id: mid, thread_key: `winback-${id}-${t.slug}`, seen: true });
      results.push({ store_id: id, store: st.name, email, status: testEmail ? "test_sent" : "sent", send_id: sendId });
    } catch (e) {
      if (sendId) await db.from("winback_sends").update({ status: "failed", subject: finalSubject, body_html: r.html, body_text: r.text, detail: String((e as Error).message).slice(0, 300) }).eq("id", sendId);
      results.push({ store_id: id, store: st.name, status: "failed", detail: String((e as Error).message).slice(0, 200) });
    }
  }
  return { ok: true, results };
}
function page(title: string, body: string, ok = true, next = "") {
  const plain = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
  const q = new URLSearchParams({ m: plain || title, ok: ok ? "1" : "0" });
  if (next) q.set("next", next);
  return Response.redirect(`https://msarpro.com/msg?${q}`, 302);
}
async function tokenRow(tok: string, kind: string) {
  if (!/^[a-f0-9]{64}$/.test(tok)) return null;
  const { data } = await db.from("winback_tokens").select("*").eq("token_hash", await sha256(tok)).eq("kind", kind).maybeSingle();
  return data;
}
async function markSend(sendId: unknown, kind: "open" | "click") {
  const id = Number(sendId); if (!id) return;
  const { data: r } = await db.from("winback_sends").select("opened_at,open_count,clicked_at,click_count").eq("id", id).maybeSingle();
  if (!r) return;
  const now = new Date().toISOString();
  await db.from("winback_sends").update(kind === "open"
    ? { opened_at: r.opened_at || now, open_count: (r.open_count || 0) + 1 }
    : { clicked_at: r.clicked_at || now, click_count: (r.click_count || 0) + 1, opened_at: r.opened_at || now }).eq("id", id);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url), a = url.searchParams.get("a") || "", tok = url.searchParams.get("t") || "";
  try {
    if (req.method === "GET" && a === "open") {
      const r = await tokenRow(tok, "track"); if (r) await markSend(r.payload?.send_id, "open");
      const gif = Uint8Array.from(atob("R0lGODlhAQABAAAAACw="), (c) => c.charCodeAt(0));
      return new Response(gif, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store" } });
    }
    if (req.method === "GET" && a === "click") {
      const r = await tokenRow(tok, "track"); if (r) await markSend(r.payload?.send_id, "click");
      let dest = "https://msarpro.com/app";
      try { const u = new URL(url.searchParams.get("u") || ""); if (u.protocol === "https:" && (u.hostname === "msarpro.com" || u.hostname.endsWith(".supabase.co"))) dest = u.toString(); } catch (_) { /* وجهة افتراضية */ }
      return Response.redirect(dest, 302);
    }
    if (req.method === "GET" && a === "extend") {
      const r = await tokenRow(tok, "extend");
      if (r) await markSend(r.payload?.send_id, "click");
      if (!r) return page("رابط غير صالح", "<p>الرابط غير صالح.</p>");
      if (r.used_at) return page("تم التفعيل", "<p>هذي التجربة الإضافية مفعّلة من قبل. <a href='https://msarpro.com/app'>ادخل لوحتك</a></p>");
      if (Date.parse(r.expires_at) < Date.now()) return page("انتهت المهلة", "<p>انتهت مهلة هذا العرض. رد على الإيميل ونرتب لك وقت ثاني.</p>");
      const days = Number(r.payload?.extra_days || 7);
      const { data: st } = await db.from("stores").select("id,name,trial_ends_at").eq("id", r.store_id).maybeSingle();
      const base = Math.max(Date.now(), Date.parse(st?.trial_ends_at || "") || 0);
      const newEnd = new Date(base + days * 86400000).toISOString();
      await db.from("stores").update({ trial_ends_at: newEnd, status: "trial", plan_status: "trial" }).eq("id", r.store_id);
      await db.from("winback_tokens").update({ used_at: new Date().toISOString() }).eq("token_hash", r.token_hash);
      return page("تم التفعيل", `<p>فعّلنا لك <b>${days} أيام</b> تجربة إضافية لمتجر <b>${esc(st?.name || "")}</b>، تنتهي ${esc(fmtDate(newEnd))}.</p><p><a href="https://msarpro.com/app?utm_source=email&utm_medium=winback&utm_campaign=extra_trial" style="display:inline-block;background:#159FC6;color:#fff;padding:13px 30px;border-radius:12px;text-decoration:none;font-weight:700">ادخل لوحتك</a></p>`);
    }
    if (req.method === "GET" && a === "feedback") {
      const r = await tokenRow(tok, "feedback");
      if (r) await markSend(r.payload?.send_id, "click");
      if (!r) return page("رابط غير صالح", "<p>الرابط غير صالح.</p>");
      const reason = REASONS[Number(url.searchParams.get("r"))] || "سبب ثاني";
      const { data: st } = await db.from("stores").select("name").eq("id", r.store_id).maybeSingle();
      if (!r.used_at) {
        await db.from("winback_feedback").insert({ store_id: r.store_id, store_name: st?.name || "", reason });
        await db.from("winback_tokens").update({ used_at: new Date().toISOString() }).eq("token_hash", r.token_hash);
      }
      return page("شكرًا لك", `<p>وصلنا رأيك: ${esc(reason)}. شكرًا لصراحتك.</p>`, true, `https://msarpro.com/winback?t=${tok}&r=${encodeURIComponent(reason)}`);
    }
    if (req.method === "POST" && a === "feedback_detail") {
      const r = await tokenRow(tok, "feedback");
      if (!r) return page("رابط غير صالح", "<p>الرابط غير صالح.</p>");
      const form = await req.formData();
      const details = String(form.get("details") || "").slice(0, 2000);
      const { data: last } = await db.from("winback_feedback").select("id").eq("store_id", r.store_id).order("id", { ascending: false }).limit(1).maybeSingle();
      if (last && details) await db.from("winback_feedback").update({ details }).eq("id", last.id);
      return page("وصلتنا التفاصيل", "<p>شكرًا، بنقرأها ونشتغل عليها. — محمد من مسار برو</p>");
    }
    if ((req.method === "GET" || req.method === "POST") && a === "unsub") {
      const r = await tokenRow(tok, "unsub");
      if (!r) return page("رابط غير صالح", "<p>الرابط غير صالح.</p>");
      await db.from("winback_optout").upsert({ store_id: r.store_id, email: r.payload?.email || null });
      return page("تم الإيقاف", "<p>أوقفنا إيميلات الاسترجاع عن متجرك. ما راح توصلك ثانية.</p>");
    }
    if (req.method === "POST") {
      if (!(await isOwner(req))) return json({ error: "غير مصرح" }, 401);
      const b = await req.json().catch(() => ({}));
      if (b.action === "send") return json(await doSend(b));
      return json({ error: "إجراء غير معروف" }, 400);
    }
    return page("مسار برو", "<p><a href='https://msarpro.com'>msarpro.com</a></p>");
  } catch (e) { return json({ error: String((e as Error).message || e) }, 400); }
});
