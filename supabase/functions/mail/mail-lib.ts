// v103 [مدار]: مكتبة بريد مسار برو — قالب HTML، MIME، SMTP وIMAP بلا مكتبات خارجية.
// دوال نقية + بروتوكول على اتصال مجرد (readLine/readExact/write) قابل للمحاكاة في الاختبارات.

export interface MailConn {
  readLine(): Promise<string>;
  readExact(n: number): Promise<Uint8Array>;
  write(data: string): Promise<void>;
  close(): void;
}

export const escHtml = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

// قالب بريد احترافي بهوية مسار برو — نفس الشكل يظهر معاينةً في المنصة قبل الإرسال
export function mailTemplateHtml(opts: { subject: string; bodyText: string; toName?: string }): string {
  const paras = String(opts.bodyText || "").split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 14px;font-size:16px;line-height:1.9;color:#123B3B">${escHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
  const greet = opts.toName ? `<p style="margin:0 0 14px;font-size:16px;line-height:1.9;color:#123B3B">مرحبًا ${escHtml(opts.toName)}،</p>` : "";
  return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(opts.subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F9FB;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F9FB;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe7ee">
<tr><td style="background:linear-gradient(135deg,#144F74,#159FC6);padding:26px 32px">
<div style="font-size:26px;font-weight:800;color:#ffffff">مسار برو <span style="color:#73AE46">●</span></div>
<div style="font-size:13px;color:#cfe8f3;margin-top:4px">كل طلب في مساره</div></td></tr>
<tr><td style="padding:30px 32px 8px">${greet}${paras}
<p style="margin:22px 0 6px"><a href="https://msarpro.com" style="display:inline-block;background:#159FC6;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 26px;border-radius:10px">زيارة مسار برو</a></p>
</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid #e6eff4">
<div style="font-size:13px;color:#5b7a8c;line-height:1.9">مع خالص التحية،<br><b style="color:#144F74">فريق مسار برو</b><br>
<a href="mailto:info@msarpro.com" style="color:#159FC6;text-decoration:none">info@msarpro.com</a> · <a href="https://msarpro.com" style="color:#159FC6;text-decoration:none">msarpro.com</a></div>
<div style="font-size:11px;color:#93a9b6;margin-top:12px">مسار برو — ترخيص مهني FL-615669949 · نظم تقنية المعلومات</div>
</td></tr></table></td></tr></table></body></html>`;
}

export const b64 = (s: string): string => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
export const b64wrap = (s: string): string => b64(s).replace(/(.{76})/g, "$1\r\n");
export const encWord = (s: string): string => /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;

export interface OutMail { from: string; fromName: string; to: string; subject: string; bodyText: string; bodyHtml: string; messageId: string; inReplyTo?: string | null; date?: Date }

export function buildMime(m: OutMail): string {
  const boundary = "msar-" + m.messageId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 32);
  const head = [
    `From: ${encWord(m.fromName)} <${m.from}>`,
    `To: <${m.to}>`,
    `Subject: ${encWord(m.subject)}`,
    `Date: ${(m.date || new Date()).toUTCString()}`,
    `Message-ID: <${m.messageId}>`,
    ...(m.inReplyTo ? [`In-Reply-To: <${m.inReplyTo}>`, `References: <${m.inReplyTo}>`] : []),
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].join("\r\n");
  return [head, "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64", "",
    b64wrap(m.bodyText), "",
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: base64", "",
    b64wrap(m.bodyHtml), "",
    `--${boundary}--`, "",
  ].join("\r\n");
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
  await conn.write(`RCPT TO:<${mail.to}>\r\n`); await smtpExpect(conn, [250, 251]);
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

export interface ParsedMail { from: string; to: string; subject: string; messageId: string | null; inReplyTo: string | null; date: string | null; text: string; html: string | null }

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
  let text = "", html: string | null = null;
  const ctype = headers["content-type"] || "text/plain";
  const boundary = ctype.match(/boundary="?([^";]+)"?/)?.[1];
  if (boundary && ctype.includes("multipart")) {
    for (const part of bodyRaw.split("--" + boundary)) {
      const pSplit = part.search(/\r?\n\r?\n/);
      if (pSplit < 0) continue;
      const pHead = part.slice(0, pSplit).toLowerCase();
      const pBody = part.slice(pSplit).replace(/^\r?\n\r?\n/, "").replace(/\r?\n--\s*$/, "");
      const enc = pHead.match(/content-transfer-encoding:\s*(\S+)/)?.[1] || "";
      if (pHead.includes("text/plain") && !text) text = decodeBody(pBody.trim(), enc);
      else if (pHead.includes("text/html") && !html) html = decodeBody(pBody.trim(), enc);
    }
  } else if (ctype.includes("text/html")) {
    html = decodeBody(bodyRaw.trim(), headers["content-encoding"] || headers["content-transfer-encoding"] || "");
  } else {
    text = decodeBody(bodyRaw.trim(), headers["content-transfer-encoding"] || "");
  }
  if (!text && html) text = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    from: addr(headers["from"] || ""), to: addr(headers["to"] || ""),
    subject: decodeEncodedWords(headers["subject"] || ""),
    messageId: idOf(headers["message-id"]), inReplyTo: idOf(headers["in-reply-to"]) || idOf(headers["references"]),
    date: headers["date"] || null, text: text.trim(), html,
  };
}
