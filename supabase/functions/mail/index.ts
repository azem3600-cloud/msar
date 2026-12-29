// v112 [مدار] مميزات Gmail + v105: Edge Function mail — إرسال/استقبال بريد info@msarpro.com (Hostinger)
// actions: send/translate/ai_reply/ai_translate/ai_improve (مالك فقط) | poll (مالك أو x-cron-key = MAIL_CRON_KEY)
// إجراءات الذكاء الاصطناعي ترجع نصًا للمراجعة فقط، لا ترسل ولا تحفظ شيئًا.
// انشر بدون Verify JWT مثل بقية الدوال؛ التحقق هنا: JWT + دور owner من profiles.
// كلمة مرور الصندوق تُقرأ من mail_settings بمفتاح الخدمة ولا تخرج في أي رد.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { aiMailText, imapFetchNew, mailTemplateHtml, parseRawMail, smtpSend, translateText, validMailButton, type MailAiAction, type MailConn } from "./mail-lib.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function tlsConn(host: string, port: number): Promise<MailConn> {
  return Deno.connectTls({ hostname: host, port }).then((conn) => {
    let buf = new Uint8Array(0);
    const fill = async (): Promise<boolean> => {
      const chunk = new Uint8Array(16384);
      const n = await conn.read(chunk);
      if (n === null) return false;
      const next = new Uint8Array(buf.length + n);
      next.set(buf); next.set(chunk.subarray(0, n), buf.length);
      buf = next; return true;
    };
    return {
      async readLine(): Promise<string> {
        for (;;) {
          const i = buf.indexOf(10);
          if (i >= 0) {
            const line = new TextDecoder().decode(buf.subarray(0, i + 1)).replace(/\r?\n$/, "");
            buf = buf.subarray(i + 1);
            return line;
          }
          if (!(await fill())) throw new Error("انقطع اتصال خادم البريد");
        }
      },
      async readExact(n: number): Promise<Uint8Array> {
        while (buf.length < n) if (!(await fill())) break;
        const out = buf.subarray(0, n);
        buf = buf.subarray(n);
        return out;
      },
      async write(data: string): Promise<void> {
        const bytes = new TextEncoder().encode(data);
        let off = 0;
        while (off < bytes.length) off += await conn.write(bytes.subarray(off));
      },
      close(): void { try { conn.close(); } catch (_) { /* تجاهل */ } },
    };
  });
}

async function isOwner(req: Request): Promise<boolean> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return false;
  const { data: prof } = await db.from("profiles").select("role,is_active").eq("id", data.user.id).maybeSingle();
  return prof?.role === "owner" && prof?.is_active;
}

async function settings() {
  const { data } = await db.from("mail_settings").select("*").eq("id", 1).maybeSingle();
  if (!data?.password) throw new Error("بريد المنصة غير مهيأ: أدخل كلمة مرور صندوق info@msarpro.com في إعدادات البريد بلوحة المدير");
  return data;
}

async function doSend(b: Record<string, unknown>) {
  const s = await settings();
  let to = String(b.to || "").trim().toLowerCase();
  const leadId = b.contact_request_id ? Number(b.contact_request_id) : null;
  let toName = String(b.to_name || "");
  if (leadId) {
    const { data: lead } = await db.from("site_leads").select("id,name,email").eq("id", leadId).maybeSingle();
    if (!lead) throw new Error("طلب التواصل غير موجود");
    if (!to) to = String(lead.email || "").trim().toLowerCase();
    if (!toName) toName = lead.name || "";
  }
  const subject = String(b.subject || "").trim().slice(0, 200);
  const prefs = (s.prefs || {}) as Record<string, unknown>;
  let bodyText = String(b.body_text || "").trim().slice(0, 20000);
  const sig = String(prefs.signature || "").trim();
  if (sig && b.no_signature !== true && !bodyText.includes(sig)) bodyText += "\n\n--\n" + sig;
  const cc = String(b.cc || "").trim().slice(0, 1000), bcc = String(b.bcc || "").trim().slice(0, 1000);
  const attachments = (Array.isArray(b.attachments) ? b.attachments : []).slice(0, 10)
    .map((a: any) => ({ name: String(a.name || "file").slice(0, 200), type: String(a.type || "application/octet-stream"),
      data_b64: String(a.data_b64 || "").slice(0, 8000000), size: Number(a.size || 0) }))
    .filter((a: any) => a.data_b64);
  if (!EMAIL_RE.test(to)) throw new Error("بريد المستلم غير صحيح");
  if (!subject || !bodyText) throw new Error("الموضوع ونص الرد مطلوبان");
  const inReplyTo = b.in_reply_to ? String(b.in_reply_to).replace(/[<>]/g, "") : null;
  const messageId = `${crypto.randomUUID()}@msarpro.com`;
  const threadKey = String(b.thread_key || (leadId ? `lead-${leadId}` : messageId));
  const button = b.button === undefined ? undefined : (b.button === "none" || b.button === null ? null : validMailButton(b.button));
  const bodyHtml = mailTemplateHtml({ subject, bodyText, toName, template: String(b.template || "official"), button });
  const conn = await tlsConn(s.smtp_host, s.smtp_port);
  await smtpSend(conn, { username: s.username, password: s.password },
    { from: s.username, fromName: "مسار برو", to, cc, bcc, subject, bodyText, bodyHtml, messageId, inReplyTo, attachments });
  const { data: saved, error } = await db.from("mail_messages").insert({
    direction: "out", contact_request_id: leadId, from_addr: s.username, to_addr: to,
    subject, body_text: bodyText, body_html: bodyHtml, message_id: messageId,
    in_reply_to: inReplyTo, thread_key: threadKey, seen: true, cc_addr: cc || null, bcc_addr: bcc || null,
    attachments: attachments.map(({name,type,size}: any) => ({name,type,size})),
  }).select("id,created_at").single();
  if (error) throw new Error("أُرسل البريد لكن تعذر حفظه: " + error.message);
  if (leadId) await db.from("site_leads").update({ status: "contacted" }).eq("id", leadId).eq("status", "new");
  return { ok: true, id: saved.id, message_id: messageId, thread_key: threadKey };
}

