/* مسار — تشغيل الموقع التعريفي: تحميل المحتوى من لوحة صاحب المنصة + الحركات + المحاكاة + نموذج التواصل */
(function () {
  "use strict";
  const S = window.MSAR_SITE, DEF = window.MSAR_DEFAULTS, DOCS = window.MSAR_DOCS || {};
  const C = window.AZM_CONFIG || {};
  // رابط المسوّق (?ref=slug): نحفظ أول مسوّق خلال 60 يوم ونسجّل الزيارة مرة لكل جلسة
  (function () {
    try {
      const q = new URLSearchParams(location.search), r = (q.get("ref") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
      if (r.length < 3 || !C.SUPABASE_URL) return;
      const old = JSON.parse(localStorage.getItem("msar-ref") || "null");
      if (!old || !old.s || Date.now() - old.t > 60 * 864e5) localStorage.setItem("msar-ref", JSON.stringify({ s: r, t: Date.now() }));
      if (sessionStorage.getItem("msar-ref-hit") === r) return;
      sessionStorage.setItem("msar-ref-hit", r);
      fetch(`${C.SUPABASE_URL}/rest/v1/rpc/aff_click`, { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` },
        body: JSON.stringify({ p_slug: r }) }).catch(() => {});
    } catch (_) {}
  })();
  // بانر هدية رابط المسوّق: خصم الاشتراك لأول أشهر (يقرأ العرض من aff_public)
  (function () {
    try {
      const st = JSON.parse(localStorage.getItem("msar-ref") || "null");
      if (!st || !st.s || Date.now() - st.t > 60 * 864e5 || sessionStorage.getItem("msar-gift-x") || !C.SUPABASE_URL) return;
      fetch(`${C.SUPABASE_URL}/rest/v1/rpc/aff_public`, { method: "POST",
        headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` },
        body: JSON.stringify({ p_slug: st.s }) }).then((r) => r.json()).then((j) => {
        if (!j || !j.ok || !(j.disc_pct > 0) || !(j.disc_months > 0)) return;
        const en = document.documentElement.lang === "en", esc = (x) => String(x || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
        const b = document.createElement("div");
        b.className = "ref-gift"; b.setAttribute("role", "status");
        b.style.cssText = "position:fixed;inset:auto 12px 12px 12px;z-index:60;max-width:560px;margin:0 auto;background:linear-gradient(120deg,#0b2236,#144F74 60%,#73AE46);color:#fff;border-radius:16px;padding:12px 44px 12px 14px;box-shadow:0 18px 40px -18px #0b2236;font-size:14.5px;line-height:1.7";
        if (en) b.style.padding = "12px 14px 12px 44px";
        b.innerHTML = (en ? `🎁 <b>${j.disc_pct}% off your first ${j.disc_months} months</b> — a gift from ${esc(j.name)}. <a href="signup" style="color:#d6f5bd;font-weight:700">Start free →</a>`
          : `🎁 <b>خصم ${j.disc_pct}٪ لأول ${j.disc_months} شهور</b> على اشتراكك، هدية من ${esc(j.name)}. <a href="signup" style="color:#d6f5bd;font-weight:700">ابدأ مجاناً ←</a>`)
          + (j.zid_coupon ? `<div style="font-size:13px;opacity:.9">${en ? "Zid merchant? Use coupon" : "تاجر زد؟ استخدم الكوبون"} <b dir="ltr">${esc(j.zid_coupon)}</b></div>` : "")
          + `<button type="button" aria-label="${en ? "Close" : "إغلاق"}" style="position:absolute;top:8px;${en ? "left" : "right"}:8px;border:0;background:#ffffff26;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:15px">✕</button>`;
        b.querySelector("button").onclick = () => { b.remove(); try { sessionStorage.setItem("msar-gift-x", "1"); } catch (_) {} };
        document.body.appendChild(b);
      }).catch(() => {});
    } catch (_) {}
  })();
  const body = document.body, page = body.dataset.page || "landing", docKey = body.dataset.doc || "";
  document.documentElement.classList.add("js");

  // لغة صفحات الوثائق من الرابط (?lang=en)
  let lang = document.documentElement.lang === "en" ? "en" : "ar";
  if (page === "doc") {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "ar") lang = q;
    document.documentElement.lang = lang; document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  }

  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let cfg = DEF;
  let timers = [], bound = false, observers = [];
  const clearRuntime = () => { timers.forEach(clearInterval); timers = []; observers.forEach((o) => o.disconnect()); observers = []; };

  // -------------------------------------------------------------- المحتوى من القاعدة
  async function fetchCms() {
    if (!C.SUPABASE_URL) return {};
    const keys = ["site"].concat(page === "doc" ? ["page:" + docKey] : []);
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4500);
    try {
      const r = await fetch(`${C.SUPABASE_URL}/rest/v1/site_content?select=key,data&key=in.(${keys.map((k) => `"${k}"`).join(",")})`,
        { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` }, signal: ctl.signal });
      if (!r.ok) return {};
      const rows = await r.json(); const o = {};
      rows.forEach((x) => (o[x.key] = x.data));
      return o;
    } catch (_) { return {}; } finally { clearTimeout(t); }
  }

  function applyTheme(c) {
    const th = c.theme || {}, st = document.documentElement.style;
    ["blue", "green", "navy", "orange", "cloud", "ink"].forEach((k) => { if (/^#[0-9a-f]{3,8}$/i.test(th[k] || "")) st.setProperty("--" + k, th[k]); });
    if (th.font && /^[\w\s-]{2,40}$/.test(th.font)) st.setProperty("--font", `"${th.font}", "IBM Plex Sans Arabic", system-ui, sans-serif`);
  }
  function applySeo(c) {
    if (page !== "landing" || body.dataset.sec) return;
    const t = c.seo?.[`title_${lang}`], d = c.seo?.[`desc_${lang}`];
    if (t) { document.title = t; $('meta[property="og:title"]')?.setAttribute("content", t); }
    if (d) { $('meta[name="description"]')?.setAttribute("content", d); $('meta[property="og:description"]')?.setAttribute("content", d); }
    if (c.seo?.[`keywords_${lang}`]) $('meta[name="keywords"]')?.setAttribute("content", c.seo[`keywords_${lang}`]);
  }

  function render() {
    const root = $("#site");
    if (page === "landing") root.innerHTML = S.landing(cfg, lang, body.dataset.sec || undefined);
    else {
      const d = S.merge(DOCS[docKey] || {}, window.__docCms || {});
      root.innerHTML = S.docPage(cfg, d, lang);
      document.title = `${d[`title_${lang}`] || d.title_ar || ""} — ${cfg.brand[`name_${lang}`]}`;
    }
  }

  // -------------------------------------------------------------- التفاعل
  function bind() {
    clearRuntime();
    const onScroll = () => {
      const y = scrollY, prog = $(".progress");
      $("#hdr")?.classList.toggle("scrolled", y > 10);
      $(".to-top")?.classList.toggle("show", y > 900);
      if (prog) { const h = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${h > 0 ? y / h : 0})`; }
    };
    if (!bound) {
      addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("click", (e) => { const nav = $("#nav"), bg = $("#burger"); if (nav?.classList.contains("open") && !nav.contains(e.target) && !bg?.contains(e.target)) nav.classList.remove("open"); });
      bound = true;
    }
    onScroll();
    const top = $(".to-top"); top && (top.onclick = () => scrollTo({ top: 0, behavior: "smooth" }));

    const nav = $("#nav"), bg = $("#burger");
    if (bg) bg.onclick = () => { const hdr = $("#hdr"); if (hdr && nav) nav.style.top = (hdr.getBoundingClientRect().bottom + 8) + "px"; const o = nav.classList.toggle("open"); bg.setAttribute("aria-expanded", o); };
    $$("#nav a").forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); bg?.setAttribute("aria-expanded", "false"); }));

    // داخل بحسابه؟ نغيّر "تسجيل الدخول" إلى "لوحة التحكم"
    try {
      const k = Object.keys(localStorage).find((x) => x === "msar-auth" || /^sb-.*-auth-token$/.test(x));
      if (k && JSON.parse(localStorage.getItem(k) || "null")?.access_token) $$("[data-login]").forEach((a) => { a.textContent = S.T[lang].dashboard; a.href = cfg.links.login || "app"; });
    } catch (_) {}

    // حاسبة التوفير (صفحة الأسعار)
    const calc = $("#calc");
    if (calc) {
      let plans = []; try { plans = JSON.parse(calc.dataset.plans || "[]"); } catch (_) {}
      const en = calc.dataset.lang === "en", fmt = (n) => Math.round(n).toLocaleString("en-US");
      const val = (k) => Math.max(0, Number(calc.querySelector(`[data-calc="${k}"]`)?.value) || 0);
      const out = (k, v) => { const el = calc.querySelector(`[data-calc-o="${k}"]`); if (el) el.textContent = v; };
      const run = () => {
        const br = val("branches"), mo = val("orders") * 30, hrs = (mo * val("minutes")) / 60;
        out("hours", fmt(hrs)); out("value", fmt(hrs * val("rate")));
        // نفس حدود الباقات في صفحة الأسعار: الأساسية 500 طلب/فرعين، النمو 2000 طلب/5 فروع، الاحترافية بلا حدود
        const i = mo <= 500 && br <= 2 ? 0 : mo <= 2000 && br <= 5 ? 1 : 2, p = plans[Math.min(i, plans.length - 1)];
        if (p) { out("plan", p.n); out("planp", (en ? "Suitable plan · SAR " : "الباقة المناسبة · ") + p.price + (en ? "/mo" : " ر.س شهرياً")); }
      };
      calc.querySelectorAll("[data-calc]").forEach((x) => (x.oninput = run)); run();
    }

    // ظهور تدريجي
    const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }) : null;
    if (io) observers.push(io);
    $$(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));
    setTimeout(() => $$(".reveal:not(.in)").forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) el.classList.add("in"); }), 1400);

    $$("[data-year]").forEach((x) => (x.textContent = new Date().getFullYear()));

    // واتساب عائم
    if (cfg.links.whatsapp && !$(".wa-float")) {
      const a = document.createElement("a"); a.className = "wa-float"; a.target = "_blank"; a.rel = "noopener"; a.ariaLabel = "WhatsApp";
      a.href = `https://wa.me/${String(cfg.links.whatsapp).replace(/\D/g, "")}`; a.innerHTML = S.ic("chat"); document.body.appendChild(a);
    }

    expireNew();
    bindWaDemo();
    bindFx();
    bindTracking();
    if (page === "landing") bindLanding(); else bindDoc();
  }

  // تتبّع ضغطات الأهداف في Google Analytics (بدون أي بيانات شخصية)
  function track(name, params) { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (_) { /* */ } }
  // شارة «جديد»: تختفي تلقائياً بعد التاريخ المحدد (data-new-until)
  function expireNew() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      document.querySelectorAll("[data-new-until]").forEach((el) => { if (today > el.getAttribute("data-new-until")) el.remove(); });
    } catch (e) { /* */ }
  }
  // عرض الواتساب التفاعلي: تبويبات (جوال/لوحة) + تشغيل المحادثة رسالة رسالة لما تظهر بالشاشة
  function bindWaDemo() {
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll("[data-wd]").forEach((w) => {
      if (w.__wd) return; w.__wd = true;
      const tabs = w.querySelectorAll("[data-wd-tab]"), panes = w.querySelectorAll("[data-wd-pane]");
      const msgs = [...w.querySelectorAll(".wd-m")], typ = w.querySelector(".wd-typing");
      let timer = null, run = 0, seen = false, inView = false;
      const play = () => {
        if (reduce || !msgs.length) return;
        clearTimeout(timer); const id = ++run;
        w.classList.add("anim"); msgs.forEach((m) => m.classList.remove("show")); typ && typ.classList.remove("show");
        let k = 0;
        const step = () => {
          if (id !== run) return;
          if (k >= msgs.length) { timer = setTimeout(() => { if (id === run && inView) play(); }, 7000); return; }
          const m = msgs[k];
          if (m.classList.contains("out") && typ) {
            typ.classList.add("show");
            timer = setTimeout(() => { if (id !== run) return; typ.classList.remove("show"); m.classList.add("show"); k++; timer = setTimeout(step, 1000); }, 850);
          } else { m.classList.add("show"); k++; timer = setTimeout(step, 1150); }
        };
        step();
      };
      const show = (k) => {
        tabs.forEach((t) => { const on = t.dataset.wdTab === k; t.classList.toggle("on", on); t.setAttribute("aria-selected", on ? "true" : "false"); });
        panes.forEach((p) => p.classList.toggle("on", p.dataset.wdPane === k));
        if (k === "phone") play();
      };
      tabs.forEach((t) => t.addEventListener("click", () => { show(t.dataset.wdTab); track("wa_demo_tab", { tab: t.dataset.wdTab }); }));
      const rp = w.querySelector("[data-wd-replay]"); if (rp) rp.addEventListener("click", () => show("phone"));
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((es) => es.forEach((e) => { inView = e.isIntersecting; if (inView && !seen) { seen = true; play(); } }), { threshold: 0.35 }).observe(w);
      }
    });
  }
  let trackingBound = false;
  function bindTracking() {
    if (trackingBound) return; trackingBound = true;
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
      const h = a.getAttribute("href") || "", where = location.pathname;
      if (/wa\.me\//.test(h)) track("whatsapp_click", { page_path: where });
      else if (/^mailto:/.test(h)) track("email_click", { page_path: where });
      else if (/^tel:/.test(h)) track("phone_click", { page_path: where });
      else if (/dashboard\.zid\.sa|zid\.sa\/.*apps/.test(h) || a.hasAttribute("data-zid")) track("zid_install_click", { page_path: where });
      else if (/(^|\/)signup$/.test(h)) track("signup_click", { page_path: where });
      else if (/#contact$/.test(h)) track("cta_contact_click", { page_path: where });
      else if (/youtube\.com\/@|x\.com\/|instagram\.com\/|tiktok\.com\/|linkedin\.com\/|threads\.com\//.test(h)) track("social_click", { page_path: where, link_url: h.slice(0, 100) });
    }, true);
  }

  function bindLanding() {
    // فيديو يوتيوب: يتحمّل عند الضغط فقط
    $$("[data-vid] .vid-play").forEach((b) => b.onclick = () => {
      const box = b.closest("[data-vid]"), id = box.dataset.vid; track("video_play", { page_path: location.pathname });
      if (!/^[\w-]{6,20}$/.test(id)) return;
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
      f.title = b.getAttribute("aria-label") || "Video"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.loading = "lazy";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      box.replaceChildren(f);
    });
    // تبويبات الأدوار
    $$("[data-tab]").forEach((b) => b.onclick = () => {
      $$("[data-tab]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); });
      $$("[data-panel]").forEach((p) => p.classList.toggle("on", p.dataset.panel === b.dataset.tab));
    });
    // شهري / سنوي
    $$("[data-bill]").forEach((b) => b.onclick = () => {
      $$("[data-bill]").forEach((x) => x.classList.toggle("on", x === b));
      const y = b.dataset.bill === "y";
      $("#pricing")?.classList.toggle("yearly", y);
      $$(".price b[data-m]").forEach((p) => animateNum(p, Number(p.textContent) || 0, Number(y ? p.dataset.y : p.dataset.m), 450));
    });
    // عدّاد الأرقام
    const cio = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const v = e.target.dataset.count; if (/^\d+$/.test(v)) animateNum(e.target, 0, Number(v), 1400);
    }), { threshold: 0.5 }) : null;
    if (cio) observers.push(cio);
    $$("[data-count]").forEach((x) => cio?.observe(x));
    // ميلان صورة الواجهة مع الماوس
    const fr = $(".hero-frame");
    if (fr && matchMedia("(hover:hover)").matches) {
      $(".hero-vis").addEventListener("mousemove", (e) => { const r = fr.getBoundingClientRect(); fr.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`); fr.style.setProperty("--rx", `${-((e.clientY - r.top) / r.height - 0.5) * 6}deg`); });
      $(".hero-vis").addEventListener("mouseleave", () => { fr.style.setProperty("--ry", "0deg"); fr.style.setProperty("--rx", "0deg"); });
    }
    cycleHeroCard();
    demo();
    leadForm();
  }

  function animateNum(el, from, to, ms) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // بطاقة "طلب جديد" تتبدّل
  const BR = { ar: ["فرع الشاطئ", "فرع العليا", "فرع الفيصلية", "فرع الروضة", "فرع النخيل"], en: ["Al-Shati branch", "Olaya branch", "Faisaliyah branch", "Rawdah branch", "Nakheel branch"] };
  function cycleHeroCard() {
    const card = $("[data-cycle]"); if (!card) return;
    let n = 10428;
    timers.push(setInterval(() => {
      if (document.hidden) return;
      n += 1 + Math.floor(Math.random() * 3);
      const b = BR[lang][Math.floor(Math.random() * 5)], km = (0.8 + Math.random() * 4).toFixed(1);
      $("[data-c-title]", card).textContent = lang === "en" ? `New order #${n}` : `طلب جديد #${n}`;
      $("[data-c-sub]", card).textContent = lang === "en" ? `Routed to ${b} · ${km} km` : `تم توجيهه ل${b} · ${km} كم`;
      card.classList.remove("swap"); void card.offsetWidth; card.classList.add("swap");
    }, 3200));
  }

  // -------------------------------------------------------------- محاكاة التوجيه على الخريطة
  function demo() {
    const svg = $("#demo-svg"); if (!svg) return;
    const NS = "http://www.w3.org/2000/svg", t = S.T[lang];
    const mk = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent && parent.appendChild(e); return e; };
    const pxKm = 26, R = 5; // نطاق 5 كم
    const cols = ["var(--blue)", "var(--green)", "var(--navy)"];
    const brs = [{ x: 150, y: 120, n: BR[lang][1] }, { x: 480, y: 100, n: BR[lang][0] }, { x: 330, y: 300, n: BR[lang][2] }];
    const zones = $("#dm-zones", svg), lines = $("#dm-lines", svg), ords = $("#dm-orders", svg), bg = $("#dm-br", svg), log = $("#demo-log");
    brs.forEach((b, i) => {
      mk("circle", { cx: b.x, cy: b.y, r: R * pxKm, fill: cols[i], "fill-opacity": ".07", stroke: cols[i], "stroke-opacity": ".35", "stroke-dasharray": "5 6", class: "dm-zone" }, zones);
      const g = mk("g", {}, bg);
      mk("rect", { x: b.x - 17, y: b.y - 17, width: 34, height: 34, rx: 10, fill: cols[i] }, g);
      const ic = mk("g", { transform: `translate(${b.x - 10} ${b.y - 10}) scale(.84)`, fill: "none", stroke: "#fff", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
      ic.innerHTML = S.P.store;
      const tx = mk("text", { x: b.x, y: b.y + 34, "text-anchor": "middle", "font-size": "13", "font-weight": "700", fill: "#144F74", "font-family": "inherit" }, g);
      tx.textContent = b.n;
    });
    let n = 2041, live = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function spawn() {
      if (document.hidden) return;
      const x = 30 + Math.random() * 580, y = 25 + Math.random() * 350;
      const ds = brs.map((b) => Math.hypot(b.x - x, b.y - y) / pxKm);
      const bi = ds.indexOf(Math.min(...ds)), km = ds[bi], inR = km <= R;
      const g = mk("g", { class: "dm-order" }, ords);
      const col = inR ? cols[bi] : "var(--orange)";
      if (inR) {
        const b = brs[bi];
        mk("line", { x1: b.x, y1: b.y, x2: x, y2: y, stroke: col, "stroke-width": "2.5", class: "dm-line", "stroke-linecap": "round" }, lines).dataset.o = n;
        if (!reduce) {
          const sc = mk("circle", { r: 6, fill: "var(--orange)", stroke: "#fff", "stroke-width": "2" }, lines); sc.dataset.o = n;
          const am = mk("animateMotion", { dur: "2.6s", begin: "0.6s", fill: "freeze", path: `M${b.x},${b.y} L${x},${y}` }, sc);
          am.beginElement?.();
        }
      } else {
        mk("circle", { cx: x, cy: y, r: 18, fill: "none", stroke: col, "stroke-width": "2", "stroke-dasharray": "4 4" }, g);
      }
      mk("circle", { cx: x, cy: y, r: 9, fill: col, stroke: "#fff", "stroke-width": "3" }, g);
      g.dataset.o = n;
      const li = document.createElement("li");
      li.style.setProperty("--c", col);
      li.innerHTML = inR ? `<b>#${n}</b> ${t.demo_to} ${brs[bi].n}<small>${km.toFixed(1)} ${t.km}</small>` : `<b>#${n}</b><small>${t.out}</small>`;
      log.prepend(li);
      while (log.children.length > 7) log.lastChild.remove();
      live.push(n); n++;
      if (live.length > 6) { const old = live.shift(); $$(`[data-o="${old}"]`, svg).forEach((e) => e.remove()); }
    }
    let timer = null;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting && !timer) { spawn(); timer = setInterval(spawn, 1900); timers.push(timer); }
      else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
    }), { threshold: 0.2 });
    io.observe(svg); observers.push(io);
  }

  // -------------------------------------------------------------- v84: مزايا يشغّلها المدير (data-fx) + «جرّب بمطعمك»
  let FX = null, FXP = null;
  function loadFx() {
    if (FX) return Promise.resolve(FX);
    if (!FXP) FXP = (C.SUPABASE_URL ? fetch(`${C.SUPABASE_URL}/rest/v1/rpc/app_features`, { method: "POST", headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` }, body: "{}" })
      .then((r) => (r.ok ? r.json() : {})) : Promise.resolve({})).catch(() => ({})).then((j) => (FX = j || {}));
    return FXP;
  }
  function bindFx() {
    const els = $$("[data-fx]"), tf = $("[data-try-form]");
    if (!els.length && !tf) return;
    loadFx().then((f) => {
      els.forEach((el) => { el.hidden = !f[el.dataset.fx]; });
      if (tf) { tf.hidden = !f.try_menu; const off = $("[data-try-off]"); if (off) off.hidden = !!f.try_menu; if (f.try_menu) bindTry(); }
    });
  }
  function bindTry() {
    const f = $("#try-form"); if (!f || f.__b) return; f.__b = true;
    const en = lang === "en", tr = (a, e) => (en ? e : a), msg = $("#try-msg");
    const FN = `${C.SUPABASE_URL}/functions/v1/whatsapp`;
    const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const money = (n) => (Number(n) || 0) > 0 ? `${Number(n).toFixed(Number(n) % 1 ? 2 : 0)} ${tr("ر.س", "SAR")}` : "";
    let T = null, hist = [], cart = [];
    const fileB64 = (file) => new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => { const max = 1800, k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); res(cv.toDataURL("image/jpeg", 0.85).split(",")[1]); };
      img.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")); }; img.src = u;
    });
    const bubble = (dir, text) => { const box = $("#try-chat"), d = document.createElement("div"); d.className = "wd-m " + dir; d.innerHTML = `<p>${esc(text).replace(/\n/g, "<br>")}</p><small>${dir === "in" ? "✓✓" : ""}</small>`; box.appendChild(d); box.scrollTop = box.scrollHeight; };
    const drawCart = () => { const c = $("#try-cart"); if (!cart.length) { c.hidden = true; return; } c.hidden = false; const sum = cart.reduce((a, l) => a + l.price * l.qty, 0);
      c.innerHTML = `<b>🛒 ${tr("سلة العميل", "Customer cart")}</b>${cart.map((l) => `<div>${l.qty} × ${esc(l.name)} <span>${money(l.price * l.qty)}</span></div>`).join("")}<div class="try-sum">${tr("المجموع", "Total")} <span>${money(sum)}</span></div><small>${tr("بعدها يرسل موقعه، والطلب يروح لأقرب فرع وينزل على شاشة الكاشير.", "Next the customer shares a location and the order goes to the nearest branch's cashier screen.")}</small>`; };
    const send = async (text) => {
      text = String(text || "").trim(); if (!text || !T) return;
      const inpt = $("#try-in input"); inpt.value = ""; bubble("in", text); hist.push({ r: "u", t: text });
      const typing = document.createElement("div"); typing.className = "wd-m out"; typing.innerHTML = "<p>…</p>"; $("#try-chat").appendChild(typing);
      try {
        const r = await fetch(`${FN}?action=try_chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: T.token, message: text, hist: hist.slice(-8), cart: cart.map((l) => ({ id: l.id, qty: l.qty })) }) });
        const j = await r.json(); typing.remove();
        if (j.error) return bubble("out", j.error);
        (j.add || []).forEach((a) => { const l = cart.find((x) => x.id === a.id); if (l) l.qty += a.qty; else cart.push({ ...a }); });
        bubble("out", j.reply || "👍"); hist.push({ r: "b", t: j.reply || "" }); drawCart(); track("try_chat", {});
        if (j.done) $("#try-in input").disabled = true;
      } catch (_) { typing.remove(); bubble("out", tr("صار خلل بالاتصال، جرّب مرة ثانية", "Connection problem, try again")); }
    };
    f.img.onchange = () => { const fl = f.img.files && f.img.files[0], fn = $("[data-try-fname]", f), dr = f.img.closest(".try-drop"); if (fl && fn) { fn.textContent = "✓ " + fl.name; dr && dr.classList.add("has"); msg.textContent = ""; } };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.name.value.trim().length < 2) { f.name.focus(); return; }
      const file = f.img.files && f.img.files[0]; if (!file) { msg.className = "ct-msg err"; msg.textContent = tr("اختر صورة المنيو", "Choose a menu photo"); return; }
      const b = $("button[type=submit]", f); b.disabled = true; msg.className = "ct-msg"; msg.textContent = tr("⏳ نستخرج المنتجات من منيوك… (عادة أقل من دقيقة)", "⏳ Getting your menu items… (usually under a minute)");
      try {
        const image = await fileB64(file);
        const r = await fetch(`${FN}?action=try_scan`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image, mime: "image/jpeg", name: f.name.value, phone: f.phone.value }) });
        const j = await r.json();
        if (!r.ok || j.error) throw new Error(j.error || "err");
        T = j; track("try_scan", { items: j.items });
        $("#try-store").textContent = j.store;
        $("#try-menu").innerHTML = `<div class="try-mh"><b>${esc(j.store)}</b><span>${tr("منيو إلكتروني", "Digital menu")} · ${j.items} ${tr("صنف", "items")}</span></div>` + j.categories.map((c) => `<div class="try-cat"><h4>${esc(c.emoji || "")} ${esc(c.name)}</h4>${c.items.map((i) => `<div class="try-it"><div><b>${esc(i.name)}</b>${i.description ? `<small>${esc(i.description)}</small>` : ""}</div><span>${money(i.price)}</span></div>`).join("")}</div>`).join("");
        const first = (j.categories[0] || {}).items || [];
        $("#try-chat").innerHTML = ""; bubble("out", tr(`هلا والله 👋 حياك في ${j.store}! وش تبي تطلب اليوم؟`, `Hi 👋 welcome to ${j.store}! What would you like today?`));
        $("#try-sugg").innerHTML = [tr("وش عندكم؟", "What do you have?"), first[0] ? tr(`أبي ٢ ${first[0].name}`, `2 × ${first[0].name} please`) : "", tr("وش تنصحني؟", "What do you recommend?")].filter(Boolean).map((s) => `<button type="button" class="chip">${esc(s)}</button>`).join("");
        $$("#try-sugg button").forEach((x) => (x.onclick = () => send(x.textContent)));
        $("#try-in").onsubmit = (ev) => { ev.preventDefault(); send($("#try-in input").value); };
        f.hidden = true; $("#try-out").hidden = false; $("#try-out").scrollIntoView({ behavior: "smooth", block: "start" });
        msg.textContent = "";
      } catch (err) { msg.className = "ct-msg err"; msg.textContent = err && err.message && err.message !== "err" && err.message !== "img" ? err.message : tr("ما قدرنا نقرأ الصورة، جرّب صورة أوضح", "We couldn't read that photo, try a clearer one"); }
      b.disabled = false;
    };
  }

  // -------------------------------------------------------------- نموذج التواصل
  function leadForm() {
    const f = $("#lead"); if (!f) return;
    const msg = $("#lead-msg");
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.website.value) return; // فخ للروبوتات
      if (f.name.value.trim().length < 2) { f.name.focus(); return; }
      if (!f.phone.value.trim() && !f.email.value.trim()) { f.phone.focus(); msg.className = "ct-msg err"; msg.textContent = lang === "en" ? "Add a mobile number or email" : "أضف رقم جوال أو إيميل"; return; }
      const b = $("button[type=submit]", f); b.disabled = true;
      const p = { name: f.name.value, phone: f.phone.value, email: f.email.value, store_url: f.store_url.value, branches: f.branches.value, message: f.message.value, lang };
      try {
        const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/site_lead_submit`, { method: "POST",
          headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` }, body: JSON.stringify({ p }) });
        if (!r.ok) throw new Error(await r.text());
        track("generate_lead", { page_path: location.pathname }); msg.className = "ct-msg ok"; msg.textContent = msg.dataset.ok; f.reset();
      } catch (_) { msg.className = "ct-msg err"; msg.textContent = msg.dataset.err; }
      b.disabled = false;
    };
  }

  function bindDoc() {
    const links = $$(".doc-toc a"); if (!links.length) return;
    const heads = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    addEventListener("scroll", () => {
      let cur = heads[0];
      for (const h of heads) if (h.getBoundingClientRect().top < 140) cur = h;
      links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + cur?.id));
    }, { passive: true });
  }

  // -------------------------------------------------------------- التشغيل
  async function boot() {
    const pre = $("#site")?.dataset.prerendered === lang;
    let cache = null;
    try { cache = JSON.parse(localStorage.getItem("msar-cms") || "null"); } catch (e) {}
    if (cache && (cache.site || cache["page:" + docKey])) {
      cfg = S.merge(DEF, cache.site || {});
      window.__docCms = cache["page:" + docKey];
    }
    if (!pre || (cache && cache.site)) render();
    applyTheme(cfg); bind();
    let sig = JSON.stringify([cfg, window.__docCms || null]);
    const reveal = () => $$(".reveal").forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("in"); });
    if (!pre || (cache && cache.site)) reveal();
    const cms = await fetchCms();
    try { localStorage.setItem("msar-cms", JSON.stringify(cms)); } catch (e) {}
    const newDoc = cms["page:" + docKey];
    if (cms.site || newDoc) {
      const ncfg = S.merge(DEF, cms.site || {});
      const nsig = JSON.stringify([ncfg, newDoc || null]);
      cfg = ncfg; window.__docCms = newDoc;
      if (nsig !== sig) { render(); applyTheme(cfg); applySeo(cfg); bind(); reveal(); }
      else applySeo(cfg);
    }
  }
  boot();
})();
