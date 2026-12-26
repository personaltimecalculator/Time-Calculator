/* TimeBank calculation engine.
 * Pure functions only (no page code), so everything here can be tested with Node.
 * Times of day are minutes after midnight. Dates are "day numbers" (days since 1970-01-01, UTC).
 */
(function (root) {
  "use strict";

  const DAY = 1440;
  const MS_DAY = 864e5;
  const pad = (n) => String(n).padStart(2, "0");
  const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WORK_TYPES = ["regular", "met", "vet", "metot"];
  const DAY_TYPES = {
    off: "Off",
    regular: "Regular",
    met: "MET",
    vet: "VET",
    metot: "MET Overtime",
    pto: "PTO day",
    upt: "Called out / UPT",
  };

  /* ---------- time of day ---------- */
  function parseTime(v) {
    if (v == null || v === "") return null;
    const m = /^(\d{1,2}):(\d{2})/.exec(String(v));
    if (!m) return null;
    return (+m[1]) * 60 + (+m[2]);
  }
  function timeStr(min) {
    const m = ((Math.round(min) % DAY) + DAY) % DAY;
    return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }
  function fmtClock(min) {
    if (min == null || !isFinite(min)) return "—";
    const m = ((Math.round(min) % DAY) + DAY) % DAY;
    const h24 = Math.floor(m / 60), mm = m % 60;
    return `${h24 % 12 || 12}:${pad(mm)} ${h24 >= 12 ? "PM" : "AM"}`;
  }
  function fmtDur(min) {
    min = Math.round(min || 0);
    const neg = min < 0;
    min = Math.abs(min);
    const h = Math.floor(min / 60), m = min % 60;
    const hs = `${h} hour${h === 1 ? "" : "s"}`;
    const s = h && m ? `${hs} ${m} min` : h ? hs : `${m} min`;
    return neg ? "−" + s : s;
  }
  function fmtHours(min) { return (Math.round((min / 60) * 100) / 100).toFixed(2); }
  function money(x) {
    const neg = x < -0.004;
    const s = Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (neg ? "−$" : "$") + s;
  }
  function normalizeAfter(t, anchor) {
    while (t < anchor) t += DAY;
    return t;
  }
  function overlap(a1, a2, b1, b2) { return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1)); }
  function roundUpBlock(x, block) { block = block || 15; return x > 0 ? Math.ceil(x / block) * block : 0; }

  /* ---------- dates ---------- */
  function fromYMD(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / MS_DAY); }
  function dnum(s) {
    if (typeof s === "number") return s;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s || "");
    return m ? fromYMD(+m[1], +m[2], +m[3]) : null;
  }
  function parts(n) {
    const d = new Date(n * MS_DAY);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  function dstr(n) { const p = parts(n); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; }
  function weekday(n) { return (((n + 4) % 7) + 7) % 7; }
  function weekStartOf(n, startDay) { return n - ((weekday(n) - (startDay || 0) + 7) % 7); }
  function todayNum(now) {
    now = now || new Date();
    return fromYMD(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function addMonths(n, k) {
    const p = parts(n);
    const t = new Date(Date.UTC(p.y, p.m - 1 + k, 1));
    const y = t.getUTCFullYear(), m = t.getUTCMonth() + 1;
    return fromYMD(y, m, Math.min(p.d, daysInMonth(y, m)));
  }
  function fmtDate(n, opt) {
    opt = opt || {};
    const p = parts(n);
    let s = `${MONTHS[p.m - 1]} ${p.d}`;
    if (opt.year) s += `, ${p.y}`;
    if (!opt.noWeekday) s = `${WEEKDAYS[weekday(n)]}, ${s}`;
    return s;
  }
  function localMs(dn, min) {
    const p = parts(dn);
    return new Date(p.y, p.m - 1, p.d, 0, min).getTime();
  }

  /* ---------- holidays ---------- */
  function nthWeekday(y, m, wd, n) {
    const first = fromYMD(y, m, 1);
    return first + ((wd - weekday(first) + 7) % 7) + (n - 1) * 7;
  }
  function lastWeekday(y, m, wd) {
    const last = fromYMD(y, m, daysInMonth(y, m));
    return last - ((weekday(last) - wd + 7) % 7);
  }
  const HOLIDAY_RULES = [
    { id: "newyear", name: "New Year's Day", f: (y) => fromYMD(y, 1, 1) },
    { id: "mlk", name: "Martin Luther King Jr. Day", f: (y) => nthWeekday(y, 1, 1, 3) },
    { id: "memorial", name: "Memorial Day", f: (y) => lastWeekday(y, 5, 1) },
    { id: "independence", name: "Independence Day", f: (y) => fromYMD(y, 7, 4) },
    { id: "labor", name: "Labor Day", f: (y) => nthWeekday(y, 9, 1, 1) },
    { id: "thanksgiving", name: "Thanksgiving Day", f: (y) => nthWeekday(y, 11, 4, 4) },
    { id: "christmas", name: "Christmas Day", f: (y) => fromYMD(y, 12, 25) },
  ];
  function holidaysForYear(y, s) {
    const on = (s && s.holidays && s.holidays.enabled) || {};
    const list = HOLIDAY_RULES.filter((r) => on[r.id] !== false).map((r) => ({ dn: r.f(y), name: r.name, id: r.id }));
    ((s && s.holidays && s.holidays.custom) || []).forEach((c) => {
      const dn = dnum(c.date);
      if (dn != null && parts(dn).y === y) list.push({ dn, name: c.name || "Holiday", id: "custom" });
    });
    return list.sort((a, b) => a.dn - b.dn);
  }
  function holidayName(dn, s) {
    const h = holidaysForYear(parts(dn).y, s).find((x) => x.dn === dn);
    return h ? h.name : null;
  }
  function nextHoliday(fromDn, s) {
    const y = parts(fromDn).y;
    return holidaysForYear(y, s).concat(holidaysForYear(y + 1, s)).find((h) => h.dn >= fromDn) || null;
  }

  /* ---------- personal calendar (12.10) ---------- */
  // Easter Sunday (the Gregorian rule, worked out here so nothing is fetched).
  function easterDay(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return fromYMD(y, Math.floor(n / 31), (n % 31) + 1);
  }
  // Holidays and other days people plan around, for the Personal calendar. The Work calendar keeps its own paid holidays.
  const PERSONAL_HOLIDAYS = [
    ["newyear", "New Year's Day", (y) => fromYMD(y, 1, 1)],
    ["mlk", "Martin Luther King Jr. Day", (y) => nthWeekday(y, 1, 1, 3)],
    ["valentine", "Valentine's Day", (y) => fromYMD(y, 2, 14)],
    ["presidents", "Presidents' Day", (y) => nthWeekday(y, 2, 1, 3)],
    ["dst", "Daylight saving time starts", (y) => nthWeekday(y, 3, 0, 2)],
    ["stpatrick", "St. Patrick's Day", (y) => fromYMD(y, 3, 17)],
    ["easter", "Easter", easterDay],
    ["cinco", "Cinco de Mayo", (y) => fromYMD(y, 5, 5)],
    ["mother", "Mother's Day", (y) => nthWeekday(y, 5, 0, 2)],
    ["memorial", "Memorial Day", (y) => lastWeekday(y, 5, 1)],
    ["father", "Father's Day", (y) => nthWeekday(y, 6, 0, 3)],
    ["juneteenth", "Juneteenth", (y) => fromYMD(y, 6, 19)],
    ["independence", "Independence Day", (y) => fromYMD(y, 7, 4)],
    ["labor", "Labor Day", (y) => nthWeekday(y, 9, 1, 1)],
    ["columbus", "Columbus Day / Indigenous Peoples' Day", (y) => nthWeekday(y, 10, 1, 2)],
    ["halloween", "Halloween", (y) => fromYMD(y, 10, 31)],
    ["dstend", "Daylight saving time ends", (y) => nthWeekday(y, 11, 0, 1)],
    ["veterans", "Veterans Day", (y) => fromYMD(y, 11, 11)],
    ["thanksgiving", "Thanksgiving", (y) => nthWeekday(y, 11, 4, 4)],
    ["xmaseve", "Christmas Eve", (y) => fromYMD(y, 12, 24)],
    ["christmas", "Christmas Day", (y) => fromYMD(y, 12, 25)],
    ["nye", "New Year's Eve", (y) => fromYMD(y, 12, 31)],
  ];
  function personalHolidays(y) {
    return PERSONAL_HOLIDAYS.map((h) => ({ id: h[0], name: h[1], dn: h[2](y) })).sort((a, b) => a.dn - b.dn);
  }
  // Personal events and birthdays live in s.events. An event: { id, kind: "event" | "bday", title, date, end?,
  // allDay, start?, endTime?, repeat, until?, skip?, color, alert?, countdown?, notes?, age? }. A birthday repeats
  // every year and lasts all day; its date's year is the year they were born when age is on.
  const EV_REPEATS = ["none", "day", "week", "2week", "month", "year"];
  const MAX_EVENTS = 300, MAX_EV_TITLE = 80, MAX_EV_NOTES = 500;
  // 12.12: your own calendar subjects (Doctor, Car, ...), each with a color and a drawn icon. Birthdays, Holidays and
  // Bills are built in (only their colors change, in S.calColors).
  const MAX_SUBJECTS = 30, MAX_SUBJ_NAME = 24;
  const okColor = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  function cleanSubject(x) {
    if (!x || typeof x !== "object") return null;
    const name = String(x.name || "").replace(/\s+/g, " ").trim().slice(0, MAX_SUBJ_NAME), id = String(x.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
    if (!name || !id || /^(ev|bday|hol|bill|shared)$/.test(id)) return null;
    return { id, name, color: okColor(x.color) ? x.color.toLowerCase() : "#3b82f6", icon: /^[a-z0-9]{2,16}$/.test(x.icon || "") ? x.icon : "calstar" };
  }
  function cleanSubjects(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).map(cleanSubject).filter((x) => x && !seen.has(x.id) && seen.add(x.id)).slice(0, MAX_SUBJECTS);
  }
  const evRepeat = (ev) => (ev && ev.kind === "bday" ? "year" : EV_REPEATS.indexOf(ev && ev.repeat) >= 0 ? ev.repeat : "none");
  const evAllDay = (ev) => !!(ev && (ev.kind === "bday" || ev.allDay || parseTime(ev.start) == null));
  // How many days after its first day an event ends (0 = the same day). Only all-day events run over several days.
  function evLength(ev) {
    const a = dnum(ev && ev.date), b = dnum(ev && ev.end);
    return a == null || b == null || !evAllDay(ev) || ev.kind === "bday" ? 0 : Math.max(0, Math.min(366, b - a));
  }
  // The days each time of an event starts, for the times that overlap from..to (day numbers, both ends included),
  // soonest first; max: stop after that many. A month step from the 29th to 31st lands on the last day of shorter
  // months, and a Feb 29 birthday is on Feb 28 in other years.
  function evStarts(ev, from, to, max) {
    const d0 = dnum(ev && ev.date);
    if (d0 == null || to < from) return [];
    const len = evLength(ev), rep = evRepeat(ev), lim = max || 1e4;
    const u = dnum(ev.until), until = rep !== "none" && u != null ? u : Infinity;
    const skip = Array.isArray(ev.skip) ? ev.skip : [];
    const out = [];
    const add = (s) => { if (s >= d0 && s <= until && s + len >= from && s <= to && skip.indexOf(dstr(s)) < 0) out.push(s); return out.length >= lim; };
    const lo = Math.max(d0, from - len);
    if (rep === "none") add(d0);
    else if (rep === "day" || rep === "week" || rep === "2week") {
      const step = rep === "day" ? 1 : rep === "week" ? 7 : 14;
      for (let s = d0 + Math.max(0, Math.ceil((lo - d0) / step)) * step; s <= to && s <= until; s += step) if (add(s)) break;
    } else if (rep === "month") {
      const p0 = parts(d0), pl = parts(lo), pt = parts(to);
      for (let y = pl.y, m = pl.m; y < pt.y || (y === pt.y && m <= pt.m); m === 12 ? (y++, m = 1) : m++) {
        if (add(fromYMD(y, m, Math.min(p0.d, daysInMonth(y, m))))) break;
      }
    } else if (rep === "year") {
      const p0 = parts(d0);
      for (let y = parts(lo).y; y <= parts(to).y; y++) if (add(fromYMD(y, p0.m, Math.min(p0.d, daysInMonth(y, p0.m))))) break;
    }
    return out;
  }
  // The next time an event is on, from day dn (one already going on that day counts), within about a year and a
  // half; null when it's over.
  function evNext(ev, dn) {
    const s = evStarts(ev, dn, dn + 550, 1);
    return s.length ? s[0] : null;
  }
  // When the alert for the time an event starts on day dn goes off (ms, on the phone's clock), or null.
  // alert = minutes before it starts; all-day events and birthdays ring at 9 AM, alert / 1440 days before.
  function evAlertAt(ev, dn) {
    if (!ev || ev.alert == null || ev.alert === "" || !(+ev.alert >= 0)) return null;
    const a = Math.round(+ev.alert), days = Math.floor(a / 1440);
    if (evAllDay(ev)) return localMs(dn - days, 9 * 60);
    const st = parseTime(ev.start);
    return st == null ? null : localMs(dn - days, st - (a % 1440));
  }
  // A clean copy of what was saved, so a bad or old entry can't break the calendar.
  function cleanEvent(ev) {
    if (!ev || typeof ev !== "object" || dnum(ev.date) == null) return null;
    const kind = ev.kind === "bday" ? "bday" : "event", allDay = kind === "bday" || !!ev.allDay;
    const out = { id: String(ev.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24) || "e" + hashOf(ev).split(":")[0], kind,
      title: String(ev.title || "").slice(0, MAX_EV_TITLE), date: dstr(dnum(ev.date)), allDay, repeat: kind === "bday" ? "year" : evRepeat(ev), color: String(ev.color || "").slice(0, 9) };
    if (!allDay && parseTime(ev.start) != null) { out.start = timeStr(parseTime(ev.start)); if (parseTime(ev.endTime) != null) out.endTime = timeStr(parseTime(ev.endTime)); } else out.allDay = true;
    if (out.allDay && kind === "event" && dnum(ev.end) != null && dnum(ev.end) > dnum(out.date)) out.end = dstr(Math.min(dnum(ev.end), dnum(out.date) + 366));
    if (out.repeat !== "none" && kind === "event" && dnum(ev.until) != null) out.until = dstr(dnum(ev.until));
    if (Array.isArray(ev.skip)) { const sk = ev.skip.filter((x) => dnum(x) != null).map((x) => dstr(dnum(x))).slice(-60); if (sk.length) out.skip = sk; }
    if (ev.alert != null && ev.alert !== "" && +ev.alert >= 0 && +ev.alert <= 20160) out.alert = Math.round(+ev.alert);
    if (ev.countdown) out.countdown = true;
    if (kind === "bday" && ev.age) out.age = true;
    if (kind === "event" && typeof ev.subj === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(ev.subj)) out.subj = ev.subj;
    if (ev.notes) out.notes = String(ev.notes).slice(0, MAX_EV_NOTES);
    ["made", "updated"].forEach((k) => { if (+ev[k] > 0) out[k] = +ev[k]; });
    return out;
  }

  /* ---------- settings ---------- */
  function defaultSettings() {
    return {
      v: 7,
      setupDone: false,
      name: "",
      theme: "dark",
      schedule: {
        days: [false, false, false, true, true, true, true],
        start: "18:15", end: "04:45", lunchStart: "23:00", lunchMin: 30,
        kind: "night", metMin: 60, maxConsecutive: 6,
        grace: true, sosGrace: 5, eosGrace: 5, lunchGrace: 3,
      },
      // checkIn: a weekly "do these match your work app?" card on Today (when Timely doesn't add what you earn).
      balances: { upt: 0, flex: 0, standard: 0, asOf: null, checkIn: true },
      // Safeguards: time the planner always leaves you (minutes). Settings → Safeguards.
      safeguard: { upt: 15, flex: 0, standard: 0 },
      // 12.17: warning lines (Settings → Safeguards). Time left under a balance's line shows orange, and under 15 minutes
      // red, when its line is on. Below zero is always red with a warning sign.
      warn: { upt: { on: true, at: 60 }, flex: { on: false, at: 60 }, standard: { on: false, at: 60 } },
      // 12.17: Simple mode's own settings for the account: the Bills tab shown or hidden, and its text size.
      simple: { tabs: "both", text: "" },
      accrual: {
        // autoAdd: add what you earn (UPT from shifts, weekly PTO, the Jan 1 grant) to your balances on its own.
        // Off: balances stay what you typed, minus time you use on the calendar.
        autoAdd: false,
        uptPerHour: 5, uptCapMin: 4800, uptBlock: 15,
        flexWeekly: 81, standardWeekly: 93, accrualDay: 6, flexYearGrant: 600,
        flexCapMin: 0, standardCapMin: 0,
      },
      pay: {
        base: 0, otMult: 1.5, dtMult: 2,
        diffs: { day: 0, night: 1.5 },
        diffOnOtDt: true, diffOnPto: true, diffOnHoliday: true,
        dailyOtAfterMin: 600, dailyDtAfterMin: 720, weeklyOtAfterMin: 2400, vetOtMin: 480,
        holidayEligible: true, holidayHours: 8, holidayPremMult: 1.5,
        raiseRate: 0, raiseFrom: "",
      },
      deductions: { k401Pct: 0, benefits: 0, loans: [], anytime: true },
      taxes: { ssPct: 6.2, medicarePct: 1.45, sdiPct: 1.3, mode: "brackets", fedPct: "", statePct: "", guess: false, points: [], learn: true,
        w4: { status: "single", step2: false, credits: 0, other: 0, deduct: 0, extra: 0 },
        de4: { status: "single", allow: 1, est: 0, extra: 0 } },
      stubs: [],
      payroll: { weekStart: 0, payday: 5 }, // work week is always Sunday–Saturday
      holidays: { enabled: {}, custom: [] },
      hve: [],
      // Monthly bills: { id, name, amount, due: day of month (1–31), freq: "month" | "check" (every paycheck) }
      bills: [], billsPaid: {}, billsLate: {},
      // Show what each bill costs in a year, and the total (Settings → Bills; off until you turn it on).
      yearlyCost: false,
      // 12.16: read a pay stub from a photo or screenshots (Settings → Advanced; off until you turn it on).
      stubScan: false,
      // Timely reminders: { id, at (ms), text, fired }. notify: show phone notifications.
      reminders: [], events: [], countHol: [], evSubjects: [], calColors: {}, evSeen: {}, notify: false,
      // Which notifications come to the phone, and quiet hours (blank times: picked from the shift type).
      notifPrefs: { off: [], lead: 60, lowUpt: 240, payAmt: false, quiet: { on: false, from: "", to: "", rem: true } },
    };
  }
  function merge(base, over) {
    if (Array.isArray(base)) return Array.isArray(over) ? over : base;
    if (base && typeof base === "object") {
      const out = {};
      Object.keys(base).forEach((k) => { out[k] = merge(base[k], over ? over[k] : undefined); });
      if (over && typeof over === "object") Object.keys(over).forEach((k) => { if (!(k in base)) out[k] = over[k]; });
      return out;
    }
    return over === undefined || over === null ? base : over;
  }
  // 12.17: the tabs Simple mode shows: "both", "time" (Time only) or "bills" (Bills only). The first test builds saved
  // bills: false (hide Bills) before the three-way choice, so that still means Time only.
  function simpleTabs(S) {
    const sp = (S && S.simple) || {};
    return sp.tabs === "time" || sp.tabs === "bills" ? sp.tabs : sp.bills === false ? "time" : "both";
  }
  function withDefaults(saved) {
    const s = merge(defaultSettings(), saved || {});
    s.payroll.weekStart = 0; // the work week is always Sunday–Saturday
    // Version 7: income tax comes from the tax brackets. People who let Timely guess (or left the boxes blank)
    // move to the brackets once; anyone who typed their own percentages or added stub points keeps them.
    if (saved && saved.taxes && !(saved.v >= 7)) {
      const t = saved.taxes, blank = (v) => v === "" || v == null;
      if (t.mode !== "fit" && (t.guess || (blank(t.fedPct) && blank(t.statePct)))) { s.taxes.mode = "brackets"; s.taxes.guess = false; }
    }
    s.v = 7;
    if (!Array.isArray(s.stubs)) s.stubs = [];
    return s;
  }

  /* ---------- shifts ---------- */
  function shiftTimes(s, ov) {
    ov = ov || {};
    const sc = s.schedule;
    const start = parseTime(ov.start || sc.start);
    let end = parseTime(ov.end || sc.end);
    if (start == null || end == null) return null;
    end = normalizeAfter(end, start + 1);
    if (ov.met && !ov.end) end += sc.metMin;
    let ls = parseTime(ov.lunchStart || sc.lunchStart);
    let lunchMin = ov.noLunch ? 0 : +sc.lunchMin || 0;
    if (ls == null) { ls = start; lunchMin = 0; } else ls = normalizeAfter(ls, start);
    if (ls >= end) lunchMin = 0; // left before lunch: no lunch taken
    return { start, end, ls, le: ls + lunchMin, lunchMin };
  }
  function workedSplit(sh) {
    const segs = sh.lunchMin > 0 ? [[sh.start, Math.min(sh.ls, sh.end)], [Math.min(sh.le, sh.end), sh.end]] : [[sh.start, sh.end]];
    const by = {};
    let total = 0;
    segs.forEach(([a, b]) => {
      if (b <= a) return;
      total += b - a;
      for (let k = Math.floor(a / DAY); k * DAY < b; k++) {
        const o = Math.min(b, (k + 1) * DAY) - Math.max(a, k * DAY);
        if (o > 0) by[k] = (by[k] || 0) + o;
      }
    });
    return { total, by };
  }
  function scheduledWorkMin(s) {
    const sh = shiftTimes(s);
    return sh ? workedSplit(sh).total : 0;
  }
  function uptEarned(workedMin, s) {
    const rate = s ? s.accrual.uptPerHour : 5;
    return Math.floor((Math.max(0, workedMin) * rate) / 60 + 1e-9);
  }

  function dayPlan(dn, s, days) {
    const key = dstr(dn);
    const ov = (days && days[key]) || {};
    const scheduled = !!s.schedule.days[weekday(dn)];
    const type = ov.type || (scheduled ? "regular" : "off");
    const working = WORK_TYPES.indexOf(type) >= 0;
    const met = type === "met" || type === "metot";
    let shift = null, worked = { total: 0, by: {} };
    if (working) {
      shift = shiftTimes(s, Object.assign({}, ov, { met }));
      if (shift) worked = workedSplit(shift);
    }
    const full = scheduledWorkMin(s);
    let flex = +ov.flex || 0, std = +ov.std || 0, upt = +ov.upt || 0;
    if (type === "pto" && !flex && !std) { if (ov.ptoKind === "standard") std = full; else flex = full; }
    if (type === "upt" && !upt) upt = roundUpBlock(full, s.accrual.uptBlock);
    return {
      dn, key, type, scheduled, working, shift, worked, flex, std, upt,
      meal: !!ov.meal, kind: ov.kind || s.schedule.kind, event: ov.event || "", note: ov.note || "",
      holiday: holidayName(dn, s), custom: !!(days && days[key]),
    };
  }

  function consecutiveRun(dn, s, days, assumeWorking) {
    const isW = (d) => (d === dn ? assumeWorking : dayPlan(d, s, days).working);
    if (!isW(dn)) return 0;
    let b = 0, f = 0;
    while (b < 40 && isW(dn - b - 1)) b++;
    while (f < 40 && isW(dn + f + 1)) f++;
    return b + 1 + f;
  }

  /* ---------- pay ---------- */
  function classifyDay(p, s) {
    const P = s.pay;
    const W = p.worked.total;
    let reg = 0, ot = 0, dt = 0;
    if (p.type === "vet" || p.type === "metot") {
      ot = Math.min(W, P.vetOtMin);
      dt = W - ot;
    } else if (p.working) {
      reg = Math.min(W, P.dailyOtAfterMin);
      ot = clamp(W - P.dailyOtAfterMin, 0, Math.max(0, P.dailyDtAfterMin - P.dailyOtAfterMin));
      dt = Math.max(0, W - P.dailyDtAfterMin);
    }
    let H = 0;
    Object.keys(p.worked.by).forEach((k) => { if (holidayName(p.dn + +k, s)) H += p.worked.by[k]; });
    const hp = Math.min(H, reg); // holiday premium replaces straight time; OT/DT keep their (equal or higher) rate
    reg -= hp;
    return { reg, ot, dt, hp, holidayWorked: H };
  }
  function rateFor(dn, s) {
    const P = s.pay;
    if (+P.raiseRate > 0 && P.raiseFrom && dn >= dnum(P.raiseFrom)) return +P.raiseRate;
    return +P.base || 0;
  }
  // A day that hasn't happened yet, for "earned so far": no work, no time off, no holiday pay.
  const notYet = (dn, s) => ({ dn, key: dstr(dn), type: "off", scheduled: false, working: false, shift: null, worked: { total: 0, by: {} }, flex: 0, std: 0, upt: 0,
    meal: false, kind: s.schedule.kind, event: "", note: "", holiday: "", custom: false });
  // upTo (optional): only days up to and including this one count (the week so far).
  function payWeek(ws, s, days, upTo) {
    const P = s.pay;
    const rate = rateFor(ws, s);
    const min = { reg: 0, ot: 0, dt: 0, hp: 0, hol: 0, flex: 0, std: 0, meal: 0 };
    const sh = { reg: 0, regMin: 0, ot: 0, dt: 0, hp: 0 };
    let straight = 0;
    const rows = [];
    // Each shift is paid in the week it starts, even when it runs past midnight.
    for (let i = 0; i < 7; i++) {
      const p = upTo != null && ws + i > upTo ? notYet(ws + i, s) : dayPlan(ws + i, s, days);
      const c = classifyDay(p, s);
      const room = Math.max(0, P.weeklyOtAfterMin - straight);
      const keep = Math.min(c.reg, room);
      c.ot += c.reg - keep;
      c.reg = keep;
      straight += c.reg + c.hp;
      const diff = +((P.diffs || {})[p.kind] || 0);
      let diffMin = c.reg + (P.diffOnPto ? p.flex + p.std : 0);
      if (p.holiday && P.holidayEligible) {
        const hm = (+P.holidayHours || 0) * 60;
        min.hol += hm;
        if (P.diffOnHoliday) diffMin += hm;
      }
      min.reg += c.reg; min.ot += c.ot; min.dt += c.dt; min.hp += c.hp;
      min.flex += p.flex; min.std += p.std;
      if (p.meal) min.meal += 60;
      sh.reg += (diff * diffMin) / 60; sh.regMin += diffMin;
      if (P.diffOnOtDt) {
        sh.ot += (diff * P.otMult * c.ot) / 60;
        sh.dt += (diff * P.dtMult * c.dt) / 60;
        sh.hp += (diff * P.holidayPremMult * c.hp) / 60;
      }
      rows.push({ p, c });
    }
    const lines = [];
    const add = (key, label, m, r) => {
      const amount = round2((m / 60) * r);
      if (m > 0 && amount) lines.push({ key, label, hours: m / 60, rate: r, amount });
    };
    const addAmt = (key, label, m, amt) => {
      const amount = round2(amt);
      if (m > 0 && amount) lines.push({ key, label, hours: m / 60, rate: amt / (m / 60), amount });
    };
    add("regular", "Regular", min.reg, rate);
    add("overtime", "Overtime", min.ot, rate * P.otMult);
    add("double", "Double Time", min.dt, rate * P.dtMult);
    add("holiday", "Holiday Pay", min.hol, rate);
    add("holprem", "Holiday Premium", min.hp, rate * P.holidayPremMult);
    add("flex", "Flex PTO", min.flex, rate);
    add("std", "Standard PTO", min.std, rate);
    addAmt("shift", "Shift Pay", sh.regMin, sh.reg);
    addAmt("shiftot", "Shift Pay @ OT", min.ot, sh.ot);
    addAmt("shiftdt", "Shift Pay @ DT", min.dt, sh.dt);
    addAmt("shifthol", "Shift Pay @ Holiday", min.hp, sh.hp);
    add("meal", "Meal/Rest Premium", min.meal, rate);
    const gross = round2(lines.reduce((t, l) => t + l.amount, 0));
    return { ws, rate, lines, gross, min, worked: min.reg + min.ot + min.dt + min.hp, rows };
  }

  function interpTax(points, x, key) {
    const pts = (points || []).filter((p) => +p.taxable > 0).map((p) => ({ x: +p.taxable, y: +p[key] || 0 })).sort((a, b) => a.x - b.x);
    if (!pts.length) return null;
    if (pts.length === 1) return Math.max(0, round2((x * pts[0].y) / pts[0].x));
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1].x) i++;
    const a = pts[i], b = pts[i + 1];
    const slope = (b.y - a.y) / (b.x - a.x);
    return Math.max(0, round2(a.y + (x - a.x) * slope));
  }
  function paydaysBetween(fromDn, toDn, s) {
    const pd = s.payroll.payday;
    const first = fromDn + ((pd - weekday(fromDn) + 7) % 7);
    return toDn < first ? 0 : Math.floor((toDn - first) / 7) + 1;
  }
  function loanAmountOn(loan, payDn, s, today) {
    const amt = +loan.amount || 0;
    if (!amt) return 0;
    if (loan.endDate && payDn > dnum(loan.endDate)) return 0;
    if (+loan.balance > 0) {
      const from = loan.balanceAsOf ? dnum(loan.balanceAsOf) : today;
      const k = paydaysBetween(from, payDn, s);
      if (k < 1) return 0;
      return round2(clamp(+loan.balance - (k - 1) * amt, 0, amt));
    }
    return amt;
  }
  function loanPayoff(loan, s, today) {
    const amt = +loan.amount || 0;
    if (loan.endDate) return dnum(loan.endDate);
    if (!(+loan.balance > 0) || !amt) return null;
    const from = loan.balanceAsOf ? dnum(loan.balanceAsOf) : today;
    const n = Math.ceil(+loan.balance / amt - 1e-9);
    const first = from + ((s.payroll.payday - weekday(from) + 7) % 7);
    return first + (n - 1) * 7;
  }
  // Rough income-tax rates (% of taxable pay) used when a field is left blank and "guess" is on.
  // Federal 8.4%, CA state 3.1%: a typical full-time night-shift worker in California.
  // The estimate sits in the middle of a ±1-point range shown to the user.
  const TAX_EST = { fed: 8.4, state: 3.1, spread: 1 };
  function taxRange(which) { return [TAX_EST[which] - TAX_EST.spread, TAX_EST[which] + TAX_EST.spread].map((x) => Math.round(x * 10) / 10); }
  function taxPct(T, which) {
    if (T.guess) return TAX_EST[which];
    return +T[which + "Pct"] || 0;
  }
  /* ---------- income tax from the tax brackets: federal (Form W-4) and California (Form DE 4) ---------- */
  // Federal: the Form 1040 brackets and standard deduction for each year (IRS Rev. Proc. 2025-32 for 2026,
  // Rev. Proc. 2026-35 for 2027), and the amount Pub. 15-T Worksheet 1A (line 1g) takes off when the W-4 Step 2 box
  // isn't checked ($8,600 / $12,900 every year since 2020). Pub. 15-T's withholding tables are built from those the
  // same way the IRS builds them (checked against the published 2025 tables in the tests).
  // California: the Form 540 brackets, standard deduction and credits (FTB's 2026 indexing), used the way EDD's DE 44
  // "Method B" does: withholding rates are 1.1 times the Form 540 rates.
  // A year without its own table uses the latest one before it (federal and California separately).
  const FED_RATES = [10, 12, 22, 24, 32, 35, 37];
  const FED_ADJ = { single: 8600, mfj: 12900, hoh: 8600 };
  const FED_OT = { max: { single: 12500, mfj: 25000, hoh: 12500 }, phase: { single: 150000, mfj: 300000, hoh: 150000 } }; // "no tax on overtime", 2025–2028
  const CA_RATES = [1, 2, 4, 6, 8, 9.3, 10.3, 11.3, 12.3, 13.3]; // the top one includes the 1% over $1 million
  const TAX_YEARS = {
    2026: {
      fed: {
        br: { single: [0, 12400, 50400, 105700, 201775, 256225, 640600], mfj: [0, 24800, 100800, 211400, 403550, 512450, 768700], hoh: [0, 17700, 67450, 105700, 201750, 256200, 640600] },
        std: { single: 16100, mfj: 32200, hoh: 24150 },
      },
      ca: {
        low: { single: 19000, mfj01: 19000, mfj2: 38000, hoh: 38000 }, // no withholding at or under this a year (about; it only matters for very low pay)
        est: 1000, // per DE 4 allowance for estimated deductions
        std: { single: 5900, mfj01: 5900, mfj2: 11800, hoh: 11800 },
        credit: 158, // per withholding allowance, and the Form 540 personal exemption credit
        dep: 491, // Form 540 dependent exemption credit
        br: {
          single: [0, 11456, 27157, 42861, 59498, 75197, 384109, 460927, 768213, 1000000],
          mfj: [0, 22912, 54314, 85722, 118996, 150394, 768218, 921854, 1000000, 1536426],
          hoh: [0, 22927, 54316, 70018, 86654, 102356, 522385, 626864, 1000000, 1044771],
        },
      },
    },
    2027: {
      fed: {
        br: { single: [0, 12800, 52025, 109125, 208325, 264550, 661375], mfj: [0, 25600, 104050, 218250, 416650, 529100, 793650], hoh: [0, 18250, 69650, 109100, 208300, 264550, 661350] },
        std: { single: 16600, mfj: 33200, hoh: 24925 },
      },
    },
  };
  // The tables for a tax year: { year, fedYear, caYear, fed, ca }.
  function taxYear(y) {
    const ys = Object.keys(TAX_YEARS).map(Number).sort((a, b) => a - b);
    const pick = (k) => { const have = ys.filter((x) => TAX_YEARS[x][k]), before = have.filter((x) => x <= y); return before.length ? before[before.length - 1] : have[0]; };
    const fy = pick("fed"), cy = pick("ca"), F = TAX_YEARS[fy].fed, C = TAX_YEARS[cy].ca;
    const caRates = { single: CA_RATES, mfj: CA_RATES, hoh: CA_RATES };
    return {
      year: y, fedYear: fy, caYear: cy,
      fed: Object.assign({ rates: FED_RATES, adj: FED_ADJ, ot: y >= 2025 && y <= 2028 ? FED_OT : null }, F),
      ca: Object.assign({ rates: caRates, wh: { single: CA_RATES.map((r) => Math.round(r * 110) / 100), mfj: CA_RATES.map((r) => Math.round(r * 110) / 100), hoh: CA_RATES.map((r) => Math.round(r * 110) / 100) } }, C),
    };
  }
  const STATUSES = ["single", "mfj", "hoh"];
  const yearOf = (dn) => parts(dn).y;
  // Tax on an amount from brackets given as [over, rate %] rows.
  function bracketTax(x, rows) {
    let tax = 0;
    for (let i = 0; i < rows.length; i++) {
      const lo = rows[i][0], hi = i + 1 < rows.length ? rows[i + 1][0] : Infinity;
      if (x <= lo) break;
      tax += ((Math.min(x, hi) - lo) * rows[i][1]) / 100;
    }
    return tax;
  }
  const rowsOf = (br, rates) => br.map((v, i) => [v, rates[i]]);
  const rateAt = (x, rows) => { let r = 0; rows.forEach((w) => { if (x > w[0]) r = w[1]; }); return r; };
  // Pub. 15-T annual percentage-method table for a W-4 (2020 or later): [over, tax at that point, rate %].
  function fedTable(Y, status, step2) {
    const F = Y.fed, st = STATUSES.includes(status) ? status : "single", std = (F.whStd || F.std)[st];
    const shift = step2 ? std / 2 : std - F.adj[st];
    const rows = [[0, 0, 0]];
    let prevRaw = 0, base = 0;
    F.br[st].forEach((b, i) => {
      const raw = shift + (step2 ? b / 2 : b);
      if (i) base += ((raw - prevRaw) * F.rates[i - 1]) / 100;
      rows.push([Math.round(raw), round2(base), F.rates[i]]);
      prevRaw = raw;
    });
    return rows;
  }
  // Federal income tax withheld from one paycheck (Pub. 15-T Worksheet 1A). taxable: this check's wages after
  // pre-tax benefits and 401(k). periods: paychecks a year (52 for weekly).
  function fedWithholding(taxable, w4, Y, periods) {
    w4 = w4 || {}; periods = periods || 52;
    const st = STATUSES.includes(w4.status) ? w4.status : "single";
    const ann = Math.max(0, taxable * periods + (+w4.other || 0) - (+w4.deduct || 0) - (w4.step2 ? 0 : Y.fed.adj[st]));
    const rows = fedTable(Y, st, !!w4.step2);
    let r = rows[0];
    rows.forEach((x) => { if (ann >= x[0]) r = x; });
    const per = (r[1] + ((ann - r[0]) * r[2]) / 100) / periods;
    return round2(Math.max(0, per - (+w4.credits || 0) / periods) + (+w4.extra || 0));
  }
  // California income tax withheld from one paycheck (EDD DE 44 Method B, worked out on the yearly amounts).
  const caSt = (de4) => (de4 && de4.status === "mfj" ? "mfj" : de4 && de4.status === "hoh" ? "hoh" : "single");
  function caKey(de4) { const st = caSt(de4); return st === "mfj" ? ((+de4.allow || 0) >= 2 ? "mfj2" : "mfj01") : st; }
  function caWithholding(taxable, de4, Y, periods) {
    de4 = de4 || {}; periods = periods || 52;
    const C = Y.ca, k = caKey(de4), st = caSt(de4), ann = taxable * periods;
    if (ann <= C.low[k]) return round2(+de4.extra || 0);
    const inc = Math.max(0, ann - (+de4.est || 0) * C.est - C.std[k]);
    const tax = Math.max(0, bracketTax(inc, rowsOf(C.br[st], C.wh[st])) - Math.max(0, +de4.allow || 0) * C.credit);
    return round2(tax / periods + (+de4.extra || 0));
  }
  // The tax year as a whole (for "refund or owe?"). wages: W-2 box 1 (after pre-tax benefits and 401(k)).
  // otPremium: the extra half of time-and-a-half pay, which federal tax doesn't count for 2025–2028 (up to a limit).
  function fedYearTax(wages, w4, Y, otPremium) {
    w4 = w4 || {};
    const st = STATUSES.includes(w4.status) ? w4.status : "single", F = Y.fed, inc = wages + (+w4.other || 0);
    // The overtime deduction shrinks by $100 for each $1,000 of income over the limit.
    const otCap = F.ot ? Math.max(0, F.ot.max[st] - Math.floor(Math.max(0, inc - F.ot.phase[st]) / 1000) * 100) : 0;
    const otDed = Math.min(Math.max(0, +otPremium || 0), otCap);
    const taxable = Math.max(0, inc - F.std[st] - (+w4.deduct || 0) - otDed);
    const rows = rowsOf(F.br[st], F.rates);
    const tax = bracketTax(taxable, rows);
    return { taxable: round2(taxable), tax: round2(tax), owed: round2(Math.max(0, tax - (+w4.credits || 0))), rate: rateAt(taxable, rows), otDed: round2(otDed), std: F.std[st] };
  }
  function caYearTax(wages, de4, Y) {
    de4 = de4 || {};
    const C = Y.ca, st = caSt(de4), rows = rowsOf(C.br[st], C.rates[st]);
    const std = C.std[st === "mfj" ? "mfj2" : st];
    const taxable = Math.max(0, wages - std), tax = bracketTax(taxable, rows);
    // Exemption credits: you (and your spouse), then each extra DE 4 allowance counted as a dependent.
    const mine = st === "mfj" ? 2 : 1, credits = mine * C.credit + Math.max(0, (+de4.allow || 0) - mine) * C.dep;
    return { taxable: round2(taxable), tax: round2(tax), owed: round2(Math.max(0, tax - credits)), rate: rateAt(taxable, rows), std };
  }
  // Where a paycheck's pay lands in the brackets: the top federal and California rates it's taxed at (on the year).
  function taxBrackets(taxable, s, payDn) {
    const Y = taxYear(yearOf(payDn)), T = s.taxes || {}, w4 = T.w4 || {}, de4 = T.de4 || {}, ann = taxable * 52;
    const st = STATUSES.includes(w4.status) ? w4.status : "single", cs = caSt(de4);
    const fedIn = Math.max(0, ann + (+w4.other || 0) - (+w4.deduct || 0) - Y.fed.std[st]);
    const caIn = Math.max(0, ann - Y.ca.std[cs === "mfj" ? "mfj2" : cs]);
    // (Federal: what's left after the standard deduction; California: the same with its own deduction.)
    return { year: Y.year, fedYear: Y.fedYear, caYear: Y.caYear, fed: rateAt(fedIn, rowsOf(Y.fed.br[st], Y.fed.rates)), state: rateAt(caIn, rowsOf(Y.ca.br[cs], Y.ca.rates[cs])), annual: round2(ann), fedIn: round2(fedIn), caIn: round2(caIn) };
  }
  /* ---------- learning from your pay stubs ---------- */
  // A stub: { pay: "YYYY-MM-DD", earn: {...}, pre: { benefits, k401 }, tax: { fed, ss, med, state, sdi }, post, net, ytd? }.
  const sumObj = (o) => round2(Object.keys(o || {}).reduce((t, k) => t + (+o[k] || 0), 0));
  function stubTaxable(st) {
    const gross = sumObj(st.earn), pre = (+((st.pre || {}).benefits) || 0) + (+((st.pre || {}).k401) || 0);
    return { gross, taxable: round2(Math.max(0, gross - pre)), fica: round2(Math.max(0, gross - (+((st.pre || {}).benefits) || 0))) };
  }
  // How far the bracket math is off from your real stubs: actual ÷ math for federal and state (the middle of the
  // last 6 stubs). Estimates use it to land closer to what you're really paid.
  function taxLearn(s) {
    const T = s.taxes || {}, out = { fed: 1, state: 1, n: 0, fedN: 0, stateN: 0 };
    const list = (s.stubs || []).filter((x) => x && x.pay && x.tax).slice().sort((a, b) => (a.pay < b.pay ? -1 : 1)).slice(-6);
    const med = (a) => { const b = a.slice().sort((x, y) => x - y), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
    const f = [], c = [];
    list.forEach((st) => {
      const Y = taxYear(yearOf(dnum(st.pay))), tx = stubTaxable(st).taxable;
      if (!(tx > 0)) return;
      const ef = fedWithholding(tx, T.w4, Y, 52) - (+((T.w4 || {}).extra) || 0), ec = caWithholding(tx, T.de4, Y, 52) - (+((T.de4 || {}).extra) || 0);
      const given = (v) => v !== "" && v != null && Number.isFinite(+v);
      if (given(st.tax.fed) && ef >= 5) f.push(clamp((+st.tax.fed - (+((T.w4 || {}).extra) || 0)) / ef, 0, 2));
      if (given(st.tax.state) && ec >= 2) c.push(clamp((+st.tax.state - (+((T.de4 || {}).extra) || 0)) / ec, 0, 2));
    });
    out.n = list.length; out.fedN = f.length; out.stateN = c.length;
    if (f.length) out.fed = Math.round(med(f) * 1000) / 1000;
    if (c.length) out.state = Math.round(med(c) * 1000) / 1000;
    return out;
  }
  // Which W-4 / DE 4 setup matches your stubs best (by the average miss in dollars), to suggest a fix.
  function taxFitSettings(s) {
    const T = s.taxes || {}, list = (s.stubs || []).filter((x) => x && x.pay && x.tax).slice().sort((a, b) => (a.pay < b.pay ? -1 : 1)).slice(-6);
    const num = (v) => (v === "" || v == null ? NaN : +v);
    const pts = list.map((st) => ({ Y: taxYear(yearOf(dnum(st.pay))), tx: stubTaxable(st).taxable, fed: num(st.tax.fed), state: num(st.tax.state) })).filter((p) => p.tx > 0);
    if (!pts.length) return null;
    const miss = (fn, key) => pts.filter((p) => Number.isFinite(p[key])).reduce((t, p) => t + Math.abs(fn(p) - p[key]), 0) / Math.max(1, pts.filter((p) => Number.isFinite(p[key])).length);
    const w4 = Object.assign({}, T.w4 || {}), de4 = Object.assign({}, T.de4 || {});
    const fedNow = miss((p) => fedWithholding(p.tx, w4, p.Y), "fed"), stNow = miss((p) => caWithholding(p.tx, de4, p.Y), "state");
    let fedBest = { status: w4.status || "single", step2: !!w4.step2, miss: fedNow };
    STATUSES.forEach((stt) => [false, true].forEach((s2) => {
      const m = miss((p) => fedWithholding(p.tx, Object.assign({}, w4, { status: stt, step2: s2 }), p.Y), "fed");
      if (m < fedBest.miss - 0.005) fedBest = { status: stt, step2: s2, miss: m };
    }));
    let caBest = { status: de4.status || "single", allow: +de4.allow || 0, miss: stNow };
    STATUSES.forEach((stt) => [0, 1, 2, 3, 4].forEach((al) => {
      const m = miss((p) => caWithholding(p.tx, Object.assign({}, de4, { status: stt, allow: al }), p.Y), "state");
      if (m < caBest.miss - 0.005) caBest = { status: stt, allow: al, miss: m };
    }));
    return { fedNow: round2(fedNow), fed: Object.assign(fedBest, { miss: round2(fedBest.miss) }), stateNow: round2(stNow), state: Object.assign(caBest, { miss: round2(caBest.miss) }), n: pts.length };
  }

  // A paycheck's estimate as stub numbers (also how a new stub starts out, so you only fix what's different).
  function stubFromEstimate(pc) {
    const L = {}, H = {};
    pc.week.lines.forEach((l) => { L[l.key] = (L[l.key] || 0) + l.amount; H[l.key] = (H[l.key] || 0) + l.hours; });
    const d = pc.ded, g = (k) => round2(L[k] || 0), other = (d.items || []).filter((i) => i.group === "Other").reduce((t, i) => t + i.amount, 0);
    return {
      ws: dstr(pc.ws), pay: dstr(pc.payDn),
      earn: { regular: g("regular"), overtime: g("overtime"), double: g("double"), holiday: g("holiday"), holprem: g("holprem"),
        pto: round2(g("flex") + g("std")), shift: round2(g("shift") + g("shiftot") + g("shiftdt") + g("shifthol")), meal: g("meal"), other: 0 },
      hrs: { regular: round2(H.regular || 0), overtime: round2(H.overtime || 0) },
      pre: { benefits: d.benefits || 0, k401: d.k401 || 0 },
      tax: { fed: d.fed || 0, ss: d.ss || 0, med: d.med || 0, state: d.state || 0, sdi: d.sdi || 0 },
      post: { other: round2(other) },
      net: d.net || 0,
    };
  }
  // A stub's totals: gross, before-tax deductions, taxes, after-tax deductions and take-home (the stub's own,
  // or worked out when it's left blank).
  function stubTotals(st) {
    const gross = sumObj(st.earn), pre = sumObj(st.pre), taxes = sumObj(st.tax), post = sumObj(st.post);
    const calc = round2(gross - pre - taxes - post), has = st.net !== "" && st.net != null && Number.isFinite(+st.net);
    return { gross, pre, taxes, post, calc, net: has ? round2(+st.net) : calc, off: has ? round2(+st.net - calc) : 0 };
  }
  const STUB_ROWS = [
    ["gross", "Gross pay"], ["fed", "Federal tax"], ["ss", "Social Security"], ["med", "Medicare"], ["state", "California tax"],
    ["sdi", "CA SDI"], ["benefits", "Benefits"], ["k401", "401(k)"], ["other", "Other"], ["net", "Take-home"],
  ];
  // The flat numbers of a stub (or of an estimate made with stubFromEstimate), for comparing.
  function stubFlat(st) {
    const t = stubTotals(st), x = st.tax || {}, p = st.pre || {};
    return { gross: t.gross, fed: +x.fed || 0, ss: +x.ss || 0, med: +x.med || 0, state: +x.state || 0, sdi: +x.sdi || 0,
      benefits: +p.benefits || 0, k401: +p.k401 || 0, other: t.post, net: t.net };
  }
  // Your stub next to the estimate, line by line: [{ key, label, est, act, diff }] (diff = stub − estimate).
  function stubCompare(st, est) {
    const a = stubFlat(st), e = est || {};
    return STUB_ROWS.map(([k, label]) => ({ key: k, label, est: round2(+e[k] || 0), act: round2(a[k]), diff: round2(a[k] - (+e[k] || 0)) }))
      .filter((r) => r.key === "gross" || r.key === "net" || r.act || r.est);
  }
  // The week a payday pays for (the closest one, for checks that came a day or two early).
  function weekForPayday(payDn, s) {
    let best = null;
    for (let ws = weekStartOf(payDn, 0) - 21; ws <= payDn; ws += 7) {
      const d = Math.abs(paydayFor(ws, s) - payDn);
      if (best == null || d < best.d) best = { ws, d };
    }
    return best ? best.ws : weekStartOf(payDn, 0) - 7;
  }
  // The stub you added for a work week, if any.
  function stubForWeek(s, ws) {
    const k = dstr(ws), list = s.stubs || [];
    return list.find((x) => x && x.ws === k) || list.find((x) => x && !x.ws && x.pay && weekForPayday(dnum(x.pay), s) === ws) || null;
  }
  // The overtime premium (the extra half of time-and-a-half) the federal "no tax on overtime" deduction counts:
  // only overtime for hours over 40 in a week.
  function otPremium(week, s) {
    const over = Math.max(0, (week.worked || 0) - 2400) / 60;
    const rate = (+week.rate || 0) + (+((s.pay.diffs || {})[s.schedule.kind]) || 0);
    return round2(over * 0.5 * rate);
  }
  // Your real percentages from your stubs (the middle of the last 6): income tax as % of taxable pay,
  // Social Security, Medicare and SDI as % of pay before benefits, and take-home as % of gross.
  function stubPcts(s) {
    const list = (s.stubs || []).filter((x) => x && x.pay && x.tax).slice().sort((a, b) => (a.pay < b.pay ? -1 : 1)).slice(-6);
    const med = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), m = Math.floor(b.length / 2); return Math.round((b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) * 100) / 100; };
    const by = { fed: [], state: [], ss: [], med: [], sdi: [], taxes: [], net: [] };
    list.forEach((st) => {
      const t = stubTaxable(st), tot = stubTotals(st), x = st.tax;
      if (t.taxable > 0) { by.fed.push((100 * (+x.fed || 0)) / t.taxable); by.state.push((100 * (+x.state || 0)) / t.taxable); }
      if (t.fica > 0) { by.ss.push((100 * (+x.ss || 0)) / t.fica); by.med.push((100 * (+x.med || 0)) / t.fica); by.sdi.push((100 * (+x.sdi || 0)) / t.fica); }
      if (t.gross > 0) { by.taxes.push((100 * tot.taxes) / t.gross); by.net.push((100 * tot.net) / t.gross); }
    });
    const out = { n: list.length };
    Object.keys(by).forEach((k) => { out[k] = med(by[k]); });
    return out;
  }
  // Settings your stubs say are different: pay per hr, benefits, 401(k) %, SDI %, and the W-4 / DE 4 that matches best.
  // [{ key, label, now, to, path, value }]: path/value is what to change in Settings.
  function stubSuggest(s) {
    const list = (s.stubs || []).filter((x) => x && x.pay).slice().sort((a, b) => (a.pay < b.pay ? -1 : 1));
    const last = list.slice(-2), out = [];
    if (!last.length) return out;
    const same = (vals, tol) => vals.length && vals.every((v) => v != null && Math.abs(v - vals[0]) <= tol);
    const lt = last[last.length - 1];
    // Pay per hr: regular pay ÷ regular hours.
    const r = (+((lt.earn || {}).regular) || 0) / (+((lt.hrs || {}).regular) || 0);
    if (Number.isFinite(r) && r > 0) {
      const rr = Math.round(r * 100) / 100, now = rateFor(dnum(lt.ws || lt.pay), s);
      if (Math.abs(rr - now) >= 0.01 && rr < 1000) out.push({ key: "rate", label: "Pay per hr", now, to: rr, path: "pay.base", value: rr, money: true });
    }
    const ben = last.map((x) => +((x.pre || {}).benefits) || 0);
    if (same(ben, 0.5) && Math.abs(ben[ben.length - 1] - (+s.deductions.benefits || 0)) >= 0.5) {
      out.push({ key: "benefits", label: "Benefits per paycheck", now: +s.deductions.benefits || 0, to: round2(ben[ben.length - 1]), path: "deductions.benefits", value: round2(ben[ben.length - 1]), money: true });
    }
    const pct = last.map((x) => { const g = sumObj(x.earn); return g > 0 ? Math.round(((100 * (+((x.pre || {}).k401) || 0)) / g) * 10) / 10 : null; });
    if (same(pct, 0.15) && Math.abs(pct[pct.length - 1] - (+s.deductions.k401Pct || 0)) >= 0.25) {
      out.push({ key: "k401", label: "401(k) %", now: +s.deductions.k401Pct || 0, to: pct[pct.length - 1], path: "deductions.k401Pct", value: pct[pct.length - 1] });
    }
    const sdi = last.map((x) => { const f = stubTaxable(x).fica; return f > 0 && x.tax && +x.tax.sdi > 0 ? Math.round(((100 * +x.tax.sdi) / f) * 100) / 100 : null; });
    if (same(sdi, 0.03) && Math.abs(sdi[sdi.length - 1] - (+s.taxes.sdiPct || 0)) >= 0.05) {
      out.push({ key: "sdi", label: "State disability %", now: +s.taxes.sdiPct || 0, to: sdi[sdi.length - 1], path: "taxes.sdiPct", value: sdi[sdi.length - 1] });
    }
    if ((s.taxes || {}).mode === "brackets") {
      const fit = taxFitSettings(s), better = (now, best) => now - best >= Math.max(2, now / 2);
      if (fit && fit.n >= 2 && better(fit.fedNow, fit.fed.miss)) out.push({ key: "w4", label: "Federal W-4", now: s.taxes.w4, to: { status: fit.fed.status, step2: fit.fed.step2 }, path: "taxes.w4", value: Object.assign({}, s.taxes.w4, { status: fit.fed.status, step2: fit.fed.step2 }), miss: fit.fed.miss, was: fit.fedNow });
      if (fit && fit.n >= 2 && better(fit.stateNow, fit.state.miss)) out.push({ key: "de4", label: "California DE 4", now: s.taxes.de4, to: { status: fit.state.status, allow: fit.state.allow }, path: "taxes.de4", value: Object.assign({}, s.taxes.de4, { status: fit.state.status, allow: fit.state.allow }), miss: fit.state.miss, was: fit.stateNow });
    }
    return out;
  }
  // Refund or owe? The whole tax year: the latest stub's year-to-date numbers (when you added them), then your
  // stubs and Timely's estimates for the paychecks after it. fedBack/stateBack: + is a refund, − is what you'd owe.
  function yearTaxCheck(year, s, days, today) {
    const Y = taxYear(year), T = s.taxes || {}, P = s.pay || {};
    const otm = +P.otMult || 1.5, dtm = +P.dtMult || 2;
    const prem = (ot, dt) => ((+ot || 0) * (otm - 1)) / otm + ((+dt || 0) * 0.5) / dtm;
    const first = fromYMD(year, 1, 1), last = fromYMD(year, 12, 31);
    const inYear = (s.stubs || []).filter((x) => x && x.pay && yearOf(dnum(x.pay)) === year).sort((a, b) => (a.pay < b.pay ? -1 : 1));
    let base = null;
    for (let i = inYear.length - 1; i >= 0; i--) if (inYear[i].ytd && +inYear[i].ytd.gross > 0) { base = inYear[i]; break; }
    const out = { year, fedYear: Y.fedYear, caYear: Y.caYear, wages: 0, fedPaid: 0, statePaid: 0, otPrem: 0, stubs: 0, est: 0, left: 0, ytdFrom: base ? base.pay : null };
    if (base) {
      const y = base.ytd;
      out.wages = (+y.gross || 0) - (+y.benefits || 0) - (+y.k401 || 0);
      out.fedPaid = +y.fed || 0; out.statePaid = +y.state || 0; out.otPrem = prem(y.overtime, y.double);
    }
    const cut = base ? dnum(base.pay) : -Infinity;
    let ws = weekStartOf(first, 0) - 21;
    while (paydayFor(ws, s) < first - 3) ws += 7;
    for (; paydayFor(ws, s) <= last + 3; ws += 7) {
      const st = stubForWeek(s, ws), pd = st ? dnum(st.pay) : paydayFor(ws, s);
      if (pd < first || pd > last || pd <= cut) continue;
      if (st) {
        out.wages += stubTaxable(st).taxable; out.fedPaid += +((st.tax || {}).fed) || 0; out.statePaid += +((st.tax || {}).state) || 0;
        out.otPrem += prem((st.earn || {}).overtime, (st.earn || {}).double); out.stubs++;
      } else {
        const pc = paycheck(ws, s, days, today);
        out.wages += pc.ded.taxable || 0; out.fedPaid += pc.ded.fed || 0; out.statePaid += pc.ded.state || 0;
        out.otPrem += otPremium(pc.week, s); out.est++;
        if (pd >= today) out.left++;
      }
    }
    ["wages", "fedPaid", "statePaid", "otPrem"].forEach((k) => { out[k] = round2(out[k]); });
    out.fed = fedYearTax(out.wages, T.w4, Y, out.otPrem);
    out.state = caYearTax(out.wages, T.de4, Y);
    out.fedBack = round2(out.fedPaid - out.fed.owed);
    out.stateBack = round2(out.statePaid - out.state.owed);
    return out;
  }

  function deductions(gross, s, payDn, today) {
    const D = s.deductions, T = s.taxes;
    const items = [];
    if (gross <= 0) return { items, total: 0, net: 0, taxable: 0, ficaBase: 0, taxes: 0 };
    const benefits = round2(+D.benefits || 0);
    const k401 = round2((gross * (+D.k401Pct || 0)) / 100);
    const ficaBase = Math.max(0, gross - benefits);
    const taxable = Math.max(0, gross - benefits - k401);
    const ss = round2((ficaBase * T.ssPct) / 100);
    const med = round2((ficaBase * T.medicarePct) / 100);
    const sdi = round2((ficaBase * T.sdiPct) / 100);
    let fed = null, state = null, learned = null;
    if (T.mode === "fit") { fed = interpTax(T.points, taxable, "fed"); state = interpTax(T.points, taxable, "state"); }
    if (T.mode === "brackets") {
      const Y = taxYear(yearOf(payDn != null ? payDn : today != null ? today : 0));
      const k = T.learn !== false ? taxLearn(s) : { fed: 1, state: 1 }, w4 = T.w4 || {}, de4 = T.de4 || {};
      fed = round2((fedWithholding(taxable, w4, Y) - (+w4.extra || 0)) * k.fed + (+w4.extra || 0));
      state = round2((caWithholding(taxable, de4, Y) - (+de4.extra || 0)) * k.state + (+de4.extra || 0));
      learned = k.fed !== 1 || k.state !== 1 ? k : null;
    }
    if (fed == null) fed = round2((taxable * taxPct(T, "fed")) / 100);
    if (state == null) state = round2((taxable * taxPct(T, "state")) / 100);
    items.push({ group: "Taxes", label: "Federal Income Tax", amount: fed });
    items.push({ group: "Taxes", label: "Social Security", amount: ss });
    items.push({ group: "Taxes", label: "Medicare", amount: med });
    items.push({ group: "Taxes", label: "State Income Tax", amount: state });
    items.push({ group: "Taxes", label: "State Disability (SDI)", amount: sdi });
    if (benefits) items.push({ group: "Benefits", label: "Benefits (dental, medical, vision)", amount: benefits });
    if (k401) items.push({ group: "Retirement", label: `401(k) ${+D.k401Pct}%`, amount: k401 });
    (D.loans || []).forEach((l) => {
      const a = loanAmountOn(l, payDn, s, today);
      if (a) items.push({ group: "Other", label: l.name || "Loan", amount: a });
    });
    const total = round2(items.reduce((t, i) => t + i.amount, 0));
    const taxes = round2(fed + ss + med + state + sdi);
    return { items, total, net: round2(gross - total), taxable, ficaBase, taxes, fed, state, ss, med, sdi, benefits, k401, learned };
  }
  function paydayFor(ws, s) {
    const we = ws + 6;
    let off = (s.payroll.payday - weekday(we) + 7) % 7;
    if (off === 0) off = 7;
    return we + off;
  }
  // A paycheck's estimate. real: the totals from your pay stub for it, once you add one.
  function paycheck(ws, s, days, today) {
    const week = payWeek(ws, s, days);
    const payDn = paydayFor(ws, s);
    const st = s.stubs && s.stubs.length ? stubForWeek(s, ws) : null;
    return { ws, we: ws + 6, payDn, week, ded: deductions(week.gross, s, payDn, today), real: st ? stubTotals(st) : null };
  }
  function nextPaycheckWeek(today, s) {
    let ws = weekStartOf(today, s.payroll.weekStart) - 21;
    while (paydayFor(ws, s) < today) ws += 7;
    return ws;
  }
  function paychecksInRange(from, to, s, days, today) {
    const out = [];
    let ws = weekStartOf(from, s.payroll.weekStart) - 21;
    while (paydayFor(ws, s) < from) ws += 7;
    for (; paydayFor(ws, s) <= to; ws += 7) out.push(paycheck(ws, s, days, today));
    return out;
  }

  /* ---------- bills ---------- */
  // How often a bill comes: month (due day), twice (two days a month), check (every paycheck),
  // biweekly (every 2 weeks from start), quarter (every 3 months from start), year (each year on start's date), once (on start),
  // custom (every n days, weeks, months or years from start: see billEvery).
  const BILL_FREQS = ["month", "twice", "check", "biweekly", "bimonth", "quarter", "half", "year", "once", "custom"];
  const BILL_PER_MONTH = { month: 1, twice: 2, check: 52 / 12, biweekly: 26 / 12, bimonth: 1 / 2, quarter: 1 / 3, half: 1 / 6, year: 1 / 12, once: 0 };
  // Bill icons. Kinds of bills show a drawn icon (s: its name in app.js ICONS; e: the emoji, if it can't be drawn);
  // companies show their logo (js/brands.js) where Simple Icons has one, else their initials on their colors (t).
  // Anyone can add any other logo as their own picture. Picked from the bill's name unless you choose one (b.icon).
  // k: key, l: label, g: group, s/e: drawing and emoji, or t: text, bg/fg: colors, m: name match.
  const BILL_ICONS = [
    // Streaming and apps
    { k: "netflix", l: "Netflix", g: "stream", t: "N", bg: "#000000", fg: "#e50914", m: /netflix/ },
    { k: "disney", l: "Disney+", g: "stream", t: "D+", bg: "#0e2a8a", fg: "#ffffff", m: /disney/ },
    { k: "crunchyroll", l: "Crunchyroll", g: "stream", t: "CR", bg: "#f47521", fg: "#ffffff", m: /crunchy ?roll/ },
    { k: "youtube", l: "YouTube Premium", g: "stream", t: "▶", bg: "#ff0000", fg: "#ffffff", m: /you ?tube|yt premium/ },
    { k: "hulu", l: "Hulu", g: "stream", t: "hulu", bg: "#1ce783", fg: "#0b0c0f", m: /\bhulu\b/ },
    { k: "max", l: "Max / HBO", g: "stream", t: "max", bg: "#002be7", fg: "#ffffff", m: /\bhbo\b|\bmax\b/ },
    { k: "prime", l: "Prime", g: "stream", t: "prime", bg: "#00a8e1", fg: "#ffffff", m: /\bprime\b|amazon/ },
    { k: "paramount", l: "Paramount+", g: "stream", t: "P+", bg: "#0064ff", fg: "#ffffff", m: /paramount/ },
    { k: "peacock", l: "Peacock", g: "stream", t: "P", bg: "#000000", fg: "#ffd23f", m: /peacock/ },
    { k: "spotify", l: "Spotify", g: "stream", t: "♫", bg: "#1db954", fg: "#000000", m: /spotify/ },
    { k: "applemusic", l: "Apple Music", g: "stream", t: "♪", bg: "#fa2d48", fg: "#ffffff", m: /apple music/ },
    { k: "icloud", l: "iCloud / storage", g: "stream", s: "cloud", e: "☁️", bg: "#3b82f6", m: /icloud|google one|dropbox|cloud storage/ },
    { k: "xbox", l: "Xbox", g: "stream", t: "X", bg: "#107c10", fg: "#ffffff", m: /xbox|game ?pass/ },
    { k: "playstation", l: "PlayStation", g: "stream", t: "PS", bg: "#003791", fg: "#ffffff", m: /playstation|\bps ?plus\b|\bpsn\b/ },
    { k: "fortnite", l: "Fortnite", g: "stream", t: "F", bg: "#1f2a5c", fg: "#ffffff", m: /fortnite|v-?bucks/ },
    { k: "epicgames", l: "Epic Games", g: "stream", t: "EG", bg: "#313131", fg: "#ffffff", m: /\bepic\b/ },
    { k: "nintendo", l: "Nintendo", g: "stream", t: "N", bg: "#e60012", fg: "#ffffff", m: /nintendo/ },
    // Pay later
    { k: "affirm", l: "Affirm", g: "later", t: "a", bg: "#4a4af4", fg: "#ffffff", m: /affirm/ },
    { k: "klarna", l: "Klarna", g: "later", t: "K.", bg: "#ffb3c7", fg: "#17120f", m: /klarna/ },
    { k: "afterpay", l: "Afterpay", g: "later", t: "AP", bg: "#b2fce4", fg: "#000000", m: /after ?pay/ },
    { k: "paypal", l: "PayPal", g: "later", t: "P", bg: "#003087", fg: "#ffffff", m: /pay ?pal/ },
    { k: "sezzle", l: "Sezzle", g: "later", t: "S", bg: "#382757", fg: "#ffffff", m: /sezzle/ },
    { k: "zip", l: "Zip", g: "later", t: "Z", bg: "#1a0826", fg: "#aa8fff", m: /\bzip ?pay\b|\bquadpay\b/ },
    // Cards and banks
    { k: "capitalone", l: "Capital One", g: "card", t: "C1", bg: "#004977", fg: "#ffffff", m: /capital ?one/ },
    { k: "chase", l: "Chase", g: "card", t: "Ch", bg: "#117aca", fg: "#ffffff", m: /\bchase\b/ },
    { k: "discover", l: "Discover", g: "card", t: "D", bg: "#ff6000", fg: "#ffffff", m: /discover/ },
    { k: "amex", l: "American Express", g: "card", t: "AX", bg: "#2e77bb", fg: "#ffffff", m: /\bamex\b|american express/ },
    // Phone, internet
    { k: "tmobile", l: "T-Mobile", g: "phone", t: "T", bg: "#e20074", fg: "#ffffff", m: /t-? ?mobile|metro ?by/ },
    { k: "verizon", l: "Verizon", g: "phone", t: "V", bg: "#000000", fg: "#ee0000", m: /verizon/ },
    { k: "att", l: "AT&T", g: "phone", t: "AT&T", bg: "#00a8e0", fg: "#ffffff", m: /\bat ?& ?t\b|\batt\b/ },
    { k: "xfinity", l: "Xfinity", g: "phone", t: "X", bg: "#6138f5", fg: "#ffffff", m: /xfinity|comcast/ },
    { k: "spectrum", l: "Spectrum", g: "phone", t: "S", bg: "#0099d8", fg: "#ffffff", m: /spectrum/ },
    // Cars and home
    { k: "tesla", l: "Tesla", g: "home", t: "T", bg: "#cc0000", fg: "#ffffff", m: /tesla/ },
    { k: "ring", l: "Ring", g: "home", t: "ring", bg: "#1c9ad6", fg: "#ffffff", m: /\bring\b/ },
    // Kinds of bills (checked after the companies above)
    { k: "carins", l: "Car insurance", g: "bill", s: "carins", e: "🚙", bg: "#0f766e", m: /\b(car|auto|vehicle) ?insurance|geico|progressive|state ?farm|allstate/ },
    { k: "insurance", l: "Insurance", g: "bill", s: "shield", e: "🛡️", bg: "#0f766e", m: /insurance|\bpolicy\b|lemonade/ },
    { k: "car", l: "Car payment", g: "bill", s: "car", e: "🚗", bg: "#dc2626", m: /\bcar\b|\bauto\b|vehicle|truck|toyota|honda|ford|nissan|tesla|carmax|westlake|santander/ },
    { k: "rent", l: "Rent / mortgage", g: "bill", s: "home", e: "🏠", bg: "#2563eb", m: /\brent\b|mortgage|landlord|apartment|\bhoa\b/ },
    { k: "phone", l: "Phone bill", g: "bill", s: "phone", e: "📱", bg: "#7c3aed", m: /phone|\bcell\b|mobile|wireless|cricket|boost|visible/ },
    { k: "internet", l: "Internet", g: "bill", s: "wifi", e: "🌐", bg: "#0891b2", m: /internet|wi-?fi|broadband|fiber|\bcox\b/ },
    { k: "light", l: "Light / electric", g: "bill", s: "bulb", e: "💡", bg: "#ca8a04", m: /\blights?\b|electric|power|pg ?& ?e|\bsce\b|edison|energy/ },
    { k: "water", l: "Water", g: "bill", s: "drop", e: "💧", bg: "#0284c7", m: /water|sewer/ },
    { k: "trash", l: "Trash", g: "bill", s: "trash", e: "🗑️", bg: "#4b5563", m: /trash|garbage|waste|recycl/ },
    { k: "gas", l: "Gas bill", g: "bill", s: "flame", e: "🔥", bg: "#ea580c", m: /\bgas\b/ },
    { k: "fuel", l: "Fuel", g: "bill", s: "fuel", e: "⛽", bg: "#b45309", m: /fuel|gasoline/ },
    { k: "card", l: "Credit card", g: "bill", s: "card", e: "💳", bg: "#1d4ed8", m: /credit|\bcard\b|\bvisa\b|mastercard|\bciti\b|synchrony|\bmerrick\b|\bmission lane\b|\bmilestone\b/ },
    { k: "student", l: "Student loan", g: "bill", s: "cap", e: "🎓", bg: "#4338ca", m: /student|navient|nelnet|sallie|mohela|aidvantage/ },
    { k: "loan", l: "Loan", g: "bill", s: "bag", e: "💰", bg: "#15803d", m: /\bloan\b|lending|lender|\bowe\b/ },
    { k: "health", l: "Health / medical", g: "bill", s: "heart", e: "🏥", bg: "#db2777", m: /health|medical|dental|vision|doctor|hospital|pharmacy|therapy/ },
    { k: "gym", l: "Gym", g: "bill", s: "gym", e: "🏋️", bg: "#9333ea", m: /\bgym\b|fitness/ },
    { k: "kids", l: "Kids / childcare", g: "bill", s: "bear", e: "🧸", bg: "#f472b6", m: /daycare|child ?care|child support|babysit|school/ },
    { k: "pet", l: "Pets", g: "bill", s: "paw", e: "🐾", bg: "#a16207", m: /\bpets?\b|\bvet\b|\bdog\b|\bcat\b|chewy/ },
    { k: "groceries", l: "Groceries / food", g: "bill", s: "cart", e: "🛒", bg: "#16a34a", m: /grocer|food|costco|walmart|target/ },
    { k: "sub", l: "Subscription", g: "bill", s: "repeat", e: "🔁", bg: "#6366f1", m: /subscription|membership|\bplan\b|app store|google play/ },
    { k: "storage", l: "Storage unit", g: "bill", s: "box", e: "📦", bg: "#78716c", m: /storage/ },
    { k: "savings", l: "Savings", g: "bill", s: "piggy", e: "🐷", bg: "#f43f5e", m: /saving/ },
    { k: "tax", l: "Taxes", g: "bill", s: "landmark", e: "🏛️", bg: "#475569", m: /\btax/ },
    { k: "bill", l: "Bill", g: "bill", s: "receipt", e: "🧾", bg: "#334155", m: null },
  ];
  const BILL_ICON = Object.fromEntries(BILL_ICONS.map((x) => [x.k, x]));
  // A bill's pay link, made safe to open: "chase.com/pay" -> "https://chase.com/pay". Only web links; "" if it isn't one.
  function billLink(v) {
    let u = String(v || "").trim();
    if (!u || u.length > 300 || /[\s"'<>]/.test(u)) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u.replace(/^\/+/, "");
    if (!/^https?:\/\/[^/?#]*[a-z0-9-]\.[a-z]{2,}([/?#:]|$)/i.test(u)) return "";
    return u;
  }
  /* ---------- bill notes ----------
     A bill's notes are plain text (notes) with styles over it (notesFmt: [[from, to, style]]): bold "b", italic "i",
     underline "u", struck out "s", and one highlight color per letter: "hy" yellow, "hg" green, "hb" blue, "hp" pink,
     "ho" orange. The server tidies them with the same code (in messages.js), so a shared bill's copies compare as
     text. notesMade / notesAt: when they were first written and last changed; notesBy: who (on shared bills);
     notesHist: the versions before, newest last. */
  const MAX_BILL_NOTES = 1000, NOTE_MARKS = ["b", "i", "u", "s"], NOTE_HL = ["hy", "hg", "hb", "hp", "ho"];
  const NOTE_STYLES = NOTE_MARKS.concat(NOTE_HL), NOTE_HIST_MAX = 10, NOTE_HIST_CHARS = 4000, NOTE_MERGE_MS = 120e3;
  // Tidy a note: line breaks kept (\r\n becomes \n), no control characters, no space at the start or end, 1,000
  // characters at most. Styles (counted on the text as given) move with their letters, each style's stretches merged.
  function cleanNoteDoc(text, fmt) {
    const src = typeof text === "string" ? text.slice(0, 4 * MAX_BILL_NOTES) : "", from = [];
    let out = "";
    for (let i = 0; i < src.length; i++) {
      const c = src.charCodeAt(i);
      if (c === 13 && src.charCodeAt(i + 1) === 10) continue;
      if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 127) continue;
      out += c === 13 ? "\n" : c === 160 ? " " : src[i];
      from.push(i);
    }
    const sp = (ch) => /\s/.test(ch);
    let a = 0, z = out.length;
    while (a < z && sp(out[a])) a++;
    while (z > a && sp(out[z - 1])) z--;
    if (z - a > MAX_BILL_NOTES) {
      z = a + MAX_BILL_NOTES;
      if (/[\ud800-\udbff]/.test(out[z - 1])) z--; // half an emoji left at the cut
      while (z > a && sp(out[z - 1])) z--;
    }
    const s = out.slice(a, z), len = s.length;
    // Where a spot in the text as given ends up in the tidy text.
    const pos = (p) => { let lo = 0, hi = from.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (from[mid] < p) lo = mid + 1; else hi = mid; } return Math.min(Math.max(lo, a), z) - a; };
    const marks = {}, hl = new Array(len).fill("");
    NOTE_MARKS.forEach((k) => { marks[k] = new Array(len).fill(false); });
    (Array.isArray(fmt) ? fmt.slice(0, 2000) : []).forEach((r) => {
      if (!Array.isArray(r) || !Number.isInteger(r[0]) || !Number.isInteger(r[1]) || NOTE_STYLES.indexOf(r[2]) < 0) return;
      const f = pos(r[0]), t = pos(r[1]);
      if (f >= t) return;
      if (marks[r[2]]) marks[r[2]].fill(true, f, t); else hl.fill(r[2], f, t);
    });
    const ranges = [];
    NOTE_STYLES.forEach((k) => {
      const on = marks[k] ? (i) => marks[k][i] : (i) => hl[i] === k;
      for (let i = 0; i < len;) { if (!on(i)) { i++; continue; } let j = i + 1; while (j < len && on(j)) j++; ranges.push([i, j, k]); i = j; }
    });
    ranges.sort((x, y) => x[0] - y[0] || NOTE_STYLES.indexOf(x[2]) - NOTE_STYLES.indexOf(y[2]));
    return { text: s, fmt: ranges.slice(0, 300) };
  }
  const cleanBillNotes = (v) => cleanNoteDoc(v).text;
  // Web links in a note: [{ from, to, href }]. They start with https://, http:// or www.; a period, comma or
  // bracket right after one isn't part of it.
  function noteLinks(s) {
    const out = [], re = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
    let m;
    while ((m = re.exec(s))) {
      const u = m[0].replace(/[.,;:!?)\]}]+$/, ""), href = billLink(u);
      if (href) out.push({ from: m.index, to: m.index + u.length, href });
    }
    return out;
  }
  // A note in pieces to show it: [{ text, b, i, u, s, hl, href }], cut wherever a style or a link starts or ends.
  function noteSegs(text, fmt, noLinks) {
    const d = cleanNoteDoc(text, fmt), s = d.text;
    if (!s) return [];
    const links = noLinks ? [] : noteLinks(s), cut = [0, s.length];
    d.fmt.forEach((r) => cut.push(r[0], r[1]));
    links.forEach((l) => cut.push(l.from, l.to));
    const pts = cut.filter((v, i) => cut.indexOf(v) === i).sort((x, y) => x - y), out = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const f = pts[k], t = pts[k + 1], g = { text: s.slice(f, t) };
      d.fmt.forEach((r) => { if (r[0] <= f && r[1] >= t) { if (r[2].charAt(0) === "h") g.hl = r[2]; else g[r[2]] = true; } });
      const l = links.find((x) => x.from <= f && x.to >= t);
      if (l) g.href = l.href;
      out.push(g);
    }
    return out;
  }
  // A style button: turn style on for letters from..to of the (tidy) text, or off when they all have it already.
  // "x" takes every style off them; a highlight color replaces any other one. Returns the new styles.
  function noteStyle(text, fmt, from, to, style) {
    const d = cleanNoteDoc(text, fmt), len = d.text.length;
    from = Math.max(0, Math.min(len, Math.round(+from) || 0)); to = Math.max(from, Math.min(len, Math.round(+to) || 0));
    if (from >= to || (style !== "x" && NOTE_STYLES.indexOf(style) < 0)) return d.fmt;
    const hl = style.charAt(0) === "h", has = (i) => d.fmt.some((r) => r[2] === style && r[0] <= i && r[1] > i);
    let all = true;
    for (let i = from; i < to && all; i++) if (!has(i)) all = false;
    const out = [];
    d.fmt.forEach((r) => {
      if (!(style === "x" || r[2] === style || (hl && r[2].charAt(0) === "h"))) { out.push(r); return; }
      if (r[0] < from) out.push([r[0], Math.min(r[1], from), r[2]]);
      if (r[1] > to) out.push([Math.max(r[0], to), r[1], r[2]]);
    });
    if (style !== "x" && !all) out.push([from, to, style]);
    return cleanNoteDoc(d.text, out).fmt;
  }
  // A note's history as kept: [{ at, notes, fmt?, by? }], tidied, newest last: 10 at most, and no more than
  // 4,000 characters in all (the oldest go first), so bills stay small to sync.
  function noteHist(h) {
    const out = (Array.isArray(h) ? h : []).slice(-NOTE_HIST_MAX).map((v) => {
      if (!v || typeof v !== "object" || !(+v.at > 0)) return null;
      const d = cleanNoteDoc(v.notes, v.fmt);
      if (!d.text) return null;
      const o = { at: Math.round(+v.at), notes: d.text };
      if (d.fmt.length) o.fmt = d.fmt;
      if (typeof v.by === "string" && v.by.trim()) o.by = v.by.trim().slice(0, 40);
      return o;
    }).filter(Boolean);
    let n = out.reduce((a, v) => a + v.notes.length, 0);
    while (out.length > 1 && n > NOTE_HIST_CHARS) n -= out.shift().notes.length;
    return out;
  }
  // The notes changed to (text, fmt) at now, by who ("" on your own bills, a name on shared ones). The version
  // before goes into the history unless the same person was still at it (their last change was under 2 minutes
  // ago); taking them all out, or keep (putting back an older version), always keeps it. hold: none goes in now,
  // because the app keeps the version from before you started and adds it once you're done (noteCommit).
  // False when nothing changed.
  function noteChange(b, text, fmt, now, by, keep, hold) {
    const d = cleanNoteDoc(text, fmt), old = cleanNoteDoc(b.notes, b.notesFmt);
    if (d.text === old.text && JSON.stringify(d.fmt) === JSON.stringify(old.fmt)) return false;
    const same = !keep && (b.notesBy || "") === (by || "") && now - (+b.notesAt || 0) < NOTE_MERGE_MS;
    if (!hold && old.text && (!d.text || !same)) {
      const v = { at: +b.notesAt || +b.notesMade || now, notes: old.text };
      if (old.fmt.length) v.fmt = old.fmt;
      if (b.notesBy) v.by = b.notesBy;
      b.notesHist = noteHist(noteHist(b.notesHist).concat([v]));
    }
    if (d.text) {
      b.notes = d.text;
      if (d.fmt.length) b.notesFmt = d.fmt; else delete b.notesFmt;
      if (!old.text || !(+b.notesMade > 0)) b.notesMade = now;
      b.notesAt = now;
      if (by) b.notesBy = by; else delete b.notesBy;
    } else ["notes", "notesFmt", "notesMade", "notesAt", "notesBy"].forEach((k) => delete b[k]);
    return true;
  }
  // The notes as they are, as one version for the history: null when there are none.
  function noteVer(b) {
    const d = cleanNoteDoc(b && b.notes, b && b.notesFmt);
    if (!d.text) return null;
    const v = { at: +b.notesAt || +b.notesMade || 0, notes: d.text };
    if (d.fmt.length) v.fmt = d.fmt;
    if (b.notesBy) v.by = b.notesBy;
    if (+b.notesMade > 0) v.made = +b.notesMade;
    return v;
  }
  // Done editing: the notes from before you started (base, from noteVer) go in the history, once, if they're
  // different now, and the note keeps the day it was first written. Back to how they were: so are the dates.
  // True when the history changed.
  function noteCommit(b, base, now) {
    if (!b || !base || !base.notes) return false;
    const d = cleanNoteDoc(b.notes, b.notesFmt), o = cleanNoteDoc(base.notes, base.fmt);
    if (!o.text) return false;
    if (d.text === o.text && JSON.stringify(d.fmt) === JSON.stringify(o.fmt)) {
      if (+base.at > 0) b.notesAt = +base.at;
      if (+base.made > 0) b.notesMade = +base.made;
      if (base.by) b.notesBy = base.by; else delete b.notesBy;
      return false;
    }
    const v = { at: +base.at || +now, notes: o.text };
    if (o.fmt.length) v.fmt = o.fmt;
    if (base.by) v.by = base.by;
    b.notesHist = noteHist(noteHist(b.notesHist).concat([v]));
    if (d.text && +base.made > 0) b.notesMade = +base.made;
    return true;
  }
  /* ---------- Recently Deleted ----------
     Bills you remove are kept 30 days in S.billsTrash ([{ at, bill, shared? }], newest first, 20 at most), so they
     can be put back. A shared one comes back as your own bill. */
  const TRASH_DAYS = 30, TRASH_MAX = 20, TRASH_CHARS = 80000;
  function billTrashList(S, now) {
    return (Array.isArray(S && S.billsTrash) ? S.billsTrash : []).filter((x) => x && x.bill && x.bill.id && +x.at > 0 && now - x.at < TRASH_DAYS * 864e5);
  }
  function billTrashAdd(S, b, now) {
    if (!b || !(String(b.name || "").trim() || +b.amount > 0)) return false;
    const c = JSON.parse(JSON.stringify(b)), x = { at: now, bill: c };
    if (c.shared) x.shared = true;
    delete c.shared; delete c.paidV;
    const list = [x].concat(billTrashList(S, now).filter((y) => y.bill.id !== c.id)).slice(0, TRASH_MAX);
    while (list.length > 1 && JSON.stringify(list).length > TRASH_CHARS) list.pop(); // small enough to sync
    S.billsTrash = list;
    return true;
  }
  // Days left before one is gone for good (1 on its last day).
  const trashDaysLeft = (x, now) => Math.max(1, Math.ceil((x.at + TRASH_DAYS * 864e5 - now) / 864e5));
  /* ---------- custom schedules ----------
     freq "custom": every n days, weeks, months or years (b.every, b.unit), counting from the start date. */
  const EVERY_UNITS = { day: [2, 365], week: [1, 52], month: [1, 60], year: [1, 10] };
  function billEvery(b) {
    if (!b || b.freq !== "custom") return null;
    const unit = Object.prototype.hasOwnProperty.call(EVERY_UNITS, b.unit) ? b.unit : "week", lim = EVERY_UNITS[unit];
    return { n: Math.min(lim[1], Math.max(lim[0], Math.round(+b.every) || (unit === "week" ? 4 : lim[0]))), unit };
  }
  // "every 3 weeks", "every 10 days", "every month", "every 2 years".
  function everyWords(b) { const e = billEvery(b); return !e ? "" : e.n === 1 ? `every ${e.unit}` : `every ${e.n} ${e.unit}s`; }
  // About how many times a month a bill comes, for monthly totals.
  function billPerMonth(b) {
    const e = billEvery(b);
    if (!e) return BILL_PER_MONTH[(b && b.freq) || "month"] || 0;
    return { day: 365.25 / 12, week: 365.25 / 84, month: 1, year: 1 / 12 }[e.unit] / e.n;
  }
  // The shared icon library the Admin keeps on the server: { v, cats: [{ id, name }], icons: [{ id, cat, name, img, words }] }.
  // overs: the Admin's changes to built-in icons ({ key, name, img, cat, words, hidden }); catOvers: to built-in categories ({ id, name, hidden }).
  const LIB0 = () => ({ v: 0, cats: [], icons: [], overs: [], catOvers: [] });
  let LIB = LIB0(), LIBMAP = {}, OV = {};
  function iconLib(lib) {
    if (lib !== undefined) {
      const arr = (x) => (Array.isArray(x) ? x : []);
      LIB = lib && Array.isArray(lib.icons) ? { v: lib.v || 0, cats: arr(lib.cats), icons: lib.icons, overs: arr(lib.overs), catOvers: arr(lib.catOvers) } : LIB0();
      LIBMAP = Object.fromEntries(LIB.icons.map((x) => [x.id, x]));
      OV = Object.fromEntries(LIB.overs.map((x) => [x.key, x]));
    }
    return LIB;
  }
  const libWords = (x) => String(x.words || "").split(",").map((w) => w.trim()).filter((w) => w.length >= 2);
  // A built-in icon with the Admin's changes: its name (l), category (g), picture (img) and hidden flag.
  const catGone = (g) => LIB.catOvers.some((c) => c.id === g && c.deleted);
  function builtIcon(i) {
    const o = OV[i.k];
    if (!o) return catGone(i.g) ? Object.assign({}, i, { deleted: true }) : i;
    const out = Object.assign({}, i, { over: o });
    if (o.name) out.l = o.name;
    if (o.cat && (BILL_ICONS.some((x) => x.g === o.cat) || LIB.cats.some((c) => c.id === o.cat))) out.g = o.cat;
    if (o.img) out.img = o.img;
    if (o.hidden) out.hidden = true;
    if (o.deleted || catGone(out.g)) out.deleted = true;
    return out;
  }
  const builtIcons = () => BILL_ICONS.map(builtIcon);
  const builtOut = (i, auto) => Object.assign({ key: i.k, icon: i }, i.img ? { img: i.img } : {}, auto ? { auto: true } : {});
  // The icon a bill shows: the one picked for it, else one matched from its name, else a plain bill.
  // Returns { key, icon } for built-ins, { img, lib } for a library icon, or { img } for a picture someone added.
  function billIcon(b) {
    const v = b && b.icon;
    if (typeof v === "string" && /^data:image\//.test(v)) return { img: v };
    if (v && LIBMAP[v]) return { key: v, img: LIBMAP[v].img, lib: LIBMAP[v] };
    if (v && BILL_ICON[v]) { const bi = builtIcon(BILL_ICON[v]); if (!bi.deleted) return builtOut(bi); }
    const n = String((b && b.name) || "").toLowerCase();
    // Library icons win over built-ins when their words are in the name ("T-Mobile" -> the T-Mobile icon).
    const own = n && LIB.icons.find((x) => libWords(x).some((w) => n.includes(w)));
    if (own) return { key: own.id, img: own.img, lib: own, auto: true };
    const all = builtIcons().filter((x) => !x.hidden && !x.deleted);
    const hit = (n && all.find((x) => x.over && libWords(x.over).some((w) => n.includes(w)))) || all.find((x) => x.m && x.m.test(n)) || Object.assign(builtIcon(BILL_ICON.bill), { deleted: false });
    return builtOut(hit, true);
  }
  /* ---------- bills that sit some days out ----------
     b.months: the months it's paid in (1–12), for bills that come at least monthly. A 10-month car insurance plan
       pays 10 months and skips 2. Missing (or all 12) means every month.
     b.pauses: [{ from, to }] dates it's on hold ("to" left out: until you turn it back on). Payments in a pause are skipped.
     b.noDate: no set due date (monthly and one-time bills): it's expected each month (or once) but has no day. */
  const MONTH_FREQS = ["month", "twice", "check", "biweekly"];
  const NODATE_FREQS = ["month", "once"];
  const isDate = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && dnum(v) != null;
  function billMonths(b) {
    if (!b || !Array.isArray(b.months) || MONTH_FREQS.indexOf(b.freq || "month") < 0) return null;
    const ms = Array.from(new Set(b.months.map(Number))).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12).sort((a, c) => a - c);
    return ms.length && ms.length < 12 ? ms : null;
  }
  // The pauses, tidied: valid dates only, oldest first ("to" before "from" is dropped).
  function billPauses(b) {
    return ((b && Array.isArray(b.pauses)) ? b.pauses : []).filter((p) => p && isDate(p.from) && (p.to == null || p.to === "" || (isDate(p.to) && p.to >= p.from)))
      .map((p) => (isDate(p.to) ? { from: p.from, to: p.to } : { from: p.from })).sort((a, c) => (a.from < c.from ? -1 : a.from > c.from ? 1 : 0));
  }
  const billNoDate = (b) => !!(b && b.noDate && NODATE_FREQS.indexOf(b.freq || "month") >= 0);
  function billPausedOn(b, dn) {
    return billPauses(b).some((p) => dn >= dnum(p.from) && (!p.to || dn <= dnum(p.to)));
  }
  // The pause that's on now or starts later: { from, to } (day numbers; to is null until you turn it back on).
  function billPause(b, today) {
    const p = billPauses(b).map((x) => ({ from: dnum(x.from), to: x.to ? dnum(x.to) : null })).filter((x) => x.to == null || x.to >= today)[0];
    return p || null;
  }
  // A cancelled bill's last day (b.expires, "YYYY-MM-DD"): its day number, or null. Nothing is due after it.
  const billExpires = (b) => (b && isDate(b.expires) ? dnum(b.expires) : null);
  // Days until a cancelled bill expires (0 = today, -5 = it expired 5 days ago), or null.
  function billExpiry(b, today) { const e = billExpires(b); return e == null || today == null ? null : e - today; }
  // Past the day a cancelled bill expires. A payment due on that day still counts; bills with no set date
  // still count for the month they expire in.
  function billGone(b, dn) {
    const ex = billExpires(b);
    if (ex == null) return false;
    if (!billNoDate(b)) return dn > ex;
    const a = parts(dn), e = parts(ex);
    return a.y * 12 + a.m > e.y * 12 + e.m;
  }
  // A cancelled bill paid again (still counting down or already expired): it starts over that day. The expiration
  // comes off and its due date moves to that day (a monthly bill with no set date gets that day as its due date),
  // so the next one comes a period later (next month, for a monthly bill). If it had expired, the time it was off
  // stays off (a pause, except months already marked paid). A pause going on that day ends.
  // s: for the paid marks it already has. Returns { bill, key, pk }: the bill as it is now (a copy) and the paid
  // mark for that day. Not for every-paycheck bills.
  function billRevive(b, s, today) {
    const nb = JSON.parse(JSON.stringify(b)), ex = billExpires(b), p = parts(today), fq = nb.freq || "month", nd = billNoDate(nb);
    delete nb.expires;
    if (fq === "month") { nb.due = p.d; delete nb.noDate; }
    else if (!nd) {
      if (fq === "twice") { nb.due = p.d; nb.due2 = p.d > 14 ? p.d - 14 : p.d + 14; }
      else nb.start = dstr(today); // every 2 weeks, every 2, 3 or 6 months, yearly, one time: they count from the start date
    }
    const mk = (y, m) => `${y}-${pad(m)}`, pkOf = (d) => (fq === "month" || nd ? nb.id : `${nb.id}@${dstr(d)}`);
    const paid = (s && s.billsPaid) || {};
    let pz = billPauses(nb).map((x) => {
      const f = dnum(x.from), t = x.to ? dnum(x.to) : null;
      if (f > today || (t != null && t < today)) return x;
      return f < today ? { from: x.from, to: dstr(today - 1) } : null;
    }).filter(Boolean);
    if (ex != null && ex < today) {
      let from = null, y = parts(ex).y, m = parts(ex).m;
      const exM = y * 12 + m, nowM = p.y * 12 + p.m;
      for (let i = 0; i < 120 && from == null && y * 12 + m <= nowM; i++) {
        const ds = nd ? (y * 12 + m > exM && y * 12 + m < nowM ? [fromYMD(y, m, 1)] : []) : billDatesAll(nb, y, m).filter((d) => d > ex && d < today);
        for (const d of ds) if ((paid[mk(y, m)] || []).indexOf(pkOf(d)) < 0) { from = d; break; }
        if (++m > 12) { m = 1; y++; }
      }
      if (from != null) pz = pz.concat([{ from: dstr(from), to: dstr(today - 1) }]);
    }
    if (pz.length) nb.pauses = pz; else delete nb.pauses;
    return { bill: nb, key: mk(p.y, p.m), pk: pkOf(today) };
  }
  // A day the bill isn't paid: after it expires, a month it skips, or a pause.
  function billOff(b, dn) {
    if (billGone(b, dn)) return true;
    const tr = billTrial(b);
    if (tr != null && dn < tr) return true; // still in its free trial
    const ms = billMonths(b);
    if (ms && ms.indexOf(parts(dn).m) < 0) return true;
    return billPausedOn(b, dn);
  }
  // "Mar–Dec", "Nov–Feb", "Jan, Apr, Jul, Oct": months as short runs.
  function monthWords(ms) {
    const on = new Set(ms || []);
    if (!on.size) return "no months";
    if (on.size === 12) return "every month";
    let start = 1; while (on.has(start) && on.has(start === 1 ? 12 : start - 1)) start = start === 12 ? 1 : start + 1;
    const runs = [];
    for (let i = 0, m = start; i < 12; i++, m = m === 12 ? 1 : m + 1) {
      if (!on.has(m)) continue;
      const last = runs[runs.length - 1];
      if (last && last.to === (m === 1 ? 12 : m - 1)) last.to = m; else runs.push({ from: m, to: m });
    }
    return runs.map((r) => (r.from === r.to ? MONTHS[r.from - 1] : `${MONTHS[r.from - 1]}${(r.to - r.from + 12) % 12 === 1 ? ", " : "–"}${MONTHS[r.to - 1]}`)).join(", ");
  }
  // The days a bill is due in a month (not for "every paycheck" bills), leaving out skipped months and pauses.
  function billDates(b, y, m) {
    if (billNoDate(b)) return [];
    return billDatesAll(b, y, m).filter((d) => !billOff(b, d));
  }
  function billDatesAll(b, y, m) {
    const first = fromYMD(y, m, 1), dim = daysInMonth(y, m), last = first + dim - 1;
    const day = (d) => first + Math.min(Math.max(1, +d || 1), dim) - 1;
    const st = b.start ? dnum(b.start) : null;
    switch (b.freq) {
      case "twice": return Array.from(new Set([day(b.due), day(b.due2 || 15)])).sort((a, c) => a - c);
      case "biweekly": {
        if (st == null) return [day(b.due)];
        const out = [];
        for (let d = st + Math.ceil((first - st) / 14) * 14; d <= last; d += 14) if (d >= first && d >= st) out.push(d);
        return out;
      }
      case "bimonth": case "quarter": case "half": {
        // Every 2, 3 or 6 months, counting from the start date.
        if (st == null) return [day(b.due)];
        const step = { bimonth: 2, quarter: 3, half: 6 }[b.freq];
        const sp = parts(st), diff = y * 12 + m - (sp.y * 12 + sp.m);
        return diff >= 0 && diff % step === 0 ? [day(sp.d)] : [];
      }
      case "year": {
        if (st == null) return [];
        const sp = parts(st);
        return sp.m === m && y >= sp.y ? [day(sp.d)] : [];
      }
      case "once": return st != null && st >= first && st <= last ? [st] : [];
      case "custom": {
        // Every n days or weeks: each step from the start date. Every n months or years: on the start date's day.
        const e = billEvery(b);
        if (st == null) return [];
        if (e.unit === "day" || e.unit === "week") {
          const step = e.n * (e.unit === "week" ? 7 : 1), out = [];
          for (let d = st + Math.max(0, Math.ceil((first - st) / step)) * step; d <= last; d += step) out.push(d);
          return out;
        }
        const step = e.n * (e.unit === "year" ? 12 : 1), sp = parts(st), diff = y * 12 + m - (sp.y * 12 + sp.m);
        return diff >= 0 && diff % step === 0 ? [day(sp.d)] : [];
      }
      case "check": return [];
      default: return [day(b.due)];
    }
  }
  // The day of the month a bill sorts by in lists: its due day (the earlier one for twice-a-month bills,
  // the start date's day for bills that count from a start date). Bills with no set date come after the rest,
  // unless they're cancelled: then the day they expire. Every-paycheck bills go last.
  function billSortDay(b) {
    const fq = b.freq || "month";
    if (fq === "check") return 40;
    if (billNoDate(b)) { const ex = billExpires(b); return ex != null ? parts(ex).d : 35; }
    if (fq === "twice") return Math.min(+b.due || 1, +b.due2 || 15);
    if (fq !== "month" && b.start && dnum(b.start) != null) return parts(dnum(b.start)).d;
    return Math.min(Math.max(1, +b.due || 1), 31);
  }
  // Bills in list order: due day first, then the order they were added. Unnamed new bills stay at the bottom.
  // With today given, bills that already expired go after the rest.
  function billOrder(bills, today) {
    return (bills || []).map((b, i) => ({ b, i, k: ((b.name || "").trim() ? billSortDay(b) : 1000) + (today != null && billExpires(b) != null && billExpires(b) < today ? 500 : 0) }))
      .sort((x, y) => x.k - y.k || x.i - y.i).map((x) => x.b);
  }
  // Money on hand you told Timely ("I have $500"). It counts until the next payday, when it's out of date.
  function cashNow(s, today) {
    const c = s.cash;
    if (!c || c.amount == null || !c.asOf) return null;
    const asOf = dnum(c.asOf);
    if (asOf == null || asOf > today) return null;
    for (let d = asOf + 1; d <= today; d++) if (weekday(d) === +s.payroll.payday) return null;
    return { amount: +c.amount || 0, asOf };
  }
  // The next day a bill is due, on or after a day (paydays for "every paycheck" bills).
  function billNext(b, from, s) {
    if (b.freq === "check") {
      let d = paydayFor(nextPaycheckWeek(from, s), s);
      for (let i = 0; billOff(b, d) && i < 60; i++) d = paydayFor(nextPaycheckWeek(d + 1, s), s);
      return billOff(b, d) ? null : d;
    }
    let p = parts(from);
    for (let i = 0; i < 26; i++) {
      const d = billDates(b, p.y, p.m).filter((x) => x >= from)[0];
      if (d != null) return d;
      p = p.m === 12 ? { y: p.y + 1, m: 1 } : { y: p.y, m: p.m + 1 };
    }
    return null;
  }
  // For "Your bills": when a bill was last paid, and when the next unpaid one is due.
  // Paid means ticked (or autopay once its day comes). The day you ticked it is kept in billsPaidOn.
  function billStatus(b, s, today) {
    const paidMap = s.billsPaid || {}, on = s.billsPaidOn || {};
    const out = { last: null, lastDue: null, next: null, overdue: null };
    if (billNoDate(b)) {
      // No due day: it's paid (ticked) for a month, never late. A one-time one is done once it's ticked in any month.
      const t = parts(today), key = `${t.y}-${pad(t.m)}`, fq = b.freq || "month";
      let lastKey = null;
      Object.keys(paidMap).forEach((k) => { if ((paidMap[k] || []).indexOf(b.id) >= 0 && (lastKey == null || k > lastKey)) lastKey = k; });
      if (lastKey) {
        const [ly, lm] = lastKey.split("-").map(Number), o = on[`${lastKey}|${b.id}`];
        out.last = o ? dnum(o) : fromYMD(ly, lm, 1); out.lastRef = { key: lastKey, payKey: b.id }; out.lastKey = lastKey;
      }
      const paidNow = (paidMap[key] || []).indexOf(b.id) >= 0;
      const offNow = fq === "month" && billOff(b, fromYMD(t.y, t.m, daysInMonth(t.y, t.m)));
      out.undated = true;
      if (fq === "once") { out.state = lastKey ? "paid" : ""; if (!lastKey && !billGone(b, today)) out.nextRef = { key, payKey: b.id }; }
      else { out.state = paidNow ? "paid" : ""; if (!paidNow && !offNow) out.nextRef = { key, payKey: b.id }; out.off = offNow; }
      return out;
    }
    if (b.freq === "check") {
      Object.keys(paidMap).forEach((k) => (paidMap[k] || []).forEach((pk) => {
        if (pk.indexOf(b.id + "@") !== 0) return;
        const due = dnum(pk.slice(b.id.length + 1)), when = on[`${k}|${pk}`] ? dnum(on[`${k}|${pk}`]) : due;
        if (due != null && (out.lastDue == null || due > out.lastDue)) { out.lastDue = due; out.last = when; }
      }));
      return out;
    }
    const t = parts(today);
    let y = t.y, m = t.m - 12;
    while (m < 1) { m += 12; y--; }
    const occ = [];
    // A payment plan's payments before the day it was set up are among the ones you said were made.
    const planFrom = b.balType === "plan" && hasBalance(b) && b.balAsOf ? dnum(b.balAsOf) : null;
    for (let i = 0; i < 26; i++) {
      const key = `${y}-${pad(m)}`;
      billDates(b, y, m).forEach((dueDn) => {
        const pk = (b.freq || "month") === "month" ? b.id : `${b.id}@${dstr(dueDn)}`;
        const ticked = (paidMap[key] || []).indexOf(pk) >= 0, auto = (!!b.autopay && dueDn <= today) || (planFrom != null && dueDn < planFrom);
        occ.push({ dueDn, key, pk, ticked, paid: ticked || auto, on: on[`${key}|${pk}`] ? dnum(on[`${key}|${pk}`]) : auto ? dueDn : null, thisMonth: y === t.y && m === t.m });
      });
      m++; if (m > 12) { m = 1; y++; }
    }
    occ.sort((a, c) => a.dueDn - c.dueDn);
    const paid = occ.filter((o) => o.paid);
    if (paid.length) {
      const l = paid[paid.length - 1]; out.lastDue = l.dueDn; out.last = l.on != null ? l.on : l.dueDn;
      if (l.ticked) out.lastRef = { key: l.key, payKey: l.pk }; // ticked by you (not autopay): can be un-ticked
    }
    const nx = occ.find((o) => o.dueDn >= today && !o.paid);
    out.next = nx ? nx.dueDn : null;
    if (nx) out.nextRef = { key: nx.key, payKey: nx.pk };
    const od = occ.filter((o) => o.dueDn < today && !o.paid && o.thisMonth).pop();
    out.overdue = od ? od.dueDn : null;
    if (od) out.overdueRef = { key: od.key, payKey: od.pk };
    // The bill's color: "late" (a payment this month is past due and not paid), "paid" (this month's are all paid;
    // for bills not due this month, the last one was paid), or "" (still to come).
    const mine = occ.filter((o) => o.thisMonth), past = occ.filter((o) => o.dueDn <= today);
    out.state = od ? "late" : mine.length ? (mine.every((o) => o.paid) ? "paid" : "") : past.length && past[past.length - 1].paid ? "paid" : "";
    return out;
  }
  // Bills that pay down a balance (a credit card, a loan, back rent): b.balance is what was left to pay on b.balAsOf.
  // Every payment made since then (ticked paid that day or later, or autopay after it) comes off it.
  // The payments still to come, each up to b.amount and the last one just what's left, are in schedule.
  const hasBalance = (b) => b && b.balance !== "" && b.balance != null && isFinite(+b.balance);
  // balType: "fixed" (paid off once the payments add up), "rent" (past-due rent: payments come off what's past due,
  // but rent keeps coming, so there's no last payment date),
  // "end" (a set last payment date, b.balEnd),
  // "open" (a credit line: no payoff date, payments keep going). Anything else counts as fixed.
  // "plan" (12.11, a payment plan like pay-in-4 or financing: paid off like fixed, with b.planN payments in all).
  // b.limit (optional): the credit limit, to show what's still available.
  const BAL_TYPES = ["fixed", "rent", "end", "open", "plan"];
  // A balance on a bill named rent is past-due rent unless you picked something else.
  const balTypeOf = (b) => (BAL_TYPES.indexOf(b.balType) >= 0 ? b.balType : /\brent\b/i.test(b.name || "") ? "rent" : "fixed");
  function billBalance(b, s, today) {
    if (!hasBalance(b)) return null;
    const type = balTypeOf(b);
    const amt = round2(+b.amount || 0), asOf = b.balAsOf ? dnum(b.balAsOf) : today;
    const paidMap = s.billsPaid || {}, on = s.billsPaidOn || {}, fq = b.freq || "month";
    const tickedAny = new Set(), ticked = new Set(), paidOn = [];
    Object.keys(paidMap).forEach((k) => (paidMap[k] || []).forEach((pk) => {
      let due = null;
      if (pk === b.id) { const [y, m] = k.split("-").map(Number); due = billDates(b, y, m)[0]; }
      else if (pk.indexOf(b.id + "@") === 0) due = dnum(pk.slice(b.id.length + 1));
      else return;
      ticked.add(`${k}|${pk}`); tickedAny.add(pk);
      const when = on[`${k}|${pk}`] ? dnum(on[`${k}|${pk}`]) : due;
      if (when != null && asOf != null && when >= asOf) paidOn.push(when);
    }));
    const isPaid = (d) => {
      if (fq === "check") return tickedAny.has(`${b.id}@${dstr(d)}`);
      const p = parts(d), k = `${p.y}-${pad(p.m)}`;
      return ticked.has(`${k}|${fq === "month" ? b.id : `${b.id}@${dstr(d)}`}`);
    };
    // Autopay payments since the balance was set.
    if (b.autopay && asOf != null && amt > 0) for (let d = billNext(b, asOf + 1, s), i = 0; d != null && d <= today && i < 400; d = billNext(b, d + 1, s), i++) if (!isPaid(d)) paidOn.push(d);
    paidOn.sort((a, c) => a - c);
    const left = round2(Math.max(0, +b.balance - paidOn.length * amt));
    const paidSince = round2(paidOn.length * amt);
    const schedule = [];
    let short = 0;
    const end = type === "end" && b.balEnd ? dnum(b.balEnd) : null;
    if (left > 0 && amt > 0 && type !== "open" && type !== "rent") {
      const tp = parts(today);
      let rem = left;
      // A plan's payments before the day it was set up are among the ones made (from this month on, unpaid ones are due).
      const from = type === "plan" && asOf != null ? Math.max(fromYMD(tp.y, tp.m, 1), asOf) : fromYMD(tp.y, tp.m, 1);
      for (let d = billNext(b, from, s), i = 0; d != null && rem > 0.004 && i < 600; d = billNext(b, d + 1, s), i++) {
        if (end != null && d > end) break;
        if (isPaid(d) || (b.autopay && d <= today)) continue;
        const pay = round2(Math.min(amt, rem));
        schedule.push({ dueDn: d, amount: pay });
        rem = round2(rem - pay);
        if (fq === "once") break;
      }
      if (end != null) short = round2(Math.max(0, rem));
    }
    const planned = round2(schedule.reduce((t, x) => t + x.amount, 0));
    const payoffDn = type === "open" || type === "rent" ? null : left > 0 && schedule.length && (end != null || planned >= left - 0.004) ? schedule[schedule.length - 1].dueDn : null;
    const limit = b.limit !== "" && b.limit != null && +b.limit > 0 ? round2(+b.limit) : null;
    return { type, start: round2(+b.balance), asOf, left, paidSince: round2(Math.min(+b.balance, paidSince)), payments: paidOn.length, schedule, done: left <= 0 && type !== "open" && type !== "rent", payoffDn,
      short, end, limit, available: limit != null ? round2(Math.max(0, limit - left)) : null, open: type === "open" || type === "rent" };
  }
  // What to store so the balance shows exactly `left` today (payments already ticked today aren't taken off again).
  function balanceToSet(b, left, s, today) {
    const x = billBalance(Object.assign({}, b, { balance: 1e9, balAsOf: dstr(today) }), s, today);
    return { balance: round2(Math.max(0, +left || 0) + (x ? x.paidSince : 0)), balAsOf: dstr(today) };
  }
  // Payment plans (12.11): a set number of payments, like pay-in-4 or financing. The plan is kept as a balance (what's
  // left on b.balAsOf, balType "plan"), so it's paid down like any other one (and older versions still see the right
  // balance), plus b.planN, the number of payments in all. Payments made = planN minus the ones still to come.
  const MAX_PLAN = 360;
  function billPlan(b, s, today) {
    if (!b || b.balType !== "plan" || !hasBalance(b)) return null;
    const n = Math.round(+b.planN);
    if (!(n >= 2 && n <= MAX_PLAN)) return null;
    const x = billBalance(b, s, today);
    if (!x) return null;
    const toGo = x.done ? 0 : x.schedule.length;
    return { n, made: Math.max(0, n - toGo), toGo, left: x.left, last: x.payoffDn, done: x.done };
  }
  // Set up (or change) a plan: n payments in all, `made` of them already paid (today's tick, if any, counts as made).
  function planSet(b, n, made, s, today) {
    n = Math.max(2, Math.min(MAX_PLAN, Math.round(+n) || 2));
    made = Math.max(0, Math.min(n, Math.round(+made) || 0));
    const amt = round2(+b.amount || 0);
    Object.assign(b, { balType: "plan", planN: n }, balanceToSet(Object.assign({}, b, { balType: "plan" }), (n - made) * amt, s, today));
    delete b.balEnd;
    return b;
  }
  // Free trials (12.11): b.trial is the day it starts charging; nothing is due before then. b.trialKept: you said you're
  // keeping it (no heads-up). A cancelled trial expires the day before (b.expires), like any cancelled bill.
  function billTrial(b) { return b && typeof b.trial === "string" ? dnum(b.trial) : null; }
  // Still in its free trial today, with a decision to make (not kept, not cancelled).
  function trialOn(b, today) {
    const tr = billTrial(b);
    return tr != null && today < tr && !b.trialKept && billExpires(b) == null;
  }
  // Start a trial that charges on `ymd`: the schedule moves so the first charge is that day (a monthly bill comes
  // due on that day of the month; ones that count from a start date start then).
  function trialSet(b, ymd) {
    const dn = dnum(ymd);
    if (dn == null) return b;
    const fq = b.freq || "month", d = parts(dn).d;
    b.trial = dstr(dn); delete b.trialKept; delete b.noDate;
    if (fq === "month") b.due = d;
    else if (fq === "twice") { b.due = d; if (+b.due2 === d) b.due2 = d <= 15 ? d + 14 : d - 14; }
    else if (fq !== "check") b.start = b.trial;
    return b;
  }
  // Price changes (12.11): b.was is what it cost before each change, oldest first: [{ amt, until }] (until: the day
  // it changed). The last 12 at most.
  const MAX_WAS = 12;
  function billWas(b) {
    return (b && Array.isArray(b.was) ? b.was : []).filter((x) => x && Number.isFinite(+x.amt) && +x.amt > 0 && isDate(x.until))
      .map((x) => ({ amt: round2(+x.amt), until: x.until })).slice(-MAX_WAS);
  }
  // Write down a price change made today (from -> to). Changes made the same day count as one, and changing it
  // back that day takes it off. Not for setting or taking off the amount.
  function priceChanged(b, from, to, today) {
    from = round2(+from || 0); to = round2(+to || 0);
    if (!(from > 0) || !(to > 0) || from === to) return b;
    const was = billWas(b), day = dstr(today), last = was[was.length - 1];
    if (last && last.until === day) { if (last.amt === to) was.pop(); }
    else was.push({ amt: from, until: day });
    if (was.length) b.was = was.slice(-MAX_WAS); else delete b.was;
    return b;
  }
  // The last price change, if it was in the past year: { from, to, diff, on } ("up $2.00 since Jun 3").
  function billPriceChange(b, today) {
    const was = billWas(b), last = was[was.length - 1], to = round2(+b.amount || 0);
    if (!last || !(to > 0) || last.amt === to) return null;
    const on = dnum(last.until);
    return today - on <= 365 && on <= today ? { from: last.amt, to, diff: round2(to - last.amt), on } : null;
  }
  // Bills whose price changed in the past year, biggest change a month first, and how much more (or less) they cost
  // a month than a year ago, all together: { list: [{ b, from, to, diff, on, perMonth }], perMonth, up, down }.
  function priceChanges(s, today) {
    const list = [];
    (s.bills || []).forEach((b) => {
      if (!String(b.name || "").trim() || billGone(b, today)) return;
      const was = billWas(b).filter((x) => { const d = dnum(x.until); return today - d <= 365 && d <= today; });
      const to = round2(+b.amount || 0);
      if (!was.length || !(to > 0) || was[0].amt === to) return;
      list.push({ b, from: was[0].amt, to, diff: round2(to - was[0].amt), on: dnum(was[was.length - 1].until), perMonth: round2((to - was[0].amt) * billPerMonth(b)) });
    });
    list.sort((a, c) => Math.abs(c.perMonth) - Math.abs(a.perMonth) || c.on - a.on);
    const sum = (f) => round2(list.filter(f).reduce((t, x) => t + x.perMonth, 0));
    return { list, perMonth: sum(() => true), up: list.filter((x) => x.diff > 0).length, down: list.filter((x) => x.diff < 0).length };
  }
  // 12.13: a shared bill split between the people on it: { how, payer, from, parts }. how: "even" (shared out
  // evenly) or "set" (parts: a set amount each, by person). payer: who pays the bill itself ("": everyone pays their
  // own part). from: the first month it's split ("YYYY-MM"). The same rules as the server's (messages.js).
  const SPLIT_HOW = ["even", "set"];
  const isUid = (v) => typeof v === "string" && /^[A-Z0-9]{6}$/.test(v);
  function billSplit(b) {
    const sp = b && b.split;
    if (!sp || typeof sp !== "object" || SPLIT_HOW.indexOf(sp.how) < 0) return null;
    const out = { how: sp.how, payer: isUid(sp.payer) ? sp.payer : "" };
    if (typeof sp.from === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.from)) out.from = sp.from;
    if (sp.how === "set") {
      const parts = {};
      if (sp.parts && typeof sp.parts === "object" && !Array.isArray(sp.parts)) Object.keys(sp.parts).filter(isUid).sort().slice(0, 12).forEach((k) => {
        const v = +sp.parts[k];
        if (Number.isFinite(v) && v >= 0 && v < 1e6) parts[k] = Math.round(v * 100) / 100;
      });
      out.parts = parts;
    }
    return out;
  }
  // Is a paid mark's month ("2026-12|…", or a month key) split? From its first month on.
  const splitOn = (sp, tick) => !!(sp && (!sp.from || String(tick).slice(0, 7) >= sp.from));
  // Each person's part. Even: the amount shared out, any cents left over going first to whoever pays it, then by ID.
  // Set: each person's own amount (0 for anyone without one).
  function splitShares(sp, ids, amount) {
    const out = {}, list = [...new Set(ids || [])].sort();
    if (!sp || !list.length) return out;
    if (sp.how === "set") { list.forEach((id) => { out[id] = Math.round((+(sp.parts || {})[id] || 0) * 100) / 100; }); return out; }
    const cents = Math.max(0, Math.round((+amount || 0) * 100)), base = Math.floor(cents / list.length);
    let left = cents - base * list.length;
    const order = list.indexOf(sp.payer) > 0 ? [sp.payer].concat(list.filter((id) => id !== sp.payer)) : list;
    order.forEach((id) => { out[id] = (base + (left > 0 ? 1 : 0)) / 100; if (left > 0) left--; });
    return out;
  }
  // Who has a part to pay: everyone with an amount (everyone, when the bill has no amount yet).
  const splitNeed = (shares, ids) => { const n = ids.filter((id) => (shares[id] || 0) > 0); return n.length ? n : ids.slice(); };
  // What the bill cost for a paid mark's month ("2026-12|" on its due day, or "2026-12|@2026-12-04"): its price then.
  function billAmountAt(b, tick) {
    const t = String(tick), y = +t.slice(0, 4), m = +t.slice(5, 7);
    const at = t.indexOf("@") > 0 ? t.slice(t.indexOf("@") + 1) : `${t.slice(0, 7)}-${pad(Math.max(1, Math.min(daysInMonth(y, m), Math.floor(+b.due) || 1)))}`;
    for (const x of billWas(b)) if (at < x.until) return x.amt;
    return round2(+b.amount || 0);
  }
  // The people on a shared bill (their IDs), and who's using the app (set once by the app: a function that returns it).
  const splitIds = (b) => (b && b.shared && Array.isArray(b.shared.with) ? b.shared.with.map((p) => p && p.id).filter(Boolean) : []);
  let splitMe = () => null;
  function splitAs(f) { splitMe = typeof f === "function" ? f : () => f || null; }
  // What a split bill costs you in a month: your part. Not when you pay the bill itself (you pay all of it, and the
  // others pay you back), before it was split, or for a balance being paid down.
  function billMine(b, amt, key) {
    const sp = billSplit(b), me = splitMe();
    if (!sp || !me || !b.shared || sp.payer === me || hasBalance(b) || (key && !splitOn(sp, key))) return amt;
    const ids = splitIds(b);
    return ids.indexOf(me) < 0 ? amt : splitShares(sp, ids, amt)[me] || 0;
  }
  // What a bill costs in a year at its price now ($15 a month is $180). Months it isn't paid in don't count. A payment
  // plan or a balance being paid off counts only what's left to pay in the next 12 months (a credit line or past-due
  // rent counts its payments). None for one-time, cancelled or expired bills, or ones with no amount.
  function billYearly(b, s, today) {
    const amt = billMine(b, round2(+b.amount || 0));
    if (!(amt > 0) || (b.freq || "month") === "once" || billExpires(b) != null) return null;
    const x = hasBalance(b) ? billBalance(b, s, today) : null;
    if (x && !x.open) { const v = round2(x.schedule.filter((p) => p.dueDn < today + 365).reduce((t, p) => t + p.amount, 0)); return v > 0 ? v : null; }
    const ms = billMonths(b);
    return round2(amt * billPerMonth(b) * (ms ? ms.length : 12));
  }
  // All of them together: { total, n } (n: the bills counted).
  function billsYearly(s, today) {
    let total = 0, n = 0;
    (s.bills || []).forEach((b) => { if (!String(b.name || "").trim()) return; const v = billYearly(b, s, today); if (v != null) { total += v; n++; } });
    return { total: round2(total), n };
  }
  // Paychecks that land in a month, the bills due that month, and which paycheck pays each bill:
  // the latest paycheck on or before the due date (the last one from the month before, if none yet).
  // Deposit = take-home minus any Anytime Pay already cashed out for that check.
  function billsMonth(y, m, s, days, today, anytime) {
    anytime = anytime || {};
    const first = fromYMD(y, m, 1), dim = daysInMonth(y, m), last = first + dim - 1;
    const key = `${y}-${pad(m)}`;
    const paid = ((s.billsPaid || {})[key]) || [];
    const late = ((s.billsLate || {})[key]) || {};
    // 12.18: part of it paid ($50 of $120): the row's amount is what's left ($70); full is what it costs and part
    // what's paid so far. Month and paycheck totals keep the full amount. A bill marked paid has no part.
    const partMap = ((s.billsPart || {})[key]) || {};
    const partOf = (row) => {
      const pp = round2(+partMap[row.payKey] || 0);
      if (pp > 0 && !row.paid && row.amount > 0) { row.full = row.amount; row.part = Math.min(pp, row.amount); row.amount = round2(row.amount - row.part); }
      return row;
    };
    // One bill in one month: late fees (if any) are added to what it costs.
    const mk = (b, amt, payKey, dueDn, perCheck) => {
      const has = Object.prototype.hasOwnProperty.call(late, payKey), fee = has ? round2(+late[payKey] || 0) : 0;
      // Autopay bills count as paid once their day comes.
      const auto = !!b.autopay && today != null && dueDn <= today;
      const row = { id: b.id, name: b.name || "Bill", base: amt, fee, late: has, amount: round2(amt + fee), dueDn, paid: auto || paid.indexOf(payKey) >= 0, payKey, autopay: !!b.autopay, freq: b.freq || "month",
        remind: b.remind == null || b.remind === "" ? null : +b.remind };
      if (!(+b.amount > 0)) row.noAmt = true;
      if (b.shared) row.shared = b.shared;
      if (perCheck) row.perCheck = true;
      return partOf(row);
    };
    const all = paychecksInRange(first - 35, last, s, days, today);
    const inMonth = all.filter((p) => p.payDn >= first);
    const prev = all.filter((p) => p.payDn < first).pop() || null;
    const deposit = (p) => round2(Math.max(0, (p.real ? p.real.net : p.ded.net) - (+anytime[dstr(p.payDn)] || 0)));
    const groups = (prev ? [prev] : []).concat(inMonth).map((p) => ({ pc: p, payDn: p.payDn, deposit: deposit(p), prior: p.payDn < first, bills: [] }));
    const bills = [];
    const tMonth = today != null ? fromYMD(parts(today).y, parts(today).m, 1) : null;
    (s.bills || []).forEach((b) => {
      const amt = billMine(b, round2(+b.amount || 0), key);
      if (!amt && !b.name) return;
      // A balance being paid down: unpaid payments from this month on come from its schedule, and stop once it's paid off.
      const bal = today != null && hasBalance(b) ? billBalance(b, s, today) : null;
      const plan = bal && !bal.open ? new Map(bal.schedule.map((x) => [x.dueDn, x.amount])) : null;
      const cut = (dueDn, payKey) => {
        if (!plan || dueDn < tMonth || paid.indexOf(payKey) >= 0 || (b.autopay && dueDn <= today)) return amt;
        return plan.has(dueDn) ? plan.get(dueDn) : null;
      };
      const tag = (row) => { if (bal) { row.balance = bal.left; if (bal.payoffDn === row.dueDn) row.final = true; } return row; };
      if (b.freq === "check") {
        // Only paychecks still ahead: money from past checks is already spent.
        groups.filter((g) => !g.prior && !(today != null && g.payDn < today) && !billOff(b, g.payDn)).forEach((g) => {
          const a = cut(g.payDn, `${b.id}@${dstr(g.payDn)}`); if (a == null) return;
          const row = tag(mk(b, a, `${b.id}@${dstr(g.payDn)}`, g.payDn, true));
          g.bills.push(row); bills.push(row);
        });
        return;
      }
      billDates(b, y, m).forEach((dueDn) => {
        // Monthly bills keep their plain id as the "paid" key (one per month); others are keyed by date.
        const pk = (b.freq || "month") === "month" ? b.id : `${b.id}@${dstr(dueDn)}`, a = cut(dueDn, pk);
        if (a == null) return;
        const row = tag(mk(b, a, pk, dueDn, false));
        let g = null;
        groups.forEach((x) => { if (x.payDn <= dueDn) g = x; });
        if (g) g.bills.push(row); else row.unfunded = true;
        bills.push(row);
      });
    });
    // No set date: monthly ones are expected every month they aren't skipped or paused (by the month's end), from the
    // month they were added; a one-time one this month until it's paid (then in the month it was paid).
    const undated = [];
    (s.bills || []).forEach((b) => {
      if (!billNoDate(b) || (!(+b.amount > 0) && !b.name)) return;
      const ticked = paid.indexOf(b.id) >= 0, fq = b.freq || "month";
      if (!ticked) {
        if (fq === "once") {
          if (tMonth == null || first !== tMonth || billGone(b, last) || Object.keys(s.billsPaid || {}).some((k) => (s.billsPaid[k] || []).indexOf(b.id) >= 0)) return;
        } else {
          if (billOff(b, last)) return;
          const added = billAdded(b, s);
          if (added != null && last < added) return;
        }
      }
      const row = mk(Object.assign({}, b, { autopay: false }), round2(+b.amount || 0), b.id, null, false);
      row.undated = true; row.late = false; row.fee = 0; row.amount = row.base; delete row.full; delete row.part; partOf(row);
      undated.push(row);
    });
    let carry = 0;
    const fullOf = (b) => (b.full != null ? b.full : b.amount);
    groups.forEach((g) => {
      g.bills.sort((a, b) => a.dueDn - b.dueDn);
      g.total = round2(g.bills.reduce((t, b) => t + fullOf(b), 0));
      g.left = round2((g.prior ? 0 : g.deposit) - g.total);
    });
    const shown = groups.filter((g) => !g.prior || g.bills.length);
    const income = round2(groups.filter((g) => !g.prior).reduce((t, g) => t + g.deposit, 0));
    const undatedTotal = round2(undated.reduce((t, b) => t + fullOf(b), 0)), undatedOwe = round2(undated.filter((b) => !b.paid).reduce((t, b) => t + b.amount, 0));
    const total = round2(bills.reduce((t, b) => t + fullOf(b), 0) + undatedTotal);
    const paidTotal = round2(bills.reduce((t, b) => t + (b.paid ? b.amount : b.part || 0), 0) + undatedTotal - undatedOwe);
    // Looking ahead (paychecks are estimates, so past ones aren't shown):
    // bills paid from checks that already came are "early" (pay them from what you have now),
    // the rest go with the paychecks still to come.
    const isPast = (g) => today != null && g.payDn < today;
    const ahead = shown.filter((g) => !isPast(g));
    const early = groups.filter(isPast).reduce((a, g) => a.concat(g.bills), []).concat(bills.filter((b) => b.unfunded)).sort((a, b) => a.dueDn - b.dueDn);
    const coming = round2(groups.filter((g) => !g.prior && !isPast(g)).reduce((t, g) => t + g.deposit, 0));
    const owe = round2(bills.filter((b) => !b.paid).reduce((t, b) => t + b.amount, 0) + undatedOwe);
    const earlyOwe = round2(early.filter((b) => !b.paid).reduce((t, b) => t + b.amount, 0));
    return { y, m, key, first, last, groups: shown, bills: bills.sort((a, b) => a.dueDn - b.dueDn), income, total, left: round2(income - total), paidTotal, unpaid: round2(total - paidTotal), carry,
      ahead, early, coming, owe, earlyOwe, leftAhead: round2(coming - owe), undated, undatedTotal, undatedOwe };
  }

  /* ---------- spending insights, streaks and savings goals ---------- */
  // Eight kinds of spending plus Other. A bill's kind is the one picked for it (b.cat), else it comes from its icon.
  const SPEND_CATS = [
    { k: "home", l: "Home" }, { k: "car", l: "Car & gas" }, { k: "utilities", l: "Utilities & phone" }, { k: "food", l: "Food" },
    { k: "family", l: "Kids & pets" }, { k: "health", l: "Insurance & health" }, { k: "fun", l: "Subscriptions & fun" }, { k: "debt", l: "Cards & loans" },
    { k: "other", l: "Other" },
  ];
  const ICON_CAT = { rent: "home", storage: "home", ring: "home", car: "car", carins: "car", fuel: "car", tesla: "car",
    light: "utilities", water: "utilities", trash: "utilities", gas: "utilities", internet: "utilities", phone: "utilities",
    groceries: "food", kids: "family", pet: "family", insurance: "health", health: "health", sub: "fun", gym: "fun",
    card: "debt", loan: "debt", student: "debt" };
  const GROUP_CAT = { stream: "fun", later: "debt", card: "debt", phone: "utilities", home: "home" };
  function spendCat(b) {
    if (b && SPEND_CATS.some((c) => c.k === b.cat)) return b.cat;
    const x = billIcon(b);
    if (x.key && ICON_CAT[x.key]) return ICON_CAT[x.key];
    const g = x.icon ? x.icon.g : x.lib ? x.lib.cat : null;
    return GROUP_CAT[g] || "other";
  }
  // One month's bills added up: total, paid, and by kind of spending. Unlike the Bills tab, "every paycheck"
  // bills count for paydays that already passed too, so past months add up to what they really cost.
  function billTotals(y, m, s, days, today, anytime) {
    const r = billsMonth(y, m, s, days, today, anytime);
    const rows = r.bills.slice();
    const paidList = ((s.billsPaid || {})[r.key]) || [];
    const pays = r.groups.filter((g) => !g.prior && today != null && g.payDn < today);
    (s.bills || []).forEach((b) => {
      if (b.freq !== "check" || !(+b.amount > 0)) return;
      pays.filter((g) => !billOff(b, g.payDn)).forEach((g) => {
        const pk = `${b.id}@${dstr(g.payDn)}`;
        rows.push({ id: b.id, name: b.name || "Bill", base: round2(+b.amount), fee: 0, amount: round2(+b.amount), dueDn: g.payDn, paid: paidList.indexOf(pk) >= 0, payKey: pk, perCheck: true, past: true });
      });
    });
    r.undated.forEach((u) => rows.push(Object.assign({}, u, { dueDn: r.last })));
    const src = new Map((s.bills || []).map((b) => [b.id, b]));
    const byCat = {};
    const fullOf = (b) => (b.full != null ? b.full : b.amount); // 12.18: a bill paid in part counts in full
    rows.forEach((b) => { const k = spendCat(src.get(b.id) || b); byCat[k] = round2((byCat[k] || 0) + fullOf(b)); b.cat = k; });
    const total = round2(rows.reduce((t, b) => t + fullOf(b), 0)), paid = round2(rows.reduce((t, b) => t + (b.paid ? b.amount : b.part || 0), 0));
    return { y, m, key: r.key, total, paid, unpaid: round2(total - paid), income: r.income, byCat, bills: rows.sort((a, b) => a.dueDn - b.dueDn) };
  }
  // The day a bill started counting: when it was added (its id holds the time it was made), or the first month
  // it was marked paid. Bills from before you used Timely shouldn't count as missed.
  function billAdded(b, s) {
    let best = null;
    const m = /^b([0-9a-z]{6,})$/.exec(String(b.id || ""));
    if (m) {
      const ms = parseInt(m[1], 36);
      if (ms > 1.5e12 && ms < 4.1e12) { const d = new Date(ms); best = fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
    }
    Object.keys(s.billsPaid || {}).forEach((k) => {
      if (!((s.billsPaid[k] || []).some((pk) => pk === b.id || pk.indexOf(b.id + "@") === 0))) return;
      const [y, mm] = k.split("-").map(Number);
      if (!y || !mm) return;
      const f = fromYMD(y, mm, 1);
      if (best == null || f < best) best = f;
    });
    if (best == null && b.shared && b.shared.updated) { const d = new Date(+b.shared.updated); best = fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
    return best;
  }
  // How a month went: "ok" (every bill paid on or before its due date), "late" (one paid late, past due or with a
  // late fee), "open" (some aren't due yet) or "none" (no bills to count). early: bills paid 3 or more days early.
  function billMonthCheck(y, m, s, days, today, anytime) {
    const r = billTotals(y, m, s, days, today, anytime);
    const src = new Map((s.bills || []).map((b) => [b.id, b]));
    const late = ((s.billsLate || {})[r.key]) || {}, on = s.billsPaidOn || {};
    let n = 0, bad = 0, open = 0, early = 0;
    r.bills.forEach((row) => {
      const b = src.get(row.id); if (!b || row.perCheck || row.undated) return; // "every paycheck" and no-date bills have no due date to be late for
      const added = billAdded(b, s);
      if (added == null || row.dueDn < added) return;
      n++;
      const when = on[`${r.key}|${row.payKey}`] ? dnum(on[`${r.key}|${row.payKey}`]) : null;
      if (Object.prototype.hasOwnProperty.call(late, row.payKey)) bad++;
      else if (row.paid) { if (when != null && when > row.dueDn) bad++; else if (when != null && when <= row.dueDn - 3) early++; }
      else if (today != null && row.dueDn < today) bad++;
      else open++;
    });
    return { y, m, key: r.key, counted: n, early, state: !n ? "none" : bad ? "late" : open ? "open" : "ok" };
  }
  // Months in a row with every bill paid on time, counting back from this month (which counts once it's all paid).
  function billStreak(s, days, today, anytime, maxMonths) {
    const t = parts(today);
    let y = t.y, m = t.m, n = 0, early = 0, cur = null;
    const months = [];
    for (let i = 0; i < (maxMonths || 24); i++) {
      const c = billMonthCheck(y, m, s, days, today, anytime);
      if (i === 0) cur = c;
      months.push(c);
      early += c.early;
      if (c.state === "late") break;
      if (c.state === "ok") n++;
      else if (i > 0) break; // a month with nothing to count (before you started) ends it; only this month can still be open
      m--; if (m < 1) { m = 12; y--; }
    }
    return { months: n, current: cur, early, list: months };
  }
  // Take-home by month (by payday), for n months from fromY-fromM. Paydays up to today count as paid, later ones as estimates.
  function payByMonth(fromY, fromM, n, s, days, today) {
    const first = fromYMD(fromY, fromM, 1), lastF = addMonths(first, n - 1), lp = parts(lastF);
    const all = paychecksInRange(first, lastF + daysInMonth(lp.y, lp.m) - 1, s, days, today);
    const out = [];
    for (let i = 0; i < n; i++) {
      const f = addMonths(first, i), p = parts(f), l = f + daysInMonth(p.y, p.m) - 1;
      const pcs = all.filter((x) => x.payDn >= f && x.payDn <= l);
      const sum = (fn) => round2(pcs.reduce((t, x) => t + fn(x), 0));
      const net = (x) => (x.real ? x.real.net : x.ded.net); // your pay stub's numbers once you've added it
      out.push({ y: p.y, m: p.m, first: f, checks: pcs.length, net: sum(net), gross: sum((x) => (x.real ? x.real.gross : x.week.gross)), taxes: sum((x) => (x.real ? x.real.taxes : x.ded.taxes || 0)),
        worked: pcs.reduce((t, x) => t + x.week.worked, 0), paid: sum((x) => (today != null && x.payDn <= today ? net(x) : 0)),
        ahead: sum((x) => (today == null || x.payDn > today ? net(x) : 0)), paydays: pcs.map((x) => x.payDn), stubs: pcs.filter((x) => x.real).length });
    }
    return out;
  }
  // A savings goal: what's left, how full the jar is, and how much to put away each payday to reach it by its date.
  function goalPlan(g, s, today) {
    const target = round2(Math.max(0, +g.target || 0)), saved = round2(Math.max(0, +g.saved || 0)), left = round2(Math.max(0, target - saved));
    const by = g.by ? dnum(g.by) : null;
    let checks = null, per = null;
    if (by != null && today != null && by >= today && left > 0) {
      checks = paydaysBetween(today, by, s);
      per = checks > 0 ? Math.ceil((left / checks) * 100) / 100 : null;
    }
    return { target, saved, left, pct: target > 0 ? clamp(saved / target, 0, 1) : 0, done: target > 0 && saved >= target, by, late: by != null && today != null && by < today && left > 0, checks, per };
  }

  // The weekly balance check-in: due once your PTO has posted (or Jan 1 passed) since the balances were last set.
  // { post: the day PTO last posted, jan1: a Jan 1 since then } or null.
  function balCheckDue(s, today) {
    const b = s.balances || {};
    if (!b.asOf || b.checkIn === false || (s.accrual && s.accrual.autoAdd)) return null;
    const asOf = dnum(b.asOf); if (asOf == null) return null;
    const post = today - ((weekday(today) - (+s.accrual.accrualDay || 0) + 7) % 7);
    const j = fromYMD(parts(today).y, 1, 1), jan1 = j > asOf && j <= today && +s.accrual.flexYearGrant > 0 ? j : null;
    return post > asOf || jan1 ? { post, jan1 } : null;
  }
  /* ---------- accruals & projections ---------- */
  const autoAdds = (s) => !!(s && s.accrual && s.accrual.autoAdd);
  function accrualOn(dn, s) {
    const A = s.accrual;
    let flex = 0, std = 0;
    if (weekday(dn) === +A.accrualDay) { flex += +A.flexWeekly || 0; std += +A.standardWeekly || 0; }
    const p = parts(dn);
    if (p.m === 1 && p.d === 1) flex += +A.flexYearGrant || 0;
    return { flex, std };
  }
  // Balances from the day they were typed in. What you earn is added on every day when Timely adds it on its own;
  // otherwise only a forecast (When will I have, Earn, the UPT cap) counts it, from today on.
  function projectRange(from, to, s, days, today, forecast) {
    const A = s.accrual;
    const asOf = s.balances.asOf ? dnum(s.balances.asOf) : today;
    const earnFrom = autoAdds(s) ? -Infinity : forecast ? today : Infinity;
    const bal = { upt: +s.balances.upt || 0, flex: +s.balances.flex || 0, std: +s.balances.standard || 0 };
    const r = {
      from, to, shifts: 0, worked: 0, upt: 0, flex: 0, std: 0, uptUsed: 0, flexUsed: 0, stdUsed: 0,
      holidays: [], weeks: [], lost: 0, capDate: null, startBal: null, endBal: null, asOf,
    };
    const weekMap = {};
    const cap = (v, c) => (c > 0 ? Math.min(v, c) : v);
    for (let dn = Math.min(from, asOf); dn <= to; dn++) {
      if (dn === from && dn >= asOf) r.startBal = Object.assign({}, bal);
      const p = dayPlan(dn, s, days);
      const earned = p.working ? uptEarned(p.worked.total, s) : 0;
      const acc = accrualOn(dn, s);
      if (dn >= asOf) {
        // Balances typed in on a day already include the PTO that posted at 12:00 AM that day.
        const add = dn >= earnFrom, post = add && dn > asOf;
        bal.upt = bal.upt - p.upt + (add ? earned : 0);
        if (A.uptCapMin > 0 && bal.upt > A.uptCapMin) {
          r.lost += bal.upt - A.uptCapMin;
          if (r.capDate == null) r.capDate = dn;
          bal.upt = A.uptCapMin;
        }
        bal.flex = cap(bal.flex + (post ? acc.flex : 0) - p.flex, A.flexCapMin);
        bal.std = cap(bal.std + (post ? acc.std : 0) - p.std, A.standardCapMin);
      }
      if (dn >= from) {
        if (p.working) r.shifts++;
        r.worked += p.worked.total;
        r.upt += earned; r.flex += acc.flex; r.std += acc.std;
        r.uptUsed += p.upt; r.flexUsed += p.flex; r.stdUsed += p.std;
        if (p.holiday) r.holidays.push({ dn, name: p.holiday });
        const ws = weekStartOf(dn, s.payroll.weekStart);
        const w = weekMap[ws] || (weekMap[ws] = { ws, days: 0, shifts: 0, worked: 0, upt: 0, flex: 0, std: 0, grant: 0 });
        w.days++;
        if (p.working) w.shifts++;
        const pp = parts(dn);
        if (pp.m === 1 && pp.d === 1) w.grant += +A.flexYearGrant || 0;
        w.worked += p.worked.total; w.upt += earned; w.flex += acc.flex; w.std += acc.std;
        w.bal = dn >= asOf ? Object.assign({}, bal) : null;
      }
    }
    r.weeks = Object.keys(weekMap).map((k) => weekMap[k]).sort((a, b) => a.ws - b.ws);
    if (to >= asOf) r.endBal = bal;
    return r;
  }
  // Balances when a day's shift starts: everything through the day before. That day's own UPT
  // (and its weekly PTO, if it's the accrual day) isn't counted, to be safe.
  // PTO accrues at 12:00 AM on the accrual day, so that day's shift can use it. The UPT from
  // that shift only arrives after you clock out, so it isn't counted.
  function balAtShift(dn, s, days, today) {
    if (dn <= today) return null;
    const e = projectRange(today, dn - 1, s, days, today).endBal;
    if (!e) return null;
    const A = s.accrual, acc = autoAdds(s) ? accrualOn(dn, s) : { flex: 0, std: 0 }, cap = (v, c) => (c > 0 ? Math.min(v, c) : v);
    return { upt: e.upt, flex: cap(e.flex + acc.flex, A.flexCapMin), standard: cap(e.std + acc.std, A.standardCapMin) };
  }
  // Balances for planning the shift that starts on dn (today or later), and the PTO that posts at midnight during it.
  function shiftBalances(dn, s, days, today) {
    let bal;
    if (dn > today) bal = balAtShift(dn, s, days, today);
    else {
      const r = projectRange(today, today, s, days, today), b = r.startBal;
      bal = b ? { upt: b.upt, flex: b.flex, standard: b.std } : { upt: +s.balances.upt || 0, flex: +s.balances.flex || 0, standard: +s.balances.standard || 0 };
      // Today's 12:00 AM accrual, unless the balances were typed in today (they'd include it).
      const asOf = s.balances.asOf ? dnum(s.balances.asOf) : today;
      if (asOf < today && autoAdds(s)) { const acc = accrualOn(today, s); bal.flex += acc.flex; bal.standard += acc.std; }
    }
    return { bal, later: laterFor(dn, s) };
  }
  function whenHave(kind, target, s, days, today) {
    const asOf = s.balances.asOf ? dnum(s.balances.asOf) : today;
    const key = kind === "standard" ? "std" : kind;
    const startVal = { upt: +s.balances.upt || 0, flex: +s.balances.flex || 0, std: +s.balances.standard || 0 }[key];
    if (startVal >= target) return { dn: Math.max(asOf, today), already: true };
    const A = s.accrual;
    const bal = { upt: +s.balances.upt || 0, flex: +s.balances.flex || 0, std: +s.balances.standard || 0 };
    // A forecast: what you earn counts from today on (and from the balances' date when Timely adds it on its own).
    const earnFrom = autoAdds(s) ? -Infinity : today;
    for (let dn = asOf; dn <= asOf + 1100; dn++) {
      const p = dayPlan(dn, s, days), add = dn >= earnFrom;
      const acc = add && dn > asOf ? accrualOn(dn, s) : { flex: 0, std: 0 };
      bal.upt = Math.min(bal.upt - p.upt + (add && p.working ? uptEarned(p.worked.total, s) : 0), A.uptCapMin > 0 ? A.uptCapMin : Infinity);
      bal.flex += acc.flex - p.flex;
      bal.std += acc.std - p.std;
      if (bal[key] >= target) return { dn, already: false };
    }
    return null;
  }

  /* ---------- leave planner (from v5, kept rules) ---------- */
  // Safeguards (o.keep): minutes of each balance the planner never uses.
  function keepOf(o) {
    const k = (o && o.keep) || {}, v = (x) => Math.max(0, Math.round(+x || 0));
    return { upt: v(k.upt), flex: v(k.flex), standard: v(k.standard) };
  }
  // PTO you can use with `k` held back. PTO that posts at midnight can only cover time after midnight,
  // so the safeguard comes out of it first and what you have now stays free for any time.
  function holdBack(now, later, k) {
    now = Math.max(0, +now || 0); later = Math.max(0, +later || 0);
    const avail = Math.max(0, now + later - k), n = Math.min(now, avail);
    return { now: n, later: Math.min(later, avail - n) };
  }
  function splitPaid(paid, b, protect, order) {
    let flex = 0, standard = 0;
    const flexFirst = protect === "standard" || (protect !== "flex" && order !== "standard_first");
    if (flexFirst) { flex = Math.min(b.flex, paid); standard = paid - flex; }
    else { standard = Math.min(b.standard, paid); flex = paid - standard; }
    if (flex > b.flex || standard > b.standard || flex < 0 || standard < 0) return null;
    return { flex, standard };
  }
  function planCoverage(required, b, protect, order, block) {
    required = Math.max(0, Math.round(required));
    block = block || 15;
    // A balance below zero (more leave planned than saved) has nothing to give: count it as 0.
    b = { upt: Math.max(0, +b.upt || 0), flex: Math.max(0, +b.flex || 0), standard: Math.max(0, +b.standard || 0) };
    let best = null, bestScore = null;
    for (let paid = 0; paid <= Math.min(required, b.flex + b.standard); paid++) {
      const upt = roundUpBlock(required - paid, block);
      if (upt > b.upt) continue;
      const split = splitPaid(paid, b, protect, order);
      if (!split) continue;
      const total = paid + upt, over = Math.max(0, total - required);
      let score;
      if (protect === "flex") score = [split.flex, upt, over, split.standard];
      else if (protect === "standard") score = [split.standard, upt, over, split.flex];
      else score = [upt, over, paid];
      let better = !bestScore;
      if (!better) {
        for (let i = 0; i < score.length; i++) {
          if (score[i] !== bestScore[i]) { better = score[i] < bestScore[i]; break; }
        }
      }
      if (better) { best = { required, upt, flex: split.flex, standard: split.standard, total, over }; bestScore = score; }
    }
    return best;
  }
  // Like planCoverage, but some PTO (`later`) only posts partway through the shift (at midnight),
  // so it can cover at most `after` minutes: the part of the absence after it posts.
  function planCoverageLater(required, b, later, after, protect, order, block) {
    const lt = later ? later.flex + later.standard : 0;
    if (!lt || after <= 0) { const p = planCoverage(required, b, protect, order, block); if (p) p.later = { flex: 0, standard: 0 }; return p; }
    // The usual plan with everything, if the part it needs from the later PTO fits after midnight.
    const p = planCoverage(required, { upt: b.upt, flex: b.flex + later.flex, standard: b.standard + later.standard }, protect, order, block);
    if (p) {
      const lf = Math.max(0, p.flex - b.flex), ls = Math.max(0, p.standard - b.standard);
      if (lf + ls <= after) { p.later = { flex: lf, standard: ls }; return p; }
    }
    // Otherwise the later PTO covers the after-midnight part first, and what you have now covers the rest.
    const useL = Math.min(after, Math.max(0, Math.round(required)), lt);
    const sp = splitPaid(useL, later, protect, order) || { flex: Math.min(useL, later.flex), standard: useL - Math.min(useL, later.flex) };
    const rest = planCoverage(required - useL, b, protect, order, block);
    if (!rest) return null;
    return { required, upt: rest.upt, flex: rest.flex + sp.flex, standard: rest.standard + sp.standard, total: rest.total + useL, over: rest.over, later: { flex: sp.flex, standard: sp.standard } };
  }
  // What to put in for a leave plan: time slots per kind, in order.
  function leaveSlots(r, block, so) {
    const pl = r.ok ? r.plan : r.earliestPlan;
    const t = r.ok ? r.target : r.earliest;
    return placeSlots(pl, t, r.shift.end, null, block, so);
  }
  // Lay a plan's minutes over [t, end] (skipping `gap`, e.g. lunch). UPT is entered in 15-minute
  // blocks on the clock (2:00, 2:15…), so it goes in one stretch that starts and ends on a quarter
  // hour where possible. `so.uptFirst` (the default) puts that stretch right after you leave, with PTO
  // filling any odd minutes before it and the rest after; otherwise PTO goes first and UPT last.
  // `so.order` sets which paid time comes first. PTO that posts at midnight only goes after midnight.
  function placeSlots(pl, t, end, gap, block, so) {
    if (!pl || t >= end || !(pl.upt + pl.flex + pl.standard)) return [];
    block = block || 15;
    const L = pl.later || { flex: 0, standard: 0 };
    // The window as pieces of clock time, without the gap.
    const parts = gap && gap[1] > t && gap[0] < end
      ? [[t, Math.max(t, gap[0])], [Math.min(end, gap[1]), end]].filter((x) => x[1] > x[0])
      : [[t, end]];
    const W = parts.reduce((n, x) => n + x[1] - x[0], 0);
    const pto = Math.min(W, pl.flex + pl.standard);
    const u = Math.max(0, Math.min(pl.upt, W - pto));
    // Clock time `off` minutes into the window (`atEnd`: the end of a stretch, not the start of the next).
    const clock = (off, atEnd) => {
      for (const [a, b] of parts) { const len = b - a; if (off < len || (atEnd && off === len)) return a + off; off -= len; }
      return end;
    };
    // Lay [kind, minutes] in order from `off`, splitting at the gap.
    const lay = (out, off, list) => {
      list.forEach(([k, m]) => {
        while (m > 0) {
          const a = clock(off, false);
          const pi = parts.findIndex((x) => a >= x[0] && a < x[1]);
          const n = Math.min(m, parts[pi][1] - a);
          const last = out[out.length - 1];
          if (last && last.kind === k && last.to === a) last.to = a + n; else out.push({ kind: k, from: a, to: a + n });
          off += n; m -= n;
        }
      });
      return off;
    };
    const nowF = pl.flex - L.flex, nowS = pl.standard - L.standard;
    // Your order (Leave planner → Options → Order). Each kind stays in one piece when it can; if midnight
    // PTO can't wait at the end of its kind, the PTO you have now goes first and midnight PTO last.
    const uptFirst = !so || so.uptFirst !== false;
    const pk = so && so.order === "standard_first" ? ["standard", "flex"] : ["flex", "standard"];
    const have0 = { flex: nowF, standard: nowS, lflex: L.flex, lstandard: L.standard };
    const seqs = [[pk[0], "l" + pk[0], pk[1], "l" + pk[1]], [pk[0], pk[1], "l" + pk[0], "l" + pk[1]]];
    let best = null;
    for (const seq of seqs) {
      for (let i = 0; i <= pto; i++) {
        // PTO minutes before the UPT stretch: as few as possible when UPT goes first, all of it when it goes last.
        let need = uptFirst ? i : pto - i;
        const left = Object.assign({}, have0), front = [];
        seq.forEach((v) => { const n = Math.min(left[v], need); if (n > 0) { front.push([v.replace(/^l/, ""), n]); need -= n; left[v] -= n; } });
        const back = seq.map((v) => [v.replace(/^l/, ""), left[v]]).filter((x) => x[1] > 0);
        const out = [];
        let off = lay(out, 0, front);
        const us = clock(off, false), ue = clock(off + u, true);
        if (u > 0) { const n0 = out.length; off = lay(out, off, [["upt", u]]); out[n0].charged = pl.upt; }
        lay(out, off, back);
        // Midnight PTO has to be after midnight: every midnight-PTO minute must land after DAY
        // (it fills the last PTO minutes of its kind).
        let okLater = true;
        if (L.flex + L.standard) {
          let lfx = L.flex, lsx = L.standard;
          for (let j = out.length - 1; j >= 0; j--) {
            const x = out[j];
            if (x.kind === "upt") continue;
            const isL = x.kind === "flex" ? lfx : lsx;
            if (!isL) continue;
            const take = Math.min(isL, x.to - x.from);
            if (x.to - take < DAY) okLater = false;
            if (x.kind === "flex") lfx -= take; else lsx -= take;
          }
        }
        const aligned = !u ? 2 : (us % block === 0) + (ue % block === 0);
        const score = (okLater ? 4 : 0) + aligned;
        if (!best || score > best.score) best = { score, out };
        if (score === 6) break;
      }
      if (best.score === 6) break;
    }
    return best.out;
  }
  // Calling off a whole shift: its paid hours (lunch isn't paid), with the PTO that posts at
  // midnight only covering the part after midnight.
  function callOffPlan(o) {
    const block = o.block || 15;
    const start = parseTime(o.start);
    let end = normalizeAfter(parseTime(o.end), start + 1);
    if (o.met) end += o.metMin || 60;
    const ls = normalizeAfter(parseTime(o.lunchStart), start);
    const le = Math.min(end, ls + (o.lunchMin == null ? 30 : o.lunchMin));
    const need = end - start - Math.max(0, le - ls);
    const pos = (v) => Math.max(0, +v || 0);
    const K = keepOf(o);
    const fl = holdBack(o.use.flex ? o.bal.flex : 0, o.use.flex && o.later ? o.later.flex : 0, K.flex);
    const st = holdBack(o.use.standard ? o.bal.standard : 0, o.use.standard && o.later ? o.later.standard : 0, K.standard);
    const b = { upt: o.use.upt ? Math.floor(Math.max(0, pos(o.bal.upt) - K.upt) / block) * block : 0, flex: fl.now, standard: st.now };
    const L = o.later ? { flex: fl.later, standard: st.later } : null;
    const at = o.later && o.later.at != null ? o.later.at : DAY;
    const after = Math.max(0, end - Math.max(start, at)) - overlap(Math.max(start, at), end, ls, le);
    const plan = planCoverageLater(need, b, L, after, o.protect, o.order, block);
    const have = b.upt + b.flex + b.standard + (L ? Math.min(L.flex + L.standard, after) : 0);
    return { ok: !!plan, need, plan, short: plan ? 0 : Math.max(0, need - have), shift: { start, end, ls, le }, slots: plan ? placeSlots(plan, start, end, [ls, le], block, { uptFirst: o.uptFirst, order: o.order }) : [] };
  }
  // PTO that posts at midnight during an overnight shift that starts on dn (the next day's accrual).
  // None when Timely doesn't add what you earn on its own.
  function laterFor(dn, s) {
    if (!autoAdds(s)) return null;
    const a = parseTime(s.schedule.start), b = parseTime(s.schedule.end);
    if (a == null || b == null || b > a) return null;
    const acc = accrualOn(dn + 1, s);
    return acc.flex + acc.std > 0 ? { flex: acc.flex, standard: acc.std, at: DAY, dn: dn + 1 } : null;
  }
  function leavePlan(o) {
    const block = o.block || 15;
    const start = parseTime(o.start);
    let end = normalizeAfter(parseTime(o.end), start + 1);
    if (o.met) end += o.metMin || 60;
    const ls = normalizeAfter(parseTime(o.lunchStart), start);
    const le = ls + (o.lunchMin == null ? 30 : o.lunchMin);
    const rawUpt = o.use.upt ? o.bal.upt : 0;
    const gr = o.grace ? o.eosGrace || 0 : 0;
    const req = (t) => (t >= end ? 0 : gr && t >= end - gr ? 0 : end - t);
    // Safeguards are held back from everything below; `step` (15 = quarter hours) is how the earliest time is picked.
    const K = keepOf(o), step = Math.max(1, Math.round(+o.step || 1)), so = { uptFirst: o.uptFirst, order: o.order };
    const fl = holdBack(o.use.flex ? o.bal.flex : 0, o.use.flex && o.later ? o.later.flex : 0, K.flex);
    const st = holdBack(o.use.standard ? o.bal.standard : 0, o.use.standard && o.later ? o.later.standard : 0, K.standard);
    const workedTo = (t) => {
      const z = Math.min(t, end);
      return Math.max(0, z - start - overlap(start, z, ls, le));
    };
    // UPT earned for the hours worked before you leave is added when you clock out, the same time
    // the missed time is charged, so it counts toward this shift (unless o.sameShiftUpt === false).
    const capU = o.s && +o.s.accrual.uptCapMin > 0 ? +o.s.accrual.uptCapMin : Infinity;
    const earnAt = (t) => (o.use.upt && o.sameShiftUpt !== false ? uptEarned(workedTo(t), o.s) : 0);
    const bAt = (t) => {
      const u = Math.max(rawUpt, Math.min(capU, rawUpt + earnAt(t)));
      return { upt: Math.floor(Math.max(0, u - K.upt) / block) * block, rawUpt, earned: u - rawUpt, flex: fl.now, standard: st.now };
    };
    const b = bAt(start);
    const cap = b.upt + b.flex + b.standard;
    const L = o.later ? { flex: fl.later, standard: st.later, at: o.later.at == null ? DAY : o.later.at } : null;
    const lTot = L ? L.flex + L.standard : 0;
    const afterAt = (t) => (lTot ? Math.max(0, end - Math.max(t, L.at)) : 0);
    const cover0 = (t) => { const R = req(t); return R ? planCoverageLater(R, bAt(t), L, afterAt(t), o.protect, o.order, block) : { upt: 0, flex: 0, standard: 0, total: 0, over: 0, later: { flex: 0, standard: 0 } }; };
    // UPT is entered on quarter hours. If the PTO can't be arranged so the UPT stretch lines up
    // (e.g. PTO that only posts at midnight), the UPT entry has to round out to the quarter hours
    // around it, and that's what it costs. Not enough UPT for that → this time doesn't work.
    const cover = (t) => {
      const p = cover0(t);
      if (!p || !p.upt) return p;
      const sl = placeSlots(p, t, end, null, block, so);
      const ch = sl.filter((x) => x.kind === "upt").reduce((n, x) => n + Math.ceil(x.to / block) * block - Math.floor(x.from / block) * block, 0);
      if (ch <= p.upt) return p;
      if (ch > bAt(t).upt) return null;
      return Object.assign({}, p, { upt: ch, total: p.total + ch - p.upt, over: p.over + ch - p.upt });
    };
    const capEnd = bAt(end), most = capEnd.upt + capEnd.flex + capEnd.standard + lTot;
    // Lunch safety: you're already clocked out for lunch, so you can't clock out partway through it.
    // If the earliest time lands after lunch starts and up to lunch end, clock back in and leave
    // a buffer (15 min) after lunch ends. Leaving right at lunch start is fine.
    const buf = o.lunchBuffer == null ? 15 : o.lunchBuffer;
    const up = (t, s) => (s > 1 ? Math.ceil(t / s) * s : t);
    const safeAfterLunch = Math.min(up(le + buf, step), end);
    // Earliest time that can be covered (later times only need less and earn more, so the first one wins).
    // With a step (15 = quarter hours) only times on it count, plus the end-of-shift grace window and the end.
    const findEarliest = (s) => {
      let e = end, safe = null;
      for (let t = Math.max(start, end - most - gr); t <= end; t++) {
        if (s > 1 && t % s && t !== end && !(gr && t === end - gr)) continue;
        if (cover(t)) { e = t; break; }
      }
      if (e > ls && e <= le) { safe = { from: e, to: Math.min(up(le + buf, s), end) }; e = safe.to; }
      return { e, safe };
    };
    const first = findEarliest(step), earliest = first.e, lunchSafe = first.safe;
    const exactEarliest = step > 1 ? findEarliest(1).e : earliest;
    const base = { shift: { start, end, ls, le }, b, cap: cap + lTot, later: lTot ? L : null, earliest, exactEarliest, step, keep: K, lunchSafe: o.mode === "desired" ? null : lunchSafe };
    let target = earliest;
    if (o.mode === "desired") {
      const raw = parseTime(o.desired);
      if (raw == null) return Object.assign(base, { error: "time" });
      target = normalizeAfter(raw, start);
      if (target > end + (gr || 0)) return Object.assign(base, { outside: true, target });
    }
    const required = req(target);
    const plan = cover(target);
    // Balances as they'd be when you clock out at this time (with the UPT earned before you leave).
    const bt = bAt(Math.min(target, end));
    base.b = bt; base.cap = bt.upt + bt.flex + bt.standard + lTot; base.sameShiftUpt = bt.earned;
    const res = Object.assign(base, {
      target, required, plan, ok: !!plan,
      inGrace: required === 0 && target < end,
      beforeLunch: target <= ls && required > 0,
      duringLunch: o.mode === "desired" && target > ls && target <= le ? safeAfterLunch : null,
      // Short by: what's needed minus what you'd have at that time (with the UPT earned before you leave).
      short: plan ? 0 : Math.max(0, required - (bt.upt + bt.flex + bt.standard) - Math.min(lTot, afterAt(target))),
    });
    const leaveAt = res.ok ? target : earliest;
    res.leaveAt = leaveAt;
    res.worked = workedTo(leaveAt);
    res.fullWorked = workedTo(end);
    res.earned = uptEarned(res.worked, o.s);
    res.fullEarned = uptEarned(res.fullWorked, o.s);
    if (!res.ok) res.earliestPlan = cover(earliest);
    res.slots = leaveSlots(res, block, so);
    return res;
  }

  /* ---------- attendance check (punches) ---------- */
  function attendance(o) {
    const block = o.block || 15;
    const start = parseTime(o.start);
    let end = normalizeAfter(parseTime(o.end), start + 1);
    if (o.met) end += o.metMin || 60;
    const ls = normalizeAfter(parseTime(o.lunchStart), start);
    const le = ls + (o.lunchMin == null ? 30 : o.lunchMin);
    const g = o.grace;
    let ain = normalizeAfter(parseTime(o.in), start - 720);
    if (ain > start + 720) ain -= DAY;
    ain = Math.min(ain, end);
    let aout = clamp(normalizeAfter(parseTime(o.out), start), start, end + 240);
    let sos = 0, lunch = 0, eos = 0, lo = null, li = null;
    const gaps = []; // the stretches that are charged, for the timeline bar
    if (ain > start && !(g && ain <= start + o.sosGrace)) { sos = ain - start; gaps.push([start, ain]); }
    if (o.tookLunch && o.lunchOut && o.lunchIn) {
      lo = normalizeAfter(parseTime(o.lunchOut), start);
      li = normalizeAfter(parseTime(o.lunchIn), lo);
      if (lo < ls && !(g && lo >= ls - o.lunchGrace)) { lunch += ls - lo; gaps.push([lo, ls]); }
      if (li > le && !(g && li <= le + o.lunchGrace)) { lunch += li - le; gaps.push([le, li]); }
    }
    if (aout < end && !(g && aout >= end - o.eosGrace)) { eos = end - aout; gaps.push([aout, end]); }
    const off = lo != null ? overlap(ain, aout, lo, li) : 0;
    const worked = Math.max(0, aout - ain - off);
    const total = sos + lunch + eos;
    return {
      start, end, ain, aout, ls, le, lo, li, gaps, sos, lunch, eos, total, charge: roundUpBlock(total, block),
      worked, earned: uptEarned(worked, o.s), ot: Math.max(0, worked - (o.otAfter || 600)),
      early: Math.max(0, start - ain), late: Math.max(0, aout - end),
    };
  }

  /* ---------- swap / cover rules ---------- */
  function isHve(dn, s) {
    return (s.hve || []).some((r) => {
      const a = dnum(r.from), b = dnum(r.to);
      return a != null && b != null && dn >= a && dn <= b;
    });
  }
  function changeEvents(s, days) {
    return Object.keys(days || {}).filter((k) => days[k] && days[k].event).map((k) => {
      const dn = dnum(k);
      return { dn, type: days[k].event, weekend: weekday(dn) === 0 || weekday(dn) === 6, ws: weekStartOf(dn, s.payroll.weekStart) };
    });
  }
  // Longest run of work days that includes any of `around`, with some days switched on or off.
  function runWith(s, days, flip, around) {
    const works = (dn) => (dn in flip ? flip[dn] : dayPlan(dn, s, days).working);
    let best = 0;
    around.forEach((dn) => {
      if (!works(dn)) return;
      let a = dn, b = dn;
      while (a > dn - 14 && works(a - 1)) a--;
      while (b < dn + 14 && works(b + 1)) b++;
      best = Math.max(best, b - a + 1);
    });
    return best;
  }
  // Which days in the same Sun–Sat week this shift could be swapped with, and why the others can't.
  // A work day swaps to a day off (you work that day instead); a day off swaps with a work day (you drop that one).
  function swapOptions(shiftDn, startMin, nowMs, s, days) {
    const ws = weekStartOf(shiftDn, s.payroll.weekStart);
    const mine = dayPlan(shiftDn, s, days);
    const giving = mine.working;
    const maxRun = +s.schedule.maxConsecutive || 6;
    const defStart = parseTime(s.schedule.start) || 0;
    const out = [];
    for (let dn = ws; dn < ws + 7; dn++) {
      if (dn === shiftDn) continue;
      const p = dayPlan(dn, s, days);
      if (p.working === giving) continue; // need the opposite kind of day
      const st = p.working && p.shift ? p.shift.start : defStart;
      const hve = isHve(dn, s);
      const minH = hve ? 96 : 24;
      const startMs = localMs(dn, st);
      let why = "";
      if (nowMs > startMs - minH * 36e5) why = startMs <= nowMs ? "already passed" : `less than ${minH} hours away`;
      else if (nowMs < startMs - (hve ? 14 : 28) * MS_DAY) why = "too far ahead";
      else if (p.type === "pto" || p.type === "upt" || p.type === "callout") why = "time off is already set that day";
      else {
        const flip = {}; flip[shiftDn] = !giving; flip[dn] = giving;
        const run = runWith(s, days, flip, [shiftDn, dn]);
        if (run > maxRun) why = `would make ${run} work days in a row (max ${maxRun})`;
      }
      out.push({ dn, ok: !why, why });
    }
    return { giving, options: out, ok: out.some((o) => o.ok) };
  }
  function changeCheck(kind, shiftDn, startMin, nowMs, s, days) {
    const startMs = localMs(shiftDn, startMin);
    const hve = isHve(shiftDn, s);
    const wd = weekday(shiftDn);
    const weekend = wd === 0 || wd === 6;
    const ws = weekStartOf(shiftDn, s.payroll.weekStart);
    const checks = [];
    let deadline, opens;
    if (kind === "swap") {
      const minH = hve ? 96 : 24, maxDays = hve ? 14 : 28;
      deadline = startMs - minH * 36e5;
      opens = startMs - maxDays * MS_DAY;
      checks.push({ ok: nowMs <= deadline, label: `At least ${minH} hours before the shift`, deadline });
      checks.push({ ok: nowMs >= opens, label: `Within the next ${maxDays / 7} weeks`, opens });
      const so = swapOptions(shiftDn, startMin, nowMs, s, days);
      const wk = `${fmtDate(ws, { noWeekday: true })} – ${fmtDate(ws + 6, { noWeekday: true })}`;
      const dd = (n) => `${WEEKDAYS[weekday(n)]} ${fmtDate(n, { noWeekday: true })}`;
      const good = so.options.filter((o) => o.ok).map((o) => dd(o.dn));
      const bad = so.options.filter((o) => !o.ok).map((o) => `${dd(o.dn)} (${o.why})`);
      checks.push({
        ok: so.ok, swapWith: true,
        label: so.giving ? `A day off this week (${wk}) to move the shift to` : `A shift this week (${wk}) to trade for this day`,
        detail: so.options.length ? (good.length ? `Can swap with: ${good.join(" · ")}` : `No day works: ${bad.join(" · ")}`) : so.giving ? "You have no days off left this week." : "You have no shifts this week to trade.",
      });
    } else {
      if (!dayPlan(shiftDn, s, days).working) checks.push({ ok: false, label: "You're scheduled to work this day", detail: "You can only post a shift you're working." });
      deadline = startMs - 60 * 36e5;
      opens = startMs - 14 * MS_DAY;
      checks.push({ ok: nowMs >= opens, label: "No more than 2 weeks before the shift", opens });
      checks.push({ ok: nowMs <= deadline, label: "At least 60 hours before the shift", deadline });
    }
    const events = changeEvents(s, days).filter((e) => e.dn !== shiftDn);
    const same = events.filter((e) => e.ws === ws);
    checks.push({
      ok: same.length === 0,
      label: "Only 1 schedule change per week (a swap OR a cover)",
      detail: same.length ? `Already used: ${same[0].type} on ${fmtDate(same[0].dn)}` : "None used this week yet",
    });
    if (weekend) {
      const hits = events.filter((e) => e.weekend && e.type === kind && (kind === "swap" ? ws - e.ws >= 0 && ws - e.ws < 21 : Math.abs(ws - e.ws) < 21));
      checks.push({
        ok: hits.length === 0,
        label: kind === "swap" ? "Weekend swap: not within 3 weeks of your last weekend swap" : "Weekend cover: once every 3 weeks",
        detail: hits.length ? `Last weekend ${kind}: ${fmtDate(hits[0].dn)} → opens again the week of ${fmtDate(hits[0].ws + 21, { noWeekday: true })}` : "",
      });
    }
    return { kind, ok: checks.every((c) => c.ok), checks, deadline, opens, hve, weekend, startMs };
  }

  /* ---------- text parsing (for Ask TimeBank) ---------- */
  const MONTH_RE = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  const monthIndex = (w) => ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(w.slice(0, 3)) + 1;
  function findDates(text, today) {
    const t = String(text).toLowerCase();
    const found = [];
    const used = [];
    const free = (a, b) => used.every(([x, y]) => b <= x || a >= y);
    const take = (re, fn) => {
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const a = m.index, b = a + m[0].length;
        if (!free(a, b)) continue;
        const r = fn(m);
        if (r) { used.push([a, b]); found.push(Object.assign({ idx: a }, r)); }
      }
    };
    const fixY = (y) => (y < 100 ? 2000 + y : y);
    take(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (m) => ({ y: +m[1], m: +m[2], d: +m[3], hasYear: true }));
    take(new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, "g"), (m) => ({ y: m[3] ? +m[3] : null, m: monthIndex(m[1]), d: +m[2], hasYear: !!m[3] }));
    take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\b(?:,?\\s+(\\d{4}))?`, "g"), (m) => ({ y: m[3] ? +m[3] : null, m: monthIndex(m[2]), d: +m[1], hasYear: !!m[3] }));
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g, (m) => ({ y: m[3] ? fixY(+m[3]) : null, m: +m[1], d: +m[2], hasYear: !!m[3] }));
    take(/\b(today|tonight|tomorrow|yesterday)\b/g, (m) => ({ dn: today + { today: 0, tonight: 0, tomorrow: 1, yesterday: -1 }[m[1]] }));
    take(/\b(?:(next|this)\s+)?(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/g, (m) => {
      const wd = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2].slice(0, 3));
      let off = (wd - weekday(today) + 7) % 7;
      if (m[1] === "next" && off === 0) off = 7;
      return { dn: today + off, wd: true };
    });
    take(/\b(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/g, (m) => {
      const p = parts(today);
      let dn = fromYMD(p.y, p.m, +m[1]);
      if (dn < today) dn = addMonths(fromYMD(p.y, p.m, 1), 1) + (+m[1] - 1);
      return { dn };
    });
    found.sort((a, b) => a.idx - b.idx);
    const keep = found.filter((f) => !f.wd || !found.some((g) => !g.wd && Math.abs(g.idx - f.idx) < 16));
    found.length = 0;
    keep.forEach((f) => found.push(f));
    const out = [];
    const items = [];
    const ty = parts(today).y;
    found.forEach((f) => {
      let dn = f.dn;
      if (dn == null) {
        if (f.m < 1 || f.m > 12 || f.d < 1 || f.d > daysInMonth(f.y || ty, f.m)) return;
        dn = fromYMD(f.y || ty, f.m, f.d);
        // A date without a year that already passed this year means next year ("Jan 5" asked in December).
        if (!f.hasYear && (dn < today - 60 || (out.length && dn < out[out.length - 1] && dn < today))) dn = fromYMD((f.y || ty) + 1, f.m, f.d);
      }
      out.push(dn);
      items.push({ idx: f.idx, dn });
    });
    return { dates: out, items, raw: found };
  }
  function findTimes(text) {
    const t = String(text).toLowerCase();
    const out = [];
    let m;
    const re = /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|am|pm|a|p)\b|\b(\d{1,2}):(\d{2})\b|\b(midnight|noon)\b/g;
    while ((m = re.exec(t))) {
      if (m[6]) { out.push({ min: m[6] === "noon" ? 720 : 0, ampm: true }); continue; }
      if (m[3]) {
        let h = +m[1] % 12;
        if (m[3][0] === "p") h += 12;
        const mm = m[2] ? +m[2] : 0;
        if (+m[1] <= 12 && mm < 60) out.push({ min: h * 60 + mm, ampm: true });
        continue;
      }
      if (+m[4] <= 23 && +m[5] < 60) out.push({ min: +m[4] * 60 + +m[5], ampm: +m[4] > 12 || +m[4] === 0 });
    }
    return out;
  }
  // 12.19: an event from a chat message, like "dinner Friday 7pm" or "Movie night tomorrow at 8": a name, a day and
  // maybe a time. A time with no AM or PM is in the evening for 1 to 7 (or for a dinner, a party, tonight…).
  // found: false when the message names no day or time (then it's today, at the next hour).
  function eventFromText(text, today, now) {
    const raw = String(text || "").replace(/\s+/g, " ").trim(), lc = raw.toLowerCase();
    const fd = findDates(raw, today), tm = findTimes(raw);
    let dn = fd.dates.length ? fd.dates[0] : null, min = tm.length ? tm[0].min : null, ampm = tm.length ? tm[0].ampm : true;
    if (min == null) {
      const m = /\bat (\d{1,2})(?:\s*o['’]?clock)?\b(?!\s*(?::|%|\$|days?\b|weeks?\b|months?\b|hours?\b|hrs?\b|mins?\b|minutes?\b|people\b|of\b))/.exec(lc);
      if (m && +m[1] >= 1 && +m[1] <= 12) { min = (+m[1] % 12) * 60; ampm = false; }
    }
    if (min != null && !ampm && min >= 60 && min < 720) {
      const eve = /\b(tonight|night|evening|dinner|supper|party|drinks|movie|game)\b/.test(lc);
      if (min < 8 * 60 || eve) min += 720;
    }
    if (dn == null) dn = min != null && localMs(today, min) <= (now || 0) ? today + 1 : today;
    let title = raw
      .replace(/(^|\s)@[A-Za-z0-9_.-]{3,20}/g, " ")
      .replace(/\b(?:on\s+)?(?:(?:this|next)\s+)?(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?\b/gi, " ")
      .replace(/\b(?:today|tonight|tomorrow|tmrw|tmr)\b/gi, " ")
      .replace(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(?:${MONTH_RE})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`, "gi"), " ")
      .replace(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH_RE})\\b(?:,?\\s+\\d{4})?`, "gi"), " ")
      .replace(/\b(?:on\s+)?\d{4}-\d{1,2}-\d{1,2}\b/g, " ")
      .replace(/\b(?:on\s+)?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, " ")
      .replace(/\b(?:on\s+)?the\s+\d{1,2}(?:st|nd|rd|th)\b/gi, " ")
      .replace(/(?:\b(?:at|from|around|by)\s+|@\s*)?\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|am|pm)(?=\W|$)/gi, " ")
      .replace(/(?:\b(?:at|from|around|by)\s+)?\b\d{1,2}:\d{2}\b/gi, " ")
      .replace(/\b(?:at\s+)?(?:noon|midnight)\b/gi, " ")
      .replace(/\bat \d{1,2}(?:\s*o['’]?clock)?\b/gi, " ")
      .replace(/\s+/g, " ").trim()
      .replace(/^(?:hey|hi|yo|ok|okay|so|and|also)[,!]?\s+/i, "")
      .replace(/^(?:let['’]?s|we should|should we|wanna|want to|do you want to|you want to|how about|what about|maybe|reminder:?|don['’]?t forget:?|remember:?)\s+(?:do\s+|have\s+|get\s+|grab\s+|go\s+(?:to\s+|for\s+)?)?/i, "");
    for (;;) {
      const t2 = title.replace(/^[\s,;:!?.…–—-]+/, "").replace(/(?:[\s,;:!?.…–—-]+|\s+(?:at|on|for|this|next|around|by|from|and|the|to|is|it['’]s|its)\s*)$/i, "");
      if (t2 === title) break;
      title = t2;
    }
    title = title.replace(/\s+([?!.,])/g, "$1").trim();
    if (title.length < 2) title = raw.replace(/[?!.]+$/, "");
    title = (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, MAX_EV_TITLE).trim() || "Event";
    const out = { title, date: dstr(dn), allDay: false, found: fd.dates.length > 0 || min != null };
    if (min != null) { out.start = timeStr(min); out.endTime = min + 60 < 1440 ? timeStr(min + 60) : ""; }
    else if (fd.dates.length && !/\btonight\b/.test(lc)) out.allDay = true;
    return out;
  }
  function findDuration(text) {
    const t = String(text).toLowerCase();
    const m = /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b(?:\s*(?:and\s*)?(\d+)\s*(?:m|min|mins|minutes)\b)?/.exec(t);
    if (m) return Math.round(+m[1] * 60) + (m[2] ? +m[2] : 0);
    const n = /(\d+)\s*(?:m|min|mins|minutes)\b/.exec(t);
    return n ? +n[1] : null;
  }

  /* ---------- heads-up notifications ---------- */
  // Before each shift in the next 2 weeks (p.lead minutes early, with a warning when UPT will be under p.lowUpt
  // minutes) and on the next 2 paydays at 9 AM. p.off lists kinds that are turned off. Times are this device's clock.
  function headsUps(s, days, today, now, p) {
    p = p || {};
    const off = p.off || [], lead = +p.lead || 60, out = [];
    if (!off.includes("shift")) {
      for (let dn = today; dn <= today + 14; dn++) {
        const pl = dayPlan(dn, s, days);
        if (!pl.working || !pl.shift) continue;
        const at = localMs(dn, pl.shift.start - lead);
        if (at < now - 60e3) continue;
        let low = "";
        if (+p.lowUpt > 0) { try { const sb = shiftBalances(dn, s, days, today), b = sb && (sb.bal || sb); if (b && Number.isFinite(+b.upt) && b.upt < +p.lowUpt) low = ` ⚠️ UPT is low: ${fmtDur(Math.max(0, Math.round(b.upt)))}.`; } catch (_) { /* no balances yet */ } }
        const when = lead >= 60 ? `${lead / 60} hour${lead === 60 ? "" : "s"}` : `${lead} minutes`;
        out.push({ id: "sh" + dstr(dn).replace(/-/g, "") + lead, at, kind: "shift", title: "🕒 Shift soon",
          text: `Your ${pl.type === "met" || pl.type === "metot" ? "MET " : ""}shift starts at ${fmtClock(pl.shift.start)} (in ${when}).${low}` });
      }
    }
    if (!off.includes("pay") && +((s.pay || {}).base) > 0) {
      let ws = nextPaycheckWeek(today, s);
      for (let i = 0; i < 2; i++, ws += 7) {
        const pc = paycheck(ws, s, days, today), at = localMs(pc.payDn, 9 * 60);
        if (at < now - 60e3) continue;
        out.push({ id: "pay" + dstr(pc.payDn).replace(/-/g, ""), at, kind: "pay", title: "💵 Payday",
          text: p.payAmt ? `It's payday! Your estimate: ${money(pc.ded.net)} take-home.` : "It's payday! Open Timely to see your check." });
      }
    }
    return out;
  }

  // 12.20: your shifts from yesterday to two weeks out, as [start, end] times, for "Quiet during shifts". Only the
  // times go to the server, nothing about pay.
  function workWindows(s, days, today, now) {
    const out = [];
    for (let dn = today - 1; dn <= today + 14 && out.length < 20; dn++) {
      const pl = dayPlan(dn, s, days);
      if (!pl.working || !pl.shift) continue;
      const a = localMs(dn, pl.shift.start), b = localMs(dn, pl.shift.end);
      if (b > now && b > a) out.push([a, b]);
    }
    return out;
  }
  // 12.20: "Private alerts" keeps amounts off the lock screen: "$1,200.00" shows as "$•••".
  function hideAmounts(t) {
    return String(t == null ? "" : t).replace(/\$\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?/g, "$$•••").replace(/\b\d[\d,]*(?:\.\d+)?\s?(dollars?|bucks)\b/gi, "••• $1");
  }

  /* ---------- two devices: combining changes ---------- */
  // Each device remembers a fingerprint of every setting (and calendar day, and each bill, reminder, goal...) as
  // the server last had it. When both devices changed the data, whatever only one side changed is kept from that
  // side; when both changed the very same thing, the device doing the combining (the one just used) wins.
  function stableStr(v) {
    if (Array.isArray(v)) return "[" + v.map(stableStr).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + stableStr(v[k])).join(",") + "}";
    return v === undefined ? "null" : JSON.stringify(v);
  }
  function hashOf(v) { const str = stableStr(v); let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ":" + str.length; }
  const NONE = hashOf(undefined);
  const idList = (v) => Array.isArray(v) && v.every((x) => x && typeof x === "object" && (typeof x.id === "string" || typeof x.id === "number"));
  const plainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  function syncBase(pack, updated) {
    const b = { updated: updated || 0, s: {}, d: {}, a: {}, o: {} };
    const S = (pack && pack.S) || {}, D = (pack && pack.DAYS) || {};
    Object.keys(S).forEach((k) => {
      b.s[k] = hashOf(S[k]);
      if (idList(S[k]) && S[k].length) { b.a[k] = {}; S[k].forEach((x) => { b.a[k][String(x.id)] = hashOf(x); }); }
      else if (plainObj(S[k])) { b.o[k] = {}; Object.keys(S[k]).forEach((j) => { b.o[k][j] = hashOf(S[k][j]); }); }
    });
    Object.keys(D).forEach((k) => { b.d[k] = hashOf(D[k]); });
    return b;
  }
  // Lists of things with ids (bills, reminders, goals...): combined one item at a time.
  function mergeList(L, R, B) {
    B = B || {};
    const lm = new Map(L.map((x) => [String(x.id), x])), rm = new Map(R.map((x) => [String(x.id), x]));
    const pick = (l, r, b) => { const lh = hashOf(l), rh = hashOf(r); return lh === rh || lh === b ? r : rh === b ? l : l; };
    const out = [];
    R.forEach((x) => {
      const id = String(x.id), b = id in B ? B[id] : NONE;
      if (lm.has(id)) { out.push(pick(lm.get(id), x, b)); return; }
      if (b !== NONE && hashOf(x) === b) return; // removed on this device, not changed on the other
      out.push(x);
    });
    L.forEach((x, i) => {
      const id = String(x.id);
      if (rm.has(id)) return;
      const b = id in B ? B[id] : NONE;
      if (b !== NONE && hashOf(x) === b) return; // removed on the other device, not changed here
      // Keep it where it was: after the item before it on this device.
      let at = 0;
      for (let j = i - 1; j >= 0; j--) { const k = out.findIndex((y) => String(y.id) === String(L[j].id)); if (k >= 0) { at = k + 1; break; } }
      out.splice(at, 0, x);
    });
    return out;
  }
  // Groups of settings (pay, taxes, notifications...): combined one setting at a time, so changing the pay rate on
  // one device and the shift pay on the other keeps both.
  function mergeObj(L, R, B) {
    const out = {};
    new Set(Object.keys(L).concat(Object.keys(R))).forEach((j) => {
      const l = L[j], r = R[j], lh = hashOf(l), rh = hashOf(r), bh = own(B, j) ? B[j] : NONE;
      const v = lh === rh || lh === bh ? r : l;
      if (v !== undefined) out[j] = v;
    });
    return out;
  }
  function mergePack(local, remote, base) {
    const LS = (local && local.S) || {}, RS = (remote && remote.S) || {}, LD = (local && local.DAYS) || {}, RD = (remote && remote.DAYS) || {};
    const B = base || { s: {}, d: {}, a: {} }, S = {}, DAYS = {};
    let both = 0;
    new Set(Object.keys(LS).concat(Object.keys(RS))).forEach((k) => {
      const l = LS[k], r = RS[k], lh = hashOf(l), rh = hashOf(r), bh = k in (B.s || {}) ? B.s[k] : NONE;
      let v;
      if (lh === rh || lh === bh) v = r;
      else if (rh === bh) v = l;
      else if ((l === undefined || idList(l)) && (r === undefined || idList(r)) && (l || r)) { v = mergeList(l || [], r || [], (B.a || {})[k]); both++; }
      else if (plainObj(l) && plainObj(r) && own(B.o, k)) { v = mergeObj(l, r, B.o[k]); both++; }
      else { v = l; both++; }
      if (v !== undefined) S[k] = v;
    });
    new Set(Object.keys(LD).concat(Object.keys(RD))).forEach((k) => {
      const l = LD[k], r = RD[k], lh = hashOf(l), rh = hashOf(r), bh = k in (B.d || {}) ? B.d[k] : NONE;
      let v;
      if (lh === rh || lh === bh) v = r;
      else if (rh === bh) v = l;
      else { v = l; both++; }
      if (v !== undefined) DAYS[k] = v;
    });
    return { S, DAYS, both };
  }

  /* ---------- commute forecast (phone only) ---------- */
  // A shift can start yesterday, even on the weekend the clocks change.
  // The shift the commute card is about: the current one until 90 minutes after clock-out, else the next.
  function commuteShift(now, s, days) {
    const t = todayNum(new Date(now));
    for (let dn = t - 1; dn <= t + 6; dn++) {
      const p = dayPlan(dn, s, days);
      if (!p.working || !p.shift) continue;
      const start = localMs(dn, p.shift.start), end = localMs(dn, p.shift.end);
      if (end + 90 * 60e3 > now) return { start, end, dn };
    }
    return null;
  }
  function drivePoint(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
    return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 };
  }
  // Use UTC timestamps to avoid matching a forecast to the wrong local hour.
  function driveHour(hourly, ms) {
    if (!hourly || !Array.isArray(hourly.time)) return null;
    const i = hourly.time.indexOf(Math.round(ms / 36e5) * 3600);
    if (i < 0) return null;
    const temp = (hourly.temperature_2m || [])[i], code = (hourly.weather_code || [])[i];
    const rain = (hourly.precipitation_probability || [])[i];
    return Number.isFinite(temp) && Number.isFinite(code) ? { temp: Math.round(temp), code, rain: Number.isFinite(rain) ? Math.round(rain) : null } : null;
  }
  // Small north-up Web Mercator viewport. Only request tiles in the visible box.
  function driveMap(path, center, zoom) {
    const w = 340, h = 212;
    const project = ([lon, lat]) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
    const pts = path.map(project), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const fit = Math.min((w - 86) / (x1 - x0), (h - 82) / (y1 - y0));
    const z = zoom || clamp(Math.round(Math.log2(fit / 220)), 1, 15), size = 256 * Math.pow(2, z);
    const scale = zoom ? 1 : clamp(fit / size, 0.4, 1.22), tile = 256 * scale, world = size * scale;
    const c = center ? project(center) : [(x0 + x1) / 2, (y0 + y1) / 2];
    const left = c[0] * world - w / 2, top = c[1] * world - h / 2;
    const screen = (p) => { const q = project(p); return [q[0] * world - left, q[1] * world - top]; };
    const geo = (x, y) => [((x + left) / world) * 360 - 180, Math.atan(Math.sinh((1 - 2 * (y + top) / world) * Math.PI)) * 180 / Math.PI];
    const tiles = [];
    for (let i = Math.floor(left / tile); i * tile < left + w; i++) {
      for (let j = Math.floor(top / tile); j * tile < top + h; j++) {
        if (j >= 0 && j < Math.pow(2, z)) tiles.push({ key: [z, (i + (1 << z)) % (1 << z), j].join("/"), x: i * tile - left, y: j * tile - top });
      }
    }
    return { w, h, z, tile, tiles, screen, geo, points: path.map(screen) };
  }

  /* ---------- 12.15: search ----------
     Every word you type has to match somewhere in an item (small words like "the" or "my" don't count). A word
     matches a whole word best, then the start of one, then the inside of one (3+ letters), then one typo off (4+
     letters). Matches in a title count more than in a note or a message. Amounts match as amounts: "80" finds $80.00
     but not $800. A match inside a word or with a typo is weak: those show only when nothing matches better (so
     "rent" doesn't bring up "current" or "differential", but "flix" still finds Netflix). */
  const SEARCH_STOP = new Set(["a", "an", "the", "my", "of", "for", "to", "in", "on", "at", "and", "or", "is", "it", "me", "i", "with"]);
  const SEARCH_ALT = { bday: "birthday", bdays: "birthday", xmas: "christmas", appt: "appointment", dr: "doctor", msg: "message", msgs: "message", ot: "overtime" };
  // Text as search sees it: lowercase, no accents or apostrophes, "1,000" as 1000; other marks become spaces.
  // map[i] says where the i-th character came from, so a match can be highlighted in the original text.
  function searchNorm(text) {
    const s = String(text == null ? "" : text), isD = (c) => c >= "0" && c <= "9";
    let out = "";
    const map = [];
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "'" || c === "\u2019" || c === "\u2018" || c === "\u02bc") continue;
      if ((c === "," || c === ".") && isD(s[i - 1] || "") && isD(s[i + 1] || "")) { if (c === ".") { out += "."; map.push(i); } continue; }
      let d = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (!/^[a-z0-9]+$/.test(d)) d = " ";
      for (const x of d) {
        if (x === " " && (!out || out[out.length - 1] === " ")) continue;
        out += x; map.push(i);
      }
    }
    if (out.endsWith(" ")) { out = out.slice(0, -1); map.pop(); }
    return { s: out, map };
  }
  const searchToks = (n) => { const out = [], re = /[^ ]+/g; let m; while ((m = re.exec(n.s))) out.push({ t: m[0], at: m.index }); return out; };
  // The words to look for (at most 6).
  function searchPrep(q) {
    const n = searchNorm(q).s, uniq = [...new Set(n ? n.split(" ") : [])], main = uniq.filter((w) => !SEARCH_STOP.has(w));
    return { q: n, terms: (main.length ? main : uniq).slice(0, 6).map((w) => ({ w, alt: SEARCH_ALT[w] || null, num: /^\d+(\.\d+)?$/.test(w) })) };
  }
  // Typos: how many letters to change, add, drop or swap to get from a to b (stops counting past max).
  function searchDist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p1 = [];
    for (let j = 0; j <= b.length; j++) p1[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v;
        if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[b.length];
  }
  // One search word against one word of the text: [strength, where the match starts and ends in that word] or null.
  function searchHit(w, num, tok) {
    if (tok === w) return [1, 0, tok.length];
    if (num) return tok.startsWith(w + ".") || (w.indexOf(".") > 0 && tok.startsWith(w)) ? [0.9, 0, tok.length] : null;
    if (tok.startsWith(w)) return [w.length === 1 ? 0.6 : 0.85, 0, w.length];
    const i = w.length >= 3 ? tok.indexOf(w) : -1;
    if (i > 0) return [0.5, i, i + w.length];
    // Plurals: "cars" finds car, "taxes" tax, "groceries" grocery.
    if (w.length >= 4 && w[w.length - 1] === "s") {
      const one = [w.slice(0, -1)];
      if (w.length >= 5 && /(s|x|z|ch|sh)es$/.test(w)) one.push(w.slice(0, -2));
      if (w.length >= 5 && w.endsWith("ies")) one.push(w.slice(0, -3) + "y");
      for (const o of one) { if (tok === o) return [0.95, 0, tok.length]; if (tok.startsWith(o) && o.length >= 3) return [0.8, 0, o.length]; }
    }
    if (w.length >= 4 && /^[a-z]+$/.test(w) && /^[a-z]+$/.test(tok)) {
      const max = w.length >= 8 ? 2 : 1;
      if (searchDist(w, tok, max) <= max) return [0.45, 0, tok.length];
      if (tok.length > w.length && searchDist(w, tok.slice(0, w.length), 1) <= 1) return [0.4, 0, w.length];
    }
    return null;
  }
  /* How well an item matches: fields are [{ t: text, w: weight }] (the first is its title). Returns null when a word
     matches nowhere, else { score, fuzzy (needed a typo), marks: per field, [start, end] in its original text }.
     Each field keeps its search form in _n and _k, so build the list again when the text changes. */
  function searchMatch(p, fields) {
    if (!p || !p.terms.length) return null;
    const marks = fields.map(() => []);
    let total = 0, fuzzy = false, weak = false, inTitle = 0;
    for (const term of p.terms) {
      let best = 0, at = null;
      fields.forEach((f, fi) => {
        if (!f || f.t == null || f.t === "") return;
        const n = f._n || (f._n = searchNorm(f.t)), toks = f._k || (f._k = searchToks(n)), fw = f.w || 1;
        for (const tk of toks) {
          let h = searchHit(term.w, term.num, tk.t);
          if (term.alt && (!h || h[0] < 1)) { const h2 = searchHit(term.alt, false, tk.t); if (h2 && (!h || h2[0] * 0.95 > h[0])) h = [h2[0] * 0.95, h2[1], h2[2]]; }
          if (h && h[0] * fw > best) { best = h[0] * fw; at = { fi, tk, h }; }
        }
      });
      if (!at) return null;
      total += best;
      if (at.h[0] <= 0.45) fuzzy = true;
      if (at.h[0] <= 0.5) weak = true;
      if (at.fi === 0) inTitle++;
      const n = fields[at.fi]._n, a = at.tk.at + at.h[1], b = at.tk.at + at.h[2];
      marks[at.fi].push([n.map[a], n.map[b - 1] + 1]);
    }
    let score = (total / p.terms.length) * 100;
    const title = fields[0] && fields[0]._n ? fields[0]._n.s : "";
    if (title && p.q) {
      if (title === p.q) score += 40;
      else if (title.startsWith(p.q)) score += 25;
      else if (p.q.length >= 3 && (" " + title).indexOf(" " + p.q) >= 0) score += 12;
    }
    if (p.terms.length > 1 && inTitle === p.terms.length) score += 8;
    if (p.terms.length > 1) fields.forEach((f, fi) => { if (fi && f && f._n && (" " + f._n.s).indexOf(" " + p.q) >= 0) score += 6 * (f.w || 1); });
    return { score, fuzzy, weak, marks };
  }
  // Items are { fields, boost? }: the best matches first (weak ones are left out when anything matches better).
  function searchRank(q, items, max) {
    const p = typeof q === "string" ? searchPrep(q) : q;
    if (!p.terms.length) return [];
    let out = [];
    (items || []).forEach((it, i) => { const m = searchMatch(p, it.fields || []); if (m) out.push({ it, i, score: m.score + (+it.boost || 0), fuzzy: m.fuzzy, weak: m.weak, marks: m.marks }); });
    if (out.some((x) => !x.weak)) out = out.filter((x) => !x.weak);
    out.sort((a, b) => b.score - a.score || a.i - b.i);
    return out.slice(0, max || 60);
  }
  // A part of long text around its first highlight (whole words, … where cut), with the highlights moved to match.
  function searchSnippet(text, marks, len) {
    const s = String(text == null ? "" : text), L = len || 90, mk = (marks || []).slice().sort((x, y) => x[0] - y[0]);
    if (s.length <= L) return { text: s.replace(/\s/g, " "), marks: mk };
    const first = mk.length ? mk[0][0] : 0;
    let a = Math.max(0, first - Math.round(L * 0.3));
    if (a > 0) { const sp = s.indexOf(" ", a); a = sp >= 0 && sp < first ? sp + 1 : Math.min(a, first); }
    let b = Math.min(s.length, a + L);
    if (b < s.length) { const sp = s.lastIndexOf(" ", b); if (sp > first + 10) b = sp; }
    const pre = a > 0 ? "…" : "", post = b < s.length ? "…" : "";
    return { text: pre + s.slice(a, b).replace(/\s/g, " ") + post, marks: mk.filter((m) => m[0] >= a && m[1] <= b).map((m) => [m[0] - a + pre.length, m[1] - a + pre.length]) };
  }

  const TB = {
    commuteShift, drivePoint, driveHour, driveMap,
    DAY, MONTHS, MONTHS_LONG, WEEKDAYS, WEEKDAYS_LONG, DAY_TYPES, WORK_TYPES, HOLIDAY_RULES,
    eventFromText, pad, round2, clamp, parseTime, timeStr, fmtClock, fmtDur, fmtHours, money, normalizeAfter, overlap, roundUpBlock,
    fromYMD, dnum, parts, dstr, weekday, weekStartOf, todayNum, daysInMonth, addMonths, fmtDate, localMs,
    holidaysForYear, holidayName, nextHoliday,
    easterDay, PERSONAL_HOLIDAYS, personalHolidays, EV_REPEATS, MAX_EVENTS, MAX_EV_TITLE, MAX_EV_NOTES, evRepeat, evAllDay, evLength, evStarts, evNext, evAlertAt, cleanEvent, MAX_SUBJECTS, MAX_SUBJ_NAME, cleanSubject, cleanSubjects,
    defaultSettings, TAX_EST, taxPct, taxRange, withDefaults, merge,
    shiftTimes, workedSplit, scheduledWorkMin, uptEarned, dayPlan, consecutiveRun,
    classifyDay, rateFor, payWeek, interpTax, loanAmountOn, loanPayoff, deductions, paydayFor, paycheck, nextPaycheckWeek, paychecksInRange,
    accrualOn, autoAdds, balCheckDue, projectRange, balAtShift, shiftBalances, laterFor, leaveSlots, callOffPlan, planCoverageLater, whenHave, billsMonth,
    SPLIT_HOW, billSplit, splitOn, splitShares, splitNeed, billAmountAt, splitIds, splitAs, billMine,
    SPEND_CATS, spendCat, billTotals, billAdded, billMonthCheck, billStreak, payByMonth, goalPlan, paydaysBetween, billDates, billDatesAll, billNext, billOrder, billRevive, billSortDay, MONTH_FREQS, NODATE_FREQS, billMonths, billPauses, billNoDate, billPausedOn, billPause, billOff, billExpires, billExpiry, billGone, monthWords, BILL_ICONS, billIcon, iconLib, builtIcons, billLink, MAX_BILL_NOTES, NOTE_HL, NOTE_HIST_MAX, cleanNoteDoc, cleanBillNotes, noteLinks, noteSegs, noteStyle, noteHist, noteChange, noteVer, noteCommit, TRASH_DAYS, billTrashList, billTrashAdd, trashDaysLeft, EVERY_UNITS, billEvery, everyWords, billPerMonth, billStatus, billBalance, hasBalance, balanceToSet, BAL_TYPES, balTypeOf, MAX_PLAN, billPlan, planSet, billTrial, trialOn, trialSet, MAX_WAS, billWas, priceChanged, billPriceChange, priceChanges, billYearly, billsYearly, cashNow, BILL_FREQS, BILL_PER_MONTH,
    planCoverage, leavePlan, attendance,
    isHve, changeEvents, changeCheck, swapOptions,
    findDates, findTimes, findDuration,
    stableStr, hashOf, syncBase, mergeList, mergePack, headsUps, workWindows, hideAmounts,
    TAX_YEARS, taxYear, bracketTax, fedTable, fedWithholding, caWithholding, fedYearTax, caYearTax, taxBrackets, stubTaxable, taxLearn, taxFitSettings,
    stubFromEstimate, stubTotals, stubFlat, stubCompare, STUB_ROWS, weekForPayday, stubForWeek, otPremium, stubPcts, stubSuggest, yearTaxCheck,
    searchNorm, searchPrep, searchDist, searchHit, searchMatch, searchRank, searchSnippet, simpleTabs,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = TB;
  else root.TB = TB;
})(typeof self !== "undefined" ? self : this);
