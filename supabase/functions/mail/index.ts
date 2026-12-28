// v104 [مدار]: Edge Function mail — إرسال/استقبال بريد info@msarpro.com (Hostinger)
// actions: send (مالك فقط) | poll (مالك أو x-cron-key = MAIL_CRON_KEY)
// انشر بدون Verify JWT مثل بقية الدوال؛ التحقق هنا: JWT + دور owner من profiles.
// كلمة مرور الصندوق تُقرأ من mail_settings بمفتاح الخدمة ولا تخرج في أي رد.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { imapFetchNew, mailTemplateHtml, parseRawMail, smtpSend, translateText, validMailButton, type MailConn } from "./mail-lib.ts";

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
  const bodyText = String(b.body_text || "").trim().slice(0, 20000);
  if (!EMAIL_RE.test(to)) throw new Error("بريد المستلم غير صحيح");
  if (!subject || !bodyText) throw new Error("الموضوع ونص الرد مطلوبان");
  const inReplyTo = b.in_reply_to ? String(b.in_reply_to).replace(/[<>]/g, "") : null;
  const messageId = `${crypto.randomUUID()}@msarpro.com`;
  const threadKey = String(b.thread_key || (leadId ? `lead-${leadId}` : messageId));
  const button = b.button === undefined ? undefined : (b.button === "none" || b.button === null ? null : validMailButton(b.button));
  const bodyHtml = mailTemplateHtml({ subject, bodyText, toName, template: String(b.template || "official"), button });
  const conn = await tlsConn(s.smtp_host, s.smtp_port);
  await smtpSend(conn, { username: s.username, password: s.password },
    { from: s.username, fromName: "مسار برو", to, subject, bodyText, bodyHtml, messageId, inReplyTo });
  const { data: saved, error } = await db.from("mail_messages").insert({
    direction: "out", contact_request_id: leadId, from_addr: s.username, to_addr: to,
    subject, body_text: bodyText, body_html: bodyHtml, message_id: messageId,
    in_reply_to: inReplyTo, thread_key: threadKey, seen: true,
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
    const { error } = await db.from("mail_messages").insert({
      direction: "in", contact_request_id: leadId, from_addr: p.from, to_addr: p.to || s.username,
      subject: p.subject, body_text: p.text, body_html: p.html, message_id: p.messageId,
      in_reply_to: p.inReplyTo, thread_key: threadKey, imap_uid: msg.uid,
      seen: /\\Seen/.test(msg.flags),
      created_at: p.date && !isNaN(Date.parse(p.date)) ? new Date(p.date).toISOString() : new Date().toISOString(),
    });
    if (!error) inserted++;
    else if (!/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  await db.from("mail_settings").update({ last_uid: maxUid, uid_validity: uidValidity, updated_at: new Date().toISOString() }).eq("id", 1);
  return { ok: true, fetched: messages.length, inserted, last_uid: maxUid };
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
    if (action === "poll") return json(await doPoll());
    return json({ error: "إجراء غير معروف" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "خطأ في البريد" }, 400);
  }
});
