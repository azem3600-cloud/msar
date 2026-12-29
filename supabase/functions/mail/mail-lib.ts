// v112 [مدار] مميزات Gmail: مرفقات وCc/Bcc وتنسيق غني + v104: مكتبة بريد مسار برو — قالب HTML، MIME، SMTP وIMAP بلا مكتبات خارجية.
// دوال نقية + بروتوكول على اتصال مجرد (readLine/readExact/write) قابل للمحاكاة في الاختبارات.

export interface MailConn {
  readLine(): Promise<string>;
  readExact(n: number): Promise<Uint8Array>;
  write(data: string): Promise<void>;
  close(): void;
}

export const escHtml = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

// قوالب بريد مسار برو الأربعة (v104) — نفس المنطق في واجهة المدير (owner-mail.js) للمعاينة المطابقة
export type MailTemplate = "official" | "simple" | "dark" | "friendly";
export interface MailButton { label: string; url: string }
export const MAIL_TEMPLATES: MailTemplate[] = ["official", "simple", "dark", "friendly"];
export function validMailButton(b: unknown): MailButton | null {
  if (!b || typeof b !== "object") return null;
  const label = String((b as any).label || "").trim().slice(0, 60);
  const url = String((b as any).url || "").trim().slice(0, 500);
  if (!label || !url) return null;
  let u: URL; try { u = new URL(url); } catch { throw new Error("رابط الزر غير صحيح"); }
  if (u.protocol !== "https:") throw new Error("رابط الزر يجب أن يبدأ بـ https");
  return { label, url };
}

  function buildMailHtml(esc, subject, bodyText, toName, template, button) {
    const paras = (color) => String(bodyText || "").split(/\n{2,}/).map((p) =>
      `<p style="margin:0 0 14px;font-size:16px;line-height:1.9;color:${color}">${rich(esc(p)).replace(/\n/g, "<br>")}</p>`).join("");
    const greet = (color) => toName ? `<p style="margin:0 0 14px;font-size:16px;line-height:1.9;color:${color}">مرحبًا ${esc(toName)}،</p>` : "";
    const btn = (bg, fg, radius) => button && button.label && button.url
      ? `<p style="margin:22px 0 6px"><a href="${esc(button.url)}" style="display:inline-block;background:${bg};color:${fg};text-decoration:none;font-weight:700;font-size:15px;padding:12px 26px;border-radius:${radius}">${esc(button.label)}</a></p>` : "";
    const foot = (c1, c2, link) => `<div style="font-size:13px;color:${c1};line-height:1.9">مع خالص التحية،<br><b style="color:${c2}">فريق مسار برو</b><br><a href="mailto:info@msarpro.com" style="color:${link};text-decoration:none">info@msarpro.com</a> · <a href="https://msarpro.com" style="color:${link};text-decoration:none">msarpro.com</a></div><div style="font-size:11px;color:${c1};opacity:.75;margin-top:12px">مسار برو — ترخيص مهني FL-615669949 · نظم تقنية المعلومات</div>`;
    const head = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>`;
    if (template === "simple") return `${head}
<body style="margin:0;padding:0;background:#ffffff;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border-right:4px solid #73AE46;padding-right:4px">
<tr><td style="padding:4px 28px 18px"><span style="font-size:20px;font-weight:800;color:#144F74">مسار برو</span> <span style="font-size:12px;color:#73AE46">● كل طلب في مساره</span></td></tr>
<tr><td style="padding:0 28px">${greet("#263238")}${paras("#263238")}${btn("#144F74", "#ffffff", "6px")}</td></tr>
<tr><td style="padding:22px 28px 4px;border-top:1px solid #eceff1">${foot("#78909c", "#144F74", "#159FC6")}</td></tr>
</table></td></tr></table></body></html>`;
    if (template === "dark") return `${head}
<body style="margin:0;padding:0;background:#0b1c26;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b1c26;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#123B3B;border-radius:20px;overflow:hidden;border:1px solid #F5A126">
<tr><td align="center" style="padding:34px 32px 6px"><div style="font-size:30px;font-weight:800;color:#F5A126;letter-spacing:1px">مسار برو</div><div style="font-size:13px;color:#cfe8f3;margin-top:6px">كل طلب في مساره</div><div style="width:56px;height:3px;background:#F5A126;margin:18px auto 0;border-radius:2px"></div></td></tr>
<tr><td style="padding:26px 38px 10px">${greet("#F4F9FB")}${paras("#e8f2f6")}${btn("#F5A126", "#123B3B", "999px")}</td></tr>
<tr><td align="center" style="padding:18px 32px 30px">${foot("#9fc3d4", "#F5A126", "#F5A126")}</td></tr>
</table></td></tr></table></body></html>`;
    if (template === "friendly") return `${head}
<body style="margin:0;padding:0;background:#eef7e9;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef7e9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr><td align="center" style="padding:8px 0 16px"><span style="display:inline-block;background:#73AE46;color:#ffffff;font-size:18px;font-weight:800;padding:10px 28px;border-radius:999px">مسار برو 💚</span></td></tr>
<tr><td style="background:#ffffff;border-radius:24px;padding:30px 32px;box-shadow:0 4px 18px rgba(20,79,116,.10)">${greet("#123B3B")}${paras("#33565f")}${btn("#73AE46", "#ffffff", "999px")}</td></tr>
<tr><td align="center" style="padding:20px 16px 6px">${foot("#6d8a76", "#3d7a24", "#3d7a24")}</td></tr>
</table></td></tr></table></body></html>`;
    return `${head}
<body style="margin:0;padding:0;background:#F4F9FB;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F9FB;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe7ee">
<tr><td style="background:linear-gradient(135deg,#144F74,#159FC6);padding:26px 32px">
<div style="font-size:26px;font-weight:800;color:#ffffff">مسار برو <span style="color:#73AE46">●</span></div>
<div style="font-size:13px;color:#cfe8f3;margin-top:4px">كل طلب في مساره</div></td></tr>
<tr><td style="padding:30px 32px 8px">${greet("#123B3B")}${paras("#123B3B")}${btn("#159FC6", "#ffffff", "10px")}
</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #e6eff4">${foot("#5b7a8c", "#144F74", "#159FC6")}
</td></tr></table></td></tr></table></body></html>`;
  }

export function mailTemplateHtml(opts: { subject: string; bodyText: string; toName?: string; template?: string; button?: MailButton | null }): string {
  const t = MAIL_TEMPLATES.includes(opts.template as MailTemplate) ? opts.template : "official";
  const button = opts.button === undefined ? { label: "زيارة مسار برو", url: "https://msarpro.com" } : opts.button;
  return buildMailHtml(escHtml, opts.subject, opts.bodyText, opts.toName || "", t, button);
}

export const rich=(h:string)=>h.replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<i>$2</i>")
  .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g,'<a href="$2">$1</a>');
export const b64 = (s: string): string => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
export const b64wrap = (s: string): string => b64(s).replace(/(.{76})/g, "$1\r\n");
export const encWord = (s: string): string => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;

export interface MailAttachment { name: string; type?: string; data_b64: string; size?: number }
export interface OutMail { from: string; fromName: string; to: string; cc?: string; bcc?: string; subject: string; bodyText: string; bodyHtml: string; messageId: string; inReplyTo?: string | null; date?: Date; attachments?: MailAttachment[] }

export function buildMime(m: OutMail): string {
  const boundary = "msar-" + m.messageId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 32);
  const head = [
    `From: ${encWord(m.fromName)} <${m.from}>`,
    `To: <${m.to}>`,
    ...(m.cc ? [`Cc: ${m.cc}`] : []),
    `Subject: ${encWord(m.subject)}`,
    `Date: ${(m.date || new Date()).toUTCString()}`,
    `Message-ID: <${m.messageId}>`,
    ...(m.inReplyTo ? [`In-Reply-To: <${m.inReplyTo}>`, `References: <${m.inReplyTo}>`] : []),
    "MIME-Version: 1.0",
    `Content-Type: ${(m.attachments?.length ? "multipart/mixed" : "multipart/alternative")}; boundary="${boundary}"`,
  ].join("\r\n");
  const alt = "alt-" + boundary;
  const parts = m.attachments?.length ? [
    `--${boundary}`, `Content-Type: multipart/alternative; boundary="${alt}"`, "",
    `--${alt}`, 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.bodyText), "",
    `--${alt}`, 'Content-Type: text/html; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.bodyHtml), "",
    `--${alt}--`, "",
    ...m.attachments.flatMap((a) => [`--${boundary}`,
      `Content-Type: ${a.type || "application/octet-stream"}; name="${a.name.replace(/"/g, "")}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${a.name.replace(/"/g, "")}"`, "",
      String(a.data_b64 || "").replace(/(.{76})/g, "$1\r\n"), ""]),
    `--${boundary}--`, "",
  ] : [
    `--${boundary}`, 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.bodyText), "",
    `--${boundary}`, 'Content-Type: text/html; charset="utf-8"', "Content-Transfer-Encoding: base64", "", b64wrap(m.bodyHtml), "",
    `--${boundary}--`, "",
  ];
  return [head, "", ...parts].join("\r\n");
}

async function smtpExpect(conn: MailConn, codes: number[]): Promise<string> {
  let line = await conn.readLine();
  const code = parseInt(line.slice(0, 3), 10);
  while (/^\d{3}-/.test(line)) line = await conn.readLine(); // ردود متعددة الأسطر
  if (!codes.includes(code)) throw new Error(`SMTP ${code}: ${line.slice(4, 160)}`);
  return line;
}

export async function smtpSend(conn: MailConn, auth: { username: string; password: string }, mail: OutMail): Promise<void> {
  await smtpExpect(conn, [220]);
  await conn.write("EHLO msarpro.com\r\n"); await smtpExpect(conn, [250]);
  await conn.write("AUTH LOGIN\r\n"); await smtpExpect(conn, [334]);
  await conn.write(b64(auth.username) + "\r\n"); await smtpExpect(conn, [334]);
  await conn.write(b64(auth.password) + "\r\n"); await smtpExpect(conn, [235]);
  await conn.write(`MAIL FROM:<${mail.from}>\r\n`); await smtpExpect(conn, [250]);
  const rcpts = [mail.to, ...(mail.cc || "").split(","), ...(mail.bcc || "").split(",")]
    .map((x) => (x.match(/<([^>]+)>/)?.[1] || x).trim()).filter(Boolean);
  for (const r of [...new Set(rcpts)]) { await conn.write(`RCPT TO:<${r}>\r\n`); await smtpExpect(conn, [250, 251]); }
  await conn.write("DATA\r\n"); await smtpExpect(conn, [354]);
  const mime = buildMime(mail).replace(/^\./gm, ".."); // dot-stuffing
  await conn.write(mime + "\r\n.\r\n"); await smtpExpect(conn, [250]);
  try { await conn.write("QUIT\r\n"); } catch (_) { /* تجاهل */ }
  conn.close();
}

// ---------------------------------------------------------------- IMAP
const imapQuote = (s: string) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

async function imapCmd(conn: MailConn, tag: string, cmd: string): Promise<string[]> {
  await conn.write(`${tag} ${cmd}\r\n`);
  const lines: string[] = [];
  for (;;) {
    const line = await conn.readLine();
    if (line.startsWith(tag + " ")) {
      if (!line.startsWith(tag + " OK")) throw new Error(`IMAP: ${line.slice(0, 160)}`);
      return lines;
    }
    lines.push(line);
  }
}

export interface InMail { uid: number; flags: string; raw: string }

export async function imapFetchNew(conn: MailConn, auth: { username: string; password: string }, lastUid: number, limit = 50):
  Promise<{ uidValidity: number | null; messages: InMail[] }> {
  await conn.readLine(); // greeting
  await imapCmd(conn, "a1", `LOGIN ${imapQuote(auth.username)} ${imapQuote(auth.password)}`);
  const sel = await imapCmd(conn, "a2", "SELECT INBOX");
  let uidValidity: number | null = null;
  for (const l of sel) { const m = l.match(/UIDVALIDITY (\d+)/); if (m) uidValidity = Number(m[1]); }
  const search = await imapCmd(conn, "a3", `UID SEARCH UID ${lastUid + 1}:*`);
  let uids: number[] = [];
  for (const l of search) { const m = l.match(/^\* SEARCH(.*)$/); if (m) uids = m[1].trim().split(/\s+/).filter(Boolean).map(Number); }
  uids = uids.filter((u) => u > lastUid).sort((a, b) => a - b).slice(0, limit);
  const messages: InMail[] = [];
  let n = 4;
  for (const uid of uids) {
    const tag = "a" + n++;
    await conn.write(`${tag} UID FETCH ${uid} (FLAGS BODY.PEEK[])\r\n`);
    let flags = "", raw = "";
    for (;;) {
      const line = await conn.readLine();
      if (line.startsWith(tag + " ")) {
        if (!line.startsWith(tag + " OK")) throw new Error(`IMAP FETCH: ${line.slice(0, 160)}`);
        break;
      }
      const fm = line.match(/FLAGS \(([^)]*)\)/); if (fm) flags = fm[1];
      const lm = line.match(/\{(\d+)\}\s*$/);
      if (lm) raw = new TextDecoder().decode(await conn.readExact(Number(lm[1])));
    }
    if (raw) messages.push({ uid, flags, raw });
  }
  try { await imapCmd(conn, "a" + n, "LOGOUT"); } catch (_) { /* تجاهل */ }
  conn.close();
  return { uidValidity, messages };
}

// ---------------------------------------------------------------- تحليل رسالة واردة
export function decodeEncodedWords(s: string): string {
  return String(s || "").replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_, _cs, enc, data) => {
    try {
      if (enc.toLowerCase() === "b") {
        const bin = atob(data); const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
      }
      const qp = data.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_x, h) => String.fromCharCode(parseInt(h, 16)));
      return new TextDecoder().decode(Uint8Array.from(qp, (c: string) => c.charCodeAt(0)));
    } catch (_) { return data; }
  });
}

function decodeBody(body: string, enc: string): string {
  const e = (enc || "").toLowerCase();
  try {
    if (e === "base64") {
      const bin = atob(body.replace(/\s+/g, ""));
      return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    }
    if (e === "quoted-printable") {
      const qp = body.replace(/=\r?\n/g, "").replace(/=([0-9A-Fa-f]{2})/g, (_x, h) => String.fromCharCode(parseInt(h, 16)));
      return new TextDecoder().decode(Uint8Array.from(qp, (c: string) => c.charCodeAt(0)));
    }
  } catch (_) { /* أعد الخام */ }
  return body;
}

export interface ParsedMail { from: string; to: string; cc: string; subject: string; messageId: string | null; inReplyTo: string | null; date: string | null; text: string; html: string | null; attachments: MailAttachment[]; headers: string }

export function parseRawMail(raw: string): ParsedMail {
  const splitAt = raw.search(/\r?\n\r?\n/);
  const headRaw = splitAt >= 0 ? raw.slice(0, splitAt) : raw;
  const bodyRaw = splitAt >= 0 ? raw.slice(splitAt).replace(/^\r?\n\r?\n/, "") : "";
  const headers: Record<string, string> = {};
  for (const line of headRaw.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  const addr = (v: string) => { const m = (v || "").match(/<([^>]+)>/); return (m ? m[1] : v || "").trim().toLowerCase(); };
  const idOf = (v?: string) => { const m = (v || "").match(/<([^>]+)>/); return m ? m[1] : null; };
  let text = "", html: string | null = null; const attachments: MailAttachment[] = [];
  const ctype = headers["content-type"] || "text/plain";
  const boundary = ctype.match(/boundary="?([^";]+)"?/)?.[1];
  if (boundary && ctype.includes("multipart")) {
    for (const part of bodyRaw.split("--" + boundary)) {
      const pSplit = part.search(/\r?\n\r?\n/);
      if (pSplit < 0) continue;
      const pHead = part.slice(0, pSplit).toLowerCase();
      const pBody = part.slice(pSplit).replace(/^\r?\n\r?\n/, "").replace(/\r?\n--\s*$/, "");
      const enc = pHead.match(/content-transfer-encoding:\s*(\S+)/)?.[1] || "";
      if (pHead.includes("multipart/")) { const inner = parseRawMail(part.trim());
        if (!text) text = inner.text; if (!html) html = inner.html; attachments.push(...inner.attachments); continue; }
      const fname = pHead.match(/filename\*?="?([^";\n]+)"?/)?.[1] || pHead.match(/name="?([^";\n]+)"?/)?.[1];
      if (pHead.includes("content-disposition: attachment") || (fname && !pHead.includes("multipart/"))) {
        const data = enc === "base64" ? pBody.replace(/\s+/g, "") : b64(pBody);
        attachments.push({ name: decodeEncodedWords(fname || "attachment"), type: pHead.match(/content-type:\s*([^;\s]+)/)?.[1] || "application/octet-stream",
          data_b64: data.slice(0, 4000000), size: Math.floor(data.length * 3 / 4) });
      }
      else if (pHead.includes("text/plain") && !text) text = decodeBody(pBody.trim(), enc);
      else if (pHead.includes("text/html") && !html) html = decodeBody(pBody.trim(), enc);
    }
  } else if (ctype.includes("text/html")) {
    html = decodeBody(bodyRaw.trim(), headers["content-encoding"] || headers["content-transfer-encoding"] || "");
  } else {
    text = decodeBody(bodyRaw.trim(), headers["content-transfer-encoding"] || "");
  }
  if (!text && html) text = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    from: addr(headers["from"] || ""), to: addr(headers["to"] || ""), cc: headers["cc"] || "",
    subject: decodeEncodedWords(headers["subject"] || ""),
    messageId: idOf(headers["message-id"]), inReplyTo: idOf(headers["in-reply-to"]) || idOf(headers["references"]),
    date: headers["date"] || null, text: text.trim(), html, attachments, headers: headRaw.slice(0, 8000),
  };
}


// ---- ترجمة الرسائل الواردة (v104): عربي→إنجليزي، وغير العربي→عربي ----
export function detectTargetLang(text: string): "ar" | "en" {
  const t = String(text || "");
  const ar = (t.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (t.match(/[A-Za-z]/g) || []).length;
  return ar > en ? "en" : "ar";
}
export async function translateText(text: string, apiKey: string,
  fetchFn: typeof fetch = fetch): Promise<{ translation: string; lang: "ar" | "en" }> {
  if (!apiKey) throw new Error("الترجمة غير مفعّلة: مفتاح GEMINI_API_KEY غير موجود في بيئة الدوال");
  const lang = detectTargetLang(text);
  const target = lang === "ar" ? "Arabic" : "English";
  const r = await fetchFn("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `You are a professional translator. Translate the email message into ${target}. Output only the translation, preserving paragraphs, names, numbers and links. Do not add explanations.` }] },
      contents: [{ role: "user", parts: [{ text: String(text || "").slice(0, 12000) }] }],
      generationConfig: { temperature: 0.2, thinkingConfig: { thinkingBudget: 0 } },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`تعذرت الترجمة (${r.status})`);
  const translation = (j.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("").trim();
  if (!translation) throw new Error("تعذرت الترجمة: رد فارغ");
  return { translation, lang };
}

// ---- مساعد البريد بالذكاء الاصطناعي (v105): توليد رد / ترجمة احترافية / تحسين صياغة ----
// كل إجراء يرجع نصًا فقط للمراجعة والتعديل في المحرر؛ لا إرسال تلقائي أبدًا.
export type MailAiAction = "ai_reply" | "ai_translate" | "ai_improve";
export interface MailAiContext {
  text?: string;          // نص المدير الحالي (للترجمة/التحسين، أو ملاحظات للتوليد)
  originalText?: string;  // رسالة العميل / طلب التواصل
  threadText?: string;    // سياق خيط المحادثة
  fromName?: string;
  subject?: string;
}

// حقائق المنصة المعتمدة فقط — لا أسعار أو وعود خارجها
export const MSAR_FACTS = [
  "مسار برو: منصة توجيه طلبات وإدارة توصيل للمتاجر متعددة الفروع (توجيه الطلب لأقرب فرع، شاشة كاشير لكل فرع، تطبيق مندوب مع تتبع، طلبات واتساب بمنيو إلكتروني).",
  "باقات زد شاملة الضريبة شهريًا: الأساسية 69 ر.س لأول 3 أشهر ثم 86.25؛ النمو 89.70 لأول 3 أشهر ثم 149.50؛ الاحترافية 253 لأول 3 أشهر ثم 316.25.",
  "باقة واتساب المباشرة: 90.85 ر.س شهريًا شاملة الضريبة، مع تجربة 7 أيام.",
  "باقة الربط والتجهيز: 1,713.50 ر.س لمرة واحدة، وبخصم 50% حاليًا (856.75 ر.س) ضمن المتاجر المتبقية المحدودة.",
  "التسجيل: msarpro.com/signup — والدعم عبر info@msarpro.com.",
].join("\n");

export function buildAiPrompt(action: MailAiAction, ctx: MailAiContext): { system: string; user: string } {
  const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
  if (action === "ai_translate") {
    return {
      system: [
        "أنت مترجم أعمال محترف. حوّل نص البريد العربي التالي إلى إنجليزية أعمال طبيعية راقية كما يكتبها متحدث أصلي في مراسلات الشركات، لا ترجمة حرفية.",
        "حافظ على المعنى كاملًا وعلى الأسماء والأرقام والروابط والفقرات. لا تضف معلومات أو وعودًا أو تحيات أو توقيعًا غير موجود في الأصل.",
        "أخرج الترجمة فقط دون أي شرح.",
      ].join("\n"),
      user: clip(ctx.text, 12000),
    };
  }
  if (action === "ai_improve") {
    return {
      system: [
        "أنت محرر بريد أعمال محترف في مسار برو. افهم نص الرد التالي ثم حسّن صياغته ووضوحه واحترافيته وترتيبه.",
        "نفس لغة النص الأصلي ونفس المعنى تمامًا: لا تضف وعودًا أو أسعارًا أو معلومات جديدة، ولا تحذف أي معلومة جوهرية، وحافظ على الأسماء والأرقام والروابط.",
        "أسلوب مختصر واثق مهذب. لا تضف تحية باسم المستلم ولا توقيعًا (قالب البريد يضيفهما). أخرج النص المحسّن فقط دون شرح.",
      ].join("\n"),
      user: clip(ctx.text, 12000),
    };
  }
  const original = clip(ctx.originalText, 6000);
  const lang = original && detectTargetLang(original) === "ar" ? "English" : "العربية";
  return {
    system: [
      "أنت فريق مسار برو وتكتب مسودة رد بريد على عميل محتمل أو صاحب طلب تواصل، ليراجعها المدير ويعدّلها قبل الإرسال.",
      `اكتب الرد بـ${lang === "English" ? "الإنجليزية" : "العربية الفصيحة المبسطة بلهجة مهنية قريبة"} (نفس لغة رسالة العميل).`,
      "الأسلوب: مهني مختصر واثق، يجيب عن سؤال العميل مباشرة، بلا إطالة وبلا وعود مطلقة وبلا مبالغة تسويقية.",
      "استخدم فقط حقائق المنصة التالية عند الحاجة، ولا تخترع أسعارًا أو مزايا أو مواعيد خارجها؛ وإن سأل العميل عما لا تعرفه فاعرض أن يوضح احتياجه أو يجرّب المنصة بدل اختراع إجابة:",
      MSAR_FACTS,
      "لا تذكر زد إلا إن كانت رسالة العميل أو سياقها عن زد أصلًا.",
      "لا تبدأ بتحية فيها اسم المستلم ولا تختم بتوقيع (قالب البريد يضيف التحية والتذييل). اختم بخطوة تالية واحدة واضحة إن ناسبت.",
      "أخرج نص الرد فقط دون موضوع أو شرح.",
    ].join("\n"),
    user: [
      ctx.fromName ? `اسم المرسل: ${clip(ctx.fromName, 120)}` : "",
      ctx.subject ? `الموضوع: ${clip(ctx.subject, 200)}` : "",
      original ? `رسالة العميل / طلب التواصل:\n${original}` : "",
      ctx.threadText ? `سياق المحادثة السابقة:\n${clip(ctx.threadText, 6000)}` : "",
      ctx.text ? `ملاحظات أو مسودة المدير (ابنِ عليها ولا تتجاهلها):\n${clip(ctx.text, 4000)}` : "",
    ].filter(Boolean).join("\n\n"),
  };
}

export async function geminiText(system: string, user: string, apiKey: string,
  fetchFn: typeof fetch = fetch, temperature = 0.4): Promise<string> {
  if (!apiKey) throw new Error("الذكاء الاصطناعي غير مفعّل: مفتاح GEMINI_API_KEY غير موجود في بيئة الدوال");
  const r = await fetchFn("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature, thinkingConfig: { thinkingBudget: 0 } },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`تعذر طلب الذكاء الاصطناعي (${r.status})`);
  const text = (j.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("").trim();
  if (!text) throw new Error("تعذر طلب الذكاء الاصطناعي: رد فارغ");
  return text;
}

export async function aiMailText(action: MailAiAction, ctx: MailAiContext, apiKey: string,
  fetchFn: typeof fetch = fetch): Promise<string> {
  if (action !== "ai_reply" && !String(ctx.text ?? "").trim())
    throw new Error(action === "ai_translate" ? "اكتب النص العربي أولًا ثم اضغط الترجمة" : "اكتب ردك أولًا ثم اضغط التحسين");
  if (action === "ai_reply" && !String(ctx.originalText ?? "").trim() && !String(ctx.text ?? "").trim() && !String(ctx.subject ?? "").trim())
    throw new Error("لا يوجد سياق لتوليد الرد: افتح الرد من طلب تواصل أو رسالة واردة، أو اكتب موضوعًا وملاحظة");
  const { system, user } = buildAiPrompt(action, ctx);
  return geminiText(system, user, apiKey, fetchFn, action === "ai_reply" ? 0.5 : 0.25);
}
