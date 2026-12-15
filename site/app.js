(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const REPO = "https://github.com/hassanprodeveloper/vibe-sentinel";

  /* ---------- mobile nav ---------- */
  const toggle = $(".nav-toggle");
  const nav = $("#nav");
  const setNav = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  };
  toggle.addEventListener("click", () => setNav(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setNav(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setNav(false); });

  /* ---------- copy buttons ---------- */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy");
    if (!btn) return;
    const text = btn.dataset.copy ?? document.getElementById(btn.dataset.copyTarget)?.textContent ?? "";
    await copyText(text);
    const label = btn.textContent;
    btn.textContent = "Copied";
    btn.classList.add("is-done");
    setTimeout(() => { btn.textContent = label; btn.classList.remove("is-done"); }, 1600);
  });

  /* ---------- tabs ---------- */
  const tabs = $$('[role="tab"]');
  function selectTab(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowRight" || k === "ArrowLeft") {
        e.preventDefault();
        selectTab(tabs[(i + (k === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length], true);
      } else if (k === "Home") { e.preventDefault(); selectTab(tabs[0], true); }
      else if (k === "End") { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
    });
  });

  /* ---------- number tween ---------- */
  function tween(el, to, ms = 600) {
    const from = Number(el.textContent.replace(/,/g, "")) || 0;
    if (reduceMotion || from === to) { el.textContent = to.toLocaleString("en-US"); return Promise.resolve(); }
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(from + (to - from) * eased).toLocaleString("en-US");
        p < 1 ? requestAnimationFrame(step) : resolve();
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- hero: live scan of the demo app ---------- */
  // Findings are real rows from sample-audit-report.md (examples/vulnerable-lovable-saas).
  const FINDINGS = [
    { sev: "critical", id: "SUPA-008", title: "Credit RPC callable by anyone", path: "supabase/migrations/20260101000000_init.sql:47" },
    { sev: "critical", id: "PAY-001", title: "Webhook does not verify the Stripe signature", path: "supabase/functions/stripe-webhook/index.ts:7" },
    { sev: "critical", id: "SUPA-009", title: "Owner-writable privileged column", path: "supabase/migrations/20260101000000_init.sql:16" },
    { sev: "critical", id: "PAY-006", title: "Price or amount taken from the request", path: "supabase/functions/create-checkout/index.ts:12" },
    { sev: "critical", id: "LLM-001", title: "Unauthenticated LLM route", path: "app/api/generate/route.ts:10" },
    { sev: "high", id: "SUPA-007", title: "User id taken from the request body", path: "app/api/credits/route.ts:5" },
    { sev: "high", id: "RACE-005", title: "Unsafe credit handling in client code or RPC", path: "app/api/credits/route.ts:6" },
  ];
  const TOTAL_FINDINGS = 73, BEFORE_SCORE = 437, AFTER_FINDINGS = 1, AFTER_SCORE = 1;
  const SCAN_FILES = ["supabase/migrations/20260101000000_init.sql", "supabase/functions/stripe-webhook/index.ts", "app/api/credits/route.ts", "app/api/generate/route.ts", "src/lib/billing.ts", ".env"];

  const list = $("#finding-list");
  const status = $("#ledger-status");
  const nFind = $("#stat-findings");
  const nScore = $("#stat-score");
  const meter = $("#meter-fill");
  let runId = 0;

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function findingNode(f, animate) {
    const li = el("li", "finding" + (animate ? " stamp-in" : ""));
    li.appendChild(el("span", `sev sev-${f.sev}`, f.sev.toUpperCase()));
    const t = el("div", "f-title");
    t.appendChild(el("b", "", f.id));
    t.appendChild(document.createTextNode(f.title));
    li.appendChild(t);
    li.appendChild(el("div", "f-path", f.path));
    return li;
  }
  function setMeter(score, clean) {
    meter.style.width = Math.max(score ? 2 : 0, (score / BEFORE_SCORE) * 100) + "%";
    meter.classList.toggle("is-clean", !!clean);
    nScore.classList.toggle("is-clean", !!clean);
    nFind.classList.toggle("is-clean", !!clean);
  }

  function showStatic(fixed) {
    list.replaceChildren(...FINDINGS.map((f) => { const n = findingNode(f, false); if (fixed) n.classList.add("fixed"); return n; }));
    if (!fixed) list.appendChild(el("li", "ledger-more", `${TOTAL_FINDINGS - FINDINGS.length} more findings in the full report`));
    nFind.textContent = fixed ? AFTER_FINDINGS : TOTAL_FINDINGS;
    nScore.textContent = fixed ? AFTER_SCORE : BEFORE_SCORE;
    setMeter(fixed ? AFTER_SCORE : BEFORE_SCORE, fixed);
    status.textContent = fixed ? "After fixes: 1 low finding left" : `${TOTAL_FINDINGS} findings`;
  }

  async function runHero() {
    const id = ++runId;
    const live = () => id === runId;
    list.replaceChildren();
    nFind.textContent = "0"; nScore.textContent = "0"; setMeter(0, false);

    // scanning ticker
    for (let i = 0; i < SCAN_FILES.length && live(); i++) {
      status.textContent = `Reading ${SCAN_FILES[i]}`;
      await sleep(170);
    }
    if (!live()) return;
    status.textContent = "Checking rules";
    await sleep(250);

    // findings stamp in one by one
    for (let k = 0; k < FINDINGS.length && live(); k++) {
      list.appendChild(findingNode(FINDINGS[k], true));
      const frac = (k + 1) / FINDINGS.length;
      const nf = Math.round(TOTAL_FINDINGS * frac * (k === FINDINGS.length - 1 ? 1 : 0.9));
      const sc = Math.round(BEFORE_SCORE * frac * (k === FINDINGS.length - 1 ? 1 : 0.9));
      tween(nFind, nf, 380); tween(nScore, sc, 380); setMeter(sc, false);
      await sleep(430);
    }
    if (!live()) return;
    list.appendChild(el("li", "ledger-more", `${TOTAL_FINDINGS - FINDINGS.length} more findings in the full report`));
    status.textContent = `${TOTAL_FINDINGS} findings, risk score ${BEFORE_SCORE}`;
    await sleep(1700);
    if (!live()) return;

    // fixes land
    status.textContent = "Applying the suggested fixes";
    const rows = $$(".finding", list);
    for (const row of rows) {
      if (!live()) return;
      row.classList.add("fixed");
      $(".sev", row).textContent = "FIXED";
      await sleep(260);
    }
    if (!live()) return;
    $(".ledger-more", list)?.remove();
    await Promise.all([tween(nFind, AFTER_FINDINGS, 800), tween(nScore, AFTER_SCORE, 800)]);
    setMeter(AFTER_SCORE, true);
    status.textContent = "After fixes: 1 low finding left";
  }

  const replay = $("#replay");
  replay.addEventListener("click", () => { reduceMotion ? toggleStatic() : runHero(); });
  let staticFixed = false;
  function toggleStatic() { staticFixed = !staticFixed; showStatic(staticFixed); replay.textContent = staticFixed ? "Show before" : "Show after"; }

  if (reduceMotion) { showStatic(false); replay.textContent = "Show after"; }
  else {
    // start when the hero is on screen
    const io = new IntersectionObserver((entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) { obs.disconnect(); runHero(); }
    }, { threshold: 0.4 });
    io.observe($(".ledger"));
  }

  /* ---------- rule explorer ---------- */
  const RULES = window.RULES || [];
  const SEV_ORDER = ["critical", "high", "medium", "low"];
  const catList = $("#cat-chips"), sevList = $("#sev-chips"), ruleList = $("#rule-list");
  const search = $("#rule-search"), more = $("#rules-more"), countEl = $("#rules-count");
  const PAGE = 12;
  const state = { cat: "all", sev: "all", q: "", expanded: false };

  const implemented = RULES.filter((r) => r.status === "implemented").length;
  countEl.textContent = `${implemented} implemented, ${RULES.length - implemented} planned`;
  const heroBtn = $(".cta-row .btn-ghost");
  if (heroBtn && RULES.length) heroBtn.textContent = `Browse the ${implemented} rules`;

  function chip(label, value, count, group) {
    const b = el("button", "chip");
    b.type = "button";
    b.dataset.value = value;
    b.setAttribute("aria-pressed", "false");
    b.append(label);
    if (count != null) b.appendChild(el("span", "n", String(count)));
    group.appendChild(b);
    return b;
  }
  const cats = [...new Set(RULES.map((r) => r.category))].filter((c) => c !== "Tool");
  chip("All areas", "all", RULES.length, catList);
  cats.forEach((c) => chip(c, c, RULES.filter((r) => r.category === c).length, catList));
  chip("Any severity", "all", null, sevList);
  SEV_ORDER.forEach((s) => chip(s[0].toUpperCase() + s.slice(1), s, RULES.filter((r) => r.severity === s).length, sevList));

  function syncChips() {
    $$(".chip", catList).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === state.cat)));
    $$(".chip", sevList).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === state.sev)));
  }
  catList.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) { state.cat = b.dataset.value; state.expanded = false; renderRules(); } });
  sevList.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) { state.sev = b.dataset.value; state.expanded = false; renderRules(); } });
  search.addEventListener("input", () => { state.q = search.value.trim().toLowerCase(); state.expanded = false; renderRules(); });
  more.addEventListener("click", () => { state.expanded = true; renderRules(); });

  function renderRules() {
    syncChips();
    const matches = RULES.filter((r) =>
      (state.cat === "all" || r.category === state.cat) &&
      (state.sev === "all" || r.severity === state.sev) &&
      (!state.q || r.id.toLowerCase().includes(state.q) || r.title.toLowerCase().includes(state.q)));
    const shown = state.expanded ? matches : matches.slice(0, PAGE);
    ruleList.replaceChildren();
    if (!matches.length) {
      ruleList.appendChild(el("li", "rules-empty", "No rules match. Clear the search or pick another area or severity."));
    }
    shown.forEach((r, i) => {
      const li = el("li", "rule" + (r.status === "planned" ? " planned" : ""));
      li.style.setProperty("--i", Math.min(i, 14));
      const id = el("span", "rule-id");
      const a = el("a", "", r.id);
      a.href = `${REPO}/blob/main/docs/rules/${r.id}.md`;
      a.rel = "noopener";
      id.appendChild(a);
      li.append(id, el("span", `rule-sev ${r.severity}`, r.severity[0].toUpperCase() + r.severity.slice(1)), el("span", "rule-title", r.title),
        el("span", "rule-meta", r.status === "planned" ? "Planned" : `Tier ${r.tier}`));
      ruleList.appendChild(li);
    });
    const hidden = matches.length - shown.length;
    more.hidden = hidden <= 0;
    if (hidden > 0) more.textContent = `Show ${hidden} more`;
  }
  renderRules();

  /* ---------- report bars: grow when scrolled into view ---------- */
  const compare = $("#compare");
  $$(".bar", compare).forEach((b) => b.style.setProperty("--target", b.dataset.w));
  if (reduceMotion) { compare.classList.add("in"); }
  else {
    const io2 = new IntersectionObserver((entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) {
        obs.disconnect();
        compare.classList.add("in");
        $$("[data-count]", compare).forEach((n) => { const to = Number(n.dataset.count); n.textContent = "0"; tween(n, to, 1100); });
      }
    }, { threshold: 0.35 });
    io2.observe(compare);
  }
})();
