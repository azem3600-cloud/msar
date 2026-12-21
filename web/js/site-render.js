/* مسار — محرك عرض الموقع التعريفي (يشتغل في المتصفح وفي Node للتوليد المسبق للـ SEO) */
(function (root) {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  function merge(a, b) {
    if (!isObj(b)) return b === undefined ? a : b;
    const o = Array.isArray(a) ? a.slice() : { ...(a || {}) };
    for (const k of Object.keys(b)) o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k];
    return o;
  }
  const safeUrl = (u) => { const s = String(u || "").trim(); return /^(https?:|mailto:|tel:|#|[a-z0-9._\/-]+(\.html)?([?#].*)?$)/i.test(s) && !/^javascript:/i.test(s) ? s : "#"; };

  // ------------------------------------------------------------------ نصوص الواجهة
  const T = {
    ar: {
      dir: "rtl", other: "en", other_label: "English", other_href: "en", home: "./",
      nav: [["features", "المميزات"], ["how-it-works", "كيف يعمل"], ["roles", "لمن مسار"], ["pricing", "الأسعار"], ["whatsapp", "واتساب"], ["faq", "الأسئلة"], ["guide", "الدليل"]],
      login: "تسجيل الدخول", dashboard: "لوحة التحكم", start: "ابدأ مجاناً", menu: "القائمة",
      problem_k: "المشكلة والحل", before: "قبل مسار", after: "مع مسار",
      features_k: "المميزات", features_t: "منصة واحدة لكل رحلة الطلب", features_s: "من لحظة ما يطلب العميل في زد إلى لحظة التسليم — كل خطوة واضحة ومؤتمتة.",
      how_k: "كيف يعمل", how_t: "تبدأ خلال دقائق، مو أسابيع",
      roles_k: "لمن مسار", roles_t: "كل شخص في فريقك له شاشته",
      demo_k: "شاهد بنفسك", demo_t: "كل طلب يروح لأقرب فرع تلقائياً", demo_s: "محاكاة حية: طلبات تنزل على الخريطة، ومسار يحسب المسافة لكل فرع ويوجّهها للأقرب ضمن النطاق.",
      demo_log: "سجل التوجيه", demo_to: "→", km: "كم", out: "خارج النطاق — يحتاج قرارك",
      stats_k: "بالأرقام",
      integ_k: "التكاملات", integ_t: "يشتغل مع الأدوات اللي تستخدمها",
      pricing_k: "الأسعار", pricing_t: "باقات تناسب حجم تجارتك", monthly: "شهري", yearly: "سنوي", save: "وفّر", per: "شهرياً", custom: "حسب الطلب", popular: "الأكثر طلباً", billed_y: "تُدفع سنوياً",
      security_k: "الأمان والخصوصية", security_t: "بيانات متجرك في أمان",
      faq_k: "الأسئلة الشائعة", faq_t: "عندك سؤال؟ عندنا جواب",
      contact_k: "تواصل معنا",
      f_name: "الاسم", f_phone: "رقم الجوال", f_email: "الإيميل", f_store: "رابط المتجر", f_branches: "عدد الفروع", f_msg: "رسالتك (اختياري)", f_send: "أرسل الطلب", f_ok: "وصلنا طلبك ✅ بنتواصل معك قريباً", f_err: "تعذر الإرسال، حاول مرة ثانية",
      or_reach: "أو تواصل مباشرة",
      f_links: "روابط", f_legal: "قانوني", f_contact: "تواصل", terms: "شروط الاستخدام", privacy: "سياسة الخصوصية", guide: "دليل الاستخدام", support: "الدعم",
      rights: "جميع الحقوق محفوظة", made: "", updated: "آخر تحديث", toc: "المحتويات", back_home: "الرئيسية",
    },
    en: {
      dir: "ltr", other: "ar", other_label: "العربية", other_href: "./", home: "en",
      nav: [["en/features", "Features"], ["en/how-it-works", "How it works"], ["en/roles", "Who it's for"], ["en/pricing", "Pricing"], ["en/whatsapp", "WhatsApp"], ["en/faq", "FAQ"], ["guide?lang=en", "Guide"]],
      login: "Log in", dashboard: "Dashboard", start: "Start free", menu: "Menu",
      problem_k: "Problem & solution", before: "Before Msar", after: "With Msar",
      features_k: "Features", features_t: "One platform for the whole order journey", features_s: "From the moment a customer checks out on Zid to the moment of delivery — every step clear and automated.",
      how_k: "How it works", how_t: "Live in minutes, not weeks",
      roles_k: "Who it's for", roles_t: "Everyone on your team gets their own screen",
      demo_k: "See it in action", demo_t: "Every order goes to the nearest branch automatically", demo_s: "A live simulation: orders drop on the map, Msar measures the distance to each branch and routes them to the closest one in range.",
      demo_log: "Routing log", demo_to: "→", km: "km", out: "Out of range — needs your call",
      stats_k: "By the numbers",
      integ_k: "Integrations", integ_t: "Works with the tools you already use",
      pricing_k: "Pricing", pricing_t: "Plans that fit the size of your business", monthly: "Monthly", yearly: "Yearly", save: "Save", per: "/ month", custom: "Custom", popular: "Most popular", billed_y: "billed yearly",
      security_k: "Security & privacy", security_t: "Your store data stays safe",
      faq_k: "FAQ", faq_t: "Questions? We've got answers",
      contact_k: "Contact us",
      f_name: "Name", f_phone: "Mobile", f_email: "Email", f_store: "Store URL", f_branches: "Number of branches", f_msg: "Message (optional)", f_send: "Send request", f_ok: "Got it ✅ We'll be in touch soon", f_err: "Couldn't send, please try again",
      or_reach: "Or reach us directly",
      f_links: "Links", f_legal: "Legal", f_contact: "Contact", terms: "Terms of Use", privacy: "Privacy Policy", guide: "User Guide", support: "Support",
      rights: "All rights reserved", made: "", updated: "Last updated", toc: "Contents", back_home: "Home",
    },
  };

  // ------------------------------------------------------------------ أيقونات
  const P = {
    route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
    store: '<path d="M3 9l1.6-5h14.8L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3"/><path d="M10 20v-5h4v5"/>',
    scooter: '<circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="17" r="2.6"/><path d="M8.6 17h5.8l-2-7h-2.4"/><path d="M14.5 6h2.2l2.6 8.4"/><rect x="2.5" y="7" width="6" height="5" rx="1"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3"/><path d="M5 3v5h5M19 21v-5h-5"/>',
    radius: '<circle cx="12" cy="12" r="9" stroke-dasharray="2.5 2.5"/><circle cx="12" cy="12" r="2.4"/><path d="M13.8 10.6L19 7"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4M18 10v4"/>',
    chart: '<path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="7.5" r="2.5"/><path d="M16.5 13.2A5 5 0 0 1 21.5 18"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.8 2H4.2z"/><path d="M10 21h4"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
    shield: '<path d="M12 3l8 3v6c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.5 2.5M15 8l2 2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/>',
    chat: '<path d="M4 20l1.4-4.2A8 8 0 1 1 8.6 19z"/><path d="M9 10.5c.5 2 2 3.6 4 4.2l1.2-1.2 2 .8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.8 5.8 3.8 9s-1.2 6.2-3.8 9c-2.6-2.8-3.8-5.8-3.8-9S9.4 5.8 12 3z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plug: '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V4.5"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
    x_social: '<path d="M4 4l16 16M20 4L4 20"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
    tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.6 2.4 4.4 5 4.6"/>',
    snap: '<path d="M12 3c3 0 5 2.2 5 5.2v2.3l2 .8-1.6 1.2c.8 1.6 2 2.6 3.6 3-1 .9-2.4.8-3.4 1.4-.5 1.1-1.6 1.4-3 1.1-1.2.8-2 1-2.6 1s-1.4-.2-2.6-1c-1.4.3-2.5 0-3-1.1-1-.6-2.4-.5-3.4-1.4 1.6-.4 2.8-1.4 3.6-3L5 11.3l2-.8V8.2C7 5.2 9 3 12 3z"/>',
    youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9v6l5-3z"/>',
  };
  const ic = (n, cls) => `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.zap}</svg>`;

  // ------------------------------------------------------------------ ماركداون مبسّط وآمن
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${esc(safeUrl(u.replace(/&amp;/g, "&")))}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`)
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  const slug = (s, i) => "s" + i + "-" + String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);
  function md(src) {
    const lines = String(src || "").replace(/\r/g, "").split("\n");
    let out = "", list = null, para = [], hi = 0, code = null;
    const toc = [];
    const flushP = () => { if (para.length) { out += `<p>${inline(para.join(" "))}</p>`; para = []; } };
    const flushL = () => { if (list) { out += `</${list}>`; list = null; } };
    for (const raw of lines) {
      const l = raw.trimEnd();
      let m;
      if (/^```/.test(l.trim())) { if (code) { out += `<pre class="code" dir="ltr"><code>${esc(code.join("\n"))}</code></pre>`; code = null; } else { flushP(); flushL(); code = []; } continue; } // v85: كود
      if (code) { code.push(raw); continue; }
      if (!l.trim()) { flushP(); flushL(); continue; }
      if ((m = l.match(/^(#{1,3})\s+(.*)$/))) {
        flushP(); flushL();
        const lvl = Math.max(2, m[1].length), id = slug(m[2], hi++);
        if (lvl <= 3) toc.push({ id, t: m[2], lvl });
        out += `<h${lvl} id="${id}">${inline(m[2])}</h${lvl}>`; continue;
      }
      if (/^---+$/.test(l)) { flushP(); flushL(); out += "<hr>"; continue; }
      if ((m = l.match(/^>\s?(.*)$/))) { flushP(); flushL(); out += `<div class="note">${inline(m[1])}</div>`; continue; }
      if ((m = l.match(/^\s*[-*]\s+(.*)$/))) { flushP(); if (list !== "ul") { flushL(); out += "<ul>"; list = "ul"; } out += `<li>${inline(m[1])}</li>`; continue; }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { flushP(); if (list !== "ol") { flushL(); out += "<ol>"; list = "ol"; } out += `<li>${inline(m[1])}</li>`; continue; }
      flushL(); para.push(l.trim());
    }
    flushP(); flushL();
    return { html: out, toc };
  }

  // ------------------------------------------------------------------ أجزاء مشتركة
  const L = (o, k, lang) => (o ? o[`${k}_${lang}`] ?? o[`${k}_ar`] ?? "" : "");
  const brandName = (c, lang) => L(c.brand, "name", lang);

  // ---- صفحات الأقسام المستقلة (للأرشفة): كل قسم له رابط وعنوان ووصف خاص
  const SLUG = { features: "features", how: "how-it-works", roles: "roles", demo: "demo", pricing: "pricing", security: "security", faq: "faq", contact: "contact", whatsapp: "whatsapp", partners: "partners", integrations: "features", zid: "zid", try: "try" };
  const PAGES = ["features", "how", "roles", "demo", "pricing", "whatsapp", "security", "faq", "contact"];
  const PAGES_HIDDEN = ["partners", "zid", "try"]; // صفحات مفهرسة بدون ظهور في القوائم
  const secHref = (key, lang) => (lang === "en" ? "en/" : "") + (SLUG[key] || key);
  const fixLink = (u, lang) => { const m = /^#(\w+)$/.exec(String(u || "")); return m && SLUG[m[1]] ? secHref(m[1], lang) : u; };
  const META = {
    features: { ar: ["مميزات مسار: توجيه الطلبات لأقرب فرع وإدارة المناديب", "تعرّف على مميزات مسار لتجار زد: توجيه تلقائي لأقرب فرع، شاشة كاشير لكل فرع، تطبيق مندوب وتتبع مباشر، وربط مع زد بدون برمجة."], en: ["Msar features: nearest-branch order routing and driver management", "Explore Msar for Zid merchants: automatic nearest-branch routing, a cashier screen per branch, a driver app with live tracking, and no-code Zid integration."] },
    how: { ar: ["كيف يعمل مسار: من الطلب في زد إلى التسليم", "خطوات بسيطة تربط متجرك في زد بفروعك ومناديبك وتوجّه كل طلب لأقرب فرع تلقائياً."], en: ["How Msar works: from a Zid order to delivery", "A few simple steps connect your Zid store to your branches and drivers and route every order to the nearest branch automatically."] },
    roles: { ar: ["لمن مسار: للمدير والكاشير والمندوب", "مسار يخدم كل أدوار الفريق: لوحة تحكم للمدير، شاشة كاشير لكل فرع، وتطبيق للمندوب مع تتبع مباشر."], en: ["Who Msar is for: managers, cashiers and drivers", "Msar serves every role on your team: a manager dashboard, a cashier screen for each branch, and a driver app with live tracking."] },
    demo: { ar: ["تجربة مباشرة: شاهد مسار يوجّه الطلبات لأقرب فرع", "محاكاة حية توضح كيف يوزّع مسار الطلبات على الفروع حسب الأقرب."], en: ["Live demo: watch Msar route orders to the nearest branch", "A live simulation showing how Msar distributes orders across branches by distance."] },
    pricing: { ar: ["أسعار مسار: باقات للمتاجر من 75 ريال شهرياً", "باقات مسار لتجار زد مع رصيد طلبات شهري ومرونة في الترقية. الأسعار قبل الضريبة."], en: ["Msar pricing: plans from 75 SAR per month", "Msar plans for Zid merchants with a monthly order quota and flexible upgrades. Prices exclude VAT."] },
    whatsapp: { ar: ["نظام طلبات واتساب للمطاعم والمتاجر: منيو بالصور ومساعد ذكي — جديد", "استقبل طلبات عملائك على واتساب: رابط منيو بالصور مع أول رد، مساعد ذكي يرد ويرشّح، توجيه تلقائي لأقرب فرع وشاشة كاشير وتتبع المندوب. جرّب 7 أيام مجاناً بدون زد."], en: ["WhatsApp ordering system for restaurants and stores — New", "Take customer orders on WhatsApp: a photo menu link with the first reply, a smart assistant that answers and recommends, auto-routing to the nearest branch, a cashier screen and live driver tracking. 7-day free trial, no Zid needed."] },
    partners: { ar: ["شركاء مسار: التسويق بالعمولة ودخل شهري متكرر 30٪", "برنامج شركاء مسار برو للتسويق بالعمولة: اكسب 30٪ من اشتراك كل متجر أو مطعم تجيبه كل شهر طول ما هو مشترك. دخل تراكمي متكرر، تسجيل مجاني، رابط باسمك ولوحة لأرباحك."], en: ["Msar Partners: affiliate program with 30% recurring commission", "The Msar Pro affiliate program: earn 30% of every store or restaurant subscription you refer, every month for as long as they stay. Recurring income, free to join, your own link and earnings dashboard."] },
    security: { ar: ["الأمان والخصوصية في مسار", "كيف يحمي مسار بيانات متجرك وعملائك: صلاحيات الأدوار وعزل بيانات كل متجر."], en: ["Security and privacy at Msar", "How Msar protects your store and customer data: role-based access and per-store data isolation."] },
    faq: { ar: ["الأسئلة الشائعة عن مسار", "إجابات عن أكثر الأسئلة شيوعاً حول مسار وربطه مع زد والأسعار والتشغيل."], en: ["Msar frequently asked questions", "Answers to the most common questions about Msar, its Zid integration, pricing and operation."] },
    contact: { ar: ["تواصل مع مسار", "أرسل لنا طلبك أو استفسارك وسنتواصل معك قريباً."], en: ["Contact Msar", "Send us your request or question and we will get back to you soon."] },
    try: { ar: ["جرّب مسار بمطعمك: منيو إلكتروني وشات ذكي من صورة منيوك", "ارفع صورة منيو مطعمك أو متجرك، وخلال دقيقة تشوف منيو إلكتروني باسمك وتجرب الشات الذكي اللي يستقبل طلبات الواتساب، مجاناً وبدون تسجيل."], en: ["Try Msar with your own menu: a digital menu and smart chat from a photo", "Upload a photo of your menu and within a minute see a digital menu with your name and try the smart chat that takes WhatsApp orders, free and without signing up."] },
    zid: { ar: ["مسار برو في سوق تطبيقات زد: طريقة الاشتراك والتثبيت", "خطوات الاشتراك في مسار برو من لوحة متجرك في زد: تجربة مجانية، الباقات والأسعار شاملة الضريبة، وإكمال إعداد الفروع."], en: ["Msar Pro in the Zid App Market: how to subscribe and install", "Steps to subscribe to Msar Pro from your Zid store dashboard: a free trial, plans and VAT-inclusive prices, and finishing branch setup."] },
  };

  function header(c, lang, onLanding, altHref) {
    const t = T[lang], pre = onLanding ? "" : (lang === "en" ? "en" : "./");
    const otherHref = altHref || (onLanding ? t.other_href : (lang === "en" ? location_swap("ar") : location_swap("en")));
    const navs = t.nav.map(([h, l]) => `<a href="${h.startsWith("#") ? pre + h : h}">${esc(l)}${/whatsapp$/.test(h) ? newBadge(lang) : ""}</a>`).join("");
    const ann = c.announce?.on && c.sections?.announce !== false && (c.announce[lang] || c.announce.ar)
      ? `<div class="ann"><a href="${esc(safeUrl(fixLink(c.announce.link || "#", lang)))}">${esc(c.announce[lang] || c.announce.ar)} <span class="ann-go">${ic("arrow")}</span></a></div>` : "";
    return `${ann}<header class="hdr" id="hdr"><div class="wrap hdr-in">
      <a class="logo" href="${t.home}" aria-label="${esc(brandName(c, lang))}"><img src="${esc(c.brand.logo)}" alt="" width="40" height="40"><span>${esc(brandName(c, lang))}</span></a>
      <nav class="nav" id="nav" aria-label="main">${navs}<span class="nav-act"><a class="btn-s btn-ghost" href="${esc(safeUrl(c.links.login))}" data-login>${esc(t.login)}</a><a class="btn-s btn-pri" href="${esc(safeUrl(fixLink(c.links.zid_app || c.links.start, lang)))}">${esc(t.start)}</a></span></nav>
      <div class="hdr-act">
        <a class="lang" href="${esc(otherHref)}" hreflang="${t.other}" data-lang-switch>${ic("globe")}<span>${t.other_label}</span></a>
        <a class="btn-s btn-ghost" href="${esc(safeUrl(c.links.login))}" data-login>${esc(t.login)}</a>
        <a class="btn-s btn-pri" href="${esc(safeUrl(fixLink(c.links.zid_app || c.links.start, lang)))}">${esc(t.start)}</a>
        <button class="burger" id="burger" aria-label="${t.menu}" aria-expanded="false">${ic("menu")}</button>
      </div></div></header>`;
  }
  // لصفحات الوثائق: نفس الصفحة باللغة الثانية
  function location_swap(to) { return `?lang=${to}`; }

  function footer(c, lang) {
    const t = T[lang], k = c.links, q = lang === "en" ? "?lang=en" : "";
    const soc = [["twitter", "x_social", "X"], ["instagram", "insta", "Instagram"], ["linkedin", "linkedin", "LinkedIn"], ["tiktok", "tiktok", "TikTok"], ["snapchat", "snap", "Snapchat"], ["youtube", "youtube", "YouTube"]]
      .filter(([f]) => k[f]).map(([f, i, n]) => `<a href="${esc(safeUrl(k[f]))}" target="_blank" rel="noopener" aria-label="${n}">${ic(i)}</a>`).join("");
    const wa = k.whatsapp ? `https://wa.me/${String(k.whatsapp).replace(/\D/g, "")}` : "";
    return `<footer class="ftr"><div class="wrap ftr-grid">
      <div class="ftr-brand"><a class="logo logo-inv" href="${t.home}"><img src="${esc(c.brand.logo)}" alt="" width="40" height="40"><span>${esc(brandName(c, lang))}</span></a>
        <p>${esc(L(c.brand, "about", lang) || L(c.seo, "desc", lang))}</p>${soc ? `<div class="soc">${soc}</div>` : ""}</div>
      <div><h4>${t.f_links}</h4>${t.nav.slice(0, 5).map(([h, l]) => `<a href="${h.startsWith("#") ? t.home + h : h}">${esc(l)}</a>`).join("")}<a href="${lang === "en" ? "en/blog" : "blog"}">${lang === "en" ? "Blog" : "المدونة"}</a>${lang === "en" ? "" : '<a href="tools/whatsapp-order-cost/">حاسبة تكلفة طلبات واتساب</a><a href="tools/delivery-commission/">حاسبة عمولة التوصيل</a>'}<a href="${secHref("zid", lang)}">${c.zid ? L(c.zid, "card_k", lang) : (lang === "en" ? "Our partners" : "شركاؤنا")}</a></div>
      <div><h4>${t.f_legal}</h4><a href="terms${q}">${t.terms}</a><a href="privacy${q}">${t.privacy}</a><a href="guide${q}">${t.guide}</a><a href="developers${q}">${lang === "en" ? "Developers (API)" : "المطورين والربط (API)"}</a><a href="support${q}">${t.support}</a><a href="data-deletion${q}">${lang === "en" ? "Data deletion" : "حذف البيانات"}</a><a href="${lang === "en" ? "en/partners" : "partners"}" class="ftr-soft">${lang === "en" ? "Partners" : "شركاء مسار"}</a></div>
      <div><h4>${t.f_contact}</h4>${k.email ? `<a href="mailto:${esc(k.email)}">${ic("mail")} <span dir="ltr">${esc(k.email)}</span></a>` : ""}
        ${wa ? `<a href="${wa}" target="_blank" rel="noopener">${ic("chat")} <span dir="ltr">${esc(k.whatsapp)}</span></a>` : ""}
        ${k.phone ? `<a href="tel:${esc(k.phone)}">${ic("phone")} <span dir="ltr">${esc(k.phone)}</span></a>` : ""}
        ${k.legal_show && L(k, "company", lang) ? `<p class="ftr-co">${esc(L(k, "company", lang))}<br>${esc(L(k, "address", lang) || "")}${L(k, "reg", lang) ? `<br><span dir="ltr">${esc(L(k, "reg", lang))}</span>` : ""}</p>` : ""}</div>
    </div><div class="wrap ftr-bot"><span>© <span data-year>2026</span> ${esc(brandName(c, lang))} — ${t.rights}</span>${t.made ? `<span>${t.made}</span>` : ""}</div></footer>`;
  }

  const NEW_UNTIL = "2026-12-20"; // شارة «جديد» تختفي تلقائياً بعد هذا التاريخ (البناء + المتصفح)
  const newBadge = (lang) => (new Date().toISOString().slice(0, 10) > NEW_UNTIL ? "" : `<span class="new-b" data-new-until="${NEW_UNTIL}">${lang === "en" ? "New" : "جديد"}</span>`);
  const soonTxt = (lang) => (lang === "en" ? "Coming soon" : "قريباً");
  const sec = (c, key, html) => (c.sections?.[key] === false ? "" : html);
  const head = (k, title, sub) => `<div class="sh reveal"><span class="kicker">${esc(k)}</span><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>`;


  // فيديو الشرح: صورة + زر تشغيل، ويتحمّل iframe يوتيوب فقط عند الضغط (أخف على الجوال)
  function videoSec(c, lang) {
    const v = c.video; if (!v || !v.id || !/^[\w-]{6,20}$/.test(v.id)) return "";
    const yt = `https://www.youtube.com/watch?v=${v.id}`, ttl = L(v, "title", lang);
    return sec(c, "video", `<section class="sect vid-sect" id="video"><div class="wrap">
      ${head(L(v, "kicker", lang), ttl, L(v, "sub", lang))}
      <div class="vid reveal" data-vid="${esc(v.id)}">
        <button type="button" class="vid-play" aria-label="${esc(L(v, "play", lang))}: ${esc(ttl)}">
          <img src="${esc(v.poster)}" alt="${esc(ttl)}" width="1280" height="720" loading="lazy" decoding="async">
          <span class="vid-btn" aria-hidden="true">${ic("play")}</span>
        </button>
        <noscript><a class="btn btn-pri" href="${yt}" target="_blank" rel="noopener">${esc(L(v, "open", lang))}</a></noscript>
      </div>
      <p class="vid-alt"><a href="${yt}" target="_blank" rel="noopener">${esc(L(v, "open", lang))} ${ic("arrow", "flip")}</a></p>
    </div></section>`);
  }

  // ------------------------------------------------------------------ حاسبة التوفير (تقديرية)
  function calcHtml(c, lang) {
    const k = c.calc; if (!k) return "";
    const EN = lang === "en", tr = (a, e) => (EN ? e : a);
    const f = (id, lbl, v, min, max, step) => `<label><span>${esc(lbl)}</span><input type="number" inputmode="decimal" data-calc="${id}" value="${esc(v)}" min="${min}" max="${max}" step="${step}"></label>`;
    const plans = ((c.pricing || {}).plans || []).filter((p) => p.price != null && p.price !== "").map((p) => ({ n: L(p, "name", lang), price: Number(p.price) }));
    return `<div class="calc reveal" id="calc" data-plans='${esc(JSON.stringify(plans))}' data-lang="${lang}">
      <h3>${esc(tr("🧮 احسب وش يوفّر لك مسار", "🧮 Estimate what Msar saves you"))}</h3>
      <p class="small">${esc(tr("حط أرقامك: كم دقيقة تروح على كل طلب في التوزيع والاتصال بالمندوب ومتابعة العميل؟", "Enter your numbers: how many minutes go into dispatching, calling the driver and updating the customer per order?"))}</p>
      <div class="calc-in">${f("branches", tr("عدد الفروع", "Branches"), k.branches, 1, 200, 1)}${f("orders", tr("طلبات التوصيل يومياً", "Delivery orders per day"), k.orders, 1, 5000, 1)}${f("minutes", tr("دقائق متابعة يدوية لكل طلب", "Manual minutes per order"), k.minutes, 0.5, 30, 0.5)}${f("rate", tr("تكلفة ساعة الموظف (ر.س)", "Staff cost per hour (SAR)"), k.rate, 5, 500, 1)}</div>
      <div class="calc-out" aria-live="polite"><div><b data-calc-o="hours">—</b><span>${esc(tr("ساعة شغل يدوي بالشهر", "manual hours a month"))}</span></div><div><b data-calc-o="value">—</b><span>${esc(tr("ر.س قيمتها بالشهر", "SAR worth per month"))}</span></div><div><b data-calc-o="plan">—</b><span data-calc-o="planp">${esc(tr("الباقة المناسبة", "Suitable plan"))}</span></div></div>
      <p class="pnote">${esc(tr("تقدير تقريبي حسب الأرقام اللي تدخلها، مو وعد. الباقة المقترحة حسب عدد الطلبات والفروع، والأسعار قبل الضريبة.", "A rough estimate based on your inputs, not a promise. The suggested plan follows your order volume and branches; prices exclude VAT."))}</p></div>`;
  }

  // ------------------------------------------------------------------ الصفحة الرئيسية
  function landing(c, lang, which) {
    const t = T[lang], h = c.hero;
    const title = L(h, "title", lang);
    const tl = L(c.brand, "tagline", lang);
    // نلوّن آخر كلمة في العنوان
    const tw = title.split(" ");
    const titleHtml = tw.length > 1 ? `${esc(tw.slice(0, -1).join(" "))} <span class="grad">${esc(tw[tw.length - 1])}</span>` : `<span class="grad">${esc(title)}</span>`;
    const startHref = esc(safeUrl(fixLink(c.links.zid_app || c.links.start, lang)));

    const hero = sec(c, "hero", `<section class="hero" id="top">
      <div class="hero-bg" aria-hidden="true">${roadBg()}</div>
      <div class="wrap hero-in">
        <div class="hero-txt">
          <span class="pill reveal">${ic("zap")} ${esc(L(h, "badge", lang))}</span>
          <h1 class="reveal">${titleHtml}</h1>
          <p class="lead reveal">${esc(L(h, "sub", lang))}</p>
          <div class="hero-cta reveal">
            <a class="btn btn-pri btn-lg" href="${c.paths ? "#start" : startHref}">${esc(L(h, "cta1", lang))} ${ic("arrow", "flip")}</a>
            <a class="btn btn-out btn-lg" href="${c.video?.id && c.sections?.video !== false ? "#video" : secHref("demo", lang)}">${ic("play")} ${esc(L(h, "cta2", lang))}</a>
          </div>
          <ul class="hero-ticks reveal">${(c.trust?.[lang] || []).slice(0, 3).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul>
        </div>
        <div class="hero-vis reveal">
          <div class="hero-frame">${h.image ? `<img class="hero-img" src="${esc(h.image)}" alt="${esc(tl)}" width="1200" height="900" fetchpriority="high" onerror="this.remove()">` : ""}${heroScene()}</div>
          <div class="float f1" data-cycle>
            <div class="f-ic f-blue">${ic("bell")}</div><div><b data-c-title>${lang === "en" ? "New order #10428" : "طلب جديد #10428"}</b><small data-c-sub>${lang === "en" ? "Routed to Al-Shati branch · 2.3 km" : "تم توجيهه لفرع الشاطئ · 2.3 كم"}</small></div></div>
          <div class="float f2"><div class="f-ic f-green">${ic("scooter")}</div><div><b>${lang === "en" ? "Out for delivery" : "جاري التوصيل"}</b><small>${lang === "en" ? "ETA 12 min" : "يوصل خلال 12 دقيقة"}</small></div><span class="live"></span></div>
          <div class="float f3"><div class="f-ic f-orange">${ic("sync")}</div><div><b>${lang === "en" ? "Synced with Zid" : "تحدّثت الحالة في زد"}</b><small>${lang === "en" ? "Delivered ✓" : "تم التوصيل ✓"}</small></div></div>
        </div>
      </div></section>`);

    const trust = sec(c, "trust", `<section class="trust"><div class="marq" aria-hidden="false"><div class="marq-in">${[0, 1].map(() => (c.trust?.[lang] || []).map((x) => `<span>${ic("check")} ${esc(x)}</span>`).join("")).join("")}</div></div></section>`);

    const problem = sec(c, "problem", `<section class="sect" id="problem"><div class="wrap">
      ${head(t.problem_k, L(c.problem, "title", lang))}
      <div class="ba">${(c.problem?.items || []).map((it, i) => `<div class="ba-row reveal" style="--d:${i * 90}ms">
        <div class="ba-bad"><span class="ba-tag">${ic("x")} ${t.before}</span><p>${esc(L(it, "bad", lang))}</p></div>
        <div class="ba-arrow">${ic("arrow", "flip")}</div>
        <div class="ba-good"><span class="ba-tag">${ic("check")} ${t.after}</span><p>${esc(L(it, "good", lang))}</p></div></div>`).join("")}</div>
    </div></section>`);

    const features = sec(c, "features", `<section class="sect sect-alt" id="features"><div class="wrap">
      ${head(t.features_k, t.features_t, t.features_s)}
      <div class="fgrid">${(c.features || []).map((f, i) => `<article class="fcard reveal" style="--d:${(i % 4) * 70}ms">
        <div class="fic c${i % 4}">${ic(f.icon)}</div><h3>${esc(L(f, "t", lang))}</h3><p>${esc(L(f, "d", lang))}</p></article>`).join("")}</div>
    </div></section>`);

    const how = sec(c, "how", `<section class="sect" id="how"><div class="wrap">
      ${head(t.how_k, t.how_t)}
      <ol class="steps">${(c.steps || []).map((s, i) => `<li class="step reveal" style="--d:${i * 120}ms"><span class="step-n">${i + 1}</span><h3>${esc(L(s, "t", lang))}</h3><p>${esc(L(s, "d", lang))}</p></li>`).join("")}</ol>
    </div></section>`);

    const roles = sec(c, "roles", `<section class="sect sect-alt" id="roles"><div class="wrap">
      ${head(t.roles_k, t.roles_t)}
      <div class="tabs reveal" role="tablist">${(c.roles || []).map((r, i) => `<button role="tab" class="tab${i ? "" : " on"}" data-tab="${i}" aria-selected="${!i}">${ic(r.icon)} ${esc(L(r, "t", lang))}</button>`).join("")}</div>
      ${(c.roles || []).map((r, i) => `<div class="tabp${i ? "" : " on"}" data-panel="${i}" role="tabpanel">
        <div class="tabp-img">${r.img ? `<img src="${esc(r.img)}" alt="${esc(L(r, "t", lang))}" loading="lazy" width="1200" height="900" onerror="this.parentNode.classList.add('noimg');this.remove()">` : ""}<div class="tabp-ph">${ic(r.icon)}</div></div>
        <div class="tabp-txt"><h3>${esc(L(r, "t", lang))}</h3><ul class="checks">${(r[lang] || r.ar || []).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul>
          <a class="btn btn-pri" href="${startHref}">${esc(t.start)} ${ic("arrow", "flip")}</a></div></div>`).join("")}
    </div></section>`);

    const demo = sec(c, "demo", `<section class="sect demo-s" id="demo"><div class="wrap">
      ${head(t.demo_k, t.demo_t, t.demo_s)}
      <div class="demo reveal"><div class="demo-map"><svg id="demo-svg" viewBox="0 0 640 400" role="img" aria-label="${esc(t.demo_t)}">${demoBase(lang)}</svg></div>
        <aside class="demo-log"><h4>${ic("route")} ${t.demo_log}</h4><ul id="demo-log"></ul></aside></div>
    </div></section>`);

    const stats = sec(c, "stats", `<section class="stats-s"><div class="wrap stats">${(c.stats || []).map((s, i) => `<div class="stat reveal" style="--d:${i * 90}ms">
      <div class="stat-v"><span data-count="${esc(s.v)}">${esc(s.v)}</span><small>${esc(L(s, "s", lang))}</small></div><p>${esc(L(s, "l", lang))}</p></div>`).join("")}</div></section>`);

    const integ = sec(c, "integrations", `<section class="sect" id="integrations"><div class="wrap">
      ${head(t.integ_k, t.integ_t)}
      <div class="${c.integrations?.img ? "int-grid" : ""}">${c.integrations?.img ? `<div class="int-img reveal"><img src="${esc(c.integrations.img)}" alt="${esc(t.integ_t)}" loading="lazy" width="1200" height="900" onerror="this.parentNode.remove()"></div>` : ""}
      <div class="integ">${(c.integrations?.[lang] || []).map((x, i) => `<div class="int reveal" style="--d:${i * 70}ms"><div class="int-ic">${ic(["plug", "map", "chat", "chart", "layers"][i % 5])}</div><b>${esc(x.n)}</b><span>${esc(x.s)}</span></div>`).join("")}</div></div>
    </div></section>`);

    const pr = c.pricing || {};
    const cur = L(pr, "currency", lang);
    const pricing = sec(c, "pricing", `<section class="sect sect-alt" id="pricing"><div class="wrap">
      ${head(t.pricing_k, t.pricing_t)}
      ${pr.yearly_discount ? `<div class="bill reveal" role="group"><button class="on" data-bill="m">${t.monthly}</button><button data-bill="y">${t.yearly}${pr.yearly_discount ? ` <em>${t.save} ${esc(pr.yearly_discount)}%</em>` : ""}</button></div>` : ""}
      ${c.zid ? `<div class="plan-zid reveal"><span class="logo-tile sm"><img src="img/partners/zid-${lang}.svg" alt="${esc(lang === "en" ? "Zid" : "زد")}" width="44" height="21" loading="lazy"></span><p>${esc(L(c.zid, "banner", lang))}</p><a class="btn btn-out" href="${secHref("zid", lang)}">${esc(L(c.zid, "banner_btn", lang))}</a></div>` : ""}
      <div class="plans">${(pr.plans || []).map((p, i) => {
        const m = p.price === null || p.price === "" || p.price === undefined ? null : Number(p.price);
        const y = m === null ? null : Math.round(m * (1 - (Number(pr.yearly_discount) || 0) / 100));
        return `<div class="plan reveal${p.featured ? " feat" : ""}" style="--d:${i * 90}ms">${p.featured ? `<span class="plan-badge">${t.popular}</span>` : ""}
          <h3>${esc(L(p, "name", lang))}</h3><p class="plan-d">${esc(L(p, "desc", lang))}</p>
          <div class="price">${m === null ? `<b class="custom">${t.custom}</b>` : `<b data-m="${m}" data-y="${y}">${m}</b><span>${esc(cur)} ${t.per}</span>`}</div>
          <div class="plan-y">${m === null || !pr.yearly_discount ? "&nbsp;" : t.billed_y}</div>
          <a class="btn ${p.featured ? "btn-pri" : "btn-out"} btn-block" href="${m === null ? secHref("contact", lang) : secHref("zid", lang)}">${esc(L(p, "cta", lang))}</a>
          <ul class="checks">${(p[`f_${lang}`] || p.f_ar || []).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul></div>`; }).join("")}</div>
      ${pr.wa_note_ar ? `<div class="plan-wa reveal"><span>${ic("chat")}</span><div><b>${esc(L(pr, "wa_note", lang))}</b><p>${esc(L(pr, "wa_sub", lang))}</p></div><a class="btn btn-out btn-s" href="${secHref("whatsapp", lang)}">${esc(lang === "en" ? "New · Learn more" : "جديد · اعرف أكثر")}</a></div>` : ""}
      <p class="pnote reveal">${esc(L(pr, "note", lang))}</p>
      ${calcHtml(c, lang)}
    </div></section>`);

    const security = sec(c, "security", `<section class="sect sec-dark" id="security"><div class="wrap sec-grid">
      <div class="sec-vis reveal" aria-hidden="true">${c.security?.img ? `<img src="${esc(c.security.img)}" alt="" loading="lazy" width="1000" height="1000" onerror="this.remove()">` : ""}<div class="shield">${ic("shield")}</div><span class="orb o1">${ic("lock")}</span><span class="orb o2">${ic("key")}</span><span class="orb o3">${ic("eye")}</span></div>
      <div>${head(t.security_k, t.security_t)}<div class="sec-list">${(c.security?.[lang] || []).map((s, i) => `<div class="sec-it reveal" style="--d:${i * 80}ms"><span>${ic(["layers", "lock", "users", "key"][i % 4])}</span><div><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></div></div>`).join("")}</div></div>
    </div></section>`);

    const faq = sec(c, "faq", `<section class="sect" id="faq"><div class="wrap narrow">
      ${head(t.faq_k, t.faq_t)}
      <div class="faq">${(c.faq || []).map((f) => `<details class="reveal"><summary>${esc(L(f, "q", lang))}<span class="pm"></span></summary><div class="ans">${esc(L(f, "a", lang))}</div></details>`).join("")}</div>
    </div></section>`);

    // ---- الطلب عبر واتساب (جديد): عرض تفاعلي (جوال العميل + لوحة التحكم)
    const W = c.wa || {}, soon = L(W, "badge", lang), EN = lang === "en";
    const tr = (ar, en) => (EN ? en : ar);
    const signupHref = lang === "en" ? "signup?lang=en" : "signup";
    const soonBtn = `<a class="btn btn-pri btn-lg" href="${signupHref}" data-ev="wa_trial_click">${ic("chat")} ${esc(L(W, "trial", lang) || tr("جرّب 7 أيام مجاناً", "Try it free for 7 days"))}</a>`;
    const zidBtn = `<a class="btn btn-out btn-lg" href="${esc(safeUrl(c.links.zid_market || ""))}" target="_blank" rel="noopener">${esc(tr("عندك متجر زد؟ مشمولة في النمو والاحترافية", "On Zid? Included in Growth & Pro"))}</a>`;
    const tryBtn = (cls = "btn-out") => `<a class="btn ${cls} btn-lg" href="${secHref("try", lang)}" data-fx="try_menu" hidden>🍽️ ${esc(tr("جرّب بمطعمك", "Try with your menu"))}</a>`;
    const waStore = brandName(c, lang);
    const msgs = [
      ["in", tr("السلام عليكم، وش عندكم اليوم؟", "Hi! What do you have today?")],
      ["out", tr(`وعليكم السلام، حياك في ${waStore} 👋 تفضل المنيو بالصور 👇`, `Welcome to ${waStore} 👋 Here's our photo menu 👇`), tr("🍽️ فتح المنيو", "🍽️ Open menu")],
      ["in", tr("🛒 طلبي: 2 × برجر دبل · 1 × بطاطس", "🛒 My order: 2 × Double Burger · 1 × Fries")],
      ["out", tr("اختيار موفق 👌 الأكثر طلباً معها مشروب بارد، أضيفه؟", "Great pick 👌 Most people add a cold drink — add one?"), "", [tr("➕ أضف", "➕ Add"), tr("لا، شكراً", "No, thanks")]],
      ["in", tr("لا، شكراً", "No, thanks")],
      ["out", tr("تمام، أرسل موقعك 📍 ونوصله من أقرب فرع", "Sure — share your location 📍 and we'll send it from the nearest branch")],
      ["in", tr("📍 موقعي الحالي", "📍 My current location"), "", null, "loc"],
      ["out", tr("✅ تم تأكيد طلبك #1042\nفرع العليا · المجموع ٥٨ ر.س", "✅ Order #1042 confirmed\nOlaya branch · Total 58 SAR"), "", null, "ok"],
      ["out", tr("🛵 طلبك عند المندوب وبيطلع لك قريباً", "🛵 Your order is with the driver and on its way"), tr("📍 تتبع الطلب", "📍 Track order")],
    ];
    const bub = ([d, t, cta, btns, kind]) => `<div class="wd-m ${d}${kind ? " " + kind : ""}"><p>${esc(t).replace(/\n/g, "<br>")}</p>${cta ? `<span class="wd-cta">${esc(cta)}</span>` : ""}${btns ? `<span class="wd-btns">${btns.map((b) => `<i>${esc(b)}</i>`).join("")}</span>` : ""}<small>${d === "in" ? "✓✓" : ""}</small></div>`;
    const waPhone = `<div class="wd-phone" data-wd-phone><div class="wd-notch"></div>
      <div class="wd-top"><span class="wd-av">${ic("chat")}</span><div><b>${esc(waStore)}</b><small>${tr("حساب أعمال · يرد فوراً", "Business account · replies instantly")}</small></div></div>
      <div class="wd-chat" data-wd-chat>${msgs.map(bub).join("")}<div class="wd-typing" aria-hidden="true"><i></i><i></i><i></i></div></div>
      <div class="wd-input"><span>${tr("اكتب رسالة", "Type a message")}</span>${ic("arrow")}</div></div>`;
    const conv = [[tr("نورة", "Noura"), tr("طلب جديد #1042 · ٥٨ ر.س", "New order #1042 · 58 SAR"), "new", tr("البوت", "Bot")], [tr("خالد", "Khaled"), tr("أبي اثنين شاورما…", "Two shawarmas please…"), "bot", tr("البوت", "Bot")], [tr("سارة", "Sara"), tr("وين طلبي؟", "Where's my order?"), "me", tr("أنت", "You")], [tr("فهد", "Fahad"), tr("شكراً 🙏", "Thanks 🙏"), "", tr("البوت", "Bot")]];
    const dashTabs = [tr("📨 المحادثات", "📨 Chats"), tr("🍽️ المنيو", "🍽️ Menu"), tr("🤖 الشات الذكي", "🤖 Smart chat"), tr("🧩 القوالب", "🧩 Templates"), tr("🔌 الربط", "🔌 Link")];
    const waDash = `<div class="wd-dash" data-wd-dash>
      <div class="wd-dbar"><i></i><i></i><i></i><span>msarpro.com/app#wa</span></div>
      <div class="wd-dbody"><aside class="wd-dside"><b>${tr("الواتساب", "WhatsApp")}</b>${dashTabs.map((t, k) => `<span class="${k ? "" : "on"}">${esc(t)}</span>`).join("")}<em class="wd-live"><i></i>${tr("الشات الذكي يعمل", "Smart chat on")}</em></aside>
      <div class="wd-dlist">${conv.map(([n, m, st, who], k) => `<div class="wd-c${k ? "" : " on"}"><span class="wd-cav">${esc(n.slice(0, 1))}</span><div><b>${esc(n)}</b><small>${esc(m)}</small></div><em class="wd-tag ${st}">${st === "new" ? tr("طلب", "Order") : esc(who)}</em></div>`).join("")}</div>
      <div class="wd-dmain"><div class="wd-ord"><div class="wd-ordh"><b>${tr("طلب #1042", "Order #1042")}</b><span class="wd-src">${tr("واتساب", "WhatsApp")}</span></div>
        <ul><li><span>2 × ${tr("برجر دبل", "Double Burger")}</span><b>${tr("٤٦", "46")}</b></li><li><span>1 × ${tr("بطاطس", "Fries")}</span><b>${tr("١٢", "12")}</b></li></ul>
        <div class="wd-route">${ic("route")} ${tr("توجّه تلقائياً: فرع العليا · ٢٫١ كم", "Auto-routed: Olaya branch · 2.1 km")}</div>
        <div class="wd-acts"><span class="wd-b pri">${tr("قبول وتجهيز", "Accept & prepare")}</span><span class="wd-b">${tr("تولَّ المحادثة", "Take over chat")}</span><span class="wd-b">${tr("إيقاف البوت ساعة", "Pause bot 1h")}</span></div></div></div></div></div>`;
    const waDemo = (big) => `<div class="wd${big ? " wd-big" : ""}" data-wd aria-label="${esc(tr("مثال تفاعلي لخدمة الطلب عبر واتساب", "Interactive WhatsApp ordering demo"))}">
      <div class="wd-tabs" role="tablist"><button type="button" role="tab" class="on" aria-selected="true" data-wd-tab="phone">${tr("📱 جوال العميل", "📱 Customer's phone")}</button><button type="button" role="tab" aria-selected="false" data-wd-tab="dash">${tr("🖥️ لوحة التحكم", "🖥️ Control panel")}</button><button type="button" class="wd-replay" data-wd-replay aria-label="${tr("إعادة", "Replay")}">↻</button></div>
      <div class="wd-stage"><div class="wd-pane on" data-wd-pane="phone">${waPhone}</div><div class="wd-pane" data-wd-pane="dash">${waDash}</div></div></div>`;
    const waFacts = `<ul class="wd-facts">${(W.facts || []).map((f) => `<li>${ic("check")} ${esc(L(f, "t", lang))}</li>`).join("")}</ul>`;
    const waTeaser = `<section class="sect wa-s wa-home" id="whatsapp"><div class="wrap wa-grid">
      <div class="wa-txt reveal"><span class="pill pill-new">${ic("chat")} ${esc(soon)} · ${esc(L(W, "kicker", lang))}</span><h2>${esc(L(W, "title", lang))}</h2><p class="lead">${esc(L(W, "sub", lang))}</p>${waFacts}
        <div class="hero-cta">${soonBtn}<a class="btn btn-out btn-lg" href="${secHref("whatsapp", lang)}">${esc(tr("شوف كيف يشتغل", "See how it works"))}</a>${tryBtn()}</div><p class="wd-note">${esc(L(W, "nocard", lang))}</p></div>
      <div class="wa-vis reveal">${waDemo(false)}</div></div></section>`;
    const waFaq = (W.faq || []).length ? `<section class="sect"><div class="wrap narrow">${head(tr("أسئلة", "FAQ"), tr("أسئلة شائعة عن الطلب عبر واتساب", "WhatsApp ordering FAQ"))}
      <div class="faq">${W.faq.map((f) => `<details class="reveal"><summary>${esc(L(f, "q", lang))}<span class="pm"></span></summary><div class="ans">${esc(L(f, "a", lang))}</div></details>`).join("")}</div></div></section>` : "";
    const waPage = `<section class="sect wa-s wa-hero" id="whatsapp"><div class="wrap wa-grid">
      <div class="wa-txt"><span class="pill pill-new">${ic("chat")} ${esc(soon)} · ${esc(L(W, "kicker", lang))}</span><h2>${esc(L(W, "title", lang))}</h2><p class="lead">${esc(L(W, "sub", lang))}</p>${waFacts}
        ${W.price_ar ? `<p class="wd-price">${esc(L(W, "price", lang))}</p>` : ""}<div class="hero-cta">${soonBtn}${zidBtn}${tryBtn()}</div><p class="wd-note">${esc(L(W, "nocard", lang))}</p></div>
      <div class="wa-vis">${waDemo(true)}</div></div></section>
      <section class="sect sect-alt"><div class="wrap">${head(tr("ليش", "Why"), tr("كل شي داخل محادثة وحدة", "Everything inside one conversation"))}
      <div class="fgrid">${(W.points || []).map((f, i) => `<article class="fcard reveal" style="--d:${(i % 3) * 70}ms"><div class="fic c${i % 4}">${ic(f.icon)}</div><h3>${esc(L(f, "t", lang))}</h3><p>${esc(L(f, "d", lang))}</p></article>`).join("")}</div></div></section>
      <section class="sect"><div class="wrap wd-dsec">${head(tr("لوحة التحكم", "Control panel"), L(W, "dash_t", lang), L(W, "dash_s", lang))}
      <div class="wd-dgrid"><div class="reveal">${waDash}</div><ul class="wd-dfeat">${(W.dash || []).map((f) => `<li class="reveal"><span class="fic c1">${ic(f.icon)}</span><div><b>${esc(L(f, "t", lang))}</b><p>${esc(L(f, "d", lang))}</p></div></li>`).join("")}</ul></div></div></section>
      <section class="sect sect-alt"><div class="wrap">${head(t.how_k, tr("من «السلام عليكم» إلى توصيل الطلب", "From a hello to a delivered order"))}
      <ol class="steps">${(W.steps || []).map((x, i) => `<li class="step reveal" style="--d:${i * 120}ms"><span class="step-n">${i + 1}</span><h3>${esc(L(x, "t", lang))}</h3><p>${esc(L(x, "d", lang))}</p></li>`).join("")}</ol>
      <div class="wd-for reveal"><b>${tr("يناسب:", "Built for:")}</b>${(W[`for_${lang}`] || []).map((x) => `<span>${esc(x)}</span>`).join("")}</div></div></section>
      ${waFaq}
      <section class="sect"><div class="wrap narrow"><div class="wd-band reveal"><div><h3>${esc(tr("جرّب الطلب عبر واتساب 7 أيام مجاناً", "Try WhatsApp ordering free for 7 days"))}</h3><p>${esc(L(W, "nocard", lang))}</p></div>${soonBtn}</div>
      <p class="pnote reveal"><a href="${EN ? "en/" : ""}blog/whatsapp-ordering-system-restaurants">${esc(tr("اقرأ الدليل: نظام طلبات واتساب للمطاعم والمتاجر خطوة بخطوة", "Read the guide: a WhatsApp ordering system for restaurants, step by step"))}</a></p>
      <p class="pnote reveal">${esc(tr("رسوم رسائل واتساب (إن وُجدت) تحاسبها ميتا مباشرة على حساب واتساب للأعمال الخاص بك.", "WhatsApp message fees, if any, are billed by Meta directly to your WhatsApp Business account."))}</p></div></section>`;
    const Z = c.zid || {}, zMarket = esc(safeUrl(c.links.zid_market || "")), zLogo = `img/partners/zid-${lang}.svg`, zName = lang === "en" ? "Zid" : "زد";
    const vat = (n) => (Math.round(Number(n) * 115) / 100).toFixed(2);
    const ourPartners = sec(c, "zid", `<section class="sect" id="our-partners"><div class="wrap">
      ${head(L(Z, "card_k", lang), L(Z, "card_t", lang), L(Z, "card_s", lang))}
      <div class="pgrid">
        <a class="pcard reveal" href="${secHref("zid", lang)}"><span class="logo-tile"><img src="${zLogo}" alt="${esc(zName)}" width="104" height="50" loading="lazy"></span><b>${esc(zName)}</b><span>${esc(L(Z, "card_d", lang))}</span><span class="pgo">${esc(L(Z, "card_go", lang))} ${ic("arrow", "flip")}</span></a>
        <div class="pcard pcard-soon reveal" style="--d:90ms"><span class="logo-tile logo-soon">${ic("layers")}</span><b>${esc(L(Z, "more_t", lang))}</b><span>${esc(L(Z, "more_d", lang))}</span></div>
      </div></div></section>`);
    const zidPage = `<section class="sect zid-s" id="zid"><div class="wrap zid-grid">
      <div class="zid-txt"><span class="pill">${ic("plug")} ${esc(L(Z, "badge", lang))}</span><h2>${esc(L(Z, "title", lang))}</h2><p class="lead">${esc(L(Z, "sub", lang))}</p>
        <div class="hero-cta"><a class="btn btn-pri btn-lg" href="${zMarket}" target="_blank" rel="noopener">${esc(L(Z, "open", lang))} ${ic("arrow", "flip")}</a><a class="btn btn-out btn-lg" href="#zid-steps">${esc(L(Z, "steps_btn", lang))}</a></div>
        <ul class="zid-facts">${(Z[`facts_${lang}`] || []).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul></div>
      <div class="zid-vis" aria-hidden="true"><span class="logo-tile big"><img src="${esc(c.brand.logo)}" alt="" width="96" height="96"></span><span class="zid-link"><i></i><i></i><i></i></span><span class="logo-tile big"><img src="${zLogo}" alt="" width="150" height="71"></span></div></div></section>
      <section class="sect sect-alt" id="zid-steps"><div class="wrap narrow">${head(L(Z, "steps_k", lang), L(Z, "steps_t", lang))}
        <ol class="ztl">${(Z.steps || []).map((x, i) => `<li class="reveal" style="--d:${i * 80}ms"><span class="ztl-n">${i + 1}</span><div><h3>${esc(L(x, "t", lang))}</h3><p>${esc(L(x, "d", lang))}</p></div></li>`).join("")}</ol>
        <div class="hero-cta ztl-cta"><a class="btn btn-pri btn-lg" href="${zMarket}" target="_blank" rel="noopener">${esc(L(Z, "open", lang))} ${ic("arrow", "flip")}</a></div></div></section>
      <section class="sect" id="zid-plans"><div class="wrap">${head(L(Z, "plans_k", lang), L(Z, "plans_t", lang), L(Z, "plans_s", lang))}
        <div class="plans">${((c.pricing || {}).plans || []).filter((p) => p.price !== null && p.price !== "" && p.price !== undefined).map((p, i) => `<div class="plan reveal${p.featured ? " feat" : ""}" style="--d:${i * 90}ms">${p.featured ? `<span class="plan-badge">${t.popular}</span>` : ""}
          <h3>${esc(L(p, "name", lang))}</h3><p class="plan-d">${esc(L(p, "desc", lang))}</p>
          <div class="price"><b>${vat(p.price)}</b><span>${esc(L(c.pricing, "currency", lang))} ${t.per}</span></div><div class="plan-y">${esc(p.price)} ${esc(L(Z, "before", lang))}</div>
          <a class="btn ${p.featured ? "btn-pri" : "btn-out"} btn-block" href="${zMarket}" target="_blank" rel="noopener">${esc(L(Z, "plan_btn", lang))}</a>
          <ul class="checks">${(p[`f_${lang}`] || p.f_ar || []).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div>
        <p class="pnote reveal">${esc(L(Z, "soon", lang))}</p></div></section>
      <section class="sect sect-alt" id="zid-faq"><div class="wrap narrow">${head(L(Z, "faq_k", lang), L(Z, "faq_t", lang))}
        <div class="faq">${(Z.faq || []).map((f) => `<details class="reveal"><summary>${esc(L(f, "q", lang))}<span class="pm"></span></summary><div class="ans">${esc(L(f, "a", lang))}</div></details>`).join("")}</div>
        <p class="pnote reveal">${esc(L(Z, "note", lang))}</p></div></section>`;
    // ---- v84: جرّب بمطعمك (تظهر لما يشغّلها المدير: try_menu)
    const tryPage = `<section class="sect try-s" id="try"><div class="wrap">
      <div class="try-head"><span class="pill pill-new">${ic("zap")} ${esc(tr("مجاناً · بدون تسجيل", "Free · no sign-up"))}</span><h2>${esc(tr("جرّب مسار بمطعمك", "Try Msar with your own menu"))}</h2>
        <p class="lead">${esc(tr("ارفع صورة منيوك، وخلال دقيقة تشوف منيو إلكتروني باسم مطعمك، وتكلم الشات الذكي كأنك عميل يطلب منك في الواتساب.", "Upload a photo of your menu. In about a minute you'll see a digital menu with your name and can chat with the smart assistant as if you were a customer ordering on WhatsApp."))}</p></div>
      <div class="try-off" data-try-off hidden>${esc(tr("التجربة متوقفة مؤقتاً.", "The demo is paused for now."))} <a href="${signupHref}">${esc(tr("سجّل وجرّب 7 أيام مجاناً", "Sign up for a 7-day free trial"))}</a></div>
      <form class="try-form" id="try-form" data-try-form hidden novalidate>
        <div class="g2"><label><span>${esc(tr("اسم المطعم أو المتجر", "Restaurant or store name"))}</span><input name="name" required minlength="2" maxlength="60" autocomplete="organization" placeholder="${esc(tr("مثال: مطعم الديرة", "e.g. Al Deira Restaurant"))}"></label>
        <label><span>${esc(tr("جوالك (اختياري)", "Your phone (optional)"))}</span><input name="phone" dir="ltr" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="05xxxxxxxx"></label></div>
        <label class="try-drop"><input type="file" name="img" accept="image/jpeg,image/png,image/webp" required><span>${ic("layers")} <b data-try-fname>${esc(tr("اضغط واختر صورة المنيو", "Tap to choose a menu photo"))}</b><small>${esc(tr("JPG أو PNG · صورة واضحة للمنيو المطبوع أو لوحة المحل", "JPG or PNG · a clear photo of your printed menu or board"))}</small></span></label>
        <button class="btn btn-pri btn-lg btn-block" type="submit">${esc(tr("استخرج المنتجات من المنيو ✨", "Get my menu items ✨"))}</button>
        <p class="ct-msg" id="try-msg" role="status"></p>
        <p class="pnote">${esc(tr("الصورة تُقرأ بالذكاء الاصطناعي لهالتجربة بس، وتنحذف بعد 30 يوم.", "The photo is read by AI for this demo only and deleted after 30 days."))}</p></form>
      <div id="try-out" hidden>
        <div class="try-grid"><div class="try-menu" id="try-menu"></div>
          <div><div class="wd-phone"><div class="wd-notch"></div><div class="wd-top"><span class="wd-av">${ic("chat")}</span><div><b id="try-store"></b><small>${esc(tr("الشات الذكي · تجربة", "Smart chat · demo"))}</small></div></div>
            <div class="wd-chat try-chat" id="try-chat"></div>
            <form class="try-in" id="try-in"><input maxlength="300" placeholder="${esc(tr("اكتب كأنك عميل: وش عندكم؟", "Type like a customer: what do you have?"))}"><button type="submit" aria-label="send">${ic("arrow")}</button></form></div>
            <div class="try-cart" id="try-cart" hidden></div>
            <div class="try-sugg" id="try-sugg"></div></div></div>
        <div class="wd-band"><div><h3>${esc(tr("عجبك؟ خلّ عملاءك يطلبون كذا من رقمك", "Like it? Let your customers order like this on your number"))}</h3><p>${esc(tr("سجّل الحين وجرّب 7 أيام مجاناً بدون بطاقة.", "Sign up now and try 7 days free, no card."))}</p></div><a class="btn btn-pri btn-lg" href="${signupHref}" data-ev="try_signup">${esc(tr("ابدأ مجاناً", "Start free"))} ${ic("arrow", "flip")}</a></div>
      </div></div></section>`;
    const Pn = c.partners || {};
    const pJoin = lang === "en" ? "aff?join&lang=en" : "aff?join&lang=ar", pLogin = lang === "en" ? "aff?lang=en" : "aff?lang=ar";
    const partnersPage = `<section class="sect wa-s" id="partners"><div class="wrap wa-grid">
      <div class="wa-txt"><span class="pill">${ic("users")} ${esc(L(Pn, "badge", lang))}</span><h2>${esc(L(Pn, "title", lang))}</h2><p class="lead">${esc(L(Pn, "sub", lang))}</p>
        <div class="hero-cta"><a class="btn btn-pri btn-lg" href="${pJoin}">${esc(lang === "en" ? "Join free" : "سجّل كمسوّق مجاناً")} ${ic("arrow", "flip")}</a><a class="btn btn-out btn-lg" href="${pLogin}">${esc(lang === "en" ? "Partner login" : "دخول المسوّقين")}</a></div>
        <ul class="checks" style="margin-top:18px">${(Pn[`stats_${lang}`] || []).map(([a, b]) => `<li>${ic("check")} <b>${esc(a)}</b>&nbsp;${esc(b)}</li>`).join("")}</ul></div>
      <div class="wa-vis">${Pn.img ? `<img class="wa-img" src="${esc(Pn.img)}" alt="${esc(L(Pn, "title", lang))}" loading="lazy" width="1000" height="1000" onerror="this.remove()">` : ""}</div></div></section>
      <section class="sect sect-alt"><div class="wrap">${head(lang === "en" ? "How it works" : "كيف تكسب مع مسار", lang === "en" ? "Three simple steps" : "ثلاث خطوات بسيطة")}
      <ol class="steps">${(Pn[`how_${lang}`] || []).map((x, i) => `<li class="step reveal" style="--d:${i * 120}ms"><span class="step-n">${i + 1}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join("")}</ol></div></section>
      <section class="sect"><div class="wrap narrow">${head(lang === "en" ? "Your earnings per customer" : "كم تربح من كل عميل؟", lang === "en" ? "30% recurring, every month the customer pays" : "30٪ متكررة عن كل شهر يدفع فيه العميل")}
      <div class="tbl-wrap reveal"><table class="aff-tbl"><thead><tr><th>${lang === "en" ? "Plan" : "الباقة"}</th><th>${lang === "en" ? "Price / mo" : "السعر شهرياً"}</th><th>${lang === "en" ? "You / mo" : "لك شهرياً"}</th><th>${lang === "en" ? "You / year" : "لك بالسنة"}</th></tr></thead><tbody>
      ${(Pn[`earn_${lang}`] || []).map(([n, p]) => `<tr><td>${esc(n)}</td><td>${p} ${lang === "en" ? "SAR" : "ر.س"}</td><td><b>${(p * 0.3).toFixed(1)}</b></td><td>${Math.round(p * 0.3 * 12).toLocaleString("en-US")}</td></tr>`).join("")}</tbody></table></div>
      <p class="pnote">${esc(lang === "en" ? "Example: 20 WhatsApp customers + 10 Zid stores on Growth = SAR 864 every month, and it keeps growing with every new customer." : "مثال: 20 عميل واتساب + 10 متاجر زد على باقة النمو = 864 ر.س كل شهر، ويكبر مع كل عميل جديد.")}</p></div></section>
      <section class="sect sect-alt"><div class="wrap narrow">${head(lang === "en" ? "Who it's for" : "لمن البرنامج", "")}
      <ul class="checks">${(Pn[`who_${lang}`] || []).map((x) => `<li>${ic("check")} ${esc(x)}</li>`).join("")}</ul></div></section>
      <section class="sect"><div class="wrap narrow">${head(lang === "en" ? "Partner FAQ" : "أسئلة المسوّقين", "")}
      <div class="faq">${(Pn.faq || []).map((f) => `<details class="reveal"><summary>${esc(L(f, "q", lang))}<span class="pm"></span></summary><div class="ans">${esc(L(f, "a", lang))}</div></details>`).join("")}</div>
      <div class="hero-cta" style="justify-content:center;margin-top:22px"><a class="btn btn-pri btn-lg" href="${pJoin}">${esc(lang === "en" ? "Get your link now" : "خذ رابطك الحين")} ${ic("arrow", "flip")}</a></div>
      <p class="pnote">${esc(L(Pn, "note", lang))}</p></div></section>`;

    const k = c.links;
    const wa = k.whatsapp ? `https://wa.me/${String(k.whatsapp).replace(/\D/g, "")}` : "";
    const contact = sec(c, "contact", `<section class="sect sect-alt" id="contact"><div class="wrap ct-grid">
      <div class="reveal">${head(t.contact_k, L(c.contact, "title", lang), L(c.contact, "sub", lang))}
        <div class="ct-direct"><h4>${t.or_reach}</h4>${k.email ? `<a href="mailto:${esc(k.email)}">${ic("mail")} <span dir="ltr">${esc(k.email)}</span></a>` : ""}${wa ? `<a href="${wa}" target="_blank" rel="noopener">${ic("chat")} <span dir="ltr">${esc(k.whatsapp)}</span></a>` : ""}${k.phone ? `<a href="tel:${esc(k.phone)}">${ic("phone")} <span dir="ltr">${esc(k.phone)}</span></a>` : ""}</div></div>
      <form class="ct-form reveal" id="lead" novalidate>
        <div class="g2"><label><span>${t.f_name}</span><input name="name" required minlength="2" maxlength="120" autocomplete="name"></label>
        <label><span>${t.f_phone}</span><input name="phone" dir="ltr" inputmode="tel" maxlength="30" autocomplete="tel"></label></div>
        <div class="g2"><label><span>${t.f_email}</span><input name="email" type="email" dir="ltr" maxlength="160" autocomplete="email"></label>
        <label><span>${t.f_branches}</span><input name="branches" type="number" min="1" max="999"></label></div>
        <label><span>${t.f_store}</span><input name="store_url" dir="ltr" maxlength="300" placeholder="https://"></label>
        <label><span>${t.f_msg}</span><textarea name="message" rows="3" maxlength="2000"></textarea></label>
        <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-pri btn-lg btn-block" type="submit">${t.f_send} ${ic("arrow", "flip")}</button>
        <p class="ct-msg" id="lead-msg" role="status" data-ok="${esc(t.f_ok)}" data-err="${esc(t.f_err)}"></p>
      </form></div></section>`);

    const cta = sec(c, "cta", `<section class="cta"><div class="wrap cta-in reveal${c.cta?.img ? " has-img" : ""}"${c.cta?.img ? ` style="background-image:linear-gradient(120deg,rgba(20,79,116,.94),rgba(21,159,198,.78) 70%,rgba(115,174,70,.72)),url(&quot;${esc(c.cta.img)}&quot;)"` : ""}>
      <div class="cta-bg" aria-hidden="true">${roadBg(true)}</div>
      <h2>${esc(L(c.cta, which === "whatsapp" && c.cta.wa_title_ar ? "wa_title" : "title", lang))}</h2><p>${esc(L(c.cta, which === "whatsapp" && c.cta.wa_sub_ar ? "wa_sub" : "sub", lang))}</p>
      <div class="hero-cta">${which === "whatsapp" ? `<a class="btn btn-wht btn-lg" href="${signupHref}" data-ev="wa_trial_click">${esc(L(W, "trial", lang) || tr("جرّب 7 أيام مجاناً", "Try it free for 7 days"))} ${ic("arrow", "flip")}</a>`
        : c.paths ? `<a class="btn btn-wht btn-lg" href="${secHref("zid", lang)}">${esc(L(c.paths.zid, "t", lang))} ${ic("arrow", "flip")}</a><a class="btn btn-wht btn-lg" href="${signupHref}" data-ev="wa_trial_click">${ic("chat")} ${esc(tr("طلبات واتساب: جرّب مجاناً", "WhatsApp orders: try free"))}</a>`
        : `<a class="btn btn-wht btn-lg" href="${startHref}">${esc(t.start)} ${ic("arrow", "flip")}</a>`}<a class="btn btn-gl btn-lg" href="${secHref("contact", lang)}">${esc(t.contact_k)}</a></div>
    </div></section>`);
    // ---- اختيار طريق البداية: زد أو واتساب
    const P = c.paths;
    const paths = P ? `<section class="sect paths-s" id="start"><div class="wrap">${head(L(P, "k", lang), L(P, "t", lang))}
      <div class="paths">
        <div class="path reveal"><span class="logo-tile sm"><img src="img/partners/zid-${lang}.svg" alt="${esc(lang === "en" ? "Zid" : "زد")}" width="44" height="21" loading="lazy"></span><h3>${esc(L(P.zid, "t", lang))}</h3><p>${esc(L(P.zid, "d", lang))}</p><div class="path-p">${esc(L(P.zid, "p", lang))}</div>
          <div class="path-b"><a class="btn btn-pri" href="${secHref("zid", lang)}">${esc(L(P.zid, "b", lang))} ${ic("arrow", "flip")}</a></div></div>
        <div class="path path-wa reveal" style="--d:90ms"><span class="fic c1">${ic("chat")}</span><h3>${esc(L(P.wa, "t", lang))}</h3><p>${esc(L(P.wa, "d", lang))}</p><div class="path-p">${esc(L(P.wa, "p", lang))}</div>
          <div class="path-b"><a class="btn btn-pri" href="${signupHref}" data-ev="wa_trial_click">${esc(L(P.wa, "b", lang))} ${ic("arrow", "flip")}</a><a class="btn btn-out" href="${secHref("whatsapp", lang)}">${esc(L(P.wa, "more", lang))}</a><a class="btn btn-out" href="${secHref("try", lang)}" data-fx="try_menu" hidden>🍽️ ${esc(tr("جرّب بمطعمك", "Try with your menu"))}</a></div></div>
      </div></div></section>` : "";

    if (which && (PAGES.includes(which) || PAGES_HIDDEN.includes(which))) {
      const parts = { features: features + integ, how, roles, demo, pricing, whatsapp: waPage, partners: partnersPage, zid: zidPage, try: tryPage, security, faq, contact };
      const mt = META[which][lang];
      const alt = secHref(which, lang === "en" ? "ar" : "en");
      const body = (parts[which] || "").replace("<h2>", "<h1>").replace("</h2>", "</h1>");
      const crumbs = `<nav class="wrap crumbs pg-crumbs" aria-label="breadcrumb"><a href="${t.home}">${t.back_home}</a> / <span>${esc(mt[0].split(":")[0].split("—")[0])}</span></nav>`;
      return `${header(c, lang, false, alt)}<main id="main">${crumbs}${body}${cta}</main>${footer(c, lang)}`;
    }
    const explore = `<section class="sect sect-alt" id="explore"><div class="wrap">
      ${head(t.features_k, lang === "en" ? "Explore Msar" : "تعرّف على مسار")}
      <div class="fgrid">${PAGES.filter((k) => c.sections?.[k] !== false).map((k, i) => `<a class="fcard xcard reveal" style="--d:${(i % 4) * 70}ms" href="${secHref(k, lang)}"><h3>${esc(META[k][lang][0].split(":")[0])}</h3><p>${esc(META[k][lang][1])}</p></a>`).join("")}</div>
    </div></section>`;
    return `${header(c, lang, true)}<main id="main">${hero}${paths}${trust}${videoSec(c, lang)}${problem}${explore}${waTeaser}${ourPartners}${stats}${cta}</main>${footer(c, lang)}`;
  }

  // ------------------------------------------------------------------ رسومات SVG متحركة
  function roadBg(light) {
    return `<svg viewBox="0 0 1440 640" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="rg${light ? "l" : ""}" x1="0" x2="1"><stop offset="0" stop-color="${light ? "#fff" : "var(--blue)"}" stop-opacity=".0"/><stop offset=".5" stop-color="${light ? "#fff" : "var(--blue)"}" stop-opacity="${light ? ".16" : ".13"}"/><stop offset="1" stop-color="${light ? "#fff" : "var(--green)"}" stop-opacity=".0"/></linearGradient></defs>
      <path class="road" d="M-40 520 C 260 380, 420 600, 720 430 S 1180 160, 1500 260" stroke="url(#rg${light ? "l" : ""})" stroke-width="90" fill="none" stroke-linecap="round"/>
      <path class="dash" d="M-40 520 C 260 380, 420 600, 720 430 S 1180 160, 1500 260" stroke="${light ? "#ffffff55" : "var(--blue)"}" stroke-opacity="${light ? "1" : ".35"}" stroke-width="3" fill="none" stroke-dasharray="18 22"/>
      <path class="road" d="M-60 140 C 300 40, 520 260, 860 150 S 1300 40, 1520 120" stroke="url(#rg${light ? "l" : ""})" stroke-width="56" fill="none" stroke-linecap="round" opacity=".7"/>
      <path class="dash d2" d="M-60 140 C 300 40, 520 260, 860 150 S 1300 40, 1520 120" stroke="${light ? "#ffffff44" : "var(--green)"}" stroke-opacity="${light ? "1" : ".3"}" stroke-width="2.5" fill="none" stroke-dasharray="12 18"/>
      <circle r="7" fill="var(--orange)"><animateMotion dur="14s" repeatCount="indefinite" path="M-40 520 C 260 380, 420 600, 720 430 S 1180 160, 1500 260"/></circle>
      <circle r="5" fill="${light ? "#fff" : "var(--green)"}"><animateMotion dur="18s" begin="-6s" repeatCount="indefinite" path="M-60 140 C 300 40, 520 260, 860 150 S 1300 40, 1520 120"/></circle></svg>`;
  }
  function heroScene() {
    // يظهر خلف الصورة وكبديل لو الصورة ما تحملت
    return `<svg class="hero-svg" viewBox="0 0 480 360" aria-hidden="true">
      <defs><linearGradient id="hs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--blue)"/><stop offset="1" stop-color="var(--navy)"/></linearGradient></defs>
      <rect width="480" height="360" rx="28" fill="#eaf5fa"/>
      <g opacity=".5" stroke="#cfe4ee" stroke-width="2">${[60, 120, 180, 240, 300].map((y) => `<path d="M0 ${y}H480"/>`).join("")}${[80, 160, 240, 320, 400].map((x) => `<path d="M${x} 0V360"/>`).join("")}</g>
      <path id="hp" d="M40 320 C 140 250, 120 170, 230 170 S 340 90, 440 50" stroke="url(#hs)" stroke-width="26" fill="none" stroke-linecap="round"/>
      <path d="M40 320 C 140 250, 120 170, 230 170 S 340 90, 440 50" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="10 12" class="dash"/>
      ${[[90, 255, "var(--green)"], [235, 150, "var(--orange)"], [405, 55, "var(--blue)"]].map(([x, y, col], i) => `<g class="pinpop" style="animation-delay:${i * 0.5}s"><circle cx="${x}" cy="${y - 34}" r="14" fill="${col}"/><circle cx="${x}" cy="${y - 34}" r="5" fill="#fff"/><path d="M${x - 9} ${y - 26} L${x} ${y - 10} L${x + 9} ${y - 26}" fill="${col}"/></g>`).join("")}
      <g><rect x="-13" y="-10" width="26" height="20" rx="6" fill="var(--orange)"/><circle cx="-8" cy="12" r="5" fill="var(--navy)"/><circle cx="9" cy="12" r="5" fill="var(--navy)"/>
        <animateMotion dur="7s" repeatCount="indefinite" rotate="auto" path="M40 320 C 140 250, 120 170, 230 170 S 340 90, 440 50"/></g></svg>`;
  }
  function demoBase(lang) {
    const roads = `<g class="dm-roads" stroke="#d7e9f1" stroke-width="10" stroke-linecap="round" fill="none">
      <path d="M0 120 C 160 90, 300 160, 640 110"/><path d="M0 300 C 200 260, 380 340, 640 280"/><path d="M150 0 C 130 140, 210 260, 170 400"/><path d="M460 0 C 430 120, 520 260, 470 400"/><path d="M0 210 H640" stroke-width="6"/></g>`;
    return `<rect width="640" height="400" rx="22" fill="#f2f8fb"/>${roads}<g id="dm-zones"></g><g id="dm-lines"></g><g id="dm-orders"></g><g id="dm-br"></g>`;
  }

  // ------------------------------------------------------------------ صفحات الوثائق
  // بيانات الجهة المشغّلة في الوثائق: {{OPERATOR}} فقرة كاملة و{{OPERATOR_INLINE}} داخل سطر — تختفي لو links.legal_show مطفي
  function legalFill(c, src, lang) {
    const k = c.links || {}, on = !!k.legal_show, en = lang === "en";
    const parts = [L(k, "company", lang), L(k, "reg", lang), L(k, "address", lang)].filter(Boolean);
    const txt = parts.join(" — ");
    return String(src)
      .replace(/\n*\{\{OPERATOR\}\}/g, on && txt ? `\n\n**${en ? "Operated by" : "الجهة المشغّلة"}:** ${txt}.` : "")
      .replace(/\{\{OPERATOR_INLINE\}\}/g, on && txt ? " — " + parts.join(en ? ", " : "، ") : "");
  }
  function docPage(c, doc, lang) {
    const t = T[lang];
    const body = md(legalFill(c, doc[lang] || doc.ar || "", lang));
    const title = doc[`title_${lang}`] || doc.title_ar || "";
    const toc = body.toc.filter((x) => x.lvl === 2);
    return `${header(c, lang, false)}<main id="main" class="docs"><div class="wrap doc-wrap">
      ${toc.length > 2 ? `<aside class="doc-toc"><h4>${t.toc}</h4>${toc.map((x) => `<a href="#${x.id}">${inline(x.t)}</a>`).join("")}</aside>` : ""}
      <article class="doc"><nav class="crumbs"><a href="${t.home}">${t.back_home}</a> / <span>${esc(title)}</span></nav>
        <h1>${esc(title)}</h1>${doc.updated ? `<p class="doc-upd">${t.updated}: ${esc(doc.updated)}</p>` : ""}${body.html}</article>
    </div></main>${footer(c, lang)}`;
  }

  // ------------------------------------------------------------------ بيانات منظّمة (SEO / GEO / AEO)
  function jsonLd(c, lang, base) {
    const name = brandName(c, lang);
    const org = { "@type": "Organization", "@id": base + "#org", name: c.brand.name_en + " — " + c.brand.name_ar, alternateName: [c.brand.name_ar, c.brand.name_en, "مسار", "Msar", "msarpro", "مسار برو", "Msar Pro", "مسارات برو", "مسار pro", "Masar Pro", "Massar Pro", "msar pro"].filter((x, i, l) => l.indexOf(x) === i), url: base, logo: base + "icons/icon-512.png",
      email: c.links.email || undefined, areaServed: "SA", sameAs: ["twitter", "instagram", "linkedin", "tiktok", "threads", "snapchat", "youtube"].map((k) => c.links[k]).filter(Boolean) };
    const app = { "@type": "SoftwareApplication", name, applicationCategory: "BusinessApplication", applicationSubCategory: "Order routing & delivery management", operatingSystem: "Web, Android",
      inLanguage: ["ar", "en"], description: L(c.seo, "desc", lang), url: base + (lang === "en" ? "en" : ""), publisher: { "@id": base + "#org" },
      featureList: (c.features || []).map((f) => L(f, "t", lang)),
      offers: (c.pricing?.plans || []).filter((p) => p.price !== null && p.price !== "" && p.price !== undefined).map((p) => ({ "@type": "Offer", name: L(p, "name", lang), price: String(p.price), priceCurrency: "SAR" })) };
    const faq = { "@type": "FAQPage", mainEntity: (c.faq || []).map((f) => ({ "@type": "Question", name: L(f, "q", lang), acceptedAnswer: { "@type": "Answer", text: L(f, "a", lang) } })) };
    const how = { "@type": "HowTo", name: T[lang].how_t, step: (c.steps || []).map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: L(s, "t", lang), text: L(s, "d", lang) })) };
    const vid = c.video && c.video.id ? { "@type": "VideoObject", name: L(c.video, "title", lang), description: L(c.video, "sub", lang), thumbnailUrl: base + c.video.poster, uploadDate: c.video.date, duration: c.video.dur, embedUrl: `https://www.youtube.com/embed/${c.video.id}`, contentUrl: `https://www.youtube.com/watch?v=${c.video.id}`, inLanguage: "ar" } : null;
    const site = { "@type": "WebSite", "@id": base + "#site", url: base, name, inLanguage: lang, publisher: { "@id": base + "#org" } };
    return JSON.stringify({ "@context": "https://schema.org", "@graph": [org, site, app, faq, how, vid].filter(Boolean) }).replace(/</g, "\\u003c");
  }

  const api = { T, P, ic, esc, merge, md, landing, docPage, jsonLd, header, footer, safeUrl, SLUG, PAGES, PAGES_HIDDEN, META, secHref };
  root.MSAR_SITE = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
