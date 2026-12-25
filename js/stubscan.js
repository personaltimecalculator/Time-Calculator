/* Timely pay stub reader (12.16). Off until it's turned on in Settings → Advanced.
 * parse(): turns the text of a pay stub (read on the phone from a photo or screenshot, or pasted) into the lines of
 * Timely's pay stub form. Pure, so it's tested with Node.
 * read(): the on-phone reader (Tesseract, loaded only when someone scans a stub). The picture never leaves the phone,
 * and only the numbers are kept. */
(function (root) {
  "use strict";
  const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

  /* ---------- numbers and words ---------- */
  const DASH = /^(?:[-‐‑‒–—―−=_~·•]{1,4}|n\/?a)$/i;
  // A word of the stub as a number: "$1,234.56", "−$3.46", "(85.20)", "85.20-", "914,00" (a comma read for the point),
  // "-3.10*" (a mark after it). null for words, dates, percents and account numbers.
  function numTok(raw) {
    let t = String(raw == null ? "" : raw).trim().replace(/[‐‑‒–—―−~]/g, "-").replace(/[“”"'`’‘]/g, "");
    if (!t) return null;
    let neg = false, money = false, pct = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    t = t.replace(/^[^\w$(.\-]+/, "").replace(/[^\w)%\-]+$/, ""); // marks around it: "-3.10*", "-3.10°", "«$3.10"
    if (/%$/.test(t)) { pct = true; t = t.slice(0, -1); }
    for (let i = 0; i < 3; i++) {
      if (/^-/.test(t)) { neg = true; t = t.slice(1); } else if (/^\$/.test(t)) { money = true; t = t.slice(1); } else break;
    }
    if (/^\d.*-$/.test(t)) { neg = true; t = t.slice(0, -1); }
    if (!/^(?:\d[\d,.]*|\.\d+)$/.test(t) || /[.,]{2}/.test(t)) return null;
    let s = t;
    const dots = (s.match(/\./g) || []).length;
    if (dots > 1) { const i = s.lastIndexOf("."); s = s.slice(0, i).replace(/[.,]/g, "") + s.slice(i); }
    else if (dots === 1) s = s.replace(/,/g, "");
    else if (/,\d{2}$/.test(s)) { const i = s.lastIndexOf(","); s = s.slice(0, i).replace(/,/g, "") + "." + s.slice(i + 1); }
    else s = s.replace(/,/g, "");
    if (s.endsWith(".")) s = s.slice(0, -1);
    const v = parseFloat(s);
    if (!Number.isFinite(v)) return null;
    const dec = s.includes(".") ? s.length - s.indexOf(".") - 1 : 0;
    if (pct && !(neg && dec === 2)) return null; // a percent ("3%"), not money; "-3.10%" is a deduction with a mark read as %
    return { v, neg, money, dec, digits: s.replace(/\D/g, "").length, raw: String(raw) };
  }
  // A name on the stub in plain words: "Shft Pay @O/T" → "shft pay ot", "401(k)" → "401k", "Pre-Tax Dental" → "pre tax dental".
  function normLabel(s) {
    return String(s || "").toLowerCase()
      .replace(/\bo\s*\/\s*t\b/g, "ot").replace(/\bd\s*\/\s*t\b/g, "dt").replace(/\bw\s*\/\s*h\b/g, "wh").replace(/\bn\s*\/\s*a\b/g, "")
      .replace(/&/g, " and ").replace(/[/@\-–—_|:.,]+/g, " ").replace(/[^a-z0-9 ]+/g, "")
      .replace(/\b(401|403|457) ?(k|b)\b/g, "$1$2").replace(/\s+/g, " ").trim();
  }
  // One line of text as words and numbers ({ w } a word, { n } a number, { dash } an empty column such as "--").
  function tokens(line) {
    const words = typeof line === "string" ? null : line.words;
    const toTok = (w, box) => {
      const n = numTok(w), t = n ? { n } : DASH.test(w) ? { dash: true, w } : { w };
      if (box) { t.x0 = box.x0; t.x1 = box.x1; }
      return t;
    };
    if (words && words.length) {
      return words.flatMap((wd) => String(wd.text || "").replace(/([A-Za-z)\]])([-−–]?\$\d)/g, "$1 $2").split(/\s+/).filter(Boolean).map((w) => toTok(w, wd.bbox)));
    }
    const s = String(typeof line === "string" ? line : line.text || "").replace(/\u00a0/g, " ")
      .replace(/([-−–]?\$)\s+(?=\d)/g, "$1").replace(/([A-Za-z)\]])([-−–]?\$\d)/g, "$1 $2");
    return s.split(/\s+/).filter(Boolean).map((w) => toTok(w));
  }
  // A line split into name + numbers parts, so tables side by side ("Regular 40.00 … Federal Income Tax 75.87 …") come apart.
  function segments(toks) {
    const out = [];
    let cur = null;
    toks.forEach((t) => {
      if (t.w != null && !t.dash) {
        if (!cur || cur.vals.length) { cur = { words: [], vals: [] }; out.push(cur); }
        cur.words.push(t.w);
      } else {
        if (!cur) { cur = { words: [], vals: [] }; out.push(cur); }
        cur.vals.push(t);
      }
    });
    // Numbers before any words ("401 (k)") are part of the name.
    if (out.length > 1 && !out[0].words.length) { out[1].words = out[0].vals.map((v) => (v.n ? v.n.raw : v.w)).concat(out[1].words); out.shift(); }
    // "Premium $3.0": a dollar amount with one decimal right after the name is part of the name.
    out.forEach((sg) => { while (sg.vals.length > 1 && sg.vals[0].n && sg.vals[0].n.money && sg.vals[0].n.dec === 1) sg.vals.shift(); });
    return out;
  }

  /* ---------- what each line is ---------- */
  const RULES = [
    ["earn.regular", ["regular", "reg", "regular pay", "reg pay", "regular earnings", "regular wages", "regular time", "straight time", "base pay", "hourly", "hourly pay", "salary", "regular hourly"]],
    ["earn.overtime", ["overtime", "ot", "overtime pay", "ot pay", "ot premium", "overtime premium", "time and a half", "ot 1 5", "ot 1 5x", "overtime 1 5", "overtime 1 5x"]],
    ["earn.double", ["double time", "doubletime", "dt", "double ot", "double overtime", "dbl time", "dbl ot", "ot 2", "ot 2x", "ot 2 0", "double time pay"]],
    ["earn.holiday", ["holiday", "holiday pay", "hol", "hol pay", "paid holiday", "holiday not worked", "floating holiday"]],
    ["earn.holprem", ["holiday premium", "prem holiday", "premium holiday", "holiday worked", "hol worked", "holiday ot", "hol prem", "holiday prem", "holiday work premium", "holiday worked premium"]],
    ["earn.pto", ["pto", "flex pto", "flexible pto", "standard pto", "stnd pto", "stnd pto pay", "std pto", "pto pay", "paid time off", "vacation", "vacation pay", "vac", "sick", "sick pay", "sick leave", "personal", "personal time", "personal pay", "bereavement", "jury duty", "paid leave"]],
    ["earn.shift", ["shift pay", "shift diff", "shift differential", "shft pay", "shft pay ot", "shft pay dt", "shft hol ot", "shft hol", "shift diff ot", "shift diff dt", "shift pay ot", "shift pay dt", "night diff", "night differential", "night shift", "weekend diff", "weekend differential", "shift premium", "differential", "diff", "evening diff", "shift hol ot"]],
    ["earn.meal", ["meal premium", "rest meal prem", "rest meal premium", "meal rest prem", "meal rest premium", "meal penalty", "meal prem", "rest premium", "rest prem", "rest break premium", "meal period premium", "missed meal", "meal break premium", "rest period premium"]],
    ["earn.other", ["bonus", "annvsry bonus", "anniversary bonus", "incentive", "incentive pay", "commission", "retro", "retro pay", "retroactive pay", "adjustment", "referral", "referral bonus", "sign on bonus", "award", "premium", "nonwrkpaidtme", "non worked paid time", "nonworked paid time", "non work paid time", "anytime pay", "stipend", "tips", "other earnings", "misc earnings", "other pay", "peak pay"]],
    ["pre.benefits", ["medical", "dental", "vision", "health", "health insurance", "medical insurance", "pre tax medical", "pre tax dental", "pre tax vision", "pretax medical", "pretax dental", "pretax vision", "hsa", "fsa", "health savings", "dependent care", "section 125", "sec 125", "cafeteria", "med ins", "dent", "vis", "medical ee", "dental ee", "vision ee"]],
    ["pre.k401", ["401k", "401k trad", "401k traditional", "401k pre tax", "401k pretax", "401k deferral", "401k contribution", "403b", "457", "457b", "pretax 401k", "pre tax 401k", "retirement plan"]],
    ["tax.fed", ["federal income tax", "fed income tax", "federal withholding", "fed withholding", "fed withholdng", "federal withholdng", "fed wh", "federal wh", "fitw", "fit", "federal tax", "fed tax", "federal", "fed inc tax", "federal income", "us income tax", "fed it", "federal income tax withholding", "fed withhold"]],
    ["tax.ss", ["social security", "social security tax", "oasdi", "fica ss", "fica oasdi", "soc sec", "ss tax", "ss", "fica social security", "ee social security", "social sec", "socsec", "oasdi tax", "social security ee"]],
    ["tax.med", ["medicare", "medicare tax", "fica medicare", "fica med", "med tax", "medi", "ee medicare", "mwt", "fica mc", "medicare ee"]],
    ["tax.state", ["ca state income tax", "state income tax", "ca income tax", "ca state tax", "ca withholding", "ca state withholding", "ca sit", "sit", "swt", "state tax", "state withholding", "ca st", "ca state", "california income tax", "california state tax", "california withholding", "ca", "california", "state", "ca inc tax", "ca it", "ca swt", "ca wh", "state income"]],
    ["tax.sdi", ["ca sdi", "ca sdi tax", "sdi", "casdi", "sdi tax", "state disability", "ca disability", "vpdi", "ca vpdi", "ca sdi vpdi", "sdi vpdi", "ca di", "disability insurance", "ca sdi ee"]],
    ["post.other", ["401k loan", "loan", "loan repayment", "401k loan repayment", "anytime pay tkn", "anytime pay taken", "atp repayment", "repayment", "pay advance", "advance", "garnishment", "garnish", "child support", "support order", "levy", "union dues", "dues", "union", "charity", "donation", "united way", "espp", "stock purchase", "roth", "roth 401k", "401k roth", "after tax 401k", "life", "life insurance", "supplemental life", "ad and d", "accident", "critical illness", "hospital indemnity", "ltd", "std", "short term disability", "long term disability", "legal", "legal plan", "pet insurance", "parking", "uniform", "uniforms", "tools", "other deduction", "misc deduction", "post tax", "after tax"]],
    // Totals: the stub's own sums, used to check the lines and to fill a line that couldn't be read.
    ["T.gross", ["gross", "gross pay", "total gross", "gross earnings", "total earnings", "gross wages", "total pay", "current gross", "total gross pay", "earnings total"]],
    ["T.net", ["net pay", "take home", "take home pay", "net check", "net amount", "total net pay", "net", "net earnings", "net income", "check amount", "net paid"]],
    ["T.taxes", ["taxes", "total taxes", "taxes total", "total tax", "total employee taxes", "total statutory", "total statutory deductions", "employee taxes", "total withholdings"]],
    ["T.pre", ["benefits", "total benefits", "total pre tax deductions", "pre tax deductions", "pretax deductions", "total before tax deductions", "before tax deductions"]],
    ["T.k401", ["retirement", "total retirement"]],
    ["T.post", ["other", "total other deductions", "other deductions", "total after tax deductions", "after tax deductions", "post tax deductions", "total post tax deductions", "voluntary deductions", "total voluntary deductions"]],
    ["T.ded", ["total deductions", "deductions", "deductions total"]],
  ];
  // Headings that start a part of the stub (their totals, if any, come from RULES above).
  const SECTIONS = [
    ["earn", ["earnings", "hours and earnings", "current earnings", "earnings and hours", "gross", "income", "pay"]],
    ["tax", ["taxes", "statutory deductions", "statutory", "tax deductions", "employee taxes", "withholdings", "taxes withheld", "tax withholdings", "employee tax deductions"]],
    ["pre", ["benefits", "pre tax deductions", "pretax deductions", "before tax deductions", "pre tax", "before tax"]],
    ["ret", ["retirement"]],
    ["post", ["other", "other deductions", "after tax deductions", "post tax deductions", "voluntary deductions", "deductions", "after tax", "post tax", "miscellaneous deductions"]],
    ["skip", ["employer paid benefits", "employer contributions", "employer benefits", "company contributions", "company paid", "employer paid", "time off", "time off balances", "leave balances", "pto balances", "accruals", "balances", "memo", "memo information", "taxable wages", "tax information", "net pay distribution", "pay distribution", "direct deposit", "deposits", "messages", "important notes"]],
    ["net", ["take home", "net pay"]],
  ];
  // Lines that are never stub lines: taxable wages, balances, accounts, employer money, buttons.
  const IGNORE = /\b(taxable|exempt|exemptions?|allowances?|marital|filing|balances?|available|remaining|accrued|accruals?|accrual|carryover|checking|savings|acct|account|routing|deposits?|calculators?|employer|company|match|gtl|imputed|summary|description|statement|hide|show|content|view|limit|max|maximum)\b/;
  const TAXWORD = /\b(federal|fed|state|ca|social|security|medicare|sdi|fica|oasdi|sui|futa|suta|ss)\b/;

  const lev = (a, b, max) => {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  };
  // Does the phrase appear in the name, word by word, allowing a misread letter in longer words?
  function phraseAt(lw, pw) {
    for (let i = 0; i + pw.length <= lw.length; i++) {
      let ok = true, fuzz = 0;
      for (let j = 0; j < pw.length && ok; j++) {
        const a = lw[i + j], b = pw[j];
        if (a === b) continue;
        const tol = b.length >= 10 ? 2 : b.length >= 5 ? 1 : 0;
        if (tol && !/\d/.test(b) && lev(a, b, tol) <= tol) { fuzz++; continue; }
        ok = false;
      }
      if (ok) return { at: i, fuzz };
    }
    return null;
  }
  function bestMatch(label, list) {
    const lw = label.split(" ");
    let best = null;
    list.forEach(([key, phrases]) => phrases.forEach((p) => {
      if (p.length <= 3 && label !== p) return; // short codes (ss, ca, ot, fit) only on their own
      const pw = p.split(" "), m = phraseAt(lw, pw);
      if (!m) return;
      const score = p.length * 10 - m.fuzz * 15 - (lw.length - pw.length) * 2; // an exact name beats a longer look-alike
      if (!best || score > best.score) best = { key, score, phrase: p, fuzz: m.fuzz, whole: pw.length === lw.length };
    }));
    return best;
  }
  // What a line is: { key } a stub line or total, { sec } a heading, { attach } Units/Rate/Hours for the line above, or null.
  function classify(label) {
    if (!label) return null;
    let ytd = false, lab = label;
    if (/\b(ytd|year to date)\b/.test(lab)) { ytd = true; lab = lab.replace(/\b(ytd|year to date)\b/g, " ").replace(/\s+/g, " ").trim(); if (!lab) return { sec: "hdr" }; }
    if (/^(units?|hours?|hrs|rate|pay rate)$/.test(lab)) return { attach: /rate/.test(lab) ? "rate" : "hours" };
    if (IGNORE.test(lab)) return null;
    if (/\bwages?\b/.test(lab) && TAXWORD.test(lab)) return null;
    if (/\b(date|period|pay period|week ending|check no|check number|employee id|emp id|ssn)\b/.test(lab)) return null;
    const sec = bestMatch(lab, SECTIONS), hit = bestMatch(lab, RULES);
    const hoursOnly = /\b(hours|hrs|units)\b/.test(lab);
    if (hit && hit.fuzz === 0 && hit.whole && sec && sec.whole && sec.fuzz === 0) return { key: hit.key, sec: sec.key, ytd, hoursOnly };
    if (hit) return { key: hit.key, ytd, hoursOnly, fuzz: hit.fuzz, secHint: sec && sec.whole ? sec.key : null };
    if (sec && sec.whole) return { sec: sec.key };
    return null;
  }

  /* ---------- reading the numbers of a line ---------- */
  const isMoney = (n) => n && (n.dec === 2 || n.money);
  // Numbers that may have lost their decimal point in a blurry photo ("469" for 4.69, "321000" for 32.1000).
  const variants = (n) => {
    const out = [{ v: n.v, fix: false }];
    if (n.dec === 0 && n.digits >= 3) { out.push({ v: r2(n.v / 100), fix: true }); if (n.digits >= 5) out.push({ v: n.v / 10000, fix: true }); }
    return out;
  };
  // An earnings line: rate × hours = amount (in either order), then year to date.
  function earnVals(vs, ctx, key) {
    const nums = vs.filter((t) => t && t.n).map((t) => t.n);
    if (!nums.length) return vs.some((t) => t && t.dash) ? { amt: 0, dash: true } : null;
    if (vs[0] && vs[0].dash && nums.length === 1) return { amt: 0, ytd: nums[0].v }; // "-- 1,234.00": none this period
    const sign = (n) => (n.neg ? -1 : 1);
    const base = +ctx.rate || 0, est = (ctx.est || {})[key];
    const tol = (a) => Math.max(0.011, Math.abs(a) * 0.0035);
    let best = null;
    for (let k = 2; k < nums.length; k++) for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
      variants(nums[i]).forEach((a) => variants(nums[j]).forEach((b) => variants(nums[k]).forEach((c) => {
        if (!(c.v > 0) || Math.abs(a.v * b.v - c.v) > tol(c.v)) return;
        const fixes = +a.fix + +b.fix + +c.fix, score = -fixes * 10 - (nums[k].dec === 2 || nums[k].money ? 0 : 3) - (k - j - 1);
        if (!best || score > best.score) best = { i, j, k, a: a.v, b: b.v, c: c.v, score, fix: fixes > 0 };
      })));
    }
    if (best) {
      // Which one is the rate? The header says, or the one near the pay rate, or the one with more decimals, or the first.
      // (When rate × hours is a little off the amount, the hours were misread: they're worked out from the amount below.)
      const ai = nums[best.i], bj = nums[best.j];
      let rateFirst = ctx.order ? ctx.order === "rate" : null;
      if (rateFirst == null && base > 0) {
        const near = (x) => Math.min(...[1, 1.5, 2, 0.5, 0.1, 0.075].map((m) => Math.abs(Math.log(Math.max(x, 0.01) / (base * m)))));
        if (Math.abs(near(best.a) - near(best.b)) > 0.15) rateFirst = near(best.a) < near(best.b);
      }
      if (rateFirst == null && ai.dec !== bj.dec) rateFirst = ai.dec > bj.dec;
      if (rateFirst == null) rateFirst = true;
      const rest = nums.slice(best.k + 1), ytd = rest.length ? rest[rest.length - 1].v : null;
      const rate = rateFirst ? best.a : best.b, off = Math.abs(best.a * best.b - best.c) > 0.02;
      return { amt: r2(sign(nums[best.k]) * best.c), hours: r2(off ? best.c / rate : rateFirst ? best.b : best.a), rate, ytd: ytd != null && ytd >= best.c * 0.99 ? ytd : null, fix: best.fix || off };
    }
    const money = nums.filter(isMoney);
    // No rate × hours that works (a misread hours figure): a rate (4 decimals, or near the pay rate) and the first amount
    // after it that makes a sensible number of hours.
    if (nums.length >= 3) {
      const rateLike = (n) => n.dec >= 3 || (base > 0 && [1, 1.5, 2].some((m) => Math.abs(n.v - base * m) < 0.006));
      let pick = null;
      for (let i = 0; i < nums.length; i++) {
        if (!rateLike(nums[i]) || !(nums[i].v > 0)) continue;
        for (let k = i + 1; k < nums.length; k++) {
          const c = nums[k], h = c.v / nums[i].v;
          if (!isMoney(c) || !(h >= 0.25 && h <= 100)) continue;
          if (est > 0 && Math.abs(Math.log(c.v / est)) > 1.2) continue;
          // Best when the hours it makes are close to a number on the line (the misread hours).
          const close = nums.some((o, oi) => oi !== i && oi !== k && Math.abs(o.v - h) <= Math.max(0.15, h * 0.2));
          const score = (close ? 10 : 0) - k * 0.1;
          if (!pick || score > pick.score) pick = { i, k, h, score };
        }
      }
      if (pick) {
        const c = nums[pick.k], rest = nums.slice(pick.k + 1), ytd = rest.length ? rest[rest.length - 1].v : null;
        return { amt: r2(sign(c) * c.v), hours: r2(pick.h), rate: nums[pick.i].v, ytd: ytd != null && ytd >= c.v * 0.99 ? ytd : null, fix: true };
      }
    }
    if (nums.length === 1) {
      const n = nums[0];
      if (ctx.cols && n.xc != null && ctx.cols.ytd != null && ctx.cols.cur != null && Math.abs(n.xc - ctx.cols.ytd) < Math.abs(n.xc - ctx.cols.cur)) return { amt: 0, ytd: n.v };
      if (est > 20 && n.v > est * 8 && isMoney(n)) return { amt: 0, ytd: n.v };
      return { amt: r2(sign(n) * n.v), weak: !isMoney(n) };
    }
    if (nums.length === 2) {
      const [a, b] = nums;
      // "5.00 187.50": hours and amount, when the amount ÷ hours looks like a pay rate.
      if (base > 0 && a.v > 0 && a.v <= 120 && isMoney(b)) { const rt = b.v / a.v; if (rt >= base * 0.4 && rt <= base * 3.2 && !(b.v >= a.v * 12 && est > 0 && Math.abs(a.v - est) < Math.abs(b.v - est))) return { amt: r2(sign(b) * b.v), hours: r2(a.v) }; }
      if (b.v >= a.v * 0.99) return { amt: r2(sign(a) * a.v), ytd: b.v };
      return { amt: r2(sign(a) * a.v), weak: true };
    }
    // Several numbers but no rate × hours: the money one nearest the estimate (or the one before year to date),
    // then the last as year to date.
    const pool = money.length ? money : nums;
    let pick = pool.length >= 3 ? pool[pool.length - 2] : pool[0];
    if (est > 0) pool.forEach((n) => { if (Math.abs(Math.log(Math.max(n.v, 0.01) / est)) < Math.abs(Math.log(Math.max(pick.v, 0.01) / est))) pick = n; });
    const last = nums[nums.length - 1];
    return { amt: r2(sign(pick) * pick.v), ytd: last !== pick && last.v >= pick.v ? last.v : null, weak: true };
  }
  // A deduction, tax or total: this period, then year to date (a "--" or an empty first column means none this period).
  function dedVals(vs, ctx, key) {
    const nums = vs.filter((t) => t && t.n).map((t) => t.n);
    if (!nums.length) return vs.some((t) => t && t.dash) ? { amt: 0, dash: true } : null;
    if (vs[0] && vs[0].dash) return { amt: 0, ytd: nums[nums.length - 1].v };
    const money = nums.filter(isMoney);
    if (!money.length) return null; // a count, a code or a ZIP, not money
    const est = (ctx.est || {})[key];
    if (money.length === 1) {
      const n = money[0];
      if (ctx.cols && n.xc != null && ctx.cols.ytd != null && ctx.cols.cur != null && Math.abs(n.xc - ctx.cols.ytd) < Math.abs(n.xc - ctx.cols.cur)) return { amt: 0, ytd: n.v };
      if (est > 20 && n.v > est * 8) return { amt: 0, ytd: n.v };
      return { amt: n.v };
    }
    const a = money[money.length - 2], b = money[money.length - 1];
    if (b.v >= a.v * 0.99) return { amt: a.v, ytd: b.v };
    return { amt: money[0].v, weak: true };
  }

  /* ---------- dates ---------- */
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  const DATE_RE = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})|(\d{4})-(\d{1,2})-(\d{1,2})|\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})|\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})/gi;
  const ymd = (y, m, d) => {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCDate() === d ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  };
  function dateHits(text) {
    const out = [];
    let m;
    DATE_RE.lastIndex = 0;
    while ((m = DATE_RE.exec(text))) {
      const d = m[1] ? ymd(m[3], m[1], m[2]) : m[4] ? ymd(m[4], m[5], m[6]) : m[7] ? ymd(m[9], MON[m[7].toLowerCase()], m[8]) : ymd(m[12], MON[m[11].toLowerCase()], m[10]);
      if (d) out.push({ d, at: m.index, end: m.index + m[0].length });
    }
    return out;
  }
  // The pay date and the pay period, from labels like "Pay Date:", "Check Date", "Period Beginning", "Pay period … – …".
  function findDates(text) {
    const t = String(text || "").replace(/\s+/g, " "), hits = dateHits(t), res = {};
    const before = (h, n) => t.slice(Math.max(0, h.at - n), h.at).toLowerCase();
    hits.forEach((h, i) => {
      const b = before(h, 28);
      if (!res.pay && /(pay ?date|check ?date|pay ?day|payment date|deposit date|paid on|advice date|pay on)\W*$/.test(b)) res.pay = h.d;
      else if (!res.from && /(period (beginning|begin|start|starting|from)|period start date|from|begin date|start date)\W*$/.test(b)) res.from = h.d;
      else if (!res.to && /(period (ending|end)|period end date|week ending|end date|through|thru|to)\W*$/.test(b)) res.to = h.d;
      else if (!res.from && /(pay period|period|for the period)\W*$/.test(b)) {
        res.from = h.d;
        const nx = hits[i + 1];
        if (nx && nx.at - h.end <= 6) res.to = nx.d;
      }
    });
    if (res.from && !res.to) { const i = hits.findIndex((h) => h.d === res.from), nx = hits[i + 1]; if (nx && nx.at - hits[i].end <= 6 && nx.d >= res.from) res.to = nx.d; }
    if (!res.pay && !res.from && hits.length === 1) res.guess = hits[0].d;
    return res;
  }

  /* ---------- the whole stub ---------- */
  const YTD_OF = { "tax.fed": "fed", "tax.state": "state", "pre.benefits": "benefits", "pre.k401": "k401", "earn.overtime": "overtime" };
  // input: the stub's text (a string), or pages: [[line, …], …] where a line is a string or { text, words: [{ text, bbox }] }.
  // ctx: { est: { "earn.regular": 770.4, … } (Timely's estimate, to tell this period from year to date), rate: pay per hour }.
  function parse(input, ctx) {
    ctx = Object.assign({}, ctx || {});
    const pages = typeof input === "string" ? [input.split(/\r?\n/)] : Array.isArray(input) && input.length && !Array.isArray(input[0]) ? [input] : input || [];
    const items = [], totals = {}, seen = [];
    let allText = "";
    pages.forEach((page, pi) => {
      let sec = pi ? ctx.lastSec || "earn" : "earn", last = null;
      ctx.cols = null;
      const lines = [];
      page.forEach((raw) => {
        const text = typeof raw === "string" ? raw : raw.text != null ? raw.text : (raw.words || []).map((w) => w.text).join(" ");
        allText += text + "\n";
        if (/^\s*[\d.,]+\s*(units?|hours?|hrs)\s*$/i.test(text)) return; // "42.5 Units" under Gross: all the hours
        const toks = tokens(raw);
        toks.forEach((t) => { if (t.n && t.x0 != null) t.n.xc = (t.x0 + t.x1) / 2; });
        const segs = segments(toks);
        if (!segs.length) return;
        const valueOnly = segs.length === 1 && !segs[0].words.length, prev = lines[lines.length - 1];
        // Pasted text has a line's name, then its amount on the next line.
        if (valueOnly && prev && !prev.segs[prev.segs.length - 1].vals.length) { prev.segs[prev.segs.length - 1].vals.push(...segs[0].vals); return; }
        lines.push({ segs, toks, text });
      });
      lines.forEach((L) => {
        const low = normLabel(L.text);
        // A column heading: where "this period" and "year to date" are, and whether Rate or Hours comes first.
        if (/\b(ytd|year to date)\b/.test(low) && /\b(current|this period|amount|earnings|deductions)\b/.test(low) && !L.toks.some((t) => t.n)) {
          const xs = {};
          L.toks.forEach((t, i) => {
            const w = normLabel(t.w || ""), nx = normLabel((L.toks[i + 1] || {}).w || "");
            if (t.x0 == null) return;
            if (w === "ytd" || (w === "year" && nx === "to")) xs.ytd = w === "ytd" ? (t.x0 + t.x1) / 2 : t.x0 + (((L.toks[i + 3] || t).x1 || t.x1) - t.x0) / 2;
            if (w === "current" || w === "amount" || (w === "this" && nx === "period")) xs.cur = w === "this" ? (t.x0 + ((L.toks[i + 1] || t).x1)) / 2 : (t.x0 + t.x1) / 2;
          });
          ctx.cols = xs.cur != null && xs.ytd != null ? xs : null;
        }
        if (/\brate\b/.test(low) && /\b(hours|hrs|units)\b/.test(low) && !L.toks.some((t) => t.n)) ctx.order = low.search(/\brate\b/) < low.search(/\b(hours|hrs|units)\b/) ? "rate" : "hours";
        let skipLine = false;
        L.segs.forEach((sg) => {
          if (skipLine) return;
          const label = normLabel(sg.words.join(" "));
          const c = classify(label);
          if (!c) {
            // A name that isn't a stub line (balances, accounts…): ignore it and anything after it on the line.
            if (label && IGNORE.test(label)) skipLine = true;
            return;
          }
          if (c.attach) {
            if (!last || !sg.vals.length) return;
            const n = sg.vals.find((t) => t.n);
            if (n) last[c.attach] = n.n.v;
            return;
          }
          if (c.sec && !c.key) { if (c.sec !== "hdr") sec = c.sec; last = null; return; }
          let key = c.key;
          if (c.sec) sec = c.sec;
          if (sec === "skip" && !(c.sec && c.sec !== "skip")) return;
          // "Other" with an amount after the deductions is their total; in the earnings it's other pay.
          if (key === "T.post" && sec === "earn" && label === "other") key = "earn.other";
          if (key === "earn.other" && label === "other" && /^(tax|pre|ret|post)$/.test(sec)) key = "T.post";
          // A section's heading with its total ("Taxes −$187.94") also starts that section.
          if (key[0] === "T") {
            const v = dedVals(sg.vals, ctx, key);
            if (c.secHint) sec = c.secHint;
            if (key === "T.gross") sec = "earn";
            if (key === "T.taxes") sec = "tax";
            if (key === "T.pre") sec = "pre";
            if (key === "T.k401") sec = "ret";
            if (key === "T.post") sec = "post";
            if (key === "T.net") sec = "net";
            last = null;
            if (!v) return;
            const tk = key.slice(2), tv = c.ytd ? { amt: null, ytd: v.amt } : v;
            if (!totals[tk] || totals[tk].page === pi) totals[tk] = Object.assign(totals[tk] && totals[tk].page === pi ? totals[tk] : {}, { amt: tv.amt != null ? tv.amt : (totals[tk] || {}).amt, ytd: tv.ytd != null ? tv.ytd : (totals[tk] || {}).ytd, page: pi });
            return;
          }
          const g = key.split(".")[0];
          if (g === "earn") {
            if (c.hoursOnly) {
              // "Regular Hours 40.00": hours, not pay.
              const n = sg.vals.find((t) => t.n);
              if (n && (key === "earn.regular" || key === "earn.overtime")) items.push({ key, label, amt: null, hours: n.n.v, page: pi, hoursLine: true });
              return;
            }
            if (sec !== "earn" && sec !== "net" && /^(tax|pre|ret|post)$/.test(sec) && (key === "earn.other" || key === "earn.pto")) return; // "Personal…" / "Bonus…" in a deductions part
            const v = earnVals(sg.vals, ctx, key);
            if (!v) { last = null; return; }
            if (c.ytd) { if (v.amt) items.push({ key, label, amt: null, ytd: Math.abs(v.amt), page: pi }); return; }
            last = { key, label, amt: v.amt, hours: v.hours != null ? v.hours : null, rate: v.rate != null ? v.rate : null, ytd: v.ytd, fix: !!v.fix, weak: !!v.weak, dash: !!v.dash, fuzz: c.fuzz || 0, page: pi };
            items.push(last);
            sec = "earn";
            return;
          }
          const v = dedVals(sg.vals, ctx, key);
          last = null;
          if (!v) return;
          if (c.ytd) { items.push({ key, label, amt: null, ytd: v.amt, page: pi }); return; }
          items.push({ key, label, amt: v.amt, ytd: v.ytd, weak: !!v.weak, dash: !!v.dash, fuzz: c.fuzz || 0, page: pi });
          if (g === "tax") sec = "tax"; else if (key === "pre.k401") sec = sec === "ret" ? "ret" : sec; else if (g === "pre" && sec !== "pre") sec = sec === "earn" ? "pre" : sec;
        });
      });
      ctx.lastSec = sec;
    });
    // Screenshots that overlap: a line already read on an earlier picture is the same line, not a second one.
    const kept = [];
    items.forEach((it) => {
      const twin = it.page > 0 && kept.find((o) => o.page < it.page && o.key === it.key && o.label === it.label && o.amt === it.amt && o.ytd === it.ytd);
      if (twin) { if (twin.hours == null && it.hours != null) twin.hours = it.hours; if (twin.rate == null && it.rate != null) twin.rate = it.rate; return; }
      kept.push(it);
    });
    seen.push(...kept);
    // Units × Rate under an earnings line should give its amount; fix a misread one where the others agree.
    kept.forEach((it) => {
      if (it.key.split(".")[0] !== "earn" || it.amt == null || it.hours == null || it.rate == null || it.hoursLine) return;
      if (Math.abs(it.hours * it.rate - Math.abs(it.amt)) <= Math.max(0.011, Math.abs(it.amt) * 0.0035)) return;
      it.check = true;
    });
    const st = { earn: {}, hrs: {}, pre: {}, tax: {}, post: {}, ytd: {} }, lines = [];
    const add = (g, k, v) => { st[g][k] = r2((st[g][k] || 0) + v); };
    kept.forEach((it) => {
      const [g, k] = it.key.split(".");
      if (it.amt != null) {
        add(g, k, it.amt);
        lines.push({ key: it.key, label: it.label, amt: it.amt, check: !!(it.check || it.fix || it.weak || it.fuzz) });
      }
      if (g === "earn" && (k === "regular" || k === "overtime") && it.hours != null && (it.hoursLine ? st.hrs[k] == null : true)) st.hrs[k] = r2((it.hoursLine ? 0 : st.hrs[k] || 0) + it.hours);
      const yk = YTD_OF[it.key];
      if (yk && it.ytd != null) st.ytd[yk] = r2((st.ytd[yk] || 0) + it.ytd);
    });
    const sum = (o) => r2(Object.keys(o).reduce((t, k) => t + (+o[k] || 0), 0));
    const T = {};
    Object.keys(totals).forEach((k) => { T[k] = totals[k]; });
    const used = [];
    // A part whose lines couldn't all be read: its total fills in (benefits, retirement and "other" each go to one line).
    [["pre", "pre", "benefits"], ["k401", "pre", "k401"], ["post", "post", "other"]].forEach(([tk, g, k]) => {
      const t = T[tk];
      if (!t || t.amt == null) return;
      const have = st[g][k] || 0;
      if (tk === "k401" && kept.some((it) => it.key === "pre.k401")) return;
      if (Math.abs(have - t.amt) >= 0.01 && t.amt > have) { st[g][k] = r2(t.amt); used.push(k); }
      if (t.ytd != null && (k === "benefits" || k === "k401") && st.ytd[k] == null) st.ytd[k] = r2(t.ytd);
    });
    if (T.gross && T.gross.ytd != null) st.ytd.gross = r2(T.gross.ytd);
    if (T.net && T.net.amt != null) st.net = r2(T.net.amt);
    Object.keys(st).forEach((g) => { if (typeof st[g] === "object") Object.keys(st[g]).forEach((k) => { if (st[g][k] < 0) st[g][k] = 0; }); });
    // Checks: do the lines add up to the stub's own totals?
    const gross = sum(st.earn), taxes = sum(st.tax), pre = sum(st.pre), post = sum(st.post), calc = r2(gross - pre - taxes - post);
    const checks = [];
    const chk = (what, stub, got) => { if (stub != null) checks.push({ what, stub: r2(stub), lines: r2(got), ok: Math.abs(stub - got) < 0.02 }); };
    if (T.gross) chk("gross", T.gross.amt, gross);
    if (T.taxes) chk("taxes", T.taxes.amt, taxes);
    if (st.net != null) chk("net", st.net, calc);
    const dates = findDates(allText);
    const nLines = lines.length;
    return {
      ok: nLines >= 2 || (nLines >= 1 && st.net != null),
      st, lines, checks, totals: T, filled: used,
      pay: dates.pay || null, from: dates.from || null, to: dates.to || null, guess: dates.guess || null,
      n: nLines + (st.net != null ? 1 : 0),
      score: nLines + (st.net != null ? 2 : 0) + checks.filter((c) => c.ok).length * 3 - checks.filter((c) => !c.ok).length * 2 - lines.filter((l) => l.check).length * 0.5,
    };
  }

  /* ---------- the on-phone reader (browser only) ---------- */
  const VENDOR = "vendor/tesseract-7.0.0/";
  // heard: when the reader last said anything. curFail: ends the read in progress with an error (stopped, crashed or stuck).
  let libP = null, workerP = null, onProg = null, idleT = 0, heard = 0, curFail = null;
  const abs = (p) => new URL(p, root.location.href).href;
  function loadLib() {
    if (!libP) libP = new Promise((ok, no) => {
      if (root.Tesseract) { ok(root.Tesseract); return; }
      const s = root.document.createElement("script");
      s.src = abs(VENDOR + "tesseract.min.js");
      s.onload = () => (root.Tesseract ? ok(root.Tesseract) : no(new Error("reader")));
      s.onerror = () => { libP = null; no(new Error("reader")); };
      root.document.head.appendChild(s);
    });
    return libP;
  }
  function getWorker() {
    clearTimeout(idleT);
    if (!workerP) {
      // If a download stalls (no word from the reader for 2 minutes), give up so the app can say so.
      let dog = 0, late = false;
      heard = Date.now();
      const made = loadLib().then((T) => T.createWorker("eng", 1, {
        workerPath: abs(VENDOR + "worker.min.js"), corePath: abs(VENDOR + "core"), langPath: abs(VENDOR + "lang"),
        workerBlobURL: false, logger: (m) => { heard = Date.now(); if (onProg) onProg(m); },
        errorHandler: () => { const f = curFail; if (f) { stop(); f(new Error("reader")); } },
      }));
      const stall = new Promise((ok, no) => { dog = setInterval(() => { if (Date.now() - heard > 120000) no(new Error("reader")); }, 3000); });
      made.then((w) => { if (late) w.terminate(); }, () => {});
      workerP = Promise.race([made, stall])
        .then(async (w) => { await w.setParameters({ tessedit_pageseg_mode: "4", preserve_interword_spaces: "1", user_defined_dpi: "300" }); return w; })
        .finally(() => clearInterval(dog));
      workerP.catch(() => { late = true; workerP = null; });
    }
    return workerP;
  }
  // Let go of the reader (it holds a lot of memory) a minute after the last scan.
  function idle() {
    clearTimeout(idleT);
    idleT = setTimeout(stop, 60000);
  }
  // Let go of it now (the switch was turned off). A read in progress ends with an error instead of waiting forever.
  function stop() {
    clearTimeout(idleT);
    const p = workerP, f = curFail;
    workerP = null;
    curFail = null;
    if (p) p.then((w) => w.terminate()).catch(() => {});
    if (f) f(new Error("stopped"));
  }
  function loadImg(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { ok(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error("image")); };
      img.src = url;
    });
  }
  // The picture, sized for reading, in gray (dark mode turned light); mode "even" also evens out shadows (for photos).
  function prep(img, mode) {
    const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
    let sc = Math.min(1, 2200 / W0, Math.sqrt(8e6 / (W0 * H0)));
    if (W0 < 1000) sc = Math.min(2, 1100 / W0);
    const W = Math.max(1, Math.round(W0 * sc)), H = Math.max(1, Math.round(H0 * sc));
    const c = root.document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H), p = d.data, n = W * H, y = new Float32Array(n);
    let tot = 0;
    const hist = new Uint32Array(64);
    for (let i = 0; i < n; i++) { const v = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2]; y[i] = v; tot += v; if (!(i % 7)) hist[v >> 2]++; }
    const dark = tot / n < 110;
    if (dark) for (let i = 0; i < n; i++) y[i] = 255 - y[i];
    const flat = Math.max(...hist) / Math.ceil(n / 7); // most of a screenshot is one exact color; a photo has none
    if (mode === "even") {
      const I = new Float64Array((W + 1) * (H + 1)), s = Math.max(8, Math.round(W / 48)), t = 0.15;
      for (let yy = 0; yy < H; yy++) { let row = 0; for (let x = 0; x < W; x++) { row += y[yy * W + x]; I[(yy + 1) * (W + 1) + x + 1] = I[yy * (W + 1) + x + 1] + row; } }
      for (let yy = 0; yy < H; yy++) {
        const y0 = Math.max(0, yy - s), y1 = Math.min(H, yy + s + 1);
        for (let x = 0; x < W; x++) {
          const x0 = Math.max(0, x - s), x1 = Math.min(W, x + s + 1);
          const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
          y[yy * W + x] = y[yy * W + x] < m * (1 - t) ? 0 : 255;
        }
      }
    }
    for (let i = 0; i < n; i++) { const v = y[i]; p[4 * i] = v; p[4 * i + 1] = v; p[4 * i + 2] = v; p[4 * i + 3] = 255; }
    g.putImageData(d, 0, 0);
    return { canvas: c, photo: flat < 0.2, dark };
  }
  function linesOf(data) {
    const out = [];
    (data.blocks || []).forEach((b) => (b.paragraphs || []).forEach((pa) => (pa.lines || []).forEach((l) => {
      const words = (l.words || []).filter((w) => w.text && w.text.trim()).map((w) => ({ text: w.text, bbox: w.bbox }));
      if (words.length) out.push({ text: words.map((w) => w.text).join(" "), words });
    })));
    if (!out.length && data.text) return String(data.text).split(/\n/);
    return out;
  }
  // Read pictures of a stub (several screenshots of a long one are fine). opts: { ctx, progress(text, share 0–1), first(bool) }.
  // Resolves to parse()'s result, plus pics: how many pictures were read.
  async function read(files, opts) {
    opts = opts || {};
    const say = (t, f) => { if (opts.progress) opts.progress(t, f); };
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || "") || /\.(png|jpe?g|heic|heif|webp|gif|bmp)$/i.test(f.name || ""));
    if (!list.length) throw new Error("none");
    let ready = !!workerP;
    if (curFail) curFail(new Error("stopped")); // one read at a time
    // Everything below waits on guard(), which also ends if the reader is stopped, reports an error, or goes quiet for a minute.
    const abort = new Promise((ok, no) => { curFail = no; });
    abort.catch(() => {});
    const mine = curFail, guard = (pr) => Promise.race([pr, abort]);
    say(ready ? "Getting ready…" : "Getting the reader ready…", 0);
    onProg = (m) => { if (!ready && m && /loading|initializ/i.test(m.status || "")) say("Getting the reader ready…", Math.min(0.9, +m.progress || 0) * 0.15); };
    let dog = 0;
    const pages = [];
    try {
      const w = await guard(getWorker());
      ready = true;
      heard = Date.now();
      dog = setInterval(() => { if (Date.now() - heard > 60000 && curFail === mine) { stop(); mine(new Error("reader")); } }, 3000);
      for (let i = 0; i < list.length; i++) {
        const label = list.length > 1 ? `Reading picture ${i + 1} of ${list.length}…` : "Reading your stub…";
        const share = (k) => 0.15 + (0.85 * (i + k)) / list.length;
        say(label, share(0));
        const img = await guard(loadImg(list[i]));
        heard = Date.now();
        const first = prep(img, "plain");
        const passes = first.photo ? ["even", "plain"] : ["plain", "even"];
        let best = null;
        for (let pi = 0; pi < passes.length; pi++) {
          const pic = pi === 0 && passes[0] === "plain" ? first : prep(img, passes[pi]);
          onProg = (m) => { if (m && m.status === "recognizing text") say(label, share((pi + (+m.progress || 0)) / passes.length)); };
          heard = Date.now();
          const res = await guard(w.recognize(pic.canvas, {}, { text: true, blocks: true }));
          const lines = linesOf(res.data), got = parse([lines], opts.ctx);
          if (!best || got.score > best.got.score) best = { lines, got };
          if (got.score >= 8 && got.checks.length && got.checks.every((c) => c.ok)) break; // everything adds up: no second pass needed
          if (pi === 0 && got.score >= 12) break;
        }
        pages.push(best.lines);
      }
    } finally {
      clearInterval(dog);
      if (curFail === mine) curFail = null;
      onProg = null;
      if (workerP) idle();
    }
    say("Done", 1);
    return Object.assign(parse(pages, opts.ctx), { pics: list.length });
  }

  const StubScan = { numTok, normLabel, tokens, segments, classify, earnVals, dedVals, findDates, parse, read, stop, VENDOR };
  if (typeof module !== "undefined" && module.exports) module.exports = StubScan;
  else root.StubScan = StubScan;
})(typeof self !== "undefined" ? self : this);