async function doPoll() {
  const s = await settings();
  const conn = await tlsConn(s.imap_host, s.imap_port);
  const { uidValidity, messages } = await imapFetchNew(conn, { username: s.username, password: s.password }, Number(s.last_uid || 0));
  let inserted = 0, maxUid = Number(s.last_uid || 0);
  for (const msg of messages) {
    maxUid = Math.max(maxUid, msg.uid);
    const p = parseRawMail(msg.raw);
    if (!p.from) continue;
    let leadId: number | null = null, threadKey = p.messageId || `imap-${msg.uid}`;
    if (p.inReplyTo) {
      const { data: parent } = await db.from("mail_messages").select("contact_request_id,thread_key").eq("message_id", p.inReplyTo).maybeSingle();
      if (parent) { leadId = parent.contact_request_id; threadKey = parent.thread_key; }
    }
    if (!leadId && p.from) {
      const { data: lead } = await db.from("site_leads").select("id").ilike("email", p.from).order("id", { ascending: false }).limit(1).maybeSingle();
      if (lead) { leadId = lead.id; threadKey = `lead-${lead.id}`; }
    }
    const { data: filters } = await db.from("mail_filters").select("*");
    let archived = false, trashed = false, spam = false, important = false, seenF = /\\Seen/.test(msg.flags);
    const labels: string[] = [];
    for (const f of filters || []) {
      const hit = (!f.match_from || p.from.includes(String(f.match_from).toLowerCase())) &&
                  (!f.match_subject || p.subject.toLowerCase().includes(String(f.match_subject).toLowerCase()));
      if (!hit || (!f.match_from && !f.match_subject)) continue;
      if (f.action === "archive") archived = true;
      if (f.action === "trash") trashed = true;
      if (f.action === "spam" || f.action === "block") spam = true;
      if (f.action === "important") important = true;
      if (f.action === "read") seenF = true;
      if (f.action === "label" && f.label) labels.push(f.label);
    }
    const { error } = await db.from("mail_messages").insert({
      direction: "in", contact_request_id: leadId, from_addr: p.from, to_addr: p.to || s.username,
      subject: p.subject, body_text: p.text, body_html: p.html, message_id: p.messageId,
      in_reply_to: p.inReplyTo, thread_key: threadKey, imap_uid: msg.uid,
      seen: seenF, archived, trashed, spam, important, labels,
      cc_addr: p.cc || null, raw_headers: p.headers,
      attachments: p.attachments.map(({name,type,size,data_b64}) => ({name,type,size,data_b64})),
      created_at: p.date && !isNaN(Date.parse(p.date)) ? new Date(p.date).toISOString() : new Date().toISOString(),
    });
    if (!error) {
      inserted++;
      const prefs = (s.prefs || {}) as Record<string, unknown>;
      if (prefs.auto_reply_enabled && String(prefs.auto_reply_text || "").trim() && !spam && !trashed
          && !/no-?reply|mailer-daemon|postmaster/i.test(p.from)) {
        const since = new Date(Date.now() - 86400000).toISOString();
        const { data: recent } = await db.from("mail_messages").select("id").eq("direction", "out")
          .eq("to_addr", p.from).gte("created_at", since).limit(1);
        if (!recent?.length) await doSend({ to: p.from, subject: /^re:/i.test(p.subject) ? p.subject : "Re: " + p.subject,
          body_text: String(prefs.auto_reply_text), thread_key: threadKey, in_reply_to: p.messageId, button: "none" }).catch(() => {});
      }
    }
    else if (!/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  await db.from("mail_settings").update({ last_uid: maxUid, uid_validity: uidValidity, updated_at: new Date().toISOString() }).eq("id", 1);
  const scheduled = await sendDueScheduled().catch(() => 0);
  return { ok: true, fetched: messages.length, inserted, last_uid: maxUid, scheduled_sent: scheduled };
}


async function sendDueScheduled(): Promise<number> {
  const { data: due } = await db.from("mail_drafts").select("*").eq("status", "scheduled")
    .lte("scheduled_at", new Date().toISOString()).limit(20);
  let sent = 0;
  for (const d of due || []) {
    try {
      await doSend({ to: d.to_addr, cc: d.cc_addr, bcc: d.bcc_addr, subject: d.subject, body_text: d.body_text,
        template: d.template || "official", button: d.button ?? undefined, thread_key: d.thread_key,
        in_reply_to: d.in_reply_to, contact_request_id: d.contact_request_id, attachments: d.attachments });
      await db.from("mail_drafts").update({ status: "sent", updated_at: new Date().toISOString() }).eq("id", d.id);
      sent++;
    } catch (_) { await db.from("mail_drafts").update({ status: "failed" }).eq("id", d.id); }
  }
  return sent;
}

async function doTranslate(b: Record<string, unknown>) {
  const id = Number(b.id);
  if (!id) throw new Error("رقم الرسالة مطلوب");
  const { data: msg } = await db.from("mail_messages").select("id,subject,body_text,translation,translation_lang").eq("id", id).maybeSingle();
  if (!msg) throw new Error("الرسالة غير موجودة");
  if (msg.translation) return { ok: true, id, translation: msg.translation, lang: msg.translation_lang, cached: true };
  const key = Deno.env.get("GEMINI_API_KEY") || "";
  const { translation, lang } = await translateText(`${msg.subject}\n\n${msg.body_text}`, key);
  await db.from("mail_messages").update({ translation, translation_lang: lang }).eq("id", id);
  return { ok: true, id, translation, lang, cached: false };
}

// v105: توليد رد / ترجمة احترافية / تحسين صياغة — نص للمراجعة فقط، بلا إرسال أو حفظ
async function doAi(action: MailAiAction, b: Record<string, unknown>) {
  const key = Deno.env.get("GEMINI_API_KEY") || "";
  const ctx: Record<string, string> = {
    text: String(b.text || ""), originalText: String(b.original_text || ""),
    threadText: String(b.thread_text || ""), fromName: String(b.from_name || ""),
    subject: String(b.subject || ""),
  };
  if (action === "ai_reply") {
    const leadId = b.contact_request_id ? Number(b.contact_request_id) : null;
    if (leadId) { // سياق طلب التواصل من قاعدة البيانات أصدق من الواجهة
      const { data: lead } = await db.from("site_leads").select("name,email,message,store_url,branches").eq("id", leadId).maybeSingle();
      if (lead) {
        ctx.fromName = ctx.fromName || lead.name || "";
        ctx.originalText = [lead.message || "",
          lead.store_url ? `متجر العميل: ${lead.store_url}` : "",
          lead.branches ? `عدد الفروع: ${lead.branches}` : ""].filter(Boolean).join("\n") || ctx.originalText;
      }
    }
    const threadKey = String(b.thread_key || "");
    if (threadKey && !ctx.threadText) {
      const { data: rows } = await db.from("mail_messages").select("direction,from_addr,subject,body_text,created_at")
        .eq("thread_key", threadKey).order("created_at", { ascending: false }).limit(6);
      if (rows?.length) ctx.threadText = [...rows].reverse()
        .map((r) => `${r.direction === "out" ? "مسار برو" : r.from_addr}: ${String(r.body_text || "").slice(0, 1500)}`).join("\n---\n");
    }
  }
  const text = await aiMailText(action, ctx, key);
  return { ok: true, text };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    const action = String(b.action || "");
    const cronKey = Deno.env.get("MAIL_CRON_KEY");
    const cronOk = !!cronKey && req.headers.get("x-cron-key") === cronKey;
    if (action === "poll" && cronOk) return json(await doPoll());
    if (!(await isOwner(req))) return json({ error: "غير مصرح" }, 403);
    if (action === "send") return json(await doSend(b));
    if (action === "translate") return json(await doTranslate(b));
    if (action === "ai_reply" || action === "ai_translate" || action === "ai_improve") return json(await doAi(action, b));
    if (action === "poll") return json(await doPoll());
    if (action === "send_scheduled") return json({ ok: true, sent: await sendDueScheduled() });
    return json({ error: "إجراء غير معروف" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "خطأ في البريد" }, 400);
  }
});
