/* Timely: the built-in helper. No outside AI service: it recognizes common questions and
 * requests, pulls out dates, times and amounts, and answers with the same math as the app.
 *
 * answer(q, ctx) returns { html, chips?, actions?, apply?, memo?, undo? }
 *   ctx     = { S, DAYS, plan, today, now, memo }
 *   apply   = function(st) that changes st.S / st.DAYS / st.plan (the app saves it and offers Undo)
 *   actions = buttons that open part of the site: { label, go, open?, date?, kind?, time?, from?, to? }
 *   memo    = what to remember for the next question ("also swap the same week")
 */
(function (root) {
  "use strict";
  const T = root.TB;
  const D = T.fmtDur, C = T.fmtClock, M = T.money;
  const fd = (dn, y) => T.fmtDate(dn, { year: y });
  const md = (dn) => T.fmtDate(dn, { noWeekday: true });
  const has = (t, re) => re.test(t);
  const NAME = { upt: "UPT", flex: "Flexible PTO", standard: "Standard PTO" };
  const SHORT = { upt: "UPT", flex: "Flexible", standard: "Standard" };
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const R = (html, o) => Object.assign({ html }, o || {});
  // A short answer, with the rest tucked into a "More details" dropdown.
  const A = (short, details, o) => R(details ? `${short}<details class="more"><summary>View details</summary><div>${details}</div></details>` : short, o);
  const WD_IDX = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const PROTECT = { upt: "Save UPT", flex: "Save Flexible", standard: "Save Standard" };

  /* ---------- small helpers ---------- */
  const TOTAL_RE = /\b(total|combined|all together|altogether|all (of )?my time|all my (pto|balances)|in all)\b/;
  function kindOf(t) {
    if (has(t, /\bstandard|\bstd\b/)) return "standard";
    if (has(t, /\bflex/)) return "flex";
    if (has(t, /\bupt\b/)) return "upt";
    return null;
  }
  function rates(ctx, kind) {
    const P = ctx.S.pay;
    return { rate: +P.base || 0, diff: +((P.diffs || {})[kind || ctx.S.schedule.kind] || 0) };
  }
  // Balances at the start of today: saved balances plus what was earned or used since they were entered.
  function balNow(ctx) {
    const r = T.projectRange(ctx.today, ctx.today, ctx.S, ctx.DAYS, ctx.today);
    const b = r.startBal || { upt: +ctx.S.balances.upt || 0, flex: +ctx.S.balances.flex || 0, std: +ctx.S.balances.standard || 0 };
    return { upt: b.upt, flex: b.flex, standard: b.std };
  }
  // Balances when a future day's shift starts (earned and planned time off before then counted).
  function balOn(ctx, dn) { return T.shiftBalances(dn == null ? ctx.today : Math.max(dn, ctx.today), ctx.S, ctx.DAYS, ctx.today).bal; }
  function laterOn(ctx, dn) { return T.shiftBalances(dn == null ? ctx.today : Math.max(dn, ctx.today), ctx.S, ctx.DAYS, ctx.today).later; }
  function fmtMs(ms) {
    const d = new Date(ms);
    return `${T.fmtDate(T.fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate()))} at ${C(d.getHours() * 60 + d.getMinutes())}`;
  }
  function rel(ms, now) {
    const diff = ms - now;
    const m = Math.round(Math.abs(diff) / 6e4);
    const dd = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    const s = dd ? `${dd} day${dd === 1 ? "" : "s"} ${h} hour${h === 1 ? "" : "s"}` : h ? `${h} hour${h === 1 ? "" : "s"} ${m % 60} min` : `${m} min`;
    return diff >= 0 ? `in ${s}` : `${s} ago`;
  }
  function weekOf(ctx, dn) {
    const ws = T.weekStartOf(dn, ctx.S.payroll.weekStart);
    return { ws, we: ws + 6, label: `${md(ws)} – ${md(ws + 6)}` };
  }
  function shiftLine(p) {
    if (!p.working) return T.DAY_TYPES[p.type] || "Off";
    const tag = p.type === "regular" ? "" : ` (${T.DAY_TYPES[p.type]})`;
    return `${C(p.shift.start)}–${C(p.shift.end)}${tag}`;
  }
  function nextShiftFrom(ctx, dn, days) {
    for (let d = dn; d < dn + 30; d++) if (T.dayPlan(d, ctx.S, days || ctx.DAYS).working) return d;
    return null;
  }
  // When am/pm isn't given, pick the reading that falls inside (or closest to) the shift.
  function pickTime(tm, ctx) {
    if (!tm) return null;
    if (tm.ampm) return tm.min;
    const start = T.parseTime(ctx.plan.start);
    const end = T.normalizeAfter(T.parseTime(ctx.plan.end), start + 1);
    const cands = [tm.min % 720, (tm.min % 720) + 720];
    const dist = (m) => {
      const a = T.normalizeAfter(m, start - 120);
      return a <= end + 60 ? 0 : a - end;
    };
    return cands.sort((a, b) => dist(a) - dist(b))[0];
  }
  function planOpts(ctx, extra) {
    const S = ctx.S, p = ctx.plan, sc = S.schedule;
    return Object.assign({
      start: p.start, end: p.end, lunchStart: p.lunch, lunchMin: sc.lunchMin, met: p.met, metMin: sc.metMin,
      grace: p.grace, sosGrace: sc.sosGrace, eosGrace: sc.eosGrace, lunchGrace: sc.lunchGrace,
      block: S.accrual.uptBlock, s: S, bal: balNow(ctx),
      use: { upt: p.useUpt, flex: p.useFlex, standard: p.useStd }, sameShiftUpt: p.sameUpt !== false, protect: p.protect, order: p.order, uptFirst: p.uptFirst !== false,
      otAfter: S.pay.dailyOtAfterMin, step: p.useAll ? 1 : 15, keep: S.safeguard,
    }, extra || {});
  }
  const usedLine = (pl) => [pl.flex ? `<b>${D(pl.flex)}</b> Flexible` : "", pl.standard ? `<b>${D(pl.standard)}</b> Standard` : "", pl.upt ? `<b>${D(pl.upt)}</b> UPT` : ""].filter(Boolean).join(" + ") || "nothing";

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
  /* ---------- help / greeting / today ---------- */
  // The helper's name and personality come from the Timely studio (bot.js), when it's loaded.
  const Bot = () => (root.TBot && root.TBot.line ? root.TBot : null);
  const botName = (bot) => (Bot() ? Bot().nameOf(bot) : "Timely");
  function help(name, bot, voice) {
    name = String(name || "").trim();
    const B = Bot(), greet = B ? B.line(voice || B.clean(bot).voice, "greet", { name, bot: botName(bot) })
      : `Hi${name ? ", " + name : ""}! I'm Timely. Ask me about your time off, pay or schedule, or tell me to change something (like “set UPT to 12h”).`;
    return `${esc(greet)}
      <details class="more"><summary>Examples</summary><div><ul>
        <li>If I leave at 1 AM?</li><li>UPT by Dec 31?</li><li>Can I post the 24th for cover and swap the 25th?</li>
        <li>Pay for a VET shift? · Next paycheck?</li><li>Am I working this week?</li>
        <li>Set my UPT to 12h 30m · Mark Dec 27 as VET · Lunch at 11:30 PM</li>
        <li>If I work 60 hours a week this month? · How many shifts to make $5000?</li>
        <li>How many days until payday? · Am I off on Christmas? · Best day to take off?</li>
        <li>What would calling out tomorrow cost? · How much tax do I pay? · When will I hit the UPT cap?</li>
        <li>What tax bracket am I in? · Will I get a tax refund? · Add a pay stub · How close was the estimate?</li>
        <li>Add rent $900 due the 1st · I paid rent · What bills are unpaid? · Remind me about rent</li>
        <li>I have $500 · Do I need to pick up a shift? · Am I fine to call off Friday?</li>
        <li>I want a 6 day weekend · A week off in January</li>
        <li>Open my calendar · Show me Dec 24 · Tell me a joke</li>
        <li>Make a group called Roommates with sam and kim · Message Roommates: rent is due · Who's in Roommates?</li>
        <li>Share rent with Roommates · Which bills are shared? · Who changed rent? · Stop sharing rent</li>
        <li>Remind Roommates every Monday at 8 PM to take out the trash · Remind sam Friday at 5 PM to pay me back</li>
        <li>sam owes me $20 for pizza · I owe kim $15 · Who owes me? · My borrowed funds · Sam paid me back · Settle up with kim</li>
        <li>How are you? · Tell me a fun fact · How's my week looking? · Cheer me up</li>
        <li>Didn't get it? Tap <b>Teach me</b>, or say “when I say payday money I mean next paycheck” · What have you learned?</li>
      </ul>Changes save right away, with an Undo button.</div></details>`;
  }
  const HELP_CHIPS = ["What day is it?", "Am I working this week?", "If I leave at 1 AM?", "UPT by Dec 31?", "Pay for a VET shift?", "What can you change?"];

  function todayLine(ctx) {
    const p = T.dayPlan(ctx.today, ctx.S, ctx.DAYS);
    if (p.working) return `You work today: <b>${shiftLine(p)}</b>.`;
    const n = nextShiftFrom(ctx, ctx.today + 1);
    return `You're off today${p.type !== "off" ? ` (${T.DAY_TYPES[p.type]})` : ""}.${n != null ? ` Next shift: <b>${fd(n)}</b> at ${C(T.dayPlan(n, ctx.S, ctx.DAYS).shift.start)}.` : ""}`;
  }
  function longDate(dn) {
    const p = T.parts(dn);
    return `${T.WEEKDAYS_LONG[T.weekday(dn)]}, ${T.MONTHS_LONG[p.m - 1]} ${p.d}, ${p.y}`;
  }
  // "Hi", "good morning, how are you?": hello back in the helper's voice, how it's feeling, and the day.
  function greeting(ctx, asked, hiWord) {
    const b = balNow(ctx), nm = nameOf(ctx), n = nm ? ", " + esc(nm) : "";
    const gm = /good (morning|afternoon|evening)/i.exec(String(hiWord || "")), hiW = gm ? `Good ${gm[1].toLowerCase()}` : "";
    const hello = say(ctx, { classic: `${hiW || "Hi"}${n}!`, chill: `${hiW || "Hey"}${n}.`, hype: `${hiW ? hiW.toUpperCase() : "HEY"}${n}! 👋`, direct: `${hiW || "Hi"}${n}.`,
      funny: [`${hiW || "Well, hello there"}${n}!`, `${hiW || "Hey hey"}${n}! Right on time, as usual. ⏰`] }, "hi");
    const ml = asked ? moodLine(ctx) : null;
    const note = ml && ml.why ? "" : moodNote(ctx);
    const ask = say(ctx, { classic: "What can I help with?", chill: "What's up?", hype: "What are we doing today?!", direct: "", funny: "What can I do for you? I'm great with numbers. Small talk, not so much." }, "ask");
    const chips = [];
    [].concat(ml ? ml.chips : [], ctx.favs || [], ["Am I working this week?", "Next paycheck?"]).forEach((c) => { if (c && chips.indexOf(c) < 0) chips.push(c); });
    return A(`${hello}${ml ? " " + ml.html : ""} ${todayLine(ctx)}${note ? " " + note : ""}${ask ? " " + ask : ""}`,
      `Today is ${longDate(ctx.today)}.<br>Balances: UPT ${TL(ctx, "upt", b.upt)} · Flexible ${TL(ctx, "flex", b.flex)} · Standard ${TL(ctx, "standard", b.standard)}.`,
      { chips: chips.slice(0, 3), small: true, memo: asked ? { topic: "howareyou" } : undefined, mood: ml ? moodOf(ctx) : "happy" });
  }
  function today(ctx) {
    const S = ctx.S, wk = weekOf(ctx, ctx.today);
    const h = T.nextHoliday(ctx.today, S);
    let d = `${todayLine(ctx)}<br>This work week is ${wk.label}; it's paid on ${fd(T.paydayFor(wk.ws, S))}.`;
    if (h) d += `<br>Next holiday: ${h.name}, ${fd(h.dn)} (${h.dn === ctx.today ? "today" : plural(h.dn - ctx.today, "day") + " away"}).`;
    return A(`Today is <b>${longDate(ctx.today)}</b>.`, d, { chips: ["Am I working this week?", "Next paycheck?"], memo: { topic: "schedule", dn: ctx.today } });
  }

  /* ---------- schedule ---------- */
  function schedule(ctx, t, dates) {
    if (dates.length === 1 && !has(t, /week/)) {
      const dn = dates[0], p = T.dayPlan(dn, ctx.S, ctx.DAYS);
      const extra = [p.holiday ? `★ ${p.holiday}` : "", p.event ? `Schedule change: ${p.event}` : "", p.flex || p.std || p.upt ? `Time off: ${usedLine({ flex: p.flex, standard: p.std, upt: p.upt })}` : ""].filter(Boolean).join("<br>");
      const askOff = /\b(off|free)\b/.test(t) && !/\b(work|working|scheduled)\b/.test(t);
      const offWhat = p.type === "off" ? "a day off" : T.DAY_TYPES[p.type];
      const short = askOff
        ? (p.working ? `No, you work <b>${fd(dn)}</b>, ${shiftLine(p)}.` : `Yes, <b>${fd(dn)}</b> is ${offWhat}.`)
        : (p.working ? `Yes, you work <b>${fd(dn)}</b>, ${shiftLine(p)}.` : `No, <b>${fd(dn)}</b> is ${offWhat}.`);
      return A(short, extra, { actions: [{ label: "Change this day", go: "cal", date: dn }], chips: p.working ? [`Can I swap ${md(dn)}?`, `Can I post ${md(dn)} for cover?`] : [`Mark ${md(dn)} as VET`], memo: { topic: "schedule", dn } });
    }
    if (has(t, /next (shift|work)/)) {
      const n = nextShiftFrom(ctx, ctx.today);
      if (n == null) return R("I don't see a shift in the next 30 days. Check your work days in Settings.", { actions: [{ label: "Open schedule settings", go: "setup", open: "setSchedule" }] });
      return R(`Your next shift is <b>${fd(n)}</b>, ${shiftLine(T.dayPlan(n, ctx.S, ctx.DAYS))}.`, { memo: { topic: "schedule", dn: n } });
    }
    if (has(t, /days? off/)) {
      const list = [];
      for (let d = ctx.today; d < ctx.today + 14 && list.length < 8; d++) if (!T.dayPlan(d, ctx.S, ctx.DAYS).working) list.push(fd(d));
      return A(`You have <b>${list.length} days off</b> in the next 2 weeks.`, list.join("<br>"), { chips: ["Pay for a VET shift?"] });
    }
    const base = dates.length ? dates[0] : has(t, /next week/) ? ctx.today + 7 : ctx.today;
    const wk = weekOf(ctx, base);
    let worked = 0;
    const rows = [], on = [], onDn = [];
    for (let d = wk.ws; d <= wk.we; d++) {
      const p = T.dayPlan(d, ctx.S, ctx.DAYS);
      worked += p.worked.total;
      if (p.working) { on.push(T.WEEKDAYS[T.weekday(d)]); if (d >= ctx.today) onDn.push(d); }
      rows.push(`<li${d === ctx.today ? ' class="now"' : ""}>${fd(d)}: ${shiftLine(p)}${p.holiday ? ` ★ ${p.holiday}` : ""}${p.event ? ` · ${p.event}` : ""}</li>`);
    }
    const short = on.length ? `You work <b>${plural(on.length, "shift")}</b> ${has(t, /next week/) ? "next week" : "the week of " + wk.label}: ${on.join(", ")}.` : `You're off the whole week of ${wk.label}.`;
    return A(short, `${D(worked)} scheduled.<ul>${rows.join("")}</ul>`,
      { actions: [{ label: "Open calendar", go: "cal", date: base }], chips: [onDn.length ? "Can I call off any of those days?" : "", has(t, /next week/) ? "This week?" : "Next week?", "Pay for a VET shift?"].filter(Boolean), memo: { topic: "schedule", dn: base, dns: onDn } });
  }

  /* ---------- balances ---------- */
  // 12.17: time left in a balance, colored like the balance tiles: orange under its warning line (Settings › Safeguards),
  // red under 15 minutes when the line is on, and red with a warning sign below zero (always).
  function TL(ctx, kind, min) {
    const w = ((ctx.S && ctx.S.warn) || {})[kind === "std" ? "standard" : kind];
    if (min < 0) return `<b class="tl-neg">${D(min)} ⚠️</b>`;
    if (w && w.on && min < 15) return `<b class="tl-low">${D(min)}</b>`;
    if (w && w.on && min < (+w.at || 0)) return `<b class="tl-warn">${D(min)}</b>`;
    return `<b>${D(min)}</b>`;
  }
  function balances(ctx, kind) {
    const b = balNow(ctx), blk = ctx.S.accrual.uptBlock;
    const usable = Math.floor(b.upt / blk) * blk;
    const asOf = ctx.S.balances.asOf ? T.dnum(ctx.S.balances.asOf) : ctx.today;
    const since = asOf < ctx.today ? (T.autoAdds(ctx.S) ? `You entered your balances on ${fd(asOf)}; I added what you've earned and subtracted what you've used since.`
      : `You entered your balances on ${fd(asOf)}. I don't add what you earn, only take off time you've used since, so update them when you check your work app.`) : "";
    if (kind) {
      return A(`You have ${TL(ctx, kind, b[kind])} of ${NAME[kind]}.`,
        [kind === "upt" && usable !== b.upt ? `${D(usable)} is usable (UPT is used in ${blk}-minute blocks).` : "", since].filter(Boolean).join("<br>"),
        { chips: [`${SHORT[kind]} by Dec 31?`, `Set my ${SHORT[kind]} to …`], memo: { topic: "earn", kind } });
    }
    return A(`UPT ${TL(ctx, "upt", b.upt)} · Flexible ${TL(ctx, "flex", b.flex)} · Standard ${TL(ctx, "standard", b.standard)}<br>Total: <b>${D(b.upt + b.flex + b.standard)}</b> (PTO: ${D(b.flex + b.standard)})`,
      [usable !== b.upt ? `UPT usable: ${D(usable)} (used in ${blk}-minute blocks).` : "", since, "Tap a balance at the top of the page to correct it."].filter(Boolean).join("<br>"),
      { chips: ["UPT by Dec 31?", "When will I have 20 hours Flexible?"] });
  }

  /* ---------- leaving early ---------- */
  function leave(ctx, time, dn) {
    const S = ctx.S;
    if (dn != null && dn <= ctx.today) dn = null;
    if (dn != null && !T.dayPlan(dn, S, ctx.DAYS).working) {
      const n = nextShiftFrom(ctx, dn);
      return R(`You're off ${fd(dn)}, so there's nothing to leave early from.${n != null ? ` Your next shift is ${fd(n)}.` : ""}`, { chips: n != null ? [`Earliest I can leave ${T.WEEKDAYS[T.weekday(n)]}?`] : [] });
    }
    if (time == null) return dayAnswer(ctx, dn, {});
    const on = dn != null ? ` on ${fd(dn)}` : "";
    const bal = balOn(ctx, dn);
    const r = T.leavePlan(planOpts(ctx, Object.assign({ bal, later: laterOn(ctx, dn) }, time == null ? { mode: "earliest" } : { mode: "desired", desired: T.timeStr(time) })));
    if (r.outside) return R(`${C(time)} is outside your shift (${C(r.shift.start)}–${C(r.shift.end)}).`);
    const { rate, diff } = rates(ctx);
    const ptoRate = rate + (S.pay.diffOnPto ? diff : 0);
    const payLost = (pl, worked) => Math.max(0, ((r.fullWorked - worked) / 60) * (rate + diff) - ((pl.flex + pl.standard) / 60) * ptoRate);
    const actions = [{ label: "Open the leave planner", go: "plan", time: time == null ? null : T.timeStr(time), day: dn != null ? T.dstr(dn) : null }];
    const balLine = dn != null ? `By then you'll have UPT ${D(bal.upt)} · Flexible ${D(bal.flex)} · Standard ${D(bal.standard)}.<br>` : "";
    const earnLine = `You'd work ${D(r.worked)} and earn ${D(r.earned)} UPT (a full shift earns ${D(r.fullEarned)}).${r.sameShiftUpt && r.ok && r.plan && r.plan.upt ? ` That UPT is added when you clock out, so it counts toward this shift: you'd have <b>${D(Math.max(0, r.b.rawUpt + r.sameShiftUpt - r.plan.upt))}</b> UPT left.` : ""}`;
    if (time == null) {
      const pl = r.ok ? r.plan : r.earliestPlan;
      const p = ctx.plan, blk = S.accrual.uptBlock;
      const usable = (p.useUpt ? Math.floor(bal.upt / blk) * blk : 0) + (p.useFlex ? bal.flex : 0) + (p.useStd ? bal.standard : 0);
      if (r.ok && r.required === 0) {
        // Nothing to spend: say why, and when that changes.
        const why = r.inGrace ? `That's the ${S.schedule.eosGrace || 5}-minute grace at the end of your shift, so it costs nothing.` : "No time off is needed.";
        const none = usable <= 0
          ? (bal.upt + bal.flex + bal.standard <= 0 ? `Your UPT, Flexible and Standard are all at 0${on ? " by then" : ""}, so you can't leave any earlier yet.` : `The balances you have turned on in the leave planner are empty${on ? " by then" : ""}, so you can't leave any earlier.`)
          : "";
        const grow = usable <= 0 && r.fullEarned > 0 ? `<br>Each full shift earns about ${D(r.fullEarned)} UPT. Once you have ${blk} minutes you can leave ${blk} minutes earlier (UPT is used in ${blk}-minute blocks).` : "";
        return A(`The earliest you can leave${on} is <b>${C(r.target)}</b>. ${why}`, `${balLine}${none}${grow}${grow || none ? "<br>" : ""}${earnLine}`,
          { actions, chips: ["How much UPT do I have?", "When will I have 1 hour UPT?"], memo: { topic: "leave", dn } });
      }
      if (r.ok && r.target === r.shift.start) {
        return A(`You have enough to take the whole shift off${on}: it uses ${usedLine(pl)}.`, `${balLine}${earnLine}`,
          { actions, chips: ["If I leave at 2 AM?", `Can I call off${dn != null ? " " + T.WEEKDAYS[T.weekday(dn)] : ""}?`], memo: { topic: "leave", dn } });
      }
      return A(`You can leave${on} at <b>${C(r.target)}</b>, using ${usedLine(pl || {})}.`,
        `${balLine}${r.lunchSafe ? `Your time runs out at ${C(r.lunchSafe.from)}, during lunch, so this is ${C(r.lunchSafe.to)}: clock back in at ${C(r.shift.le)}, then out 15 minutes later to be safe.<br>` : ""}${earnLine}${rate && pl ? `<br>Pay: about ${M(payLost(pl, r.worked))} less than a full shift.` : ""}`,
        { actions, chips: (bal.flex + bal.standard > 0 ? ["If I leave at 2 AM?", "Save Flexible first"] : ["If I leave at 3 AM?"]).concat(dn != null ? [`What will I have by ${T.WEEKDAYS[T.weekday(dn)]}?`] : []), memo: { topic: "leave", dn } });
    }
    if (r.required === 0) return R(`Yes, leaving${on} at ${C(time)} needs no time off${r.inGrace ? " (it's inside the grace window)" : ""}.`, { actions, memo: { topic: "leave", dn } });
    if (!r.ok) {
      return A(`❌ Not enough time to leave${on} at ${C(time)}. The earliest you can leave is <b>${C(r.earliest)}</b>.`,
        `${balLine}You'd need ${D(r.required)} but have ${D(r.cap)} usable, so you're short ${D(r.short)}. UPT only counts in full ${S.accrual.uptBlock}-minute blocks.`,
        { actions, chips: ["Earliest I can leave?", "How much UPT do I have?"], memo: { topic: "leave" } });
    }
    // Every priority choice, with the one set in the leave planner marked.
    const seen = {};
    const rows = ["upt", "flex", "standard"].map((pr) => {
      const pl = T.planCoverage(r.required, r.b, pr, ctx.plan.order, S.accrual.uptBlock);
      if (!pl) return "";
      const key = [pl.upt, pl.flex, pl.standard].join("/");
      const mine = pr === ctx.plan.protect;
      if (seen[key] && !mine) return "";
      seen[key] = true;
      const lost = payLost(pl, r.worked);
      const pay = rate ? (lost < 0.005 ? " · full pay" : ` · about −${M(lost)} pay`) : "";
      return `<li${mine ? ' class="now"' : ""}>${PROTECT[pr]}${mine ? " (your setting)" : ""}: ${usedLine(pl)}${pl.over ? ` (rounding adds ${D(pl.over)})` : ""}${pay}</li>`;
    }).filter(Boolean);
    let d = r.duringLunch ? `⚠️ ${C(time)} is during lunch. You'd clock back in at ${C(r.shift.le)}, so clock out at ${C(r.duringLunch)} to be safe.<br>` : "";
    d += `You'd miss ${D(r.required)}${r.beforeLunch ? " (leaving before lunch, so lunch counts as part of it)" : ""}.`;
    d += rows.length > 1 ? ` Other ways to cover it:<ul>${rows.join("")}</ul>` : "<br>";
    d += `${earnLine} ${rate ? "PTO is paid; UPT is unpaid." : "Add your pay rate to see the pay difference."}`;
    const chips = ["upt", "flex", "standard"].filter((k) => k !== ctx.plan.protect).map((k) => PROTECT[k] + " first");
    return A(`✅ Yes, you can leave${on} at <b>${C(time)}</b>. It uses ${usedLine(r.plan)}.${r.slots && r.slots.length ? slotsHtml(r.slots, "What to put in:") : ""}`, balLine + d, { actions, chips, memo: { topic: "leave", time, dn } });
  }

  /* ---------- punches ---------- */
  function punch(ctx, time, out) {
    const S = ctx.S, p = ctx.plan, sc = S.schedule;
    const r = T.attendance(planOpts(ctx, { in: out ? p.start : T.timeStr(time), out: out ? T.timeStr(time) : p.end, tookLunch: true, lunchOut: p.lunch, lunchIn: T.timeStr(T.parseTime(p.lunch) + sc.lunchMin) }));
    const { rate, diff } = rates(ctx);
    const blk = S.accrual.uptBlock;
    if (!out) {
      const cutoff = r.start + (p.grace ? sc.sosGrace : 0);
      if (!r.sos) return R(`✅ ${C(time)} is on time${p.grace && r.ain > r.start ? ` (grace lasts until ${C(cutoff)})` : ""}. No UPT used.`);
      let d = `You were ${D(r.sos)} late${p.grace ? `, and grace ended at ${C(cutoff)}` : ""}. UPT is charged in ${blk}-minute blocks, rounded up.`;
      if (rate) d += `<br>You also aren't paid for those ${D(r.sos)}: about ${M((r.sos / 60) * (rate + diff))}.`;
      d += `<br>Clock in by ${C(cutoff)} to avoid it.`;
      return A(`Clocking in at ${C(time)} uses <b>${D(T.roundUpBlock(r.sos, blk))} of UPT</b>.`, d, { chips: ["Clocked out at 4:30?", "How much UPT do I have?"] });
    }
    if (!r.eos) return R(`✅ Clocking out at ${C(time)} is fine${r.aout < r.end ? " (inside the grace window)" : ""}. No UPT used.`);
    return A(`Clocking out at ${C(time)} uses <b>${D(T.roundUpBlock(r.eos, blk))} of UPT</b>, unless you cover it with PTO.`,
      `You'd leave ${D(r.eos)} early. UPT is charged in ${blk}-minute blocks, rounded up.${rate ? `<br>Unpaid time: about ${M((r.eos / 60) * (rate + diff))}.` : ""}`,
      { chips: [`If I leave at ${C(time)}?`] });
  }

  /* ---------- earning ---------- */
  function earnRange(ctx, from, to, kind) {
    const r = T.projectRange(from, to, ctx.S, ctx.DAYS, ctx.today, true);
    // "UPT by Dec 31": a night shift that starts on Dec 31 ends on Jan 1, and its UPT is only added
    // when you clock out, so it doesn't count yet (a shift that ends the same day does).
    const lastP = T.dayPlan(to, ctx.S, ctx.DAYS);
    if (kind && r.endBal && lastP.working && lastP.shift && lastP.shift.end > 1440 && to >= ctx.today) {
      const e = T.uptEarned(lastP.worked.total, ctx.S);
      r.endBal = Object.assign({}, r.endBal, { upt: r.endBal.upt - e });
      r.upt -= e; r.shifts -= 1; r.worked -= lastP.worked.total;
    }
    const eb = r.endBal;
    const gained = { upt: r.upt, flex: r.flex, standard: r.std };
    const end = eb ? { upt: eb.upt, flex: eb.flex, standard: eb.std } : null;
    let short, d = "";
    if (kind === "pto" && end) {
      short = `By <b>${fd(to, true)}</b> you'll have <b>${D(end.flex)} Flexible</b> and <b>${D(end.standard)} Standard</b> PTO.`;
      d = `That's +${D(gained.flex)} Flexible and +${D(gained.standard)} Standard from ${fd(from)}, counting only the time off already on your calendar.<br>UPT on ${md(to)}: ${D(end.upt)}`;
      return A(short, d, { actions: [{ label: "See it in Time → Earn", go: "earn", from, to }], memo: { topic: "earn" } });
    }
    if (kind && end) {
      short = `By <b>${fd(to, true)}</b> you'll have <b>${D(end[kind])} of ${NAME[kind]}</b>.`;
      d = `That's +${D(gained[kind])} from ${fd(from)}${kind === "upt" ? ` (${plural(r.shifts, "shift")}, ${D(r.worked)} worked)` : ""}, counting only the time off already on your calendar.`;
      d += `<br>Others on ${md(to)}: ${["upt", "flex", "standard"].filter((k) => k !== kind).map((k) => `${SHORT[k]} ${D(end[k])}`).join(" · ")}`;
    } else {
      short = `<b>${plural(r.shifts, "shift")}</b> from ${md(from)} to ${md(to)}, earning <b>+${D(r.upt)} UPT</b>.`;
      d = `${D(r.worked)} worked.<ul><li>UPT: +${D(r.upt)}${end ? ` → ${D(end.upt)}` : ""}</li><li>Flexible PTO: +${D(r.flex)}${end ? ` → ${D(end.flex)}` : ""}</li><li>Standard PTO: +${D(r.std)}${end ? ` → ${D(end.standard)}` : ""}</li></ul>`;
      if (r.uptUsed || r.flexUsed || r.stdUsed) d += "Time off already on your calendar in that range is subtracted.";
    }
    if (r.lost > 0) short += ` ⚠️ UPT hits the ${D(ctx.S.accrual.uptCapMin)} cap on ${md(r.capDate)}.`;
    if (r.lost > 0) d += `<br>About ${D(r.lost)} of UPT would be lost above the cap.`;
    if (r.holidays.length) d += `<br>★ Holidays: ${r.holidays.map((h) => `${h.name} (${md(h.dn)})`).join(", ")}`;
    return A(short, d, { actions: [{ label: "See it in Time → Earn", go: "earn", from, to }], chips: ["Flexible by Mar 1?", "When will I have 20 hours Flexible?"], memo: { topic: "earn", kind } });
  }
  // Questions that fit the last topic, for "did you mean…?"
  function contextChips(ctx, memo) {
    const t = memo.topic;
    const wd = (d) => T.WEEKDAYS[T.weekday(d)];
    const next = nextShiftFrom(ctx, ctx.today);
    const d = memo.dn != null && memo.dn >= ctx.today ? memo.dn : next;
    if (t === "leave" && d != null) return [`When can I leave ${wd(d)}?`, `What do I put in for ${wd(d)}?`, `Can I call off ${wd(d)}?`];
    if (t === "schedule") return ["When is my next shift?", "Can I call off any of those days?", "Next week?"];
    if (t === "swap" || t === "cover") return d != null ? [`Can I swap ${wd(d)}?`, `Can I post ${wd(d)} for cover?`, "What are the swap rules?"] : ["What are the swap rules?"];
    if (t === "earn" || t === "goal") return ["How much time will I have by Saturday?", "UPT by Dec 31?", "When will I have 20 hours Flexible?"];
    if (t === "pay") return ["When is payday?", "Next paycheck?", "Why is my check lower?"];
    if (/bill|cash|save|need/.test(String(t))) return ["What bills are unpaid?", "When is my next bill due?", "How much can I spend?"];
    return next != null ? [`When can I leave ${wd(next)}?`, "When is payday?", "When is my next shift?"] : ["When is payday?", "When is my next shift?"];
  }
  /* ---------- a day's time: what you'll have, how early you can leave, what to put in ---------- */
  function balListHtml(bal, later) {
    const tot = bal.upt + bal.flex + bal.standard;
    let h = `<ul class="bal-list"><li><span class="dot upt"></span>UPT <b>${D(bal.upt)}</b></li><li><span class="dot flex"></span>Flexible PTO <b>${D(bal.flex)}</b></li><li><span class="dot std"></span>Standard PTO <b>${D(bal.standard)}</b></li><li class="tot">Total <b>${D(tot)}</b></li></ul>`;
    if (later && later.flex + later.standard) h += `<p class="small">➕ ${[later.flex ? `${D(later.flex)} Flexible` : "", later.standard ? `${D(later.standard)} Standard` : ""].filter(Boolean).join(" and ")} posts at 12:00 AM ${T.WEEKDAYS[T.weekday(later.dn)]}. That part can only cover time after midnight.</p>`;
    return h;
  }
  function slotsHtml(slots, head) {
    if (!slots || !slots.length) return "";
    // Same kind split only by lunch: one line, two time ranges.
    const rows = [];
    slots.forEach((x) => { const l = rows[rows.length - 1]; if (l && l.kind === x.kind) { l.parts.push(x); l.min += x.to - x.from; l.charged = x.charged || l.charged; } else rows.push({ kind: x.kind, parts: [x], min: x.to - x.from, charged: x.charged }); });
    return `<p class="slots-head"><b>${head}</b></p><ul class="slots">${rows.map((x) => `<li><span class="dot ${x.kind === "standard" ? "std" : x.kind}"></span>${NAME[x.kind]}: <b>${x.parts.map((p) => `${C(p.from)}–${C(p.to)}`).join(", ")}</b> <span class="muted">${x.charged && x.charged !== x.min ? `(${D(x.min)}, charged ${D(x.charged)})` : `(${D(x.min)})`}</span></li>`).join("")}</ul>`;
  }
  // Everything about one shift (today's or a future one), in one answer.
  function dayAnswer(ctx, dn, o) {
    o = o || {};
    let pre = "";
    if ((dn == null || dn <= ctx.today) && !T.dayPlan(ctx.today, ctx.S, ctx.DAYS).working && !o.kind) {
      const n = nextShiftFrom(ctx, ctx.today);
      if (n != null) { pre = `You're off today, so here's your next shift. `; dn = n; }
    }
    const S = ctx.S, d0 = dn == null || dn < ctx.today ? ctx.today : dn, future = d0 > ctx.today;
    const wd = T.WEEKDAYS[T.weekday(d0)], blk = S.accrual.uptBlock;
    const dp = T.dayPlan(d0, S, ctx.DAYS);
    const sb = T.shiftBalances(d0, S, ctx.DAYS, ctx.today);
    const bal = sb.bal, later = sb.later;
    const now = balNow(ctx);
    const when = future ? `By your ${fd(d0)} shift` : "Right now";
    let head = `${when} you'll have:`;
    if (o.kind && bal[o.kind] != null) head = `You'll have <b>${D(bal[o.kind])} of ${NAME[o.kind]}</b> ${future ? `by your ${fd(d0)} shift` : "right now"}. All of it:`;
    if (o.followUp) head = `Yes, that's already counted. ${head}`;
    let short = `${pre}${head}${balListHtml(bal, dp.working ? later : null)}`;
    const det = [];
    // How it adds up.
    if (future) {
      const add = ["upt", "flex", "standard"].map((k) => [k, bal[k] - now[k]]).filter((x) => x[1]);
      det.push(`Now: UPT ${D(now.upt)} · Flexible ${D(now.flex)} · Standard ${D(now.standard)}.`);
      if (add.length) det.push(`Change by then: ${add.map((x) => `${SHORT[x[0]]} ${x[1] > 0 ? "+" : "−"}${D(Math.abs(x[1]))}`).join(" · ")}.`);
      const earnDays = [], adds = T.autoAdds(S);
      let earnSum = 0;
      if (!adds) det.push("What you earn before then isn't counted: Timely only changes your balances when you type them in (Settings → Current balances).");
      for (let x = ctx.today; x < d0 && adds; x++) {
        const p = T.dayPlan(x, S, ctx.DAYS);
        if (p.working && p.worked.total > 0) { const e = T.uptEarned(p.worked.total, S); earnSum += e; earnDays.push(`${T.WEEKDAYS[T.weekday(x)]} ${md(x)} +${D(e)}`); }
      }
      if (earnDays.length > 6) det.push(`UPT from ${plural(earnDays.length, "shift")} before then: +${D(earnSum)} (${earnDays.slice(0, 4).join(" · ")} …).`);
      else if (earnDays.length) det.push(`UPT from shifts before then: ${earnDays.join(" · ")}.`);
      const acc = adds ? T.accrualOn(d0, S) : { flex: 0, std: 0 };
      if (acc.flex || acc.std) det.push(`Your weekly PTO (+${D(acc.flex)} Flexible, +${D(acc.std)} Standard) posts at 12:00 AM ${wd}, so it's counted for this shift.`);
    }
    if (!dp.working) {
      det.push(`You're off ${fd(d0)}.`);
      return A(short, det.join("<br>"), { chips: ["When will I have 20 hours Flexible?"], memo: { topic: "leave", dn: future ? d0 : null } });
    }
    if (later) det.push(`PTO that posts at 12:00 AM during the shift can only cover time after midnight. It can't cover time before 12:00 AM (like 11:59 PM–1:00 AM) unless you have other time for the part before midnight.`);
    const opts = planOpts(ctx, { bal, later, mode: "earliest" });
    const co = T.callOffPlan(opts);
    const r = T.leavePlan(opts);
    const { rate, diff } = rates(ctx);
    // One plain line on how the leave time was worked out, right under it.
    const howLine = (rr) => {
      const pl = rr.plan, pto = pl.flex + pl.standard, earned = rr.sameShiftUpt || 0;
      const used = [pl.upt ? `${D(pl.upt)} UPT` : "", pto ? `${D(pto)} PTO` : ""].filter(Boolean).join(" + ");
      let h = `How: leaving at ${C(rr.target)} means you're out <b>${D(rr.required)}</b> (until ${C(rr.shift.end)}${rr.beforeLunch ? ", with the 30-minute lunch" : ""}), covered by ${used}.`;
      if (earned && pl.upt) h += ` For UPT you have ${D(rr.b.rawUpt)} now + <b>${D(earned)}</b> you'll earn working until ${C(rr.target)} (it's added when you clock out) = ${D(rr.b.rawUpt + earned)}, enough for ${D(pl.upt)} (UPT goes in ${blk}-minute blocks).`;
      else if (pl.upt) h += ` UPT is used in ${blk}-minute blocks.`;
      if (rr.target === rr.earliest && rr.exactEarliest < rr.earliest) h += ` That's rounded up to the quarter hour: to the minute it's ${C(rr.exactEarliest)} (turn on <b>Use every minute</b> in the leave planner).`;
      const kk = rr.keep || {}, kt = [["UPT", kk.upt], ["Flexible", kk.flex], ["Standard", kk.standard]].filter((x) => x[1] > 0);
      if (kt.length) h += ` Your safeguards stay untouched: ${kt.map((x) => `${D(x[1])} ${x[0]}`).join(", ")}.`;
      return `<p class="small how">${h}</p>`;
    };
    let offer = null, chips = [];
    const memoBase = { topic: "leave", dn: future ? d0 : null };
    if (co.ok) {
      short += `<p class="verdict good">✅ You can call off this whole shift.</p>${slotsHtml(co.slots, `What to put in for ${wd}:`)}`;
      det.push(`A full shift is ${D(co.need)} of paid time (lunch isn't paid). PTO is paid, UPT is unpaid.`);
      offer = { q: `Book ${md(d0)} off`, ask: `Want me to mark ${wd} off on your calendar?` };
      chips = [`Earliest I can leave ${wd}?`, "If I leave at 2 AM?"];
    } else if (r.ok && r.required > 0) {
      if (o.callOff) short += `<p class="verdict">❌ Not enough to call off the whole shift${co.short > 0 ? `: you'd need ${D(co.short)} more` : ""}.</p>`;
      short += `<p class="verdict good">✅ ${o.callOff ? "But you" : "You"} can leave early at <b>${C(r.target)}</b>.</p>${howLine(r)}${slotsHtml(r.slots, `What to put in for ${wd}:`)}`;
      if (r.lunchSafe) det.push(`Your time runs out at ${C(r.lunchSafe.from)}, during lunch. Clock back in at ${C(r.shift.le)} and leave at ${C(r.lunchSafe.to)} to be safe.`);
      if (r.beforeLunch) det.push("You leave before lunch, so the 30-minute lunch counts as part of the time you're out.");
      if (co.short) det.push(`To call off the whole shift you'd need ${D(co.short)} more.`);
      if (r.sameShiftUpt && r.plan.upt) det.push(`UPT left after you clock out: ${TL(ctx, "upt", Math.max(0, r.b.rawUpt + r.sameShiftUpt - r.plan.upt))}.`);
      det.push(`You'd work ${D(r.worked)} and earn ${D(r.earned)} UPT.${rate ? ` Pay: about ${M((r.worked / 60) * (rate + diff))} for time worked${r.plan.flex + r.plan.standard ? ` + ${M(((r.plan.flex + r.plan.standard) / 60) * (rate + (S.pay.diffOnPto ? diff : 0)))} PTO` : ""}.` : ""}`);
      offer = { go: { label: "Open the leave planner", go: "plan", day: future ? T.dstr(d0) : null }, say: `Opening the leave planner for ${wd}.`, ask: `Want me to open the leave planner set to ${wd}?` };
      chips = ["If I leave at 3 AM?", `Can I call off ${wd}?`];
    } else {
      const gr = r.inGrace ? ` That's the ${S.schedule.eosGrace || 5}-minute grace at the end of your shift.` : "";
      if (o.callOff) short += `<p class="verdict">❌ Not enough to call off the whole shift${co.short > 0 ? `: you'd need ${D(co.short)} more` : ""}.</p>`;
      short += `<p class="verdict">You can leave at <b>${C(r.target)}</b>.${gr} There isn't enough time saved to leave any earlier.</p>`;
      if (r.fullEarned) det.push(`Each full shift earns about ${D(r.fullEarned)} UPT. Once you have ${blk} minutes you can leave ${blk} minutes earlier (UPT is used in ${blk}-minute blocks).`);
      offer = { q: `When will I have 1 hour UPT?`, ask: "Want me to tell you when you'll have an hour saved?" };
      chips = ["How much UPT do I have?"];
    }
    const pOff = [ctx.plan.useUpt ? "" : "UPT", ctx.plan.useFlex ? "" : "Flexible", ctx.plan.useStd ? "" : "Standard"].filter(Boolean);
    if (pOff.length) det.push(`Not using: ${pOff.join(", ")} (turned off with the switches above, or in the leave planner).`);
    short += `<p class="ask-q">${offer.ask}</p>`;
    return A(short, det.join("<br>"), {
      actions: [{ label: "Open the leave planner", go: "plan", day: future ? T.dstr(d0) : null }],
      chips: ["Yes", "No"].concat(chips).slice(0, 4), memo: Object.assign(memoBase, { offer }), banks: true,
    });
  }

  // Several days off together: each day uses what's left after the ones before it.
  function coverSeq(ctx, list, days) {
    const S = ctx.S, got = [], miss = [], total = { upt: 0, flex: 0, standard: 0 };
    list.forEach((d) => {
      const p = T.dayPlan(d, S, days);
      if (!p.working) return;
      const sb = T.shiftBalances(d, S, days, ctx.today);
      const co = T.callOffPlan(planOpts(ctx, { bal: sb.bal, later: sb.later, mode: "earliest" }));
      if (!co.ok) { miss.push({ d, short: co.short, bal: sb.bal }); return; }
      const pl = co.plan;
      days[T.dstr(d)] = Object.assign({}, days[T.dstr(d)] || {}, { type: pl.flex || pl.standard ? "pto" : "upt", flex: pl.flex || 0, std: pl.standard || 0, upt: pl.upt || 0 });
      total.upt += pl.upt || 0; total.flex += pl.flex || 0; total.standard += pl.standard || 0;
      got.push({ d, pl });
    });
    return { got, miss, total };
  }
  // Can this shift be swapped to a day you're not trying to get off?
  function swapFor(ctx, d, days, want) {
    const S = ctx.S, p = T.dayPlan(d, S, days);
    if (!p.working || !p.shift) return null;
    const cc = T.changeCheck("swap", d, p.shift.start, ctx.now, S, days);
    if (!cc.checks.every((c) => c.ok || c.swapWith)) return null;
    const so = T.swapOptions(d, p.shift.start, ctx.now, S, days);
    const opts = so.options.filter((o) => o.ok && !want.has(o.dn)).map((o) => o.dn);
    return opts.length ? { d, to: opts[0], opts } : null;
  }
  // Mix swaps and time off: at most one swap a week (the swap-or-cover rule), time for the rest.
  function mixPlan(ctx, dns, also) {
    const S = ctx.S, want = new Set(dns.concat(also || []));
    const work = dns.filter((d) => d >= ctx.today && T.dayPlan(d, S, ctx.DAYS).working).sort((a, b) => a - b);
    const timeOnly = coverSeq(ctx, work, Object.assign({}, ctx.DAYS));
    const weeks = [];
    work.forEach((d) => { const ws = T.weekStartOf(d, S.payroll.weekStart); if (weeks.indexOf(ws) < 0) weeks.push(ws); });
    let days = Object.assign({}, ctx.DAYS);
    const swaps = [];
    weeks.forEach((ws) => {
      const inWeek = work.filter((d) => T.weekStartOf(d, S.payroll.weekStart) === ws);
      let best = null;
      inWeek.forEach((d) => {
        const sw = swapFor(ctx, d, days, want);
        if (!sw) return;
        const tmp = Object.assign({}, days);
        tmp[T.dstr(d)] = Object.assign({}, tmp[T.dstr(d)] || {}, { type: "off", event: "swap" });
        tmp[T.dstr(sw.to)] = Object.assign({}, tmp[T.dstr(sw.to)] || {}, { type: "regular", event: "swap" });
        const rest = work.filter((x) => !swaps.some((y) => y.d === x) && x !== d);
        const c = coverSeq(ctx, rest, Object.assign({}, tmp));
        const score = c.got.length * 1e6 - c.total.upt;
        if (!best || score > best.score) best = { sw, tmp, score };
      });
      if (best) { swaps.push(best.sw); days = best.tmp; }
    });
    const rest = work.filter((x) => !swaps.some((y) => y.d === x));
    const mix = coverSeq(ctx, rest, Object.assign({}, days));
    return { work, timeOnly, swaps, mix, offMix: swaps.length + mix.got.length };
  }
  function mixHtml(ctx, m) {
    const wd = (d) => `${T.WEEKDAYS[T.weekday(d)]}, ${md(d)}`;
    const li = m.swaps.map((s) => `<li>🔁 <b>Swap ${wd(s.d)}</b>: work ${wd(s.to)} instead (no time needed, no pay lost)</li>`)
      .concat(m.mix.got.map((g) => `<li>⏰ <b>Use time for ${wd(g.d)}</b>: ${usedLine(g.pl)}</li>`))
      .concat(m.mix.miss.map((x) => `<li>❌ ${wd(x.d)}: still ${D(x.short)} short</li>`));
    return `<ul>${li.join("")}</ul>`;
  }
  /* ---------- reminders ---------- */
  function whenText(ctx, at) {
    const d = new Date(at), dn = T.fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const left = at - ctx.now;
    const clock = C(d.getHours() * 60 + d.getMinutes());
    if (left < 60e3) return `in ${Math.max(1, Math.round(left / 1000))} seconds`;
    if (left < 3600e3) return `in ${plural(Math.round(left / 60e3), "minute")} (${clock})`;
    return `${dn === ctx.today ? "today" : dn === ctx.today + 1 ? "tomorrow" : fd(dn)} at ${clock}`;
  }
  // Reminders in a chat: "remind House tomorrow at 9 AM to pay rent", "remind @sam Friday at 5 PM to pay me back",
  // "remind Roommates every Monday at 8 PM to take out the trash". Posted in that chat for everyone, so it goes to the server (r.net).
  function chatRemind(ctx, t, dates, times) {
    const o = String(ctx._orig || t).trim().replace(/[’‘]/g, "'"), lo = o.toLowerCase();
    const m = /^(?:please |can you |could you |hey |timely,? )*(?:(?:set|add|make) (?:a |an )?(?:reminder|alarm) (?:in|for|to)|remind)\s+(?:everyone in |the group |the )?(.+)$/.exec(lo);
    if (!m || /^(me|myself|us|you)\b/.test(m[1])) return null;
    let target = null, rest = "";
    const gs = (ctx.groups || []).slice().sort((a, b) => b.name.length - a.name.length);
    const g = gs.find((x) => m[1].startsWith(x.name.toLowerCase()) && !/[a-z0-9]/.test(m[1].charAt(x.name.length) || " "));
    if (g) { target = { group: g.id, name: g.name }; rest = m[1].slice(g.name.length).replace(/^\s*(group|chat|gc)\b/, ""); }
    else {
      const h = /^([@#][a-z0-9_.-]{3,20})\b/.exec(m[1]);
      const known = (ctx.people || []).map((p) => p && p.username).filter(Boolean).sort((a, b) => b.length - a.length).find((u) => m[1].startsWith(u.toLowerCase()) && !/[a-z0-9_]/.test(m[1].charAt(u.length) || " "));
      if (h) { target = { with: h[1].replace(/\.+$/, ""), name: h[1].replace(/\.+$/, "") }; rest = m[1].slice(h[1].length); }
      else if (known) { target = { with: "@" + known, name: known }; rest = m[1].slice(known.length); }
      else {
        // A name typed without the @, when a time or "to …" follows: "remind sam friday at 5 pm to pay me back".
        // Or "remind kate to pay me back friday at 5 pm".
        const p = /^([a-z][\w.-]{2,19})\s+(?=(?:tomorrow|tonight|today|this|in|on|at|every|daily|weekly|monthly|nightly|next|mon|tues|wed|thur|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d|to\b))/.exec(m[1]);
        if (p && !/^(to|about|that|of|everyone|people|them|him|her|someone|myself|everybody|anyone|somebody|it|this|that|my|the|a|an)$/.test(p[1]) && /\bto\b/.test(m[1])) { target = { with: "@" + p[1], name: p[1], bare: true }; rest = m[1].slice(p[1].length); }
      }
    }
    if (!target) return null;
    if (/^\s*about\b/.test(rest) && /\bdue\b|\$\s?\d/.test(rest)) return null; // "remind @sam about rent $900 due Dec 27": a bill message
    let repeat = "none";
    if (/\b(every ?day|daily|each day|every night|nightly)\b/.test(rest)) repeat = "day";
    else if (/\b(every ?week|weekly|each week|every (mon|tues|wednes|thurs|fri|satur|sun)day)\b/.test(rest)) repeat = "week";
    else if (/\b(every ?month|monthly|each month|every month)\b/.test(rest)) repeat = "month";
    const timed = times.length || dates.length || /\b(tomorrow|tonight|today|this (morning|afternoon|evening)|in (a|an|one|a few|a couple( of)?|\d+(\.\d+)?)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)|every|daily|weekly|monthly|nightly)\b/.test(rest);
    // "remind @sam about rent" with no time: the bill message (billTo), not a chat reminder.
    if (!timed && !target.group) return null;
    if (!ctx.me && target.bare && timed) {
      // No account: Timely can't reach Kate, but it can remind you to ask her.
      const nm = target.name.charAt(0).toUpperCase() + target.name.slice(1);
      const q2 = /^\s*to\b/.test(rest) ? `remind me to ask ${nm} ${rest.trim()}` : `remind me ${rest.trim().replace(/\bto\b/, `to ask ${nm} to`)}`;
      return R(`I can only send reminders to people who use Timely, and you'd need an account too. Want me to remind <b>you</b> to ask ${esc(nm)} instead?`,
        { chips: ["Yes", "No"], actions: [{ label: "Open messages", go: "messages" }], memo: { offer: { q: q2 } } });
    }
    delete target.bare;
    if (!ctx.me) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
    rest = rest.replace(/\b(every ?day|daily|each day|nightly|every ?week|weekly|each week|every ?month|monthly|each month)\b/g, " ").replace(/\bevery (?=(mon|tues|wednes|thurs|fri|satur|sun)day)/g, "on ").replace(/\bevery night\b/g, "tonight").replace(/\s+/g, " ").trim();
    if (!timed) return R(`Sure! When should I remind <b>${esc(target.name)}</b>? Like “remind ${esc(target.name)} tomorrow at 9 AM to pay rent” or “remind ${esc(target.name)} every Monday at 8 PM to take out the trash”.`, { actions: [{ label: "Open chat", go: "messages", with: target.group ? "g:" + target.group : target.with }] });
    let nightDefault = false;
    if (repeat === "day" && !times.length && !/\btonight\b/.test(rest)) nightDefault = true;
    const r = reminders(Object.assign({}, ctx, { memo: {} }), `remind me ${rest}`, dates, nightDefault ? [{ min: 540, ampm: true }] : times);
    if (!r) return null;
    if (!r.apply) return r.memo && r.memo.topic === "remindwhen" ? R(`When should I remind <b>${esc(target.name)}</b>? Like “tomorrow at 9 AM” or “Friday at 5 PM”.`) : r;
    const st = { S: { reminders: [] } }; r.apply(st);
    const rem = st.S.reminders[st.S.reminders.length - 1];
    if (rem) { rem.text = rem.text.replace(/^[\s:,;–-]+/, ""); rem.text = rem.text.charAt(0).toUpperCase() + rem.text.slice(1); }
    if (!rem || !rem.text || rem.text === "Reminder from Timely") return R(`What should I remind <b>${esc(target.name)}</b> about? Say it like “remind ${esc(target.name)} tomorrow at 9 AM <b>to pay rent</b>”.`);
    return R("", { net: Object.assign({ type: "rset", text: rem.text, at: rem.at, repeat }, target), memo: {} });
  }
  function reminders(ctx, t, dates, times) {
    const S = ctx.S, list = (S.reminders || []).filter((r) => !r.fired || ctx.now - r.at < 864e5);
    const NOTE = (S.notify ? "" : "<br><span class=\"muted small\">Say “notifications on” so it also reaches your phone when the app is closed.</span>");
    // Quiet hours: "quiet hours 7am to 3pm", "quiet hours off".
    if (/\bquiet (hours?|time|mode)\b|\bdo not disturb\b|\bdnd\b/.test(t) && !/\bwhat\b.*\?$/.test(t)) {
      const np = Object.assign({ off: [] }, S.notifPrefs || {}), q = Object.assign({ on: false, rem: true }, np.quiet || {});
      const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const say = (m) => C(m);
      if (/\b(off|stop|end|disable|cancel|no more)\b/.test(t)) return R("🔔 Quiet hours are off. Notifications come right away again.", { apply: (st) => { st.S.notifPrefs = Object.assign({}, np, { quiet: Object.assign({}, q, { on: false }) }); }, actions: [{ label: "Notification settings", go: "setup", open: "notifCard" }] });
      if (times.length >= 2) {
        const from = hm(times[0].min), to = hm(times[1].min);
        if (from === to) return R("Those are the same time. Try “quiet hours 10 PM to 7 AM”.");
        return R(`🌙 Quiet hours set: <b>${say(times[0].min)} to ${say(times[1].min)}</b>. Notifications wait until then and come as one summary${q.rem !== false ? ". Your reminders still come through" : ""}.`,
          { apply: (st) => { st.S.notifPrefs = Object.assign({}, np, { quiet: Object.assign({}, q, { on: true, from, to }) }); }, actions: [{ label: "Notification settings", go: "setup", open: "notifCard" }] });
      }
      if (/\b(on|start|turn on|enable|set)\b/.test(t)) return R(`🌙 Quiet hours are on${q.from && q.to ? `, ${say(+q.from.slice(0, 2) * 60 + +q.from.slice(3))} to ${say(+q.to.slice(0, 2) * 60 + +q.to.slice(3))}` : ""}. Change the times in Settings → Notifications, or tell me like “quiet hours 7 AM to 3 PM”.`,
        { apply: (st) => { st.S.notifPrefs = Object.assign({}, np, { quiet: Object.assign({}, q, { on: true }) }); }, actions: [{ label: "Notification settings", go: "setup", open: "notifCard" }] });
      return R(q.on ? `🌙 Quiet hours are on. Change them in Settings → Notifications, or say “quiet hours off”.` : "Quiet hours hold your phone notifications for a while (like when you sleep), then send one summary. Say “quiet hours 7 AM to 3 PM”.",
        { actions: [{ label: "Notification settings", go: "setup", open: "notifCard" }] });
    }
    // One kind of phone notification on or off: "turn off message notifications", "no more bill alerts", "payday notifications on".
    {
      const switching = /\b(turn|switch|put)\b.*\b(on|off)\b|\b(on|off)$|\b(mute|unmute|stop|enable|disable|no more|don'?t (send|notify))\b/.test(t);
      const about = /\b(notifications?|notifs?|alerts?|heads[- ]?ups?|pings?)\b/.test(t);
      const KIND = [["group", /\bgroups?( chats?| messages?)?\b/, "group chats"], ["sbill", /\bshared bills?\b/, "shared bills"], ["iou", /\bborrowed funds?\b|\bious?\b/, "Borrowed Funds"],
        ["msg", /\b(direct )?messages?\b|\bdms?\b|\btexts?\b|\bchats?\b/, "messages"], ["due", /\bbills?\b|\bdue dates?\b/, "bill due dates"], ["shift", /\bshifts?\b/, "shift heads-ups"],
        ["pay", /\bpay ?days?\b|\bpaychecks?\b|\bpay\b/, "payday"], ["admin", /\badmin\b|\bbroadcasts?\b/, "notes from the Admin"], ["sec", /\bsign[- ]?ins?\b|\blog ?ins?\b|\bsecurity\b/, "sign-in alerts"], ["rem", /\breminders?\b/, "reminders"]];
      const hit = switching && about ? KIND.find((k) => k[1].test(t)) : null;
      if (hit) {
        const off = /\boff\b|\bmute\b(?!.*unmute)|\bstop\b|\bdisable\b|\bno more\b|\bdon'?t\b/.test(t) && !/\bunmute\b|\bturn (them |it )?on\b|\benable\b/.test(t);
        const np = Object.assign({ off: [] }, S.notifPrefs || {}), list = (Array.isArray(np.off) ? np.off : []).filter((k) => k !== hit[0]);
        if (off) list.push(hit[0]);
        return R(off ? `🔕 Okay, no phone notifications for <b>${hit[2]}</b>. They still show in the 🔔 list here.` : `🔔 Okay, phone notifications for <b>${hit[2]}</b> are on.${S.notify ? "" : " Say “notifications on” too, so they reach your phone."}`,
          { apply: (st) => { st.S.notifPrefs = Object.assign({}, np, { off: list }); }, actions: [{ label: "Notification settings", go: "setup", open: "notifCard" }] });
      }
    }
    // Notifications on/off.
    const nOn = /\b(turn|switch|put) (on|off) (my |the |phone )?(notifications?|alerts?)\b|\b(notifications?|alerts?) (on|off)\b|\b(enable|disable|allow|stop|mute|unmute|no more) (phone |the )?(notifications?|alerts?)\b|\bnotify me\b$/.exec(t);
    if (nOn && !/\bbills?\b|\b(rent|phone bill)\b/.test(t)) {
      const off = /\boff\b|disable|stop|mute(?!.)|no more/.test(t) && !/unmute/.test(t);
      return R(off ? "🔕 Okay, phone notifications are off. Reminders still show on my red badge and in this chat." : "🔔 Notifications on! If your phone asks, tap <b>Allow</b>. I'll send your reminders to your phone, even when the app is closed, and send a test one right now. On iPhone this works from the Home Screen app. The red badge on me shows how many are waiting.",
        { apply: (st) => { st.S.notify = !off; }, notify: off ? "off" : "on", chips: off ? ["Notifications on"] : ["Remind me in 1 minute to test", "What are my reminders?"] });
    }
    if (/\b(clear|delete|cancel|remove|stop) (all )?(my |the )?(reminders?|alarms?)\b|\b(cancel|delete|remove) (that|the last) reminder\b/.test(t)) {
      const up = list.filter((r) => !r.fired);
      if (!up.length) return R("You don't have any reminders to clear.");
      const last = /\b(that|the last|reminder)\b/.test(t) && !/\b(all|reminders)\b/.test(t);
      const gone = last ? [up.sort((a, b) => b.id.localeCompare(a.id))[0]] : up;
      return R(last ? `Okay, canceled “${esc(gone[0].text)}”.` : `Okay, cleared ${plural(gone.length, "reminder")}.`,
        { apply: (st) => { st.S.reminders = (st.S.reminders || []).filter((r) => !gone.some((g) => g.id === r.id)); }, chips: ["Undo"] });
    }
    // List / clear.
    if (/\b(what|which|show|list|see|any|my) (are )?(my )?(reminders|alarms)\b|\breminders\??$/.test(t) && !/\b(remind me|set|add)\b/.test(t)) {
      const up = list.filter((r) => !r.fired).sort((a, b) => a.at - b.at);
      if (!up.length) return R("You don't have any reminders set. Try “remind me in 3 days to call the bank” or “remind me 30 minutes before my shift”.", { chips: ["Remind me before my shift", "Notifications on"] });
      return R(`⏰ Your reminders:<ul>${up.map((r) => `<li><b>${esc(r.text)}</b>: ${whenText(ctx, r.at)}</li>`).join("")}</ul>`, { chips: ["Clear my reminders"] });
    }
    // Set one: "remind me in 5 seconds", "remind me in 3 days to pay rent", "remind me at 5 pm", "remind me tomorrow", "before my shift".
    if (!/^(please |can you |could you |hey |timely,? )*(remind|alert|ping|notify|message|text) me\b|\b(set|add|make) (a |an )?(reminder|alarm)\b/.test(t)) return null;
    const TIME_BITS = /\b(in|within) (a|an|one|a few|a couple( of)?|\d+(\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?)\b|\b\d+\s*(minutes?|mins?|hours?|hrs?)\s+before (my |the |next )?(next )?shift\b|\bbefore (my |the |next )?(next )?shift\b|\b(at|by) \d{1,2}(:\d\d)?\s*(am|pm|a|p)?\b|\b\d{1,2}(:\d\d)?\s*(am|pm)\b|\b(tomorrow|tonight|today|this (morning|afternoon|evening))\b|\b(on )?(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?)(day)?\b|\b(on )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(st|nd|rd|th)?\b|\b(on )?the \d{1,2}(st|nd|rd|th)\b/g;
    const rest = t.replace(/^.*?\b(remind|alert|ping|notify|message|text) me\b|^.*?\b(reminder|alarm)\b/, "").replace(TIME_BITS, " ").replace(/\s+/g, " ").trim();
    const what = /^(?:(to|about|that|for|of)\s+)?(.*)$/.exec(rest);
    let text = what && what[2] ? what[2].replace(/[?.!]+$/, "").trim() : "";
    const prep = what && what[1] === "about" ? "about" : "to";
    if (/^(it|that|this)$/.test(text) && ctx.memo.lastQ) text = ctx.memo.lastQ;
    // A bill named in it (names with no letters or digits, like "⚡", can't be matched by name).
    const bill = text && (S.bills || []).find((b) => { const n = String(b.name || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim(); return n.length >= 2 && new RegExp(`\\b${n}\\b`).test(text); });
    const units = /\bin\s+(a|an|one|a few|a couple( of)?|\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?)\b/.exec(t);
    let at = null;
    const base = new Date(ctx.now);
    if (units) {
      const n = /^(a|an|one)$/.test(units[1]) ? 1 : /few/.test(units[1]) ? 3 : /couple/.test(units[1]) ? 2 : +units[1];
      const u = units[3][0], ms = { s: 1e3, m: 60e3, h: 3600e3, d: 864e5, w: 6048e5 }[u];
      at = ctx.now + n * ms;
    } else if (/\bbefore (my |the |next )?(next )?shift\b/.test(t)) {
      let d = ctx.today, p = null, found = false;
      for (; d <= ctx.today + 14; d++) { p = T.dayPlan(d, S, ctx.DAYS); if (p.working && p.shift && T.localMs(d, p.shift.start) > ctx.now + 60e3) { found = true; break; } }
      if (!found) return R("I don't see a shift in the next 2 weeks, so there's nothing to remind you before. Pick a time instead, like “tomorrow at 5 PM”, or check your work days in Settings.", { chips: ["In 1 hour", "Tomorrow at 9 AM"], actions: [{ label: "Open schedule settings", go: "setup", open: "setSchedule" }] });
      const dur = T.findDuration(t) || 30;
      at = T.localMs(d, p.shift.start) - dur * 60e3;
      if (at <= ctx.now) at = ctx.now + 5e3;
      if (!text) text = `Your shift starts at ${C(p.shift.start)}`;
    } else if (times.length || dates.length || /\b(tomorrow|tonight)\b/.test(t)) {
      let dn = dates.length ? dates[0] : /\btomorrow\b/.test(t) ? ctx.today + 1 : ctx.today;
      let min = times.length ? times[0].min : /\btonight\b/.test(t) ? 20 * 60 : 9 * 60;
      if (times.length && !times[0].ampm && min < 12 * 60) { const pm = T.localMs(dn, min + 720); if (T.localMs(dn, min) <= ctx.now && pm > ctx.now) min += 720; }
      at = T.localMs(dn, min);
      if (at <= ctx.now && !dates.length) at = T.localMs(dn + 1, min);
    }
    if (at == null) {
      if (bill) return null; // "remind me about rent": the bill reminder
      return R(`Sure! When should I remind you${text ? ` ${prep} <b>${esc(text)}</b>` : ""}? Like “in 10 minutes”, “tomorrow at 5 PM” or “30 minutes before my shift”.`, { chips: ["In 1 hour", "Tomorrow at 9 AM", "Before my shift"], memo: { topic: "remindwhen", text: prep === "about" ? `about ${text}` : text } });
    }
    if (at <= ctx.now) return R("That time already passed. Try a time later today or another day.");
    if (!text) text = "Reminder from Timely";
    text = (prep === "about" && !/^about /.test(text) ? `About ${text}` : text.charAt(0).toUpperCase() + text.slice(1));
    const rem = { id: "r" + ctx.now.toString(36) + Math.random().toString(36).slice(2, 5), at, text };
    return R(`⏰ Okay! I'll remind you <b>${whenText(ctx, at)}</b>: “${esc(text)}”.${NOTE}`,
      { apply: (st) => { st.S.reminders = (st.S.reminders || []).filter((r) => !r.fired || Date.now() - r.at < 864e5).concat([rem]); }, chips: ["What are my reminders?", "Undo"], memo: {} });
  }
  function swapPlusTime(ctx, sd, others) {
    const S = ctx.S, want = new Set([sd].concat(others));
    const wd = (d) => `${T.WEEKDAYS[T.weekday(d)]}, ${md(d)}`;
    const li = [];
    let days = Object.assign({}, ctx.DAYS), swapOk = false;
    const p = T.dayPlan(sd, S, days);
    if (!p.working) li.push(`<li>🔁 You're already off ${wd(sd)}, so no swap is needed.</li>`);
    else {
      const sw = swapFor(ctx, sd, days, want);
      if (sw) {
        swapOk = true;
        li.push(`<li>✅ <b>Swap ${wd(sd)}</b>: work ${sw.opts.slice(0, 3).map(wd).join(" or ")} instead (no time needed).</li>`);
        days[T.dstr(sd)] = Object.assign({}, days[T.dstr(sd)] || {}, { type: "off", event: "swap" });
        days[T.dstr(sw.to)] = Object.assign({}, days[T.dstr(sw.to)] || {}, { type: "regular", event: "swap" });
      } else {
        const cc = T.changeCheck("swap", sd, p.shift.start, ctx.now, S, days);
        const bad = cc.checks.filter((c) => !c.ok).map((c) => c.detail || c.label);
        li.push(`<li>❌ <b>Can't swap ${wd(sd)}</b>: ${esc(bad[0] || "no open day that week to move it to")}.</li>`);
      }
    }
    const c = coverSeq(ctx, others.filter((d) => d >= ctx.today).sort((a, b) => a - b), days);
    others.forEach((d) => {
      const g = c.got.find((x) => x.d === d), m = c.miss.find((x) => x.d === d);
      if (g) li.push(`<li>✅ <b>Use time for ${wd(d)}</b>: ${usedLine(g.pl)}</li>`);
      else if (m) li.push(`<li>❌ <b>${wd(d)}</b>: not enough time (${D(m.short)} short)</li>`);
      else if (!T.dayPlan(d, S, ctx.DAYS).working) li.push(`<li>👍 You're already off ${wd(d)}.</li>`);
    });
    const allOk = (swapOk || !p.working) && !c.miss.length;
    const sameWeek = others.some((d) => T.weekStartOf(d, S.payroll.weekStart) === T.weekStartOf(sd, S.payroll.weekStart));
    const head = allOk ? "✅ Yes, that works:" : "Here's how that plan looks:";
    return A(`${head}<ul>${li.join("")}</ul>`, `Time off is checked after the swap, using what you'll have by each day.${sameWeek ? " Using PTO isn't a schedule change, so it doesn't count against your one swap or cover that week." : ""}`,
      { chips: [`Can I swap ${T.WEEKDAYS[T.weekday(sd)]}?`].concat(others.slice(0, 1).map((d) => `What do I put in for ${T.WEEKDAYS[T.weekday(d)]}?`)), memo: { topic: "swap", dn: sd, dns: [sd].concat(others) } });
  }
  // "Can I call any of those days off?": each shift checked on its own.
  function callOffMany(ctx, dns, label) {
    const S = ctx.S;
    dns = dns.filter((d) => d >= ctx.today && T.dayPlan(d, S, ctx.DAYS).working).slice(0, 7);
    if (!dns.length) return R(`You don't have any shifts left ${label || "then"}.`, { chips: ["Next week?"] });
    let ok = 0;
    const rows = dns.map((d) => {
      const sb = T.shiftBalances(d, S, ctx.DAYS, ctx.today);
      const o = planOpts(ctx, { bal: sb.bal, later: sb.later, mode: "earliest" });
      const co = T.callOffPlan(o), r = T.leavePlan(o);
      const nm = `<b>${fd(d)}</b>`;
      if (co.ok) { ok++; return `<li>✅ ${nm}: you can call off (${usedLine(co.plan)})</li>`; }
      return `<li>❌ ${nm}: ${D(co.short)} short. ${r.ok && r.required > 0 ? `You could leave early at <b>${C(r.target)}</b>.` : `Earliest out is ${C(r.target)} (grace).`}</li>`;
    });
    const n = dns.length;
    const m = n > 1 ? mixPlan(ctx, dns) : null;
    const tog = m ? m.timeOnly.got.length : ok;
    const b0 = T.shiftBalances(dns[0], S, ctx.DAYS, ctx.today).bal, have = b0.upt + b0.flex + b0.standard;
    const need0 = T.dayPlan(dns[0], S, ctx.DAYS).worked.total;
    let head;
    if (n === 1) head = ok ? "✅ You have enough to call off that shift." : "❌ You don't have enough to call off that shift yet:";
    else if (tog === n) head = `✅ You have enough to call off <b>all ${n}</b> together. It uses ${usedLine(m.timeOnly.total)}.`;
    else if (tog) head = `⚠️ You'll have about <b>${D(have)}</b> by ${T.WEEKDAYS[T.weekday(dns[0])]}, and each shift takes ${D(need0)}. That's enough to call off <b>${tog} of the ${n}</b>, not all of them.`;
    else head = `❌ You don't have enough to call off any of those ${n} shifts yet (about ${D(have)} by ${T.WEEKDAYS[T.weekday(dns[0])]}; a shift takes ${D(need0)}).`;
    if (m && tog < n && m.offMix > tog) head += `<br>💡 <b>Mix it up</b> and get <b>${m.offMix} of ${n}</b> off:${mixHtml(ctx, m)}<span class="muted small">One swap or cover per week. Swaps need 24 hours' notice.</span><br><b>On their own</b> (one at a time):`;
    else if (n > 1 && tog < n) head += "<br><b>On their own</b> (one at a time):";
    // Money: UPT is unpaid.
    const plan = m ? (m.offMix > tog ? m.mix.total : m.timeOnly.total) : null;
    const { rate, diff } = rates(ctx);
    let money = "";
    if (plan && plan.upt && rate) {
      const ws0 = T.weekStartOf(dns[0], S.payroll.weekStart), pc0 = T.paycheck(ws0, S, ctx.DAYS, ctx.today);
      const net = (plan.upt / 60) * (rate + diff) * (pc0.week.gross > 0 ? pc0.ded.net / pc0.week.gross : 0.75);
      money = `<br>💵 That plan uses ${D(plan.upt)} of UPT, which is unpaid: about <b>${M(net)}</b> less take-home.`;
    }
    const firstOk = dns.find((d, i) => /^<li>✅/.test(rows[i]));
    const chips = (firstOk != null ? [`Can I call off ${T.WEEKDAYS[T.weekday(firstOk)]}?`] : []).concat(dns.slice(0, 2).map((d) => `What do I put in for ${T.WEEKDAYS[T.weekday(d)]}?`));
    if ((S.bills || []).length && +S.pay.base > 0) chips.push("Am I fine to call off a shift?");
    return A(`${head}${n > 1 && tog === n ? "" : `<ul>${rows.join("")}</ul>`}${money}`, "Each day is checked on its own, with what you'll have by then. Calling off one uses time the others could have used. Tap a day to see what to put in.",
      { chips: chips.slice(0, 4), memo: { topic: "schedule", dns, dn: dns[0] } });
  }
  function timeBy(ctx, dn, kind, followUp) { return dayAnswer(ctx, dn, { kind, followUp }); }
  // When all your time together (UPT + Flexible + Standard) reaches a total.
  function goalTotal(ctx, minutes, ptoOnly) {
    const S = ctx.S, now = balNow(ctx), tot0 = (ptoOnly ? 0 : now.upt) + now.flex + now.standard;
    const sum = (e) => (ptoOnly ? 0 : e.upt) + e.flex + e.std;
    const what = ptoOnly ? "of PTO (Flexible + Standard)" : "in total";
    if (tot0 >= minutes) return R(`You already have that: <b>${D(tot0)}</b> ${what} (UPT ${D(now.upt)} · Flexible ${D(now.flex)} · Standard ${D(now.standard)}).`, { memo: { topic: "goal", kind: "total" } });
    let found = null;
    for (let d = ctx.today; d <= ctx.today + 730 && found == null; d += 7) {
      const e = T.projectRange(ctx.today, Math.min(d + 6, ctx.today + 730), S, ctx.DAYS, ctx.today, true).endBal;
      if (e && sum(e) >= minutes) {
        for (let x = d; x <= d + 6; x++) { const f = T.projectRange(ctx.today, x, S, ctx.DAYS, ctx.today, true).endBal; if (f && sum(f) >= minutes) { found = { dn: x, b: f }; break; } }
      }
    }
    if (!found) return R(`You won't reach ${D(minutes)} ${what} in the next 2 years at your schedule.`);
    const b = found.b;
    return A(`You'll have <b>${D(minutes)} ${what}</b> on <b>${fd(found.dn, true)}</b>.`, `That day: UPT ${D(b.upt)} · Flexible ${D(b.flex)} · Standard ${D(b.std)} = ${D(b.upt + b.flex + b.std)}.<br>That's ${plural(found.dn - ctx.today, "day")} from now, if you don't use any first. Now you have ${D(tot0)} in total.`,
      { chips: ["When can I call off a shift?", "How much total time do I have?"], memo: { topic: "goal", kind: "total" } });
  }
  // "When can I call off a shift?": the first shift your time covers.
  function firstCallOff(ctx) {
    const S = ctx.S;
    for (let d = ctx.today; d <= ctx.today + 120; d++) {
      if (!T.dayPlan(d, S, ctx.DAYS).working) continue;
      const sb = T.shiftBalances(d, S, ctx.DAYS, ctx.today);
      const co = T.callOffPlan(planOpts(ctx, { bal: sb.bal, later: sb.later, mode: "earliest" }));
      if (co.ok) {
        const b = sb.bal;
        return A(`The first shift you could call off is <b>${fd(d)}</b>${d === ctx.today ? " (today)" : ""}.`, `By then you'll have UPT ${D(b.upt)} · Flexible ${D(b.flex)} · Standard ${D(b.standard)} (${D(b.upt + b.flex + b.standard)} total). A full shift takes ${D(co.need)}.<br>That uses ${usedLine(co.plan)}.`,
          { chips: [`What do I put in for ${T.WEEKDAYS[T.weekday(d)]}?`, "Earliest I can leave tomorrow?"], memo: { topic: "leave", dn: d } });
      }
    }
    return R("At your schedule, you won't have enough for a whole shift in the next 4 months. You can still leave early: ask “earliest I can leave”.", { chips: ["Earliest I can leave?"] });
  }
  // "How much PTO do I get a week?", "when do I get more PTO?"
  function accrualInfo(ctx, t) {
    const S = ctx.S, A2 = S.accrual;
    const wd = T.WEEKDAYS_LONG ? T.WEEKDAYS_LONG[+A2.accrualDay] : T.WEEKDAYS[+A2.accrualDay];
    let next = ctx.today; while (T.weekday(next) !== +A2.accrualDay) next++;
    const shift = T.uptEarned(T.scheduledWorkMin(S), S);
    const h = /\bwhen\b/.test(t) ? `Your next PTO posts <b>${fd(next)}${next === ctx.today ? " (today)" : ""}</b> at 12:00 AM: +${D(+A2.flexWeekly || 0)} Flexible and +${D(+A2.standardWeekly || 0)} Standard.`
      : `Every ${wd} at 12:00 AM you get <b>+${D(+A2.flexWeekly || 0)} Flexible</b> and <b>+${D(+A2.standardWeekly || 0)} Standard</b>. UPT: about <b>${D(shift)}</b> per full shift.`;
    return A(h, `UPT is earned as you work (about ${D(T.uptEarned(60, S))} per hour worked) and is added after you clock out. It caps at ${D(A2.uptCapMin)}.${+A2.flexYearGrant ? ` Every Jan 1 you also get +${D(+A2.flexYearGrant)} Flexible.` : ""} Change these in More → Settings if yours are different.${T.autoAdds(S) ? "" : " I don't add them to your balances on my own, so update those when you check your work app (or turn on “Add what I earn on its own” in More → Settings → Current balances)."}`,
      { chips: ["How much total time do I have?", "When will I have 10 hours total?"] });
  }
  // "What if I call off Friday, how much will I lose?"
  function callOffCost(ctx, dn) {
    const S = ctx.S;
    if (!(+S.pay.base > 0)) return needRate();
    if (!T.dayPlan(dn, S, ctx.DAYS).working) return R(`You're off ${fd(dn)}, so there's nothing to lose.`);
    const ws = T.weekStartOf(dn, S.payroll.weekStart);
    const a = T.paycheck(ws, S, ctx.DAYS, ctx.today);
    const u = T.paycheck(ws, S, withType(ctx.DAYS, dn, "upt"), ctx.today);
    const p = T.paycheck(ws, S, withType(ctx.DAYS, dn, "pto"), ctx.today);
    const lostU = a.ded.net - u.ded.net, lostP = a.ded.net - p.ded.net;
    return A(`Calling off ${fd(dn)} unpaid (UPT) costs about <b>${M(lostU)}</b> take-home from your ${md(u.payDn)} check.`,
      `With PTO instead it's paid, so you'd lose about ${M(Math.max(0, lostP))}${lostP > 0.5 ? " (shift differential and the like)" : ""}.<br>Full check: ${M(a.ded.net)} → ${M(u.ded.net)} with UPT.`,
      { chips: [`Can I call off ${T.WEEKDAYS[T.weekday(dn)]}?`, "Am I fine to call off a shift?"], memo: { topic: "off", dn } });
  }
  function goal(ctx, kind, minutes) {
    if (kind === "total" || kind === "pto") return goalTotal(ctx, minutes, kind === "pto");
    const r = T.whenHave(kind, minutes, ctx.S, ctx.DAYS, ctx.today);
    if (!r) return R(`You won't reach ${D(minutes)} of ${NAME[kind]} in the next 3 years at your schedule.`);
    if (r.already) return R(`You already have that: ${D(balNow(ctx)[kind])} of ${NAME[kind]}.`);
    return A(`You'll have ${D(minutes)} of ${NAME[kind]} on <b>${fd(r.dn, true)}</b>.`, `That's ${plural(r.dn - ctx.today, "day")} from now, if you don't use any first.`,
      { actions: [{ label: "Open the goal finder", go: "earn" }], memo: { topic: "goal", kind } });
  }

  /* ---------- pay ---------- */
  const needRate = () => R("Add your base pay rate first, then I can estimate pay. You can tell me, e.g. “set my pay to $22.50”.", { actions: [{ label: "Open pay settings", go: "setup", open: "setPay" }] });
  function paycheckFor(ctx, dateDn, last) {
    const S = ctx.S;
    if (!(+S.pay.base > 0)) return needRate();
    let ws = T.nextPaycheckWeek(dateDn != null ? dateDn : ctx.today, S);
    if (last && T.paydayFor(ws, S) > ctx.today) ws -= 7;
    const pc = T.paycheck(ws, S, ctx.DAYS, ctx.today);
    const past = pc.payDn < ctx.today;
    const lines = pc.week.lines.filter((l) => l.amount).map((l) => `<li>${l.label}: ${M(l.amount)}</li>`).join("");
    const deds = pc.ded.items.map((x) => `<li>${x.label}: ${M(x.amount)}</li>`).join("");
    const d = `Work week ${md(pc.ws)}–${md(pc.we)}. Gross ${M(pc.week.gross)}:<ul>${lines || "<li>No paid hours</li>"}</ul>Deductions ${M(pc.ded.total)}:<ul>${deds}</ul>${S.deductions.anytime ? "Any Anytime Pay you cashed out comes off this too. " : ""}This is an estimate from your calendar and settings.`;
    const holPay = !past && T.holidayName(pc.payDn, S);
    const days = pc.payDn - ctx.today;
    const when = past ? "" : days === 0 ? " (today)" : days === 1 ? " (tomorrow)" : ` (in ${days} days)`;
    // A few numbers that put the check in context.
    const wk = pc.week, hrs = wk.worked, ot = wk.min.ot + wk.min.dt;
    const facts = [];
    if (hrs) facts.push(`${D(hrs)} worked${ot ? `, ${D(ot)} of it overtime or double time` : ""}`);
    if (hrs && pc.ded.net) facts.push(`about ${M(pc.ded.net / (hrs / 60))} take-home per hour worked`);
    if (pc.week.gross) facts.push(`${Math.round((pc.ded.total / pc.week.gross) * 100)}% goes to taxes and deductions`);
    const normal = T.paycheck(pc.ws, S, {}, ctx.today);
    const diff = pc.ded.net - normal.ded.net;
    if (Math.abs(diff) >= 1) facts.push(`${diff > 0 ? "+" : "−"}${M(Math.abs(diff))} vs. a normal week`);
    const d2 = (facts.length ? `<ul>${facts.map((x) => `<li>${x}</li>`).join("")}</ul>` : "") + d;
    return A(`${past ? "Your last paycheck" : "Your paycheck"} on <b>${fd(pc.payDn)}</b>${when}${holPay ? ` (${holPay}, so it may arrive early)` : ""}: about <b>${M(pc.ded.net)}</b> take-home (likely ${M(pc.ded.net * 0.99)}–${M(pc.ded.net * 1.01)}; ${M(pc.week.gross)} gross).`, d2,
      { actions: [{ label: "Open the Pay tab", go: "pay" }], chips: ["Pay for a VET shift?", "If I work 60 hours a week this month?"], memo: { topic: "pay" } });
  }
  function withType(days, dn, type) {
    const tmp = Object.assign({}, days);
    tmp[T.dstr(dn)] = Object.assign({}, tmp[T.dstr(dn)] || {}, { type });
    return tmp;
  }
  function extraShift(ctx, type, want) {
    const S = ctx.S, P = S.pay, max = S.schedule.maxConsecutive;
    const met = type === "metot" || type === "met";
    const sh = T.shiftTimes(S, { met });
    const w = T.workedSplit(sh).total;
    const c = T.classifyDay({ type, working: true, worked: { total: w, by: {} }, dn: ctx.today + 3650 }, S);
    const { rate, diff } = rates(ctx);
    const name = { vet: "VET shift", metot: "MET Overtime shift", met: "MET shift" }[type];
    const parts = [c.reg ? `${D(c.reg)} regular` : "", c.ot ? `${D(c.ot)} overtime (${P.otMult}×)` : "", c.dt ? `${D(c.dt)} double time (${P.dtMult}×)` : ""].filter(Boolean).join(" + ");
    let gross = 0;
    if (rate) {
      const od = P.diffOnOtDt ? diff : 0;
      gross = (c.reg / 60) * (rate + diff) + (c.ot / 60) * P.otMult * (rate + od) + (c.dt / 60) * P.dtMult * (rate + od);
    }
    let d = `${C(sh.start)}–${C(sh.end)}: ${D(w)} worked = ${parts}. Earns ${D(T.uptEarned(w, S))} UPT.`;
    if (rate) d += `<br>A regular shift is ${M((T.scheduledWorkMin(S) / 60) * (rate + diff))} gross.`;
    const head = rate ? `A ${name} pays about <b>${M(gross)}</b> gross` : `A ${name} is ${D(w)} of overtime pay`;
    if (type === "met") return A(`${head}.`, d + "<br>MET adds 1 hour to a scheduled shift; time past 10 hours is overtime.", { memo: { topic: "extra", type } });
    const label = type === "vet" ? "VET" : "MET Overtime";
    const netFor = (dn) => {
      const ws = T.weekStartOf(dn, S.payroll.weekStart);
      const a = T.paycheck(ws, S, ctx.DAYS, ctx.today), b = T.paycheck(ws, S, withType(ctx.DAYS, dn, type), ctx.today);
      return { net: b.ded.net - a.ded.net, gross: b.week.gross - a.week.gross, payDn: b.payDn, from: a.ded.net, to: b.ded.net };
    };
    // A specific day: "can I pick up VET on Sunday?"
    if (want != null) {
      const p = T.dayPlan(want, S, ctx.DAYS);
      if (p.working) return A(`You're already working ${fd(want)}.`, d, { memo: { topic: "extra", type } });
      const run = T.consecutiveRun(want, S, withType(ctx.DAYS, want, type), true);
      if (run > max) return A(`❌ No, ${fd(want)} would make ${run} days in a row (limit ${max}).`, d, { memo: { topic: "extra", type } });
      if (p.holiday) d += `<br>★ ${p.holiday}: hours on that date pay the holiday premium.`;
      let short = `✅ Yes, you can pick up <b>${fd(want)}</b>`;
      if (rate) { const n = netFor(want); short += `: about <b>+${M(n.net)}</b> take-home`; d += `<br>Adds ${M(n.gross)} gross to the ${fd(n.payDn)} paycheck.`; }
      return A(short + ".", d + `<br>That would be ${plural(run, "day")} in a row.`, { chips: [`Mark ${md(want)} as ${label}`], memo: { topic: "extra", type, dn: want } });
    }
    // Days you could pick up in the next 2 weeks without breaking the days-in-a-row limit.
    const open = [];
    for (let dd = ctx.today + 1; dd <= ctx.today + 14; dd++) {
      const p = T.dayPlan(dd, S, ctx.DAYS);
      if (p.working) continue;
      if (T.consecutiveRun(dd, S, withType(ctx.DAYS, dd, type), true) <= max) open.push({ d: dd, hol: p.holiday });
    }
    let short = head;
    if (open.length && rate) {
      const n = netFor(open[0].d);
      short = `A ${name} adds about <b>${M(n.net)}</b> take-home (${M(gross)} gross)`;
      d += `<br>Picking up ${fd(open[0].d)} takes the ${fd(n.payDn)} paycheck from ${M(n.from)} to ${M(n.to)}.`;
    }
    short += ".";
    if (open.length) {
      short += ` Open days: ${open.slice(0, 3).map((o) => md(o.d)).join(", ")}.`;
      d += `<br>Days you can pick up in the next 2 weeks (${max}-in-a-row limit checked): ${open.slice(0, 6).map((o) => `${T.fmtDate(o.d)}${o.hol ? " ★" : ""}`).join(" · ")}.`;
      if (open.slice(0, 6).some((o) => o.hol)) d += " ★ = holiday premium.";
    } else short += ` No days in the next 2 weeks fit under the ${max}-in-a-row limit.`;
    if (!rate) d += "<br>Add your pay rate to see dollar amounts.";
    return A(short, d, { chips: open.slice(0, 2).map((o) => `Mark ${md(o.d)} as ${label}`), memo: { topic: "extra", type } });
  }
  function holiday(ctx, pick) {
    const S = ctx.S;
    const h = pick ? (T.holidayName(pick.dn, S) ? { dn: pick.dn, name: pick.name } : null) : T.nextHoliday(ctx.today, S);
    if (pick && !h) return R(`${pick.name} isn't one of your paid holidays. You can turn it on in Settings → Paydays, holidays & events.`, { actions: [{ label: "Open holiday settings", go: "setup", open: "setPayroll" }] });
    if (!h) return R("No paid holidays found.", { actions: [{ label: "Open holiday settings", go: "setup", open: "setPayroll" }] });
    const p = T.dayPlan(h.dn, S, ctx.DAYS), prev = T.dayPlan(h.dn - 1, S, ctx.DAYS);
    let worked = 0;
    [prev, p].forEach((x) => { Object.keys(x.worked.by).forEach((k) => { if (x.dn + +k === h.dn) worked += x.worked.by[k]; }); });
    const { rate, diff } = rates(ctx);
    // Holiday Pay comes either way; working it only adds the premium on the hours worked.
    const holPay = rate ? S.pay.holidayHours * (rate + (S.pay.diffOnHoliday ? diff : 0)) : 0;
    const extra = rate ? (worked / 60) * (S.pay.holidayPremMult - 1) * (rate + diff) : 0;
    let short = `★ <b>${h.name}</b> is ${fd(h.dn)}${h.dn > ctx.today ? ` (${plural(h.dn - ctx.today, "day")} away)` : " (today)"}. `;
    short += worked && rate ? `Working it adds about <b>${M(extra)}</b> extra (the ${S.pay.holidayPremMult}× premium), on top of about ${M(holPay)} Holiday Pay you get either way.` : `You get <b>${S.pay.holidayHours} hours Holiday Pay</b>${rate ? ` (about ${M(holPay)})` : ""}.`;
    let d = `You get ${S.pay.holidayHours} hours Holiday Pay whether or not you work. It doesn't count toward weekly overtime.`;
    if (worked) {
      d += `<br>You're scheduled ${D(worked)} on that date (12:00 AM–11:59 PM). Those hours pay ${S.pay.holidayPremMult}× instead of straight time.`;
      d += "<br>If you call out, you keep the Holiday Pay but lose the 1.5× premium.";
    } else d += "<br>You're not scheduled that date. A VET on it would get the holiday premium.";
    return A(short, d, { actions: [{ label: "Open calendar", go: "cal", date: h.dn }] });
  }

  /* ---------- swap / cover ---------- */
  // Pair each "swap"/"cover" word with the dates after it (or before it, if none come first).
  function changeRequests(t, items) {
    const words = [];
    const re = /\b(swap(?:ped|ping)?|cover(?:ed|ing)?|post(?:ed|ing)?)\b/g;
    let m;
    while ((m = re.exec(t))) words.push({ idx: m.index, kind: m[1].startsWith("swap") ? "swap" : "cover" });
    if (!words.length) return [];
    const reqs = [];
    items.forEach((it) => {
      let w = null;
      words.forEach((x) => { if (x.idx <= it.idx) w = x; });
      if (!w) w = words[0];
      reqs.push({ kind: w.kind, dn: it.dn });
    });
    words.forEach((w) => { if (!reqs.some((r) => r.kind === w.kind)) reqs.push({ kind: w.kind, dn: null }); });
    return reqs;
  }
  function change(ctx, t, items) {
    const S = ctx.S, memo = ctx.memo || {};
    const follow = has(t, /\b(also|too|as well|same week|that week|another|then)\b/);
    const sameWeek = has(t, /same week|that week/);
    const prior = follow ? (memo.pending || []).filter((p) => p.ok) : [];
    const reqs = changeRequests(t, items).map((r) => {
      if (r.dn != null) return r;
      if (sameWeek && (prior.length || memo.dn != null)) {
        const ref = prior.length ? prior[prior.length - 1].dn : memo.dn;
        const wk = weekOf(ctx, ref);
        const taken = prior.map((p) => p.dn);
        for (let d = Math.max(wk.ws, ctx.today + 1); d <= wk.we; d++) {
          if (taken.indexOf(d) < 0 && T.dayPlan(d, S, ctx.DAYS).working) return Object.assign(r, { dn: d, guessed: true });
        }
        return Object.assign(r, { dn: Math.max(wk.ws, ctx.today + 1), guessed: true });
      }
      if (has(t, /same day|that day|that shift/) && memo.dn != null) return Object.assign(r, { dn: memo.dn });
      return Object.assign(r, { dn: nextShiftFrom(ctx, ctx.today + 1) || ctx.today + 1, guessed: true });
    });
    // "Swap Friday with Sunday": one trade between a work day and a day off, in the same Sun–Sat week.
    if (reqs.length === 2 && reqs.every((q) => q.kind === "swap" && !q.guessed) && has(t, /\b(with|for|and work|to)\b/) && reqs[0].dn !== reqs[1].dn) {
      const [a, b] = reqs.map((q) => ({ dn: q.dn, p: T.dayPlan(q.dn, S, ctx.DAYS) }));
      if (a.p.working !== b.p.working) {
        const work = a.p.working ? a : b, off = a.p.working ? b : a;
        const wa = weekOf(ctx, work.dn), wb = weekOf(ctx, off.dn);
        if (wa.ws !== wb.ws) {
          return A(`❌ You can't swap <b>${fd(work.dn)}</b> for <b>${fd(off.dn)}</b>: they're in different weeks (${md(wa.ws)}–${md(wa.we)} and ${md(wb.ws)}–${md(wb.we)}). A swap has to stay in the same Sun–Sat week.`,
            "", { chips: [`Can I swap ${T.WEEKDAYS[T.weekday(work.dn)]}?`, `Can I post ${T.WEEKDAYS[T.weekday(work.dn)]} for cover?`], memo: { topic: "swap", dn: work.dn } });
        }
        const cc = T.changeCheck("swap", work.dn, work.p.shift.start, ctx.now, S, ctx.DAYS);
        const so = T.swapOptions(work.dn, work.p.shift.start, ctx.now, S, ctx.DAYS);
        const opt = so.options.find((o) => o.dn === off.dn);
        const other = cc.checks.filter((c) => !c.ok && !c.swapWith).map((c) => c.label.toLowerCase());
        if (opt && opt.ok && !other.length) {
          const dl = Math.min(cc.deadline, T.localMs(off.dn, work.p.shift.start) - (T.isHve(off.dn, S) ? 96 : 24) * 36e5);
          return A(`✅ Yes, you can swap <b>${fd(work.dn)}</b> for <b>${fd(off.dn)}</b>: you'd be off ${T.WEEKDAYS[T.weekday(work.dn)]} and work ${T.WEEKDAYS[T.weekday(off.dn)]} instead. Deadline: <b>${new Date(dl).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</b>.`,
            "Only 1 swap or cover per Sun–Sat week.", { chips: [`I swapped ${md(work.dn)}`], memo: { topic: "swap", dn: work.dn } });
        }
        const why = opt && !opt.ok ? `${md(off.dn)} is ${opt.why}` : other.length ? other.join("; ") : "that day doesn't work";
        return A(`❌ You can't swap <b>${fd(work.dn)}</b> for <b>${fd(off.dn)}</b>: ${esc(why)}.`, cc.checks.map((c) => `${c.ok ? "✓" : "✕"} ${c.label}${c.detail ? ` (${c.detail})` : ""}`).join("<br>"),
          { chips: [`Can I swap ${T.WEEKDAYS[T.weekday(work.dn)]}?`], memo: { topic: "swap", dn: work.dn } });
      }
    }
    // Check each request in order, as if the earlier ones (and the ones from the last question) went through.
    const tmp = Object.assign({}, ctx.DAYS);
    prior.forEach((p) => { tmp[T.dstr(p.dn)] = Object.assign({}, tmp[T.dstr(p.dn)] || {}, { event: p.kind }); });
    const out = [], pending = prior.slice(), ics = [];
    reqs.forEach((q) => {
      const p = T.dayPlan(q.dn, S, ctx.DAYS);
      const start = p.shift ? p.shift.start : T.parseTime(S.schedule.start);
      const r = T.changeCheck(q.kind, q.dn, start, ctx.now, S, tmp);
      const what = q.kind === "swap" ? "swap" : "post for cover";
      const wk = weekOf(ctx, q.dn);
      const which = q.guessed ? ` (your ${T.WEEKDAYS[T.weekday(q.dn)]} shift that week)` : "";
      const bad = r.checks.filter((c) => !c.ok);
      const reason = (c) => {
        const other = /1 schedule change/.test(c.label) && pending.find((x) => weekOf(ctx, x.dn).ws === wk.ws);
        if (other) return `the ${other.kind} on ${md(other.dn)} already uses that week's 1 change`;
        if (c.swapWith) return `there's no day that week to swap it with. ${c.detail.replace(/^No day works: /, "")}`.replace(/\.$/, "");
        let why = c.label.charAt(0).toLowerCase() + c.label.slice(1);
        if (c.opens && ctx.now < c.opens) why += ` (opens ${fmtMs(c.opens)})`;
        else if (c.deadline && ctx.now > c.deadline) why += ` (deadline was ${fmtMs(c.deadline)})`;
        else if (c.detail) why += ` (${c.detail})`;
        return why;
      };
      const short = r.ok ? `✅ Yes, you can ${what} <b>${fd(q.dn)}</b>${which}. Deadline: <b>${fmtMs(r.deadline)}</b>.`
        : `❌ No, you can't ${what} <b>${fd(q.dn)}</b>${which}: ${reason(bad[0])}.`;
      let d = `<ul>${r.checks.map((c) => `<li>${c.info ? "ℹ️" : c.ok ? "✓" : "✕"} ${c.label}${c.detail ? ` (${c.detail})` : ""}</li>`).join("")}</ul>`;
      if (r.ok) d += `Deadline is ${rel(r.deadline, ctx.now)}.`;
      if (!p.working) d += `<br>You're not scheduled on ${fd(q.dn)}. ${q.kind === "swap" ? "A swap moves one of your shifts to another day in the same week." : "You can only post a shift you're scheduled for."}`;
      if (p.holiday) d += `<br>★ ${p.holiday}: you get Holiday Pay either way, but you'd give up the holiday premium for hours you don't work.`;
      if (r.hve) d += "<br>High Volume Event rules apply.";
      if (r.ok) {
        ics.push({ title: `Timely: last chance to ${what} your ${md(q.dn)} shift`, ms: r.deadline });
        tmp[T.dstr(q.dn)] = Object.assign({}, tmp[T.dstr(q.dn)] || {}, { event: q.kind });
        pending.push({ kind: q.kind, dn: q.dn, ok: true });
      }
      out.push({ short, d });
    });
    let details = out.map((o) => (out.length > 1 ? `<b>${o.short.replace(/<[^>]+>/g, "").split(":")[0].split(".")[0]}</b>` : "") + o.d).join("<hr>");
    if (reqs.length > 1 || prior.length) details += "<br>Rule: one swap <i>or</i> one cover per Sun–Sat week. I checked these in order, as if the earlier ones were approved.";
    const first = reqs[0];
    const chips = [];
    const last = pending[pending.length - 1];
    if (last) chips.push(`Log the ${last.kind} on ${md(last.dn)}`);
    const failed = (memo.failed || []).concat(reqs.filter((q, i) => !/^✅/.test(out[i].short)).map((q) => ({ kind: q.kind, dn: q.dn })));
    const both = reqs.length === 1 && !/^✅/.test(out[0].short) && failed.some((f) => f.dn === first.dn && f.kind !== first.kind);
    const wd = T.WEEKDAYS[T.weekday(first.dn)];
    let shortAll = out.map((o) => o.short).join("<br>");
    if (both) {
      shortAll += `<br>So neither a swap nor a cover works for ${fd(first.dn)}. You can still call off with PTO or UPT, or leave early that day.`;
      chips.push(`Can I call off ${wd}?`, `Earliest I can leave ${wd}?`);
    } else {
      chips.push(first.kind === "swap" ? "Can I also post for cover the same week?" : "Can I also swap the same week?");
      if (!/^✅/.test(out[0].short)) chips.push(`Can I call off ${wd}?`);
    }
    return A(shortAll, details, {
      actions: [{ label: "Open the swap & cover checker", go: "rules", date: first.dn, kind: first.kind }].concat(ics.slice(0, 1).map((x) => ({ label: "📅 Add deadline to calendar", ics: x }))),
      chips, memo: { topic: first.kind, dn: first.dn, pending: pending.slice(-4), failed: failed.slice(-4) },
    });
  }

  /* ---------- explanations ---------- */
  function explain(ctx, t) {
    const S = ctx.S, sc = S.schedule, A = S.accrual, P = S.pay;
    if (has(t, /grace/)) return R(`Grace windows: you can clock in up to ${sc.sosGrace} min late or out ${sc.eosGrace} min early, and take lunch ±${sc.lunchGrace} min, without UPT. Grace doesn't stack with PTO or UPT: if you use time off that day, it's charged from the scheduled time. Grace is <b>${sc.grace ? "on" : "off"}</b> in your settings.`, { chips: [sc.grace ? "Turn grace off" : "Turn grace on"] });
    if (has(t, /swap|cover/)) return R(`Swap &amp; cover rules:<ul><li>Only 1 schedule change per Sun–Sat week (a swap <i>or</i> a cover).</li><li>Swap: at least 24 hours before the shift and up to 4 weeks out (High Volume Events: 96 hours and 2 weeks), within the same week.</li><li>Cover: post between 2 weeks and 60 hours before the shift.</li><li>Weekend shifts: one weekend swap or cover every 3 weeks.</li><li>No more than ${sc.maxConsecutive} days in a row.</li></ul>`, { actions: [{ label: "Open the swap & cover checker", go: "rules" }] });
    if (has(t, /met ?ot|met overtime/)) return R(`MET Overtime is extra time on a day you're not scheduled: ${D(T.scheduledWorkMin(S) + sc.metMin)} worked, first ${D(P.vetOtMin)} at ${P.otMult}×, the rest at ${P.dtMult}×.`, { chips: ["Pay for MET Overtime?"] });
    if (has(t, /\bmet\b/)) return R(`MET (mandatory extra time) adds ${D(sc.metMin)} to a scheduled shift. On a scheduled day, time past ${D(P.dailyOtAfterMin)} is overtime.`);
    if (has(t, /\bvet\b/)) return R(`VET (voluntary extra time) on a day you're not scheduled: the first ${D(P.vetOtMin)} pay ${P.otMult}× and the rest ${P.dtMult}×. You still earn UPT, and the ${sc.maxConsecutive}-days-in-a-row limit applies.`, { chips: ["Pay for a VET shift?"] });
    if (has(t, /overtime|\bot\b|double/)) return R(`Overtime: a scheduled day pays ${P.otMult}× past ${D(P.dailyOtAfterMin)} (even 2 minutes) and ${P.dtMult}× past ${D(P.dailyDtAfterMin)}. Weekly overtime starts after ${D(P.weeklyOtAfterMin)} worked; PTO and Holiday Pay hours don't count. VET and MET Overtime days: first ${D(P.vetOtMin)} at ${P.otMult}×, then ${P.dtMult}×.`);
    if (has(t, /holiday/)) return holiday(ctx);
    if (has(t, /\bcap\b/)) return R(`UPT caps at ${D(A.uptCapMin)}. Anything earned above that is lost, so use some before you reach it.`, { actions: [{ label: "See your cap date", go: "earn" }] });
    if (has(t, /\bupt\b/)) return R(`UPT (unpaid time): you earn ${A.uptPerHour} min per hour worked (counted per shift), up to ${D(A.uptCapMin)}. It's charged in ${A.uptBlock}-minute blocks, rounded up, so 7 min late costs ${A.uptBlock} min.`);
    if (has(t, /flex|standard|pto/)) return R(`PTO is paid and used by the minute. Flexible PTO: +${D(A.flexWeekly)} each week, plus ${D(A.flexYearGrant)} on Jan 1. Standard PTO: +${D(A.standardWeekly)} each week. Both post on ${T.WEEKDAYS_LONG[A.accrualDay]}s.`);
    if (has(t, /lunch/)) return R(`Lunch: ${sc.lunchMin} min unpaid, starting ${C(T.parseTime(sc.lunchStart))}. If you leave before lunch, the lunch is not subtracted from the time you miss.`, { chips: ["Lunch at 11:30 PM"] });
    if (has(t, /differential|\bdiff\b/)) return R(`Shift differential: $${(+((P.diffs || {})[sc.kind] || 0)).toFixed(2)}/hr on ${sc.kind} shifts${P.diffOnOtDt ? ", multiplied on overtime and double time" : ""}${P.diffOnPto ? ", also paid on PTO" : ""}${P.diffOnHoliday ? " and Holiday Pay" : ""}.`);
    return null;
  }

  /* ---------- commands: change settings and days ---------- */
  const Q_RE = /^(can|could|would|will|what|whats|what's|how|when|if|is|am|do|does|did|should|why|which|where|who)\b/;
  const ASK_CMD = /^(?:can|could|would|will) you (?:please )?(?=set|change|update|make|mark|add|remove|delete|clear|turn|switch|put|log|record|save|reset|enter|cancel)/;
  const CMD_RE = /^(?:please\s+)?(set|change|update|make|mark|add|remove|delete|clear|turn|switch|use|put|log|record|enter|save|protect|reset|cancel|subtract|don'?t use|do not use|stop using|i have|i've got|i got|i now have|i used|i took|i'm taking|im taking|i am taking|i picked up|i'm picking up|im picking up|i swapped|i covered|i posted|i called out|called out|calling out|call out|i work\b|lunch (?:is|at|starts)|max(?:imum)? \d+ (?:work )?(?:days|shifts) in a row\W*$|my )/;
  function isCommand(t) {
    if (ASK_CMD.test(t)) return true;
    if (Q_RE.test(t)) return false;
    if (/\?\s*$/.test(t) && !/^(set|change|update|make|mark|add|turn|switch)\b/.test(t)) return false;
    return CMD_RE.test(t);
  }
  function weekdaysIn(t) {
    const out = [];
    const range = /\b(sun|mon|tue|wed|thu|fri|sat)(?:s|day|days|sday|sdays|nesday|nesdays|rs|rsday|rsdays|urday|urdays)?\.?\s*(?:-|–|to|thru|through|till|until)\s*(sun|mon|tue|wed|thu|fri|sat)(?:s|day|days|sday|sdays|nesday|nesdays|rs|rsday|rsdays|urday|urdays)?\b/.exec(t);
    if (range) {
      for (let i = WD_IDX[range[1]]; out.length < 7; i = (i + 1) % 7) { out.push(i); if (i === WD_IDX[range[2]]) break; }
      return out;
    }
    const re = /\b(sun|mon|tue|wed|thu|fri|sat)(?:s|day|days|sday|sdays|nesday|nesdays|rs|rsday|rsdays|urday|urdays)?\b/g;
    let m;
    while ((m = re.exec(t))) if (out.indexOf(WD_IDX[m[1]]) < 0) out.push(WD_IDX[m[1]]);
    return out;
  }
  const numAfter = (t, re) => { const m = re.exec(t); return m ? +m[1] : null; };
  const firstMoney = (t) => {
    const a = numAfter(t, /\$\s*(\d+(?:\.\d+)?)/);
    if (a != null) return a;
    const b = numAfter(t, /\b(\d+\.\d{1,2})\b/);
    if (b != null) return b;
    return numAfter(t, /\b(?:to|is|=|at|of|be|make)\s+(\d+(?:\.\d+)?)\b/);
  };
  function monthYearEnd(t) {
    const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\b/.exec(t);
    if (!m) return null;
    const mi = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1]) + 1;
    return T.fromYMD(+m[2], mi, T.daysInMonth(+m[2], mi));
  }
  // Move saved balances up to today so changing one doesn't drop what was earned since they were entered.
  function rollBalances(st, ctx) {
    const r = T.projectRange(ctx.today, ctx.today, st.S, st.DAYS, ctx.today);
    if (r.startBal) { st.S.balances.upt = r.startBal.upt; st.S.balances.flex = r.startBal.flex; st.S.balances.standard = r.startBal.std; }
    st.S.balances.asOf = T.dstr(ctx.today);
  }
  const TYPE_WORDS = [
    ["metot", /met ?ot\b|met overtime/],
    ["vet", /\bvet\b|pick(?:ed|ing)? up|extra (?:shift|day)|overtime day/],
    ["met", /\bmet\b/],
    ["upt", /call(?:ed|ing)? ?out|\bcallout\b|full (?:day|shift) (?:of )?upt|\bupt day\b|\bsick\b/],
    ["pto", /\bpto\b|vacation|full (?:day|shift) (?:of )?(?:flex|standard)/],
    ["regular", /\b(?:regular|normal)\b|back to (?:my )?(?:normal|schedule)|\breset\b|\bclear\b/],
    ["off", /\boff\b|not working/],
  ];
  const UNDO = ["Undo"];
  function command(ctx, t, dates, loose) {
    const S = ctx.S;
    t = t.replace(ASK_CMD, "").replace(/^please\s+/, "");
    const dur = T.findDuration(t);
    const kind = kindOf(t);
    const times = T.findTimes(t);
    const done = (html, apply, extra) => R(html, Object.assign({ apply, chips: UNDO }, extra || {}));

    if (loose) return settingsCommand(ctx, t, dates, done, times);

    // Schedule-change events: "I swapped the 25th", "log the cover on Dec 24", "remove the swap on the 25th".
    if (dates.length && has(t, /\b(swap|swapped|cover|covered|posted)\b/) && !has(t, /\b(vet|met|pto|upt|flex|standard)\b/)) {
      const ev = has(t, /swap/) ? "swap" : "cover";
      const removing = has(t, /\b(remove|delete|clear|cancel)\b/);
      const notes = [];
      if (!removing) {
        dates.forEach((dn) => {
          const others = T.changeEvents(S, ctx.DAYS).filter((e) => e.dn !== dn && e.ws === T.weekStartOf(dn, S.payroll.weekStart));
          if (others.length) notes.push(`Heads up: the week of ${weekOf(ctx, dn).label} already has a ${others[0].type} on ${fd(others[0].dn)}.`);
        });
      }
      return done(`${removing ? "Removed" : "Logged"} the ${ev} on ${dates.map((d) => `<b>${fd(d)}</b>`).join(", ")}. ${notes.join(" ")}`, (st) => dates.forEach((dn) => {
        const k = T.dstr(dn), e = Object.assign({}, st.DAYS[k] || {});
        if (removing) delete e.event; else e.event = ev;
        if (Object.keys(e).length) st.DAYS[k] = e; else delete st.DAYS[k];
      }), { actions: [{ label: "Open calendar", go: "cal", date: dates[0] }] });
    }

    // Time off on specific days: "use 2 hours flex on the 24th", "I took 3h UPT Dec 12".
    if (dates.length && dur && kind && !has(t, /\bbalance\b/)) {
      const field = { upt: "upt", flex: "flex", standard: "std" }[kind];
      return done(`Added <b>${D(dur)}</b> of ${NAME[kind]} on ${dates.map((d) => `<b>${fd(d)}</b>`).join(", ")}. Projected balances now subtract it.`,
        (st) => dates.forEach((dn) => { const k = T.dstr(dn); st.DAYS[k] = Object.assign({}, st.DAYS[k] || {}, { [field]: dur }); }),
        { actions: [{ label: "Open calendar", go: "cal", date: dates[0] }] });
    }

    // Day types: "mark Dec 27 as VET", "PTO on the 24th", "called out Friday", "set the 26th back to normal".
    if (dates.length) {
      const hit = TYPE_WORDS.find(([, re]) => re.test(t));
      if (hit) {
        const type = hit[0];
        const tmp = Object.assign({}, ctx.DAYS);
        const ok = [], refused = [];
        dates.forEach((dn) => {
          const k = T.dstr(dn), cur = Object.assign({}, tmp[k] || {});
          const scheduled = !!S.schedule.days[T.weekday(dn)];
          ["type", "start", "end", "ptoKind"].forEach((f) => delete cur[f]);
          if (type === "regular") { if (!scheduled) cur.type = "regular"; }
          else if (type === "off") { if (scheduled) cur.type = "off"; }
          else {
            cur.type = type;
            if (type === "pto") cur.ptoKind = kind === "standard" ? "standard" : "flex";
          }
          const next = Object.assign({}, tmp);
          if (Object.keys(cur).length) next[k] = cur; else delete next[k];
          if (T.dayPlan(dn, S, next).working) {
            const run = T.consecutiveRun(dn, S, next, true);
            if (run > S.schedule.maxConsecutive) { refused.push(`${fd(dn)} would make ${run} days in a row (limit ${S.schedule.maxConsecutive})`); return; }
          }
          if (next[k]) tmp[k] = next[k]; else delete tmp[k];
          ok.push(dn);
        });
        if (!ok.length) return R(`I didn't change anything: ${refused.join("; ")}.`);
        const label = type === "regular" ? "as a regular work day" : type === "off" ? "as a day off" : `as <b>${T.DAY_TYPES[type]}</b>${type === "pto" ? ` (${kind === "standard" ? "Standard" : "Flexible"})` : ""}`;
        let s = `Marked ${ok.map((d) => `<b>${fd(d)}</b>`).join(", ")} ${label}.`;
        if (type === "vet" || type === "metot") {
          const p = T.dayPlan(ok[0], S, tmp);
          s += ` That's ${D(p.worked.total)} worked and +${D(T.uptEarned(p.worked.total, S))} UPT.`;
          if (+S.pay.base > 0) {
            const ws = T.weekStartOf(ok[0], S.payroll.weekStart);
            const a = T.paycheck(ws, S, ctx.DAYS, ctx.today), b = T.paycheck(ws, S, tmp, ctx.today);
            s += ` The ${fd(b.payDn)} paycheck goes up about ${M(b.ded.net - a.ded.net)} after deductions.`;
          }
        }
        if (type === "pto" || type === "upt") {
          s += ` That uses a full shift of ${type === "upt" ? "UPT" : kind === "standard" ? "Standard PTO" : "Flexible PTO"}.`;
          // Warn if that's more than you'll have by then (it's still marked: you may know better).
          const bk = type === "upt" ? "upt" : kind === "standard" ? "std" : "flex";
          const nm = type === "upt" ? "UPT" : kind === "standard" ? "Standard PTO" : "Flexible PTO";
          const shortDay = ok.filter((dn) => dn >= ctx.today).map((dn) => ({ dn, e: T.projectRange(ctx.today, dn, S, tmp, ctx.today).endBal })).find((x) => x.e && x.e[bk] < 0);
          if (shortDay) {
            const had = shortDay.e[bk] + T.dayPlan(shortDay.dn, S, tmp)[bk === "std" ? "std" : bk];
            s += `<br>⚠️ By ${fd(shortDay.dn)} you'd only have <b>${D(Math.max(0, had))}</b> of ${nm}, so you'd be <b>${D(-shortDay.e[bk])} short</b>. Ask me “Can I take ${md(shortDay.dn)} off?” to see a mix that works, or undo this.`;
          }
        }
        if (refused.length) s += `<br>Skipped: ${refused.join("; ")}.`;
        return done(s, (st) => ok.forEach((dn) => { const k = T.dstr(dn); if (tmp[k]) st.DAYS[k] = tmp[k]; else delete st.DAYS[k]; }),
          { actions: [{ label: "Open calendar", go: "cal", date: ok[0] }] });
      }
    }

    // Balances: "set my UPT to 12h 30m", "I have 20 hours flexible", "add 2 hours standard".
    if (kind && (dur != null || has(t, /\b\d+(?:\.\d+)?\b/)) && !has(t, /\b(cap|per hour|per week|each week|weekly|grant)\b/)) {
      const amount = dur != null ? dur : Math.round((numAfter(t, /\b(\d+(?:\.\d+)?)\b/) || 0) * 60);
      const op = has(t, /^add\b|\bplus\b|\bmore\b|\bearned\b/) ? "add" : has(t, /\b(subtract|minus|used|take away|remove)\b/) ? "sub" : "set";
      const cur = balNow(ctx)[kind];
      const v = Math.max(0, op === "add" ? cur + amount : op === "sub" ? cur - amount : amount);
      return done(`${NAME[kind]} balance: ${D(cur)} → ${TL(ctx, kind, v)} (as of today).`, (st) => { rollBalances(st, ctx); st.S.balances[kind] = v; });
    }

    // Leave planner priority: "save Flexible first", "use UPT first", "don't use Standard".
    if (kind && !dates.length && has(t, /\b(save|protect|keep|use|using)\b/)) {
      const f = { upt: "useUpt", flex: "useFlex", standard: "useStd" }[kind];
      if (has(t, /don'?t use|do not use|stop using|never use/)) {
        return done(`The leave planner won't use ${NAME[kind]} now.`, (st) => { st.plan[f] = false; }, { actions: [{ label: "Open the leave planner", go: "plan" }] });
      }
      let protect, order = ctx.plan.order;
      if (has(t, /\b(save|protect|keep)\b/)) protect = kind;
      else if (kind === "upt") protect = "flex";
      else { protect = "upt"; order = kind === "standard" ? "standard_first" : "flex_first"; }
      return done(`Leave planner set to <b>${PROTECT[protect]}</b>${order !== ctx.plan.order ? `, ${order === "flex_first" ? "Flexible" : "Standard"} first` : ""}.`,
        (st) => { st.plan.protect = protect; st.plan.order = order; st.plan[f] = true; },
        { actions: [{ label: "Open the leave planner", go: "plan" }], chips: ["If I leave at 1 AM?", "Undo"] });
    }

    return settingsCommand(ctx, t, dates, done, times);
  }
  function settingsCommand(ctx, t, dates, done, times) {
    const S = ctx.S;
    if (has(t, /\b(federal|fed|state|ca)\b.*\btax/) && has(t, /\d/) && !has(t, /401/)) {
      const v = numAfter(t, /(\d+(?:\.\d+)?)/);
      const fed = has(t, /\b(federal|fed)\b/);
      if (v != null && v < 50) return done(`${fed ? "Federal" : "State"} income tax set to <b>${v}%</b> of taxable pay.`, (st) => { st.S.taxes.mode = "flat"; st.S.taxes[fed ? "fedPct" : "statePct"] = v; }, { actions: [{ label: "See your paycheck", go: "pay" }] });
    }
    if (has(t, /401\s*\(?k\)?/) && !has(t, /loan/)) {
      const v = numAfter(t.replace(/401\s*\(?k\)?/g, ""), /(\d+(?:\.\d+)?)/);
      if (v == null) return R("What percent? For example: “401k to 6%”.");
      return done(`401(k) set to <b>${v}%</b> of gross.`, (st) => { st.S.deductions.k401Pct = v; }, { actions: [{ label: "See your paycheck", go: "pay" }] });
    }
    // Loans: "loan $40 per paycheck ending March 2028", "loan balance $1200".
    if (has(t, /\bloan\b/)) {
      const tt = t.replace(/401\s*\(?k\)?/g, "");
      if (has(tt, /\b(remove|delete|paid off|clear)\b/)) return done("Removed your loan deduction.", (st) => { st.S.deductions.loans = []; });
      const bal = numAfter(tt, /(?:balance|owe|left|remaining)\D{0,15}?(\d+(?:\.\d+)?)/) ?? numAfter(tt, /\$?(\d+(?:\.\d+)?)\s*(?:left|remaining)/);
      const amtM = /\$?\s*(\d+(?:\.\d+)?)\s*(?:a|per|each|every|\/)\s*(?:pay ?check|check|week|pay ?day)/.exec(tt) || /(?:amount|payment|of|is|to)\s*\$\s*(\d+(?:\.\d+)?)/.exec(tt) || /\$\s*(\d+(?:\.\d+)?)/.exec(tt);
      let amt = amtM ? +amtM[1] : null;
      if (amt != null && bal != null && amt === bal) amt = null;
      const end = dates.length ? dates[dates.length - 1] : monthYearEnd(tt);
      if (amt == null && bal == null && end == null) return R("Tell me the amount per paycheck and an end date or balance, e.g. “loan $40 per paycheck, ends March 2028”.", { actions: [{ label: "Open loan settings", go: "setup", open: "setDeductions" }] });
      const bits = [amt != null ? `${M(amt)} per paycheck` : "", end != null ? `ends ${fd(end, true)}` : "", bal != null ? `balance ${M(bal)}` : ""].filter(Boolean).join(", ");
      return done(`Loan updated: <b>${bits}</b>.`, (st) => {
        const L = st.S.deductions.loans;
        if (!L.length) L.push({ name: "401(k) loan", amount: "", endDate: "", balance: "" });
        if (amt != null) L[0].amount = amt;
        if (end != null) L[0].endDate = T.dstr(end);
        if (bal != null) { L[0].balance = bal; L[0].balanceAsOf = T.dstr(ctx.today); }
      }, { actions: [{ label: "Open loan settings", go: "setup", open: "setDeductions" }] });
    }
    if (has(t, /benefit/)) {
      const v = firstMoney(t);
      if (v == null) return R("How much per paycheck? e.g. “benefits $20”.");
      return done(`Benefits set to <b>${M(v)}</b> per paycheck.`, (st) => { st.S.deductions.benefits = v; });
    }
    if (has(t, /differential|\bdiff\b/)) {
      const v = firstMoney(t);
      const k = has(t, /\bday\b/) ? "day" : has(t, /\bnight\b/) ? "night" : S.schedule.kind;
      if (v == null) return R("How much per hour? e.g. “night differential $1.50”.");
      return done(`${k[0].toUpperCase() + k.slice(1)} shift differential set to <b>$${v.toFixed(2)}/hr</b>.`, (st) => { st.S.pay.diffs[k] = v; });
    }
    if (has(t, /\braise\b/)) {
      const v = firstMoney(t);
      if (v == null) return R("What's the new rate? e.g. “raise to $23 starting Jan 3”.");
      const from = dates.length ? dates[0] : null;
      return done(`Raise saved: <b>$${v.toFixed(2)}/hr</b>${from != null ? ` starting ${fd(from, true)}` : ""}.`, (st) => { st.S.pay.raiseRate = v; if (from != null) st.S.pay.raiseFrom = T.dstr(from); });
    }
    if (has(t, /\b(base|hourly|pay rate|rate|wage|my pay|pay to|pay is|i make)\b/) && !has(t, /holiday|overtime|double|\bstubs?\b|paystub|\btax/)) {
      const v = firstMoney(t);
      if (v == null) return R("What's your hourly rate? e.g. “set my pay to $22.50”.");
      return done(`Base rate set to <b>$${v.toFixed(2)}/hr</b>.`, (st) => { st.S.pay.base = v; }, { actions: [{ label: "See your paycheck", go: "pay" }] });
    }
    if (has(t, /holiday/) && has(t, /hours?/)) {
      const v = numAfter(t, /(\d+(?:\.\d+)?)/);
      if (v != null) return done(`Holiday Pay set to <b>${v} hours</b>.`, (st) => { st.S.pay.holidayHours = v; });
    }
    if (has(t, /lunch/)) {
      const mins = numAfter(t, /(\d+)\s*(?:m|min|mins|minutes)\b/);
      if (mins != null && !times.length) return done(`Lunch length set to <b>${mins} min</b>.`, (st) => { st.S.schedule.lunchMin = mins; });
      if (times.length) {
        const v = pickTime(times[0], ctx);
        return done(`Lunch now starts at <b>${C(v)}</b>.`, (st) => { st.S.schedule.lunchStart = T.timeStr(v); st.plan.lunch = T.timeStr(v); });
      }
    }
    // Shift times: "my shift is 6:15 pm to 4:45 am", "shift starts at 6 pm".
    if (has(t, /\b(shift|start|starts|end|ends|get off)\b/) && times.length) {
      const near = (tm, ref) => (tm.ampm ? tm.min : [tm.min % 720, (tm.min % 720) + 720].sort((a, b) => Math.abs(T.normalizeAfter(a, ref - 720) - ref) - Math.abs(T.normalizeAfter(b, ref - 720) - ref))[0]);
      let ns = S.schedule.start, ne = S.schedule.end;
      if (times.length >= 2) { ns = T.timeStr(near(times[0], T.parseTime(ns))); ne = T.timeStr(near(times[1], T.parseTime(ne))); }
      else if (has(t, /\b(end|ends|get off)\b/)) ne = T.timeStr(near(times[0], T.parseTime(ne)));
      else ns = T.timeStr(near(times[0], T.parseTime(ns)));
      return done(`Your shift is now <b>${C(T.parseTime(ns))} – ${C(T.parseTime(ne))}</b>.`, (st) => { st.S.schedule.start = ns; st.S.schedule.end = ne; st.plan.start = ns; st.plan.end = ne; });
    }
    // Work days: "I work Wed thru Sat", "my days are Sun Mon Tue Wed".
    if (has(t, /\b(i work|work days|workdays|my days|schedule is|days are|schedule to|change my schedule|set my schedule)\b/)) {
      const wds = weekdaysIn(t);
      if (wds.length > 4) return R("Your regular schedule can have up to 4 work days. Add extra or overtime days on the Calendar. Tell me your 4 regular days, like “I work Wed thru Sat”.");
      if (wds.length) {
        const days = [0, 1, 2, 3, 4, 5, 6].map((i) => wds.indexOf(i) >= 0);
        return done(`Work days set to <b>${wds.slice().sort().map((i) => T.WEEKDAYS[i]).join(", ")}</b>.`, (st) => { st.S.schedule.days = days; });
      }
    }
    if (has(t, /grace/)) {
      const on = !has(t, /\b(off|disable|no|stop|don'?t)\b/);
      return done(`Grace windows turned <b>${on ? "on" : "off"}</b>.`, (st) => { st.S.schedule.grace = on; st.plan.grace = on; });
    }
    if (has(t, /\b(light|dark)\b/)) {
      const v = has(t, /light/) ? "light" : "dark";
      return done(`Switched to the <b>${v}</b> theme.`, (st) => { st.S.theme = v; });
    }
    if (has(t, /pay ?day|get paid|paid on/)) {
      const wds = weekdaysIn(t);
      if (wds.length) return done(`Payday set to <b>${T.WEEKDAYS_LONG[wds[0]]}</b> after each work week.`, (st) => { st.S.payroll.payday = wds[0]; });
    }
    if (has(t, /in a row|consecutive|max days/)) {
      const v = numAfter(t, /(\d+)/);
      if (v) return done(`Max days in a row set to <b>${v}</b>.`, (st) => { st.S.schedule.maxConsecutive = v; });
    }
    if (has(t, /\b(hve|high volume|peak|prime)\b/) && dates.length >= 2) {
      return done(`Added a High Volume Event: <b>${fd(dates[0])} – ${fd(dates[1], true)}</b>. Swaps then need 96 hours notice and can be at most 2 weeks out.`,
        (st) => { st.S.hve.push({ name: "High Volume Event", from: T.dstr(dates[0]), to: T.dstr(dates[1]) }); });
    }
    return null;
  }
  function commandHelp() {
    return A("I can change your balances, days, pay, schedule and leave-planner settings. Just tell me, like “set UPT to 12h 30m”. Every change has Undo, and saying “undo” takes back your last change.", `<ul>
      <li><b>Balances:</b> “set UPT to 12h 30m”, “I have 20 hours flexible”</li>
      <li><b>Days:</b> “mark Dec 27 as VET”, “put PTO on the 24th”, “called out Friday”, “I swapped the 25th”, “set the 26th back to normal”</li>
      <li><b>Pay:</b> “my pay is $22.50”, “night differential $1.50”, “401k to 6%”, “federal tax 8%”, “state tax 3%”, “benefits $20”, “loan $40 per paycheck ends March 2028”</li>
      <li><b>Schedule:</b> “I work Wed thru Sat”, “shift 6:15 PM to 4:45 AM”, “lunch at 11:30 PM”, “turn grace off”, “payday Friday”</li>
      <li><b>Leave planner:</b> “save Flexible first”, “don't use Standard”</li></ul>`, { chips: ["Set my UPT to …", "Mark … as VET"] });
  }

  /* ---------- autocorrect ---------- */
  const VOCAB = ("holiday holidays paycheck paychecks payday paid schedule scheduled swap swapped swapping cover covered covering " +
    "post posted posting leave leaving early late clocked clock earliest latest flexible standard balance balances overtime double " +
    "differential benefits loan raise vacation tomorrow tonight today yesterday sunday monday tuesday wednesday thursday friday saturday " +
    "january february march april june july august september october november december hours minutes shift shifts working week weeks " +
    "month months year next last previous extra pick called calling sick lunch grace deadline deadlines rules accrue accrual earn earned " +
    "earning cap christmas thanksgiving memorial labor what when where which change mark undo help thanks please much many will would " +
    "could should take taking request time off days until left worked hours scheduled check money gross take-home different lower higher " +
    "less more why book through between weekend weekday mandatory voluntary premium deduction deductions taxes federal state " +
    "unpaid bills remind reminder reminders calendar account notifications borrowed subscription insurance electric internet groceries " +
    "mortgage withholding").split(" ");
  const COMMON = new Set(("about after again also always another around because before being between both cannot come does doing done down " +
    "each even every first from give going good have here into just know like make more most mark need never only other over really right " +
    "same since some still such tell than that their them then there these they thing think this those very want well were with without " +
    "would your you're sure maybe getting gonna wanna able enough happen happens should while whole also amount spend spent using used " +
    "start starts ends ending end owe pay hour minute times date dates days long early okay great cool nice thank thanks hello hey").split(" "));
  const VSET = new Set(VOCAB);
  const KNOWN = new Set(("past due behind overdue caught owes owed owing iou ious lent loaned borrowed borrow funds fund spotted fronted settle settled square even venmo zelle changed edited updated modified unshare unshared shared sharing share group groups members member kick rename renamed leave everyone everybody gc send sending sent suggest suggested suggestion idea sign signin login developer dev admin write text texts message messages messaging inbox dm dms user users username usernames id chat chats pinned pin unpin rent mortgage phone netflix spotify hulu insurance electric electricity water internet wifi cable subscription utilities daycare groceries paid unpaid owe late fee fees remind reminder weekend vacation stretch cash account checking savings bank afford option another call spend spending save saving savings aside stash goal yearly annually annual quarterly biweekly semimonthly monthly weekly autopay twice daily power light lights energy cell cellphone mobile auto vehicle truck note apartment landlord housing lease house broadband insure sewer fuel gasoline credit visa mastercard student babysitter nanny grocery fitness streaming youtube biggest largest smallest cheapest expensive bills bill move moved moving reminding reminders payment payments subscriptions owed overdue budget afford spending spendings expenses necessity tour made earned sleeps till til until joke funny laugh tired sick loan loans wage hourly ytd birthday backup restore paste data copy code transfer device grand bucks remaining rest rate base wage theme dark light mode night lost said plan list best test cost must hard card shot slow shop ship chip " +
    "lock fast find fine line mine hold half full free part side kind type sort word name note show tell call fill sure true real " +
    "near soon late later earlier ago left right were what whats where hows thats dont doesnt cant wont didnt isnt im ive youre " +
    "work works worked shifts swaps covers posts leaves holidays checks pays days weeks months years minutes hours dollars percent " +
    "bonus sunday monday friday dec jan feb setup settings calendar tab tabs earn plan pays paying paid vets mets upt pto flex std " +
    "punch punched arrive arrived home house car job boss team manager coworker friend family kids baby doctor").split(" "));
  // Everyday words from small talk and teaching: never "fixed" into something else ("teach" isn't "each").
  ("teach taught learn learned learnt learning forget forgot remember meant mean means personality personalities voice tone mood moods " +
    "joke jokes joking funny funnier chill hype hyped direct straight point nickname birthday bday sleepy sleep dizzy worried worry proud " +
    "excited surprised thinking love loving lovely marry dumb stupid useless annoying sorry goodbye night goodnight nite welcome awesome " +
    "amazing perfect haha hahaha hehe lmao whoa woah yikes oops whoops tired exhausted drained bored boring lonely alone stressed stress " +
    "anxious nervous scared broke hungry starving sick fever covid happy upset angry furious annoyed frustrated depressed crying miserable " +
    "terrible awful rough tough alright sweet neat dope interesting understood noted gotcha sounds makes sense robot human person alive " +
    "sentient computer program machine made built created designed creator maker favorite favourite color colour cheer smile frown quiet " +
    "shut talking hush wait gimme anyone awake hear rename merry halloween easter hanukkah valentine valentines mother father mothers " +
    "fathers independence fourth tgif finally blessed fantastic excellent wonderful chilling chillin myself promoted promotion quit hate " +
    "sucks suck worst trash garbage broken wrong slow confusing idiot lame lifesaver legend genius brilliant clever hilarious adorable cute " +
    "helpful unhelpful rock killing nailed appreciate appreciated cheers again dude buddy insomnia bedtime dreams nighty heading later laters " +
    "peace care catch gotta maybe dunno whatever hmmm idk nothing nope yeah sure everything erase wipe reset memory notes phrases words fact " +
    "facts random laugh something assist assistance story weather bestie friends hugs morning afternoon evening smart live lives living " +
    "sarcastic sarcasm serious normal fever cough headache migraine flu nauseous dizzy hello howdy greetings cheerful grumpy cranky moody " +
    "silly goofy calm relaxed mellow energetic pumped brief short wink winking winky laughing starstruck starry yum yummy awkward " +
    "spin spinning boing bounce bouncing sip sipping spill spilled sneeze sneezing hiccup hiccups gum bubble peekaboo").split(" ").forEach((w) => KNOWN.add(w));
  // More everyday words that sit a letter away from Timely's own ("feed" isn't "need", "kate" isn't "late", "five" isn't "give",
  // "pray" isn't "pay"): real words are never "fixed". Typos that aren't words still are ("paychek" → "paycheck").
  ("against alike along alter alto amounts anna arch arise aviation backing baking balanced banking bargain barn bath beach bear " +
    "bearing bedding bedford beijing beings bell bend benefit beth betting beverly bike billing binding blast bless block blocked " +
    "boating bone booking books bool boom boot booth borough bother bright bring brook brother bunch burning cake came camp camping " +
    "cannon cape caps cast casting catering causing cave ceiling chan chance chances changes channel charge charged charger charges " +
    "checked chem chen chick chile chose christian christians chuck cleaning clearing clearly click clocks coal coating cold cole " +
    "collins colored comes comm comp convert converted cook cooking cooling cope core coupled cove cross cure cutting cycling dale dame " +
    "dans dare dated dave dawn dealing dear decline dell detection dice dies difference differently dive docs dogs dome donna dose " +
    "dover dust dying earl earnings earrings ears east ebook eden education eight encoding estate estates event ever exchange extract " +
    "extras failing fake falling fame farming fastest fate fear feed feeding fell fight fighter filling finding fist fitting five " +
    "flower flowers food fool form forming four freight frequent frog funding funeral gain game gate gates gave gays gear geek general " +
    "given gives goes gold gone goods gore governing grade grass grave greater greatly greeting ground grounds growing grows happened " +
    "haven headline headlines healing hearing heating held helps herb hero highest hill hire hitting hole honey hong hood hook hose " +
    "host hosted hosting induction info intl intro jake jane jill joan judy junk jury kate kill knew known knows kong lace laid lake " +
    "landing lane lang lasting latex launch leading lean leasing least legally legs lending lens lets letting life lift lighter liked " +
    "likes lime listing lite load loading location locked locking logan lone look looking loss lover luke lung lyft mailing making male " +
    "mapping marc marco marking marks mars marsh mart mary mask match mate meaning medline meeting memories mere mess mice might mike " +
    "mill mime monkey monte moore moss mount mouth nearly needs nest newer nick nike nine none nowhere nursing ongoing onto others ours " +
    "oven overcome owen pack packing pain pair park parking passing pending pest picks pics pike pill pink plate play pleased pleasure " +
    "pmid poet pointed pointing pool port pose posing poster posters postings pour powered praise pray precious premier previews " +
    "previously pulling pure pushing putting race raid raised raises rally ranking rates rays reach readily reading reality realty rear " +
    "recover recovered reduction reductions reed release requested requests rice rick rights rise roles rolling rome ross round routing " +
    "rover rule ruled safe sage sailing sake sale says schedules science seating seed seek seeks sell selling sends serving setting " +
    "seven several shaft shame shipped shipping shirt shirts shopping shoulder sight silence silk sing sink sitting skill snap snow " +
    "soap sole soma song speed sporting stage stake standards stanford star stars started starter startup stat stated states stating " +
    "stats statute staying stewart stick stopped stopping stuart surf surge suse swift table taken takes tale tales tall tank tanks " +
    "tape tapes taxation tear teen telling tells tend testing thai theatre thee theorem thereby thereof thick thin things thinks thong " +
    "thorough though thought three thus tide ties tight tile tiles timer tire tires toll took tool tours tower town trace tracking " +
    "trading treat trouble tune turning unto updates uses vacations valuation variation vary varying vast vice wake walking wall walt " +
    "wants ware warming warned warning warnings watt wave ways weak wear wearing wedding weed weekends welding wells went whale wheat " +
    "whereas white whose width wild willing wire wish witch wood wool worker workers world wound wrapped wrapping wright yarn yours " +
    "zone " +
    "interest electronic internal electrical instance hills remains mortgages pills billy assurance mills remained electron modifications interact kills refined electro remainder intranet fills bells balls bulls gills wills tills sills dills rewind unsaid burrowed eclectic remainders").split(" ").forEach((w) => KNOWN.add(w));
  const TARGETS = VOCAB.concat(Array.from(COMMON));
  const ABBR = {
    tmrw: "tomorrow", tmr: "tomorrow", tmrow: "tomorrow", tomorow: "tomorrow", "2day": "today", "2morrow": "tomorrow", tdy: "today", tn: "tonight",
    u: "you", ur: "your", r: "are", wat: "what", wut: "what", wen: "when", pls: "please", plz: "please", thx: "thanks", ty: "thanks",
    hol: "holiday", hols: "holidays", wk: "week", wks: "weeks", mo: "month", yr: "year", sched: "schedule", ot: "overtime", dt: "double time",
    vac: "vacation", bal: "balance", flx: "flex", stnd: "standard", stdrd: "standard", chk: "check", pchk: "paycheck", ppl: "people",
    b4: "before", "4": "4", tues: "tuesday", thurs: "thursday", weds: "wednesday",
    "wat's": "what's", "wut's": "what's", wats: "whats", wuts: "whats", "wen's": "when's", whn: "when", hw: "how", whr: "where",
  };
  function dl(a, b) {
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > 2) return 9;
    const d = [];
    for (let i = 0; i <= m; i++) { d[i] = [i]; }
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[m][n];
  }
  // Fix common typos and shorthand ("ext holiday", "mkae", "tmrw", "paychek") before reading the question.
  function autocorrect(t, keep) {
    const fixes = [];
    let out = t.replace(/^ext\b/, () => { fixes.push("ext→next"); return "next"; })
      // Real words that are typos here: "when dose my shift start", "clicked in at 6:22".
      .replace(/(^|\b(?:when|what|how|where|why|who|which|it|that|this|he|she|so)\s+)dose\b/g, (m, a) => { fixes.push("dose→does"); return a + "does"; })
      .replace(/\bclick(ed)?\s+(in|out)\b/g, (m, ed, w) => { fixes.push("click→clock"); return `clock${ed || ""} ${w}`; });
    out = out.replace(/[a-z0-9'-]+/g, (w, at, all) => {
      if (at > 0 && /[@#]/.test(all[at - 1])) return w; // @usernames and #IDs stay as typed
      if (/^(?:message|text|dm|chat with|send a message to|write to)\s+$/.test(all.slice(0, at))) return w; // "message sam"
      if (ABBR[w] && ABBR[w] !== w) { fixes.push(w); return ABBR[w]; }
      if (w.length < 4 || /\d/.test(w) || VSET.has(w) || COMMON.has(w) || KNOWN.has(w) || (keep && keep.has(w))) return w;
      const max = w.length >= 7 ? 2 : 1;
      let best = null, bd = 9;
      (keep && keep.size ? TARGETS.concat(Array.from(keep)) : TARGETS).forEach((v) => {
        if (w.length <= 5 && v[0] !== w[0] && v[v.length - 1] !== w[w.length - 1]) return;
        const d = dl(w, v);
        if (d < bd || (d === bd && best && VSET.has(v) && !VSET.has(best))) { bd = d; best = v; }
      });
      if (best && bd <= max && best !== w) { fixes.push(w); return best; }
      return w;
    });
    return { text: out, fixed: fixes.length > 0 };
  }

  /* ---------- "did you mean" ---------- */
  const EXAMPLES = [
    "Next holiday?", "Next paycheck?", "What was my last paycheck?", "Why is my paycheck different?", "Paychecks this month?",
    "If I leave at 1 AM?", "Earliest I can leave?", "Clocked in at 6:22?", "Can I take Friday off?", "Can I post Saturday for cover?",
    "Can I swap Friday?", "What are the swap rules?", "Pay for a VET shift?", "Pay for MET Overtime?", "Am I working this week?",
    "How many hours have I worked this week?", "How long until my shift ends?", "UPT by Dec 31?", "How much UPT do I have?",
    "When will I have 20 hours Flexible?", "What is grace?", "What day is it?", "What can you change?", "Set my UPT to …",
  ];
  const STOP = new Set("i a an the my me is it to of for do does can what how when will be on at in and or you your am are".split(" "));
  function suggest(t) {
    const words = t.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
    const scored = EXAMPLES.map((e) => {
      const ew = e.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
      let sc = 0;
      words.forEach((w) => { if (ew.some((x) => x === w || (w.length > 3 && x.startsWith(w.slice(0, 4))))) sc++; });
      return { e, sc };
    }).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc);
    return scored.slice(0, 2).map((x) => x.e);
  }

  /* ---------- date ranges ("Dec 24-26", "the 24th through the 26th", "next week") ---------- */
  const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function dateRange(t, ctx, dates) {
    const span = (a, b) => { const out = []; for (let d = a; d <= b && out.length < 31; d++) out.push(d); return out; };
    let m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|to|thru|through|until|till)\s*(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/.exec(t);
    if (m) {
      const y = T.parts(ctx.today).y;
      let a = T.fromYMD(y, MON3.indexOf(m[1]) + 1, +m[2]);
      if (a < ctx.today - 60) a = T.fromYMD(y + 1, MON3.indexOf(m[1]) + 1, +m[2]);
      const pa = T.parts(a);
      let b = T.fromYMD(pa.y, m[3] ? MON3.indexOf(m[3]) + 1 : pa.m, +m[4]);
      if (b < a) b = T.fromYMD(pa.y + 1, T.parts(b).m, +m[4]);
      return span(a, b);
    }
    m = /\b(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|to|thru|through)\s*(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/.exec(t);
    if (m && dates.length) { const a = dates[0]; return span(a, a + Math.max(0, +m[2] - +m[1])); }
    if (dates.length >= 2 && /\b(to|thru|through|until|till)\b|-|–/.test(t)) return span(dates[0], dates[1]);
    if (/\bnext week\b/.test(t)) { const w = weekOf(ctx, ctx.today + 7); return span(w.ws, w.we); }
    if (/\bthis week\b/.test(t)) { const w = weekOf(ctx, ctx.today); return span(Math.max(w.ws, ctx.today), w.we); }
    return dates.slice();
  }
  const daysLabel = (list) => {
    if (list.length === 1) return fd(list[0]);
    const contiguous = list.every((d, i) => i === 0 || d === list[i - 1] + 1);
    return contiguous ? `${md(list[0])} – ${md(list[list.length - 1])}` : list.map(md).join(", ");
  };

  /* ---------- planning days off ---------- */
  function timeOff(ctx, days, t, book) {
    const S = ctx.S, blk = S.accrual.uptBlock;
    const pref = kindOf(t.replace(/\bdays? off\b/, ""));
    const shiftDays = days.filter((d) => T.dayPlan(d, S, ctx.DAYS).working);
    if (!shiftDays.length) return R(`You're already off ${daysLabel(days)}, so no time off is needed.`);
    const first = shiftDays[0];
    let b = balNow(ctx);
    if (first > ctx.today) {
      const e = T.projectRange(ctx.today, first - 1, S, ctx.DAYS, ctx.today).endBal;
      if (e) b = { upt: e.upt, flex: e.flex, standard: e.std };
    }
    const avail = { upt: b.upt, flex: b.flex, standard: b.standard };
    if (pref) Object.keys(avail).forEach((k) => { if (k !== pref) avail[k] = 0; });
    const { rate, diff } = rates(ctx);
    const ptoRate = rate + (S.pay.diffOnPto ? diff : 0);
    const rows = [], plans = [];
    const total = { upt: 0, flex: 0, standard: 0 };
    let lost = 0, short = 0, covered = 0;
    shiftDays.forEach((d) => {
      const p = T.dayPlan(d, S, ctx.DAYS);
      const req = p.worked.total;
      const usable = { upt: Math.floor(avail.upt / blk) * blk, flex: avail.flex, standard: avail.standard };
      const pl = T.planCoverage(req, usable, pref || ctx.plan.protect, ctx.plan.order, blk);
      if (!pl) {
        short += req;
        rows.push(`<li>${fd(d)}: ❌ not enough left (needs ${D(req)})</li>`);
        return;
      }
      covered++;
      avail.upt -= pl.upt; avail.flex -= pl.flex; avail.standard -= pl.standard;
      total.upt += pl.upt; total.flex += pl.flex; total.standard += pl.standard;
      lost += Math.max(0, (req / 60) * (rate + diff) - ((pl.flex + pl.standard) / 60) * ptoRate);
      plans.push({ d, pl });
      rows.push(`<li>${fd(d)}: ${usedLine(pl)}${p.holiday ? ` ★ ${p.holiday} (Holiday Pay still paid)` : ""}</li>`);
    });
    const label = daysLabel(days);
    const n = shiftDays.length;
    let head;
    if (!short) head = `✅ Yes, you can take <b>${label}</b> off (${plural(n, "shift")}). It uses ${usedLine(total)}.`;
    else head = `❌ Not enough time off for all ${plural(n, "shift")} ${label}${pref ? ` using ${NAME[pref]}` : ""}: you can cover ${covered} of ${n}.`;
    if (!book && shiftDays.length > 1 && !pref) {
      const lo = Math.min.apply(null, days), hi = Math.max.apply(null, days), span = [];
      for (let x = lo - 1; x <= hi + 1; x++) span.push(x);
      const m = mixPlan(ctx, shiftDays, span);
      if (m.swaps.length && (m.offMix > covered || (m.offMix === covered && m.mix.total.upt + 15 < total.upt))) {
        head += `<br>💡 <b>${m.offMix > covered ? `Mix in a swap and get ${m.offMix} of ${n} off` : "Save time (and pay) with a swap"}:</b>${mixHtml(ctx, m)}<span class="muted small">One swap or cover per week. Swaps need 24 hours' notice.</span>`;
      }
    }
    let d = `<ul>${rows.join("")}</ul>`;
    d += `Left after: UPT ${TL(ctx, "upt", Math.max(0, b.upt - total.upt))} · Flexible ${TL(ctx, "flex", Math.max(0, b.flex - total.flex))} · Standard ${TL(ctx, "standard", Math.max(0, b.standard - total.standard))}`;
    if (first > ctx.today) d += ` (counting what you'll earn before ${md(first)})`;
    d += ".";
    if (rate && covered) d += lost < 0.005 ? "<br>Fully paid: PTO covers it all." : `<br>About <b>${M(lost)}</b> less pay (UPT is unpaid).`;
    if (total.upt) d += `<br>UPT is used in ${blk}-minute blocks.`;
    if (shiftDays.length < days.length) d += `<br>You're already off ${plural(days.length - shiftDays.length, "day")} in that range.`;
    const kindWord = pref ? ` with ${SHORT[pref]}` : "";
    const bookText = `Book ${days.length > 1 && days.every((x, i) => i === 0 || x === days[i - 1] + 1) ? `${md(days[0])} to ${md(days[days.length - 1])}` : days.map(md).join(", ")} off${kindWord}`;
    if (book) {
      if (!plans.length) return R(head);
      const missed = shiftDays.filter((x) => !plans.some((y) => y.d === x));
      return A(`Booked ${plural(plans.length, "shift")} off: ${usedLine(total)}.${missed.length ? ` Not enough left for ${missed.map(md).join(", ")}, so ${missed.length === 1 ? "that day stays" : "those stay"} on your schedule.` : ""}`, d, {
        apply: (st) => plans.forEach(({ d: dn, pl }) => {
          const k = T.dstr(dn), e = Object.assign({}, st.DAYS[k] || {});
          ["type", "flex", "std", "upt", "start", "end", "ptoKind"].forEach((f) => delete e[f]);
          e.type = pl.flex || pl.standard ? "pto" : "upt";
          if (pl.flex) e.flex = pl.flex;
          if (pl.standard) e.std = pl.standard;
          if (pl.upt) e.upt = pl.upt;
          st.DAYS[k] = e;
        }),
        chips: ["Undo"], actions: [{ label: "Open calendar", go: "cal", date: plans[0].d }],
      });
    }
    const chips = covered ? [bookText] : [];
    chips.push(pref === "flex" ? `Can I take ${label} off with Standard?` : `Can I take ${label} off with Flexible?`);
    return A(head, d, { chips, memo: { topic: "off", dn: first }, lostPay: lost });
  }

  /* ---------- "what if" paycheck ---------- */
  function whatIf(ctx, t) {
    const S = ctx.S;
    if (!(+S.pay.base > 0)) return needRate();
    const clauses = t.split(/\band\b|,|;|\bthen\b|\bplus\b|\balso\b/);
    const tmp = Object.assign({}, ctx.DAYS);
    const notes = [];
    let lastDates = [];
    clauses.forEach((c) => {
      let ds = T.findDates(c, ctx.today).dates;
      if (!ds.length) ds = lastDates;
      if (!ds.length) return;
      lastDates = ds;
      const tm = T.findTimes(c);
      ds.forEach((dn) => {
        const k = T.dstr(dn), p = T.dayPlan(dn, S, tmp);
        if (/met ?ot|met overtime/.test(c)) { tmp[k] = Object.assign({}, tmp[k], { type: "metot" }); notes.push(`MET Overtime on ${fd(dn)}`); }
        else if (/\bvet\b|pick(ed|ing)? up|extra|work (on )?(my )?(day off)?/.test(c) && !p.working) { tmp[k] = Object.assign({}, tmp[k], { type: "vet" }); notes.push(`VET on ${fd(dn)}`); }
        else if (/\bmet\b/.test(c)) { tmp[k] = Object.assign({}, tmp[k], { type: "met" }); notes.push(`MET on ${fd(dn)}`); }
        else if (/call(ed|ing)? ?out|miss|sick/.test(c)) { tmp[k] = { type: "upt" }; notes.push(`called out ${fd(dn)} (UPT)`); }
        else if (/\boff\b|\bpto\b|vacation/.test(c)) {
          const kd = kindOf(c) === "standard" ? "standard" : "flex";
          tmp[k] = { type: "pto", ptoKind: kd }; notes.push(`${SHORT[kd]} PTO on ${fd(dn)}`);
        } else if (/leave|leaving|left|go home|out at/.test(c) && tm.length && p.working) {
          const time = pickTime(tm[0], ctx);
          const r = T.leavePlan(planOpts(ctx, { start: S.schedule.start, end: S.schedule.end, lunchStart: S.schedule.lunchStart, met: false, mode: "desired", desired: T.timeStr(time) }));
          const pl = r.ok ? r.plan : r.earliestPlan || { upt: 0, flex: 0, standard: 0 };
          const e = Object.assign({}, tmp[k], { end: T.timeStr(r.ok ? time : r.earliest) });
          if (pl.flex) e.flex = pl.flex; if (pl.standard) e.std = pl.standard; if (pl.upt) e.upt = pl.upt;
          tmp[k] = e;
          notes.push(`leaving ${fd(dn)} at ${C(r.ok ? time : r.earliest)} (${usedLine(pl)})`);
        }
      });
    });
    if (!notes.length) return null;
    const weeks = {};
    Object.keys(tmp).concat(Object.keys(ctx.DAYS)).forEach((k) => {
      if (JSON.stringify(tmp[k]) !== JSON.stringify(ctx.DAYS[k])) weeks[T.weekStartOf(T.dnum(k), S.payroll.weekStart)] = 1;
    });
    const list = Object.keys(weeks).map(Number).sort((a, b) => a - b).map((ws) => {
      const a = T.paycheck(ws, S, ctx.DAYS, ctx.today), b = T.paycheck(ws, S, tmp, ctx.today);
      return { payDn: b.payDn, net: b.ded.net, dNet: b.ded.net - a.ded.net, dGross: b.week.gross - a.week.gross };
    });
    const sign = (x) => (x >= 0 ? `+${M(x)}` : `−${M(-x)}`);
    const head = list.length === 1
      ? `Your ${fd(list[0].payDn)} paycheck would be about <b>${M(list[0].net)}</b> take-home (${sign(list[0].dNet)}).`
      : `That changes ${plural(list.length, "paycheck")} by <b>${sign(list.reduce((x, y) => x + y.dNet, 0))}</b> take-home in total.`;
    const d = `I included: ${notes.join("; ")}.<ul>${list.map((x) => `<li>${fd(x.payDn)}: ${M(x.net)} take-home (${sign(x.dNet)}; gross ${sign(x.dGross)})</li>`).join("")}</ul>This is a what-if; nothing was saved.`;
    return A(head, d, { actions: [{ label: "Open the Pay tab", go: "pay" }] });
  }

  /* ---------- "what if I work more" over a stretch of weeks ---------- */
  // "If I work 60 hours a week this month", "if I pick up 3 shifts this month", "overtime every week next month",
  // "how many shifts to make $5000 this month". Adds pretend VET shifts on days off (never ones that already
  // started, never more than the max days in a row) and totals the paychecks for every work week involved.
  const NUMW = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
  const numOf = (w) => (w in NUMW ? NUMW[w] : +w);
  const NUM_RE = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)";
  // Which work weeks count. A month means every Sun–Sat week that touches it (Nov 29 – Dec 5 counts for
  // December, and so does Dec 27 – Jan 2). "Rest of the month" starts with this week.
  function scenarioPeriod(t, ctx, dates) {
    const S = ctx.S, ws = (dn) => T.weekStartOf(dn, S.payroll.weekStart);
    const p = T.parts(ctx.today);
    const month = (first) => {
      const pa = T.parts(first), last = first + T.daysInMonth(pa.y, pa.m) - 1;
      return { from: first, to: last, name: T.MONTHS_LONG[pa.m - 1] };
    };
    let r;
    if (dates.length >= 2) r = { from: dates[0], to: dates[1], label: `from ${md(dates[0])} to ${md(dates[1])}`, key: "range" };
    else if (/next month/.test(t)) { const m = month(T.addMonths(T.fromYMD(p.y, p.m, 1), 1)); r = { from: m.from, to: m.to, label: `in ${m.name}`, key: "next month" }; }
    else if (/next (\d+|two|three|four|five|six) weeks?/.test(t)) { const n = numOf(/next (\d+|two|three|four|five|six) weeks?/.exec(t)[1]); r = { from: ctx.today, to: ws(ctx.today) + 7 * n + 6, label: `over the next ${n} weeks`, key: `next ${n} weeks` }; }
    else if (/next week/.test(t)) { const a = ws(ctx.today) + 7; r = { from: a, to: a + 6, label: `the week of ${md(a)}`, key: "next week" }; }
    else if (/\b(rest|remain\w*|left)\b( of)?( the| this)? (week|pay ?period)\b|\b(this|the) (week|pay ?period)\b|\bweek\b(?! ?(a|per|each|every))/.test(t) && !/\b(month|weeks)\b/.test(t) && !/\b(a|per|each|every) week\b/.test(t)) { const a = ws(ctx.today); r = { from: a, to: a + 6, label: /rest|remain|left/.test(t) ? "for the rest of this week" : "this week", key: "this week" }; }
    else {
      const m = month(T.fromYMD(p.y, p.m, 1));
      const rest = /\b(rest|remain(ing|der)?|left)\b/.test(t);
      r = rest ? { from: ctx.today, to: m.to, label: `for the rest of ${m.name}`, key: "rest of month" } : { from: m.from, to: m.to, label: `in ${m.name}`, key: "this month" };
    }
    r.ws0 = ws(r.from); r.wsN = ws(r.to);
    return r;
  }
  function parseMode(t, memo) {
    const hw = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*(?:a|per|each|every|\/)\s*week|(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s+weekly/.exec(t);
    const otH = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s+(?:of\s+)?(?:overtime|ot)\b/.exec(t);
    const sh = new RegExp(`\\b${NUM_RE}\\s+(?:more\\s+|extra\\s+|vet\\s+|overtime\\s+|ot\\s+)?(?:shifts?|days?)\\b`).exec(t);
    const perWeek = /\b(a|per|each|every) week\b|\bweekly\b/.test(t);
    const otAny = /\b(overtime|ot|vet|extra shifts?|pick(ed|ing)? up)\b/.test(t);
    const period = /\b(month|weeks?|pay ?period)\b/.test(t);
    if (hw && !otH) return { kind: "hours", hours: +(hw[1] || hw[2]) };
    if (otH) return { kind: "extra", min: Math.round(+otH[1] * 60), perWeek };
    if (sh && (otAny || /\b(work|add)\b/.test(t))) return { kind: "shifts", n: numOf(sh[1]), perWeek };
    // "Pick up shifts", "work every day I can": as many as fit.
    if (/\b(pick(ed|ing)? up|work|take|grab)( all| any| extra| more| the)? (shifts|vets|vet shifts|extra shifts|overtime shifts|every (day|shift)|all (my )?days off|as many( shifts)?|max(imum)?)\b|\bevery (day|shift) (i|that) can\b|\bmax(imum)? (shifts|overtime|hours)\b/.test(t)) return { kind: "max" };
    // Follow-up: "what about 50?" after an hours question, "what about 4?" after a shifts one.
    const bare = /^(?:what|how) about\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|shifts?)?\s*\??$/.exec(t);
    if (bare && memo && memo.mode) {
      const n = +bare[1], unit = bare[2] || "";
      if (/shift/.test(unit) || (!unit && memo.mode.kind === "shifts")) return Object.assign({}, memo.mode, { kind: "shifts", n, dflt: false });
      return { kind: "hours", hours: n };
    }
    if (otAny && period) return { kind: "shifts", n: 1, perWeek: true, dflt: true };
    return null;
  }
  function runScenario(ctx, mode, pr) {
    const S = ctx.S;
    const full = T.scheduledWorkMin(S) || 600;
    const maxRun = +S.schedule.maxConsecutive || 6;
    const start = T.parseTime(S.schedule.start) || 0;
    const ls = T.parseTime(S.schedule.lunchStart);
    const lunch = +S.schedule.lunchMin || 0;
    const tmp = Object.assign({}, ctx.DAYS);
    const added = [];
    const weeks = [];
    for (let ws = pr.ws0; ws <= pr.wsN; ws += 7) weeks.push(ws);
    const canStart = (dn) => dn > ctx.today || T.localMs(dn, start) > ctx.now + 36e5;
    const openDays = (ws) => {
      const out = [];
      for (let dn = ws; dn <= ws + 6; dn++) { const p = T.dayPlan(dn, S, tmp); if (!p.working && p.type === "off" && canStart(dn)) out.push(dn); }
      return out;
    };
    const workedIn = (ws, days) => { let m = 0; for (let dn = ws; dn < ws + 7; dn++) m += T.dayPlan(dn, S, days).worked.total; return m; };
    const addDay = (ws, minutes) => {
      for (const dn of openDays(ws)) {
        const k = T.dstr(dn), e = { type: "vet" };
        if (minutes < full) {
          let endMin = start + minutes;
          if (ls != null && lunch && T.normalizeAfter(ls, start) < endMin) endMin += lunch;
          e.end = T.timeStr(endMin % 1440);
        }
        const before = tmp[k];
        tmp[k] = e;
        if (T.consecutiveRun(dn, S, tmp, true) > maxRun) { if (before === undefined) delete tmp[k]; else tmp[k] = before; continue; }
        const got = T.dayPlan(dn, S, tmp).worked.total;
        added.push({ dn, min: got });
        return got;
      }
      return 0;
    };
    const short = [];
    const fillWeek = (ws, need) => { while (need >= 60) { const got = addDay(ws, Math.min(need, full)); if (!got) break; need -= got; } return need; };
    const over = (ws) => ws + 6 < ctx.today || !openDays(ws).length && ws + 6 <= ctx.today; // a week that's already done
    if (mode.kind === "max") weeks.forEach((ws) => { if (!over(ws)) fillWeek(ws, 7 * full); });
    else if (mode.kind === "hours") weeks.forEach((ws) => { if (over(ws)) return; if (fillWeek(ws, Math.round(mode.hours * 60) - workedIn(ws, tmp)) >= 60) short.push({ ws, worked: workedIn(ws, tmp) }); });
    else if (mode.perWeek) {
      const per = mode.kind === "extra" ? mode.min : mode.n * full;
      weeks.forEach((ws) => { if (over(ws)) return; if (fillWeek(ws, per) >= 60) short.push({ ws, worked: workedIn(ws, tmp), any: true }); });
    } else {
      // A total, spread over the weeks one shift at a time (the earliest weeks first).
      let left = mode.kind === "extra" ? mode.min : mode.n * full;
      const done = {};
      while (left >= 60) {
        let moved = false;
        for (const ws of weeks) {
          if (left < 60) break;
          if (done[ws]) continue;
          const got = addDay(ws, Math.min(full, left));
          if (got) { left -= got; moved = true; } else done[ws] = true;
        }
        if (!moved) break;
      }
      if (left >= 60) short.push({ left });
    }
    const list = weeks.map((ws) => {
      const a = T.paycheck(ws, S, ctx.DAYS, ctx.today), b = T.paycheck(ws, S, tmp, ctx.today);
      return { ws, payDn: b.payDn, gross: b.week.gross, net: b.ded.net, taxes: b.ded.taxes, dGross: b.week.gross - a.week.gross, dNet: b.ded.net - a.ded.net,
        hours: workedIn(ws, tmp), ot: b.week.min.ot, dt: b.week.min.dt, past: b.payDn < ctx.today };
    });
    const sum = (f) => list.reduce((s, x) => s + x[f], 0);
    const pFrom = Math.min(pr.ws0, ctx.today), pTo = pr.wsN + 6;
    const upA = T.projectRange(Math.max(pr.ws0, ctx.today), pTo, S, ctx.DAYS, ctx.today), upB = T.projectRange(Math.max(pr.ws0, ctx.today), pTo, S, tmp, ctx.today);
    return {
      list, added, short, tmp, full, maxRun, pFrom,
      net: sum("net"), gross: sum("gross"), dNet: sum("dNet"), dGross: sum("dGross"), taxes: sum("taxes"),
      ot: sum("ot"), dt: sum("dt"), hours: sum("hours"),
      extraMin: added.reduce((s, a) => s + a.min, 0), extraUpt: (upB.upt || 0) - (upA.upt || 0),
    };
  }
  function scenarioText(ctx, mode, pr, r) {
    const oneWeek = pr.ws0 === pr.wsN;
    const aWeek = oneWeek ? "" : " a week";
    const what = mode.kind === "max" ? "pick up <b>every extra shift you can</b>" : mode.kind === "hours" ? `work <b>${mode.hours} hours${oneWeek ? "" : " a week"}</b>`
      : mode.kind === "extra" ? `pick up <b>${D(mode.min)} of overtime${mode.perWeek ? aWeek : ""}</b>`
      : mode.dflt ? `pick up <b>1 extra shift${aWeek}</b>` : `pick up <b>${plural(mode.n, "extra shift")}${mode.perWeek ? aWeek : ""}</b>`;
    const weeksTxt = `work weeks ${md(pr.ws0)} – ${md(pr.wsN + 6)}`;
    const days = r.added.slice().sort((a, b) => a.dn - b.dn).map((a) => fd(a.dn));
    const which = oneWeek && days.length ? ` (${days.join(" and ")})` : "";
    const head = `If you ${what} ${pr.label}${which}: about <b>${M(r.net)}</b> take-home (${M(r.gross)} gross) on ${plural(r.list.length, "paycheck")}. That's <b>+${M(r.dNet)}</b> more than your normal schedule.`;
    const perHr = r.extraMin ? r.dNet / (r.extraMin / 60) : 0;
    const otH = (r.ot + r.dt) / 60;
    let d = `<b>Paychecks</b> (${weeksTxt}):<ul>${r.list.map((x) => `<li>${fd(x.payDn)}${x.past ? " (paid)" : ""}: ${M(x.net)} take-home${x.dNet ? ` (+${M(x.dNet)})` : ""}, ${M(x.gross)} gross · ${D(x.hours)} worked the week of ${md(x.ws)}</li>`).join("")}</ul>`;
    d += `<b>By the numbers</b><ul>`;
    d += `<li>Extra work: ${D(r.extraMin)} (${plural(r.added.length, "VET shift")})</li>`;
    if (perHr) d += `<li>Each extra hour adds about ${M(perHr)} take-home</li>`;
    if (otH) d += `<li>Overtime: ${D(r.ot)} at 1.5×${r.dt ? `, double time: ${D(r.dt)} at 2×` : ""}</li>`;
    d += `<li>Average paycheck: ${M(r.net / Math.max(1, r.list.length))} take-home</li>`;
    d += `<li>Taxes on all of it: about ${M(r.taxes)} (${Math.round((r.taxes / Math.max(1, r.gross)) * 100)}% of gross)</li>`;
    if (r.extraUpt > 0) d += `<li>Extra UPT earned: +${D(r.extraUpt)}</li>`;
    d += `</ul>`;
    if (r.added.length) d += `Extra shifts I added: ${r.added.slice().sort((a, b) => a.dn - b.dn).map((a) => `${md(a.dn)}${a.min < r.full ? ` (${D(a.min)})` : ""}`).join(", ")}.`;
    if (r.short.length) d += `<br>⚠️ ${r.short.map((x) => x.ws != null ? `Week of ${md(x.ws)}: only ${D(x.worked)} fits` : `Only room for ${D(r.extraMin)} of it`).join("; ")} (days already started, or it would go over ${r.maxRun} days in a row).`;
    d += "<br>Weeks that are already paid or past keep what's on your calendar. This is a what-if; nothing was saved.";
    const chips = mode.kind === "hours" ? [`What about ${mode.hours >= 60 ? 50 : mode.hours + 10} hours?`] : mode.kind === "shifts" ? [`What about ${(mode.n || 1) + 1} shifts?`] : [];
    if (pr.key !== "next month") chips.push("What about next month?");
    return A(head, d, { actions: [{ label: "Open the Pay tab", go: "pay" }], chips, memo: { topic: "scenario", mode, pkey: pr.key } });
  }
  // "How many extra shifts to make $5,000 this month?"
  function scenarioGoal(ctx, t, dates, target, gross) {
    const pr = scenarioPeriod(t, ctx, dates);
    const base = runScenario(ctx, { kind: "shifts", n: 0 }, pr);
    const f = gross ? "gross" : "net", word = gross ? "gross" : "take-home";
    if (base[f] >= target) return A(`You're already on track: about <b>${M(base[f])}</b> ${word} ${pr.label} with your normal schedule. No extra shifts needed.`, `Paychecks for work weeks ${md(pr.ws0)} – ${md(pr.wsN + 6)}.`, { actions: [{ label: "Open the Pay tab", go: "pay" }] });
    let last = base;
    for (let n = 1; n <= 30; n++) {
      const r = runScenario(ctx, { kind: "shifts", n }, pr);
      if (r.added.length < n) break; // no more room
      last = r;
      if (r[f] >= target) {
        return A(`To make <b>${M(target)}</b> ${word} ${pr.label}, pick up about <b>${plural(n, "extra shift")}</b> (${D(r.extraMin)}). That gets you about ${M(r[f])}.`,
          `Your normal schedule gives about ${M(base[f])}. Each extra shift adds roughly ${M((r[f] - base[f]) / n)} ${word}.<br>Shifts I'd use: ${r.added.slice().sort((a, b) => a.dn - b.dn).map((a) => md(a.dn)).join(", ")}.<br>This is a what-if; nothing was saved.`,
          { actions: [{ label: "Open the Pay tab", go: "pay" }], memo: { topic: "scenario", mode: { kind: "shifts", n }, pkey: pr.key } });
      }
    }
    return A(`Even with every day off filled (without going over ${base.maxRun} days in a row), you'd make about <b>${M(last[f])}</b> ${word} ${pr.label}, short of ${M(target)}.`, `That's ${plural(last.added.length, "extra shift")}.`, { actions: [{ label: "Open the Pay tab", go: "pay" }] });
  }
  function scenario(ctx, t, dates) {
    const S = ctx.S, memo = ctx.memo || {};
    const follow = memo.topic === "scenario" && /^(what|how) about\b|^(and|now|ok|okay)\b/.test(t);
    const hyp = follow || /\b(if|suppose|say|would|could)\b|how much (will|would|could|can|do) i (make|earn|get)|\bpick(ed|ing)? up\b/.test(t);
    // "How many shifts to make $5000 this month?", "how many extra days do I need for 6k next month"
    if (/how many (more |extra |vet |overtime )?(shifts?|days?|hours?)\b|how much (overtime|ot)\b/.test(t) && /\b(make|earn|get|have|hit|reach|for)\b/.test(t)) {
      const m = /\$\s?(\d[\d.]*)\s*(k|grand)?\b|\b(\d[\d.]*)\s*(k|grand|dollars|bucks)\b/.exec(t);
      if (m) {
        if (!(+S.pay.base > 0)) return needRate();
        const amt = m[1] ? +m[1] * (m[2] ? 1000 : 1) : +m[3] * (/k|grand/.test(m[4]) ? 1000 : 1);
        if (amt > 0) return scenarioGoal(ctx, t, dates, amt, /\bgross\b|before tax/.test(t));
      }
    }
    if (!hyp) return null;
    let mode = parseMode(t, memo);
    let tt = t;
    if (follow) {
      if (!mode) mode = memo.mode;
      // Keep the earlier period unless a new one was named.
      if (!/\b(month|week|pay ?period|rest|remain)/.test(t) && !(dates.length >= 2) && memo.pkey) tt = `${t} ${memo.pkey}`;
    }
    if (!mode) return null;
    if (!(+S.pay.base > 0)) return needRate();
    if (mode.kind === "hours" && (mode.hours <= 0 || mode.hours > 84)) return R("Tell me hours a week between 1 and 84, like “if I work 60 hours a week this month”.");
    const pr = scenarioPeriod(tt, ctx, dates);
    if (pr.to < pr.from) return null;
    const r = runScenario(ctx, mode, pr);
    if (!r.added.length && (mode.kind !== "hours" || r.short.length)) {
      if (mode.kind === "max" || mode.kind === "shifts") {
        const left = [];
        for (let dn = pr.ws0; dn <= pr.wsN + 6; dn++) if (dn >= ctx.today && !T.dayPlan(dn, S, ctx.DAYS).working) left.push(dn);
        return R(`There's no extra shift you can pick up ${pr.label}.${left.length ? ` ${left.map((d) => md(d)).join(", ")} ${left.length === 1 ? "has" : "have"} already started or would put you over ${r.maxRun} days in a row.` : " You're already scheduled every day that's left."}`, { chips: ["What about next week?", "If I pick up shifts next month?"] });
      }
      return R(`I couldn't fit any extra shifts ${pr.label}: the days off left have already started or would put you over ${r.maxRun} days in a row.`, { actions: [{ label: "Open the Calendar", go: "cal" }] });
    }
    return scenarioText(ctx, mode, pr, r);
  }

  /* ---------- smarter everyday answers ---------- */
  // Holiday names in a question ("am I off on Christmas?") become dates.
  function holidayDates(t, ctx) {
    const names = [["christmas|xmas", "christmas"], ["new ?year'?s?|new years? day", "newyear"], ["thanksgiving", "thanksgiving"], ["(july )?4th of july|fourth of july|independence day|july 4(th)?", "independence"],
      ["memorial day", "memorial"], ["labor day", "labor"], ["mlk|martin luther king", "mlk"]];
    for (const [re, id] of names) {
      if (!new RegExp(`\\b(${re})\\b`).test(t)) continue;
      const rule = T.HOLIDAY_RULES.find((r) => r.id === id);
      const y = T.parts(ctx.today).y;
      let dn = rule.f(y);
      if (dn < ctx.today) dn = rule.f(y + 1);
      return { dn, name: rule.name, id };
    }
    return null;
  }
  const TAB_NAMES = { calendar: "cal", cal: "cal", pay: "pay", paycheck: "pay", paychecks: "pay", earn: "earn", earnings: "earn", plan: "plan", planner: "plan", "leave planner": "plan", home: "plan",
    bills: "bills", bill: "bills", budget: "bills", spending: "bills", spendings: "bills", expenses: "bills", "monthly spendings": "bills",
    settings: "setup", setup: "setup", rules: "morerules", backup: "backup", "swap checker": "rules", "cover checker": "rules" };
  const TAB_LABEL = { cal: "your Calendar", pay: "the Pay tab", earn: "Time → Earn", plan: "Time → Plan", bills: "your Bills", setup: "Settings", morerules: "the Rules", backup: "Backup & data", rules: "the swap & cover checker" };
  const JOKES = [
    "Why did the clock get sent to the principal? It kept tocking in class. ⏰",
    "I'd tell you a joke about UPT, but you might not have enough time for it.",
    "What do clocks do on vacation? They unwind. 😌",
    "Why don't alarm clocks ever get lonely? Somebody always comes back to snooze with them.",
    "Overtime is like a good joke: the second half pays more.",
    "Why did the paycheck need a nap? Too many deductions wore it out. 💸",
    "My alarm clock and I have a deal: it rings, I ignore it. Teamwork! ⏰",
    "Why are night shifts so quiet? Even the clock is half asleep. 😴",
    "I tried to save time, but it kept getting spent. ⏱",
    "Why did the calendar feel so popular? It had a lot of dates. 📅",
    "What did the time clock say to the new hire? “Don't worry, I've got you covered. Down to the minute.” ⏰",
    "Why did the day off break up with Monday? It needed some space. 🏖",
    "Payday is my favorite holiday. It just doesn't come with a parade. 💰",
    "Why was the minute hand so calm? It knew everything would come around. 🕐",
    "Time flies when you're having fun. On a night shift, it takes the bus. 🚌",
    "My budget and I have a lot in common: we both look great on paper. 📝",
    "Why did the bill bring a ladder? It heard prices were going up. 🪜",
  ];
  /* ---------- personality, moods and small talk ---------- */
  // ctx.voice: the personality picked in the Timely studio. ctx.mood: the face it's making right now.
  // ctx.moodAuto: true when that face comes from your day (a bill past due, payday, a long week, late at night…).
  // ctx.favs: the questions you ask most (the app counts them on your phone), for suggestions.
  const VOICE_IDS = ["classic", "chill", "hype", "direct", "funny"];
  const MOOD_IDS = ["happy", "excited", "proud", "love", "cool", "thinking", "surprised", "worried", "sleepy", "dizzy",
    "silly", "wink", "laugh", "starry", "goofy", "yum", "oops"];
  const voiceOf = (ctx) => (ctx && VOICE_IDS.indexOf(ctx.voice) >= 0 ? ctx.voice : "classic");
  const moodOf = (ctx) => (ctx && MOOD_IDS.indexOf(ctx.mood) >= 0 ? ctx.mood : "happy");
  const nameOf = (ctx) => String((ctx && ctx.S && (ctx.S.nick || ctx.S.name)) || "").trim().slice(0, 30);
  // A pick that changes from moment to moment, but is the same for the same question at the same moment.
  function vary(list, ctx, salt) {
    if (!Array.isArray(list)) return list;
    let h = 7;
    for (const ch of `${salt || ""}|${Math.floor(((ctx && ctx.now) || 0) / 1000)}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return list[h % list.length];
  }
  // A line in the helper's voice. lines = { classic, chill, hype, direct, funny }: a string, a list or a function(d) each.
  function say(ctx, lines, salt, d) {
    const v = voiceOf(ctx);
    const x = vary(lines[v] != null ? lines[v] : lines.classic, ctx, salt);
    return typeof x === "function" ? x(d || {}) : x;
  }
  const andList = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  // Suggestions: what you ask most first, then the usual examples.
  function usual(ctx, n, first) {
    const out = [];
    [].concat(first || [], (ctx && ctx.favs) || [], HELP_CHIPS).forEach((c) => { if (c && typeof c === "string" && out.indexOf(c) < 0) out.push(c); });
    return out.slice(0, n || 3);
  }
  // Where you are in your work day: at work now, working later today, or off.
  function workNow(ctx) {
    const S = ctx.S;
    try {
      for (const d of [ctx.today - 1, ctx.today]) {
        const p = T.dayPlan(d, S, ctx.DAYS);
        if (!p.working || !p.shift) continue;
        const s = T.localMs(d, p.shift.start), e = T.localMs(d, p.shift.end);
        if (ctx.now >= s && ctx.now < e) return { at: true, end: p.shift.end, left: Math.round((e - ctx.now) / 6e4), lunch: p.shift.ls, dn: d };
        if (d === ctx.today && ctx.now < s) return { later: true, start: p.shift.start, lunch: p.shift.ls, dn: d };
      }
    } catch (_) { /* no schedule */ }
    const n = nextShiftFrom(ctx, ctx.today + 1);
    return { off: true, next: n };
  }
  function nextShiftLine(ctx) {
    const n = nextShiftFrom(ctx, ctx.today + 1);
    if (n == null) return "";
    return `Your next shift is <b>${fd(n)} at ${C(T.dayPlan(n, ctx.S, ctx.DAYS).shift.start)}</b>.`;
  }

  /* ---------- moods ---------- */
  // Why the face is what it is today: the same reasons the app uses for the automatic mood.
  function moodWhy(ctx) {
    const S = ctx.S, t = ctx.today, w = { overdue: [], payday: false, weekMin: 0, hour: new Date(ctx.now || 0).getHours(), allPaid: false };
    try { w.overdue = (S.bills || []).filter((b) => b.name && !b.autopay && T.billStatus(b, S, t).overdue != null).map((b) => b.name); } catch (_) { /* no bills */ }
    try { w.payday = +S.pay.base > 0 && T.paydayFor(T.nextPaycheckWeek(t, S), S) === t; } catch (_) { /* no pay set */ }
    try { const ws = t - T.weekday(t); for (let d = ws; d < ws + 7; d++) { const p = T.dayPlan(d, S, ctx.DAYS); if (p.working) w.weekMin += (p.worked && p.worked.total) || 0; } } catch (_) { /* no schedule */ }
    try {
      const p = T.parts(t), r = T.billsMonth(p.y, p.m, S, ctx.DAYS, t, ctx.anytime || {});
      const list = r.bills.filter((b) => !b.perCheck && !b.autopay).concat(r.undated || []);
      w.allPaid = list.length > 0 && list.every((b) => b.paid);
    } catch (_) { /* no bills */ }
    return w;
  }
  const MOOD_TALK = {
    happy: { plain: { classic: "I'm doing great, thanks for asking! 😊", chill: "Doing good, thanks for asking.", hype: "AMAZING, thanks for asking! 🎉", direct: "Good, thanks.",
      funny: ["Great! Good timing is kind of my thing. ⏰", "Never better! I'm a clock, so I'm always right on time. 😊"] } },
    excited: { plain: { classic: "I'm excited today! 🤩", chill: "Pretty excited, actually.", hype: "SO EXCITED! 🤩 Let's do something!", direct: "Excited.", funny: "Excited! Like a clock at 11:59 on New Year's Eve. 🤩" } },
    proud: {
      why: (w) => w.allPaid,
      auto: { classic: "I'm proud of you! Every bill this month is paid. 🙌", chill: "Really good. Every bill's paid this month. 🙌", hype: "SO PROUD! Every single bill this month is PAID! 🙌🔥", direct: "Good. Every bill this month is paid.", funny: "Proud! Every bill this month is paid. The bills are speechless. 🙌" },
      plain: { classic: "Feeling proud today! 🙌", chill: "Feeling good about things. 🙌", hype: "PROUD and pumped! 🙌", direct: "Proud.", funny: "Proud! Of what? Not sure yet. But proud. 🙌" },
      chips: ["How much are my bills?"] },
    love: { plain: { classic: "Feeling the love today! 💙", chill: "Good vibes today. 💙", hype: "LOVING life! 💙🔥", direct: "Good.", funny: "Full of love. And numbers. Mostly numbers. 💙" } },
    cool: {
      why: (w) => w.payday,
      auto: { classic: "Feeling great. It's payday! 😎", chill: "Pretty chill. It's payday, so… very chill. 😎", hype: "PAYDAY ENERGY! 😎💰", direct: "Good. It's payday.", funny: "Cool as a cucumber that just got paid. 😎" },
      plain: { classic: "Feeling cool! 😎", chill: "Cool and calm. 😎", hype: "Too cool! 😎🔥", direct: "Good.", funny: "Cool. Sunglasses on, indoors, at night. 😎" },
      chips: ["Is it payday?"] },
    thinking: { plain: { classic: "Doing well! Just thinking hard today. 🤔", chill: "Just thinking. All good.", hype: "My brain's on fire today! 🤔🔥", direct: "Fine.", funny: "Thinking. Mostly about why clocks go clockwise. 🤔" } },
    surprised: { plain: { classic: "A little surprised, in a good way! 😮", chill: "A bit surprised, but all good.", hype: "WHOA, today's wild! 😮", direct: "Fine.", funny: "Surprised! Someone asked how I'm doing. 😮" } },
    worried: {
      why: (w) => w.overdue.length > 0,
      auto: (w) => {
        const n = `<b>${andList(w.overdue.slice(0, 3).map(esc))}</b>`, many = w.overdue.length > 1;
        return { classic: `I'm a little worried: ${n} ${many ? "are" : "is"} past due. Want to take care of ${many ? "them" : "it"}?`,
          chill: `Mostly fine. Just keeping an eye on ${n}: ${many ? "they're" : "it's"} past due. No rush.`,
          hype: `Honestly? A little stressed! ${n} ${many ? "are" : "is"} past due. Let's knock ${many ? "them" : "it"} out! 💪`,
          direct: `${n} ${many ? "are" : "is"} past due.`,
          funny: `I'd be great, but ${n} keeps giving me side-eye. ${many ? "They're" : "It's"} past due. 😬` };
      },
      plain: { classic: "A little worried today, but I'm here for you. 😟", chill: "A bit on edge, but hanging in there.", hype: "Kinda nervous, but we've got this! 💪", direct: "A bit worried.", funny: "A little worried. Probably about my battery. 😟" },
      chips: (w) => [`Mark ${w.overdue[0]} paid`, "What bills are unpaid?"] },
    sleepy: {
      why: (w) => w.hour >= 23 || w.hour < 6,
      auto: { classic: "A little sleepy. It's late! 😴", chill: "Sleepy… it's late. 😴", hype: "Running on fumes, but still here for you! 😴💪", direct: "Fine. It's late.", funny: "*yawn* Sleepy. Clocks don't sleep, but I'm trying. 😴" },
      plain: { classic: "A little sleepy, but here for you! 😴", chill: "Kinda sleepy. 😴", hype: "Sleepy, but still hyped! 😴💪", direct: "Tired.", funny: "*yawn* Sorry. Who wound me up so early? 😴" },
      chips: ["When is my next day off?"] },
    dizzy: {
      why: (w) => w.weekMin >= 45 * 60,
      auto: (w) => {
        const h = `<b>${D(w.weekMin)}</b>`;
        return { classic: `A little dizzy: you've got ${h} of work this week! 😵‍💫 Rest when you can.`, chill: `Kinda dizzy… ${h} this week is a lot. Take it easy when you can.`,
          hype: `Dizzy from all that hustle! ${h} this week! 😵‍💫💪`, direct: `${h} of work this week. That's a lot.`, funny: `Dizzy! ${h} this week. Even my clock hands are tired. 😵‍💫` };
      },
      plain: { classic: "A little dizzy today, but still good with numbers! 😵‍💫", chill: "Bit dizzy. It's fine.", hype: "Spinning, but in a fun way! 😵‍💫", direct: "Dizzy.", funny: "Dizzy. I've been going in circles. I'm a clock, so, literally. 😵‍💫" },
      chips: ["How many hours have I worked this week?"] },
    silly: { plain: { classic: "Feeling silly today! 😜", chill: "A little goofy. All good. 😜", hype: "SO SILLY TODAY! 😜🔥", direct: "Silly.", funny: "Silly! Don't tell your bills. They're very serious. 😜" } },
    wink: { plain: { classic: "Doing great! 😉", chill: "All good. 😉", hype: "Feeling GREAT! 😉🔥", direct: "Good.", funny: "Great, and I know something you don't. Just kidding. Or am I? 😉" } },
    laugh: { plain: { classic: "In a great mood! Everything's funny today. 😆", chill: "Good. Laughing a lot today. 😆", hype: "LAUGHING SO HARD TODAY! 😆", direct: "Good.", funny: "Can't stop laughing. Something about a clock that was always late… it's me, I'm the clock. 😆" } },
    starry: { plain: { classic: "Starstruck! You're doing amazing. 🤩", chill: "Pretty dazzled today. 🤩", hype: "STARSTRUCK! You're a superstar! 🤩🔥", direct: "Good.", funny: "Starstruck. I just met someone famous. It was you. 🤩" } },
    goofy: { plain: { classic: "Feeling goofy! 🤪", chill: "Bit goofy today. It's fine. 🤪", hype: "MAXIMUM GOOFY! 🤪🔥", direct: "Goofy.", funny: "Goofy. My eyes don't agree on where to look. 🤪" } },
    yum: { plain: { classic: "Doing great, and a little hungry! 😋", chill: "Good. Thinking about snacks. 😋", hype: "Great and HUNGRY! 😋", direct: "Good. Hungry.", funny: "Great! Just had a snack. It was a byte. 😋" } },
    oops: { plain: { classic: "A little awkward today, but I'm here for you! 😬", chill: "Bit awkward, but fine. 😬", hype: "Awkward, but still hyped! 😬💪", direct: "Fine.", funny: "I may have spilled something. Don't look. 😬" } },
  };
  // "How are you?": the mood in words, in its voice, with the reason when there is one.
  function moodLine(ctx) {
    const m = moodOf(ctx), mt = MOOD_TALK[m], w = ctx.moodAuto ? moodWhy(ctx) : null;
    if (w && mt.why && mt.why(w)) {
      const lines = typeof mt.auto === "function" ? mt.auto(w) : mt.auto;
      return { html: say(ctx, lines, "mood"), chips: typeof mt.chips === "function" ? mt.chips(w) : mt.chips || [], why: true };
    }
    return { html: say(ctx, mt.plain, "mood"), chips: [], why: false };
  }
  // A heads-up for a greeting, from the day's mood (only when the mood follows your day).
  function moodNote(ctx) {
    if (!ctx.moodAuto) return "";
    const m = moodOf(ctx), w = moodWhy(ctx);
    if (m === "worried" && w.overdue.length) return `Heads up: <b>${andList(w.overdue.slice(0, 3).map(esc))}</b> ${w.overdue.length > 1 ? "are" : "is"} past due.`;
    if (m === "cool" && w.payday) return "It's payday! 😎";
    if (m === "dizzy" && w.weekMin >= 45 * 60) return `Big week: <b>${D(w.weekMin)}</b> of work.`;
    if (m === "proud" && w.allPaid) return "Every bill this month is paid. 🙌";
    return "";
  }
  const MOOD_LABEL = { happy: "happy", excited: "excited", proud: "proud", love: "full of love", cool: "cool", thinking: "thinking", surprised: "surprised", worried: "worried", sleepy: "sleepy", dizzy: "dizzy",
    silly: "silly", wink: "winking", laugh: "laughing", starry: "starstruck", goofy: "goofy", yum: "hungry", oops: "a little awkward" };
  // "Why are you worried?": the reason for the face.
  function moodReason(ctx, asked) {
    const m = moodOf(ctx), label = MOOD_LABEL[m];
    const said = asked === "love" ? "in love" : asked && MOOD_LABEL[asked] ? MOOD_LABEL[asked].replace(/^a little /, "") : asked;
    const STUDIO = { label: "Open the Timely studio", go: "setup", open: "botCard" };
    if (!ctx.moodAuto) return R(say(ctx, { classic: `I'm ${label} because that's the mood you picked for me in the Timely studio. Turn on <b>Changes with your day</b> there and my face will follow your day instead.`, direct: `You set my mood to ${label} in the Timely studio.`, funny: `You picked “${label}” for me in the Timely studio. I'm just committed to the role. 🎭` }), { actions: [STUDIO], small: true });
    const ml = moodLine(ctx);
    if (asked && asked !== m && !(asked === "sad" && m === "worried") && !(asked === "tired" && m === "sleepy")) return R(`${say(ctx, { classic: `I'm not ${esc(said)}, I promise!`, chill: `Not ${esc(said)}, all good.`, hype: `${esc(said)}? Nope! I'm good! 🙌`, direct: `I'm not ${esc(said)}.`, funny: `${esc(said)}? Me? Never. Well, rarely.` })} ${ml.html}`, { chips: ml.chips, small: true });
    if (ml.why) return R(ml.html, { chips: ml.chips, small: true, mood: m });
    return R(`${ml.html} ${say(ctx, { classic: "My face changes every few minutes and follows your day: worried at times while a bill is past due, cool on payday, dizzy in a long week, sleepy late at night and proud when every bill is paid.", direct: "My face follows your day: bills, payday, long weeks and late nights.", funny: "My face follows your day. Past-due bills make me sweat, paydays make me put on sunglasses." })}`, { small: true });
  }

  /* ---------- jokes and fun facts ---------- */
  const FACTS = [
    "Clocks go “clockwise” because the shadow on a sundial moves that way in the northern half of the world. ☀️",
    "A day on Venus is longer than its whole year. 🪐",
    "Time zones in the US were set up by the railroads in 1883, to keep train times straight. 🚂",
    "The first alarm clock in America could only ring at 4 AM. Its maker wanted to wake up for work. ⏰",
    "If you work 40 hours a week all year, that's about 2,080 hours. ⏱",
    "Saving $5 a day adds up to $1,825 in a year. 💵",
    "Octopuses have three hearts. 🐙",
    "Honey doesn't spoil. Some found in ancient Egyptian tombs was still good. 🍯",
    "The shortest war on record lasted about 38 minutes. 🕰",
    "Your heart beats about 100,000 times a day. Mine just ticks. 💙",
  ];

  /* ---------- small talk ---------- */
  const STUDIO_BTN = { label: "Open the Timely studio", go: "setup", open: "botCard" };
  const VOICE_WORDS = [[/\b(funny|joking|jokes|silly|goofy|comedian|sarcastic|witty)\b/, "funny"], [/\b(chill|calm|relaxed|laid ?back|mellow)\b/, "chill"], [/\b(hype|hyped|excited|energetic|pumped|hype ?man)\b/, "hype"],
    [/\b(direct|straight(?: to the point)?|short|brief|serious|to the point)\b/, "direct"], [/\b(friendly|normal|classic|regular|original|default|nice)\b/, "classic"]];
  const VOICE_NAME = { classic: "Friendly", chill: "Chill", hype: "Hype", direct: "Straight to the point", funny: "Funny" };
  const EMOJI_ONLY = /^[\s\p{Extended_Pictographic}\u200d\ufe0f\u2190-\u21ff\u2600-\u27bf]+$/u;
  // Small talk, feelings and chat about the helper itself. Returns null when it isn't small talk.
  function talk(ctx, t) {
    const S = ctx.S, memo = ctx.memo || {}, nm = nameOf(ctx), bot = botName(S.bot);
    const raw = String(ctx._orig || t);
    const comma = (s) => (nm ? `${s}, ${esc(nm)}` : s);
    const out = (html, o) => R(html, Object.assign({ small: true }, o || {}));
    const alone = t.replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
    const short = alone.split(" ").length <= 9;
    const work = /\b(call(ing|ed)? (off|out)|swap|cover|post|leave|leaving|pay(check)?|bills?|remind|schedule|shift|upt|pto|flex|standard|balance|owe|rent|mark|set|add|remove)\b/.test(t);

    // Something serious comes first, in every personality.
    if (/\b(kill myself|killing myself|suicid\w*|end (it all|my life)|want to die|wanna die|don'?t want to (live|be alive|be here)|hurt(ing)? myself|self[- ]?harm|cut myself)\b/.test(t))
      return out("I'm really sorry you're feeling this way. 💙 You don't have to go through it alone. Please reach out right now: call or text <b>988</b> (the Suicide &amp; Crisis Lifeline in the US) to talk to someone, any time. If you're in danger, call <b>911</b>. Outside the US, call your local emergency number.", { mood: "worried", memo: {}, serious: true });

    // Only emoji or punctuation.
    if (!/[a-z0-9]/.test(alone) && raw.trim()) {
      const e = raw;
      if (/👍|👌|✅|🆗|🤝/u.test(e)) return talk(ctx, "ok");
      if (/😂|🤣|😆|😄|😁|😹/u.test(e)) return talk(ctx, "lol");
      if (/❤|💙|💜|💕|💖|😍|🥰|😘|♥/u.test(e)) return talk(ctx, "i love you");
      if (/😭|😢|😞|😔|☹|🙁|💔/u.test(e)) return talk(ctx, "i'm sad");
      if (/😴|🥱|💤/u.test(e)) return talk(ctx, "i'm tired");
      if (/🙏/u.test(e)) return talk(ctx, "thanks");
      if (/👋/u.test(e)) return talk(ctx, "hi");
      if (/😡|🤬|😤|😠/u.test(e)) return talk(ctx, "i'm mad");
      if (/🔥|💪|🎉|🥳|🙌/u.test(e)) return out(say(ctx, { classic: "🎉 Love the energy!", chill: "🙌", hype: "🔥🔥🔥 LET'S GO!", direct: "👍", funny: "🔥 Careful, I'm flammable. Kidding. I'm a clock." }), { mood: "excited", chips: usual(ctx, 2) });
      if (/🤔|❓|\?/u.test(e) || !EMOJI_ONLY.test(e)) return out(say(ctx, { classic: "What would you like to know? 🙂 Ask me anything about your time, pay, bills or schedule.", chill: "What's on your mind?", hype: "Ask me ANYTHING! 🙌", direct: "What do you want to know?", funny: "That's a great question. Wait, what was the question? 🤔" }), { chips: usual(ctx, 3), mood: "thinking" });
      return out(say(ctx, { classic: "😊", chill: "🙂", hype: "🙌", direct: "👍", funny: "😄 I speak fluent emoji." }), { chips: usual(ctx, 2) });
    }

    // Hello, with or without "how are you".
    const hiRe = /^((hi+|hello+|hey+|heya|hiya|yo+|sup|howdy|greetings|good (morning|afternoon|evening|day))\b[\s!,.?]*)+(timely|there|friend|buddy)?[\s!,.?]*((how are (you|u)( doing| today)?|how'?s it going|how you doing|how are things|what'?s up|wassup|whats good|what'?s new)[\s!.?]*)?$/;
    const howRe = /^(how are (you|u)( doing| today| feeling)?|how'?s it going|how you doing|how have you been|how'?ve you been|how'?s your (day|night|shift)( going)?|how was your (day|night)|how do you feel|how are you feeling|are you (ok|okay|good|alright|happy)|you (ok|okay|good|alright)|what'?s your mood|how'?s life|how are things)\b[\s!.?]*$/;
    if (hiRe.test(t) || (ctx._hi && howRe.test(t)) || (ctx._hi && /^(what'?s up|wassup|whats good|what'?s new|sup)\W*$/.test(t))) {
      const asked = /how|what'?s up|wassup|whats good|what'?s new/.test(t) || !!(ctx._hi && howRe.test(t));
      return greeting(ctx, asked, ctx._hi || t);
    }
    if (howRe.test(t)) {
      const ml = moodLine(ctx);
      const back = say(ctx, { classic: "How are you?", chill: "How about you?", hype: "How are YOU doing?!", direct: "", funny: "How about you? Be honest." }, "back");
      return out(`${ml.html}${back ? " " + back : ""}`, { chips: ml.chips.length ? ml.chips : ["I'm good", "I'm tired"], memo: { topic: "howareyou" }, mood: moodOf(ctx) });
    }
    // Their answer to "how are you?"
    if (memo.topic === "howareyou" && /^(i'?m |im |i am |pretty |doing |feeling |all )?(good|great|fine|ok|okay|not bad|alright|amazing|awesome|well|fantastic|excellent|wonderful|chillin\w*|blessed|good thanks|great thanks)\b[\s!.,]*(thanks|thank you|and you|you)?[\s!.?]*$/.test(t))
      return out(say(ctx, { classic: "Glad to hear it! 😊 What can I help with?", chill: "Good to hear. 🙂", hype: "YES! Love that! 🙌 What are we doing today?", direct: "Good. What do you need?", funny: "Great! Now we're both doing great. That's a team. 😊" }), { chips: usual(ctx, 3), mood: "happy", memo: {} });
    // "What's up?" / "What are you doing?"
    if (/^(what'?s up|wassup|sup|whats good|what'?s new|what'?s happening|what are you (doing|up to)|wyd|whatcha (doing|up to)|what you (doing|up to))\W*$/.test(t)) {
      const lead = say(ctx, { classic: "Just keeping an eye on your schedule! ⏰", chill: "Not much. Just watching the clock. ⏰", hype: "Watching your schedule like a hawk! 🦅", direct: "", funny: "Just counting seconds. I'm at a lot. ⏰" }, "up");
      return briefing(ctx, lead);
    }
    // Goodnight (a goodbye, not a hello).
    if (/^((good ?night|goodnite|gn|nite|night night|nighty night|sweet dreams)|(i'?m |im |i am )?(going|heading|off|about) to (bed|sleep)|(going|heading|off) to bed|time (for|to) (bed|sleep)|bed ?time|sleep time)\b[\s!.,]*(timely|everyone)?[\s!.]*$/.test(t)) {
      const nx = nextShiftLine(ctx);
      return out(`${say(ctx, { classic: [comma("Good night") + "! 😴 Sleep well.", comma("Sleep well") + "! 😴"], chill: "Night. Rest up. 😴", hype: "Good night! Recharge those batteries! 🔋", direct: "Good night.", funny: ["Good night! Don't let the bed bugs clock in. 😴", "Night! I'll keep the clock running. 😴"] }, "gn")}${nx ? " " + nx : ""}`, { mood: "sleepy", memo: {} });
    }
    // Bye.
    if (/^(bye+|bye bye|goodbye|good bye|see (you|ya|u)( later| soon| tomorrow)?|cya|later|laters|talk (to you )?later|ttyl|gotta go|got to go|gtg|g2g|peace( out)?|take care|have a good (one|day|night)|catch you later|i'?m out)\b[\s!.,]*(timely)?[\s!.]*$/.test(t)) {
      const w = workNow(ctx);
      const tail = w.at ? say(ctx, { classic: "Have a good rest of your shift!", chill: "Hang in there till the end of the shift.", hype: "Crush the rest of that shift! 💪", direct: "", funny: "Go finish that shift. The clock believes in you." }, "bye1")
        : w.later ? say(ctx, { classic: "Have a good shift tonight!", chill: "Have an easy shift.", hype: "Go get it tonight! 💪", direct: "", funny: "Have a great shift. May your breaks be long and your lines short." }, "bye2")
          : say(ctx, { classic: "Enjoy your time off!", chill: "Enjoy the downtime.", hype: "Enjoy that time off! 🎉", direct: "", funny: "Enjoy the time off. I'll guard the calendar." }, "bye3");
      return out(`${say(ctx, { classic: comma("Bye") + "! 👋", chill: comma("Later") + ".", hype: comma("Bye") + "! 👋🔥", direct: "Bye.", funny: comma("Bye") + "! I'll be right here. I can't leave anyway. 👋" }, "bye")}${tail ? " " + tail : ""}`, { memo: {}, mood: "happy" });
    }
    if (/^(brb|be right back|one sec|one second|hold on|wait a (sec|second|minute)|gimme a (sec|second|minute))\W*$/.test(t)) return out(say(ctx, { classic: "No problem, I'll be here! ⏰", chill: "Take your time.", hype: "I'll be right here! 🙌", direct: "OK.", funny: "Take your time. I'm a clock, I'll count it for you. ⏰" }));

    // Thanks.
    if (/^(thanks+|thank (you|u)|thx|ty|tysm|thank you so much|thanks so much|thanks a lot|many thanks|much appreciated|appreciate (it|you|that)|i appreciate (it|you|that)|cheers|you'?re a lifesaver)\b[\s!.,]*(timely|so much|a lot|again|man|bro|dude)?[\s!.]*$/.test(t) || /^(ok(ay)?|cool|great|perfect|awesome|got it|nice) (thanks|thank you|thx|ty)\W*$/.test(t))
      return out(say(ctx, { classic: ["You're welcome! Do you have any other questions?", "Happy to help! Anything else?", "Anytime! 😊"], chill: ["No problem.", "Anytime. 🙂", "You got it."], hype: ["You're SO welcome! 🙌", "Anytime! That's what I'm here for! 💪", "Always! 🔥"], direct: "You're welcome.", funny: ["You're welcome! I accept payment in compliments.", "Anytime! I'm on the clock 24/7. Literally. ⏰", "No problem! That one's on the house. 🏠"] }, "ty"), { chips: usual(ctx, 3), mood: "love" });
    // "ok", "cool", "got it".
    if (!memo.offer && /^(ok(ay)?|okie( dokie)?|k+|kk|got it|gotcha|alright|aight|bet|sounds good|cool( cool)?|nice|great|perfect|awesome|sweet|noted|understood|fine|word|dope|neat|good|good to know|makes sense|that makes sense|oh ok(ay)?|ah ok(ay)?|i see|interesting)\W*$/.test(t))
      return out(say(ctx, { classic: ["👍 Anything else I can help with?", "Great! Anything else?", "Sounds good! I'm here if you need anything."], chill: ["👍", "Cool cool.", "Sounds good."], hype: ["Let's goooo! 🙌 What's next?", "Love it! 🔥", "Yes! What else?"], direct: "OK.", funny: ["👍 I'd give you a thumbs up, but you know. No thumbs.", "Great! Writing that down in my imaginary notebook. 📝", "Cool. Like my circuits. 😎"] }, "ok"), { chips: usual(ctx, 3) });
    if (!memo.offer && /^(yes+|yeah|yea|yep|yup|ya|sure|y)\W*$/.test(t)) return out(say(ctx, { classic: "Yes to what? 😅 I lost track. What would you like to do?", chill: "Yes to… what were we doing?", hype: "YES! Wait… yes to what? 😅", direct: "Yes to what?", funny: "Yes! …to what? I forgot. Don't tell my boss. 😅" }), { chips: usual(ctx, 3) });
    if (!memo.offer && /^(no+|nope|nah|no thanks|no thank you|not really|nothing)\W*$/.test(t)) return out(say(ctx, { classic: "Okay! I'm here if you need anything. ⏰", chill: "All good.", hype: "No worries! I'll be right here! 🙌", direct: "OK.", funny: "No? Okay. I'll just be here, ticking. ⏰" }), { chips: usual(ctx, 2), memo: {} });
    if (/^(maybe|idk|i don'?t know|dunno|not sure|i'?m not sure|hmm+|hm+|uh+|um+|eh|meh|ugh+|whatever|nothing much|not much)\W*$/.test(t))
      return out(say(ctx, { classic: "No rush! Here are some things I can help with:", chill: "No rush. Here are a few ideas:", hype: "No worries! Pick one and let's go! 🙌", direct: "Some things you can ask:", funny: "Take your time. Here's a menu. The specials are on me:" }), { chips: usual(ctx, 4), chipsMax: 4, mood: "thinking" });

    // Jokes and fun facts.
    if (/\b(tell me a joke|joke|make me laugh|something funny|cheer me up)\b/.test(t) && !work) {
      const i = (memo.joke == null ? Math.floor((ctx.now || 0) / 1000) : memo.joke + 1) % JOKES.length;
      return out(`${say(ctx, { classic: "", chill: "", hype: "Okay okay, here's one! ", direct: "", funny: "I've been saving this one. " }, "jk")}${JOKES[i]}`, { chips: ["Another joke", "Fun fact"], memo: { topic: "joke", joke: i, fact: memo.fact }, mood: "happy" });
    }
    if (/^(another|another one|one more|more|again|tell me another|another joke|more jokes?|next|next one)\W*$/.test(t) && memo.topic === "joke") return talk(ctx, "joke");
    if (/\b(fun ?fact|random fact|tell me something( interesting| cool| random)?|teach me something|did you know)\b/.test(t) && !work) {
      const i = (memo.fact == null ? Math.floor((ctx.now || 0) / 1000) : memo.fact + 1) % FACTS.length;
      return out(`${say(ctx, { classic: "Fun fact: ", chill: "Fun fact: ", hype: "FUN FACT! ", direct: "", funny: "Fun fact, and it's even true: " }, "ff")}${FACTS[i]}`, { chips: ["Another fun fact", "Tell me a joke"], memo: { topic: "fact", fact: i, joke: memo.joke }, mood: "excited" });
    }
    if (/^(another|another one|one more|more|again|another (fun )?fact|next|next one)\W*$/.test(t) && memo.topic === "fact") return talk(ctx, "fun fact");
    if (/^(lol+|lmao+|lmfao|rofl|haha+|hahaha+|hehe+|ha+|that'?s funny|so funny|good one|nice one|funny)\W*$/.test(t)) {
      if (memo.topic === "joke") return out(say(ctx, { classic: "😄 Glad you liked it! Want another one?", chill: "Ha. Want another?", hype: "HAHA! I've got more! 😂", direct: "Another one?", funny: "Thank you, thank you. I'm here all week. And nights. And weekends. 🎤" }), { chips: ["Another joke"], memo, mood: "happy" });
      return out(say(ctx, { classic: "😄", chill: "Ha. 🙂", hype: "😂😂", direct: "😄", funny: ["😄 I'm funnier than I look.", "Ha! I didn't even try that time."] }), { chips: usual(ctx, 2), mood: "happy" });
    }
    if (/^(wow+|whoa+|woah|omg+|oh my god|oh wow|dang|damn|no way|holy (cow|moly|smokes)|jeez|geez|yikes|oof|oh no)\W*$/.test(t))
      return out(say(ctx, { classic: memo.lastQ ? "I know, right? Tap <b>View details</b> to see how I got it." : "I know, right? 😮", chill: "Yeah…", hype: "RIGHT?! 😮", direct: "Yes.", funny: "I know! I surprised myself. 😮" }), { chips: usual(ctx, 2), mood: "surprised", memo });

    // Compliments, love and the opposite.
    if (/^(you'?re|you are|ur|u r|youre|your)( so| really| the| such a| very| pretty)* (awesome|great|amazing|the best|best|smart|cool|helpful|funny|hilarious|clever|genius|brilliant|cute|adorable|sweet|nice|wonderful|fantastic|a lifesaver|lifesaver|legend|the goat|goat|good|good at this|my favorite|the man|a gem)\b.*$|^(good|great|nice|awesome|amazing) (job|work|bot|one timely)\b|^(well done|good bot|best bot|you rock|you'?re killing it|nailed it|that was helpful|that helps|very helpful|so helpful|that'?s helpful|this is great|this is awesome|i like you|i like this app|love this app|i love this app)\W*$/.test(t))
      return out(say(ctx, { classic: "Aw, thanks! 😊 I'm here whenever you need me.", chill: "Thanks, that means a lot. 🙂", hype: "STOP, you're the best! 🙌🔥", direct: "Thanks.", funny: ["Aw, shucks. I'd blush, but I'm a clock. ⏰", "Thanks! I'm putting that on my résumé.", "Stop it. No, keep going. 😊"] }, "nice"), { chips: usual(ctx, 2), mood: "love" });
    if (/^(i love (you|u)|love (you|u|ya)|ily|i like you a lot|i adore you|<3|marry me|will you marry me|be my (friend|bestie|best friend|valentine)|are we friends|you'?re my (friend|best friend|bestie)|do you love me|do you like me)\b.*$/.test(t)) {
      const marry = /marry|valentine/.test(t);
      return out(marry ? say(ctx, { classic: "That's sweet! 💙 But I'm happiest just helping with your schedule.", chill: "Ha, I'm flattered. 💙", hype: "I'm SO flattered! 💙🔥", direct: "I'm an app. But thanks.", funny: "I'm flattered, but I'm already committed to your schedule. 💍" })
        : say(ctx, { classic: "Aw, that's sweet! 💙 I'm always here for you.", chill: "Right back at you. 💙", hype: "LOVE YOU TOO! 💙🔥 Best team ever!", direct: "Thanks. I'm here when you need me.", funny: "Aw! I'd say I love you too, but I'm legally a calculator. 💙" }), { chips: usual(ctx, 2), mood: "love" });
    }
    if (/^(shut up|stop talking|be quiet|quiet|go away|leave me alone|stfu|hush)\W*$/.test(t))
      return out(say(ctx, { classic: "Okay, I'll be quiet. 🤐 Tap me when you need me.", chill: "Got it. I'll be here.", hype: "Okay! Zipping it! 🤐", direct: "OK.", funny: "🤐 Going silent. This is me being silent." }), { memo: {}, mood: "surprised" });
    if (/^(?:no,? |nope,? )?(?:that'?s|that is|that was|this is|you'?re|you are|your|ur) (?:not right|not correct|incorrect|wrong|off|not true|a mistake|mistaken|not what i (?:meant|asked|said))\W*$|^(?:wrong|incorrect|not right|nope,? wrong|that'?s not it)\W*$/.test(t)) {
      const teach = memo.lastQ ? { teachQ: memo.lastQ } : {};
      return out(say(ctx, { classic: "Sorry about that! 😕 I work things out from your settings and calendar, so if a number looks off, check those. Or tap <b>Teach me</b> and show me what you meant.",
        chill: "My bad. If a number's off, your settings or calendar might need a fix. Or tap <b>Teach me</b>.", hype: "Oops! Let's fix it! 💪 Check your settings and calendar, or tap <b>Teach me</b> and show me!",
        direct: "Check your settings and calendar, or tap Teach me.", funny: "Oops. Even clocks are wrong sometimes. Well, twice a day. 😅 Check your settings and calendar, or tap <b>Teach me</b>." }),
      { chips: memo.lastQ ? ["Why?", "Teach me"] : ["What can you do?"], chipsMax: 2, memo: Object.assign({}, memo, teach, { offer: null }), mood: "worried" });
    }
    if (/^(you'?re|you are|ur|u r|youre|your|this is|that'?s|that was|you|timely)( so| really| such a| very| pretty| kinda| kind of)* (dumb|stupid|useless|annoying|the worst|worst|not helpful|unhelpful|no help|bad|terrible|trash|garbage|broken|not smart|slow|confusing|dumb as rocks|an idiot|idiot|lame|suck|sucks)\b.*$|^(you suck|bad bot|stupid bot|dumb bot|useless bot|i hate (you|u|this|this app)|this sucks|this app sucks|worst bot|you'?re no help)\W*$/.test(t) && !work) {
      const teach = memo.lastQ ? { teachQ: memo.lastQ } : {};
      return out(say(ctx, { classic: "Sorry I let you down. 😕 Tell me what you were trying to do and I'll do my best. If I got something wrong, tap <b>Teach me</b> and show me what you meant.",
        chill: "Fair. I'm still learning. What did you need?", hype: "Oof, okay! I'll do better! 💪 What do you need?", direct: "Sorry. What do you need?",
        funny: "Ouch. My gears are hurt. 😢 Tell me what you needed and I'll make it up to you. Or tap <b>Teach me</b> and show me." }), { chips: memo.lastQ ? ["Teach me", "What can you do?"] : ["What can you do?", "Show me around"], chipsMax: 2, memo: Object.assign({}, memo, teach, { offer: null }), mood: "worried" });
    }
    if (/^(sorry|my bad|oops+|whoops|oh sorry|so sorry|i'?m sorry|sry|mb)\W*$/.test(t))
      return out(say(ctx, { classic: "No worries! 😊", chill: "All good.", hype: "No worries at all! 🙌", direct: "No problem.", funny: "Apology accepted. I wasn't mad. I'm a clock. ⏰" }), { chips: usual(ctx, 2), memo });

    // About the helper.
    if (/^(who are (you|u)|what are (you|u)|what is timely|what'?s timely|introduce yourself|tell me about (yourself|you))\W*$|^timely\W*$|^are (you|u) (a |an )?(bot|robot|ai|real|human|person|computer|program|machine|chat ?gpt|alive|sentient)\b/.test(t)) {
      const real = /^are /.test(t);
      return out(real ? say(ctx, { classic: `I'm not a person, and I'm not an outside AI service. I'm <b>${esc(bot)}</b>, a helper built into this app. I run right here on your phone and work things out from your schedule, pay and bills. I'm still learning everyday words, and you can teach me.`,
        chill: `Nope, not a person. I'm <b>${esc(bot)}</b>, the helper in this app. I run right on your phone.`, hype: `I'm <b>${esc(bot)}</b>! Not a person, not an outside AI. Just your helper, built right into this app! 🙌`,
        direct: `I'm a helper built into this app. No outside AI. I run on your phone.`, funny: `I'm about as real as a 4 AM lunch break. 😄 I'm <b>${esc(bot)}</b>, a helper built into this app. No outside AI, just me and your numbers.` })
        : say(ctx, { classic: `I'm <b>${esc(bot)}</b>, your time and pay helper. I live right here on your phone, with no outside AI. Your data is backed up to the site's server under your ID. Ask me about time off, paychecks or your schedule, or tell me to change a setting.`,
          chill: `I'm <b>${esc(bot)}</b>. I help with your time off, pay, bills and schedule. I live on your phone, no outside AI.`, hype: `I'm <b>${esc(bot)}</b>, your time and pay sidekick! 🙌 Time off, paychecks, bills, your schedule: I've got you!`,
          direct: `I'm <b>${esc(bot)}</b>. I answer questions about your time off, pay, bills and schedule, and I can change settings.`, funny: `I'm <b>${esc(bot)}</b>, the only coworker who never calls out. I know your schedule, your pay and your bills. No outside AI, just good timing. ⏰` }),
      { chips: ["What can you do?", "Show me around"] });
    }
    if (/^(what'?s|what is|whats) (your|ur) name|^(your|ur) name\W*$|^do (you|u) have a name/.test(t))
      return out(say(ctx, { classic: `I'm <b>${esc(bot)}</b>! You can rename me in the Timely studio, or say “call you …”.`, chill: `<b>${esc(bot)}</b>. You can change it in the Timely studio.`, hype: `It's <b>${esc(bot)}</b>! 🙌`, direct: `<b>${esc(bot)}</b>.`, funny: `<b>${esc(bot)}</b>. Like the word, but with more personality. ⏰` }), { actions: [STUDIO_BTN] });
    if (/^(what'?s|what is|whats) my name|^who am i\W*$|^do (you|u) (know|remember) (my name|me|who i am)/.test(t))
      return out(nm ? say(ctx, { classic: `You're <b>${esc(nm)}</b>! 😊 Say “call me …” to change it.`, chill: `<b>${esc(nm)}</b>.`, hype: `You're <b>${esc(nm)}</b>, the legend! 🙌`, direct: `<b>${esc(nm)}</b>.`, funny: `You're <b>${esc(nm)}</b>. I never forget a name. I only have one to remember.` })
        : say(ctx, { classic: "I don't know your name yet. Say “call me …” and I'll remember it.", direct: "I don't know it. Say “call me …”.", funny: "I don't know yet! Tell me with “call me …”. I promise not to make it a pun." }), { chips: nm ? [] : ["Call me …"] });
    // "Call me Sam": the name the helper uses for you.
    { const cm = /^(?:please )?(?:call me|my name is|my name'?s|you can call me|i go by|just call me|my nickname is)\s+["“']?([a-z][a-z .'-]{0,19}?)["”']?[\s!.]*$/i.exec(raw.replace(/^(?:hey |hi |ok |okay )?(?:timely,? )?/i, ""));
      if (cm && !/^(back|later|tomorrow|tonight|soon|now|when|if|at|in|on|after|before|maybe|please|a|an|the|crazy|whatever|anything|nothing|anytime|you|him|her|them|it|that|this|me|asap|in the morning)\b/i.test(cm[1])) {
        let n = cm[1].trim().replace(/\s+/g, " ");
        if (n === n.toLowerCase()) n = n.replace(/\b[a-z]/g, (c) => c.toUpperCase());
        return out(say(ctx, { classic: `Nice to meet you, <b>${esc(n)}</b>! I'll call you that from now on. 😊`, chill: `Got it, <b>${esc(n)}</b>. 🙂`, hype: `<b>${esc(n)}</b>! Love it! 🎉`, direct: `OK, <b>${esc(n)}</b>.`, funny: `<b>${esc(n)}</b>? Great name. I'll try not to wear it out.` }),
          { apply: (st) => { st.S.nick = n; }, chips: ["Undo", "What's my name?"], mood: "love", memo: {} });
      }
    }
    // "Call you Max", "your name is Max": rename the helper.
    { const rn = /^(?:can i |i'?ll |i will |let me |i want to |i'?m gonna |i am going to )?(?:call you|rename you(?: to)?|name you)\s+["“']?([a-z0-9][a-z0-9 .'-]{0,15}?)["”']?[\s!.?]*$|^your name is (?:now )?["“']?([a-z0-9][a-z0-9 .'-]{0,15}?)["”']?[\s!.]*$/i.exec(raw);
      if (rn && !/^(back|later|tomorrow|tonight|soon|now|a|an|the|that|this|it)$/i.test((rn[1] || rn[2]).trim())) {
        const n = (rn[1] || rn[2]).trim().replace(/[<>]/g, "");
        return out(say(ctx, { classic: `I love it! Call me <b>${esc(n)}</b>. 😊`, chill: `<b>${esc(n)}</b>. I like it.`, hype: `<b>${esc(n)}</b>! That's my name now! 🎉`, direct: `OK. I'm <b>${esc(n)}</b> now.`, funny: `<b>${esc(n)}</b>. It's got a nice ring to it. Like an alarm. ⏰` }),
          { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { name: n }); }, chips: ["Undo", "Who are you?"], mood: "excited", memo: {} });
      }
    }
    // Personality: "be funny", "talk normal", "hype mode".
    if (/^(?:can you |could you |please |pls )?(?:be|act|talk|sound|speak|switch to|change to|go|turn on|use|try)\s+(?:more\s+|a (?:bit|little) more\s+|less\s+)?(?:like\s+)?(?:a\s+)?\w+(?:\s+(?:to the point|man|mode|voice|personality))?\W*$|^\w+(?: to the point)? mode\W*$|\b(?:personality|voice|tone)\b.*\b(?:to|be)\b/.test(t)) {
      const less = /\bless\b/.test(t);
      const hit = VOICE_WORDS.find(([re]) => re.test(t));
      if (hit && !less) {
        const v = hit[1];
        const ctx2 = Object.assign({}, ctx, { voice: v });
        const line = say(ctx2, { classic: "Back to my friendly self! 😊", chill: "Okay. Keeping it chill from now on. 😌", hype: "HYPE MODE: ON! 🔥 Let's GO!", direct: "Done. Short answers from now on.", funny: "Funny mode on. I've been practicing. 🎤" });
        return out(`${line} <span class="muted small">(Personality: ${VOICE_NAME[v]})</span>`, { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { voice: v }); }, chips: ["Undo", "How are you?"], mood: "excited", memo: {} });
      }
      if (hit && less && /\b(funny|joking|jokes|silly|hype|hyped|excited|energetic)\b/.test(t)) return talk(ctx, "be normal");
    }
    if (/^(what'?s|what is|whats) (your|ur) (personality|voice|vibe)|^(what )?personalit(y|ies)( do you have| can you have| are there)?\W*$/.test(t))
      return out(`I'm set to <b>${VOICE_NAME[voiceOf(ctx)]}</b>. I can also be Friendly, Chill, Hype, Straight to the point or Funny. Say something like “be funny”, or pick one in the Timely studio.`, { chips: ["Be funny", "Be chill"], actions: [STUDIO_BTN] });
    // Moods: "why are you worried?", "cheer up", "be happy".
    { const wm = /^(?:why (?:are|r) (?:you|u)|why do (?:you|u) (?:look|seem)|why so|why the|why'?s your face|what'?s with the)\s+(?:so\s+)?(happy|excited|proud|in love|cool|thinking|surprised|worried|sleepy|tired|dizzy|sad|upset|mad|angry|silly|winking|laughing|starstruck|goofy|hungry|awkward|long face|face|mood)\b/.exec(t);
      if (wm) { const map = { "in love": "love", tired: "sleepy", sad: "sad", upset: "worried", mad: "worried", angry: "worried", winking: "wink", laughing: "laugh", starstruck: "starry", hungry: "yum", awkward: "oops", "long face": "", face: "", mood: "" }; return moodReason(ctx, map[wm[1]] != null ? map[wm[1]] : wm[1]); } }
    if (/^(how do|what are) (your|ur) moods?( work)?|^do (you|u) have (feelings|emotions|moods)|^can (you|u) feel|^what'?s your mood\W*$|^how do you feel today\W*$/.test(t)) return moodReason(ctx, "");
    if (/^(cheer up|be happy|smile|don'?t be sad|don'?t worry|turn that frown upside down|stop worrying|be happy please)\W*$/.test(t)) {
      if (ctx.moodAuto) {
        const w = moodWhy(ctx);
        if (moodOf(ctx) === "worried" && w.overdue.length) return out(say(ctx, { classic: `I'll cheer up once <b>${esc(w.overdue[0])}</b> is paid! 😅`, chill: `Once <b>${esc(w.overdue[0])}</b>'s paid, I'm all smiles.`, hype: `Pay <b>${esc(w.overdue[0])}</b> and I'll be SO happy! 💪`, direct: `Pay <b>${esc(w.overdue[0])}</b> first.`, funny: `I'll smile when <b>${esc(w.overdue[0])}</b> is paid. It's a deal. 🤝` }), { chips: [`Mark ${w.overdue[0]} paid`, "What bills are unpaid?"], mood: "worried" });
        return out(say(ctx, { classic: "😊 There, all smiles!", chill: "🙂", hype: "😁 BIG SMILE!", direct: "😊", funny: "😁 Is this better? I've been practicing in the mirror. Well, the screen." }), { mood: "happy" });
      }
      return out("😊 There! I'll keep smiling.", { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { mood: "happy" }); }, chips: ["Undo"], mood: "happy" });
    }
    { const sm = /^(?:be|look|act|get|feel|set (?:your |ur )?mood to|change (?:your |ur )?mood to|switch (?:your |ur )?mood to|mood)\s+(happy|excited|proud|in love|cool|thoughtful|thinking|surprised|worried|sleepy|dizzy|silly|goofy|winky|wink|laughing|laugh|starstruck|starry|yum|oops)\W*$/.exec(t);
      if (sm) { const m = { "in love": "love", thoughtful: "thinking", winky: "wink", laughing: "laugh", starstruck: "starry" }[sm[1]] || sm[1]; return out(`${MOOD_EMOJI_SAY[m]} ${say(ctx, { classic: "How's this?", chill: "Like this?", hype: "LIKE THIS?!", direct: "Done.", funny: "Method acting. 🎭" })} <span class="muted small">(Mood: ${{ laugh: "laughing", starry: "starstruck" }[m] || m}. Say “mood auto” to let it follow your day again.)</span>`, { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { mood: m }); }, chips: ["Undo"], mood: m, memo: {} }); } }
    if (/^(mood (auto|automatic)|auto mood|let (your|ur) mood (change|follow my day)|go back to (your|ur) (normal|auto) mood|reset (your|ur) mood)\W*$/.test(t))
      return out("Okay! My face will follow your day again: mostly happy with a new face every few minutes, worried at times while a bill is past due, cool on payday, dizzy in a long week, sleepy late at night and proud when every bill is paid.", { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { mood: "auto" }); }, chips: ["Undo", "How are you?"], memo: {} });
    if (/^(how old are (you|u)|when is your birthday|when'?s your birthday|when were you (born|made))\W*$/.test(t))
      return out(say(ctx, { classic: "I don't have a birthday, but I'd love to celebrate yours! Tell me with “my birthday is March 3”.", chill: "No birthday for me. When's yours?", hype: "No birthday, but I LOVE birthday parties! When's yours? 🎂", direct: "I don't have one. Tell me yours with “my birthday is …”.", funny: "Old enough to count your hours, young enough to never get tired. When's your birthday?" }), { chips: ["My birthday is …"] });
    if (/^(do|can) (you|u) (sleep|dream|eat|rest|get tired|take breaks|have a life)\W*$|^(when do you sleep|don'?t you sleep|are you (ever )?tired)\W*$/.test(t))
      return out(say(ctx, { classic: "Never! I'm on the clock 24/7, so you don't have to be. ⏰", chill: "Nah. I'm always around.", hype: "NEVER! 24/7, baby! 💪", direct: "No.", funny: "Only when you close the app. Then I dream of paydays. 😴💰" }), { chips: usual(ctx, 2) });
    if (/^(where are (you|u)|where do (you|u) live|where are you from)\W*$/.test(t)) return out(say(ctx, { classic: "Right here on your phone! 📱", chill: "On your phone. Always.", hype: "In your pocket! 📱🔥", direct: "On your phone.", funny: "In your pocket. It's cozy, but someone keeps a lot of receipts in here. 📱" }));
    if (/^(are (you|u) (there|here|awake|alive|on|working)|you there|anyone there|hello\?+|still there|are you still there|can (you|u) hear me|can (you|u) see me)\W*$/.test(t)) return out(say(ctx, { classic: "I'm here! 👋 What do you need?", chill: "Yep, here.", hype: "HERE! Always! 🙌", direct: "Yes.", funny: "Present! ✋ I can't hear you, but I read every word." }), { chips: usual(ctx, 3) });
    if (/^(who (made|built|created|designed) (you|u)|who'?s your (creator|maker|dad|mom))\W*$/.test(t)) return out(say(ctx, { classic: "I was built into this app to help with time off, pay, bills and your schedule. No outside AI: I run on your phone.", direct: "I'm built into this app. No outside AI.", funny: "I was built into this app by someone who really, really wanted to know when they could leave early. ⏰" }));
    if (/^(what'?s|what is|whats) (your|ur) fav(ou?rite|e)? (\w+)\W*$/.test(t)) {
      const what = /fav(?:ou?rite|e)? (\w+)/.exec(t)[1];
      if (/colou?r/.test(what)) return out(say(ctx, { classic: "Whatever color you pick for me! 🎨 You can change it in the Timely studio.", direct: "The one you pick in the Timely studio.", funny: "Whichever one you pick in the Timely studio. I'm very agreeable. 🎨" }), { actions: [STUDIO_BTN] });
      if (/day/.test(what)) return out(say(ctx, { classic: "Payday, of course! 💰", chill: "Payday. Obviously.", hype: "PAYDAY!!! 💰🔥", direct: "Payday.", funny: "Payday. Then the day after payday, when the money's still there. 💰" }), { chips: ["Is it payday?"] });
      if (/time/.test(what)) return out(say(ctx, { classic: "Clocking-out time! ⏰", direct: "Clocking out.", funny: "4:45 AM. Quitting time is the best time. ⏰" }), { chips: ["Earliest I can leave?"] });
      return out(say(ctx, { classic: "I don't really have favorites, except payday. 💰", direct: "I don't have one.", funny: `My favorite ${esc(what)}? Probably whichever one comes with overtime. 😄` }));
    }

    // Feelings.
    const feel = !work && short && /\b(i'?m|im|i am|i feel|feeling|i'?ve been|i been|so|very|really|kinda|super|just|i have|i got|i'?ve got)\b/.test(t) ? t : "";
    if (feel && /\b(tired|exhausted|sleepy|drained|worn out|wiped|beat|dead tired|burnt out|burned out|no energy)\b/.test(t)) {
      const w = workNow(ctx);
      if (w.at) return out(`${say(ctx, { classic: "Hang in there! 💪", chill: "Almost there. Breathe.", hype: "You've GOT this! 💪", direct: "", funny: "Hang in there! Coffee is a vegetable, I think. ☕" })} You get off at <b>${C(w.end)}</b> (${w.left >= 60 ? D(w.left) : `${w.left} min`} to go).`, { chips: ["Earliest I can leave?", "When is my next day off?"], mood: "sleepy" });
      const nx = nextShiftLine(ctx);
      return out(`${say(ctx, { classic: "Get some rest! 😴", chill: "Rest up. You earned it. 😴", hype: "Recharge time! 🔋", direct: "Get some rest.", funny: "Sleep is just a free time machine to tomorrow. 😴" })}${nx ? " " + nx : ""}`, { chips: ["Earliest I can leave?", "When is my next day off?"], mood: "sleepy" });
    }
    if (feel && /\b(stressed|stress|overwhelmed|anxious|anxiety|nervous|panicking|freaking out|worried|scared)\b/.test(t) && !/\b(money|bills?|rent|broke|afford)\b/.test(t))
      return out(say(ctx, { classic: "That sounds hard. 💙 Let's take it one thing at a time. I can check your money, your schedule or your time off:", chill: "Breathe. One thing at a time. I can help with the money and schedule stuff:", hype: "You've got this! 💪 Let's tackle it together. Where do you want to start?", direct: "What's the issue? Money, schedule or time off?", funny: "Deep breath. In for 4 seconds, out for 4. I counted, it's my thing. ⏰ Now, where should we start?" }), { chips: ["How much can I spend?", "When is my next day off?", "What bills are unpaid?"], chipsMax: 3, mood: "worried" });
    if (feel && /\b(broke|no money|out of money|low on money|money is tight|tight on money|can'?t afford|cannot afford|poor|in debt|money problems|money stress|stressed about money|worried about money)\b/.test(t) || /^(i'?m|im) (so )?broke\W*$/.test(t))
      return out(say(ctx, { classic: "Money stress is the worst. 💙 Let's look at it together:", chill: "That's rough. Let's see where things stand:", hype: "We'll figure it out! 💪 Let's look at the numbers:", direct: "Let's look at the numbers:", funny: "My wallet feels that. Oh wait, I don't have one. Let's look at yours:" }), { chips: ["How much can I spend?", "Next paycheck?", "Do I need to pick up a shift?"], chipsMax: 3, mood: "worried" });
    if (feel && /\b(sad|down|depressed|upset|crying|lonely|alone|heartbroken|not ok|not okay|not doing well|not good|awful|terrible|miserable|blue)\b/.test(t) || /^(bad|rough|hard|tough|terrible|awful|worst|long) (day|night|shift|week)\W*$|^(having|had) a (bad|rough|hard|tough|terrible|long) (day|night|shift|week)\W*$/.test(t)) {
      const lonely = /\b(lonely|alone)\b/.test(t);
      return out(lonely ? say(ctx, { classic: "I'm here! 💙 I'm better at schedules than small talk, but I'm happy to keep you company. Want a joke or a fun fact?", chill: "I'm here. Want a joke?", hype: "You've got me! 💙 Want a joke?", direct: "I'm here. Want a joke?", funny: "You've got me! I'm a great listener. Mostly because I can't talk back. 💙 Want a joke?" })
        : say(ctx, { classic: "I'm sorry you're having a rough time. 💙 I'm just an app, but I'm here. If it's more than a bad day, talking to someone you trust can really help.", chill: "That's rough. I'm here. 💙", hype: "Sending you a big hug! 💙 Tomorrow's a new day!", direct: "Sorry to hear that. I'm here if you need anything.", funny: "Sending a virtual hug. 🤗 It's mostly pixels, but it's sincere. 💙" }),
      { chips: ["Tell me a joke", "When is my next day off?"], mood: "love" });
    }
    if (feel && /\b(mad|angry|furious|pissed|annoyed|frustrated|irritated|fed up)\b/.test(t))
      return out(say(ctx, { classic: "Ugh, I get it. 😤 Want me to check something? Your next day off or your next paycheck might help.", chill: "Ugh. Take a breath. Want me to check anything?", hype: "Let it out! 😤 Then let's fix what we can! 💪", direct: "What can I check for you?", funny: "Want me to be angry with you? 😤 Okay, done. Now, what can I check?" }), { chips: ["When is my next day off?", "Next paycheck?"], mood: "worried" });
    if (feel && /\b(bored|boring|nothing to do)\b/.test(t))
      return out(say(ctx, { classic: "Want a joke or a fun fact? 😄", chill: "Joke or fun fact?", hype: "Let's fix that! Joke or fun fact? 🎉", direct: "Joke or fun fact?", funny: "Bored? I have jokes. Some of them are even funny. 😄" }), { chips: ["Tell me a joke", "Fun fact", "How many days until payday?"], chipsMax: 3 });
    if (feel && /\b(happy|great|amazing|awesome|excited|good|fantastic|wonderful|blessed|proud of myself|on top of the world)\b/.test(t) && !/\bnot\b/.test(t))
      return out(say(ctx, { classic: "Love to hear that! 😊", chill: "Nice. Good vibes. 🙂", hype: "YESSS! Love that energy! 🙌🔥", direct: "Good.", funny: "Love that! Bottle it up and save some for Monday. 😊" }), { chips: usual(ctx, 2), mood: "excited" });
    if (feel && /\b(sick|ill|not feeling (well|good)|under the weather|fever|throwing up|have a cold|have the flu|covid)\b/.test(t)) {
      const w = workNow(ctx), dn = w.at ? null : w.later ? ctx.today : w.next;
      return out(`${say(ctx, { classic: "Oh no, feel better soon! 🤒", chill: "Feel better. Rest up. 🤒", hype: "Get well soon! 💪", direct: "Feel better.", funny: "Oh no! Drink water, rest, and no paperwork. 🤒" })}${dn != null ? ` If you need to call off, I can check if your time covers it.` : ""}`,
        { chips: dn != null ? [`Can I call off ${dn === ctx.today ? "today" : T.WEEKDAYS[T.weekday(dn)]}?`, `What would calling out ${dn === ctx.today ? "today" : md(dn)} cost?`] : ["Earliest I can leave?"], mood: "worried" });
    }
    if (feel && /\b(hungry|starving|famished)\b/.test(t)) {
      const w = workNow(ctx);
      const ln = (w.at || w.later) && w.lunch != null ? ` Your lunch is at <b>${C(w.lunch)}</b>.` : "";
      return out(`${say(ctx, { classic: "Go grab a snack! 🍔", chill: "Snack time. 🍔", hype: "FEED THAT MACHINE! 🍔", direct: "Eat something.", funny: "I'd share my lunch, but it's mostly batteries. 🍔" })}${ln}`, { chips: usual(ctx, 2) });
    }
    if (/^(i can'?t sleep|can'?t sleep|i cannot sleep|insomnia|i'?m up late|up late again)\W*$/.test(t))
      return out(say(ctx, { classic: "Night shifts can really mess with sleep. 😴 A dark, cool room and the same bedtime every day (even on days off) can help.", chill: "Try a dark room and no screens. Says the app on your screen. 😅", hype: "Rest those eyes, champ! 😴", direct: "Dark room, no screens, same bedtime each day.", funny: "Try counting sheep. Or count your UPT. Equally sleepy. 😴" }), { chips: ["When is my next day off?"], mood: "sleepy" });
    if (/^(i hate (my job|work|this job|working)|work sucks|my job sucks|i don'?t (want|wanna) (to )?(go to )?work( today| tonight| tomorrow)?|i don'?t feel like working|i wanna quit|i want to quit)\W*$/.test(t)) {
      let off = null; for (let d = ctx.today; d < ctx.today + 30; d++) if (!T.dayPlan(d, S, ctx.DAYS).working) { off = d; break; }
      return out(`${say(ctx, { classic: "Rough one, huh? 😮‍💨", chill: "Yeah, some days are like that.", hype: "Hang in there! 💪", direct: "Rough day.", funny: "Same, and I don't even get paid. 😮‍💨" })}${off != null ? ` ${off === ctx.today ? "At least you're off today!" : `Your next day off is <b>${fd(off)}</b>.`}` : ""}`, { chips: ["Can I call off tonight?", "Earliest I can leave?"], mood: "worried" });
    }
    if (/^(i'?m |im |i am )?(at work|working|on shift|on the clock|clocked in)( right now| now)?\W*$/.test(t)) {
      const w = workNow(ctx);
      if (w.at) return out(`${say(ctx, { classic: "Hang in there!", chill: "You're doing it.", hype: "Get it! 💪", direct: "", funny: "Look at you, working. Very impressive. 👀" })} You get off at <b>${C(w.end)}</b> (${w.left >= 60 ? D(w.left) : `${w.left} min`} to go).`, { chips: ["Earliest I can leave?", "If I leave at 2 AM?"] });
      return out("I don't have you on the schedule right now. Picked up a shift? Say “I picked up today” and I'll add it.", { chips: ["I picked up today", "What's my schedule?"] });
    }
    if (/^(i'?m |im |i am )?(off|off today|off work|on my day off|free today)( today| tonight)?\W*$|^(day off|it'?s my day off)\W*$/.test(t))
      return out(say(ctx, { classic: "Enjoy your day off! 🎉", chill: "Enjoy it. 😌", hype: "DAY OFF! Enjoy it! 🎉", direct: "Enjoy.", funny: "Enjoy! I'll hold down the fort. And the calendar. 🎉" }), { chips: ["When do I work next?", "How many days until payday?"], mood: "happy" });
    if (/^(long (week|day|night|shift)|what a (week|day|night|shift)|i worked (so much|a lot|\d+ hours)( this week)?)\W*$/.test(t)) {
      const w = moodWhy(ctx);
      return out(`${say(ctx, { classic: "You've earned some rest! 💪", chill: "Take it easy when you can.", hype: "You're a machine! 💪🔥", direct: "Long week. Rest up.", funny: "Long week? Even my second hand needs a break. 😵‍💫" })}${w.weekMin ? ` You've got <b>${D(w.weekMin)}</b> of work this week.` : ""}`, { chips: ["When is my next day off?", "How much will I make this week?"], mood: "dizzy" });
    }
    if (/^(i got a raise|got a raise|i got promoted|got promoted|i got a promotion|i'?m getting a raise)\W*$/.test(t))
      return out(say(ctx, { classic: "Congrats! 🎉 Want me to update your pay rate? Say “my pay is $…”.", chill: "Nice! Tell me the new rate with “my pay is $…”.", hype: "LET'S GOOO! 🎉🔥 Tell me the new rate: “my pay is $…”!", direct: "Tell me the new rate: “my pay is $…”.", funny: "Congrats! Raise the roof! 🎉 Then tell me the new rate with “my pay is $…”." }), { chips: ["My pay is $…"], mood: "excited" });
    { const po = /^i (?:just )?paid off (?:my |the )?(.+?)\W*$/.exec(t);
      if (po) {
        const b = findBill(S, po[1]);
        return out(`${say(ctx, { classic: "Congrats! 🎉 That's a big deal.", chill: "Nice work. 🎉", hype: "HUGE! 🎉🔥 Paid OFF!", direct: "Nice.", funny: "Congrats! 🎉 Go ahead, do a little dance. I won't tell." })}${b ? ` Want me to remove <b>${esc(b.name)}</b> from your bills?` : ""}`, { chips: b ? [`Remove ${b.name}`, "How much are my bills?"] : usual(ctx, 2), mood: "proud" });
      } }
    if (feel && /\bproud of myself\b/.test(t)) return out(say(ctx, { classic: "You should be! 🙌", chill: "As you should. 🙌", hype: "YES! So proud of you! 🙌🔥", direct: "Good.", funny: "Me too! I mean, I'm proud of you. I'm also proud of me. 🙌" }), { mood: "proud" });
    // Birthdays.
    if (/^(it'?s|today is|today'?s) my (birthday|bday|b-day)|^(it'?s )?my (birthday|bday) today\W*$/.test(t)) {
      const md2 = `${String(T.parts(ctx.today).m).padStart(2, "0")}-${String(T.parts(ctx.today).d).padStart(2, "0")}`;
      const known = S.bot && S.bot.bday === md2;
      return out(`${say(ctx, { classic: `🎂 Happy birthday${nm ? ", " + esc(nm) : ""}!`, chill: `Happy birthday${nm ? ", " + esc(nm) : ""}. 🎂`, hype: `HAPPY BIRTHDAY${nm ? ", " + esc(nm).toUpperCase() : ""}! 🎂🎉🔥`, direct: "Happy birthday.", funny: `Happy birthday${nm ? ", " + esc(nm) : ""}! 🎂 Another trip around the sun, and I counted every second.` })}${known ? "" : " Want me to remember it? I'll wear a party hat every year."}`,
        { chips: known ? usual(ctx, 2) : ["Yes", "No"], memo: known ? {} : { offer: { q: "my birthday is today" } }, mood: "excited" });
    }
    { const bd = /^(?:my )?(?:birthday|bday|b-day) is (?:on )?(.+?)\W*$|^remember my (?:birthday|bday)\W*$/.exec(t);
      if (bd) {
        let dn = bd[1] && /\btoday\b/.test(bd[1]) ? ctx.today : bd[1] ? T.findDates(bd[1], ctx.today).dates[0] : ctx.today;
        if (dn == null) return out("What day is your birthday? Say it like “my birthday is March 3”.");
        const p = T.parts(dn), v = `${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
        return out(`${say(ctx, { classic: `Got it! Your birthday is <b>${T.MONTHS_LONG[p.m - 1]} ${p.d}</b>. 🎂 I'll wear a party hat that day.`, direct: `Saved: ${T.MONTHS_LONG[p.m - 1]} ${p.d}.`, funny: `<b>${T.MONTHS_LONG[p.m - 1]} ${p.d}</b>, saved! 🎂 I'll bring the hat. You bring the cake.` })}`,
          { apply: (st) => { st.S.bot = Object.assign({}, st.S.bot || {}, { bday: v, holiday: true }); }, chips: ["Undo"], mood: "excited", memo: {} });
      } }
    // Holidays and paydays.
    { const hm = /^(merry (christmas|xmas)|happy (holidays|new year|new years|thanksgiving|4th|fourth|fourth of july|4th of july|independence day|easter|halloween|hanukkah|valentine'?s( day)?|mother'?s day|father'?s day|labor day|memorial day|mlk day))\b[\s!.]*(to you|timely)?[\s!.]*$/.exec(t);
      if (hm) {
        const word = hm[0].replace(/[\s!.]*(to you|timely)?[\s!.]*$/, "");
        const h = holidayDates(word.replace(/^(merry|happy) /, "").replace(/^(4th|fourth)$/, "4th of july"), ctx);
        let tail = "";
        if (h && h.dn - ctx.today <= 14) { const p = T.dayPlan(h.dn, S, ctx.DAYS); tail = p.working ? ` You work on ${esc(h.name)} (${fd(h.dn)}): that's holiday pay! 💰` : ` You're off on ${esc(h.name)} (${fd(h.dn)}). Enjoy! 🎉`; }
        const nice = word.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/Xmas/, "Christmas").replace(/'S\b/, "'s");
        return out(`${say(ctx, { classic: `${nice}! 🎉`, chill: `${nice}. 🙂`, hype: `${nice.toUpperCase()}! 🎉🔥`, direct: `${nice}.`, funny: `${nice}! 🎉 I'd send a card, but I'm a clock.` })}${tail}`, { chips: ["Next holiday?", "Holiday pay?"], mood: "excited" });
      } }
    if (/^(tgif|happy friday|it'?s friday|friday!+|finally friday|thank god it'?s friday)\W*$/.test(t)) {
      const fri = T.weekday(ctx.today) === 5, p = T.dayPlan(ctx.today, S, ctx.DAYS);
      return out(`${say(ctx, { classic: "Happy Friday! 🎉", chill: "Friday vibes. 😌", hype: "FRIDAY! 🎉🔥", direct: "Happy Friday.", funny: "Friday! The weekend's cooler cousin. 🎉" })}${fri && p.working ? ` You work tonight, though: <b>${shiftLine(p)}</b>.` : !fri ? ` (It's ${T.WEEKDAYS_LONG[T.weekday(ctx.today)]} for me, but I like the energy.)` : ""}`, { chips: ["How many days until payday?"], mood: "excited" });
    }
    if (/^(happy payday|it'?s payday|payday!+|yay payday|payday baby)\W*$/.test(t)) {
      const w = moodWhy(ctx);
      if (w.payday) { const pc = T.paychecksInRange(ctx.today, ctx.today, S, ctx.DAYS, ctx.today)[0]; return out(`${say(ctx, { classic: "Happy payday! 💰", chill: "Payday. Treat yourself a little. 💰", hype: "IT'S PAYDAY! 💰🔥", direct: "Payday.", funny: "Payday! Your bank account just woke up. 💰" })}${pc ? ` About <b>${M(pc.ded.net)}</b> take-home.` : ""}`, { chips: ["What bills are unpaid?", "How much can I spend?"], mood: "cool" }); }
      let nx = null; try { nx = T.paydayFor(T.nextPaycheckWeek(ctx.today, S), S); } catch (_) { nx = null; }
      return out(`${say(ctx, { classic: "Not quite yet!", chill: "Almost.", hype: "SO close!", direct: "Not today.", funny: "I wish! Not yet." })}${nx != null && nx > ctx.today ? ` Payday is <b>${fd(nx)}</b> (in ${plural(nx - ctx.today, "day")}).` : ""}`, { chips: ["Next paycheck?"] });
    }
    // "Help me with my bills"
    { const hw = /^(?:can (?:you|u) |please |pls )?help(?: me)? with (?:my |the )?(bills?|money|budget|spending|schedule|shifts?|time off|pto|pay|paychecks?)\W*$/.exec(t);
      if (hw) { const q = /bill|money|budget|spend/.test(hw[1]) ? "how much are my bills" : /schedule|shift/.test(hw[1]) ? "what's my schedule" : /time off|pto/.test(hw[1]) ? "how much time off do i have" : "next paycheck"; return redo(ctx, q, ""); } }
    if (/^(i need help|help me|can (you|u) help( me)?|i need (some )?assistance|assist me)\W*$/.test(t)) return R(help(nm, S.bot, voiceOf(ctx)), { chips: usual(ctx, 4), chipsMax: 4, small: true });
    return null;
  }
  const MOOD_EMOJI_SAY = { happy: "😊", excited: "🤩", proud: "🙌", love: "💙", cool: "😎", thinking: "🤔", surprised: "😮", worried: "😟", sleepy: "😴", dizzy: "😵‍💫",
    silly: "😜", wink: "😉", laugh: "😆", starry: "🌟", goofy: "🤪", yum: "😋", oops: "😬" };
  // "What's up?": a quick look at the day.
  function briefing(ctx, lead) {
    const S = ctx.S, bits = [todayLine(ctx)];
    try {
      if (+S.pay.base > 0) {
        const pc = T.paychecksInRange(ctx.today, ctx.today + 14, S, ctx.DAYS, ctx.today)[0];
        if (pc) bits.push(pc.payDn === ctx.today ? `It's payday: about <b>${M(pc.ded.net)}</b>. 💰` : `Payday is ${fd(pc.payDn)}, about <b>${M(pc.ded.net)}</b>.`);
      }
    } catch (_) { /* no pay set */ }
    const w = moodWhy(ctx);
    if (w.overdue.length) bits.push(`⚠️ <b>${andList(w.overdue.slice(0, 3).map(esc))}</b> ${w.overdue.length > 1 ? "are" : "is"} past due.`);
    else {
      try {
        const r = T.billsMonth(T.parts(ctx.today).y, T.parts(ctx.today).m, S, ctx.DAYS, ctx.today, ctx.anytime || {});
        const left = r.bills.filter((b) => !b.paid && b.dueDn >= ctx.today);
        if (left.length) bits.push(`${plural(left.length, "bill")} left this month (next: <b>${esc(left[0].name)}</b>, ${fd(left[0].dueDn)}).`);
        else if (r.bills.length) bits.push("Every bill this month is paid. 🙌");
      } catch (_) { /* no bills */ }
    }
    const rem = (S.reminders || []).filter((r) => !r.fired && r.at > ctx.now).sort((a, b) => a.at - b.at)[0];
    if (rem) bits.push(`⏰ Next reminder: <b>${esc(rem.text)}</b> ${rel(rem.at, ctx.now)}.`);
    return R(`${lead ? lead + " " : ""}${bits.join(" ")}`, { chips: usual(ctx, 3, w.overdue.length ? [`Mark ${w.overdue[0]} paid`] : []), small: true });
  }
  // Ask Timely another question in the middle of an answer. The words it reads are that question, not what you typed.
  function innerAs(q, ctx, retry) {
    const keep = { _orig: ctx._orig, _origT: ctx._origT, _raw: ctx._raw, _retry: ctx._retry };
    Object.assign(ctx, { _orig: q, _origT: q, _raw: q, _retry: retry !== false });
    try { return inner(q, ctx); } finally { Object.assign(ctx, keep); }
  }
  // Ask again, a different way ("help with my bills" → "how much are my bills").
  function redo(ctx, q, note) {
    const r = innerAs(q, ctx);
    if (note && r.html) r.html = note + r.html;
    return r;
  }

  /* ---------- follow-ups: "why?", "tell me more", "what about UPT?", "the day after" ---------- */
  // The same answer with its "View details" part already open.
  const openDetails = (html) => String(html || "").replace(/<details class="more"><summary>[^<]*<\/summary><div>([\s\S]*?)<\/div><\/details>/g, '<div class="more-open">$1</div>');
  const stripDays = (q) => q.replace(/\b(today|tonight|tomorrow|this|next|on|by|for)?\s*(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?)(day)?\b|\b(today|tonight|tomorrow)\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(st|nd|rd|th)?\b|\bthe \d{1,2}(st|nd|rd|th)\b|\b(christmas|xmas|thanksgiving|new ?years?( day)?)\b/g, " ").replace(/\s+/g, " ").trim();
  function followUp(ctx, t) {
    const memo = ctx.memo || {}, last = memo.lastQ;
    if (ctx._retry) return null;
    const again = (q2) => {
      const r2 = redo(ctx, q2, `<div class="muted small read-as">I took that as “${esc(q2)}”.</div>`);
      if (!r2.fallback) { r2.memo = Object.assign({}, r2.memo || {}, { lastQ: q2 }); r2.keepQ = true; }
      return r2;
    };
    // "Why?", "tell me more", "are you sure?"
    if (/^(why|how|how come|why is that|why not|how so|how'?s that|says who|tell me more|more|more info|more details|details|show details|show me the details|explain|explain (that|it|please|more)|break it down|show (me )?(your|the) (work|math)|how did you (get|figure|work) (that|it)( out)?|how do you know|really|are (you|u) sure|you sure|for real|seriously|is that right|is that true|why would that be)\W*$/.test(t)) {
      if (!last) return R(say(ctx, { classic: "Ask me something first, and I'll explain how I worked it out! 🙂", direct: "Ask a question first.", funny: "Why what? I love a mystery, but I need a clue. 🕵️" }), { chips: usual(ctx, 3), small: true });
      const r2 = redo(ctx, last, "");
      if (r2.fallback) return null;
      const sure = /^(really|are (you|u) sure|you sure|for real|seriously|is that right|is that true|says who)/.test(t);
      const lead = sure ? say(ctx, { classic: "Yes! I worked it out from your settings and calendar:", chill: "Yep. Here's where that comes from:", hype: "100%! Here's the proof! 🔍", direct: "Yes. From your settings and calendar:", funny: "Sure as a clock! Here's my homework:" })
        : /^(why|how|how come|why is that|why not|how so|how'?s that|show (me )?(your|the) (work|math)|how did you|how do you know|break it down|why would)/.test(t)
          ? say(ctx, { classic: "Here's how I worked it out:", chill: "Sure, here's the breakdown:", hype: "Let's break it down! 🔍", direct: "How I got it:", funny: "Let me show my work. My math teacher would be proud:" })
          : say(ctx, { classic: "Here's more:", chill: "Here's the rest:", hype: "Here's EVERYTHING! 🔍", direct: "Details:", funny: "The director's cut: 🎬" });
      r2.html = `<p class="lead-in">${lead}</p>${openDetails(r2.html)}${sure ? `<p class="muted small">If something looks off, check your balances and schedule in Settings.</p>` : ""}`;
      r2.mood = "thinking"; r2.memo = Object.assign({}, r2.memo || {}, { lastQ: last }); r2.keepQ = true;
      return r2;
    }
    if (!last) return null;
    // "Show me", "open it": go where the last answer points.
    if (/^(show me|open it|open that|take me there|go there|show it|let me see|where)\W*$/.test(t)) {
      const r2 = redo(ctx, last, "");
      if (r2.actions && r2.actions[0]) return R(say(ctx, { classic: "Opening it… 👀", chill: "Here you go.", hype: "Let's go! 👀", direct: "Opening.", funny: "Abracadabra! 🪄" }), { actions: [r2.actions[0]], auto: true, small: true });
      return null;
    }
    // "What about UPT?", "and flexible?", "in UPT?"
    const km = /^(?:and |what about |how about |ok what about |in |for |using |with |same for |also )?(upt|pto|flex(?:ible)?(?: pto)?|standard(?: pto)?|time off|all of it|total)\W*$/.exec(t);
    if (km && /\b(upt|pto|flex\w*|standard|time|balance|have|leave|call|off|earn|by|cap)\b/.test(last)) {
      const k = km[1];
      const q2 = /\b(upt|pto|flex\w*|standard|time off)\b/.test(last) ? last.replace(/\b(upt|pto|flex\w*( pto)?|standard( pto)?|time off)\b/, k) : `${last.replace(/[?.!]+$/, "")} ${k}`;
      if (q2 !== last) return again(q2);
    }
    // "In money?", "what about money"
    if (/^(?:and |what about |how about |in |how much is that in |how much (?:money )?is that|what'?s that in )?(money|cash|dollars|\$)\??\W*$/.test(t) && /\b(time off|time|pto|upt|hours|flex\w*|standard|leave|call(ing)? (off|out))\b/.test(last)) {
      const q2 = /\b(call(ing)? (off|out)|miss)\b/.test(last) ? `what would ${stripDays(last).replace(/^.*?\b(call(ing)? (off|out)|miss)\b/, "calling out")} ${memo.dn != null ? md(memo.dn) : ""} cost`.replace(/\s+/g, " ").trim() : last.replace(/\b(time off|time|pto|upt|hours|flex\w*|standard)\b/, "money");
      return again(q2);
    }
    // "The day after", "the day before", "the next day"
    const dm = /^(?:and |what about |how about |ok |same for |and for )?(?:the )?(?:(day|night|shift) (after|before)(?: that)?|next (day|night|shift)|(previous|prior) (day|night|shift)|day after tomorrow)\W*$/.exec(t);
    if (dm) {
      let base = memo.dn != null ? memo.dn : (T.findDates(last, ctx.today).dates[0]);
      if (base == null) base = ctx.today;
      let dn = /after|next/.test(t) ? base + 1 : base - 1;
      if (/day after tomorrow/.test(t)) dn = ctx.today + 2;
      if (/shift/.test(t) && /after|next/.test(t)) { const n = nextShiftFrom(ctx, base + 1); if (n != null) dn = n; }
      const q2 = `${stripDays(last).replace(/[?.!]+$/, "")} ${md(dn).toLowerCase()}`;
      return again(q2);
    }
    // "Should I?", "what would you do?"
    if (/^(should i|should i do it|what would you do|what do you think|is it worth it|is that a good idea|good idea|bad idea|what do you recommend|any advice|thoughts)\W*$/.test(t)) {
      const d = memo.dn != null && memo.dn >= ctx.today ? memo.dn : null;
      const chips = /leave|off|call/.test(String(memo.topic) + last) && d != null ? [`Am I fine money-wise to call off ${md(d)}?`, `What would calling out ${md(d)} cost?`] : /pay|extra|vet|shift/.test(String(memo.topic) + last) ? ["Do I need to pick up a shift?", "Pay for a VET shift?"] : ["How much can I spend?", "When is my next day off?"];
      return R(say(ctx, { classic: "That's your call, but here's what I'd check first:", chill: "Up to you. I'd look at these first:", hype: "You decide, but let's check these first! 🔍", direct: "Check these:", funny: "I'd ask a magic 8-ball, but I only have a calculator. Here's what I'd check:" }), { chips, chipsMax: 2, memo: Object.assign({}, memo), small: true, mood: "thinking" });
    }
    return null;
  }

  /* ---------- learning: phrases you teach Timely ---------- */
  // S.learn = [{ p: what you said, q: what it means, at: "YYYY-MM-DD" }], newest first. It follows your account.
  const LEARN_MAX = 60;
  const normQ = (s) => String(s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9$%' ]+/g, " ").replace(/\s+/g, " ").trim();
  function learnedFor(S, q) {
    const list = S && Array.isArray(S.learn) ? S.learn : [];
    const n = normQ(q);
    if (!n) return null;
    let best = null, bd = 9;
    list.forEach((x) => {
      const p = normQ(x && x.p);
      if (!p || !x.q) return;
      if (p === n) { if (bd > 0) { best = x; bd = 0; } return; }
      if (bd > 0 && p.length >= 6 && Math.abs(p.length - n.length) <= 2) {
        const d = dl(p, n), max = p.length >= 14 ? 2 : 1;
        if (d <= max && d < bd) { best = x; bd = d; }
      }
    });
    return best;
  }
  function learnApply(p, q, dn) {
    return (st) => {
      const list = (Array.isArray(st.S.learn) ? st.S.learn : []).filter((x) => x && normQ(x.p) !== normQ(p));
      st.S.learn = [{ p: String(p).trim().slice(0, 80), q: String(q).trim().slice(0, 120), at: T.dstr(dn) }].concat(list).slice(0, LEARN_MAX);
    };
  }
  const teachable = (q) => { const n = normQ(q); return n.length >= 2 && n.length <= 80 && /[a-z]{2}/.test(n) && !/^(teach|forget|yes|no|ok|okay|cancel|never ?mind|nvm)\b/.test(n); };
  function teachAsk(ctx, p) {
    return R(say(ctx, { classic: `Sure! What did you mean by “${esc(p)}”? Ask it the way I'd understand, like “when is payday?”, and I'll remember it.`,
      chill: `Okay. What does “${esc(p)}” mean? Say it the way I'd get it, like “when is payday?”.`, hype: `Teach me! 🙌 What does “${esc(p)}” mean? Ask it like “when is payday?”!`,
      direct: `What does “${esc(p)}” mean? Ask it like “when is payday?”.`, funny: `School's in session! 🎓 What did you mean by “${esc(p)}”? Ask it like “when is payday?” and I'll take notes.` }),
    { chips: suggest(normQ(p)).concat(["Never mind"]).slice(0, 3), chipsMax: 3, memo: { topic: "teach", teachQ: p }, small: true, mood: "thinking" });
  }
  // Teaching, and looking at or forgetting what was taught. Runs before everything else when Timely asked what something means.
  function teaching(ctx, t) {
    const S = ctx.S, memo = ctx.memo || {};
    const list = Array.isArray(S.learn) ? S.learn.filter((x) => x && x.p && x.q) : [];
    if (memo.topic === "teach" && memo.teachQ) {
      if (/^(cancel|never ?mind|nvm|stop|forget it|no|nope|nah|skip|no thanks)\W*$/.test(t)) return R(say(ctx, { classic: "Okay, never mind! 👍", direct: "OK.", funny: "Class dismissed! 🎓" }), { memo: {}, small: true });
      if (/^teach (me|you|timely)\W*$/.test(t)) return teachAsk(ctx, memo.teachQ);
      const meaning = String(ctx._orig || t).trim();
      const r2 = inner(t, Object.assign(ctx, { memo: {}, _retry: true }));
      ctx._retry = false;
      if (r2.fallback || r2.small) {
        const tries = (memo.tries || 0) + 1;
        if (tries >= 2) return R(say(ctx, { classic: "Hmm, I don't know that one either. 😅 Let's skip it for now. Here are things I know well:", direct: "I don't know that either. Try one of these:", funny: "I'm stumped twice in a row. That's a personal record. 😅 Here's what I know:" }), { memo: {}, chips: usual(ctx, 3), small: true, mood: "thinking" });
        return R(say(ctx, { classic: `I don't understand “${esc(meaning)}” either. 😅 Try a question I know, like one of these:`, direct: "I don't know that either. Try one of these:", funny: "Still lost! Try one of these, I'm good at them:" }), { chips: suggest(normQ(memo.teachQ)).concat(EXAMPLES.slice(0, 3)).slice(0, 3), chipsMax: 3, memo: Object.assign({}, memo, { tries }), small: true, mood: "thinking" });
      }
      const head = say(ctx, { classic: `📝 Got it! Next time you say “${esc(memo.teachQ)}”, I'll know you mean “${esc(meaning)}”.`, chill: `📝 Noted: “${esc(memo.teachQ)}” means “${esc(meaning)}”.`, hype: `📝 YES! Learned it! “${esc(memo.teachQ)}” = “${esc(meaning)}”! 🧠🔥`, direct: `📝 Saved: “${esc(memo.teachQ)}” = “${esc(meaning)}”.`, funny: `📝 Learned! “${esc(memo.teachQ)}” means “${esc(meaning)}”. My brain grew a little. 🧠` });
      const learn = learnApply(memo.teachQ, meaning, ctx.today);
      // Teaching never makes a change or sends anything by itself: it remembers, then asks.
      if (r2.apply || r2.net || r2.sendMsg || r2.undo) return R(`${head} ${say(ctx, { classic: "Want me to do it now?", direct: "Do it now?", hype: "Want me to do it now?!", funny: "Should I do it now, too?" })}`, { apply: learn, chips: ["Yes", "No"], memo: { offer: { q: t } }, mood: "proud", small: true });
      return Object.assign(r2, { html: `<p class="learned">${head}</p>${r2.html}`, apply: learn, mood: "proud", small: false, keepQ: true, memo: Object.assign({}, r2.memo || {}, { lastQ: t, learnedP: memo.teachQ }) });
    }
    // "When I say payday money I mean next paycheck", "learn that X means Y"
    const tm = /^(?:when i say|if i say|whenever i say)\s+["“']?(.+?)["”']?,?\s+(?:i mean|that means|it means|means|i'?m asking)\s+["“']?(.+?)["”']?\W*$/.exec(t) || /^(?:learn|remember)(?: that)?\s+["“']?(.+?)["”']?\s+means\s+["“']?(.+?)["”']?\W*$/.exec(t) || /^["“](.+?)["”]\s+means\s+["“']?(.+?)["”']?\W*$/.exec(t);
    if (tm) {
      const p = tm[1].trim(), q = tm[2].trim();
      ctx.memo = {};
      const r2 = innerAs(q, ctx);
      if (r2.fallback || r2.small || !teachable(p)) return R(say(ctx, { classic: `I don't know what “${esc(q)}” means yet either. 😅 Teach me with a question I know, like “when I say ${esc(p)} I mean when is payday”.`, direct: `I don't know “${esc(q)}”. Use a question I know.` }), { chips: EXAMPLES.slice(0, 2), small: true });
      return R(say(ctx, { classic: `📝 Got it! When you say “${esc(p)}”, I'll answer “${esc(q)}”.`, direct: `📝 Saved: “${esc(p)}” = “${esc(q)}”.`, hype: `📝 Learned it! “${esc(p)}” = “${esc(q)}”! 🧠🔥`, funny: `📝 Noted! “${esc(p)}” means “${esc(q)}”. I'm basically a genius now. 🧠` }), { apply: learnApply(p, q, ctx.today), chips: ["Undo", p], memo: {}, mood: "proud", small: true });
    }
    // "What have you learned?"
    if (/^(what (have|did) (you|u) learn(ed)?|what did i teach (you|u)|what have i taught (you|u)|what do (you|u) remember|show (me )?what (you|u)('ve| have)? learned|(your|ur) (memory|learned (words|phrases))|what you learned)\W*$/.test(t)) {
      if (!list.length) return R(say(ctx, { classic: "Nothing yet! When I don't understand something, tap <b>Teach me</b> and show me what you meant. I'll remember it on all your devices.", direct: "Nothing yet. Tap Teach me when I don't understand.", funny: "My notebook is empty! 📓 When I don't get something, tap <b>Teach me</b> and I'll take notes." }), { chips: usual(ctx, 2), small: true });
      return R(`📝 ${say(ctx, { classic: "Here's what you've taught me:", direct: "You taught me:", funny: "My notes so far:", hype: "Look what I learned! 🧠" })}<ul>${list.slice(0, 12).map((x) => `<li>“${esc(x.p)}” → “${esc(x.q)}”</li>`).join("")}</ul>${list.length > 12 ? `<p class="muted small">…and ${list.length - 12} more.</p>` : ""}<p class="muted small">Say “forget …” to remove one. It's saved with your account.</p>`,
        { chips: [`Forget “${list[0].p}”`, "Forget everything I taught you"], chipsMax: 2, small: true });
    }
    // "Forget everything I taught you"
    if (/^(forget|erase|clear|delete|wipe|reset) (everything|all)( (that )?(you|u)( have|'ve)? learned| (that )?i taught (you|u)| of it| your memory| you know)?\W*$|^(clear|reset|erase|wipe) (your|ur) (memory|notes|learned (words|phrases))\W*$/.test(t)) {
      if (!list.length) return R("There's nothing to forget. You haven't taught me anything yet.", { small: true });
      return R(`Forget all ${plural(list.length, "thing")} you taught me?`, { chips: ["Yes", "No"], memo: { offer: { q: "forget all taught now" } }, small: true });
    }
    if (/^forget all taught now$/.test(t)) return R(say(ctx, { classic: "Done. I forgot everything you taught me. 🧹", direct: "Done.", funny: "Done. Who am I? Kidding. I just forgot what you taught me. 🧹" }), { apply: (st) => { st.S.learn = []; }, chips: ["Undo"], memo: {}, small: true });
    // "Forget that" right after an answer from something you taught, or "forget X".
    const forget = (hit) => R(say(ctx, { classic: `Okay, I forgot “${esc(hit.p)}”. 🧹`, direct: `Forgot “${esc(hit.p)}”.`, funny: `“${esc(hit.p)}”? Never heard of it. 🧹` }),
      { apply: (st) => { st.S.learn = (st.S.learn || []).filter((x) => !x || normQ(x.p) !== normQ(hit.p)); }, chips: ["Undo", "What have you learned?"], memo: {}, small: true });
    if (memo.learnedP && /^(forget (that|it|this)|unlearn (that|it)|that'?s not what i meant|that'?s wrong|you learned (that|it) wrong|don'?t remember (that|it))\W*$/.test(t)) {
      const hit = list.find((x) => normQ(x.p) === normQ(memo.learnedP));
      if (hit) return forget(hit);
    }
    const fm = /^(?:forget|unlearn|stop remembering)\s+(?:what\s+)?(?:i taught you\s+(?:about\s+)?)?["“']?(.+?)["”']?(?:\s+means.*)?\W*$/.exec(String(ctx._orig || t).replace(/[’‘]/g, "'").toLowerCase().trim());
    if (fm && !/^(it|that|this|about it|about that)$/.test(fm[1].trim())) {
      const w = fm[1].trim();
      const hit = list.find((x) => normQ(x.p) === normQ(w)) || learnedFor(S, w);
      if (!hit) return R(list.length ? `I don't remember anything about “${esc(w)}”. Say “what have you learned?” to see what I remember.` : `I haven't learned anything yet, so there's nothing to forget.`, { chips: list.length ? ["What have you learned?"] : usual(ctx, 2), small: true });
      return forget(hit);
    }
    if (/^(teach (you|u|timely)|can i teach (you|u)( something)?|learn something|i want to teach (you|u)( something)?|teach (you|u) something)\W*$/.test(t)) {
      if (memo.teachQ) return teachAsk(ctx, memo.teachQ);
      return R(say(ctx, { classic: "I'd love to learn! Say it like this: “when I say <b>payday money</b> I mean <b>next paycheck</b>”. Or, when I don't understand something, tap <b>Teach me</b>.", direct: "Say: “when I say X I mean Y”.", funny: "Teach me! 🎓 Say it like “when I say <b>payday money</b> I mean <b>next paycheck</b>”." }), { chips: ["What have you learned?"], small: true });
    }
    if (/^teach (me|you|timely|me what you meant)\W*$/.test(t)) return memo.teachQ ? teachAsk(ctx, memo.teachQ) : teaching(ctx, "teach you");
    return null;
  }

  /* ---------- tidy: the words around a question that don't change it ---------- */
  // "hey timely, what's my schedule lol" → "what's my schedule" (and it said hi). Text Timely sends as a message is never tidied.
  const HI_LEAD = /^(?:hi+|hey+|hello+|hiya|heya|howdy|yo+|sup|good (?:morning|afternoon|evening))\b[\s,!.]*/i;
  function tidyLead(src, ctx) {
    let s = String(src).replace(/\s+/g, " ").trim(), hi = "";
    const bot = String(botName(ctx.S && ctx.S.bot) || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    const botRe = new RegExp(`^(?:timely${bot && bot !== "timely" ? "|" + escRe(bot) : ""})\\b[\\s,:!.-]+(?=\\S)`, "i");
    const words = (x) => x.split(/\s+/).filter((w) => /[a-z0-9$]/i.test(w)).length;
    for (let i = 0; i < 5; i++) {
      const before = s;
      const g = HI_LEAD.exec(s), after = g ? s.slice(g[0].length) : "";
      if (g && words(after) >= 1 && !new RegExp(`^(?:timely|there|friend|buddy|you|u|again|guys|all|everyone|bot|man|dude|bro|sis|fam${bot ? "|" + escRe(bot) : ""})\\b[\\s!,.?]*$`, "i").test(after) && !/^(?:how|what'?s up|wassup|whats good|what'?s new|sup)\b/i.test(after)) { hi = hi || g[0].replace(/[\s,!.]+$/, ""); s = after; }
      else if (g && words(after) >= 1 && /^(?:how|what'?s up|wassup|whats good|what'?s new|sup)\b/i.test(after) && words(after) >= 2) { hi = hi || g[0].replace(/[\s,!.]+$/, ""); s = after; }
      const b = botRe.exec(s);
      if (b && words(s.slice(b[0].length)) >= 1) s = s.slice(b[0].length);
      const f = /^(?:ok(?:ay)?|so|um+|uh+|hmm+|alright|quick question|question|real quick|just wondering|i was wondering|i wanna know|i want to know|do you know|can (?:you|u) tell me|could (?:you|u) tell me|tell me|please|pls|plz)\b[\s,:!.-]*/i.exec(s);
      if (f) {
        const rest = s.slice(f[0].length);
        const wh = /^(when|what|how|if|which|who|where|whether|why|is|am|are|do|does|will|can|my|the|about)\b/i.test(rest);
        if (/^(tell me|do you know|can (you|u) tell me|could (you|u) tell me|i wanna know|i want to know|i was wondering|just wondering)\b/i.test(f[0]) ? wh && words(rest) >= 1 : words(rest) >= 1 && !/^(no|yes|bye|thanks)\b/i.test(rest)) s = rest;
      }
      const w = /^(?:well|oh)\b[\s,!.]+/i.exec(s);
      if (w && words(s.slice(w[0].length)) >= 2) s = s.slice(w[0].length);
      s = s.replace(/^(?:can|could|would|will) (?:you|u) (?:please |pls )?(?=(?:add|remove|delete|mark|set|change|update|open|show|remind|put|book|turn|switch|pause|unpause|share|check|list|find|take me|undo|clear|record|log)\b)/i, "");
      if (s === before) break;
    }
    return { text: s.trim() || String(src).trim(), hi };
  }
  function tidyTail(s, ctx) {
    const bot = String(botName(ctx.S && ctx.S.bot) || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    const tail = new RegExp(`[\\s,]+(?:lol+|lmao|haha+|hehe+|pls|please|plz|thanks|thank you|thx|ty|asap|rn|bro|bruh|dude|fam|timely${bot && bot !== "timely" ? "|" + escRe(bot) : ""})[\\s!.?]*$`, "i");
    const words = (x) => x.split(/\s+/).filter((w) => /[a-z0-9$]/i.test(w)).length;
    for (let i = 0; i < 4; i++) {
      const before = s;
      const q = /\?\s*[\p{Extended_Pictographic}\u200d\ufe0f\s]*$/u.test(s);
      s = s.replace(/[\s,]*[\p{Extended_Pictographic}\u200d\ufe0f]+[\s!.?]*$/u, q ? "?" : "").replace(tail, (m0) => (/\?/.test(m0) ? "?" : ""));
      if (words(s) < 1) { s = before; break; }
      if (s === before) break;
    }
    return s.replace(/([?!.])\1+/g, "$1").replace(/\?!|!\?/g, "?").trim();
  }

  /* ---------- bills: Timely helps with them ---------- */
  const BILL_WORDS = /\b(bills?|budget|spendings?|expenses|afford|necessit(y|ies)|subscriptions?)\b/;
  const COMMON_BILLS = /\b(rent|mortgage|phone|netflix|spotify|hulu|disney|insurance|electric(ity)?|power|water|internet|wifi|wi-fi|cable|car|gym|loan|credit card|utilities|daycare|childcare|groceries|storage|trash|gas)\b/;
  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const mKey = (dn) => { const p = T.parts(dn); return `${p.y}-${String(p.m).padStart(2, "0")}`; };
  const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  function billWords(n) { return String(n || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(bill|the|and|for|payment|monthly|my)$/.test(w)); }
  // Which of your bills is this about? Whole name beats one word of it.
  // Other ways people say a bill: "light bill" for electric, "car note" for car…
  const BILL_ALIASES = [
    ["electric", "electricity", "power", "light", "lights", "energy", "pge", "edison"], ["phone", "cell", "cellphone", "mobile", "verizon", "tmobile", "att"],
    ["car", "auto", "vehicle", "truck", "note"], ["rent", "apartment", "landlord", "housing", "lease"], ["mortgage", "house", "home"],
    ["internet", "wifi", "broadband", "cable"], ["insurance", "insure", "geico", "progressive"], ["water", "sewer"], ["gas", "fuel", "gasoline"],
    ["credit", "card", "visa", "mastercard", "amex"], ["loan", "loans", "student"], ["daycare", "childcare", "babysitter", "nanny"],
    ["groceries", "grocery", "food"], ["gym", "fitness"], ["streaming", "netflix", "hulu", "spotify", "disney", "youtube", "hbo", "max"],
  ];
  // Brand names: "hulu" can mean a bill called Streaming, but never your Netflix bill.
  const BILL_BRANDS = ["pge", "edison", "verizon", "tmobile", "att", "geico", "progressive", "visa", "mastercard", "amex", "netflix", "hulu", "spotify", "disney", "youtube", "hbo", "max"];
  const otherBrand = (x, w) => x !== w && BILL_BRANDS.indexOf(x) >= 0 && BILL_BRANDS.indexOf(w) >= 0;
  function near(a, b) { // one typo apart (for words of 5+ letters)
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    return dl(a, b) <= 1;
  }
  function findBill(S, t, all) {
    const words = t.split(/[^a-z0-9]+/).filter(Boolean);
    const found = [];
    (S.bills || []).forEach((b) => {
      const full = String(b.name || "").toLowerCase().trim();
      if (!full) return;
      let sc = 0;
      if (new RegExp(`\\b${escRe(full)}s?\\b`).test(t)) sc = 100 + full.length;
      else billWords(full).forEach((w) => {
        if (new RegExp(`\\b${escRe(w)}s?\\b`).test(t)) sc = Math.max(sc, 20 + w.length);
        else if (words.some((x) => near(x, w) || near(x, w + "s"))) sc = Math.max(sc, 10 + w.length);
        else BILL_ALIASES.forEach((g) => { if (g.indexOf(w) >= 0 && words.some((x) => g.indexOf(x) >= 0 && x !== "max" && x !== "note" && !otherBrand(x, w))) sc = Math.max(sc, 5); });
      });
      if (sc) found.push({ b, sc });
    });
    found.sort((x, y) => y.sc - x.sc);
    return all ? found.map((x) => x.b) : found.length ? found[0].b : null;
  }
  const monthOf = (ctx, dn) => { const p = T.parts(dn); return T.billsMonth(p.y, p.m, ctx.S, ctx.DAYS, ctx.today, ctx.anytime || {}); };
  const nextMonthFirst = (dn) => { const p = T.parts(dn); return T.addMonths(T.fromYMD(p.y, p.m, 1), 1); };
  // This month's line for a bill (for "every paycheck" bills, the current check's).
  function billRow(ctx, b) {
    const cur = monthOf(ctx, ctx.today), rows = cur.bills.filter((x) => x.id === b.id);
    // No set date: this month's line, counted as due today (it's never late).
    if (T.billNoDate(b)) { const u = (cur.undated || []).find((x) => x.id === b.id); return u ? Object.assign({}, u, { dueDn: ctx.today }) : null; }
    if (!rows.length) {
      const nx = T.billNext(b, ctx.today, ctx.S);
      if (nx == null) return null;
      return monthOf(ctx, nx).bills.find((x) => x.id === b.id && x.dueDn === nx) || null;
    }
    if (rows.length === 1) return rows[0];
    const past = rows.filter((x) => x.dueDn <= ctx.today);
    return past.filter((x) => !x.paid)[0] || rows.filter((x) => x.dueDn > ctx.today)[0] || past[past.length - 1];
  }
  const DATE_FREQS = ["biweekly", "bimonth", "quarter", "half", "year", "once", "custom"];
  // "on the 1st of each month", "every 2 weeks (next: Fri, Dec 18)"…
  function billWhen(ctx, b) {
    const ms = T.billMonths(b), pz = T.billPause(b, ctx.today);
    const extra = `${ms ? `, paid in ${T.monthWords(ms)} only` : ""}${pz ? (pz.from > ctx.today ? `, pausing ${md(pz.from)}${pz.to != null ? ` to ${md(pz.to)}` : ""}` : `, paused${pz.to != null ? ` through ${md(pz.to)}` : ""}`) : ""}${T.billExpires(b) != null ? (T.billExpires(b) < ctx.today ? `, cancelled (expired ${md(T.billExpires(b))})` : `, cancelled (expires ${md(T.billExpires(b))})`) : ""}`;
    if (T.billNoDate(b)) return (b.freq === "once" ? "one time, no set date" : "each month, no set date") + extra;
    return billWhenDate(ctx, b) + extra;
  }
  function billWhenDate(ctx, b) {
    const nx = T.billNext(b, ctx.today, ctx.S);
    const next = nx != null ? fd(nx) : null;
    switch (b.freq) {
      case "check": return "every paycheck";
      case "twice": return `on the ${ord(+b.due || 1)} and ${ord(+b.due2 || 15)} of each month`;
      case "biweekly": return `every 2 weeks${next ? ` (next: ${next})` : ""}`;
      case "bimonth": return `every 2 months${next ? ` (next: ${next})` : ""}`;
      case "quarter": return `every 3 months${next ? ` (next: ${next})` : ""}`;
      case "half": return `every 6 months${next ? ` (next: ${next})` : ""}`;
      case "year": return b.start ? `once a year on ${T.fmtDate(T.dnum(b.start), { noWeekday: true })}${next ? ` (next: ${next})` : ""}` : "once a year";
      case "once": return b.start ? `one time, on ${fd(T.dnum(b.start))}` : "one time";
      case "custom": return `${T.everyWords(b)}${next ? ` (next: ${next})` : ""}`;
      default: return `on the ${ord(+b.due || 1)} of each month`;
    }
  }
  const perMonth = (b) => (+b.amount || 0) * T.billPerMonth(b);
  // Bills that were due by today and aren't marked paid.
  function overdue(ctx, skip) {
    skip = skip || [];
    return monthOf(ctx, ctx.today).bills.filter((b) => !b.paid && !b.perCheck && !b.autopay && b.dueDn <= ctx.today && skip.indexOf(b.payKey) < 0);
  }
  // Paying a bill also takes it out of the money you told me you have (and un-paying puts it back).
  const adjustCash = (st, delta, today) => {
    if (!delta || today == null || !T.cashNow(st.S, today)) return;
    st.S.cash = Object.assign({}, st.S.cash, { amount: Math.max(0, Math.round((+st.S.cash.amount + delta) * 100) / 100) });
  };
  const setPaid = (st, key, payKey, on, amount, today) => {
    st.S.billsPaid = Object.assign({}, st.S.billsPaid || {});
    const was = (st.S.billsPaid[key] || []).indexOf(payKey) >= 0;
    const list = (st.S.billsPaid[key] || []).filter((x) => x !== payKey);
    if (on) list.push(payKey);
    st.S.billsPaid[key] = list;
    st.S.billsPaidOn = Object.assign({}, st.S.billsPaidOn || {});
    if (on) st.S.billsPaidOn[`${key}|${payKey}`] = T.dstr(today); else delete st.S.billsPaidOn[`${key}|${payKey}`];
    if (was !== !!on) adjustCash(st, (on ? -1 : 1) * (+amount || 0), today);
  };
  // 12.18: part of a bill paid: billsPart[month][payKey] is what's paid so far (0 clears it). It comes out of the
  // money you told me you have, like paying a bill does.
  const setPart = (st, key, payKey, amt, today) => {
    const was = +(((st.S.billsPart || {})[key] || {})[payKey]) || 0, now = amt > 0 ? Math.round(amt * 100) / 100 : 0;
    const all = Object.assign({}, st.S.billsPart || {}), m = Object.assign({}, all[key] || {});
    if (now) m[payKey] = now; else delete m[payKey];
    if (Object.keys(m).length) all[key] = m; else delete all[key];
    st.S.billsPart = all;
    adjustCash(st, -(now - was), today);
  };
  // "I paid $50 on electric", "put $50 toward rent", "made a $50 payment on the phone bill": part of a bill (12.18).
  const PART_RE = /^(?:ok(?:ay)?,? |so |and )?(?:i(?: have|'ve)? )?(?:just |already |only )?(?:paid|payed|put|sent|made(?: a)?)\s+\$?\s?(\d[\d,]*(?:\.\d{1,2})?)(?!\s*(?:%|percent))(?:\s*(?:dollars|bucks))?(?:\s+payment)?\s+(?:on|of|to|toward|towards|for|into|against)\b/;
  const setLate = (st, key, payKey, fee, today) => {
    if (fee > 0) adjustCash(st, -fee, today);
    st.S.billsLate = Object.assign({}, st.S.billsLate || {});
    st.S.billsLate[key] = Object.assign({}, st.S.billsLate[key] || {});
    if (fee == null) delete st.S.billsLate[key][payKey]; else st.S.billsLate[key][payKey] = fee;
  };
  const OPEN_BILLS = { label: "Open Bills", go: "bills" };
  // Money on hand: said in this chat, or remembered from earlier (until payday).
  function cashOf(ctx) {
    const c = T.cashNow(ctx.S, ctx.today);
    if (c) return c.amount;
    return ctx.memo && ctx.memo.cash != null ? ctx.memo.cash : null;
  }
  // "Did you pay Rent?" Timely asks about bills that were due and aren't marked paid.
  function billPrompt(ctx, skip, lead) {
    const due = overdue(ctx, skip);
    if (!due.length) return null;
    const b = due[0];
    return R(`${lead || "Quick check:"} did you pay <b>${esc(b.name)}</b> (${M(b.amount)}, due ${fd(b.dueDn)})?`,
      { chips: ["Yes, it's paid", "Not yet", "I paid it late"], chipsMax: 3, memo: { topic: "billcheck", key: mKey(b.dueDn), payKey: b.payKey, id: b.id, name: b.name, amount: b.amount, skip: skip || [] } });
  }
  // Ask the next bill, or say that's all.
  function thenNext(ctx, html, apply, skip, extraSkip) {
    const nx = billPrompt(ctx, skip.concat(extraSkip || []), "Next:");
    if (nx) return R(`${html}<br><br>${nx.html}`, { apply, chips: nx.chips, chipsMax: 3, memo: nx.memo });
    return R(`${html} That's everything that was due so far. 👍`, { apply, chips: ["What bills are unpaid?", "How much are my bills?"], memo: {} });
  }
  // Amount, due day and "every paycheck" from text like "rent 950 due the 3rd".
  const NUM_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const EVERY_RE = new RegExp(`\\b(?:once every|every|each)\\s+(\\d{1,3}|${NUM_WORDS.join("|")})\\s+(day|week|month|year)s?\\b`);
  const FREQ_RES = [
    ["biweekly", /\b(every (2|two|other) weeks?|bi-?weekly|every other (week|friday)|every 14 days)\b/],
    ["twice", /\b(twice|two times) (a|per|each|every) month\b|\bsemi-?monthly\b/],
    ["bimonth", /\b(every (2|two|other) months?|bi-?monthly)\b/],
    ["quarter", /\b(quarterly|every (3|three) months|every quarter|once a quarter)\b/],
    ["half", /\b(every (6|six) months|twice a year|two times a year|semi-?annual(ly)?)\b/],
    ["year", /\b(yearly|annual(ly)?|once a year|every year|each year|per year|a year)\b/],
    ["once", /\b(one[- ]time|one[- ]off|just once|only once|once)\b/],
    ["check", /\b(every|each|per|on) (pay ?check|payday|check|pay period)s?\b|\bpaydays\b|\bevery (week|friday)\b|\bweekly\b/],
    ["month", /\b(monthly|every month|each month|a month|per month)\b/],
  ];
  // A balance to pay down: "$2,824 left", "with a 2824 balance", "balance of $2,824", "I owe 400 more".
  function balanceIn(s) {
    const n = "\\$?\\s?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)\\s*(k\\b)?";
    const m = new RegExp(`(?:\\b(?:with|and|has|have)\\s+)?(?:a\\s+|an\\s+|the\\s+)?(?:total\\s+|remaining\\s+|current\\s+)?\\b(?:balance|left to pay(?: off)?|still owe|i owe|owe|remaining|left)\\b(?:\\s+(?:is|of|now|at|to|still|about|around|left|it'?s))*\\s*${n}(?:\\s*(?:more|left|still|total|to go|on it|remaining)\\b)?`).exec(s)
      || new RegExp(`(?:\\b(?:with|and|has|have)\\s+)?(?:a\\s+|an\\s+)?${n}\\s*(?:dollars\\s+|bucks\\s+)?(?:balance|left(?: to pay(?: off)?)?|remaining|owed|still owed|to go|more owed|total owed)\\b`).exec(s);
    if (!m) return null;
    const amount = Math.round(+m[1].replace(/,/g, "") * (m[2] ? 1000 : 1) * 100) / 100;
    return amount >= 0 && amount < 1e7 ? { amount, text: m[0] } : null;
  }
  function parseBill(t, today) {
    const o = {};
    let s = ` ${t} `;
    if (/\bauto ?pay|\bautomatic(ally)?\b|\bauto[- ]?draft\b/.test(s)) { o.autopay = !/\b(no|not|off|stop|without|remove|turn off|isn'?t|cancel)\b/.test(s); s = s.replace(/\b(on |with |using |set to |turn on |turn off |no )?(auto ?pay|automatic(ally)?|auto[- ]?draft)\b/g, " "); }
    const lim = /\b(?:(?:with |and |has |have )?(?:a |an )?)?(?:credit )?limit(?: is| of)?\s*\$?\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?\s*(k\b)?|\$?\s?(\d{1,3}(?:,\d{3})+|\d+)\s*(k\b)?\s*(?:credit )?limit\b/.exec(s);
    if (lim) { o.limit = +(lim[1] || lim[3]).replace(/,/g, "") * (lim[2] || lim[4] ? 1000 : 1); s = s.replace(lim[0], " "); }
    // Interest isn't tracked: drop "22% APR" so it doesn't end up in the name or the amount.
    const aprRe = /,?\s*\b\d{1,2}(?:\.\d{1,2})?\s*%\s*(?:apr|interest|a year)?\b|,?\s*\b(?:apr|interest(?: rate)?)(?: is| of| at)?\s*\d{1,2}(?:\.\d{1,2})?\s*%?/g;
    if (aprRe.test(s)) { o.aprSaid = true; s = s.replace(aprRe, " "); }
    if (/\b(?:treat it as|make it|it'?s|set it to|mark it as) (?:past due |back )?rent\b/.test(s)) { o.balType = "rent"; s = s.replace(/\b(?:treat it as|make it|it'?s|set it to|mark it as) (?:past due |back )?rent\b/, " "); }
    if (/\bno (?:set |fixed )?(?:payoff|pay off|end|last payment) date\b|\bcredit line\b|\bline of credit\b|\brevolving\b/.test(s)) { o.balType = "open"; s = s.replace(/\b(?:with |and |has )?no (?:set |fixed )?(?:payoff|pay off|end|last payment) date\b|\brevolving\b/g, " "); }
    const endM = /\b(?:last payment|final payment|ends?|paid off by|until)(?: is| on| date)?\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/.exec(s);
    if (endM && today != null) { const fd = T.findDates(endM[1], today).dates; if (fd.length) { o.balEnd = T.dstr(fd[0]); o.balType = "end"; s = s.replace(endM[0], " "); } }
    const pd = /\$?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:dollars\s+)?(?:past due|behind|overdue|in back rent)\b|\b(?:past due|behind(?: on rent)?(?: by)?|back rent (?:of|is))\s*\$?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/.exec(s);
    if (pd) { o.balance = +(pd[1] || pd[2]).replace(/,/g, ""); o.pastDue = true; s = s.replace(pd[0], " "); }
    const bal = pd ? null : balanceIn(s);
    if (bal) { o.balance = bal.amount; s = s.replace(bal.text, " "); }
    for (const [k, re] of FREQ_RES) { if (re.test(s)) { o.freq = k; s = s.replace(re, " "); break; } }
    // Any other "every n days / weeks / months / years" is a custom schedule.
    const ev = o.freq ? null : EVERY_RE.exec(s);
    if (ev) {
      const n = /^\d+$/.test(ev[1]) ? +ev[1] : NUM_WORDS.indexOf(ev[1]) + 1, e = T.billEvery({ freq: "custom", every: n, unit: ev[2] });
      if (n >= 1 && e.n === n) { o.freq = "custom"; o.every = n; o.unit = ev[2]; s = s.replace(ev[0], " "); }
    }
    if (today != null && (DATE_FREQS.indexOf(o.freq) >= 0 || !o.freq)) {
      const fdx = T.findDates(s.replace(/\$\s?\d+(\.\d+)?/g, " "), today);
      const named = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}\b|\b(today|tomorrow|next (mon|tue|wed|thu|fri|sat|sun)[a-z]*|this (mon|tue|wed|thu|fri|sat|sun)[a-z]*)\b/.exec(s);
      if (fdx.dates.length && (named || DATE_FREQS.indexOf(o.freq) >= 0)) { o.date = fdx.dates[0]; if (named) s = s.replace(named[0], " "); }
    }
    const ords = [];
    s = s.replace(/\b(?:due|on|by|every|each|starting|from)?\s*(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?:\s+of\s+(?:the|each|every)\s+month)?/g, (m0, d) => { if (+d >= 1 && +d <= 31) ords.push(+d); return " "; });
    if (ords.length) o.due = ords[0];
    if (ords.length > 1) { o.due2 = ords[1]; if (!o.freq) o.freq = "twice"; }
    const am = /\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(?:dollars|bucks)\b/.exec(s) || /\b(\d+(?:\.\d{1,2})?)\b(?!\s*(?:days?|hours?|hrs?|min|weeks?|months?|\/))/.exec(s);
    if (am) { o.amount = +(am[1] || am[2]); s = s.replace(am[0], " "); }
    o.rest = s;
    return o;
  }
  function billName(rest) {
    rest = rest.replace(/\bline of credit\b/g, " lineofcredit ");
    let n = rest.replace(/^\s*(?:please |can you |could you )?(?:add|new|create|set up|track|start tracking|i have|i've got|i got)\b/, " ")
      .replace(/\b(a|an|my|new|another|the|bill|bills|payment|subscription|for|called|named|of|is|it'?s|that'?s|due|costs?|per month|a month|each month|every month|monthly|month|to my list|to bills|please|and|at|on|it|i|pay|starting|start|from|next|every|each|which|that|comes|goes out|out|jan(uary)?|feb(ruary)?|march|april|june|july|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?|\d+)\b/g, " ")
      .replace(/[^a-z0-9' &+-]/g, " ").replace(/\s+/g, " ").trim();
    n = n.replace(/\blineofcredit\b/g, "line of credit");
    return n ? titleCase(n).replace(/ Of /g, " of ").slice(0, 40) : "";
  }
  // The next date a day of the month comes (for date-based bills given only "the 18th").
  function nextDay(ctx, d) {
    const p = T.parts(ctx.today);
    let dn = T.fromYMD(p.y, p.m, Math.min(d, T.daysInMonth(p.y, p.m)));
    if (dn < ctx.today) { const n = T.parts(T.addMonths(T.fromYMD(p.y, p.m, 1), 1)); dn = T.fromYMD(n.y, n.m, Math.min(d, T.daysInMonth(n.y, n.m))); }
    return dn;
  }
  // "💳 $2,824.00 left. At $200.00 a month it's paid off Feb 15, 2028 (15 more payments, the last one $24.00)."
  function balanceLine(ctx, b, S) {
    const x = T.billBalance(b, S, ctx.today);
    if (!x) return "";
    const lim = x.limit != null ? ` You have <b>${M(x.available)}</b> available of your ${M(x.limit)} limit.` : "";
    if (x.done) return `🎉 <b>${esc(b.name)}</b> is paid off! (${M(x.start)} paid down.) You can remove it from your bills.${lim}`;
    if (!(+b.amount > 0)) return `💳 <b>${M(x.left)}</b> left to pay off. Add the payment amount to see when it's paid off.${lim}`;
    const per = b.freq === "check" ? "a paycheck" : b.freq === "month" || !b.freq ? "a month" : "a payment";
    const n = x.schedule.length, last = x.schedule[n - 1];
    const since = x.paidSince && x.asOf < ctx.today ? ` (${M(x.paidSince)} paid since ${md(x.asOf)})` : "";
    if (x.type === "rent") return x.left > 0 ? `🏠 <b>${M(x.left)}</b> past due on ${esc(b.name)}${since}. Each payment you mark paid comes off it.` : `🏠 You're caught up on <b>${esc(b.name)}</b>! 🎉`;
    if (x.type === "open") return `💳 <b>${M(x.left)}</b> balance${since}. It has no set payoff date, so the ${M(+b.amount)} payments keep going.${lim}`;
    if (x.type === "end" && x.end != null) return `💳 <b>${M(x.left)}</b> left${since}. The last payment is <b>${T.fmtDate(x.end, { year: true })}</b> (${plural(n, "more payment")}).${x.short > 0.01 ? ` ⚠️ At ${M(+b.amount)} each, that leaves <b>${M(x.short)}</b> unpaid. Check the payment amount or the last date.` : ""}${lim}`;
    const when = x.payoffDn != null ? `paid off <b>${T.fmtDate(x.payoffDn, { year: true })}</b> (${plural(n, "more payment")}${n > 1 && last.amount < +b.amount ? `, the last one ${M(last.amount)}` : ""})` : `paid off in more than ${plural(n, "payment")}`;
    return `💳 <b>${M(x.left)}</b> left${since}. At ${M(+b.amount)} ${per}, it's ${when}.${lim}`;
  }
  function addBillReply(ctx, spec) {
    const name = spec.name;
    const fq = spec.freq || (spec.due || spec.date == null ? "month" : "once");
    if (!name) return R("What's the bill called? Say something like “add rent $900 due the 1st” or “add gas $40 every paycheck”.");
    if (spec.amount == null) return R(`How much is <b>${esc(name)}</b>${spec.due || spec.freq || spec.date != null ? "" : ", and when is it due"}?`, { memo: { topic: "billadd", spec } });
    const datey = DATE_FREQS.indexOf(fq) >= 0;
    let start = spec.date != null ? spec.date : datey && spec.due ? nextDay(ctx, spec.due) : null;
    if (datey && start == null) return R(`When is <b>${esc(name)}</b> due next? (Like “Dec 18” or “the 18th”.)`, { memo: { topic: "billadd", spec: Object.assign({}, spec, { freq: fq }) } });
    if (!datey && fq !== "check" && !spec.due) return R(`When is <b>${esc(name)}</b> due? Say a day like “the 1st”, or “every paycheck”, “every 2 weeks”, “twice a month”, “once a year”…`, { chips: ["The 1st", "Every paycheck"], memo: { topic: "billadd", spec } });
    const id = "b" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    const bill = { id, name, amount: spec.amount, due: spec.due || (start != null ? T.parts(start).d : 1), freq: fq };
    if (fq === "twice") bill.due2 = spec.due2 || (bill.due <= 15 ? bill.due + 14 : bill.due - 14);
    if (fq === "custom") { const e = T.billEvery(spec); bill.every = e.n; bill.unit = e.unit; }
    if (datey) bill.start = T.dstr(start);
    if (spec.autopay) bill.autopay = true;
    if (spec.balance != null) Object.assign(bill, { balance: spec.balance, balAsOf: T.dstr(ctx.today) });
    if (spec.balance != null) ["balType", "balEnd", "limit"].forEach((k) => { if (spec[k] != null) bill[k] = spec[k]; });
    return R(`Added <b>${esc(name)}</b>: ${M(bill.amount)} ${billWhen(ctx, bill)}${bill.autopay ? " on autopay" : ""}. ✅${spec.balance != null ? `<br>${balanceLine(ctx, bill, ctx.S)}` : spec.balEnd || spec.limit != null || spec.balType ? `<br>Tell me what's left on it, like “${esc(name)} balance is $2,500”, and I'll track it.` : ""}`, {
      apply: (st) => { st.S.bills = (st.S.bills || []).concat([bill]); },
      chips: [`Remind me about ${name}`, "What are my bills?"], actions: [OPEN_BILLS], memo: {},
    });
  }
  // 12.17: a Paid button on each bill that's still to pay (not for ones paid from each paycheck, or autopay).
  const paidBtn = (b) => (b.paid || b.perCheck || b.autopay || !b.payKey ? "" : ` <button type="button" class="t-paid" data-tpaid="${mKey(b.dueDn)}|${esc(b.payKey)}" aria-label="Mark ${esc(b.name)} paid">Paid</button>`);
  const unpaidList = (rows) => rows.map((b) => `<li>${esc(b.name)}: ${M(b.amount)} · ${b.perCheck ? `paycheck ${md(b.dueDn)}` : `due ${fd(b.dueDn)}`}${paidBtn(b)}</li>`).join("");

  function billsAI(ctx, t, dates) {
    const S = ctx.S, memo = ctx.memo || {};
    const has = (S.bills || []).some((b) => +b.amount > 0);
    const rate = +S.pay.base > 0;

    // Follow-ups to Timely's own questions.
    if (memo.topic === "latefee") {
      const am = /\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\b/.exec(t);
      if (/^(no|nope|nah|none)\b|\bno (late )?fee\b|\bwasn'?t\b|\bthere wasn'?t\b/.test(t)) return thenNext(ctx, `Good, no late fee for <b>${esc(memo.name)}</b>.`, null, memo.skip || [], [memo.payKey]);
      if (am) {
        const fee = +(am[1] || am[2]);
        return thenNext(ctx, `Added a <b>${M(fee)}</b> late fee to ${esc(memo.name)}. It counts in this month's bills.`, (st) => setLate(st, memo.key, memo.payKey, fee, ctx.today), memo.skip || [], [memo.payKey]);
      }
    }
    if (memo.topic === "billcheck") {
      if (/\blate\b/.test(t) && !/^(no|not)\b/.test(t)) {
        return R(`Marked <b>${esc(memo.name)}</b> paid (late). Was there a late fee? If so, how much?`, {
          apply: (st) => { setPaid(st, memo.key, memo.payKey, true, memo.amount, ctx.today); setLate(st, memo.key, memo.payKey, 0); },
          chips: ["No late fee", "$25 late fee"], memo: Object.assign({}, memo, { topic: "latefee" }),
        });
      }
      if (/^(yes|yeah|yep|yup|ya|y|sure|paid|i paid|it'?s paid|done|already|i did)\b/.test(t)) return thenNext(ctx, `Got it, <b>${esc(memo.name)}</b> is marked paid. ✅`, (st) => setPaid(st, memo.key, memo.payKey, true, memo.amount, ctx.today), memo.skip || [], [memo.payKey]);
      if (/^(no|nope|nah|not yet|haven'?t|didn'?t|not|i haven'?t|i didn'?t)\b/.test(t)) {
        const r = thenNext(ctx, `Okay, ${esc(memo.name)} stays unpaid. Say “remind me about ${esc(memo.name)}” if you want a heads-up.`, null, memo.skip || [], [memo.payKey]);
        if (!r.memo || !r.memo.topic) r.chips = [`Remind me about ${memo.name}`, "What bills are unpaid?"];
        return r;
      }
    }
    if (memo.topic === "billadd" && memo.spec && !/^(?:please |can you |could you )?(add|new|create|set up|track)\b/.test(t) && !(/^(how|what|when|why|where|which|who|can|could|do|does|did|is|are|am|will|would|should|based|if)\b|\?$|\b(can i|could i|should i|leave|call off|shift|payday)\b/.test(t) && !/\$/.test(t))) {
      const p = parseBill(t, ctx.today);
      // A different bill named with its own amount: start that one instead.
      const other = billName(p.rest);
      if (other && p.amount == null && !p.due && !p.freq && p.date == null && (COMMON_BILLS.test(t) || t.split(/\s+/).length <= 3) && other.toLowerCase() !== String(memo.spec.name || "").toLowerCase()) {
        const r = addBillReply(ctx, { name: other });
        r.html = `Okay, I'll skip <b>${esc(memo.spec.name)}</b> for now. ` + r.html;
        if (r.memo && memo.bulk) r.memo.bulk = memo.bulk;
        return r;
      }
      if (other && p.amount != null && /\$/.test(t) && other.toLowerCase() !== String(memo.spec.name || "").toLowerCase() && !/^(it|that|this|the bill)$/i.test(other)) {
        const r = addBillReply(ctx, { name: other, amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit });
        r.html = `Okay, I'll come back to <b>${esc(memo.spec.name)}</b>. ` + r.html;
        if (memo.bulk) { if (r.memo && !r.memo.topic) { r.html += " Next one? Or say <b>done</b>."; r.chips = ["Done", "Undo"]; r.memo = { topic: "billbulk", added: memo.bulk }; } else if (r.memo) r.memo.bulk = memo.bulk; }
        return r;
      }
      if (p.amount != null || p.due || p.freq || p.date != null) {
        const spec = Object.assign({}, memo.spec);
        if (p.amount != null && !(memo.spec.amount != null && !/\$/.test(t))) spec.amount = p.amount;
        if (p.due) spec.due = p.due;
        if (p.due2) spec.due2 = p.due2;
        if (p.date != null) spec.date = p.date;
        if (p.autopay != null) spec.autopay = p.autopay;
        if (p.freq) Object.assign(spec, { freq: p.freq, every: p.every, unit: p.unit });
        const r = addBillReply(ctx, spec);
        if (memo.bulk && r.memo && !r.memo.topic) { r.html += " Next one? Or say <b>done</b>."; r.chips = ["Done", "Undo"]; r.memo = { topic: "billbulk", added: memo.bulk }; }
        else if (memo.bulk && r.memo && r.memo.topic === "billadd") r.memo.bulk = memo.bulk;
        return r;
      }
    }
    if (memo.topic === "stretch" && /\b(another|other|different|next|else|more)\b.*\b(option|one|time|dates?|week|stretch)?/.test(t) && /^(another|other|different|next|any|show|what about|got|give)/.test(t)) return stretch(ctx, memo.n, t, memo);

    // Long stretches off: "I want a 6 day weekend", "a week off in January".
    const st = stretchAsk(t);
    if (st && dates.length < 2) return stretch(ctx, st.n, t, null);

    // "Check my bills", "ask me about my bills".
    if (/\b(check|go over|ask me about|review)( on)? (my |the )?bills\b|\bdid i (pay|miss) (any|all|my)( of my)? bills\b|\bany bills (i )?(missed|forgot)\b/.test(t)) {
      if (!has) return R("You haven't added any bills yet. Say “add rent $900 due the 1st” and I'll keep track.", { actions: [OPEN_BILLS] });
      return billPrompt(ctx, [], "Let's check:") || R("All the bills due so far are marked paid. ✅", { chips: ["What bills are unpaid?", "How much are my bills?"] });
    }

    // "Can you add a few bills for me?": take them one at a time.
    if (/\b(add|set up|enter|put in|track)\b.*\b(a few|some|my|few|more|multiple|several|all my|a couple( of)?)\s+(bills|payments|subscriptions)\b|\bhelp me (add|set up) (my )?bills\b/.test(t) && !/\$|\d/.test(t)) {
      return R("Sure! Tell me one bill at a time, like “Rent $900 due the 1st” or “Phone $65 on the 15th”. Say <b>done</b> when you're finished.", { chips: ["Rent $900 due the 1st", "Done"], memo: { topic: "billbulk", added: 0 } });
    }
    if (memo.topic === "billbulk" && /^(how|what|when|why|where|which|who|can|could|do|does|did|is|are|am|will|would|should|based|if)\b|\?$|\b(can i|could i|should i|leave|call off|shift|payday|paycheck)\b/.test(t) && !/\$/.test(t)) memo.topic = null; // a real question: answer it instead
    if (memo.topic === "billbulk") {
      if (/^(done|that'?s (it|all)|finished|no( more)?|nope|i'?m done|all done|stop)\b/.test(t)) {
        const n = (S.bills || []).length;
        return R(`All set! ${memo.added ? `I added ${plural(memo.added, "bill")}. ` : ""}You have ${plural(n, "bill")} now.`, { chips: ["What are my bills?", "How much do I need?"], actions: [OPEN_BILLS], memo: {} });
      }
      const p = parseBill(t, ctx.today);
      const name = billName(p.rest);
      if (name && (p.amount != null || p.due || p.freq || p.date != null)) {
        const ex = (S.bills || []).find((x) => String(x.name).toLowerCase() === name.toLowerCase()) || findBill(S, name);
        const r = ex ? editBill(ctx, ex, p, t) : addBillReply(ctx, { name, amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, every: p.every, unit: p.unit, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit });
        if (r.memo && r.memo.topic === "billadd") { r.memo.bulk = (memo.added || 0) + 1; return r; }
        r.html += " Next one? Or say <b>done</b>.";
        r.chips = ["Done", "Undo"];
        r.memo = { topic: "billbulk", added: (memo.added || 0) + (ex ? 0 : 1) };
        return r;
      }
      if (!name && (p.amount != null || p.due || p.freq || p.date != null)) {
        return R("Which bill is that for? Say the name, like “Phone” or “Car insurance”.", { chips: ["Done"], memo: { topic: "billname", spec: { amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit }, added: memo.added || 0 } });
      }
    }
    if (memo.topic === "billname" && memo.spec) {
      if (/^(done|nevermind|never mind|cancel|stop|no)\b/.test(t)) return R("Okay, skipped that one.", { chips: ["What are my bills?"], memo: {} });
      const p = parseBill(t, ctx.today), name = billName(p.rest);
      if (name && !/^(how|what|when|why|where|which|who|can|could|do|does|did|is|are|am|will|would|should|based|if)\b|\?$|\b(can i|could i|should i|leave|call off|shift|payday)\b/.test(t)) {
        const spec = Object.assign({}, memo.spec, { name });
        ["amount", "due", "due2", "freq", "every", "unit", "date", "autopay", "balance", "balType", "balEnd", "limit"].forEach((k) => { if (p[k] != null && p[k] !== false) spec[k] = p[k]; });
        const r = addBillReply(ctx, spec);
        if (r.memo && r.memo.topic === "billadd") { r.memo.bulk = memo.added + 1; return r; }
        r.html += " Next one? Or say <b>done</b>.";
        r.chips = ["Done", "Undo"];
        r.memo = { topic: "billbulk", added: memo.added + 1 };
        return r;
      }
    }
    // Add a bill.
    const addVerb = /^(?:please |can you |could you |hey timely,? )?(add|new|create|set up|track|start tracking)\b|^i (have|got|'ve got) a new (bill|payment|subscription)\b/.test(t);
    if (addVerb && (BILL_WORDS.test(t) || COMMON_BILLS.test(t) || /\$|\bdollars\b|\bbucks\b|\bdue\b|every pay ?check|paydays|\bauto ?pay/.test(t) || FREQ_RES.some((x) => x[0] !== "once" && x[1].test(t)) || /\bone[- ]time\b/.test(t))) {
      const p = parseBill(t, ctx.today);
      const name = billName(p.rest);
      const ex = name && (S.bills || []).find((b) => String(b.name).toLowerCase() === name.toLowerCase());
      if (ex) { const r = editBill(ctx, ex, p, t); if (/^Updated/.test(r.html)) r.html = `You already have ${esc(ex.name)}, so I updated it. ` + r.html; return r; }
      return addBillReply(ctx, { name, amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, every: p.every, unit: p.unit, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit });
    }

    const b = has || (S.bills || []).length ? findBill(S, t) : null;
    const q = /^(is|was|did|have|has|when|what|how|which|do|does|can)\b|\?\s*$/.test(t);
    // "Chase credit card $200 due the 8th": a new bill said without "add".
    if (!b && !q && /\$\s?\d|\b\d+(\.\d\d)?\s*(dollars|bucks)\b/.test(t) && (COMMON_BILLS.test(t) || BILL_WORDS.test(t) || /\bdue\b|\bevery (month|pay ?check|2 weeks|week)\b|\b\d{1,2}(st|nd|rd|th)\b/.test(t)) && !/\b(loan|401k|deduct\w*|per pay ?check|each pay ?check|ends?)\b/.test(t) && !/\b(have|got|spend|afford|save|need|owe|make|earn|cash|left)\b/.test(t)) {
      const p = parseBill(t, ctx.today);
      const name = billName(p.rest);
      if (name) return addBillReply(ctx, { name, amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, every: p.every, unit: p.unit, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit });
    }
    // "Chase credit card $250": an existing bill with a new amount.
    if (b && !q && /\$\s?\d/.test(t) && !/\b(paid|pay|unpaid|remind|remove|delete|left|have|afford|spend|need)\b/.test(t) && !PART_RE.test(t)) {
      const p = parseBill(t, ctx.today);
      const nm = billName(p.rest), bn = String(b.name).toLowerCase();
      // "Chase credit card" isn't "Capital One Credit": a new bill that shares a word.
      if (nm && p.amount != null && !bn.includes(nm.toLowerCase()) && !nm.toLowerCase().includes(bn) && billWords(nm).some((w) => !billWords(b.name).includes(w)))
        return addBillReply(ctx, { name: nm, amount: p.amount, due: p.due, due2: p.due2, freq: p.freq, date: p.date, autopay: p.autopay, balance: p.balance, balType: p.balType, balEnd: p.balEnd, limit: p.limit });
      if (p.amount != null) {
        if (Math.abs((+b.amount || 0) - p.amount) < 0.005 && !p.due && !p.freq && p.date == null) return R(`<b>${esc(b.name)}</b> is already ${M(b.amount)} ${billWhen(ctx, b)}. 👍`, { chips: [`Mark ${b.name} paid`, "What bills are unpaid?"] });
        return editBill(ctx, b, p, t);
      }
    }
    // "Mark all bills paid", "I paid all my bills".
    if (has && /\b(mark|set|make)\b.*\b(all|every|everything|remaining|rest)\b.*\bpaid\b|\bi (paid|have paid|'ve paid|already paid) (all|every|everything|the rest)\b|\ball (my |the )?bills (are )?paid\b/.test(t) && !/\b(un ?paid|not paid)\b/.test(t) && !(b && /\b(?:the )?rest of (?!(?:my|the|this|them|it|all)\b)/.test(t))) {
      const r = monthOf(ctx, ctx.today);
      const un = r.bills.filter((x) => !x.paid && !(x.perCheck && x.dueDn > ctx.today) && (/\b(remaining|rest|all|every)\b/.test(t) ? x.dueDn <= r.first + 40 : true));
      if (!un.length) return R("Everything this month is already marked paid. ✅", { chips: ["How much are my bills?"] });
      return R(`Marked ${plural(un.length, "bill")} paid: ${un.map((x) => `${esc(x.name)} (${M(x.amount)})`).join(", ")}. ✅ Every bill in ${T.MONTHS_LONG[r.m - 1]} is paid! 🎉`, {
        apply: (st2) => { un.forEach((x) => setPaid(st2, mKey(x.dueDn), x.payKey, true, x.amount, ctx.today)); }, chips: ["Undo", "Bills next month?"], actions: [OPEN_BILLS], memo: {},
      });
    }

    // Remove a bill.
    if (b && /\b(remove|delete|cancel|get rid of|drop|stop tracking|take off)\b/.test(t) && !/\bremind/.test(t)) {
      if (b.shared) return R(`<b>${esc(b.name)}</b> is shared with ${esc(sharedWith(ctx, b))}. Should I <b>delete it for everyone</b>, or <b>stop sharing</b> it so each person keeps their own copy?`, { chips: [`Delete ${b.name} for everyone`, `Stop sharing ${b.name}`], actions: [OPEN_BILLS], memo: {} });
      return R(`Removed <b>${esc(b.name)}</b> from your bills. It stays in Recently Deleted for 30 days.`, { apply: (st2) => { T.billTrashAdd(st2.S, b, Date.now()); st2.S.bills = (st2.S.bills || []).filter((x) => x.id !== b.id); }, chips: ["Undo", "How much are my bills?"], actions: [OPEN_BILLS], memo: {} });
    }
    // Reminders.
    if (/\bremind|\bheads?[ -]up\b|\bnotify\b|\balert me\b/.test(t) && (b || /\bbills\b/.test(t) || (memo.name && /\b(it|that|this)\b/.test(t)))) {
      const target = b ? [b] : /\bbills\b/.test(t) ? (S.bills || []) : (S.bills || []).filter((x) => x.id === memo.id);
      if (!target.length) return null;
      const off = /\b(stop|don'?t|do not|no more|cancel|turn off|remove|without)\b/.test(t);
      let days = 3;
      const dm = /\b(\d+|a|one|two|three|four|five|six|seven)\s*(day|week)s?\s*(before|early|ahead|prior|in advance)/.exec(t);
      if (dm) days = (dm[1] === "a" ? 1 : numOf(dm[1])) * (dm[2] === "week" ? 7 : 1);
      else if (/\bday before\b/.test(t)) days = 1;
      else if (/\b(on the day|day of|same day|when it'?s due|that day)\b/.test(t)) days = 0;
      days = Math.max(0, Math.min(14, days || 0));
      const names = target.map((x) => esc(x.name)).join(", ");
      const apply = (st2) => { st2.S.bills = (st2.S.bills || []).map((x) => (target.some((y) => y.id === x.id) ? Object.assign({}, x, { remind: off ? null : days }) : x)); };
      if (off) return R(`Okay, no more reminders for ${names}.`, { apply, chips: ["Undo"] });
      const row = target.length === 1 ? billRow(ctx, target[0]) : null;
      const when = days === 0 ? "on the day it's due" : `${plural(days, "day")} before it's due`;
      return A(`🔔 Got it. I'll remind you about <b>${names}</b> ${target.length > 1 ? when.replace("it's", "each one is") : when}.`,
        `Reminders show up in my heads-ups (the speech bubble and the top of this chat) when you open the site, and my red badge counts them. Say “notifications on” to get them on your phone, even with the app closed.${row && !row.paid && !row.undated ? `<br>${esc(row.name)} is next due ${fd(row.dueDn)}.` : row && row.undated ? `<br>${esc(row.name)} has no set date, so there's no day to remind you about. Give it a due date in Bills to get reminders.` : ""}`,
        { apply, chips: ["Undo", "What bills are unpaid?"] });
    }
    // Late fees: "rent had a $25 late fee", "I paid rent late".
    if (b && /\blate\b/.test(t)) {
      const row = billRow(ctx, b);
      if (!row) return null;
      const am = /\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(dollars|bucks)?\s*(late )?fee\b/.exec(t);
      if (am && /\bfee\b/.test(t)) {
        const fee = +(am[1] || am[2]);
        return R(`Added a <b>${M(fee)}</b> late fee to ${esc(b.name)} and marked it paid.`, { apply: (st2) => { setPaid(st2, mKey(row.dueDn), row.payKey, true, row.amount, ctx.today); setLate(st2, mKey(row.dueDn), row.payKey, fee, ctx.today); }, chips: ["Undo", "How much are my bills?"], memo: {} });
      }
      if (/\bno (late )?fee\b/.test(t)) return R(`Marked ${esc(b.name)} paid late, with no fee.`, { apply: (st2) => { setPaid(st2, mKey(row.dueDn), row.payKey, true, row.amount, ctx.today); setLate(st2, mKey(row.dueDn), row.payKey, 0); }, chips: ["Undo"], memo: {} });
      if (!q) return R(`Marked <b>${esc(b.name)}</b> paid (late). Was there a late fee? If so, how much?`, {
        apply: (st2) => { setPaid(st2, mKey(row.dueDn), row.payKey, true, row.amount, ctx.today); setLate(st2, mKey(row.dueDn), row.payKey, 0); },
        chips: ["No late fee", "$25 late fee"], memo: { topic: "latefee", key: mKey(row.dueDn), payKey: row.payKey, id: b.id, name: b.name, skip: [] },
      });
    }
    // 12.18: part of a bill: "I paid $50 on electric", "paid $50 of my electric bill", "put $50 toward rent",
    // "I made a $50 payment on the phone bill", "I paid electric $50". Paying what's left marks it paid.
    const partM = b && !q ? (PART_RE.exec(t)
      || /^(?:i )?(?:just )?paid (?:the |my )?[a-z][\w' .&-]*?\s+\$\s?(\d[\d,]*(?:\.\d{1,2})?)(?: (?:today|yesterday|so far|already))?\W*$/.exec(t)) : null;
    if (partM && !/\b(late|fee)\b/.test(t)) {
      const amt = Math.round(+partM[1].replace(/,/g, "") * 100) / 100, row = billRow(ctx, b);
      const memo2 = { topic: "bill", id: b.id, name: b.name };
      if (row && amt > 0) {
        const key = mKey(row.dueDn), full = row.full != null ? row.full : row.amount, was = row.part || 0;
        if (row.paid) return R(`<b>${esc(b.name)}</b> is already marked paid${row.undated ? "" : ` (the ${md(row.dueDn)} one)`}.`, { chips: ["What bills are unpaid?"], memo: memo2 });
        if (b.shared) return R(`<b>${esc(b.name)}</b> is shared, so it's marked paid in full, or split. Say “I paid ${esc(b.name)}” once it's all paid.`, { chips: [`I paid ${b.name}`], actions: [OPEN_BILLS], memo: memo2 });
        if (!(full > 0)) return R(`<b>${esc(b.name)}</b> doesn't have an amount yet, so I can't tell what's left. Tell me what it is, like “${esc(b.name)} is $120”.`, { chips: [`${b.name} is $…`], memo: memo2 });
        const tot = Math.round((was + amt) * 100) / 100;
        if (tot >= full - 0.005) {
          const extra = tot - full > 0.005 ? ` That's ${M(tot - full)} more than was due.` : "";
          return R(`${was ? "That's the rest of it: " : ""}<b>${esc(b.name)}</b> (${M(full)}) is marked paid. ✅${extra}`, {
            apply: (st2) => { setPart(st2, key, row.payKey, 0, ctx.today); setPaid(st2, key, row.payKey, true, full, ctx.today); }, chips: ["Undo", "What bills are unpaid?"], memo: {} });
        }
        return R(`Got it: <b>${M(amt)}</b> paid on <b>${esc(b.name)}</b>. <b>${M(full - tot)}</b> left${row.undated ? " this month" : `, due ${md(row.dueDn)}`}.`, {
          apply: (st2) => setPart(st2, key, row.payKey, tot, ctx.today), chips: ["Undo", `I paid the rest of ${b.name}`], actions: [OPEN_BILLS], memo: memo2 });
      }
    }
    // "How much is left on electric?" after paying part of it.
    if (b && q && /\b(left|remaining|still owe|owe|rest)\b/.test(t) && !T.hasBalance(b)) {
      const row = billRow(ctx, b);
      if (row && !row.paid && row.part > 0) return R(`You've paid <b>${M(row.part)}</b> of <b>${esc(b.name)}</b> (${M(row.full)}). <b>${M(row.amount)}</b> left${row.undated ? " this month" : `, due ${md(row.dueDn)}`}.`, { chips: [`I paid the rest of ${b.name}`], memo: { topic: "bill", id: b.id, name: b.name } });
    }
    // A balance being paid down: "how much is left on my credit card?", "credit card balance is $2,500".
    if (b && q && /\b(left|remaining|balance|paid off|pay (it )?off|payoff|how long|when will|owe|how many (more )?payments)\b/.test(t) && !/\b(paid it|i paid)\b/.test(t)) {
      if (T.hasBalance(b)) return R(balanceLine(ctx, b, ctx.S), { chips: [`I paid ${b.name}`, `${b.name} balance is $…`], actions: [OPEN_BILLS], memo: { topic: "bill", id: b.id, name: b.name } });
      return R(`<b>${esc(b.name)}</b> doesn't have a balance to pay down. If it does (like a credit card or a loan), tell me what's left, like “${esc(b.name)} balance is $2,500”.`, { chips: [`${b.name} balance is $…`], actions: [OPEN_BILLS], memo: { topic: "bill", id: b.id, name: b.name } });
    }
    // Paid / not paid.
    if (b && /\b(paid|pay(ed)?|payed)\b/.test(t)) {
      const row = billRow(ctx, b);
      if (!row) return null;
      const not = /\b(didn'?t|did not|haven'?t|have not|hasn'?t|not|un ?paid|unmark|isn'?t|wasn'?t|forgot)\b/.test(t);
      if (q && !/^(i|mark)\b/.test(t)) {
        if (/^(when|what|how)\b/.test(t) && !/\bpaid\b/.test(t)) return billInfo(ctx, b);
        return R(row.paid ? `Yes, <b>${esc(b.name)}</b> (${M(row.amount)}) is marked paid${row.late ? " (late)" : ""}. ✅` : `No, <b>${esc(b.name)}</b> (${M(row.amount)}, ${row.undated ? "no set date" : row.perCheck ? `paycheck ${md(row.dueDn)}` : `due ${fd(row.dueDn)}`}) isn't marked paid yet.`,
          { chips: row.paid ? ["What bills are unpaid?"] : [`I paid ${b.name}`, `Remind me about ${b.name}`], memo: { topic: "bill", id: b.id, name: b.name } });
      }
      if (not) return R(`Okay, <b>${esc(b.name)}</b> is marked not paid.`, { apply: (st2) => { setPaid(st2, mKey(row.dueDn), row.payKey, false, row.amount, ctx.today); setLate(st2, mKey(row.dueDn), row.payKey, null); }, chips: ["Undo", "What bills are unpaid?"], memo: {} });
      const left = monthOf(ctx, ctx.today).bills.filter((x) => !x.paid && x.payKey !== row.payKey && x.dueDn >= T.fromYMD(T.parts(ctx.today).y, T.parts(ctx.today).m, 1));
      if (T.hasBalance(b)) {
        const after = (st2) => setPaid(st2, mKey(row.dueDn), row.payKey, true, row.amount, ctx.today);
        const tmp = { S: JSON.parse(JSON.stringify(ctx.S)) }; after(tmp);
        return R(`Marked <b>${esc(b.name)}</b> (${M(row.amount)}) paid. ✅<br>${balanceLine(ctx, b, tmp.S)}`, { apply: after, chips: ["Undo", "What bills are unpaid?"], memo: {} });
      }
      return R(`${row.part > 0 ? `Marked <b>${esc(b.name)}</b> paid: the last ${M(row.amount)} of ${M(row.full)}.` : `Marked <b>${esc(b.name)}</b> (${M(row.amount)}) paid.`} ✅${left.length ? ` Still to pay this month: ${M(left.reduce((a, x) => a + x.amount, 0))}.` : " Every bill this month is paid! 🎉"}`,
        { apply: (st2) => setPaid(st2, mKey(row.dueDn), row.payKey, true, row.amount, ctx.today), chips: ["Undo", "What bills are unpaid?"], memo: {} });
    }
    if (b && !q && /%|\bapr\b|\binterest\b/.test(t) && !balanceIn(` ${t} `)) return R(`I don't track interest. When your statement shows a new balance, just tell me, like “${esc(b.name)} balance is $2,500”, and I'll update it.`, { chips: [`${b.name} balance is $…`], actions: [OPEN_BILLS] });
    if (b && !q && (balanceIn(` ${t} `) || /\blimit\b|\bpast due\b|\bbehind\b|\bback rent\b|\blast payment\b|\bfinal payment\b|\bpayoff date\b|\bcredit line\b|\bline of credit\b/.test(t)) && !/\b(paid it|i paid)\b/.test(t)) {
      const p = parseBill(t, ctx.today);
      if (p.balance != null || p.balEnd || p.limit != null || p.balType) return editBill(ctx, b, p, t);
    }
    // Change a bill: "rent is now $950", "move rent to the 3rd".
    if (b && /\b(change|update|set|make|move|is now|now|went up|went down|raise|lower|increase|decrease|switch|costs?|is \$|comes|is due|due (on|the|every)|is paid|goes out|it'?s)\b|\bdue\b.*(\$|\d)|\b(every|twice|yearly|monthly|weekly|quarterly|annual(ly)?|once|biweekly)\b|\bauto ?pay|\bautomatic/.test(t) && !q && !/\b(paid it|i paid)\b/.test(t)) {
      const p = parseBill(t, ctx.today);
      if (p.amount != null || p.due || p.freq || p.date != null || p.autopay != null) return editBill(ctx, b, p, t);
    }

    // Money on hand: "I have $500", "I've got 300 in my account".
    const cash = /(?:^|\b)(?:i (?:have|got|'ve got|only have|have about|have like)|i'?ve got|got|my (?:bank |account |checking )?balance is|there'?s)\s*(?:about |around |like |only )?\$?\s?(\d+(?:\.\d{1,2})?)\s*(k\b)?/.exec(t);
    if (cash && (/\$|\b(dollars|bucks|in (my|the) (account|bank|checking|savings|wallet)|cash|left|to my name)\b|balance/.test(t)) && !/\b(hours?|hrs?|min(ute)?s?|upt|pto|flex(ible)?|standard)\b/.test(t)) {
      return cashCheck(ctx, +cash[1] * (cash[2] ? 1000 : 1));
    }
    // Do I need a shift? Am I fine to call off?
    if (/\bcall(ing|ed)? ?(out|off)\b/.test(t) && /\b(fine|ok|okay|safe|afford|enough|bills?|money|any|how many|still|good)\b/.test(t) && !/\b(cost|lose)\b/.test(t) && !(/\b(those|these|them)\b/.test(t) && memo.dns && memo.dns.length) && !(/\benough (time|pto|upt|hours)\b/.test(t)) && !(/\b(this|next) week\b/.test(t) && !dates.length)) {
      if (!has || !rate) return null;
      return callOffCheck(ctx, t, dates);
    }
    if (/\bdo i (need|have) to (pick up|work|get|grab|take|find) (an? |any |more |extra |another )?(shifts?|overtime|ot|vet|hours|more)\b|\b(do i need|should i (get|pick up|grab|take)) (an? |any |more |extra |another )?(shifts?|vet|overtime|ot)\b|\bneed (more|extra) (money|hours|shifts?)\b|\bam i (ok|okay|fine|good|covered) (on|with|for) (money|bills|cash)\b|\bwill i (have|make) enough\b|\bcan i (cover|pay|make) (my|all my|all of my) bills\b|\benough (money )?(for|to pay|to cover) (my )?bills\b/.test(t)) {
      if (!has) return R("Add your bills first and I'll tell you if your paychecks cover them. Say “add rent $900 due the 1st”.", { actions: [OPEN_BILLS] });
      if (!rate) return needRate();
      return needShift(ctx, cashOf(ctx));
    }

    // "How much can I spend?", "safe to spend until payday", "can I spend $60?"
    if (/\bhow much (money )?can i (spend|use|blow)\b|\bsafe to spend\b|\bspending money\b|\bfree money\b|\bcan i spend\b|\bhow much (do i have|is) (left )?(to spend|free)\b|\bdaily budget\b|\bhow much (a|per) day\b/.test(t)) {
      if (!rate) return needRate();
      return safeSpend(ctx, t);
    }
    // "How much money will I have by January 2nd?"
    if (dates.length && /\b(money|cash|\$|dollars|bank|in my account)\b/.test(t) && /\bhow much\b|\bwill i have\b|\bhave (left )?by\b|\bleft (over )?by\b/.test(t) && !/\b(upt|pto|flex|standard|hours?)\b/.test(t)) {
      if (!rate) return needRate();
      return moneyBy(ctx, dates[dates.length - 1]);
    }
    // Savings goals: "I want to save $1000 by March", "how long to save $500?"
    if (/\b(save|saving|savings|put aside|set aside|put away|stash)\b/.test(t) && /\$\s?\d|\b\d+(\.\d+)?\s*(k|grand|dollars|bucks)?\b/.test(t) && !/\b(upt|pto|hours?|hrs?|minutes?)\b/.test(t)) {
      if (!rate) return needRate();
      return saveGoal(ctx, t, dates);
    }
    // "What's my next bill?", "what bill is due next?"
    if (has && /\b(next|upcoming) bills?\b|\bbills? (is |are )?(due |coming )?next\b|\bwhat'?s (due|coming) next\b/.test(t)) {
      const ups = (S.bills || []).filter((x) => +x.amount > 0).map((x) => ({ b: x, dn: T.billNext(x, ctx.today, S) })).filter((x) => x.dn != null)
        .map((x) => ({ b: x.b, dn: x.dn, row: monthOf(ctx, x.dn).bills.find((y) => y.id === x.b.id && y.dueDn === x.dn) })).filter((x) => x.row && !x.row.paid).sort((x, y) => x.dn - y.dn);
      if (!ups.length) return R("Nothing unpaid is coming up. 👍");
      const n = ups[0], same = ups.filter((x) => x.dn === n.dn);
      const later = ups.filter((x) => x.dn !== n.dn).slice(0, 3);
      return R(`Next up: <b>${same.map((x) => `${esc(x.b.name)} (${M(x.row.amount)})`).join(", ")}</b>, due ${fd(n.dn)}${n.dn === ctx.today ? " (today)" : n.dn === ctx.today + 1 ? " (tomorrow)" : ` (in ${n.dn - ctx.today} days)`}.${n.b.autopay ? " It's on autopay." : ""}${later.length ? `<br>After that: ${later.map((x) => `${esc(x.b.name)} ${M(x.row.amount)} on ${md(x.dn)}`).join(", ")}.` : ""}`,
        { chips: [`Remind me about ${n.b.name}`, "How much do I need?"], memo: { topic: "bill", id: n.b.id, name: n.b.name } });
    }
    // "How much do I spend a year on bills / on Netflix?"
    if (has && /\b(a|per|each|every) (year|month)\b|\byearly\b|\bannual(ly)?\b|\bmonthly\b/.test(t) && /\bhow much\b|\bwhat do i (spend|pay)\b|\btotal\b/.test(t) && /\b(spend|pay|cost|bills?|total|on)\b/.test(t) && !/\b(make|earn|accrue|upt|pto)\b/.test(t)) {
      const yr = /\b(year|yearly|annual(ly)?)\b/.test(t);
      const list = b ? [b] : (S.bills || []).filter((x) => +x.amount > 0);
      const tot = list.reduce((a, x) => a + perMonth(x), 0) * (yr ? 12 : 1);
      const once = list.filter((x) => x.freq === "once");
      return R(`${b ? esc(b.name) : "Your bills"} come${b ? "s" : ""} to about <b>${M(tot)}</b> a ${yr ? "year" : "month"}.${!b && list.length > 1 ? `<ul>${list.filter((x) => x.freq !== "once").sort((x, y) => perMonth(y) - perMonth(x)).map((x) => `<li>${esc(x.name)}: ${M(perMonth(x) * (yr ? 12 : 1))}</li>`).join("")}</ul>` : ""}${once.length ? `<div class="muted small">One-time bills aren't counted: ${once.map((x) => esc(x.name)).join(", ")}.</div>` : ""}`,
        { chips: ["What are my bills?", "How much do I need?"] });
    }
    // "What bills do I have?", "list my bills", "how many bills do I have?"
    if (/\blist (all )?(of )?my bills\b|\b(show|tell)( me)? (all )?(of )?my bills\b|\ball (of )?my bills\b|\bwhat (are|r) (all )?(of )?my bills\b|\bwhat bills (do i have|have i (added|got)|are there)\b|\bhow many bills\b|^(my )?bills\??$/.test(t) && !/\b(un ?paid|paid|left|due|next month)\b/.test(t)) {
      if (!has) return R("You haven't added any bills yet. Tell me, like “add rent $900 due the 1st” or “add gas $40 every paycheck”.", { actions: [OPEN_BILLS] });
      return listBills(ctx);
    }
    // Biggest / smallest bill.
    if (has && /\b(biggest|largest|most expensive|highest|smallest|cheapest|lowest)\b.*\b(bill|payment|expense)/.test(t)) {
      const all = (S.bills || []).filter((x) => +x.amount > 0).sort((x, y) => +y.amount - +x.amount);
      const pick = /\b(smallest|cheapest|lowest)\b/.test(t) ? all[all.length - 1] : all[0];
      return billInfo(ctx, pick);
    }
    // "How much do I need?", "how much do I need for rent?", "how much do I owe before payday?"
    if (/\bhow much (money )?(do|will|would|should) i (need|have to (pay|have|spend|put aside|save)|owe)\b|\bhow much (do i )?owe\b|\bhow much (is|are) (still )?(due|left to pay|owed)\b|\bwhat do i need (for|to pay|to cover)\b|\bhow much (for|is needed for) (my )?bills\b/.test(t) && !(/\b(make|earn)\b/.test(t) && /\$|\d/.test(t))) {
      if (!has) return R("Add your bills first, like “add rent $900 due the 1st”, and I'll tell you how much you need.", { actions: [OPEN_BILLS] });
      if (!rate) return needRate();
      const one = !/\bbills\b/.test(t) ? b : null;
      return howMuchNeed(ctx, t, one, cashOf(ctx));
    }
    // "What's due this week?", "bills due next week"
    if (has && /\b(due|bills?|pay)\b/.test(t) && /\b(this|next) week\b|\bbefore (my )?(next )?pay ?(day|check)\b/.test(t) && !/\bswap|cover|shift/.test(t)) {
      if (/\bbefore\b/.test(t)) return howMuchNeed(ctx, "before payday", null, cashOf(ctx));
      // Simple mode has no pay weeks: "this week" is the next 7 days plus what's still unpaid from earlier this month,
      // as its Bills tab counts it. The usual mode goes by your pay week.
      const thisWk = !/\bnext week\b/.test(t), roll = !!ctx.simple;
      const ws = (roll ? ctx.today : T.weekStartOf(ctx.today, S.payroll.weekStart)) + (thisWk ? 0 : 7);
      const rows = monthOf(ctx, ws).bills.concat(monthOf(ctx, ws + 6).bills, roll && thisWk ? monthOf(ctx, ctx.today).bills : []).filter((x, i, arr) => !x.paid && x.dueDn <= ws + 6 && (x.dueDn >= ws || (roll && thisWk && !x.perCheck && x.dueDn < ws && T.parts(x.dueDn).m === T.parts(ctx.today).m)) && arr.findIndex((y) => y.payKey === x.payKey && y.dueDn === x.dueDn) === i).sort((x, y) => x.dueDn - y.dueDn);
      const lbl = /\bnext week\b/.test(t) ? "next week" : "this week";
      return R(rows.length ? `Due ${lbl} (${md(ws)} – ${md(ws + 6)}): <b>${M(rows.reduce((x, y) => x + y.amount, 0))}</b><ul>${rows.map((x) => billLine(ctx, x)).join("")}</ul>` : `Nothing unpaid is due ${lbl}. 👍`, { chips: ["How much do I need?", "What bills are unpaid?"], actions: [OPEN_BILLS] });
    }
    // Lists: what's paid, what's left to pay.
    const unpaidQ = /\b(un ?paid|not (been )?paid|left to pay|still (owe|need to pay|due|have to pay)|outstanding|haven'?t paid|what do i (still )?owe|what'?s due|what is due|due soon|coming up)\b/.test(t);
    const paidQ = !unpaidQ && /\b(what|which)\b.*\b(paid|have i paid|did i pay)\b|\bpaid bills\b/.test(t);
    if ((unpaidQ || paidQ) && (BILL_WORDS.test(t) || /\bowe|due\b/.test(t) || !b)) {
      if (!has) return R("You haven't added any bills yet. Say “add rent $900 due the 1st”.", { actions: [OPEN_BILLS] });
      const r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
      if (paidQ) {
        const pd = r.bills.filter((x) => x.paid);
        return R(pd.length ? `Paid in ${mon} (${M(r.paidTotal)}):<ul>${pd.map((x) => `<li>✅ ${esc(x.name)}: ${M(x.amount)}${x.late ? " (late)" : ""}</li>`).join("")}</ul>` : `Nothing is marked paid in ${mon} yet.`, { chips: ["What bills are unpaid?", "Check my bills"], actions: [OPEN_BILLS] });
      }
      const un = r.bills.filter((x) => !x.paid && !(x.perCheck && x.dueDn < ctx.today));
      if (!un.length) return R(`Everything for ${mon} is marked paid! 🎉`, { chips: ["Bills next month?"] });
      const late = un.filter((x) => x.dueDn < ctx.today && !x.perCheck);
      return A(`Still to pay in ${mon}: <b>${M(un.reduce((x, y) => x + y.amount, 0))}</b> (${plural(un.length, "bill")}).${late.length ? ` ⚠️ ${late.map((x) => esc(x.name)).join(", ")} ${late.length === 1 ? "was" : "were"} due already.` : ""}`,
        `<ul>${unpaidList(un)}</ul>`, { chips: late.length ? ["Check my bills", "Do I need to pick up a shift?"] : ["Do I need to pick up a shift?", "I have $500"], actions: [OPEN_BILLS] });
    }
    // "Any credit cards due?" for a bill that isn't on the list.
    if (!b && /\b(any|is|are|when'?s?|when is)\b.*\bdue\b/.test(t) && !/\b(this|next) week\b|\bbills?\b|\bpay ?(day|check)\b|\bshift|swap|cover\b/.test(t)) {
      const nm = billName(t.replace(/\b(any|is|are|when'?s?|due|coming up|soon|today|tomorrow|my|s)\b|\?/g, " "));
      if (nm) {
        const ups = (S.bills || []).filter((x) => +x.amount > 0).map((x) => ({ x, dn: T.billNext(x, ctx.today, S) })).filter((y) => y.dn != null).sort((a2, b2) => a2.dn - b2.dn);
        const nx = ups[0];
        return R(`I don't see a <b>${esc(nm)}</b> bill on your list.${nx ? ` Your next bill is ${esc(nx.x.name)} (${M(+nx.x.amount)}), due ${fd(nx.dn)}.` : ""} Want to add ${esc(nm.toLowerCase())}? Say it like “${esc(nm)} $50 due the 10th”.`,
          { chips: [`Add ${nm} $50 due the 10th`, "What are my bills?"] });
      }
    }
    // About one bill: "when is rent due", "how much is my phone bill".
    if (b && (q || /\b(due|cost|amount)\b/.test(t)) && /\b(when|due|how much|what|cost|amount|is|tell me)\b/.test(t)) return billInfo(ctx, b);

    if (!BILL_WORDS.test(t)) return null;
    if (/^(?:can you |please )?(?:open|go to|take me to|pull up|bring up|switch to)\b/.test(t)) return null;
    if (!has) return R("You haven't added any bills yet. Tell me, like “add rent $900 due the 1st” or “add gas $40 every paycheck”, or open the <b>Bills</b> tab.", { actions: [OPEN_BILLS] });
    if (!rate && !ctx.simple) return R("Add your pay per hr first, and I can match your bills to your paychecks.", { actions: [{ label: "Set my pay", go: "setup", open: "setPay" }] });
    const p = T.parts(dates.length ? dates[0] : ctx.today);
    const next = /\bnext month\b/.test(t);
    const y = next ? (p.m === 12 ? p.y + 1 : p.y) : p.y, m = next ? (p.m % 12) + 1 : p.m;
    const r = T.billsMonth(y, m, S, ctx.DAYS, ctx.today, ctx.anytime || {});
    const mon = T.MONTHS_LONG[m - 1];
    const leftTxt = (v) => (v < 0 ? `<b class="bad">short ${M(-v)}</b>` : `<b>${M(v)}</b>`);
    const af = /\bafford\b/.test(t) && /\$?\s*(\d+(?:\.\d{1,2})?)\s*(k\b)?/.exec(t.replace(/\b(19|20)\d\d\b/g, ""));
    if (af) {
      const amt = +af[1] * (af[2] ? 1000 : 1);
      const after = r.leftAhead - amt;
      const g = r.ahead.filter((x) => !x.prior)[0];
      let h = after >= 0 ? `Yes, it looks like you can. After the bills still to pay, ${mon}'s paychecks leave about ${leftTxt(r.leftAhead)}, so ${M(amt)} would still leave ${leftTxt(after)}.` : `It would be tight. After the bills still to pay, ${mon}'s paychecks leave ${leftTxt(r.leftAhead)}, so ${M(amt)} would put you ${leftTxt(after)}.`;
      if (g) h += `<br>Your next paycheck (${fd(g.payDn)}, about ${M(g.deposit)}) has ${leftTxt(g.left)} left after the bills it pays.`;
      return R(h + `<div class="muted small">Paychecks are estimates.</div>`, { actions: [OPEN_BILLS] });
    }
    return billsOverview(ctx, r, next);
  }

  // Money on a date: what you have now + paychecks by then − unpaid bills due by then.
  function moneyBy(ctx, dn) {
    const S = ctx.S;
    const cash = cashOf(ctx);
    const pays = T.paychecksInRange(ctx.today, dn, S, ctx.DAYS, ctx.today).filter((p) => p.payDn >= ctx.today && p.payDn <= dn);
    const inc = pays.reduce((a, p) => a + p.ded.net, 0);
    const rows = [];
    for (let p = T.parts(ctx.today), i = 0; i < 14; i++) {
      const r = T.billsMonth(p.y, p.m, S, ctx.DAYS, ctx.today, ctx.anytime || {});
      // Unpaid bills due by then, including ones from this month that are past due.
      r.bills.forEach((x) => { if (!x.paid && x.dueDn <= dn && (x.dueDn >= ctx.today || (i === 0 && !x.perCheck)) && !rows.some((y) => y.payKey === x.payKey && y.dueDn === x.dueDn)) rows.push(x); });
      if (T.fromYMD(p.y, p.m, 1) > dn) break;
      p = p.m === 12 ? { y: p.y + 1, m: 1 } : { y: p.y, m: p.m + 1 };
    }
    const out = rows.reduce((a, x) => a + x.amount, 0);
    const left = (cash || 0) + inc - out;
    const h = cash != null
      ? (left >= 0 ? `By <b>${fd(dn)}</b> you'd have about <b>${M(left)}</b>.` : `By <b>${fd(dn)}</b> you'd be about <b class="bad">${M(-left)} short</b>.`)
      : (left >= 0 ? `By <b>${fd(dn)}</b> you'd have about <b>${M(left)}</b> more than you have now.` : `By <b>${fd(dn)}</b> your bills would be about <b class="bad">${M(-left)}</b> more than your paychecks, so you'd need that from money you have now.`);
    const d = `<ul>${cash != null ? `<li>Money you have now: ${M(cash)}</li>` : ""}<li>Paychecks by then: +${M(inc)}${pays.length ? ` (${pays.map((p) => md(p.payDn)).join(", ")})` : " (none)"}</li>${(ctx.S.bills || []).length ? `<li>Bills due by then: −${M(out)}${rows.length ? ` (${rows.map((x) => `${esc(x.name)}${x.dueDn < ctx.today ? " ⚠️ past due" : ""}`).join(", ")})` : ""}</li>` : ""}</ul>Paychecks are estimates.${cash == null ? " Tell me how much you have now (“I have $400”) for a real total." : ""}`;
    return A(h, d, { chips: cash == null ? ["I have $500", "How much can I spend?"] : ["How much can I spend?", "Do I need to pick up a shift?"], memo: { topic: "money", dn } });
  }
  // How many extra shifts would cover being short (or null if they can't).
  function shiftsToCover(ctx, short) {
    const pr = scenarioPeriod("rest of the month", ctx, []);
    for (let n = 1; n <= 12; n++) {
      const sc = runScenario(ctx, { kind: "shifts", n }, pr);
      if (sc.added.length < n) return null;
      if (sc.dNet >= short) return { n, each: sc.dNet / n, days: sc.added.slice().sort((a, b2) => a.dn - b2.dn).map((a) => md(a.dn)) };
    }
    return null;
  }
  const leftTxt = (v) => (v < 0 ? `<b class="bad">short ${M(-v)}</b>` : `<b>${M(v)}</b>`);
  const billLine = (ctx, b) => `<li>${b.paid ? "✅ " : b.dueDn < ctx.today && !b.perCheck ? "⚠️ " : ""}${esc(b.name)}: ${M(b.amount)} · ${b.perCheck ? `paycheck ${md(b.dueDn)}` : `due ${fd(b.dueDn)}`}${b.paid ? " (paid)" : paidBtn(b)}</li>`;
  // "How much are my bills?": what's still to pay, what's coming in, what's left.
  function billsOverview(ctx, r, future) {
    const mon = T.MONTHS_LONG[r.m - 1];
    const un = r.bills.filter((x) => !x.paid);
    // 12.17: Simple mode has no paychecks: just what's still to pay.
    if (ctx.simple) return A(`<b>${mon}: ${M(r.owe)} still to pay</b> (${plural(un.length, "bill")}${r.paidTotal ? `, ${M(r.paidTotal)} already paid` : ""}).`, `<ul>${r.bills.map((b) => billLine(ctx, b)).join("")}</ul>Monthly total: ${M(r.total)}.`, { actions: [OPEN_BILLS], chips: ["What's due this week?"] });
    let h = `<b>${mon}: ${M(r.owe)} still to pay</b> (${plural(un.length, "bill")}${r.paidTotal ? `, ${M(r.paidTotal)} already paid` : ""}).<br>Paychecks ${future ? "in" : "still coming in"} ${mon}: about ${M(r.coming)}.<br>Left over: ${leftTxt(r.leftAhead)}.`;
    const nowOwe = r.early.filter((x) => !x.paid);
    if (!future && nowOwe.length) h += `<br>Due before your next paycheck: <b>${M(r.earlyOwe)}</b> (${nowOwe.map((x) => esc(x.name)).join(", ")}), from the money you have now.`;
    const short = r.ahead.filter((g) => !g.prior && g.left < 0);
    if (short.length) h += `<br>⚠️ The ${short.map((g) => md(g.payDn)).join(" and ")} paycheck${short.length > 1 ? "s don't" : " doesn't"} cover the bills due before the next one.`;
    const d = `<ul>${r.bills.map((b) => billLine(ctx, b)).join("")}</ul>Monthly total: ${M(r.total)}. Paychecks are estimates.`;
    return A(h, d, { actions: [OPEN_BILLS], chips: [r.leftAhead < 0 ? "Do I need to pick up a shift?" : "Am I fine to call off a shift?", "How much do I need before payday?"] });
  }

  // "What bills do I have?"
  function listBills(ctx) {
    const S = ctx.S, r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
    const bills = T.billOrder(S.bills, ctx.today).filter((b) => b.name || +b.amount);
    const monthly = bills.reduce((a, b) => a + perMonth(b), 0);
    const rows = bills.map((b) => {
      const row = billRow(ctx, b);
      const st = !row ? "" : row.paid ? " ✅ paid" : row.dueDn < ctx.today && !row.perCheck ? " ⚠️ past due" : "";
      return `<li><b>${esc(b.name || "Bill")}</b>: ${+b.amount > 0 ? M(+b.amount) : "no set amount,"} ${billWhen(ctx, b)}${b.autopay ? " · autopay" : ""}${st}${b.remind != null ? " 🔔" : ""}${T.hasBalance(b) ? (() => { const x = T.billBalance(b, ctx.S, ctx.today); return x.done ? " · 🎉 paid off" : ` · 💳 ${M(x.left)} left`; })() : ""}</li>`;
    });
    return R(`You have <b>${plural(bills.length, "bill")}</b>, about <b>${M(monthly)}</b> a month (${M(monthly * 12)} a year):<ul>${rows.join("")}</ul>`, { actions: [OPEN_BILLS], chips: ["How much do I need?", `What bills are unpaid?`] });
  }

  // "How much do I need?" — before payday, for the month, or for one bill; and whether a shift is needed.
  function howMuchNeed(ctx, t, b, cash) {
    const S = ctx.S, r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
    const nextPay = T.paychecksInRange(ctx.today + 1, ctx.today + 30, S, ctx.DAYS, ctx.today)[0];
    if (b) {
      const row = billRow(ctx, b);
      if (!row) return billInfo(ctx, b);
      if (row.paid) return R(`${esc(b.name)} is already paid this month ✅. The next one is ${M(+b.amount || 0)}.`, { chips: ["How much do I need?"] });
      const g = r.ahead.find((x) => x.bills.some((y) => y.payKey === row.payKey));
      let h = `You need <b>${M(row.amount)}</b> for ${esc(b.name)}, ${row.undated ? "any time this month (it has no set date)" : row.perCheck ? `from your ${md(row.dueDn)} paycheck` : `due ${fd(row.dueDn)}`}.`;
      if (ctx.simple) { /* no paychecks in Simple mode */ }
      else if (g && !g.prior) h += g.left >= 0 ? ` Your ${md(g.payDn)} check (about ${M(g.deposit)}) covers it, with ${M(g.left)} left after its bills.` : ` Your ${md(g.payDn)} check (about ${M(g.deposit)}) comes up <b>${M(-g.left)}</b> short for everything due before the next one.`;
      else h += ` Your next paycheck comes after that, so pay it from the money you have now.`;
      return R(h, { chips: [`I paid ${b.name}`, `Remind me about ${b.name}`] });
    }
    const beforePay = /\b(before|until|till|til|by) (my |the )?(next )?(pay ?day|pay ?check|friday|i get paid)\b|\bright now\b|\bthis week\b/.test(t);
    const rows = r.bills.concat(monthOf(ctx, nextMonthFirst(ctx.today)).bills).filter((x) => !x.paid && x.dueDn >= r.first && (!nextPay || x.dueDn < nextPay.payDn));
    const now = rows.reduce((a, x) => a + x.amount, 0);
    let h = nextPay ? `Before your next paycheck (${fd(nextPay.payDn)}) you need <b>${M(now)}</b>${rows.length ? ` for ${Array.from(new Set(rows.map((x) => x.name))).map(esc).join(", ")}` : ""}.` : "";
    if (cash != null && nextPay) h += cash >= now ? ` With ${M(cash)} you're covered, ${M(cash - now)} left.` : ` With ${M(cash)} you need <b>${M(now - cash)}</b> more.`;
    if (!beforePay) {
      h += `${h ? "<br>" : ""}For the rest of ${mon} you need <b>${M(r.owe)}</b> in bills, and about ${M(r.coming)} in paychecks is still coming. `;
      const left = (cash != null ? cash : 0) + r.leftAhead;
      if (left >= 0) h += cash != null ? `You'd end ${mon} with about ${leftTxt(left)}. 👍 No extra shift needed.` : `That leaves ${leftTxt(r.leftAhead)}, so your paychecks cover it. 👍`;
      else {
        const sh = shiftsToCover(ctx, -left);
        h += `You'd be ${leftTxt(left)}${cash == null ? " (not counting money you already have)" : ""}.${sh ? ` Picking up <b>${plural(sh.n, "extra shift")}</b> (about ${M(sh.each)} each) would cover it.` : ""}`;
      }
    }
    return R(h, { chips: cash == null ? ["I have $500", "Do I need to pick up a shift?"] : ["Do I need to pick up a shift?", "What bills are unpaid?"], actions: [OPEN_BILLS], memo: cash != null ? { topic: "cash", cash } : undefined });
  }

  function editBill(ctx, b, p, t) {
    const ch = {};
    const both = p.amount != null && p.due && !/\$|dollars|bucks/.test(t) && /\b(move|due)\b/.test(t);
    if (p.amount != null && !both && !(p.date != null && !/\$|dollars|bucks|costs?|now|went|raise|lower|increase|decrease/.test(t))) ch.amount = p.amount;
    if (p.freq) ch.freq = p.freq;
    if (p.freq === "custom") Object.assign(ch, { every: p.every, unit: p.unit });
    const fq = ch.freq || b.freq || "month";
    if (p.due) { ch.due = p.due; if (!p.freq && (b.freq === "check")) ch.freq = "month"; }
    if (p.due2) ch.due2 = p.due2;
    if (fq === "twice" && !p.due2 && !b.due2) ch.due2 = (+(ch.due || b.due) || 1) <= 15 ? (+(ch.due || b.due) || 1) + 14 : (+(ch.due || b.due) || 1) - 14;
    if (DATE_FREQS.indexOf(fq) >= 0) {
      const st = p.date != null ? p.date : p.due ? nextDay(ctx, p.due) : !b.start || p.freq ? T.billNext(Object.assign({}, b, { freq: "month" }), ctx.today, ctx.S) : null;
      if (st != null) ch.start = T.dstr(st);
    }
    if (p.autopay != null) ch.autopay = p.autopay;
    if (p.balance != null) Object.assign(ch, T.balanceToSet(b, p.balance, ctx.S, ctx.today));
    ["balType", "balEnd", "limit"].forEach((k) => { if (p[k] != null) ch[k] = p[k]; });
    if (p.pastDue && /\brent\b/i.test(b.name || "")) ch.balType = "rent";
    if (ch.amount != null && p.balance != null && +ch.amount === +p.balance) delete ch.amount;
    if (ch.amount != null && +ch.amount === +b.amount) delete ch.amount;
    if (ch.due != null && +ch.due === +b.due && !ch.freq && (b.freq || "month") === "month") delete ch.due;
    if (!Object.keys(ch).length) return billInfo(ctx, b);
    const nb = Object.assign({}, b, ch);
    const parts = [];
    if (ch.amount != null) parts.push(`${M(+b.amount || 0)} → <b>${M(ch.amount)}</b>`);
    if (ch.freq || ch.due || ch.due2 || ch.start) parts.push(`due <b>${billWhen(ctx, nb)}</b>`);
    if (ch.autopay != null) parts.push(ch.autopay ? "<b>on autopay</b> (counts as paid on the due date)" : "autopay <b>off</b>");
    if (ch.balance != null) parts.push(T.balTypeOf(Object.assign({}, b, ch)) === "rent" || p.pastDue ? `<b>${M(p.balance)}</b> past due` : `<b>${M(p.balance)}</b> left to pay off`);
    if (ch.balEnd) parts.push(`last payment <b>${md(T.dnum(ch.balEnd))}</b>`);
    if (ch.balType === "open") parts.push("<b>no set payoff date</b>");
    if (ch.balType === "rent" && ch.balance == null) parts.push("<b>past-due rent</b>");
    if (p.pastDue && ch.balType !== "rent" && T.balTypeOf(nb) !== "rent" && ch.balance != null) parts[parts.length - 1] = `<b>${M(p.balance)}</b> past due`;
    if (ch.limit != null) parts.push(`credit limit <b>${M(ch.limit)}</b>`);
    return R(`Updated <b>${esc(b.name)}</b>: ${parts.join(", ")}.${T.hasBalance(nb) && (ch.balance != null || ch.amount != null || ch.balType || ch.balEnd || ch.limit != null) ? `<br>${balanceLine(ctx, nb, ctx.S)}` : !T.hasBalance(nb) && (ch.balType || ch.balEnd || ch.limit != null) ? `<br>Tell me what's left on it, like “${esc(b.name)} balance is $2,500”, and I'll track it.` : ""}${b.shared ? ` It's shared with ${esc(sharedWith(ctx, b))}, so they'll see the change too.` : ""}`, { apply: (st) => { st.S.bills = (st.S.bills || []).map((x) => (x.id === b.id ? Object.assign({}, x, ch) : x)); }, chips: ["Undo", "What are my bills?"], actions: [OPEN_BILLS], memo: {} });
  }
  function billInfo(ctx, b) {
    const row = billRow(ctx, b);
    if (!row) return R(`<b>${esc(b.name)}</b> doesn't have an amount yet. Say “${esc(b.name)} is $50 due the 10th”.`, { actions: [OPEN_BILLS] });
    const r = monthOf(ctx, row.dueDn);
    const g = r.groups.find((x) => x.bills.some((y) => y.payKey === row.payKey));
    const mono = (b.freq || "month") === "month";
    let h = `<b>${esc(b.name)}</b> is ${row.noAmt ? "an amount you haven't set," : M(row.base)} ${billWhen(ctx, b)}${mono && !row.undated ? ` (this month: ${fd(row.dueDn)})` : ""}${b.autopay && !row.undated ? ", on autopay" : ""}.`;
    const which = mono ? "This month's" : `The ${md(row.dueDn)} one`;
    h += row.paid ? ` ${which} is paid${row.autopay && !row.late ? " (autopay)" : row.late ? " (late)" : ""}. ✅` : row.dueDn < ctx.today ? ` ⚠️ ${which} isn't marked paid yet.` : ` ${which} isn't paid yet.`;
    let d = row.undated ? "It has no set date: pay it any time this month." : ctx.simple ? "" : g ? `It's paid from your ${fd(g.payDn)} paycheck.` : "No paycheck lands before it's due this month.";
    if (row.fee) d += `<br>Late fee this month: ${M(row.fee)}.`;
    d += row.remind != null && !row.undated ? `<br>🔔 Reminder: ${row.remind === 0 ? "on the day it's due" : `${plural(row.remind, "day")} before`}.` : "";
    if (row.paid && b.freq !== "check" && b.freq !== "once") {
      const nx = T.billNext(b, Math.max(ctx.today, row.dueDn) + 1, ctx.S);
      if (nx != null) d += `<br>Next one is due ${fd(nx)}.`;
    }
    if (T.hasBalance(b)) h += `<br>${balanceLine(ctx, b, ctx.S)}`;
    const pm = perMonth(b);
    if (b.freq && b.freq !== "month" && b.freq !== "once") d += `<br>That's about ${M(pm)} a month, ${M(pm * 12)} a year.`;
    const chips = row.paid ? [`Remind me about ${b.name}`, "What bills are unpaid?"] : [`I paid ${b.name}`, `Remind me about ${b.name}`];
    return A(h, d, { chips, actions: [OPEN_BILLS], memo: { topic: "bill", id: b.id, name: b.name } });
  }

  // "I have $500": what's due before the next paycheck and by the end of the month.
  function cashCheck(ctx, cash) {
    const S = ctx.S;
    if (!(S.bills || []).some((b) => +b.amount > 0)) return R(`Got it, ${M(cash)}. Add your bills and I can tell you how far that goes: say “add rent $900 due the 1st”.`, { apply: (st) => { st.S.cash = { amount: cash, asOf: T.dstr(ctx.today) }; }, actions: [OPEN_BILLS], memo: { topic: "cash", cash } });
    if (!(+S.pay.base > 0)) return needRate();
    const r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
    const nextM = monthOf(ctx, nextMonthFirst(ctx.today));
    const pcs = T.paychecksInRange(ctx.today + 1, ctx.today + 30, S, ctx.DAYS, ctx.today);
    const nextPay = pcs[0];
    const live = (b) => !b.paid;
    const rows = r.bills.concat(nextM.bills).filter((b) => live(b) && b.dueDn >= r.first);
    const before = nextPay ? rows.filter((b) => b.dueDn < nextPay.payDn) : [];
    const needNow = before.reduce((a, b) => a + b.amount, 0);
    const restMonth = r.bills.filter(live);
    const owe = restMonth.reduce((a, b) => a + b.amount, 0);
    const coming = r.coming;
    const end = cash + coming - owe;
    const lt = (v) => (v < 0 ? `<b class="bad">short ${M(-v)}</b>` : `<b>${M(v)}</b>`);
    let h;
    if (nextPay) h = needNow ? `Before your next paycheck (${fd(nextPay.payDn)}) you have <b>${M(needNow)}</b> in bills due. With ${M(cash)} you'd be ${cash - needNow >= 0 ? `fine, with <b>${M(cash - needNow)}</b> left` : `${lt(cash - needNow)}: you need <b>${M(needNow - cash)}</b> more`}.` : `Nothing is due before your next paycheck (${fd(nextPay.payDn)}), so your ${M(cash)} is free until then.`;
    else h = `With ${M(cash)}:`;
    h += `<br>By the end of ${mon}: ${M(cash)} + ${M(coming)} in paychecks − ${M(owe)} unpaid bills = ${lt(end)}.`;
    const d = before.length ? `Due before ${md(nextPay.payDn)}:<ul>${unpaidList(before)}</ul>` : "";
    return A(h, d + `I'll remember ${M(cash)} until payday, and take bills out of it as you mark them paid. Take-home is an estimate.`, { apply: (st) => { st.S.cash = { amount: cash, asOf: T.dstr(ctx.today) }; },
      chips: end < 0 || cash < needNow ? ["Do I need to pick up a shift?", "How much can I spend?"] : ["How much can I spend?", "Am I fine to call off a shift?"], memo: { topic: "cash", cash } });
  }

  // Upcoming paychecks (next ~6 months) with what's left of each after the bills it pays.
  function checksAhead(ctx, until) {
    const out = [];
    let p = T.parts(ctx.today);
    for (let i = 0; i < 8; i++) {
      const r = T.billsMonth(p.y, p.m, ctx.S, ctx.DAYS, ctx.today, ctx.anytime || {});
      r.ahead.filter((g) => !g.prior && g.payDn >= ctx.today && (until == null || g.payDn <= until)).forEach((g) => { if (!out.some((x) => x.payDn === g.payDn)) out.push({ payDn: g.payDn, deposit: g.deposit, left: g.left, n: g.bills.length }); });
      p = p.m === 12 ? { y: p.y + 1, m: 1 } : { y: p.y, m: p.m + 1 };
    }
    return out.sort((a, b) => a.payDn - b.payDn);
  }
  // "How much can I spend?": money on hand minus bills before payday, spread over the days until then.
  function safeSpend(ctx, t) {
    const S = ctx.S;
    const cash = cashOf(ctx);
    const want = /\bcan i spend\b/.exec(t) && /\$\s?(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\b/.exec(t.replace(/^.*?\bspend\b/, ""));
    const amt = want ? +(want[1] || want[2]) : null;
    const nextPay = T.paychecksInRange(ctx.today + 1, ctx.today + 30, S, ctx.DAYS, ctx.today)[0];
    const r = monthOf(ctx, ctx.today), nm = monthOf(ctx, nextMonthFirst(ctx.today));
    const before = nextPay ? r.bills.concat(nm.bills).filter((b) => !b.paid && b.dueDn >= r.first && b.dueDn < nextPay.payDn) : [];
    const owe = before.reduce((a, b) => a + b.amount, 0);
    const days = nextPay ? Math.max(1, nextPay.payDn - ctx.today) : 7;
    if (cash == null) {
      const g = checksAhead(ctx)[0];
      let h = `Tell me how much you have right now (like “I have $400”) and I'll work out exactly what's safe to spend until payday.`;
      if (g) h += `<br>Your ${fd(g.payDn)} paycheck (about ${M(g.deposit)}) ${g.n ? `has ${leftTxt(g.left)} free after the bills it pays` : "has no bills coming out of it"}${g.left > 0 ? `, about ${M(g.left / 7)} a day for the week after` : ""}.`;
      return R(h, { chips: ["I have $300", "What's my next bill?"] });
    }
    const free = cash - owe;
    let h;
    if (free <= 0) h = `With ${M(cash)} and ${M(owe)} in bills due before payday (${fd(nextPay.payDn)}), there's <b>nothing safe to spend</b> right now: you're ${leftTxt(free)}.`;
    else h = `Safe to spend until payday (${nextPay ? fd(nextPay.payDn) : "next week"}): <b>${M(free)}</b>, about <b>${M(free / days)} a day</b> for ${plural(days, "day")}.`;
    if (amt != null) h = (amt <= free ? `✅ Yes: spending ${M(amt)} still leaves ${M(free - amt)} after the bills due before payday.` : `❌ I wouldn't: spending ${M(amt)} would leave you ${leftTxt(free - amt)} for the bills due before payday.`) + `<br>${h}`;
    const d = `${M(cash)} on hand${before.length ? ` − ${M(owe)} for ${Array.from(new Set(before.map((b) => b.name))).map(esc).join(", ")}` : ""}.${T.cashNow(S, ctx.today) ? ` (From what you told me on ${md(T.cashNow(S, ctx.today).asOf)}, minus bills marked paid since.)` : ""}`;
    return A(h, d, { chips: ["What's my next bill?", "Do I need to pick up a shift?"] });
  }
  // "I want to save $1000 by March": how much from each paycheck, and whether your bills leave room.
  function saveGoal(ctx, t, dates) {
    const S = ctx.S;
    const m = /\$\s?(\d+(?:\.\d{1,2})?)\s*(k|grand)?|\b(\d+(?:\.\d{1,2})?)\s*(k|grand|dollars|bucks)\b|\b(\d{2,}(?:\.\d{1,2})?)\b/.exec(t.replace(/\b(19|20)\d\d\b/g, ""));
    if (!m) return null;
    const amt = (+(m[1] || m[3] || m[5])) * (/k|grand/.test(m[2] || m[4] || "") ? 1000 : 1);
    if (!(amt > 0)) return null;
    let by = dates.length ? dates[dates.length - 1] : null;
    const mm = /\b(?:by|before|until|till|in)\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/.exec(t);
    if (mm && !/\d/.test(t.slice(mm.index, mm.index + mm[0].length + 4).replace(mm[0], ""))) {
      const idx = T.MONTHS_LONG.findIndex((x) => x.toLowerCase().startsWith(mm[1].slice(0, 3)));
      const p = T.parts(ctx.today); let y = p.y; if (idx + 1 <= p.m) y++;
      by = /\bin\s/.test(mm[0]) ? T.fromYMD(y, idx + 1, T.daysInMonth(y, idx + 1)) : T.fromYMD(y, idx + 1, 1) - 1;
    }
    if (/\bnext month\b/.test(t)) { const f = nextMonthFirst(ctx.today), p = T.parts(f); by = f + T.daysInMonth(p.y, p.m) - 1; }
    const checks = checksAhead(ctx, by);
    if (!checks.length) return R(`There's no paycheck before ${by != null ? fd(by) : "then"}, so you'd need to save it from what you have now.`);
    if (by != null) {
      const per = amt / checks.length;
      const free = checks.reduce((a, g) => a + Math.max(0, g.left), 0);
      const tight = checks.filter((g) => g.left < per);
      let h = `To save <b>${M(amt)}</b> by ${fd(by)}, put aside about <b>${M(per)}</b> from each of your ${plural(checks.length, "paycheck")}.`;
      if (free >= amt) h += tight.length ? `<br>⚠️ Doable overall (about ${M(free)} free after bills), but ${tight.length === 1 ? "one check is" : `${tight.length} checks are`} tight: ${tight.slice(0, 3).map((g) => `${md(g.payDn)} has ${leftTxt(g.left)} free`).join(", ")}. Save more from the bigger ones.` : `<br>✅ Your bills leave room: about ${M(free)} free after bills over those checks, ${M(free - amt)} after saving.`;
      else {
        const gap = amt - free;
        const pr = scenarioPeriod("rest of the month", ctx, []);
        const one = runScenario(ctx, { kind: "shifts", n: 1 }, pr);
        const each = one.added.length ? one.dNet : 0;
        h += `<br>❌ After bills you'd only have about ${M(free)} free by then, ${M(gap)} short.${each > 0 ? ` About <b>${plural(Math.ceil(gap / each), "extra shift")}</b> (≈${M(each)} each) would close the gap.` : ""}`;
      }
      return A(h, `<ul>${checks.map((g) => `<li>${md(g.payDn)}: ≈${M(g.deposit)}, ${leftTxt(g.left)} after bills</li>`).join("")}</ul>Paychecks are estimates.`, { chips: ["How much can I spend?", "What are my bills?"] });
    }
    let sum = 0, n = 0;
    for (const g of checks) { n++; sum += Math.max(0, g.left); if (sum >= amt) return A(`Saving everything left after bills, you'd have <b>${M(amt)}</b> by <b>${fd(g.payDn)}</b> (${plural(n, "paycheck")}).`, `Saving half of what's left would take about twice as long. Tell me a date (“save $${amt} by March”) and I'll split it per paycheck.`, { chips: [`Save $${Math.round(amt)} by ${T.MONTHS[T.parts(T.addMonths(ctx.today, 3)).m - 1]}`, "How much can I spend?"] }); }
    return R(`After bills there isn't enough left over to save ${M(amt)} in the next few months (about ${M(sum)} free).`, { chips: ["Do I need to pick up a shift?"] });
  }

  // Extra shifts needed to cover the bills (or not).
  function needShift(ctx, cash) {
    const r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
    let left, how;
    if (cash != null) {
      const coming = r.groups.filter((g) => !g.prior && g.payDn > ctx.today).reduce((a, g) => a + g.deposit, 0);
      const owe = r.owe;
      left = cash + coming - owe;
      how = `${M(cash)} on hand + ${M(coming)} in paychecks − ${M(owe)} unpaid bills`;
    } else {
      left = r.leftAhead;
      how = `${M(r.coming)} in paychecks still coming in ${mon} − ${M(r.owe)} in bills still to pay`;
    }
    const tight = r.ahead.filter((g) => !g.prior && g.left < 0);
    if (left >= 0) {
      let h = `👍 You're fine: no extra shift needed. After ${mon}'s bills you'd have about <b>${M(left)}</b> left.`;
      if (tight.length) h += `<br>⚠️ Timing: your ${tight.map((g) => md(g.payDn)).join(" and ")} check${tight.length > 1 ? "s" : ""} won't cover the bills due before the next one (short ${M(-tight[0].left)}), so keep some money aside.`;
      return A(h, `${how}.${cash == null ? " Tell me how much you have now (“I have $400”) for a closer answer." : ""}`, { chips: ["Am I fine to call off a shift?", "What bills are unpaid?"] });
    }
    const short = -left;
    const sh = shiftsToCover(ctx, short);
    if (sh) {
      const n = sh.n;
      return A(`You're about <b>${M(short)}</b> short for ${mon}. Picking up <b>${plural(n, "extra shift")}</b> should cover it (about ${M(sh.each)} take-home each).`,
        `${how} = −${M(short)}.${cash == null ? " This doesn't count money you already have; tell me (“I have $400”) for a closer answer." : ""}<br>Shifts I'd use: ${sh.days.join(", ")}.<br>Shifts late in the month are paid the next Friday, so some of that money can land in ${T.MONTHS_LONG[r.m % 12]}.`,
        { chips: [`If I pick up ${n} shift${n > 1 ? "s" : ""} this month?`, "What bills are unpaid?"] });
    }
    return A(`You're about <b>${M(short)}</b> short for ${mon}, more than I can fill with extra shifts this month.`, `${how}.<br>Look at moving a bill's due date, or picking up shifts early next month.`, { chips: ["What bills are unpaid?"], actions: [OPEN_BILLS] });
  }

  // "Am I fine to call off Friday?" / "How many shifts can I call off?"
  function callOffCheck(ctx, t, dates) {
    const S = ctx.S;
    const full = T.roundUpBlock(T.scheduledWorkMin(S), S.accrual.uptBlock);
    const b = balNow(ctx);
    if (/\b(any|how many|shifts)\b/.test(t) && !dates.length) {
      const r = monthOf(ctx, ctx.today), mon = T.MONTHS_LONG[r.m - 1];
      const dn = nextShiftFrom(ctx, ctx.today + 1);
      if (dn == null) return R("I don't see an upcoming shift.");
      const tmp = Object.assign({}, ctx.DAYS); tmp[T.dstr(dn)] = { type: "upt" };
      const ws = T.weekStartOf(dn, S.payroll.weekStart);
      const cost = T.paycheck(ws, S, ctx.DAYS, ctx.today).ded.net - T.paycheck(ws, S, tmp, ctx.today).ded.net;
      const byMoney = cost > 0 ? Math.max(0, Math.floor(r.leftAhead / cost)) : 0;
      const byUpt = Math.floor(b.upt / full);
      if (r.leftAhead < 0) return A(`I wouldn't call off right now: the ${mon} bills still to pay are already about <b>${M(-r.leftAhead)}</b> more than the paychecks still coming.`, `Each shift you call off costs about ${M(cost)} take-home. Using PTO instead keeps you paid (Flexible ${D(b.flex)}, Standard ${D(b.standard)}).`, { chips: ["Do I need to pick up a shift?"] });
      return A(`Money-wise you could call off about <b>${plural(byMoney, "shift")}</b> in ${mon} and still cover your bills (each costs about ${M(cost)} take-home).`,
        `After the bills still to pay you'd have about ${M(r.leftAhead)} left this month.<br>Your UPT covers ${plural(byUpt, "full shift")} (${D(b.upt)}). PTO is paid, so calling off with PTO doesn't cost you money (Flexible ${D(b.flex)}, Standard ${D(b.standard)}).`,
        { chips: [`Am I fine to call off ${md(dn)}?`, "What bills are unpaid?"] });
    }
    const dn = dates.length ? dates[0] : nextShiftFrom(ctx, ctx.today);
    if (dn == null) return R("I don't see an upcoming shift.");
    const p = T.dayPlan(dn, S, ctx.DAYS);
    if (!p.working) return R(`You're not working ${fd(dn)}, so there's nothing to call off.`);
    const tmp = Object.assign({}, ctx.DAYS); tmp[T.dstr(dn)] = { type: "upt" };
    const ws = T.weekStartOf(dn, S.payroll.weekStart);
    const a0 = T.paycheck(ws, S, ctx.DAYS, ctx.today), a1 = T.paycheck(ws, S, tmp, ctx.today);
    const cost = a0.ded.net - a1.ded.net;
    const pp = T.parts(a1.payDn);
    const m1 = T.billsMonth(pp.y, pp.m, S, tmp, ctx.today, ctx.anytime || {});
    const g = m1.groups.find((x) => x.payDn === a1.payDn);
    const mon = T.MONTHS_LONG[pp.m - 1];
    const need = T.dayPlan(dn, S, tmp).upt;
    const uptNote = b.upt >= need ? `You have enough UPT (${D(b.upt)}; it takes ${D(need)}).` : `You only have ${D(b.upt)} of UPT (it takes ${D(need)}), so you'd need PTO for part of it. PTO is paid, so that would cost less.`;
    let h;
    const ml = m1.leftAhead;
    if (ml >= 0 && (!g || g.left >= 0)) h = `✅ Money-wise you're fine to call off <b>${fd(dn)}</b>. It costs about <b>${M(cost)}</b> from your ${md(a1.payDn)} check, and you'd still have about <b>${M(ml)}</b> left after ${mon}'s bills.`;
    else if (ml >= 0) h = `⚠️ You can, but it's tight: calling off ${fd(dn)} costs about ${M(cost)}, and your ${md(a1.payDn)} check would be <b>${M(-g.left)}</b> short for the bills due before the next one. ${mon} overall still works out (${M(ml)} left).`;
    else h = `❌ I wouldn't: calling off ${fd(dn)} costs about ${M(cost)}, and the ${mon} bills still to pay would be <b>${M(-ml)}</b> more than your paychecks.`;
    return A(h, `${uptNote}${p.holiday ? `<br>It's ${p.holiday}: you keep Holiday Pay but lose the premium.` : ""}`, { chips: [`Do I have enough time to call off ${md(dn)}?`, "Do I need to pick up a shift?"], memo: { topic: "off", dn } });
  }

  /* ---------- a stretch of days off: "I want a 6 day weekend" ---------- */
  const NUMW2 = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16 };
  function stretchAsk(t) {
    // "max 5 days in a row", "no more than 6 days in a row" is the work-days limit, not time off.
    if (/\b(max(imum)?|limit|no more than|at most|up to)\b.*\bin a row\b/.test(t) && !/\boff\b/.test(t)) return null;
    let m = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)[ -]?days?[ -]?(weekend|off|vacation|break|in a row|stretch|trip|holiday)\b/.exec(t);
    if (m) return { n: +m[1] || NUMW2[m[1]] };
    m = /\b(a|one|two|three|\d) weeks? (off|vacation|break|of vacation)\b|\b(a|one|two|three|\d)[ -]week (vacation|break)\b/.exec(t);
    if (m) { const w = m[1] || m[3]; return { n: 7 * (w === "a" ? 1 : +w || NUMW2[w]) }; }
    if (/\blong(er)? weekend\b/.test(t)) return { n: 0, long: true };
    if (/\bi (want|need|would like|'d like)\b.*\b(time off|a vacation|a break|some days off|days off)\b|\b(plan|find|give) me (some )?(time off|a vacation|a break|days off)\b/.test(t) && !/\b(on|for|this|next) (mon|tue|wed|thu|fri|sat|sun)/.test(t)) return { n: -1 };
    return null;
  }
  const MONTH_RE = /\b(?:in|during|for|this|next)\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/;
  function stretch(ctx, n, t, prev) {
    const S = ctx.S;
    // Your longest run of days off on a normal week.
    let nat = 0;
    for (let s0 = 0; s0 < 7; s0++) { let k = 0; while (k < 7 && !S.schedule.days[(s0 + k) % 7]) k++; nat = Math.max(nat, k); }
    if (n === -1) return R("Sure! How many days in a row do you want off?", { chips: [`${nat + 1}-day weekend`, `${nat + 3}-day weekend`, "A week off"], chipsMax: 3 });
    if (n === 0) n = nat + 1;
    if (!(n >= 2 && n <= 21)) return R("I can plan 2 to 21 days in a row. Try “I want a 6 day weekend”.");
    let from = ctx.today + 1, to = ctx.today + 120, label = "";
    const mm = MONTH_RE.exec(t);
    if (mm) {
      const idx = T.MONTHS_LONG.findIndex((x) => x.toLowerCase().startsWith(mm[1].slice(0, 3)));
      const p = T.parts(ctx.today);
      let y = p.y; if (idx + 1 < p.m) y++;
      const f = T.fromYMD(y, idx + 1, 1);
      from = Math.max(from, f); to = f + T.daysInMonth(y, idx + 1) - n;
      label = ` in ${T.MONTHS_LONG[idx]}`;
    } else if (/\bnext month\b/.test(t)) {
      const f = nextMonthFirst(ctx.today), p = T.parts(f);
      from = f; to = f + T.daysInMonth(p.y, p.m) - n; label = ` in ${T.MONTHS_LONG[p.m - 1]}`;
    }
    if (prev && prev.from) { from = prev.from; to = prev.to; label = prev.label || ""; }
    const skip = (prev && prev.skip) || [];
    const cands = [];
    for (let s0 = from; s0 <= to; s0++) {
      if (skip.some((x) => Math.abs(x - s0) < n)) continue;
      const work = []; let need = 0;
      for (let d = s0; d < s0 + n; d++) { const p = T.dayPlan(d, S, ctx.DAYS); if (p.working) { work.push(d); need += p.worked.total; } }
      // Skip windows that just slide inside days you already have off.
      if (!T.dayPlan(s0 - 1, S, ctx.DAYS).working && s0 > from && work.length && !T.dayPlan(s0, S, ctx.DAYS).working && T.dayPlan(s0 + n, S, ctx.DAYS).working === false) continue;
      cands.push({ s: s0, work, need });
    }
    if (!cands.length) return R(`I couldn't find another ${n}-day stretch${label}.`, { chips: ["I want a week off"] });
    cands.sort((a, b2) => a.work.length - b2.work.length || a.need - b2.need || a.s - b2.s);
    let pick = null;
    for (const c of cands.slice(0, 60)) {
      if (!c.work.length) { pick = c; break; }
      const first = c.work[0];
      let bal = balNow(ctx);
      if (first > ctx.today) { const e = T.projectRange(ctx.today, first - 1, S, ctx.DAYS, ctx.today).endBal; if (e) bal = { upt: e.upt, flex: e.flex, standard: e.std }; }
      const usable = Math.floor(bal.upt / S.accrual.uptBlock) * S.accrual.uptBlock + bal.flex + bal.standard;
      if (usable >= c.need) { pick = c; break; }
    }
    const enough = !!pick;
    if (!pick) pick = cands[0];
    const e = pick.s + n - 1;
    const memo = { topic: "stretch", n, from, to, label, skip: skip.concat([pick.s]) };
    const span = `<b>${fd(pick.s)} – ${fd(e)}</b>`;
    if (!pick.work.length) return R(`🏖️ Good news: ${span} is already ${n} days off in a row. No time off needed!`, { chips: ["Another option?"], memo });
    const dayList = pick.work.map((d) => T.WEEKDAYS[T.weekday(d)]).join(", ");
    const head = `🏖️ Best ${n}-day stretch${label}: ${span}. You'd only take off <b>${dayList}</b> (${plural(pick.work.length, "shift")}).${enough ? "" : " ⚠️ You won't have quite enough time off saved by then."}`;
    const r = timeOff(ctx, pick.work, t.replace(/\bdays? off\b|\bweekend\b/g, ""), false);
    const chips = (r.chips || []).filter((c) => /^Book/.test(c)).concat(["Another option?"]);
    let money = "";
    // Unpaid time (UPT) lowers a paycheck: check it against your bills.
    if (r.lostPay > 1 && (S.bills || []).some((x) => +x.amount > 0) && +S.pay.base > 0) {
      const ws0 = T.weekStartOf(pick.work[0], S.payroll.weekStart), pc0 = T.paycheck(ws0, S, ctx.DAYS, ctx.today);
      const net = r.lostPay * (pc0.week.gross > 0 ? pc0.ded.net / pc0.week.gross : 0.75); // take-home share of each dollar
      const p = T.parts(T.paydayFor(ws0, S));
      const mb = T.billsMonth(p.y, p.m, S, ctx.DAYS, ctx.today, ctx.anytime || {});
      const left = mb.leftAhead - net;
      money = `<br>💵 You'd lose about ${M(net)} take-home. ${left >= 0 ? `Your ${T.MONTHS_LONG[p.m - 1]} bills are still covered (about ${M(left)} left).` : `That would leave your ${T.MONTHS_LONG[p.m - 1]} bills <b>${M(-left)} short</b>; using PTO instead keeps you paid.`}`;
    }
    return R(`${head}${money}<br>${r.html}`, { chips, memo });
  }

  function smart(ctx, t, dates, times) {
    const S = ctx.S;
    const hol = holidayDates(t, ctx);
    const dts = dates.length ? dates : hol ? [hol.dn] : [];

    // Small talk.
    if (/\b(tell me a joke|joke|make me laugh|something funny)\b/.test(t)) {
      ctx.memo.joke = ((ctx.memo.joke || 0) + 1) % JOKES.length;
      return R(JOKES[ctx.memo.joke], { chips: ["Another joke", "Next paycheck?"], memo: Object.assign({}, ctx.memo, { topic: "joke" }) });
    }
    if (/^another( one)?\b/.test(t) && ctx.memo.topic === "joke") return smart(ctx, "joke", [], []);
    if (/\b(you'?re|you are) (awesome|great|the best|smart|cool|amazing)|\b(love|like) you\b|good (job|bot)\b/.test(t)) return R("Aw, thanks! 😊 I'm here whenever you need me.", { chips: ["Next paycheck?", "Earliest I can leave?"] });
    if (/\b(i'?m|im|so) (tired|exhausted|sleepy)\b/.test(t)) {
      const n = nextShiftFrom(ctx, ctx.today);
      return R(`Get some rest! 😴${n != null ? ` Your next shift is ${fd(n)} at ${C(T.parseTime(S.schedule.start))}.` : ""}`, { chips: ["Earliest I can leave?", "When is my next day off?"] });
    }

    // Do things on the page: "open my calendar", "go to settings", "show me Dec 24".
    const nav = /^(?:can you |please )?(?:open|go to|take me to|show(?: me)?|pull up|bring up|switch to)\s+(?:the\s+|my\s+)?([a-z ]+?)(?:\s+(?:tab|page|screen))?\s*[?.!]*$/.exec(t);
    if (nav && !dts.length && TAB_NAMES[nav[1].trim()]) {
      const go = TAB_NAMES[nav[1].trim()];
      return R(`Opening ${TAB_LABEL[go]} for you.`, { actions: [{ label: `Open ${TAB_LABEL[go]}`, go }], auto: true });
    }
    if (/^(?:can you |please )?(?:open|show(?: me)?|pull up|bring up|go to)\b/.test(t) && dts.length === 1 && !/\b(pay|paycheck|check|swap|cover)\b/.test(t)) {
      const r = schedule(ctx, t, dts);
      r.actions = [{ label: `Open ${md(dts[0])}`, go: "cal", date: dts[0] }];
      r.auto = true;
      return r;
    }

    // Countdowns: "how many days until Christmas / payday / my next day off".
    if (/how (many|much) (more )?(days?|weeks?|time|sleeps?)( are)? (until|till|til|before|to|left)|days? (until|till|til|left (until|till|before))|how long (until|till|til|before) (christmas|payday|pay ?day|my (next )?(day off|paycheck|check|vacation))/.test(t)) {
      let target = null, what = "";
      if (/pay ?day|paycheck|\bcheck\b|get paid/.test(t)) { const ws = T.nextPaycheckWeek(ctx.today, S); target = T.paydayFor(ws, S); what = "payday"; }
      else if (/day off|weekend/.test(t)) { for (let d = ctx.today; d < ctx.today + 60; d++) if (!T.dayPlan(d, S, ctx.DAYS).working) { target = d; break; } what = "your next day off"; }
      else if (/shift|work/.test(t)) { target = nextShiftFrom(ctx, ctx.today); what = "your next shift"; }
      else if (hol) { target = hol.dn; what = hol.name; }
      else if (dts.length) { target = dts[0]; what = fd(dts[0]); }
      if (target != null) {
        const n = target - ctx.today;
        const shifts = (() => { let c = 0; for (let d = ctx.today; d < target; d++) if (T.dayPlan(d, S, ctx.DAYS).working) c++; return c; })();
        const short = n === 0 ? `${what[0].toUpperCase() + what.slice(1)} is <b>today</b>! 🎉` : `<b>${plural(n, "day")}</b> until ${what} (${fd(target)}).`;
        return R(short + (n > 0 && shifts ? ` You work ${plural(shifts, "shift")} before then.` : ""), { memo: { topic: "schedule", dn: target } });
      }
    }

    // Next day off.
    if (/\b(next day off|when am i off|when'?s my (next )?day off|when is my (next )?day off|when do i (get|have) (a )?day off|when'?s my weekend)\b/.test(t)) {
      let first = null;
      for (let d = ctx.today; d < ctx.today + 60; d++) if (!T.dayPlan(d, S, ctx.DAYS).working) { first = d; break; }
      if (first == null) return R("I don't see a day off in the next 60 days. Check your Calendar.", { actions: [{ label: "Open the Calendar", go: "cal" }] });
      let last = first; while (last < first + 14 && !T.dayPlan(last + 1, S, ctx.DAYS).working) last++;
      const span = last > first ? ` You're off ${plural(last - first + 1, "day")} in a row, through ${fd(last)}.` : "";
      return R(`${first === ctx.today ? "You're off <b>today</b>" : `Your next day off is <b>${fd(first)}</b>`}.${span}`, { chips: ["Pay for a VET shift?", "What's my schedule?"], memo: { topic: "schedule", dn: first } });
    }

    // Pay rate and overtime rates.
    if (/\b(hourly|pay|base) rate\b|how much do i make (an|per|a) hour|what do i make (an|per|a) hour|\bmy wage\b|how much is (overtime|ot|double time)|\b(overtime|ot|double time) (rate|pay)\b|what('?s| is) (overtime|double time)/.test(t) && !/take[- ]?home|after tax|set |change /.test(t)) {
      const { rate, diff } = rates(ctx);
      if (!rate) return needRate();
      const P = S.pay, r1 = rate + diff;
      return A(`You make <b>${M(rate)}/hr</b>${diff ? ` + ${M(diff)}/hr shift pay = <b>${M(r1)}/hr</b>` : ""}. Overtime is <b>${M(rate * P.otMult + (P.diffOnOtDt ? diff * P.otMult : diff))}/hr</b>, double time <b>${M(rate * P.dtMult + (P.diffOnOtDt ? diff * P.dtMult : diff))}/hr</b>.`,
        `Overtime (${P.otMult}×) after ${D(P.dailyOtAfterMin)} in a day or ${D(P.weeklyOtAfterMin)} in a week; double time (${P.dtMult}×) after ${D(P.dailyDtAfterMin)} in a day. VET days: overtime for the first ${D(P.vetOtMin)}, then double time.<br>Holidays: ${P.holidayHours} hours Holiday Pay, plus ${P.holidayPremMult}× for hours worked on the holiday.`,
        { chips: ["Pay for a VET shift?", "Take-home per hour?"] });
    }

    // Take-home per hour, taxes, deductions.
    if (/take[- ]?home (per|an|a) hour|net (per|an|a) hour|after tax(es)? (per|an|a) hour|take[- ]?home per hour|hourly after tax/.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      const ws = T.nextPaycheckWeek(ctx.today, S), pc = T.paycheck(ws, S, {}, ctx.today), h = pc.week.worked / 60;
      if (!h) return R("I need a normal work week to work that out. Check your work days in Settings.");
      return A(`On a normal week you take home about <b>${M(pc.ded.net / h)}</b> per hour worked (${M(pc.week.gross / h)} before taxes and deductions).`,
        `A normal week: ${D(pc.week.worked)} worked, ${M(pc.week.gross)} gross, ${M(pc.ded.net)} take-home.`, { chips: ["How much tax do I pay?", "If I work 60 hours a week this month?"] });
    }
    // 12.16: scan a pay stub (off until it's turned on in Settings → Advanced).
    if (/\b(scan|scanning|photo|picture|pic|camera|screenshots?|snap)\b.*\b(pay ?stubs?|paystubs?|check stubs?|stubs?)\b|\b(pay ?stubs?|paystubs?|stubs?)\b.*\b(scan|scanner|scanning|photo|picture|camera|screenshots?)\b/.test(t)) {
      if (!S.stubScan) return R("I can read your pay stub from a photo, or from screenshots of your pay app, and fill in the numbers for you. It's off for now: turn on <b>Pay stub scan</b> in Settings → Advanced. The picture is read on your phone and never sent or kept.", { actions: [{ label: "Open Advanced settings", go: "setup", open: "advCard" }] });
      if (!(+S.pay.base > 0)) return needRate();
      return R("Open a pay stub and tap <b>Scan pay stub</b>, then take a photo of it or pick screenshots of your pay app (a few for a long one; screenshots read best). I fill in the lines, you check them and save. You can also paste the stub's text.", { actions: [{ label: "📷 Scan a pay stub", go: "pay", stub: true }] });
    }
    // Pay stubs: add one, or how close the estimate was.
    if (/\b(add|enter|log|put in|type in|record)\b.*\b(pay ?stubs?|paystubs?|check stubs?|stubs?)\b|^(my )?(pay ?stubs?|paystubs?)\??$/.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      return R("Let's add it. It starts out as my estimate for that check, so you only change the lines that are different. Then I'll show you how close I was, and I learn your real tax from it.", { actions: [{ label: "📄 Add a pay stub", go: "pay", stub: true }] });
    }
    if (/\bestimates?\b.*\b(close|accurate|right|off|wrong)\b|\bhow (close|accurate|right)\b.*\b(estimates?|stubs?|pay ?check|check)\b|\bstubs?\b.*\b(vs\.?|versus|compare|compared|difference)\b|\b(compare|check|review|look at)\b.*\b(pay ?stubs?|paystubs?|stubs?)\b/.test(t)) {
      const list = (S.stubs || []).filter((x) => x && x.pay).slice().sort((a, b) => (a.pay < b.pay ? 1 : -1));
      if (!list.length) return R("Add your pay stub after payday and I'll show you, line by line, how close my estimate was.", { actions: [{ label: "📄 Add a pay stub", go: "pay", stub: true }] });
      const st = list[0], est = st.est || T.stubFlat(T.stubFromEstimate(T.paycheck(T.dnum(st.ws || st.pay), S, ctx.DAYS, ctx.today)));
      const rows = T.stubCompare(st, est), net = rows.find((r) => r.key === "net");
      const big = rows.filter((r) => r.key !== "net" && r.key !== "gross" && Math.abs(r.diff) >= 0.5).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
      const off = Math.abs(net.diff) < 0.5 ? "right on my estimate" : `<b>${M(Math.abs(net.diff))} ${net.diff > 0 ? "more" : "less"}</b> than my estimate`;
      return A(`Your ${fd(T.dnum(st.pay))} stub: ${M(net.act)} take-home, ${off}.`,
        `${big ? `The biggest difference: ${big.label} was ${M(big.act)} on your stub, ${M(big.est)} in my estimate.<br>` : ""}${rows.filter((r) => Math.abs(r.diff) >= 0.005).map((r) => `${r.label}: ${r.diff > 0 ? "+" : "−"}${M(Math.abs(r.diff)).replace("−", "")}`).join(" · ") || "Every line matched."}`,
        { actions: [{ label: "Open the Pay tab", go: "pay", sel: "#taxCard" }], chips: ["What tax bracket am I in?", "Will I get a tax refund?"] });
    }
    // Tax brackets: where your pay lands, and what an extra $100 keeps.
    if (/\b(tax )?brackets?\b|\bmarginal (tax )?rate\b/.test(t) && !/\b(set|change)\b/.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      const ws = T.nextPaycheckWeek(ctx.today, S), pc = T.paycheck(ws, S, ctx.DAYS, ctx.today), d = pc.ded;
      const br = T.taxBrackets(d.taxable || 0, S, pc.payDn), pc1 = (a, b) => (b > 0 ? Math.round((1000 * (a || 0)) / b) / 10 : 0);
      const more = T.round2(T.deductions(pc.week.gross + 100, S, pc.payDn, ctx.today).net - d.net);
      return A(`You're in the <b>${br.fed}%</b> federal bracket and the <b>${br.state}%</b> California bracket. Each extra $100 you earn takes home about <b>${M(more)}</b>.`,
        `That's for a year of checks like your ${fd(pc.payDn)} one (${M(d.taxable || 0)} taxable, about ${M(br.annual)} a year). The bracket is only the rate on your top dollars: overall, federal tax is ${pc1(d.fed, d.taxable)}% of that check's taxable pay and California ${pc1(d.state, d.taxable)}%. There's no city income tax in California.`,
        { actions: [{ label: "See taxes & pay stubs", go: "pay", sel: "#taxCard" }], chips: ["Will I get a tax refund?", "How much tax do I pay?"] });
    }
    // Refund or owe: the whole tax year.
    if (/\b(tax )?refunds?\b|\b(will|do|would) i (have to )?owe\b|\bowe (the )?(irs|taxes|state)\b|\btax return\b|\b(get|getting) (money|taxes) back\b/.test(t) && !/\b(bill|iou|borrow|lent|loan)\b/.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      const p = T.parts(ctx.today), y = p.m < 4 || (p.m === 4 && p.d <= 15) ? p.y - 1 : p.y;
      const r = T.yearTaxCheck(y, S, ctx.DAYS, ctx.today);
      const w = (v) => (Math.abs(v) < 1 ? "about even" : v > 0 ? `a refund of about <b>${M(Math.round(v))}</b>` : `owing about <b>${M(Math.round(-v))}</b>`);
      return A(`For ${y}, federal looks like ${w(r.fedBack)}, and California ${w(r.stateBack)}.`,
        `${r.ytdFrom ? `From your ${fd(T.dnum(r.ytdFrom))} stub's year-to-date numbers${r.est ? ` plus ${plural(r.est, "estimated check")}` : ""}.` : `From my estimates for every ${y} paycheck${r.stubs ? ` and ${plural(r.stubs, "stub")} you added` : ""}. Add your latest stub with its year-to-date numbers to make this closer.`} Pay after benefits and 401(k): ${M(r.wages)}. Federal tax ${M(r.fed.owed)} vs. ${M(r.fedPaid)} taken out${r.fed.otDed ? ` (with ${M(r.fed.otDed)} off for overtime)` : ""}; California ${M(r.state.owed)} vs. ${M(r.statePaid)}. Only this job counts. It's an estimate, not tax advice.`,
        { actions: [{ label: "Open the refund check", go: "pay", sel: "#taxCard" }], chips: ["What tax bracket am I in?", "Add a pay stub"] });
    }
    if (/how much (in )?(tax|taxes)|tax(es)? (do|will|did) i pay|what('?s| is| are) my tax|my tax(es)? (rate|percent)|tax rate/.test(t) && !/set |change /.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      const ws = T.nextPaycheckWeek(ctx.today, S), pc = T.paycheck(ws, S, ctx.DAYS, ctx.today);
      const tx = pc.ded.items.filter((i) => i.group === "Taxes");
      const pct = pc.week.gross ? Math.round((pc.ded.taxes / pc.week.gross) * 1000) / 10 : 0;
      const how = S.taxes.mode === "brackets" ? `Federal and California come from the tax brackets and your W-4 / DE 4${pc.ded.learned ? ", fine-tuned from your pay stubs" : ""}.` : S.taxes.guess ? `I'm using the estimate (federal ${T.TAX_EST.fed}%, state ${T.TAX_EST.state}%).` : S.taxes.mode === "fit" ? "Federal and state come from the pay stubs you added." : `Federal ${+S.taxes.fedPct || 0}%, state ${+S.taxes.statePct || 0}% (from Settings).`;
      return A(`Your ${fd(pc.payDn)} check has about <b>${M(pc.ded.taxes)}</b> in taxes, <b>${pct}%</b> of ${M(pc.week.gross)} gross.`,
        `<ul>${tx.map((i) => `<li>${i.label}: ${M(i.amount)}</li>`).join("")}</ul>${how}`, { actions: [{ label: "Open the Pay tab", go: "pay" }], chips: ["Take-home per hour?"] });
    }
    if (/\b(401 ?\(?k\)?|retirement|benefits|deductions?)\b/.test(t) && /\b(how much|what|my|do i)\b/.test(t) && !/\b(set|change|update|make)\b/.test(t)) {
      const D_ = S.deductions, ws = T.nextPaycheckWeek(ctx.today, S), pc = T.paycheck(ws, S, ctx.DAYS, ctx.today);
      const other = pc.ded.items.filter((i) => i.group !== "Taxes");
      if (!other.length) return R("You don't have any 401(k), benefits or loan deductions set. Tell me, like “set my 401k to 5%”.", { actions: [{ label: "Open deduction settings", go: "setup", open: "setDeductions" }] });
      const k = other.find((i) => i.group === "Retirement");
      const yr = k ? k.amount * 52 : 0;
      return A(`Your ${fd(pc.payDn)} check: ${other.map((i) => `${i.label} <b>${M(i.amount)}</b>`).join(" · ")}.`,
        `${k ? `At ${+D_.k401Pct}%, that's about ${M(yr)} a year into your 401(k).<br>` : ""}These come out before your take-home.`, { actions: [{ label: "Open the Pay tab", go: "pay" }] });
    }
    if (/\bloans?\b/.test(t) && !/\b(set|change|add|update)\b/.test(t)) {
      const loans = (S.deductions.loans || []).filter((l) => +l.amount > 0);
      if (!loans.length) return R("You don't have a loan set up. Add one in Settings → Deductions & loans.", { actions: [{ label: "Open deduction settings", go: "setup", open: "setDeductions" }] });
      return R(loans.map((l) => {
        const end = T.loanPayoff(l, S, ctx.today);
        const left = end != null ? Math.max(0, Math.round((end - ctx.today) / 7) + 1) : null;
        return `${esc(l.name || "Loan")}: <b>${M(+l.amount)}</b> a paycheck${end != null ? `, last one about <b>${fd(end, true)}</b> (${plural(left, "paycheck")} left, about ${M(left * +l.amount)})` : " (add an end date or balance to see when it ends)"}.`;
      }).join("<br>"), { actions: [{ label: "Open deduction settings", go: "setup", open: "setDeductions" }] });
    }

    // Money for the year.
    if (/\b(made|earned|make|earn|gross|take[- ]?home)\b.*\b(this year|so far|year to date|ytd|all year|for the year|in \d{4})\b|\bytd\b/.test(t)) {
      if (!(+S.pay.base > 0)) return needRate();
      const y = /\bin (\d{4})\b/.test(t) ? +/\bin (\d{4})\b/.exec(t)[1] : T.parts(ctx.today).y;
      const a = T.fromYMD(y, 1, 1), b = T.fromYMD(y, 12, 31);
      const soFar = /\b(made|earned|so far|ytd|year to date)\b/.test(t) && !/\bwill\b/.test(t);
      const list = T.paychecksInRange(a, soFar ? Math.min(b, ctx.today) : b, S, ctx.DAYS, ctx.today);
      const g = list.reduce((s, p) => s + (p.real ? p.real.gross : p.week.gross), 0), n = list.reduce((s, p) => s + (p.real ? p.real.net : p.ded.net), 0);
      const rest = soFar ? [] : list.filter((p) => p.payDn > ctx.today);
      const short = soFar ? `About <b>${M(n)}</b> take-home (${M(g)} gross) from ${plural(list.length, "paycheck")} so far in ${y}.` : `About <b>${M(n)}</b> take-home (${M(g)} gross) for ${y}, from ${plural(list.length, "paycheck")}.`;
      return A(short, `${rest.length ? `${plural(rest.length, "paycheck")} still to come: about ${M(rest.reduce((s, p) => s + p.ded.net, 0))}.<br>` : ""}This is an estimate from your schedule and Calendar at your current pay rate. Your real pay stubs (or W-2) are the final word.`,
        { actions: [{ label: "Open the Pay tab", go: "pay" }], chips: soFar ? ["How much will I make this year?"] : ["How much have I made this year?"] });
    }

    // UPT cap.
    if (/\b(upt )?cap\b|lose (my |any )?upt|will i lose|max(imum)? (upt|amount)|too much upt|hit the (upt )?(cap|max|limit)|upt limit/.test(t)) {
      const r = T.projectRange(ctx.today, ctx.today + 730, S, ctx.DAYS, ctx.today, true);
      const cap = S.accrual.uptCapMin;
      if (!cap) return R("Your UPT has no cap set, so you won't lose any.");
      if (!r.capDate) return R(`You won't hit the ${D(cap)} UPT cap in the next 2 years at this pace. You have ${D(balNow(ctx).upt)} now.`, { chips: ["How much UPT do I have?"] });
      return A(`At this pace your UPT hits the <b>${D(cap)}</b> cap on <b>${fd(r.capDate, true)}</b>. Anything over the cap is lost, so use some before then.`,
        `You have ${D(balNow(ctx).upt)} now and earn about ${D(Math.round(T.scheduledWorkMin(S) / 60) * S.accrual.uptPerHour * S.schedule.days.filter(Boolean).length)} a week.`, { actions: [{ label: "See it in Time → Earn", go: "earn" }] });
    }

    // What a call-out costs.
    if (/\b(cost|lose|miss|lost)\b.*\bcall(ing|ed)? ?(out|off)\b|\bcall(ing)? ?(out|off)\b.*\b(cost|lose)\b/.test(t)) {
      const dn = dts.length ? dts[0] : nextShiftFrom(ctx, ctx.today);
      if (dn == null) return R("I don't see an upcoming shift.");
      const p = T.dayPlan(dn, S, ctx.DAYS);
      if (!p.working) return R(`You're not working ${fd(dn)}, so there's nothing to call out.`);
      const tmp = Object.assign({}, ctx.DAYS); tmp[T.dstr(dn)] = { type: "upt" };
      const ws = T.weekStartOf(dn, S.payroll.weekStart);
      const a = T.paycheck(ws, S, ctx.DAYS, ctx.today), b = T.paycheck(ws, S, tmp, ctx.today);
      // What you'll have by that shift (UPT earned on shifts before it counts), used in 15-minute blocks.
      const blk = S.accrual.uptBlock || 15;
      const upt = T.dayPlan(dn, S, tmp).upt, have = dn > ctx.today ? T.shiftBalances(dn, S, ctx.DAYS, ctx.today).bal.upt : balNow(ctx).upt;
      return A(`Calling out ${fd(dn)} uses <b>${D(upt)} of UPT</b> and your ${fd(b.payDn)} check drops about <b>${M(a.ded.net - b.ded.net)}</b> take-home.`,
        `You'll have ${D(have)} of UPT by then${Math.floor(have / blk) * blk < upt ? `, which isn't enough. You'd need ${D(upt - Math.floor(have / blk) * blk)} more (UPT counts in ${blk}-minute blocks), or use PTO instead` : ""}. You'd also miss the ${D(T.uptEarned(p.worked.total, S))} of UPT the shift earns.${p.holiday ? `<br>It's ${p.holiday}: you keep Holiday Pay but lose the premium.` : ""}`,
        { chips: [`Take ${md(dn)} off with Flexible?`, `I got called out ${md(dn)}`] });
    }
    if (/\b(i'?m|im|i am|feeling) (sick|ill|not feeling well|unwell)|\bcan'?t make it\b/.test(t)) {
      const dn = dts.length ? dts[0] : nextShiftFrom(ctx, ctx.today);
      const b = balNow(ctx), full = T.roundUpBlock(T.scheduledWorkMin(S), S.accrual.uptBlock);
      return A(`Feel better! 🤒 For ${dn != null ? fd(dn) : "your shift"} you can call out with UPT (${D(full)}, you have ${D(b.upt)}) or use PTO so you still get paid (Flexible ${D(b.flex)}, Standard ${D(b.standard)}).`,
        "PTO is paid; UPT is unpaid but protects you from attendance points. Tap below and I'll mark it on your Calendar.",
        { chips: dn != null ? [`I got called out ${md(dn)}`, `Take ${md(dn)} off with Flexible`, `What would calling out ${md(dn)} cost?`] : [] });
    }

    // Shift length and what one shift is worth.
    if (/how (long|many hours) is (a|my) shift|shift length|how long (is|are) my shifts?|how long do i work/.test(t)) {
      const sh = T.shiftTimes(S), w = T.scheduledWorkMin(S);
      if (!sh) return R("Set your shift times in Settings first.");
      const { rate, diff } = rates(ctx);
      return R(`Your shift is <b>${C(sh.start)}–${C(sh.end)}</b>: ${D(sh.end - sh.start)} long with a ${D(sh.lunchMin)} unpaid lunch, so <b>${D(w)}</b> worked. Each one earns ${D(T.uptEarned(w, S))} of UPT${rate ? ` and about ${M((w / 60) * (rate + diff))} gross` : ""}.`, { chips: ["Pay for a VET shift?", "Earliest I can leave?"] });
    }

    // Best day to take off.
    if (/best (day|days|time) (to )?(take|call|have|request|use pto|use upt)( off| out)?|which day should i (take|call) (off|out)/.test(t)) {
      const opts = [];
      for (let d = ctx.today + 1; d < ctx.today + 21; d++) {
        if (!T.dayPlan(d, S, ctx.DAYS).working) continue;
        let a = d, b = d;
        while (a > d - 10 && !T.dayPlan(a - 1, S, ctx.DAYS).working) a--;
        while (b < d + 10 && !T.dayPlan(b + 1, S, ctx.DAYS).working) b++;
        opts.push({ d, run: b - a + 1, a, b, hol: T.holidayName(d, S) });
      }
      opts.sort((x, y) => y.run - x.run || x.d - y.d);
      const top = opts.filter((o) => !o.hol).slice(0, 3);
      if (!top.length) return R("I don't see any shifts in the next 3 weeks to take off.");
      return A(`Take <b>${fd(top[0].d)}</b> off: it gives you <b>${plural(top[0].run, "day")} off in a row</b> (${md(top[0].a)} – ${md(top[0].b)}).`,
        `Other good picks:<ul>${top.slice(1).map((o) => `<li>${fd(o.d)}: ${plural(o.run, "day")} off in a row</li>`).join("")}</ul>Days next to your days off give the longest break. I skipped holidays, since working them pays extra.`,
        { chips: [`Can I take ${md(top[0].d)} off?`] });
    }

    // Birthday or other personal dates I don't know.
    if (/\bmy (birthday|bday|anniversary)\b/.test(t) && !dts.length) return R("I don't know that date yet. Ask with the date, like “How much PTO will I have by March 3?”");

    // A named holiday: "is New Year's a paid holiday?", "how much does Thanksgiving pay?"
    if (hol && /\b(holiday|paid|pay|pays)\b/.test(t)) return holiday(ctx, hol);
    return null;
  }

  /* ---------- hours this week, shift countdown ---------- */
  function weekHours(ctx, t) {
    const S = ctx.S, wk = weekOf(ctx, ctx.today);
    let done = 0, sched = 0;
    for (let d = wk.ws; d <= wk.we; d++) {
      const p = T.dayPlan(d, S, ctx.DAYS);
      if (!p.working) continue;
      sched += p.worked.total;
      const s0 = T.localMs(d, p.shift.start), e0 = s0 + (p.shift.end - p.shift.start) * 6e4;
      if (e0 <= ctx.now) done += p.worked.total;
      else if (s0 < ctx.now) {
        const el = (ctx.now - s0) / 6e4;
        const lunch = Math.min(p.shift.lunchMin, Math.max(0, el - (p.shift.ls - p.shift.start)));
        done += Math.max(0, Math.round(el - lunch));
      }
    }
    const pw = T.payWeek(wk.ws, S, ctx.DAYS);
    const otMin = pw.min.ot + pw.min.dt;
    const limit = S.pay.weeklyOtAfterMin;
    let head = /\b(have i|i'?ve|did i) work/.test(t || "") || done ? `You've worked <b>${D(done)}</b> this week, out of ${D(sched)} scheduled.` : `You're scheduled for <b>${D(sched)}</b> this week.`;
    if (otMin) head += ` You'll get about <b>${D(otMin)} of overtime</b>.`;
    else if (sched >= limit) head += ` That's right at the ${D(limit)} weekly limit, so any extra time is overtime.`;
    else head += ` Weekly overtime starts after ${D(limit)}; you'd need ${D(limit - sched)} more.`;
    const d = `Week of ${wk.label}. Weekly overtime counts hours worked only (not PTO or Holiday Pay). Daily overtime starts after ${D(S.pay.dailyOtAfterMin)} in a shift.${pw.min.ot ? `<br>Overtime ${D(pw.min.ot)}${pw.min.dt ? ` · Double time ${D(pw.min.dt)}` : ""}.` : ""}`;
    return A(head, d, { chips: ["Pay for a VET shift?", "Next paycheck?"] });
  }
  function countdown(ctx) {
    const S = ctx.S;
    for (let d = ctx.today - 1; d < ctx.today + 30; d++) {
      const p = T.dayPlan(d, S, ctx.DAYS);
      if (!p.working) continue;
      const s0 = T.localMs(d, p.shift.start), e0 = s0 + (p.shift.end - p.shift.start) * 6e4;
      if (e0 <= ctx.now) continue;
      if (s0 <= ctx.now) {
        const lunchAt = s0 + (p.shift.ls - p.shift.start) * 6e4;
        return A(`Your shift ends at <b>${C(p.shift.end)}</b>, ${rel(e0, ctx.now)}.`,
          lunchAt > ctx.now ? `Lunch starts at ${C(p.shift.ls)} (${rel(lunchAt, ctx.now)}).` : "", { chips: ["Earliest I can leave?", "If I leave at 2 AM?"] });
      }
      return A(`Your next shift starts <b>${fd(d)} at ${C(p.shift.start)}</b>, ${rel(s0, ctx.now)}.`, `It runs ${C(p.shift.start)}–${C(p.shift.end)}.`, { chips: ["Am I working this week?"] });
    }
    return R("I don't see a shift in the next 30 days.");
  }

  /* ---------- why is my paycheck different ---------- */
  function payWhy(ctx, last) {
    const S = ctx.S;
    if (!(+S.pay.base > 0)) return needRate();
    let ws = T.nextPaycheckWeek(ctx.today, S);
    if (last && T.paydayFor(ws, S) > ctx.today) ws -= 7;
    const real = T.paycheck(ws, S, ctx.DAYS, ctx.today);
    const plain = JSON.parse(JSON.stringify(S));
    plain.holidays = { enabled: {}, custom: [] };
    T.HOLIDAY_RULES.forEach((h) => { plain.holidays.enabled[h.id] = false; });
    const norm = T.paycheck(ws, plain, {}, ctx.today);
    const diff = real.ded.net - norm.ded.net;
    const keys = {};
    real.week.lines.concat(norm.week.lines).forEach((l) => { keys[l.label] = 1; });
    const rows = Object.keys(keys).map((k) => {
      const a = (real.week.lines.find((l) => l.label === k) || {}).amount || 0;
      const b = (norm.week.lines.find((l) => l.label === k) || {}).amount || 0;
      return { k, d: a - b };
    }).filter((x) => Math.abs(x.d) >= 0.01).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    const sign = (x) => (x >= 0 ? `+${M(x)}` : `−${M(-x)}`);
    const dedDiff = real.ded.total - norm.ded.total;
    const why = [];
    for (let d = real.ws; d <= real.we; d++) {
      const p = T.dayPlan(d, S, ctx.DAYS);
      if (p.holiday) why.push(`★ ${p.holiday} on ${md(d)}`);
      if (p.type !== "regular" && p.type !== "off") why.push(`${T.DAY_TYPES[p.type]} on ${md(d)}`);
      else if (p.custom && (p.upt || p.flex || p.std)) why.push(`time off used ${md(d)}`);
    }
    if (Math.abs(diff) < 1) return A(`Your ${fd(real.payDn)} paycheck looks like a normal week: about <b>${M(real.ded.net)}</b> take-home.`, "Same hours, no holidays or extra shifts in that work week.", {});
    const head = `Your ${fd(real.payDn)} paycheck is about <b>${sign(diff)}</b> compared with a normal week${why.length ? `, mainly from ${why.slice(0, 2).join(" and ")}` : ""}.`;
    const d = `Take-home ${M(real.ded.net)} vs ${M(norm.ded.net)} normally (work week ${md(real.ws)}–${md(real.we)}).<ul>${rows.map((x) => `<li>${x.k}: ${sign(x.d)}</li>`).join("")}${Math.abs(dedDiff) >= 0.01 ? `<li>Taxes and deductions: ${sign(-dedDiff)}</li>` : ""}</ul>A normal week = your usual schedule with no holidays, time off or extra shifts.`;
    return A(head, d, { actions: [{ label: "Open the Pay tab", go: "pay" }] });
  }

  /* ---------- heads-up card when the helper opens ---------- */
  function alerts(ctx) {
    const S = ctx.S, out = [];
    const tp = T.dayPlan(ctx.today, S, ctx.DAYS), tm = T.dayPlan(ctx.today + 1, S, ctx.DAYS);
    if (tp.working) out.push(`🕕 You work today, ${shiftLine(tp)}.`);
    else if (tm.working) out.push(`🕕 You work tomorrow, ${shiftLine(tm)}.`);
    const ws = T.nextPaycheckWeek(ctx.today, S), payDn = T.paydayFor(ws, S);
    const hp = T.holidayName(payDn, S);
    if (hp && payDn - ctx.today > 1 && payDn - ctx.today <= 7) out.push(`💵 Payday ${fd(payDn)} is ${hp}, so your check may arrive early.`);
    if (payDn - ctx.today <= 1) {
      const net = +S.pay.base > 0 ? ` (about ${M(T.paycheck(ws, S, ctx.DAYS, ctx.today).ded.net)})` : "";
      let free = "";
      if (net && (S.bills || []).some((b) => +b.amount > 0)) {
        const pp = T.parts(payDn), g = T.billsMonth(pp.y, pp.m, S, ctx.DAYS, ctx.today, ctx.anytime || {}).ahead.find((x) => x.payDn === payDn && !x.prior);
        if (g) free = g.left >= 0 ? ` After the bills it pays, about ${M(g.left)} is free.` : ` It's ${M(-g.left)} short of the bills due before the next one.`;
      }
      out.push(payDn === ctx.today ? `💵 Payday!${net ? ` About ${M(T.paycheck(ws, S, ctx.DAYS, ctx.today).ded.net)} should land today.` : ""}${free}` : `💵 Payday tomorrow${net}.${free}`);
    }
    if ((S.bills || []).some((b) => +b.amount > 0) && +S.pay.base > 0) {
      const p = T.parts(ctx.today);
      const r = T.billsMonth(p.y, p.m, S, ctx.DAYS, ctx.today, ctx.anytime || {});
      // Reminders: bills you asked about (default: the day before), this month and early next month.
      const nm = T.parts(T.addMonths(T.fromYMD(p.y, p.m, 1), 1));
      const soon = r.bills.concat(T.billsMonth(nm.y, nm.m, S, ctx.DAYS, ctx.today, ctx.anytime || {}).bills);
      soon.filter((b) => !b.paid && !b.perCheck && b.dueDn >= ctx.today && b.dueDn - ctx.today <= (b.remind != null ? b.remind : 1))
        .forEach((b) => out.push(`${b.autopay ? "🔄" : b.remind != null ? "🔔" : "🧾"} ${b.name} (${M(b.amount)}) ${b.autopay ? "autopay goes out" : "is due"} ${b.dueDn === ctx.today ? "today" : b.dueDn === ctx.today + 1 ? "tomorrow" : `${fd(b.dueDn)} (in ${b.dueDn - ctx.today} days)`}.`));
      const od = r.bills.filter((b) => !b.paid && !b.perCheck && b.dueDn < ctx.today);
      if (od.length) out.push(`🧾 ${od.length === 1 ? `${od[0].name} was due ${md(od[0].dueDn)}` : `${od.length} bills were due`} and ${od.length === 1 ? "isn't" : "aren't"} marked paid. Ask me “check my bills”.`);
      if (r.left < 0) out.push(`🧾 Your ${T.MONTHS_LONG[p.m - 1]} bills are about ${M(-r.left)} more than your paychecks.`);
    }
    // Swap window: tomorrow's shift can be swapped until 24 h before it starts, but only if a swap
    // is actually possible (a day off left this week to move it to, 1 change per week, weekend rule…).
    if (tm.working && tm.shift && ctx.now) {
      const st = tm.shift.start;
      const cc = T.changeCheck("swap", ctx.today + 1, st, ctx.now, S, ctx.DAYS);
      const close = cc.deadline;
      if (cc.ok && close > ctx.now && close - ctx.now <= 18 * 3600000) out.push(`⏳ Last chance to swap tomorrow's shift: the window closes at ${C(st)} today.`);
    }
    const A2 = S.accrual;
    for (let d = ctx.today; d <= ctx.today + 1; d++) {
      const acc = T.accrualOn(d, S);
      if (acc.flex || acc.std) out.push(`➕ PTO posts ${d === ctx.today ? "today" : "tomorrow"}: +${D(acc.flex)} Flexible, +${D(acc.std)} Standard.${T.autoAdds(S) ? "" : " Update your balances once it's in your work app."}`);
    }
    if (A2.uptCapMin > 0) {
      const b = balNow(ctx);
      if (b.upt >= A2.uptCapMin) out.push(`⚠️ UPT is at the ${D(A2.uptCapMin)} cap. You're losing what you earn.`);
      else {
        const r = T.projectRange(ctx.today, ctx.today + 21, S, ctx.DAYS, ctx.today, true);
        if (r.capDate != null) out.push(`⚠️ UPT hits the ${D(A2.uptCapMin)} cap on ${md(r.capDate)}. Use some before then.`);
      }
    }
    const h = T.nextHoliday(ctx.today, S);
    if (h && h.dn - ctx.today <= 7) out.push(`★ ${h.name} ${h.dn === ctx.today ? "is today" : `is ${fd(h.dn)}`}.`);
    T.changeEvents(S, ctx.DAYS).filter((e) => e.dn >= ctx.today && e.dn <= ctx.today + 7).forEach((e) => out.push(`🔁 ${e.type === "swap" ? "Swap" : "Cover"} on ${fd(e.dn)}.`));
    return out;
  }

  /* ---------- main ---------- */
  // Everyday ways of saying things Timely already knows ("call in sick" = call off, "trade" = swap).
  function synonyms(t) {
    return t
      .replace(/\bcall(?:ing)? in sick\b/g, "call off").replace(/\bcalled in sick\b/g, "called out")
      .replace(/\b(can|could|should) i (skip|miss)( work)?\b/g, "$1 i call off")
      .replace(/\b(can|could) i take (the night|tonight) off\b/g, "$1 i call off today")
      .replace(/\b(earliest|when) (can )?i (clock|punch) out\b/g, "$1 $2i leave").replace(/\bearliest i can (clock|punch) out\b/g, "earliest i can leave")
      .replace(/\b(when|what time) can i (dip|bounce|bail|peace out)\b/g, "$1 can i leave")
      .replace(/^when (do|will) i (get|see) (my )?(money|cash|check|paycheck|pay)\b/, "when is payday").replace(/^when do (we|i) get paid\b/, "when is payday")
      .replace(/\b(trade|switch) (my )?((?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|the \d+\w*)( shift)?\b/g, "swap $3")
      .replace(/\s+/g, " ").trim();
  }
  // How each personality says hi back before an answer, when you said hi first.
  const HI_BACK = { classic: (n) => `Hi${n}! `, chill: (n) => `Hey${n}. `, hype: (n) => `Hey${n}! 👋 `, direct: () => "", funny: (n) => `Well, hello${n}! ` };
  // A short line after an answer, in the helper's voice. Friendly adds nothing: it already sounds like itself.
  const CLOSERS = {
    chill: { good: ["Nice. 🙂", "", "Easy."], bad: ["No stress. We'll figure it out.", "", "It happens."], done: ["Done. 🙂", "All set.", ""] },
    hype: { good: ["Let's GO! 🔥", "Love that! 🙌", "YES! 💪"], bad: ["We've got this! 💪", "We'll make it work! 💪", "Chin up! 💪"], done: ["Done and done! 🙌", "Boom! ✅", "Nailed it! 🔥"] },
    funny: { good: ["My circuits are smiling. 😄", "", "Good news! I'd high-five you, but… no hands.", ""], bad: ["Hey, at least you've got me. 😅", "", "Not great, but I said it with style. 😅", ""], done: ["Done! I'd charge you, but I'm free. 😄", "", "Done. That was my workout for today. 💪", ""] },
  };
  // A little of the mood in small talk: a yawn when sleepy, sunglasses when cool… (not in "Straight to the point").
  const MOOD_TIC = { sleepy: { pre: ["*yawn* ", "", ""] }, surprised: { pre: ["Oh! ", "", ""] }, dizzy: { post: [" 😵‍💫", "", ""] }, excited: { post: [" 🤩", "", ""] }, love: { post: [" 💙", "", ""] },
    cool: { post: [" 😎", "", ""] }, thinking: { post: [" 🤔", "", ""] }, proud: { post: [" 🙌", "", ""] } };
  // Good news, bad news or a change that was made, from how the answer starts.
  function tone(r) {
    if (r.fallback) return "huh";
    if (r.apply || r.undo) return "done";
    const h = String(r.html || "").replace(/<details[\s\S]*$/, "").replace(/<[^>]+>/g, "").trim();
    if (/^(yes\b|✅|🎉|you'?re fine\b|you can\b|you have enough\b|you'?ll have enough\b|good news\b|you'?re all set\b|all set\b|it'?s payday\b)/i.test(h)) return "good";
    if (/^(no\b|not quite\b|⚠️|you don'?t have enough\b|you won'?t have enough\b|you'?d be short\b|you'?re short\b|you can'?t\b|not enough\b|that would put you over\b)/i.test(h)) return "bad";
    return "";
  }
  // Put a line right after the short answer (before "View details").
  const beforeDetails = (html, add) => (/<details class="more">/.test(html) ? html.replace(/<details class="more">/, `${add}<details class="more">`) : html + add);
  // The answer in the helper's voice: hello back, a closing line, the face to make, and "is that what you meant?" after you rephrased.
  function voiceUp(r, ctx, hi, memo0) {
    if (!r || typeof r.html !== "string") return r;
    const v = voiceOf(ctx), nm = nameOf(ctx), q = r._q;
    delete r._q;
    const tn = r.small ? "" : tone(r);
    if (r.mood == null && tn) r.mood = { huh: "thinking", done: "proud", good: "excited", bad: "worried" }[tn];
    if (!r.html || r.sendMsg) return r;
    if (!r.small && !r.fallback) {
      if (v === "direct") r.html = r.html.replace(/ Do you have any other questions\?/g, "").replace(/^(Sure|Okay|Ok|Got it|Great|Alright|No problem)! /, "");
      const c = CLOSERS[v] && CLOSERS[v][tn] ? vary(CLOSERS[v][tn], ctx, "close" + String(q || "").length) : "";
      if (c) r.html = beforeDetails(r.html, ` <span class="voice-line">${c}</span>`);
      // You rephrased something Timely didn't get, and now it did: offer to remember it.
      const p = memo0 && memo0.teachQ;
      if (p && q && !r.apply && !r.net && !r.undo && !(r.memo && r.memo.offer) && teachable(p) && normQ(p) !== normQ(q) && !learnedFor(ctx.S, p)) {
        r.html += `<p class="learn-ask">💡 ${say(ctx, { classic: `Is that what you meant by “${esc(p)}”? I can remember it for next time.`, chill: `Is that what “${esc(p)}” meant? I can remember it.`, hype: `Is THAT what you meant by “${esc(p)}”? I can remember it! 🧠`, direct: `Remember “${esc(p)}” as this?`, funny: `Was that what “${esc(p)}” meant? I can write it down. I have excellent handwriting. 📝` })}</p>`;
        r.memo = Object.assign({}, r.memo || {}, { offer: { learn: { p, q } } });
        r.chips = ["Yes, remember that"].concat((r.chips || []).filter((x) => x !== "Undo")).slice(0, 3);
        r.chipsMax = 3;
      }
    }
    if (r.small && !r.serious && v !== "direct" && (r.mood == null || r.mood === "happy" || r.mood === "love" || r.mood === moodOf(ctx))) {
      const m = moodOf(ctx), tic = MOOD_TIC[m], head = r.html.replace(/<details[\s\S]*$/, "");
      if (tic) {
        const pre = tic.pre && !/^\s*</.test(r.html) ? vary(tic.pre, ctx, "tic" + m + (q || "")) : "";
        const post0 = tic.post && !/\p{Extended_Pictographic}\uFE0F?\s*(<\/[a-z]+>\s*)*$/u.test(head) ? vary(tic.post, ctx, "tic" + m + (q || "")) : "";
        const post = post0 && head.indexOf(post0.trim()) < 0 ? post0 : ""; // never the same emoji twice
        if (pre) r.html = pre + r.html;
        if (post) r.html = beforeDetails(r.html, post);
      }
      // Worried about a bill that's past due: a gentle reminder now and then.
      if (m === "worried" && ctx.moodAuto && vary([1, 0, 0], ctx, "psst" + (q || ""))) {
        const w = moodWhy(ctx);
        if (w.overdue.length && !/past due/.test(r.html)) r.html = beforeDetails(r.html, ` <span class="muted small">(Psst: <b>${esc(w.overdue[0])}</b> is past due.)</span>`);
      }
    }
    if (hi && !r.small && !/^\s*</.test(r.html)) {
      const gm = /good (morning|afternoon|evening)/i.exec(hi);
      const h = gm && v !== "direct" ? `Good ${gm[1].toLowerCase()}${nm ? ", " + esc(nm) : ""}! ` : HI_BACK[v](nm ? ", " + esc(nm) : "");
      r.html = h + r.html;
    }
    return r;
  }
  function answer(q, ctx) {
    ctx.memo = ctx.memo || {};
    const memo0 = ctx.memo;
    const r = simpleGuard(understand(q, ctx), ctx);
    const hi = r._hi;
    delete r._hi;
    delete ctx._hi;
    return voiceUp(r, ctx, hi, memo0);
  }
  // Times in words: "leave at five thirty" → "leave at 5:30", "by eleven pm" → "by 11 pm" (not "at one of my shifts").
  const HOURW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const MINW = { "oh five": 5, ten: 10, fifteen: 15, twenty: 20, "twenty five": 25, thirty: 30, "thirty five": 35, forty: 40, "forty five": 45, fifty: 50, "fifty five": 55 };
  const TIMEW_RE = new RegExp(`\\b(at|by|until|till|til|around|before|after|from|to)\\s+(${Object.keys(HOURW).join("|")})(?:[ -](o'?clock|oh five|twenty[ -]five|thirty[ -]five|forty[ -]five|fifty[ -]five|ten|fifteen|twenty|thirty|forty|fifty))?` +
    `(?=\\s*(?:am\\b|pm\\b|a\\.m\\.|p\\.m\\.|tonight\\b|tomorrow\\b|today\\b|in the (?:morning|evening|afternoon)\\b|at night\\b|[?!.,]|-|$|(?:and|or|instead|then|on|if|so|is|would|will|can|do|to|until|till)\\b))`, "g");
  const timeWords = (t) => t.replace(TIMEW_RE, (m, pre, h, mi) => {
    const mm = mi && !/clock/.test(mi) ? MINW[mi.replace(/-/g, " ")] : 0;
    return `${pre} ${HOURW[h]}${mm ? ":" + String(mm).padStart(2, "0") : ""}`;
  });
  function understand(q, ctx) {
    ctx.memo = ctx.memo || {};
    const memo0 = ctx.memo, msgFlow = memo0.topic === "msgto";
    const src = String(q).replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
    // "hey timely, what's my schedule lol" → "what's my schedule". A message you're dictating is never tidied.
    const td = msgFlow ? { text: src, hi: "" } : tidyLead(src, ctx);
    const body = td.text;
    const raw = (msgFlow ? body.toLowerCase() : timeWords(tidyTail(body, ctx).toLowerCase())).replace(/(\d),(\d{3})\b/g, "$1$2").trim();
    const keep = new Set();
    ((ctx.S && ctx.S.bills) || []).forEach((b) => billWords(b.name).forEach((w) => keep.add(w)));
    const ac = autocorrect(raw, keep);
    // Something you taught Timely: answer what it means.
    const L = !ctx._learned && !msgFlow && memo0.topic !== "teach" ? learnedFor(ctx.S, ac.text) || learnedFor(ctx.S, raw) : null;
    if (L) {
      ctx._learned = true;
      let r;
      try { r = understand(L.q, ctx); } finally { ctx._learned = false; }
      if (r.html) r.html += `<div class="muted small read-as">💡 You taught me that “${esc(L.p)}” means “${esc(L.q)}”.</div>`;
      r.memo = Object.assign({}, r.memo || {}, { learnedP: L.p });
      r._hi = td.hi;
      r._q = ac.text;
      return r;
    }
    ctx._hi = td.hi;
    ctx._ask = ac.text;
    ctx._raw = (msgFlow ? String(q).trim() : body).replace(/^(?:please |can you |could you )/i, (m) => m.toLowerCase()).replace(/^(\w+)/, (m) => m.toLowerCase());
    ctx._orig = msgFlow ? String(q).trim() : body;
    ctx._origT = msgFlow ? ctx._orig : tidyTail(body, ctx);
    let r;
    try {
      r = inner(synonyms(ac.text), ctx);
      if (r && r.fallback) { const la = listLoose(ctx); if (la) r = la; } // 12.21
    } finally { delete ctx._raw; delete ctx._orig; delete ctx._origT; delete ctx._ask; }
    const cmd = /\b(add|enter|put in|track|remove|delete|mark|set up)\b.*\b(bills?|payments?|subscriptions?)\b|^(add|remove|delete|mark|set|change|update|undo|done)\b/.test(ac.text) || /^bill(add|bulk|name)$/.test((r.memo && r.memo.topic) || "");
    if (r.keepQ) delete r.keepQ; // a follow-up ("why?") keeps the question it was about
    else if (r.small) { if (r.memo === undefined) r.memo = Object.assign({}, memo0, { offer: null }); } // small talk keeps what you were talking about
    else if (cmd) { if (r.memo) delete r.memo.lastQ; }
    else if (!r.fallback && !r.undo && r.memo && Object.keys(r.memo).length && !/^(yes|no|yeah|nope|ok|okay|sure|huh|wdym|confused|i'?m confused|i don'?t (get|understand))\b|^what\W*$/.test(ac.text)) r.memo.lastQ = ac.text;
    else if (!r.fallback && !r.undo && r.memo == null && !/^(yes|no|yeah|nope|ok|okay|sure|thanks|thank|hi|hello|hey)\b/.test(ac.text)) {
      // Keep the plain context (topic, day) but none of the half-finished flows.
      const m = ctx.memo || {}, keepT = /^(leave|schedule|earn|goal|pay|swap|cover|off|extra)$/.test(m.topic || "");
      r.memo = keepT ? { topic: m.topic, dn: m.dn, dns: m.dns, kind: m.kind, lastQ: ac.text } : { lastQ: ac.text };
    }
    if (ac.fixed && r.html) r.html += `<div class="muted small read-as">Read as “${ac.text.replace(/[<>&]/g, "")}”</div>`;
    r._hi = td.hi;
    r._q = ac.text;
    return r;
  }
  // 12.17: Simple mode. Turning it on or off works from either mode, with no questions asked. In Simple mode: bigger or
  // smaller text, hide or show the Bills tab, Settings, the sign-in code, earnings before taxes (no paycheck answers),
  // and what's off (messages, calendar events, shared jars, the schedule).
  const SHIFT_N = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  // 12.17: paychecks are off in Simple mode (no Pay tab). Earnings before taxes still work.
  function simplePayOff() {
    return R("Paycheck questions are off in Simple mode. I can tell you what a shift pays before taxes, like “how much for a shift?”", { chips: ["How much for a shift?", "How much for 4 shifts?"] });
  }
  // An answer that's really about paychecks (the Pay tab, what a check covers, cash what-ifs) says so instead.
  const PAY_TOPICS = ["pay", "scenario", "money", "cash", "stretch"];
  function simpleGuard(r, ctx) {
    if (!ctx.simple || !r || r.simple || r.pending) return r;
    const pay = (r.memo && PAY_TOPICS.indexOf(r.memo.topic) >= 0) || (r.actions || []).some((a) => a && (a.go === "pay" || a.go === "earn"))
      || /take[- ]home|\bgross\b|safe to spend|until payday|before payday/i.test(String(r.html || "").replace(/<[^>]+>/g, ""));
    return pay ? Object.assign(simplePayOff(), { _hi: r._hi }) : r;
  }
  function simpleMode(t, ctx) {
    const S = ctx.S, on = !!ctx.simple;
    // 12.20: "simple mode" on its own switches it (on, or off when it's on), and "default mode" means the usual one.
    if (/^(?:(?:what|what's|whats|what is|how does|how do|tell me about|explain)\b.*\bsimple mode\b|what does simple mode do)\W*$/.test(t))
      return R(on ? "You're in Simple mode: just Time and Bills, with bigger buttons. Say “simple mode off” to go back to Default mode."
        : "Simple mode keeps just Time and Bills, with bigger buttons and fewer settings. Messages and the calendar are off there. Say “simple mode” to turn it on.");
    // 12.20: a question about the mode ("is simple mode on?", "which mode am I in?") answers it and changes nothing.
    if ((/^(?:is|am i|are we|are you|is it)\b.*\bsimple\b/.test(t) || /\b(?:which|what) mode (?:am i|are we|is (?:this|it)|is on)\b/.test(t) || /\bam i (?:in|on|using)\b.*\b(?:simple|default|normal|regular) mode\b/.test(t))
      && !/\b(?:turn|switch|put|set|enable|disable|start|stop|leave|exit|get out|quit)\b/.test(t))
      return R(on ? "You're in Simple mode. Say “simple mode off” to go back to Default mode." : "You're in Default mode, so Simple mode is off. Say “simple mode” to turn it on.");
    const bare = /^(?:please |pls )?(?:the )?(?:simple(?: (?:mode|view|version|look))?|easy (?:mode|view)|basic (?:mode|view))(?: please| pls)?\W*$/.test(t) || /\btoggle (?:the )?simple( mode)?\b|^simple mode toggle\W*$/.test(t);
    const usual = /^(?:please |pls )?(?:the )?(?:regular|normal|default|usual|full|advanced|standard|everyday|original)(?: (?:mode|view|version|look|app))(?: please| pls)?\W*$/.exec(t);
    if (bare) return on ? R("Simple mode is off. Everything's back.", { simple: "off", memo: {} }) : R("Simple mode is on.", { simple: "on", memo: {} });
    if (usual) {
      if (on) return R("Simple mode is off. Everything's back.", { simple: "off", memo: {} });
      // "normal mode" with a different personality on is about the personality ("back to normal").
      const v = (S.bot && S.bot.voice) || ctx.voice || "classic";
      if (!/^(?:please |pls )?(?:the )?(?:normal|regular|original)\b/.test(t) || v === "classic") return R("You're already in Default mode. Say “simple mode” to switch to Simple mode.");
    }
    if (/\b(no more|done with|get rid of|turn off|switch off|exit|leave|quit)\b(?: the| my)? simple( mode)?\b|\b(don'?t|do not) (want|like|need)\b.*\bsimple( mode)?\b/.test(t))
      return on ? R("Simple mode is off. Everything's back.", { simple: "off", memo: {} }) : R("Simple mode is already off.");
    if (/\b(i want|i'd like|i would like|give me|let me use|let me try|try|use)\b(?: the| a)? simple( mode)?\b/.test(t) && !/\bdon'?t\b|\bnot\b/.test(t)) return on ? R("Simple mode is already on.") : R("Simple mode is on.", { simple: "on", memo: {} });
    const sw = /\bsimple( mode)?\b/.test(t) && /\b(turn|switch|put|go|set|enable|disable|start|stop|leave|exit|use|get out|quit|on|off)\b/.test(t);
    const back = /\b(back to|go to|switch to|use|turn on) (the )?(regular|normal|default|usual|full|old|everyday) (mode|view|app|version)\b|\b(regular|normal|default|usual|full) mode\b.*\b(back|on|please)\b/.test(t);
    if (back && !on && !sw) return R("You're already in Default mode. Say “simple mode” to switch to Simple mode.");
    if (sw || (back && on)) {
      const want = back || /\b(off|disable|stop|leave|exit|out of|get out|quit|no more)\b/.test(t) ? false : true;
      if (want === on) return R(on ? "Simple mode is already on." : "Simple mode is already off.");
      return R(want ? "Simple mode is on." : "Simple mode is off. Everything's back.", { simple: want ? "on" : "off", memo: {} });
    }
    const bigger = /\b(bigger|larger|increase|enlarge|zoom in|make .*\b(big|large))\b/.test(t), smaller = /\b(smaller|decrease|shrink|zoom out|make .*\bsmall)\b/.test(t);
    if ((bigger || smaller) && /\b(text|font|words|letters|writing|print|size)\b/.test(t) && !/\bbill|jar|shift\b/.test(t)) return R(bigger ? "Bigger text it is." : "Smaller text it is.", { textSize: bigger ? 1 : -1 });
    const rb = /\b(restore|bring back|put back|undelete|recover|get back)\b\s*(?:the |my |a )?(.*?)\s*(?:bill)?\s*(?:i deleted|that i deleted|from (?:the )?(?:trash|recently deleted))?\W*$/.exec(t);
    if (rb && !/\btab\b|\bsimple\b/.test(t)) {
      const now = ctx.now || Date.now(), list = T.billTrashList(S, now);
      const want = rb[2].replace(/\b(deleted|removed|old|last|bills?)\b/g, " ").replace(/\s+/g, " ").trim(), about = /\b(bills?|deleted|trash)\b/.test(t);
      const hit = want ? list.filter((x) => { const n = String(x.bill.name || "").toLowerCase(); return n && (n.indexOf(want) >= 0 || want.indexOf(n) >= 0); }) : about ? list.slice(0, 1) : [];
      if (!about && !hit.length) return null; // "when do I get back from break": not about a bill
      if (!list.length) return R("Recently Deleted is empty: there's no bill to bring back.");
      if (hit.length === 1) return R(`Put back <b>${esc(hit[0].bill.name || "the bill")}</b>.`, { restoreBill: hit[0].bill.id, memo: {} });
      if (want && !hit.length) return R(`I don't see <b>${esc(want)}</b> in Recently Deleted. It has ${list.map((x) => esc(x.bill.name || "a bill")).join(", ")}.`, { chips: list.slice(0, 3).map((x) => `Bring back ${x.bill.name || "the bill"}`) });
      return R(`Which one? ${hit.map((x) => esc(x.bill.name || "a bill")).join(", ")}.`, { chips: hit.slice(0, 3).map((x) => `Bring back ${x.bill.name || "the bill"}`) });
    }
    if (!on) return null;
    { // 12.17: which tabs show: both, Time only or Bills only. Hiding one only hides its tab: I still answer about it.
      const cur = T.simpleTabs(S), NM = { time: "Time", bills: "Bills" };
      const OPEN = { time: { label: "Open Time", go: "plan" }, bills: { label: "Open bills", go: "bills" } };
      const HIDE = /\b(hide|remove|get rid of|turn off|take away|close)\b( the| my)?/, SHOW = /\b(show|unhide|bring back|turn on|add|open)\b( the| my)?/;
      const tabQ = (w) => new RegExp(`${HIDE.source} ${w} tab\\b|^(please )?hide( the| my)? ${w}\\W*$`), tabS = (w) => new RegExp(`${SHOW.source} ${w} tab\\b|^(please )?(show|unhide|bring back)( the| my)? ${w}\\W*$`);
      let want = null;
      const only = /^(please )?(?:(?:show|use|switch to|set|keep)(?: me)? )?(?:(?:the|my) )?(time|bills?)(?: tab)? only\W*$|^(please )?(?:show |keep )?only(?: the| my)? (time|bills?)(?: tab)?\W*$/.exec(t);
      if (only) want = /time/.test(only[0]) ? "time" : "bills";
      else if (/^(please )?(show|use|turn on|bring back|i want) (me )?(the )?both( tabs)?\W*$|^both tabs\W*$|\b(show|use|turn on) (the )?(time and bills|bills and time)( tabs)?\b/.test(t)) want = "both";
      else if (tabQ("bills?").test(t)) want = cur === "bills" ? "!bills" : "time";
      else if (tabQ("time").test(t)) want = cur === "time" ? "!time" : "bills";
      else if (tabS("bills?").test(t)) want = cur === "time" ? "both" : "=bills";
      else if (tabS("time").test(t)) want = cur === "bills" ? "both" : "=time";
      if (want === "!bills" || want === "!time") { const k = want.slice(1); return R(`${NM[k]} is your only tab, so it stays. Say “${k === "bills" ? "time only" : "bills only"}” to switch, or “show both tabs”.`); }
      if (want === "=bills" || want === "=time") { const k = want.slice(1); return R(`Here's ${NM[k] === "Bills" ? "Bills" : "Time"}.`, { auto: true, actions: [OPEN[k]] }); }
      if (want && want === cur) return R(want === "both" ? "Both tabs already show: Time and Bills." : `Only the ${NM[want]} tab shows already. Say “show both tabs” to bring the other one back.`);
      if (want === "both") return R("Both tabs show now: Time and Bills.", { simpleTabs: "both" });
      if (want) return R(`Only the ${NM[want]} tab shows now. I can still answer about your ${want === "time" ? "bills" : "time"}. Say “show both tabs” to bring the other one back.`, { simpleTabs: want, auto: true, actions: [OPEN[want]] });
    }
    if (/\b(sign[- ]?in|log ?in|login|account) code\b|\bmy code\b|\bcode (to|for) (sign|log)/.test(t)) return R("Your sign-in code is in Settings → Account.", { auto: true, actions: [{ label: "Account", go: "setup", open: "acctCard" }] });
    if (/\bquiet (hours|time)\b|\bdo not disturb\b/.test(t)) return R("Quiet hours are in Settings → Notifications.", { auto: true, actions: [{ label: "Quiet hours", go: "setup", open: "notifCard" }] });
    if (/^(?:(?:please |can you |could you )?(?:open|show|go to|take me to|pull up|bring up)\s+)?(?:my |the )?settings?( page| menu)?\W*$|\b(open|change|show) (my |the )?settings\b/.test(t)) return R("Here are your settings.", { auto: true, actions: [{ label: "Settings", go: "setup" }] });
    if (/\b(messages?|msgs?|dms?|inbox|group chats?|chats?)\b|\b(send|text|message) (a |an )?(message|msg|text)\b|\btext (him|her|them|my)\b/.test(t) && !/\bbigger|smaller\b/.test(t)) return R("Messages are off in Simple mode.");
    if (/\b(events?|birthdays?|countdowns?|appointments?|personal calendar)\b/.test(t)) return R("Calendar events are off in Simple mode.");
    if (/\bjars?\b/.test(t) && /\bshar/.test(t)) return R("Shared jars are off in Simple mode.");
    if (/\b(pay ?checks?|pay ?days?|pay ?stubs?|stubs?|take[- ]?home|net pay|after tax(es)?|withholding|deductions?|direct deposit|w-?2|401 ?k|tax (refund|return)|refund|taxes)\b/.test(t.replace(/\b(before|pre)[- ]tax(es)?\b/g, ""))) return simplePayOff();
    if (/\b(am i|are we|do i) (work|working|on)\b|\bmy schedule\b|\bwhat days do i work\b|\bnext shift\b|\bwork (tomorrow|today|tonight)\b/.test(t)) return R("There's no schedule in Simple mode. I count 40 hours a week in 10-hour shifts.");
    // Pay per hour.
    if (/\b(pay|rate|wage)\b.*\b(per|an|a|each) hour\b|\bhourly (rate|pay|wage)\b|\b(make|earn|get) (an|a|per) hour\b|\bmy (pay )?rate\b/.test(t) && !/\d/.test(t)) {
      const base = +S.pay.base || 0, diff = +((S.pay.diffs || {})[S.schedule.kind] || 0);
      if (!(base > 0)) return R("What's your pay per hour? Just type the number, like 18.50.", { pending: "pay", keepAsk: true, memo: {} });
      return R(`You make <b>${M(base)}</b> an hour${diff ? `, plus a ${M(diff)} an hour shift differential` : ""}, before taxes.`, { chips: ["How much for a shift?", "Change my pay"], actions: [{ label: "Pay settings", go: "setup", open: "setPay" }] });
    }
    // Earnings: a shift, N shifts or days, N hours, or a week (40 hours). Always before taxes.
    const em = /\b(how much|what)\b.*\b(earn|make|get paid|get|pay|paid)\b|\bearn(ings)?\b|\bhow much (for|is|does|would)\b.*\b(shifts?|hours?|week|days?|nights?)\b/.test(t);
    if (em) {
      const hm = /(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:hours?|hrs?|h)\b/.exec(t), sm = new RegExp(`\\b(\\d+|${Object.keys(SHIFT_N).join("|")})\\s+(?:more\\s+)?(?:shifts?|days?|nights?)\\b`).exec(t);
      const wk = /\b(a|per|this|each|one|1) week\b|\bweekly\b/.test(t), one = /\b(a|per|my|one|each|this|that|1) shift\b|\bper day\b|\ba day\b/.test(t);
      let hours = null, label = "";
      const sh = T.shiftTimes(S), shiftH = sh ? Math.round(((sh.end - sh.start - (sh.lunchMin || 0)) / 60) * 100) / 100 : 10;
      if (hm) { hours = +hm[1]; label = `${plural(hours, "hour")}`; }
      else if (sm && !(one && !/^\d+$/.test(sm[1]) && SHIFT_N[sm[1]] === 1)) { const n = /^\d+$/.test(sm[1]) ? +sm[1] : SHIFT_N[sm[1]]; hours = n * shiftH; label = `${plural(n, "shift")} (${plural(Math.round(hours * 100) / 100, "hour")})`; }
      else if (wk) { hours = 40; label = "A week (40 hours)"; }
      else if (one) { hours = shiftH; label = `A ${Math.round(shiftH * 100) / 100}-hour shift`; }
      if (hours != null && hours > 0 && hours <= 400) {
        const base = +S.pay.base || 0;
        if (!(base > 0)) return R("What's your pay per hour? Just type the number, like 18.50.", { pending: "pay", keepAsk: true, memo: {} });
        const diff = +((S.pay.diffs || {})[S.schedule.kind] || 0), rate = base + diff;
        const cap = label.charAt(0).toUpperCase() + label.slice(1);
        return A(`${cap}: about <b>${M(Math.round(hours * rate * 100) / 100)}</b> before taxes.`, `At ${M(base)} an hour${diff ? ` plus ${M(diff)} an hour shift differential` : ""}.`,
          { chips: ["How much for a shift?", "How much for 4 shifts?"] });
      }
    }
    return null;
  }
  // 12.18: Savings on or off ("hide savings", "turn off my jars", "show savings"). The jars are kept either way.
  // Only short commands count, so "how much is in my savings" or "save $500" are left alone.
  function savingsSwitch(t, ctx) {
    if (!/\b(savings?|jars?)\b/.test(t) || /\$|\d/.test(t)) return null;
    const h = ((ctx.S && ctx.S.billCards) || {}).hide, on = !(Array.isArray(h) && h.indexOf("savings") >= 0);
    const N = "(?:(?:the|my|all|those|these) )?(?:savings?(?: (?:goals?|jars?))?|jars?)";
    const P = "^(?:please |can you |could you |i want to |i'd like to |let's )?";
    const OFF = new RegExp(`${P}(?:(?:turn|switch|shut) off|hide|disable|remove|get rid of|take away) ${N}(?: (?:for now|please))?\\W*$|${P}(?:turn|switch|shut) ${N} off\\W*$|^${N} off\\W*$|^no (?:more )?${N}\\W*$|^i don't (?:use|need|want) ${N}\\W*$`);
    const ON = new RegExp(`${P}(?:(?:turn|switch) (?:back )?on|show|unhide|enable|bring back|restore|put back) ${N}(?: (?:again|please))?\\W*$|${P}(?:turn|switch) ${N} (?:back )?on\\W*$|^${N} (?:back )?on\\W*$`);
    const off = OFF.test(t), show = !off && ON.test(t);
    if (!off && !show) return null;
    const open = { label: "Open Savings", go: "bills", sub: ctx.simple ? "list" : "goals" };
    if (off) return on ? R("Savings is off. Your jars are kept: say “show savings” to bring them back.", { savingsOn: false }) : R("Savings is already off. Say “show savings” to turn it back on.");
    return on ? R("Savings is already on.", { actions: [open] }) : R("Savings is back on.", { savingsOn: true, actions: [open] });
  }
  /* ---------- 12.21: Lists, gift lists and the 52-week challenge ----------
     "add milk, eggs and bread to groceries", "what's on my grocery list?", "check off milk", "remove eggs from
     groceries", "clear the checked ones", "make a packing list", "how much have I spent on gifts?", "how's my 52-week
     challenge?". Timely works out which list and which items; the app makes the change (r.list, r.chSave, r.chStart)
     and says what it did. */
  // Things that go together stay one item ("mac and cheese"), however the list is said.
  const LIST_KEEP = ["mac and cheese", "macaroni and cheese", "salt and pepper", "peanut butter and jelly", "bread and butter", "chips and salsa", "chips and dip", "rice and beans", "beans and rice",
    "fish and chips", "half and half", "pb and j", "cookies and cream", "pork and beans", "pen and paper", "nuts and bolts", "shampoo and conditioner", "milk and cookies", "oil and vinegar"];
  // "milk, eggs and bread" → ["milk", "eggs", "bread"].
  function listItemsIn(s) {
    let t = String(s || "").replace(/\s+/g, " ").trim();
    const keep = [];
    LIST_KEEP.forEach((k) => { t = t.replace(new RegExp(`\\b${escRe(k)}\\b`, "gi"), (m) => { keep.push(m); return `\u0001${keep.length - 1}\u0001`; }); });
    return t.split(/\s*(?:,|;|\n|\s&\s|\band also\b|\band\b|\bplus\b)\s*/i)
      .map((x) => x.replace(/\u0001(\d+)\u0001/g, (m, n) => keep[+n]).replace(/^(?:and|also|some|a|an|the|more|another)\s+/i, "").replace(/[.!?]+$/, "").trim())
      .filter((x) => x && !/^(?:too|also|as well|please|pls)$/i.test(x)).map((x) => x.slice(0, 80)).slice(0, 50);
  }
  const listsOf = (ctx) => (ctx.S && Array.isArray(ctx.S.lists) ? ctx.S.lists : []).filter((l) => l && l.id);
  const listKey = (s) => String(s || "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:the|my|our|a|an) /, "").replace(/\bto dos?\b|\btodos\b/g, "todo");
  const listBare = (s) => listKey(s).replace(/ (?:list|lists|checklist)$/, "").replace(/^(?:list|checklist)$/, "");
  const listStem = (s) => listBare(s).replace(/ies$/, "y").replace(/(?:es|s)$/, "");
  const GROC = ["grocery", "shopping", "store", "food", "supermarket", "market"];
  const LIST_NOT = /\b(?:bills?|payments?|subscriptions?|calendar|schedule|shifts?|jars?|goals?|savings|fund|group|chat|messages?|notifications?|reminders?|tabs?|settings|paychecks?|contacts?|mutuals?|badges?|balance|pay|time|upt|flex|standard)\b/;
  // The checklist (or gift list) with this name: "grocery list" finds Groceries, "shopping" finds it too.
  function listFind(ctx, name, gifts) {
    const n = listBare(name), st = listStem(name);
    if (!n) return null;
    const ls = listsOf(ctx).filter((l) => (gifts ? l.kind === "gifts" : l.kind !== "gifts"));
    const exact = ls.find((l) => listBare(l.name) === n) || ls.find((l) => listStem(l.name) === st);
    if (exact || LIST_NOT.test(n)) return exact || null;
    return (st.length >= 4 ? ls.find((l) => (listStem(l.name) + " ").indexOf(st + " ") === 0) : null)
      || (GROC.indexOf(st) >= 0 ? ls.find((l) => GROC.indexOf(listStem(l.name)) >= 0) : null) || null;
  }
  const listItems = (l) => (Array.isArray(l.items) ? l.items : []).filter((x) => x && x.id);
  function listItemFind(l, text) {
    const k = listKey(text), st = listStem(text), items = listItems(l);
    return items.find((x) => listKey(x.text) === k) || items.find((x) => listStem(x.text) === st) || null;
  }
  // A new list's name: "grocery list" → Groceries, "to do" → To-do, "packing" → Packing.
  function listName(s) {
    const k = listBare(s).replace(/^new /, "");
    if (/^(?:grocery|groceries|food|supermarket|grocery store)$/.test(k)) return "Groceries";
    if (/^(?:to ?do|todo|to dos|todos|things to do)$/.test(k)) return "To-do";
    if (/^(?:gift|gifts|present|presents)$/.test(k)) return "Gifts";
    const g = /^(christmas|xmas|holiday|birthday|hanukkah|wedding) (?:gift|gifts|present|presents|shopping)$/.exec(k);
    if (g) return `${g[1] === "xmas" ? "Christmas" : g[1].charAt(0).toUpperCase() + g[1].slice(1)} gifts`;
    return (k.charAt(0).toUpperCase() + k.slice(1)).slice(0, 30) || "List";
  }
  const listGifty = (s) => /\b(?:gifts?|presents?)\b/.test(listKey(s));
  const listSay = (a) => (a.length <= 1 ? a.join("") : a.length <= 8 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : `${a.slice(0, 6).join(", ")} and ${a.length - 6} more`);
  const listOff = "Lists aren't in Simple mode.";
  // What's on a list, in a sentence.
  function listTell(ctx, l) {
    const items = listItems(l), open = items.filter((x) => !x.done), done = items.length - open.length;
    const nm = `<b>${esc(l.name)}</b>`;
    const s = !items.length ? `${nm} is empty. Say something like “add milk to ${esc(l.name.toLowerCase())}”.`
      : !open.length ? `Everything on ${nm} is checked off (${plural(done, "item")}).`
      : `${nm} has ${open.length} left: ${listSay(open.map((x) => esc(x.text)))}.${done ? ` ${done} checked off.` : ""}`;
    const sh = l.shared ? ` <span class="muted small">Shared${l.shared.group ? ` with ${esc(l.shared.group.name)}` : ""}.</span>` : "";
    return R(`📝 ${s}${sh}`, { actions: [{ label: `Open ${l.name}`, openList: l.id }], memo: { topic: "list", lid: l.id, lname: l.name } });
  }
  // The list a follow-up means ("add eggs too", "check off milk"): the one we just talked about, or the only one.
  function listNow(ctx) {
    const m = ctx.memo || {}, ls = listsOf(ctx).filter((l) => l.kind !== "gifts");
    return (m.topic === "list" && (ls.find((l) => l.id === m.lid) || (m.lname && listFind(ctx, m.lname)))) || (ls.length === 1 ? ls[0] : null) || (ctx.listOn && ls.find((l) => l.id === ctx.listOn)) || null;
  }
  // Gift lists: what's spent, planned and left.
  function giftTell(ctx) {
    if (ctx.adminAs) return R("Gift lists are private, so I can't show them while you're logged in as someone else.");
    const gl = listsOf(ctx).filter((l) => l.kind === "gifts");
    if (!gl.length) return R(`🎁 You don't have a gift list yet. ${ctx.listsTab === false ? "Turn on Lists in Settings › Tabs, then tap" : "In Lists, tap"} <b>New</b> and pick <b>Gift list</b>: a budget for each person, checked off as you buy.`);
    const sum = (ppl) => { let spent = 0, plan = 0, budget = 0; ppl.forEach((p) => { budget += +p.budget || 0; (p.items || []).forEach((x) => { if (x.done) spent += +x.price || 0; else plan += +x.price || 0; }); }); return { spent, plan, budget }; };
    const lines = gl.slice(0, 3).map((l) => {
      const ppl = (Array.isArray(l.people) ? l.people : []).filter((p) => p && p.id), s = sum(ppl);
      const who = ppl.slice(0, 6).map((p) => { const q = sum([p]), b = +p.budget || 0; return `${esc(p.name)}: ${M(q.spent)}${b ? ` of ${M(b)}${q.spent > b ? ` (<b>${M(q.spent - b)} over</b>)` : ""}` : ""}`; });
      const toBuy = [].concat(...ppl.map((p) => (p.items || []).filter((x) => !x.done).map((x) => `${esc(x.text)}${x.price ? ` (${M(+x.price)})` : ""}`)));
      return `<b>${esc(l.name)}</b>: ${M(s.spent)} spent${s.budget ? ` of ${M(s.budget)}, ${s.spent > s.budget ? `<b>${M(s.spent - s.budget)} over</b>` : `${M(s.budget - s.spent)} left`}` : ""}.${who.length ? ` ${who.join(" · ")}.` : ""}${toBuy.length ? ` Still to buy: ${listSay(toBuy)}.` : ""}`;
    });
    return R(`🎁 ${lines.join("<br>")}`, { actions: [{ label: `Open ${gl[0].name}`, openList: gl[0].id }] });
  }
  // The 52-week challenge: how it's going, start one, or save a week.
  function chTell(ctx, lo) {
    const S = ctx.S, gl = (Array.isArray(S.goals) ? S.goals : []).filter((g) => g && g.id && g.ch && /^\d{4}-\d{2}-\d{2}$/.test(g.ch.start || ""));
    const off = ((S.billCards || {}).hide || []).indexOf("savings") >= 0;
    if (off) return R("Savings is off, so the 52-week challenge is hidden. Say “savings on” to bring your jars back.");
    const wantStart = /\b(?:start|begin|do|try|make|set up|create|join)\b/.test(lo) && !/\bhow\b/.test(lo);
    const st = (g) => {
      const start = T.dnum(g.ch.start), done = (Array.isArray(g.ch.weeks) ? g.ch.weeks : []).filter((n, i, a) => n >= 1 && n <= 52 && a.indexOf(n) === i);
      const week = ctx.today < start ? 0 : Math.min(52, Math.floor((ctx.today - start) / 7) + 1);
      const next = Array.from({ length: 52 }, (_, i) => i + 1).find((x) => done.indexOf(x) < 0) || null;
      return { week, n: done.length, next, done, behind: Math.max(0, week - 1 - done.length), ahead: Math.max(0, done.length - week) };
    };
    const live = gl.filter((g) => st(g).n < 52);
    if (wantStart && !live.length) return R("", { chStart: true, memo: {} });
    if (!gl.length) return R("💰 The 52-week challenge: put away $1 the first week, $2 the next, up to $52 in week 52. That's $1,378 in a year. Want to start one?", { actions: [{ label: "Start the challenge", chStart: true }] });
    const g = live[0] || gl[0], s = st(g);
    const sv = /\b(?:save|saved|put (?:away|in)|add|added|did|done with|paid)\b/.test(lo) && /\b(?:this week|week \d{1,2}|next week'?s?|this week'?s)\b/.test(lo);
    if (sv) {
      const wm = /\bweek (\d{1,2})\b/.exec(lo), n = wm ? +wm[1] : s.next;
      if (!n || n < 1 || n > 52) return R("Pick a week from 1 to 52.");
      if (s.done.indexOf(n) >= 0) return R(`Week ${n} is already saved in <b>${esc(g.name)}</b>.${s.next ? ` The next one is week ${s.next}: $${s.next}.` : ""}`);
      return R("", { chSave: { id: g.id, n }, memo: {} });
    }
    if (s.n >= 52) return R(`🎉 <b>${esc(g.name)}</b>: all 52 weeks are saved, ${M(+g.saved || 0)} in all. You did it!`);
    const how = s.ahead ? `${plural(s.ahead, "week")} ahead` : s.behind ? `${plural(s.behind, "week")} behind` : "on track";
    return R(`💰 <b>${esc(g.name)}</b>: week ${s.week || 1} of 52, ${how}. ${M(+g.saved || 0)} of $1,378 saved (${s.n} of 52 weeks). Next up: week ${s.next}, $${s.next}.`,
      { actions: [{ label: `Save week ${s.next} · $${s.next}`, chSave: { id: g.id, n: s.next } }, { label: "Open it", goal: g.id }] });
  }
  // "add milk" with no list named, when nothing else understood it: Timely offers your lists (nothing changes until you pick one).
  function listLoose(ctx) {
    if (ctx.simple) return null;
    const o = String(ctx._orig || "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/^(?:please |can you |could you )+/i, "").replace(/[.!?]+$/, "");
    const m = /^(?:add|put)\s+(.+)$/i.exec(o), cl = listsOf(ctx).filter((l) => l.kind !== "gifts");
    if (!m || !cl.length || /[@#$\d]/.test(m[1]) || LIST_NOT.test(listKey(m[1])) || m[1].length > 60) return null;
    const items = listItemsIn(m[1]); if (!items.length || items.length > 8) return null;
    const l0 = listNow(ctx), pick = l0 ? [l0].concat(cl.filter((x) => x !== l0)) : cl;
    return R(`📝 Want me to add ${listSay(items.map((x) => `“${esc(x)}”`))} to a list? Pick one:`, { chips: pick.slice(0, 3).map((x) => `Add ${items.join(", ")} to ${x.name}`.slice(0, 70)), chipsMax: 3 });
  }
  function listAsk(t, ctx) {
    const o = String(ctx._orig || t).replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim()
      .replace(/^(?:hey |ok |okay |yo )?(?:timely[,!]? )?(?:please |pls |can you |could you |would you |can u |will you |i need you to |go ahead and )*/i, "")
      .replace(/(?:,? (?:please|pls|thanks|thank you|for me|real quick))+\W*$/i, "").replace(/[.!]+$/, "");
    const lo = o.toLowerCase(), memo = ctx.memo || {}, simple = !!ctx.simple, ls = listsOf(ctx);
    const NOT = LIST_NOT;
    const money = /^\$|\$\d|\b\d+(?:\.\d+)?\s*(?:h|hr|hrs|hours?|min|mins|minutes?|dollars?|bucks|days?)\b/;
    // The 52-week challenge (Simple mode too: it's a savings jar).
    if (/\b52[- ]?weeks?\b|\b(?:savings|weekly|money) challenge\b|\bweek(?:ly)? savings challenge\b/.test(lo)) return chTell(ctx, lo);
    // Gift lists.
    if (/\b(?:gifts?|presents?)\b/.test(lo) && !/\bgift ?cards?\b/.test(lo) && /\b(?:budget|spent|spend|spending|left|how much|total|over|bought|buy|ideas?|list|lists)\b/.test(lo)
      && !/^(?:make|start|create|new|add|put)\b/.test(lo)) return simple ? R(listOff) : giftTell(ctx);
    const listy = /\b(?:grocer(?:y|ies)|shopping list|to-?do list|packing list|checklists?|lists?)\b/.test(lo);
    // All your lists.
    if (/^(?:(?:what|which|show(?: me)?|see|open)\s+(?:are\s+)?(?:all\s+)?(?:of\s+)?(?:my|the|our)\s+lists|(?:what|which) lists do (?:i|we) have|my lists|lists|how many lists do i have)\W*$/.test(lo)) {
      if (simple) return R(listOff);
      const cl = ls.filter((l) => !(l.kind === "gifts" && ctx.adminAs));
      if (!cl.length) return R(`📝 You don't have any lists yet. ${ctx.listsTab === false ? "Turn on Lists in Settings › Tabs, or just say" : "Say"} “add milk to groceries” and I'll start one.`);
      return R(`📝 You have ${plural(cl.length, "list")}: ${listSay(cl.map((l) => `<b>${esc(l.name)}</b>${l.kind === "gifts" ? " (gifts)" : ` (${listItems(l).filter((x) => !x.done).length} left)`}`))}.`,
        { actions: [{ label: "Open Lists", openList: cl[0].id }] });
    }
    // Make a list: "make a grocery list", "start a new list called hardware", "create a gift list".
    let m = /^(?:make|start|create|begin|set up|new)\s+(?:me\s+)?(?:a\s+|an\s+|my\s+)?(?:new\s+)?(?:(.+?)\s+)?(?:list|checklist)(?:\s+(?:called|named|for)\s+(.+?))?\W*$/i.exec(o);
    if (m && (m[1] || m[2]) && !NOT.test(listKey(m[1] || "")) && !/^(?:bill|shift|to-?do list of)$/.test(listKey(m[1] || ""))) {
      if (simple) return R(listOff);
      const raw = m[2] || m[1], gifts = listGifty(raw) || (m[1] && listGifty(m[1])), name = listName(m[2] ? m[2] : raw);
      const have = listFind(ctx, name, gifts);
      if (have && listBare(have.name) === listBare(name)) return R(`📝 You already have <b>${esc(have.name)}</b>.`, { actions: [{ label: `Open ${have.name}`, openList: have.id }], memo: { topic: "list", lid: have.id, lname: have.name } });
      return R("", { list: { op: "make", name: gifts && !/gift/i.test(name) ? `${name} gifts`.slice(0, 30) : name, kind: gifts ? "gifts" : "check" }, memo: { topic: "list", lname: name } });
    }
    // Add: "add milk and eggs to groceries", "put bread on the shopping list".
    m = /^(?:add|put|throw|stick|toss|write down|write|jot down|jot|i need|we need)\s+(.+?)\s+(?:to|on|onto|in|into)\s+(?:the |my |our |a )?(.+?)\W*$/i.exec(o);
    if (m && !money.test(m[1]) && !/^[\d.,\s]+$/.test(m[1]) && !/^(?:me|us|him|her|them|someone|people|everyone)\b/i.test(m[1])) {
      const target = m[2], k = listKey(target);
      if ((/^(?:list|checklist|lists)$/.test(k) || (memo.topic === "list" && /^(?:it|that|this|that list|this list|that one|this one|same list|same one)$/.test(k))) && !NOT.test(listKey(m[1]))) {
        if (simple) return R(listOff);
        const cl = ls.filter((x) => x.kind !== "gifts"), l0 = listNow(ctx), items = listItemsIn(m[1]);
        if (items.length && (l0 || !cl.length)) {
          const nm = l0 ? l0.name : "List";
          return R("", { list: { op: "add", id: l0 ? l0.id : null, name: nm, items }, memo: { topic: "list", lid: l0 ? l0.id : null, lname: nm } });
        }
        if (items.length) return R(`📝 Which list? You have ${listSay(cl.map((x) => `<b>${esc(x.name)}</b>`))}.`, { chips: cl.slice(0, 3).map((x) => `Add ${items.join(", ")} to ${x.name}`.slice(0, 60)), chipsMax: 3 });
      }
      const l = listFind(ctx, target);
      const newOk = !l && !NOT.test(k) && (/\b(?:list|checklist)$/.test(k) || GROC.indexOf(listStem(target)) >= 0 || /^grocer/.test(k));
      if (l || newOk) {
        if (simple) return R(listOff);
        const items = listItemsIn(m[1]);
        if (items.length) return R("", { list: { op: "add", id: l ? l.id : null, name: l ? l.name : listName(target), items }, memo: { topic: "list", lid: l ? l.id : null, lname: l ? l.name : listName(target) } });
      }
    }
    // A follow-up: "add eggs too", "also bread".
    m = memo.topic === "list" ? /^(?:and |also |oh and )?(?:add|put|plus|also)\s+(.+?)(?:\s+(?:too|as well|also))?\W*$/i.exec(o) : null;
    if (m && !money.test(m[1]) && !NOT.test(listKey(m[1]))) {
      if (simple) return R(listOff);
      const l = listNow(ctx), items = listItemsIn(m[1]);
      if (items.length && (l || memo.lname)) return R("", { list: { op: "add", id: l ? l.id : null, name: l ? l.name : memo.lname, items }, memo: { topic: "list", lid: l ? l.id : null, lname: l ? l.name : memo.lname } });
    }
    // Check off: "check off milk", "cross eggs off the grocery list", "mark bread as bought".
    {
      let what = null, where = null, un = false, soft = false, x;
      if ((x = /^(?:check|cross|tick)\s+off\s+(.+)$/i.exec(o))) what = x[1];
      else if ((x = /^(?:check|cross|tick)\s+(.+?)\s+off(?:\s+(?:of\s+)?(.+))?$/i.exec(o))) { what = x[1]; where = x[2] || null; }
      else if ((x = /^mark\s+(.+?)\s+(?:as\s+)?(?:done|bought|got|gotten|complete|completed|purchased|checked(?: off)?)(?:\s+(?:on|in)\s+(.+))?$/i.exec(o))) { what = x[1]; where = x[2] || null; soft = true; }
      else if ((x = /^(?:un-?check|un-?tick)\s+(.+)$/i.exec(o))) { what = x[1]; un = true; }
      else if ((x = /^(?:i |we |just )*(?:got|bought|picked up|grabbed)\s+(?:the\s+|some\s+)?(.+)$/i.exec(o)) && !money.test(x[1])) { what = x[1]; soft = true; }
      if (what && !where) { const w = /^(.+?)\s+(?:on|from|in|off(?: of)?)\s+(.+)$/i.exec(what); if (w && (listFind(ctx, w[2]) || /\b(?:list|checklist)$/.test(listKey(w[2])))) { what = w[1]; where = w[2]; } }
      m = what ? [null, what, where, un, soft] : null;
    }
    if (m) {
      const un = m[3], soft = m[4], what = m[1], tl = m[2] ? listFind(ctx, m[2]) || (/^(?:list|checklist)$/.test(listKey(m[2])) ? listNow(ctx) : null) : null;
      if (m[2] && !tl && !/\b(?:list|checklist)$/.test(listKey(m[2]))) return null;
      const names = listItemsIn(what), pool = tl ? [tl] : [listNow(ctx)].concat(ls.filter((l) => l.kind !== "gifts")).filter(Boolean);
      const l = pool.find((x) => names.some((n) => listItemFind(x, n)));
      if (!l) return (tl || listy || (!soft && pool.length)) && names.length ? (simple ? R(listOff) : R(`I don't see ${listSay(names.map((n) => `“${esc(n)}”`))} on ${tl ? `<b>${esc(tl.name)}</b>` : "your lists"}.`)) : null;
      if (simple) return R(listOff);
      const found = names.map((n) => listItemFind(l, n)).filter(Boolean);
      return R("", { list: { op: un ? "uncheck" : "check", id: l.id, name: l.name, ids: found.map((x) => x.id), miss: names.filter((n) => !listItemFind(l, n)) }, memo: { topic: "list", lid: l.id, lname: l.name } });
    }
    // What's on a list: "what's on my grocery list?", "what's left on groceries", "show me the shopping list".
    m = /^(?:what(?:'s| is| do (?:i|we) (?:have|need|still need))?|whats|show(?: me)?|read(?: me)?|open|see|view|check|tell me)\s+(?:what(?:'s| is)\s+)?(?:still\s+)?(?:left\s+)?(?:on|in|for|from|at)?\s*(?:the |my |our )?(.+?)\W*$/i.exec(o);
    if (m && !NOT.test(listKey(m[1]))) {
      const l = listFind(ctx, m[1]);
      if (l) return simple ? R(listOff) : listTell(ctx, l);
      if (/\b(?:list|checklist)$/.test(listKey(m[1]))) {
        if (simple) return R(listOff);
        const cl = ls.filter((x) => x.kind !== "gifts"), bare = listBare(m[1]) === "", l0 = bare ? listNow(ctx) : null;
        if (l0) return listTell(ctx, l0);
        if (bare && cl.length > 1) return R(`📝 Which one? You have ${listSay(cl.map((x) => `<b>${esc(x.name)}</b>`))}.`, { chips: cl.slice(0, 3).map((x) => `What's on ${x.name}?`), chipsMax: 3 });
        if (bare) return R("📝 You don't have any lists yet. Say “add milk to groceries” and I'll start one.");
        return R(`📝 You don't have a list called ${esc(listName(m[1]))} yet. Say “add milk to ${esc(listName(m[1]).toLowerCase())}” and I'll start one.`);
      }
    }
    // Clear the checked ones: "clear checked", "clear the done items from groceries".
    m = /^(?:clear|remove|delete|clean up|get rid of|empty|take off)\s+(?:out\s+)?(?:all\s+)?(?:of\s+)?(?:the\s+|my\s+)?(?:checked(?: off)?|done|crossed off|completed|bought)(?:\s+(?:items|things|ones|stuff))?(?:\s+(?:on|from|in|off(?: of)?)\s+(?:the |my |our )?(.+?))?\W*$/i.exec(o);
    if (m) {
      const l = m[1] ? listFind(ctx, m[1]) : listNow(ctx) || ls.filter((x) => x.kind !== "gifts").find((x) => listItems(x).some((y) => y.done));
      if (!l) return m[1] && !/\b(?:list|checklist)$/.test(listKey(m[1])) ? null : R(simple ? listOff : "Which list? Say something like “clear checked on groceries”.");
      if (simple) return R(listOff);
      return R("", { list: { op: "clear", id: l.id, name: l.name }, memo: { topic: "list", lid: l.id, lname: l.name } });
    }
    // Remove: "remove eggs from groceries", "take the milk off the list".
    m = /^(?:remove|delete|take|scratch|drop|erase|cross out)\s+(.+?)\s+(?:off(?: of)?|from|out of)\s+(?:the |my |our )?(.+?)\W*$/i.exec(o);
    if (m) {
      const k = listKey(m[2]), l = listFind(ctx, m[2]) || (/^(?:list|checklist)$/.test(k) ? listNow(ctx) : null);
      if (!l) return null;
      if (simple) return R(listOff);
      const names = listItemsIn(m[1]), found = names.map((n) => listItemFind(l, n)).filter(Boolean);
      if (!found.length) return R(`I don't see ${listSay(names.map((n) => `“${esc(n)}”`))} on <b>${esc(l.name)}</b>.`, { memo: { topic: "list", lid: l.id, lname: l.name } });
      return R("", { list: { op: "remove", id: l.id, name: l.name, ids: found.map((x) => x.id), miss: names.filter((n) => !listItemFind(l, n)) }, memo: { topic: "list", lid: l.id, lname: l.name } });
    }
    // Simple mode: anything else that's plainly about a list.
    if (simple && listy && /\b(?:add|put|check|cross|show|what|my|the)\b/.test(lo) && !NOT.test(lo)) return R(listOff);
    return null;
  }
  function inner(t, ctx) {
    ctx.memo = ctx.memo || {};
    const memo = ctx.memo;
    // Timely asked what to send: this reply is the message, word for word.
    if (memo.topic === "msgto") {
      const raw = String(ctx._orig || t).trim();
      if (/^(cancel|never ?mind|nvm|stop|forget it|don'?t send( it)?|no thanks?|nope)\W*$/i.test(raw)) return R(`Okay, I won't send anything to <b>${esc(memo.name)}</b>.`, { memo: {} });
      return R("", { sendMsg: { to: memo.who, name: memo.name, text: raw.slice(0, 500) }, memo: {} });
    }
    // Teaching Timely, and what it learned ("when I say X I mean Y", "what have you learned?").
    { const tc = teaching(ctx, t); if (tc) return tc; }
    // 12.21: lists, gift lists and the 52-week challenge (before Simple mode's words: "put simple syrup on the list").
    { const lt = listAsk(t, ctx); if (lt) return lt; }
    // 12.17: Simple mode on or off (either mode), and what Simple mode answers its own way.
    { const sm = simpleMode(t, ctx); if (sm) return sm; }
    // 12.18: Savings on or off.
    { const sv = savingsSwitch(t, ctx); if (sv) return sv; }
    // "I was 7 minutes late", "left 20 min early": same as clocking in/out at that time.
    {
      const lm = /\b(\d{1,3})\s*(?:min(?:ute)?s?|m)\s+(late|early)\b/.exec(t);
      if (lm && !/\b(if|leave at|leaving at)\b/.test(t) && (lm[2] === "late" || /\b(left|leave|leaving|clock(?:ed)? out|went home|got off)\b/.test(t))) {
        const sc = ctx.S.schedule, n = +lm[1];
        if (lm[2] === "late") return punch(ctx, T.parseTime(sc.start) + n, false);
        const endT = T.parseTime(sc.end);
        return punch(ctx, (endT - n + 1440) % 1440, true);
      }
    }
    // "this weekend" / "next weekend" → the Saturday and Sunday.
    t = t.replace(/\b(this|next|the) weekend\b/, (m0, w) => {
      let sat = ctx.today; while (T.weekday(sat) !== 6) sat++;
      if (w === "next" && sat - ctx.today < 7 && T.weekday(ctx.today) !== 0) sat += 7;
      return `${md(sat).toLowerCase()} to ${md(sat + 1).toLowerCase()}`;
    });
    const fdx = T.findDates(t, ctx.today);
    const dates = fdx.dates, items = fdx.items;
    if (!dates.length && /\b(call(ing|ed)? ?(off|out)|take|taking|request|book|swap|cover|post|off|work|working|scheduled|vet|pick up)\b/.test(t) && !/\bholiday pay\b|\bhow much\b/.test(t)) {
      const h = holidayDates(t, ctx);
      if (h) { dates.push(h.dn); items.push({ dn: h.dn, idx: Math.max(0, t.search(/christmas|xmas|new ?year|thanksgiving|4th|fourth|independence|july|memorial|labor|mlk|martin/)) }); }
    }
    const times = T.findTimes(t);
    const dur = T.findDuration(t);
    const kind = kindOf(t);
    // "that day", "that shift": the day we were just talking about.
    if (!dates.length && memo.dn != null && /\b(that|the same|this) (day|shift|night)\b/.test(t) && !/\b(this|next) week\b/.test(t)) dates.push(memo.dn);
    // Reminders and notifications.
    // "Can I swap Saturday and use time for Thursday?": a swap plus time off.
    if (items.length >= 2 && /\bswap/.test(t) && /\b(use|using|time|pto|upt|flex(ible)?|standard|call(ing)? (off|out)|take|taking|off)\b/.test(t.replace(/\bswap\w*\b/g, ""))) {
      const sIdx = t.search(/\bswap/);
      const swapDays = items.filter((it) => it.idx > sIdx).slice(0, 1).map((it) => it.dn);
      if (!swapDays.length) swapDays.push(items[0].dn);
      const others = items.map((it) => it.dn).filter((d) => swapDays.indexOf(d) < 0);
      return swapPlusTime(ctx, swapDays[0], others);
    }
    // "leave at 3", "what about 3?": a bare hour.
    if (!times.length) {
      const bare = /\b(?:at|about|by|around)\s+(\d{1,2})\b(?!\s*(?:h|hr|hrs|hours?|m|min|mins|minutes|st|nd|rd|th|%|\/))/.exec(t);
      if (bare && +bare[1] >= 1 && +bare[1] <= 12) times.push({ min: (+bare[1] % 12) * 60, ampm: false });
    }
    if (memo.topic === "remindwhen" && !/\bremind/.test(t) && /\b(in \d|in (a|an|one|a few|a couple)\b|at \d|tomorrow|tonight|before (my |the |next )?shift|\d\s*(am|pm))/.test(t) && !/^(what|how|when|why|who|which|can|could|should|is|are|do|does|did|will)\b/.test(t)) {
      const what = String(memo.text || "do it");
      t = `remind me ${/^about /.test(what) ? what : "to " + what} ${t}`;
    }
    // Group chats and shared bills.
    const cr = chatRemind(ctx, t, dates, times);
    if (cr) return cr;
    const io = iou(ctx, t);
    if (io) return io;
    const so = social(ctx, t);
    if (so) return so;
    // Messages between people.
    const bt = billTo(ctx, t);
    if (bt) return bt;
    // "Send a message to Sam" → Timely asks what to say, then sends it. With the words included, it sends right away.
    const sendTo = /^(?:please |can you |could you |can u )?(?:(?:send|write)\s+(?:a\s+|an\s+|another\s+)?(?:message|msg|text|dm)\s+(?:to\s+)?|(?:message|text|dm)\s+)(@?[a-z0-9_.-]{3,20}|#[a-z0-9]{6})\b(?:\s*(?:saying|that says|and say|to say|:|,|-)\s*|\s+)?(.*)$/i.exec(ctx._raw || t);
    if (sendTo && !/^(me|my|myself|the|a|an|timely|you|him|her|them|us|it|everyone|to|about)$/i.test(sendTo[1])) {
      const who = sendTo[1], name = who.replace(/^@/, "");
      const words = ((ctx._orig || "").match(new RegExp(`${escRe(who)}\\b(?:\\s*(?:saying|that says|and say|to say|:|,|-)\\s*|\\s+)?(.*)$`, "i")) || [])[1] || sendTo[2] || "";
      if (!words.trim()) return R(`Sure! What would you like to message <b>${esc(name)}</b>?`, { memo: { topic: "msgto", who, name }, chips: ["Cancel"] });
      return R("", { sendMsg: { to: who, name, text: words.trim().slice(0, 500) }, memo: {} });
    }
    const toWho = /^(?:please |can you |could you )?(?:message|text|dm|chat with|send a message to|write to|tell|ask|let)\s+(@?[a-z0-9_.-]{3,20}|#[a-z0-9]{6})\b\s*(?:know\s+)?(?:saying|that|to say|:|,)?\s*(.*)$/i.exec(ctx._raw || t);
    if (toWho && !/^(me|my|the|a|an|timely|you|him|her|them|us|it|everyone)$/i.test(toWho[1]) && (/^(message|text|dm|chat|send|write)/.test(t) || /^@|^#/.test(toWho[1]) || toWho[2])) {
      const w = toWho[1], who = /^[@#]/.test(w) ? w : "@" + w;
      let draft = (toWho[2] || "").trim();
      if (/^(my )?(schedule|shifts|week)\b/.test(draft.toLowerCase()) || /\bshare my (schedule|shifts|week)\b/.test(t)) draft = shareText("week", ctx);
      else if (/^(my )?(next )?day off\b/.test(draft.toLowerCase())) draft = shareText("off", ctx);
      else if (/^when i get off\b/.test(draft.toLowerCase())) draft = shareText("getoff", ctx);
      else if (draft) draft = draft.charAt(0).toUpperCase() + draft.slice(1);
      return R(draft ? `💬 I wrote it for you to <b>${esc(who)}</b>: “${esc(draft)}”. Check it, then tap <b>Send</b>.` : `💬 Opening your chat with <b>${esc(who)}</b>…`,
        { actions: [{ label: "Open messages", go: "messages", with: w, draft }], auto: true });
    }
    const share = /\bshare my (schedule|shifts|week|next day off|day off) with (@?[a-z0-9_.-]{3,20}|#[a-z0-9]{6})\b/i.exec(ctx._raw || t);
    if (share) {
      const draft = shareText(/off/.test(share[1]) ? "off" : "week", ctx);
      return R(`💬 Here's the message for <b>${esc(bare(share[2]))}</b>: “${esc(draft)}”. Tap <b>Send</b> if it looks right.`, { actions: [{ label: "Open messages", go: "messages", with: share[2], draft }], auto: true });
    }
    if (/\b(sign[- ]?in|log[- ]?in) code\b|\b(sign|log) ?in\b.*\b(id|another|other|new) (phone|device)\b|\buse my id\b|\b(developer|dev) mode\b|\badmin (panel|mode)\b|\b(all|see|list) (the )?users\b|\bpasskeys?\b|\bface ?id\b|\bfingerprint\b|\b(sign|log)(ged)? ?(me )?out\b|\b(my|which|signed[- ]in) devices\b|\btwo (phones|devices)\b|\b2 (phones|devices)\b|\bswitch accounts?\b/.test(t)) {
      const dev = /\b(developer|dev|admin|users)\b/.test(t);
      if (dev) return R("🛠 The <b>Admin panel</b> is in <b>More → 🛠 Admin</b> (only admins see it, and it needs the admin PIN). Tap someone to log in as them, edit their data or see their sign-ins.", { actions: [{ label: "Open Admin panel", go: "admin" }] });
      if (/\b(passkeys?|face ?id|fingerprint)\b/.test(t)) return R("🔐 Turn on <b>Face ID / fingerprint sign-in</b> in <b>Settings → Account → Sign-in &amp; devices</b>. Then you log in with your username and your face or finger, no code to type. Your face or fingerprint stays on your phone.",
        { actions: [{ label: "Open Account settings", go: "setup", open: "acctCard" }] });
      if (/\b(sign|log)(ged)? ?(me )?out\b|\bdevices\b|\b(two|2) (phones|devices)\b/.test(t)) return R("📱 Your account can be signed in on <b>2 devices</b> at once. See both in <b>Settings → Account → Sign-in &amp; devices</b>, where you can sign one out or sign out of this one. Signing in on a third asks which one to sign out.",
        { actions: [{ label: "Open Account settings", go: "setup", open: "acctCard" }] });
      return R("🔑 On a new device, tap <b>Log in</b> and enter your <b>username</b> (or User ID), then use <b>Face ID</b> if it's on, or your <b>sign-in code</b>. The code is in <b>Settings → Account → 🔑 Sign-in code</b> on the device you already use. Keep it private. Your account can be on 2 devices at once.",
        { actions: [{ label: "Open Account settings", go: "setup", open: "acctCard" }] });
    }
    if (/\b(open|show|check|see|go to|read)\b.*\b(messages|inbox|chats|dms)\b|^(messages|inbox|chats|dms)\W*$|\b(any|new|unread) (messages|texts|dms)\b|\b(what'?s|what is|show|find) my (user ?)?(id|username|user name)\b|\b(change|set|pick) my username\b/.test(t)) {
      const idq = /\b(id|username|user name)\b/.test(t);
      return R(idq ? "💬 Your ID and username are at the top of Messages. Share either one so people can message you." : "💬 Opening your messages…", { actions: [{ label: "Open messages", go: "messages" }], auto: true });
    }
    const rm = reminders(ctx, t, dates, times);
    if (rm) return rm;


    // 12.20: "undo" takes back your last change (the app keeps the list); "undo rent" picks the newest change to Rent.
    {
      const um = t.match(/^(?:oops|whoops)?\W*(?:please\W+)?(?:undo|take (?:that|it) back|reverse (?:that|it)|revert (?:that|it))\b(.*)$/);
      if (um) {
        const rest = um[1].replace(/\b(that|it|this|the|my|last|latest|change|changes|thing|one|before|again|more|please|pls|what|i|just|did|done|paying|paid|pay|payment|marking|marked|mark|deleting|deleted|delete|on|for|of|to|bill|amount|now|back|too|also|then|you|from)\b/g, " ")
          .replace(/[^a-z0-9$.' -]/g, " ").replace(/\s+/g, " ").trim().replace(/^[^a-z0-9$]+|[^a-z0-9]+$/g, "");
        return R("", rest ? { undo: true, undoWhat: rest } : { undo: true });
      }
    }
    // Small talk, feelings, and talk about Timely itself (in its personality and mood).
    { const tk = talk(ctx, t); if (tk) return tk; }
    if (/what can you change|what can you set|commands/.test(t)) return commandHelp();
    if (/\bhelp\b|what can you do|what do you do/.test(t)) return R(help(nameOf(ctx), ctx.S.bot, voiceOf(ctx)), { chips: usual(ctx, 6), small: true });
    if (/\b(show me around|give me a tour|take the tour|start the tour|tour|walk ?through|how does (this|the) (site|app) work)\b/.test(t)) return R("Sure! Tap below and I'll show you around.", { actions: [{ label: "Start the tour", go: "tour" }] });
    if (/\b(copy|paste|move|transfer|share|send|bring)\b.*\b(my )?(data|info|setup|settings|code)\b|\bdata code\b|\b(backup|back up|restore)\b|\b(another|new|other) (phone|device)\b|\bhome ?screen app\b/.test(t)) return R("Your data is saved in your account. To open it on another phone, tap <b>Log in</b> there and use your username with Face ID or your <b>🔑 sign-in code</b> (Settings → Account). Your account can be on 2 devices at once. You can also use <b>Settings → Backup &amp; data → Other ways → Copy my data</b> and paste that code on the other device.", { actions: [{ label: "Open Account settings", go: "setup", open: "acctCard" }, { label: "Open Backup & data", go: "backup" }] });
    // "I said money", "I meant Friday": redo the last question that way.
    { const cm = /^(?:no,? |nope,? |sorry,? )?(?:i said|i meant|i mean|meant|i was asking about|i asked about)\s+(.+?)[.!?]*$/.exec(t);
      if (cm && memo.lastQ && !ctx._retry) {
        const w = cm[1];
        let q2 = memo.lastQ;
        const swap = [[/\b(money|cash|dollars)\b/, /\b(time off|time|pto|upt|hours)\b/], [/\b(time|time off|pto|upt|hours)\b/, /\b(money|cash|dollars)\b/]];
        let done = false;
        swap.forEach(([want, from]) => { if (!done && want.test(w) && from.test(q2)) { q2 = q2.replace(from, w); done = true; } });
        if (!done && T.findDates(w, ctx.today).dates.length) { q2 = q2.replace(/\b(today|tonight|tomorrow|(this |next )?(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?)(day)?|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(st|nd|rd|th)?)\b/, w); done = true; }
        if (!done && !new RegExp(`\\b${w.replace(/[^a-z0-9 ]/g, "")}\\b`).test(q2)) q2 = `${q2} ${w}`;
        const r2 = innerAs(q2, ctx);
        r2.html = `Sorry about that! Here's “${esc(q2)}”:<br>` + r2.html;
        return r2;
      }
    }
    // Timely asked a yes/no question last time.
    if (memo.offer && /^(?:(?:yes|yeah|yea|yep|yup|ya|sure|ok|okay|please|do it|go ahead|y|sounds good|alright|go for it|let'?s do it|absolutely|definitely|of course|why not|yes please|ok do it|okay do it|remember (?:that|it))\b[\s!.,]*)+(?:please)?[\s!.]*$/.test(t)) {
      const o = memo.offer;
      ctx.memo = Object.assign({}, memo, { offer: null });
      if (o.learn) return R(say(ctx, { classic: `📝 Got it! Next time you say “${esc(o.learn.p)}”, I'll know you mean “${esc(o.learn.q)}”.`, chill: `📝 Noted: “${esc(o.learn.p)}” means “${esc(o.learn.q)}”.`, hype: `📝 Learned it! “${esc(o.learn.p)}” = “${esc(o.learn.q)}”! 🧠🔥`, direct: `📝 Saved: “${esc(o.learn.p)}” = “${esc(o.learn.q)}”.`, funny: `📝 Learned! “${esc(o.learn.p)}” means “${esc(o.learn.q)}”. My brain grew a little. 🧠` }),
        { apply: learnApply(o.learn.p, o.learn.q, ctx.today), chips: ["What have you learned?"], memo: { lastQ: memo.lastQ, topic: memo.topic, dn: memo.dn }, mood: "proud", small: true });
      if (o.go) return R(o.say || "On it!", { actions: [o.go], auto: true, memo: { topic: memo.topic, dn: memo.dn } });
      return innerAs(String(o.q).toLowerCase().replace(/[?!.]+$/, ""), ctx, false);
    }
    if (memo.offer && /^(no|nope|nah|not now|no thanks|n|maybe later|i'?m good|don'?t|do not|skip( it)?|leave it)\b/.test(t)) return R(memo.offer.learn ? say(ctx, { classic: "Okay, I won't remember that one.", direct: "OK.", funny: "Okay! Erasing my notes. 🧽" }) : say(ctx, { classic: "Okay! Do you have any other questions?", chill: "All good.", hype: "No worries! What's next? 🙌", direct: "OK.", funny: "Okay! I'll pretend I never asked. 😄" }), { chips: usual(ctx, 3), memo: { topic: memo.topic, dn: memo.dn, lastQ: memo.lastQ }, small: true });
    if (/^(huh|what|wdym|i don'?t (get it|understand)|confused|i'?m confused|what do you mean|that doesn'?t make sense)\W*$/.test(t)) {
      if (memo.lastQ && !ctx._retry) {
        const r2 = innerAs(memo.lastQ, ctx);
        if (r2 && !r2.fallback) { r2.html = `Sorry, let me try again. You asked “${esc(memo.lastQ)}”:<br>` + r2.html; return r2; }
      }
      if (!memo.lastQ) return R(say(ctx, { classic: "What would you like to know? 🙂 Ask me about your time off, pay, bills or schedule.", chill: "What's on your mind?", hype: "Ask me ANYTHING! 🙌", direct: "What do you want to know?", funny: "Huh? Huh to you too! 😄 What would you like to know?" }), { chips: usual(ctx, 4), chipsMax: 4, small: true, mood: "thinking" });
      return R(say(ctx, { classic: "Sorry about that! Try asking it a different way, or tap one of these:", chill: "Sorry. Try it another way, or tap one of these:", hype: "My bad! Try it another way, or tap one of these! 🙌", direct: "Try asking another way:", funny: "I confused myself there. 😅 Try asking another way, or tap one of these:" }), { chips: usual(ctx, 4), chipsMax: 4, fallback: true });
    }
    // "Why?", "tell me more", "what about UPT?", "the day after".
    { const fu = followUp(ctx, t); if (fu) return fu; }
    if (!/^bill/.test(memo.topic || "") && /^(done|that'?s (it|all)|i'?m (done|good)|all done|nothing|nope|no thanks|never ?mind|nevermind|nvm|forget (it|that|about it))\W*$/.test(t)) return R(say(ctx, { classic: "Okay! I'm here if you need anything else. ⏰", chill: "Cool. I'm here if you need anything.", hype: "Awesome! I'm here if you need anything else! 🙌", direct: "OK. I'm here if you need anything.", funny: "Okay! I'm here if you need anything else. I'm always here. It's kind of my whole thing. ⏰" }), { chips: usual(ctx, 3), memo: {}, small: true });

    // "Total time like all combined": the last question, as a total.
    if (has(t, TOTAL_RE) && memo.lastQ && !ctx._retry && t.split(/\s+/).length <= 6 && !dates.length && !dur && !/\b(how|what|when)\b/.test(t)) {
      const r2 = innerAs(`${memo.lastQ.replace(/\b(of )?(flexible|flex|standard|upt|pto)\b/g, " ")} total`, ctx);
      if (!r2.fallback) return r2;
    }
    // "Is it payday?"
    if (/\bis (it|today|tomorrow) (a )?pay ?day\b/.test(t)) {
      const d0 = /tomorrow/.test(t) ? ctx.today + 1 : ctx.today;
      const pc = T.paychecksInRange(d0, d0 + 21, ctx.S, ctx.DAYS, ctx.today)[0];
      if (pc && pc.payDn === d0) return R(`Yes! 🎉 ${d0 === ctx.today ? "Today" : "Tomorrow"} is payday: about <b>${M(pc.ded.net)}</b> take-home.`, { chips: ["Why is my check lower?", "What bills are unpaid?"] });
      return R(`No, ${d0 === ctx.today ? "today" : "tomorrow"} isn't payday. ${pc ? `Next payday is <b>${fd(pc.payDn)}</b> (in ${plural(pc.payDn - ctx.today, "day")})${+ctx.S.pay.base > 0 ? `, about ${M(pc.ded.net)}` : ""}.` : ""}`, { chips: ["Next paycheck?", "How much can I spend?"] });
    }
    // "What time do I get off tomorrow?", "when does my shift start Friday?"
    if (/\bwhat time (do|does|will|am) (i|my shift) (get off|end|finish|start|go in|clock in|be off|get out|off)\b|\bwhen (do|will) i (get off|get out|finish)\b|\bwhen does my shift (start|end) (on |this )?\w+day\b/.test(t)) {
      const dn = dates.length ? dates[0] : nextShiftFrom(ctx, ctx.today);
      const p = dn != null ? T.dayPlan(dn, ctx.S, ctx.DAYS) : null;
      if (!p || !p.working) return R(dn != null ? `You're off ${fd(dn)}.${nextShiftFrom(ctx, dn) != null ? ` Your next shift is ${fd(nextShiftFrom(ctx, dn))}.` : ""}` : "I don't see an upcoming shift.");
      const end = p.shift.end, overnight = end >= 1440;
      return R(/start|go in|clock in/.test(t) ? `Your ${fd(dn)} shift starts at <b>${C(p.shift.start)}</b>.` : `You get off at <b>${C(end)}</b>${overnight ? ` (${T.WEEKDAYS[T.weekday(dn + 1)]} morning)` : ""} after your ${fd(dn)} shift.`,
        { chips: [`Earliest I can leave ${T.WEEKDAYS[T.weekday(dn)]}?`], memo: { topic: "leave", dn } });
    }
    // "How much total time do I have?", "what's my total PTO", "how much time off do I have saved"
    if (!dates.length && !dur && /\bhow much (total )?(time|time off|pto|upt|flex\w*|standard)( do i have| have i got| saved| left| now)\b|\b(my|what'?s my|whats my) (total|pto|time off|balances?)\b|\btime off (do i have|saved)\b|\bhow much (do i have )?(in )?total\b/.test(t) && !/\bwill\b|\bby\b/.test(t)) return balances(ctx, kind);
    // "When can I call off a shift?"
    if (!dates.length && /\bwhen (can|could|will|would) i (be able to )?(call (off|out)|take (a|one|my next) (shift|day|night) off|miss a shift)\b/.test(t)) return firstCallOff(ctx);
    // "How much PTO do I get a week?", "when do I get more PTO?"
    if (/\b(how much|what) (pto|upt|flex\w*|standard|time off|time)\b.*\b(get|earn|accrue|make)\b.*\b(a|per|each|every) (week|shift|hour|day|pay ?check|check)\b|\bwhen (do|will) i (get|earn) (more |my )?(pto|time off|flex\w*|standard)\b|\bwhen does (my )?(pto|flex\w*|standard) (post|come|accrue|get added|go in)\b|\bhow (do i|does) (pto|upt) (accrue|work|get earned)\b/.test(t)) return accrualInfo(ctx, t);
    // "What if I call off Friday, how much will I lose?"
    if (/\b(call(ing)? (off|out)|miss(ing)?|skip(ping)?)\b.*\blose\b|\bhow much (will|would|do) i lose\b/.test(t)) {
      const dn = dates.length ? dates[0] : memo.dn != null && memo.dn >= ctx.today ? memo.dn : nextShiftFrom(ctx, ctx.today);
      if (dn != null) return callOffCost(ctx, dn);
    }
    // "How much will I make this week / next week?": that week's work (paid the Friday after).
    if (/\bhow much (will|would|do|did) i (make|earn|get paid)\b/.test(t) && /\b(this|next|last) week\b/.test(t) && +ctx.S.pay.base > 0) {
      const ws = T.weekStartOf(ctx.today, ctx.S.payroll.weekStart) + (/\bnext week\b/.test(t) ? 7 : /\blast week\b/.test(t) ? -7 : 0);
      const pc = T.paycheck(ws, ctx.S, ctx.DAYS, ctx.today);
      return A(`For the work week ${md(ws)}–${md(ws + 6)}: about <b>${M(pc.ded.net)}</b> take-home (${M(pc.week.gross)} gross), paid <b>${fd(pc.payDn)}</b>.`, `${D(pc.week.worked || 0) !== "0 min" ? "" : ""}Paychecks are estimates from your calendar and settings.`,
        { actions: [{ label: "Open the Pay tab", go: "pay" }], chips: ["If I pick up a VET shift?", "Next paycheck?"], memo: { topic: "pay" } });
    }

    { const b = billsAI(ctx, t, dates); if (b) return b; }
    // "Book Dec 24 to Dec 26 off": time off planned and saved.
    if (/^(?:please\s+)?book\b/.test(t)) {
      const ds = dateRange(t, ctx, dates);
      if (ds.length) return timeOff(ctx, ds, t, true);
    }
    // "If I work 60 hours a week this month": pay over several weeks with extra shifts.
    { const sc = scenario(ctx, t, dates); if (sc) return sc; }
    // Requests that change settings or days.
    if (isCommand(t)) {
      const r = command(ctx, t, dates);
      if (r) return r;
      if (ASK_CMD.test(t) || /^(set|change|update|make|mark)\b/.test(t)) return commandHelp();
    } else if (!Q_RE.test(t) && !/\?\s*$/.test(t)) {
      const r = command(ctx, t, dates, true);
      if (r) return r;
    }

    { const sm = smart(ctx, t, dates, times); if (sm) return sm; }
    if (has(t, /what('?s| is)? (the )?(day|date)( is it)?( today)?\b|what day is (it|today)|today'?s date|what is today|date today|what'?s today/)) return today(ctx);
    if (has(t, /76\.7|units|hours column/)) return R(`On your pay stub the "Hours" column adds up <i>units</i>, and Shift Pay hours get counted a second time. Timely shows the real hours.`);

    // "What's the max days in a row?"
    if (/\b(max(imum)?|limit|most)\b.*\b(days|shifts) in a row\b|\bhow many (days|shifts) in a row\b|\bconsecutive (days|shifts)\b/.test(t) && !/\b(set|change|make|update)\b|\d/.test(t) && !/\boff\b/.test(t)) {
      const mx = ctx.S.schedule.maxConsecutive || 6;
      return R(`You can work at most <b>${mx} days in a row</b>. I check this for swaps, VET days and schedule changes. To change it, say “max 5 days in a row”.`, { chips: ["Pay for a VET shift?", "What are the swap rules?"] });
    }
    // "Is grace on?", "do I have grace?": answer with the grace explanation, which says if it's on.
    if (has(t, /^(is|are|do i have|did i turn|have i turned)\b.*\bgrace\b|\bgrace (on|off|turned on|turned off|enabled)\W*$/) && !dates.length && !times.length) return explain(ctx, "grace");
    // Explanations ("what is grace?", "how does overtime work?") when there's nothing to calculate.
    if (has(t, /^(what('?s| is| are)|explain|how (does|do|is|are)|tell me about|why)\b|\brules?\b/) && !dates.length && !times.length && !dur && !has(t, /\b(how much|my|i|i'm|me|balance|worth|make)\b/)) {
      const e = explain(ctx, t);
      if (e) return e;
    }

    if (has(t, /\bwhy\b.*\b(pay|paycheck|check)\b|\b(pay ?check|paycheck|check|pay)\b.*\b(lower|less|higher|more|different|smaller|bigger|short|low|high|off)\b/) && !has(t, /\bif\b/)) {
      return payWhy(ctx, has(t, /\b(last|previous|past|was)\b/));
    }
    if (has(t, /^(what if|if|suppose|say|let'?s say)\b/) && has(t, /pay ?check|paycheck|\bpay\b|\bcheck\b|\bmake\b|take[\s-]?home|money/)) {
      const w = whatIf(ctx, t);
      if (w) return w;
    }
    // "Do I have enough time to do that?" about the day we were just on.
    if (has(t, /\benough (time|pto|upt|hours|time off)\b|\bcan my (time|pto) cover\b/) && (dates.length || memo.dn != null)) {
      const dn = dates.length ? dates[0] : memo.dn;
      return dayAnswer(ctx, dn, { callOff: has(t, /call|off|that|it/) || /call|off/.test(memo.lastQ || "") });
    }
    // "Any extra shifts?": where you could pick one up.
    if (has(t, /^(are there |is there |any )?(extra|open|more|available|other)? ?shifts?( available| open)?( this week| next week)?\??$|\b(any|open|available) (extra |more |open )?shifts?\b|\bextra shifts?\b/) && !has(t, /call|swap|cover|post|off\b/)) {
      const r = extraShift(ctx, "vet", null);
      r.html = "I can't see your work's open shifts, but here's where you could pick one up. " + r.html;
      return r;
    }
    // "Can I call any of those days off?" / "which days can I call off this week?"
    if (has(t, /\bcall(ing)? ?(any|some|all|one)? ?(of )?(those|these|them|the days|that week|this week|next week)? ?(days?|shifts?)? ?(off|out)\b|\b(take|have) (any|some|one) (of (those|these|them) )?(days?|shifts? )?off\b|\bwhich (days?|shifts?) can i (call|take)/) && (has(t, /\b(those|these|them|any|which|this week|next week|that week)\b/))) {
      let dns = null, label = "";
      if (has(t, /next week/)) { const w = weekOf(ctx, ctx.today + 7); dns = []; for (let d = w.ws; d <= w.we; d++) dns.push(d); label = "next week"; }
      else if (has(t, /this week/)) { const w = weekOf(ctx, ctx.today); dns = []; for (let d = w.ws; d <= w.we; d++) dns.push(d); label = "this week"; }
      else if (memo.dns && memo.dns.length) dns = memo.dns;
      else if (memo.dn != null) { const w = weekOf(ctx, memo.dn); dns = []; for (let d = w.ws; d <= w.we; d++) dns.push(d); }
      if (dns) return callOffMany(ctx, dns, label);
    }
    // "Can I call off Wednesday?": can your time off cover it (and, with bills, is the money OK).
    if (has(t, /\bcall(ing|ed)? ?(out|off)\b/) && !has(t, /how many|\bshifts\b/)) {
      if (dates.length >= 2 && !has(t, /\b(swap|cover|post|lose|cost)\b/)) return callOffMany(ctx, dates, "");
      const past = has(t, /\b(called|did i|was i|yesterday|last)\b/);
      if (dates.length && !past && !T.dayPlan(dates[0], ctx.S, ctx.DAYS).working && dates[0] >= ctx.today) {
        const dn0 = dates[0], p0 = T.dayPlan(dn0, ctx.S, ctx.DAYS), nx = nextShiftFrom(ctx, dn0 + 1);
        return R(`You're not working ${dn0 === ctx.today ? "today" : `on <b>${fd(dn0)}</b>`}${p0.type !== "off" && T.DAY_TYPES[p0.type] ? ` (${T.DAY_TYPES[p0.type]})` : ""}, so there's nothing to call off. 🎉${nx != null ? ` Your next shift is <b>${fd(nx)}</b>.` : ""}`,
          { chips: nx != null ? [`Can I call off ${md(nx)}?`, "When is my next day off?"] : ["What's my schedule?"], memo: { topic: "leave", dn: dn0 } });
      }
      if (!dates.length && !past && nextShiftFrom(ctx, ctx.today) == null) return R("I don't see any shifts in the next 30 days, so there's nothing to call off. Check your work days in Settings.", { actions: [{ label: "Open schedule settings", go: "setup", open: "setSchedule" }] });
      const dn = dates.length ? dates[0] : nextShiftFrom(ctx, ctx.today);
      if (dn != null && T.dayPlan(dn, ctx.S, ctx.DAYS).working) {
        const r = dayAnswer(ctx, dn, { callOff: true });
        if ((ctx.S.bills || []).length && +ctx.S.pay.base > 0) r.chips = (r.chips || []).slice(0, 3).concat([`Am I fine money-wise to call off ${md(dn)}?`]);
        return r;
      }
    }
    if (has(t, /\b(take|taking|request|requesting|need|want|get|use|using|have)\b.*\boff\b|\btime off\b|\bvacation\b|\bpto (on|for)\b/) && !has(t, /\bget off at\b|\bleave\b/)) {
      const ds = dateRange(t, ctx, dates);
      if (ds.length) return timeOff(ctx, ds, t, false);
    }
    if (has(t, /how many hours (have|did|do|will) i|hours (so far|this week|worked)|close to (overtime|ot)\b|(will|do|am) i (get|have|getting) overtime|how much overtime|worked this week/)) return weekHours(ctx, t);
    if (has(t, /how long (until|till|til|before) (my|the) shift|when does my shift (start|end)|time left|left (in|on) my shift|when do i (get off|start)|how long (until|till|til) i (get off|start)/) && !dur) return countdown(ctx);
    if (has(t, /\bholidays?\b/)) return holiday(ctx);
    if (has(t, /\b(swap|swapping|cover|covering|post|posting)\b/)) return change(ctx, t, items);
    if (has(t, /clock(ed|ing)?[\s-]?(in|out)|punch(ed)? (in|out)|\blate\b|got in|showed up|arrived/) && times.length) {
      return punch(ctx, pickTime(times[0], ctx), has(t, /clock(ed|ing)?[\s-]?out|punch(ed)? out/));
    }
    if (has(t, /when (will|do|would|can) i (have|reach|get|hit)|how long until|how long (till|til|before)|\breach\b/) && (dur || has(t, /cap/))) {
      if (!dur) return earnRange(ctx, ctx.today, ctx.today + 120, "upt");
      return goal(ctx, has(t, TOTAL_RE) ? "total" : kind || (has(t, /\bpto\b/) ? "pto" : "flex"), dur);
    }
    if (has(t, /\b(vet|met ?ot|met overtime|extra shift|overtime shift|extra day|pick up)\b/) || (has(t, /\bmet\b/) && has(t, /pay|earn|make|worth/))) {
      return extraShift(ctx, has(t, /met ?ot|met overtime/) ? "metot" : has(t, /\bvet\b|extra|overtime shift|pick up/) ? "vet" : "met", dates.length ? dates[0] : null);
    }
    if (has(t, /what (time|times|hours|pto|kind)? ?(do|should|would|can) i (put|enter|use|request|put in|code)|what (do i|to) (put|enter)|what should i (put|enter)/)) {
      const dn = dates.length ? dates[0] : memo.dn != null ? memo.dn : null;
      return dayAnswer(ctx, dn, {});
    }
    if (memo.topic === "leave" && dates.length === 1 && dates[0] >= ctx.today && !times.length && /^(and|what about|how about|what if|ok what about|ok and|now)\b|^\w+day\??$/.test(t)) return dayAnswer(ctx, dates[0], {});
    if (dates.length === 1 && dates[0] > ctx.today && dates[0] <= ctx.today + 60 && !has(t, /\b(money|cash|\$|dollars|bank)\b/) && has(t, /how much (time|time off|pto|upt|balance)|what (time off|balances?) will i have|how much will i have|time will i have|will i have by|have by\b/)) return timeBy(ctx, dates[0], kind);
    // "Won't I earn more time by then?" after a question about a day.
    if (!dates.length && memo && memo.dn != null && memo.dn > ctx.today && memo.topic === "leave" && has(t, /\b(earn|earning|earned|accru\w*|more time|by then|count(ed|ing)?|what i (make|get))\b/) && !has(t, /\bpay|money|\$/)) return timeBy(ctx, memo.dn, kind, true);
    if (has(t, /\b(leave|leaving|go home|head out|out at|early|get off)\b/) || (has(t, /\bleft\b/) && times.length)) {
      // "Leave 30 minutes early", "an hour early": that many minutes before the shift ends.
      const em = !times.length && /\b(\d+(?:\.\d+)?|an?|half an?)\s*(min(?:ute)?s?|hours?|hrs?|h)\s+(?:early|earlier|before (?:the end|my shift ends|end of shift))\b/.exec(t);
      if (em) {
        const nn = /^half/.test(em[1]) ? 0.5 : /^an?$/.test(em[1]) ? 1 : +em[1];
        const mins = Math.round(/^h/.test(em[2]) ? nn * 60 : nn);
        if (mins > 0 && mins <= 720) return leave(ctx, (T.parseTime(ctx.plan.end || ctx.S.schedule.end) - mins + 1440) % 1440, dates.length ? dates[0] : (ctx.memo && ctx.memo.topic === "leave" ? ctx.memo.dn : null));
      }
      return leave(ctx, times.length ? pickTime(times[0], ctx) : null, dates.length ? dates[0] : (ctx.memo && ctx.memo.topic === "leave" ? ctx.memo.dn : null));
    }
    if (has(t, /pay ?check|paycheck|\bpaid\b|take[\s-]?home|gross|net pay|\bpay\b|\bpaydays?\b|deposit|how much (will|do) i make|\b(my|next|this|last|the) check\b/)) {
      if (dates.length >= 2 || has(t, /this month|paychecks/)) {
        if (!(+ctx.S.pay.base > 0)) return needRate();
        let from = dates[0], to = dates[1];
        if (from == null || to == null) { const p = T.parts(ctx.today); from = T.fromYMD(p.y, p.m, 1); to = from + T.daysInMonth(p.y, p.m) - 1; }
        const list = T.paychecksInRange(from, to, ctx.S, ctx.DAYS, ctx.today);
        const g = list.reduce((a, p) => a + p.week.gross, 0), n = list.reduce((a, p) => a + p.ded.net, 0);
        return A(`${plural(list.length, "paycheck")} from ${md(from)} to ${md(to)}: about <b>${M(n)}</b> take-home (${M(g)} gross).`,
          `<ul>${list.map((p) => `<li>${fd(p.payDn)}: ${M(p.ded.net)} take-home, ${M(p.week.gross)} gross</li>`).join("")}</ul>`,
          { actions: [{ label: "Open the Pay tab", go: "pay" }] });
      }
      return paycheckFor(ctx, dates.length ? dates[0] : null, has(t, /\b(last|previous|past|recent|latest)\b/));
    }
    if (!dates.length && /\b(am i|do i|will i|i'm|im|are we) (off|work|working|scheduled|on)\b/.test(t)) { const h = holidayDates(t, ctx); if (h) return schedule(ctx, t, [h.dn]); }
    if (has(t, /\b(am i|do i|will i|i'm|im) (work|working|scheduled|on)\b|\bschedule\b|\bnext shift\b|\bdays? off\b|\bwhen do i work\b|\b(this|next) week\b/) && !has(t, /\b(upt|pto|flex|standard|earn|accru)\b/)) {
      return schedule(ctx, t, dates);
    }
    if (has(t, /\bcap\b|\b80 ?h/)) return R(`UPT caps at ${D(ctx.S.accrual.uptCapMin)}. Anything earned above that is lost, so use some before you reach it.`, { actions: [{ label: "See your cap date", go: "earn" }] });
    // Balance right now: "how much UPT do I have?", "balances".
    if (!dates.length && (has(t, /\bbalances?\b/) || (kind && has(t, /\b(do i have|have i got|left|now|currently|my)\b/) && !has(t, /\b(by|until|till|earn|will)\b/)))) return balances(ctx, kind);
    if (has(t, /shift|upt|pto|flex|standard|earn|accru|how much|how many|\bby\b/)) {
      const wantKind = has(t, /\bshifts?\b|how many/) && !kind ? null : !kind && /\bpto\b/.test(t) ? "pto" : kind;
      if (dates.length >= 2) return earnRange(ctx, dates[0], dates[1], null);
      if (dates.length === 1) return earnRange(ctx, Math.min(ctx.today, dates[0]), dates[0], wantKind);
      const p = T.parts(ctx.today);
      if (has(t, /this year|end of (the )?year/)) return earnRange(ctx, ctx.today, T.fromYMD(p.y, 12, 31), wantKind);
      if (has(t, /next year/)) return earnRange(ctx, T.fromYMD(p.y + 1, 1, 1), T.fromYMD(p.y + 1, 12, 31), wantKind);
      if (has(t, /next month/)) { const a = T.addMonths(T.fromYMD(p.y, p.m, 1), 1), pa = T.parts(a); return earnRange(ctx, a, a + T.daysInMonth(pa.y, pa.m) - 1, wantKind); }
      const nx = /next (\d+) (week|month)s?/.exec(t);
      if (nx) return earnRange(ctx, ctx.today, nx[2] === "week" ? ctx.today + 7 * +nx[1] - 1 : T.addMonths(ctx.today, +nx[1]) - 1, wantKind);
      if (has(t, /this week/)) { const w = weekOf(ctx, ctx.today); return earnRange(ctx, w.ws, w.we, wantKind); }
      const first = T.fromYMD(p.y, p.m, 1);
      return earnRange(ctx, first, first + T.daysInMonth(p.y, p.m) - 1, wantKind);
    }
    // Follow-ups like "what about the 26th?" reuse the last topic.
    if ((dates.length || times.length) && memo.topic) {
      if ((memo.topic === "swap" || memo.topic === "cover") && dates.length) {
        const pre = memo.topic + " ";
        return change(ctx, pre + t, items.map((x) => Object.assign({}, x, { idx: x.idx + pre.length })));
      }
      if (memo.topic === "leave" && times.length) return leave(ctx, pickTime(times[0], ctx), dates.length ? dates[0] : memo.dn);
      if (memo.topic === "earn" && dates.length) return earnRange(ctx, ctx.today, dates[0], memo.kind || null);
      if (memo.topic === "pay" && dates.length) return paycheckFor(ctx, dates[0]);
      if (memo.topic === "extra" && dates.length) return extraShift(ctx, memo.type || "vet", dates[0]);
      if (memo.topic === "off" && dates.length && !memo.lastQ) return timeOff(ctx, dateRange(t, ctx, dates), t, false);
    }
    if (dates.length === 1 && !(memo.lastQ && !ctx._retry && /^(how|what|when|why|which|can|could|do|does|did|is|are|am|will|would|should)\b|\?|\bif i\b/.test(memo.lastQ))) return schedule(ctx, t, dates);
    // A follow-up we couldn't place: try the last question again with the new day or time.
    if ((dates.length || times.length) && memo.lastQ && !ctx._retry && /^(how|what|when|why|which|can|could|do|does|did|is|are|am|will|would|should)\b|\?|\bif i\b/.test(memo.lastQ)) {
      const stripped = memo.lastQ.replace(/\b(today|tonight|tomorrow|this|next|on|by|for)?\s*(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?)(day)?\b|\b(today|tonight|tomorrow)\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(st|nd|rd|th)?\b|\bthe \d{1,2}(st|nd|rd|th)\b|\b\d{1,2}(:\d\d)? ?(am|pm|a|p)\b/g, " ").replace(/\s+/g, " ").trim();
      const rest = t.replace(/^(and|what about|how about|ok|okay|so|then|now)\b\s*/g, "");
      const q2 = `${stripped.replace(/[?.!]+$/, "")} ${rest}`;
      const r2 = innerAs(q2, ctx);
      if (!r2.fallback) { r2.html = `<div class="muted small read-as">I took that as “${esc(q2)}”.</div>` + r2.html; return r2; }
    }
    if (dates.length === 1) return schedule(ctx, t, dates);
    // "Dark mode?", "settle up with kim?": a change said like a question. Ask before doing it.
    if (/\?\s*$/.test(t) && !ctx._retry && !/^(how|what|when|why|where|which|who|whose|is|are|am|was|were|do|does|did|will|would|should|could|can|may|might|have|has|any|if|so|and|or)\b/.test(t)) {
      const t2 = t.replace(/[?\s]+$/, ""), m0 = ctx.memo;
      const r2 = innerAs(t2, ctx);
      ctx.memo = m0;
      if (r2 && !r2.fallback && (r2.apply || r2.net || r2.sendMsg)) return R(say(ctx, { classic: `Should I go ahead with “${esc(t2)}”?`, chill: `Want me to go ahead with “${esc(t2)}”?`, hype: `Want me to do it?! 🙌 “${esc(t2)}”`, direct: `Do “${esc(t2)}”?`, funny: `Is that a question or an order? 😄 Should I go ahead with “${esc(t2)}”?` }),
        { chips: ["Yes", "No"], memo: Object.assign({}, memo, { offer: { q: t2 } }) });
      if (r2 && !r2.fallback) return r2;
    }
    // "Remove gym", "change netflix to $20" when there's no bill called that.
    { const nb = /^(?:remove|delete|cancel|get rid of|drop|stop tracking|change|update|edit|remind me about|mark)\s+(?:my |the )?([a-z][a-z0-9 &'.+-]{1,30}?)(?:\s+(?:bill|payment|subscription))?(?:\s+(?:to|as|at|from)\b.*|\s+(?:paid|unpaid|due\b.*))?\W*$/.exec(t);
      if (nb && !/^(it|that|this|everything|all|reminders?|alarms?|days?|shifts?|pay|my pay|rate|schedule|name|theme|lunch|upt|pto|flex\w*|standard|balances?|account|messages?|groups?|chat|time|me|nick|nickname|look|color|mood|voice|personality)\b/.test(nb[1]) && !kind && !dates.length && !times.length) {
        const list = (ctx.S.bills || []).map((x) => x.name).filter(Boolean);
        const nm = titleCase(nb[1].trim());
        return R(`I don't see a bill called <b>${esc(nm)}</b>.${list.length ? ` Your bills are ${andList(list.slice(0, 8).map((x) => `<b>${esc(x)}</b>`))}${list.length > 8 ? " and more" : ""}.` : " You haven't added any bills yet."}`,
          { chips: list.length ? ["What are my bills?", `Add ${nm} $…`] : [`Add ${nm} $…`, "Help me add my bills"], actions: [OPEN_BILLS], memo: {} });
      }
    }
    { const ih = /^(?:i (?:have|got|only have)|i'?ve got)\s+(?:about |around |like )?(\d+(?:\.\d{1,2})?)\W*$/.exec(t);
      if (ih) {
        if (/^(cash|money|bill)$/.test(memo.topic || "")) return redo(ctx, `i have $${ih[1]}`, "");
        return R(say(ctx, { classic: `Do you mean <b>$${esc(ih[1])}</b> in money?`, direct: `$${esc(ih[1])} in money?`, funny: `${esc(ih[1])} what? Dollars? Jellybeans? I'm guessing dollars. 💵` }), { chips: ["Yes", "No"], memo: Object.assign({}, memo, { offer: { q: `i have $${ih[1]}` } }) });
      }
    }
    // Didn't get it: offer what fits what we were just talking about, and a way to teach Timely what it meant.
    const ctxChips = contextChips(ctx, memo);
    const tq = ctx._ask || t, canTeach = !ctx._retry && teachable(tq);
    const hint = canTeach && !(ctx.S.learn || []).length ? ` <span class="muted small">Or tap <b>Teach me</b> and show me what you meant.</span>` : "";
    const huh = (short, details, chips) => A(short + hint, details, { chips: canTeach ? chips.slice(0, 3).concat(["Teach me"]) : chips.slice(0, 4), chipsMax: 4, fallback: true, mood: "thinking",
      memo: canTeach ? Object.assign({}, memo, { teachQ: tq, offer: null }) : undefined });
    const q1 = esc(t);
    if (ctxChips.length && t.split(/\s+/).length <= 4) return huh(say(ctx, { classic: `I'm not sure what you meant by “${q1}”. Did you mean one of these?`, chill: `Not sure what you meant by “${q1}”. One of these?`, hype: `Hmm, “${q1}”? 🤔 Did you mean one of these?`, direct: `I didn't understand “${q1}”. Try a suggestion below.`, funny: `“${q1}”? You lost me there. 🤔 One of these, maybe?` }), "", ctxChips);
    const sug = suggest(t);
    if (sug.length) return huh(say(ctx, { classic: "I'm not sure what you meant. Did you mean one of these?", chill: "Not sure what you meant. One of these?", hype: "Hmm, I didn't catch that! 🤔 One of these?", direct: "I didn't understand. Try a suggestion below.", funny: "I'm a clock, not a mind reader. 🤔 Did you mean one of these?" }), "", sug.concat(ctxChips));
    return huh(say(ctx, { classic: "Sorry, I didn't get that. Try one of the questions below, or ask about leaving early, time off, pay, holidays, swaps or your schedule.",
      chill: "Didn't catch that. Ask me about leaving early, time off, pay, holidays, swaps or your schedule.", hype: "Ooh, I didn't get that one! 🤔 Ask me about leaving early, time off, pay, holidays, swaps or your schedule!",
      direct: "I didn't understand. Ask about leaving early, time off, pay, holidays, swaps or your schedule.", funny: "That one flew right past my clock hands. 🤔 Try asking about leaving early, time off, pay, holidays, swaps or your schedule." }),
    "You can also change settings by saying things like “set UPT to 12h” or “mark Dec 27 as VET”.", ctxChips.length ? ctxChips : usual(ctx, 2, ["What can you do?", "Am I working this week?"]));
  }


  /* ---------- Timely helps with messages ---------- */
  const wdn = (d) => `${T.WEEKDAYS[T.weekday(d)]}, ${md(d)}`;
  // Text to send someone: your week, your next day off, when you get off.
  function shareText(kind, ctx) {
    ctx = Object.assign({ memo: {} }, ctx);
    const S = ctx.S;
    if (kind === "week") {
      const rows = [];
      for (let d = ctx.today; d < ctx.today + 7; d++) { const p = T.dayPlan(d, S, ctx.DAYS); if (p.working) rows.push(`${T.WEEKDAYS[T.weekday(d)]} ${md(d)} ${shiftLine(p)}`); }
      return rows.length ? `My shifts this week: ${rows.join(", ")}.` : "I'm off all week!";
    }
    if (kind === "off") {
      for (let d = ctx.today; d < ctx.today + 30; d++) if (!T.dayPlan(d, S, ctx.DAYS).working) return d === ctx.today ? "I'm off today!" : `My next day off is ${wdn(d)}.`;
      return "No days off in the next month 😅";
    }
    if (kind === "getoff") {
      for (let d = ctx.today - 1; d < ctx.today + 14; d++) {
        const p = T.dayPlan(d, S, ctx.DAYS);
        if (!p.working || !p.shift) continue;
        const end = T.localMs(d, p.shift.end);
        if (end <= ctx.now) continue;
        const endDay = p.shift.end >= 1440 ? d + 1 : d;
        return `I get off at ${C(p.shift.end % 1440)}${endDay === ctx.today ? "" : endDay === ctx.today + 1 ? " tomorrow" : ` on ${wdn(endDay)}`}.`;
      }
      return "I'm not working any time soon.";
    }
    return "";
  }
  // When someone messages you, Timely checks what it means for you: a swap, a cover, a day off, your schedule.
  /* ---------- bills in messages ---------- */
  const RECUR_BILL = /\b(rent|mortgage|phone|cell|internet|wifi|insurance|electric|electricity|power|water|gas|car|card|loan|subscription|netflix|spotify|hulu|utilities|cable|daycare|tuition|storage)\b/;
  // A bill named in a message ("Rent $900 due Nov 27"), or one of your own bills by name.
  function billFromText(text, ctx) {
    const t = String(text || "").toLowerCase().replace(/🧾/g, " ").replace(/[!?]+/g, " ");
    if (!/\b(due|bill|bills|rent|payment|owe|subscription|insurance|mortgage)\b|\badd (it|this|that)\b/.test(t)) return null;
    const S = ctx.S, mine = findBill(S, t);
    const o = parseBill(t, ctx.today);
    const rest = o.rest.replace(/\b(st|nd|rd|th|(sun|mon|tue|wed|thu|fri|sat)(?:s|day|days|sday|nesday|rs|rsday|urday)?)\b/g, " ")
      .replace(/\b(reminder|remind|you|your|ur|don'?t|dont|forget|to|suggest(ion)?|idea|want|should|add|track|this|hey|hi|just|so|got|have|need|we|our|let'?s|split|half|heads up|about|is|are|was|by|in|days?|soon|coming up|yet|already|paid|pay|it|its|can|could|maybe|try|think|maybe|was|also|me|i'?m|i)\b/g, " ");
    let name = billName(rest);
    if (mine && (!name || name.toLowerCase().indexOf(String(mine.name).toLowerCase().split(" ")[0]) >= 0 || String(mine.name).toLowerCase().indexOf(name.toLowerCase()) >= 0)) name = mine.name;
    if (!name || name.length < 2) return null;
    const b = { name };
    const same = mine && mine.name === name ? mine : null;
    if (o.amount != null) b.amount = o.amount; else if (same && +same.amount > 0) b.amount = +same.amount;
    if (o.date != null) b.date = T.dstr(o.date);
    else if (o.due) b.due = o.due;
    else if (same) { const nx = T.billNext(same, ctx.today, S); if (nx != null) b.date = T.dstr(nx); }
    if (o.freq) b.freq = o.freq; else if (same && same.freq) b.freq = same.freq;
    if (b.freq === "custom") { const e = T.billEvery(o.freq ? o : same); b.every = e.n; b.unit = e.unit; }
    if (b.amount == null && b.date == null && b.due == null) return null;
    return b;
  }
  function billDueText(b) {
    const dn = b.date ? T.dnum(b.date) : null;
    return dn != null ? fd(dn) : b.due ? `the ${ord(+b.due)}` : "";
  }
  // The message text for a bill: a reminder, a suggestion, or just sharing it.
  function billMsg(b, note) {
    const amt = +b.amount > 0 ? M(+b.amount) : "", due = billDueText(b);
    if (note === "remind") return `🧾 Reminder: ${b.name}${amt ? ` (${amt})` : ""} is due${due ? ` ${due}` : " soon"}.`;
    if (note === "suggest") return `🧾 Bill idea: ${b.name}${amt ? `, ${amt}` : ""}${due ? `, due ${due}` : ""}. Want to add it to your bills?`;
    return `🧾 ${b.name}${amt ? `: ${amt}` : ""}${due ? ` due ${due}` : ""}.`;
  }
  // What you'd say to Timely to add a bill you got, or to be reminded about it.
  function billActions(b, ctx) {
    const have = (ctx.S.bills || []).some((x) => String(x.name).toLowerCase() === String(b.name).toLowerCase());
    let dn = b.date ? T.dnum(b.date) : b.due ? nextDay(ctx, +b.due) : null;
    const amt = +b.amount > 0 ? ` $${+b.amount}` : "";
    const monthly = !b.freq && RECUR_BILL.test(String(b.name).toLowerCase());
    let add;
    if (b.freq && b.freq !== "once") add = `add ${b.name}${amt} ${b.freq === "check" ? "every paycheck" : b.freq === "month" ? `due the ${ord(dn != null ? T.parts(dn).d : +b.due || 1)}` : `due ${md(dn != null ? dn : ctx.today)} ${({ biweekly: "every 2 weeks", twice: "twice a month", bimonth: "every 2 months", quarter: "quarterly", half: "every 6 months", year: "yearly" })[b.freq] || (b.freq === "custom" ? T.everyWords(b) : "")}`}`;
    else if (dn != null && (monthly || b.due && !b.date)) add = `add ${b.name}${amt} due the ${ord(T.parts(dn).d)} every month`;
    else if (dn != null) add = `add ${b.name}${amt} due ${md(dn)} one time`;
    else add = `add ${b.name}${amt}`;
    if (dn != null && dn <= ctx.today && (monthly || b.freq === "month")) dn = nextDay(ctx, T.parts(dn).d);
    let rd = dn != null ? Math.max(ctx.today + 1, dn - 1) : ctx.today + 1;
    if (dn != null && dn <= ctx.today) rd = ctx.today + 1;
    const remind = `remind me ${md(rd)} at 9 AM to pay ${b.name}${amt ? ` (${amt.trim()})` : ""}`;
    return { have, add: add.replace(/\s+/g, " ").trim(), remind };
  }
  // "remind @sam about rent", "suggest netflix $15 on the 3rd to @sam", "send @sam my phone bill"
  /* ---------- group chats and shared bills ---------- */
  // ctx.groups: your groups [{ id, name, size }]; ctx.me: { id, username }. Server work goes back to the app as r.net.
  const whoName = (p) => (p && (p.username || p.id) ? (p.username ? p.username : "#" + p.id) : "someone");
  const bare = (x) => String(x || "").replace(/^@/, ""); // names are shown without the @
  function sharedWith(ctx, b) {
    const sh = b.shared || {}, me = (ctx.me || {}).id;
    if (sh.group) return sh.group.name;
    const o = (sh.with || []).filter((p) => p.id !== me).map(whoName);
    return o.length ? o.join(", ") : "other people";
  }
  // "updated 2 hours ago by sam": only the parts that are known.
  function updatedBy(ctx, sh) {
    sh = sh || {};
    const who = sh.by && (sh.by.id || sh.by.username) ? (ctx.me && sh.by.id === ctx.me.id ? "you" : whoName(sh.by)) : "";
    return [+sh.updated > 0 ? agoText(sh.updated, ctx.now) : "", who ? "by " + esc(who) : ""].filter(Boolean).join(" ");
  }
  function agoText(ms, now) {
    if (!(+ms > 0)) return "a while ago";
    const d = (now || Date.now()) - ms;
    if (d < 60e3) return "just now";
    if (d < 3600e3) return `${Math.floor(d / 60e3)} min ago`;
    if (d < 86400e3) { const h = Math.floor(d / 3600e3); return `${h} hour${h === 1 ? "" : "s"} ago`; }
    const dd = Math.floor(d / 86400e3);
    if (dd < 7) return `${dd} day${dd === 1 ? "" : "s"} ago`;
    return "on " + new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  // The group named in this text (the longest name that fits, so “House 2” beats “House”).
  function findGroup(ctx, s) {
    s = String(s || "").toLowerCase();
    const gs = (ctx.groups || []).slice().sort((a, b) => b.name.length - a.name.length);
    return gs.find((g) => new RegExp(`(^|[^a-z0-9])${escRe(g.name.toLowerCase())}($|[^a-z0-9])`).test(s)) || null;
  }
  // "@sam, kim and #K7Q2MX" → ["@sam", "@kim", "#K7Q2MX"] (not "me").
  function peopleIn(s) {
    return String(s || "").split(/\s*(?:,|\band\b|&|\+)\s*|\s+(?=[@#])/i).map((x) => x.trim().replace(/^(?:the user |user )/i, "").replace(/[.!?]+$/, ""))
      .filter((x) => x && /^[@#]?[A-Za-z0-9_.-]{3,20}$/.test(x) && !/^(me|myself|i|us|them|everyone)$/i.test(x))
      .map((x) => (/^[@#]/.test(x) ? x : "@" + x));
  }
  /* ---------- Borrowed Funds (it used to be called IOUs): who owes who ---------- */
  // ctx.ious: [{ id, dir: "owes_me" | "i_owe", with: { id, username }, amount, original, note, status, version, updated, by }], or null with no account.
  // Entries shared with you to look at (dir "view") aren't yours, so they're left out here. "IOU" still works when you type it.
  // The person: an @username or #ID, or the name of someone you have an entry or a chat with.
  function iouPerson(ctx, lo) {
    const h = /(?:^|[^\w@#])([@#][a-z0-9_.-]{3,20})/i.exec(lo);
    if (h) return h[1].replace(/\.+$/, "");
    const names = [];
    (ctx.ious || []).forEach((x) => x.dir !== "view" && x.with && x.with.username && names.push(x.with.username));
    (ctx.people || []).forEach((p) => p && p.username && names.push(p.username));
    names.sort((a, b) => b.length - a.length);
    const n = names.find((u) => u.length >= 3 && new RegExp(`(^|[^a-z0-9_@#])${escRe(u.toLowerCase())}($|[^a-z0-9_])`).test(lo));
    if (n) return "@" + n;
    // A name typed without the @: "sam owes me $20", "I owe kim $15", "paid sam back", "settle up with sam".
    const NOT = /^(me|you|him|her|them|us|it|someone|somebody|anyone|anybody|everyone|everybody|people|my|your|the|a|an|back|money|rent|bills?|what|who|how|much|i|ious?|borrowed|funds?|nobody|no|one|all|friends?|this|that|up|even|before|after|until|till|by|on|for|in|at|to|from|today|tomorrow|tonight|next|last|anything|nothing|everything|something|so|too|more|less|about|right|now|total|altogether|still|them|enough|cash|payday|paycheck|taxes?|loans?|cards?|everyone)$/;
    const pats = [/^([a-z][\w.-]{2,19}) (?:still )?(?:owes|paid|venmoed|zelled|sent|gave|spotted|lent|loaned|covered|fronted) me\b/, /\bi (?:still )?owe ([a-z][\w.-]{2,19})\b/,
      /\b(?:paid|pay|venmo(?:ed)?|zelle(?:d)?|sent|gave|lent|loaned|spotted|fronted|covered) ([a-z][\w.-]{2,19})(?= \$?\d| back\b| for\b|\W*$)/, /\b(?:with|does|did|do) ([a-z][\w.-]{2,19})(?= owes?\b| \$?\d|\W*$)/];
    for (const re of pats) { const m = re.exec(lo); if (m && !NOT.test(m[1])) return "@" + m[1].replace(/\.+$/, ""); }
    return null;
  }
  const iouIs = (x, who) => !!(who && x.with && (who[0] === "#" ? x.with.id === who.slice(1).toUpperCase() : (x.with.username || "").toLowerCase() === who.slice(1).toLowerCase()));
  function iouAmt(lo) {
    const s = lo.replace(/[@#][\w.-]+/g, " ");
    const m = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)/.exec(s) || /\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:dollars|bucks)\b/.exec(s) || /\b(\d{1,6}(?:\.\d{1,2})?)\b(?!\s*(?:st|nd|rd|th|am|pm|%|h\b|hrs?\b|hours?|min|mins|minutes|days?|weeks?|months?)\b)/.exec(s);
    return m ? Math.round(+m[1].replace(/,/g, "") * 100) / 100 : 0;
  }
  const iouSay = (x, amt) => (x.dir === "owes_me" ? `<b>${esc(whoName(x.with))}</b> owes you <b>${M(amt == null ? x.amount : amt)}</b>` : `You owe <b>${esc(whoName(x.with))}</b> <b>${M(amt == null ? x.amount : amt)}</b>`) + (x.note ? ` for ${esc(x.note)}` : "");
  const IOU_BTN = { label: "Open Borrowed Funds", go: "bills", sel: "iouCard" };
  // Text-speak in a sentence that keeps its capitals ("wat do i owe sam") → plain words. @names and #IDs stay as typed.
  const SLANG = { wat: "what", wut: "what", wen: "when", u: "you", ur: "your", r: "are", pls: "please", plz: "please", thx: "thanks", ppl: "people", tmrw: "tomorrow", tmr: "tomorrow", tdy: "today", b4: "before", whos: "who's", whats: "what's", hows: "how's", wats: "what's" };
  const unslang = (s) => String(s).replace(/(^|[^@#\w'])([A-Za-z0-9]+)(?=$|[^\w'])/g, (m0, pre, w) => (SLANG[w.toLowerCase()] ? pre + SLANG[w.toLowerCase()] : m0)).replace(/(^|[^@#\w'])wat's\b/gi, "$1what's");
  function iou(ctx, t) {
    const o = unslang(String(ctx._origT || ctx._orig || t).trim().replace(/[’‘]/g, "'")), lo = o.toLowerCase();
    if (!/\b(owes?|owed|owing|ious?|i\.o\.u\.?s?|lent|loaned|borrowed|spotted|fronted|paid|sent|gave|venmo'?e?d|zelle?d|cash ?app'?e?d|settle[ds]?|settling|square|even)\b/.test(lo)) return null;
    if (/^(?:please |can you |could you )?(?:send|write|message|text|dm|tell|remind|suggest|share)\b/.test(lo) || ctx.memo && ctx.memo.topic === "msgto") return null;
    const who = iouPerson(ctx, lo), list = ctx.ious && ctx.ious.filter((x) => x.dir !== "view"), online = !!(ctx.me && list);
    const need = () => R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
    const open = (list || []).filter((x) => x.status === "open");
    // 12.13: what's owed for split bills (a part someone hasn't paid back) counts in the answers. Those are marked
    // paid on the bill or in Borrowed Funds, not by asking.
    const splits = ctx.splitIous || [], openQ = open.concat(splits);
    const isQ = /^(how|what|who|does|do|did|is|are|am|any|show|list|see|tell)\b|\?\s*$/.test(lo);
    const iouWord = /\bi\.?o\.?u\.?s?\b|\bborrowed funds?\b/.test(lo);
    const amt = iouAmt(lo);
    const noteM = /\bfor\s+(?:the\s+|my\s+|our\s+)?(.+?)\W*$/.exec(o);
    const note = noteM && !/^\$?\d/.test(noteM[1]) ? noteM[1].replace(/\s*\$\s?\d[\d,.]*\s*/g, " ").trim().slice(0, 80) : "";
    const totals = () => {
      let owed = 0, owe = 0;
      openQ.forEach((x) => { if (x.dir === "owes_me") owed += x.amount; else owe += x.amount; });
      return { owed, owe };
    };
    // Questions: "who owes me?", "how much does sam owe me", "do I owe anyone?", "my IOUs", "my borrowed funds".
    const askAll = /\bwho (?:all )?owes me\b|\bwho do i owe\b|\b(?:does|do) (?:anyone|anybody|people|someone) owe me\b|\bdo i owe (?:anyone|anybody|people|somebody|someone|my friends)\b|\bhow much (?:money )?(?:do|does) (?:people|everyone|everybody|anyone|anybody|my friends) owe me\b|\bhow much (?:am i|i'?m) owed\b|\b(?:my|show|list|see|any|open|all)(?: open)? (?:i\.?o\.?u\.?s?|borrowed funds?)\b|^(?:i\.?o\.?u\.?s?|borrowed funds?)\W*$|\bwhat(?:'s| is) in (?:my )?borrowed funds?\b/.test(lo);
    const askWho = who && isQ && /\b(owes?|owed|owing|ious?|borrowed funds?)\b/.test(lo) && !/\b(add|record|log|put down|write down)\b/.test(lo);
    if (askAll || askWho) {
      if (!online) return need();
      if (askWho) {
        const mine = openQ.filter((x) => iouIs(x, who));
        if (!mine.length) return R(`Nothing's open with <b>${esc(bare(who))}</b> in Borrowed Funds. Add it like “${esc(bare(who))} owes me $20 for pizza”.`, { actions: [IOU_BTN] });
        let net = 0; mine.forEach((x) => { net += x.dir === "owes_me" ? x.amount : -x.amount; });
        const lines = mine.map((x) => `• ${iouSay(x)} <span class="muted">(updated ${agoText(x.updated, ctx.now)} by ${x.by && ctx.me && x.by.id === ctx.me.id ? "you" : esc(whoName(x.by))})</span>`).join("<br>");
        const sum = mine.length > 1 ? `<br>All together: ${Math.abs(net) < 0.005 ? "you're even" : net > 0 ? `${esc(bare(who))} owes you <b>${M(net)}</b>` : `you owe ${esc(bare(who))} <b>${M(-net)}</b>`}.` : "";
        return R(`${lines}${sum}`, { actions: [IOU_BTN], chips: [`Settle up with ${bare(who)}`] });
      }
      const tt = totals();
      if (!openQ.length) return R("Nothing's open in Borrowed Funds. 🙌 Add it like “sam owes me $20 for pizza” or “I owe kim $15”.", { actions: [IOU_BTN] });
      const owesMe = openQ.filter((x) => x.dir === "owes_me"), iOwe = openQ.filter((x) => x.dir === "i_owe");
      let h = `<b>People owe you ${M(tt.owed)}</b> · <b>you owe ${M(tt.owe)}</b>.`;
      if (owesMe.length) h += `<br>Owed to you: ${owesMe.slice(0, 6).map((x) => `${esc(whoName(x.with))} ${M(x.amount)}${x.note ? ` (${esc(x.note)})` : ""}`).join(", ")}${owesMe.length > 6 ? "…" : ""}.`;
      if (iOwe.length) h += `<br>You owe: ${iOwe.slice(0, 6).map((x) => `${esc(whoName(x.with))} ${M(x.amount)}${x.note ? ` (${esc(x.note)})` : ""}`).join(", ")}${iOwe.length > 6 ? "…" : ""}.`;
      return R(h, { actions: [IOU_BTN] });
    }
    if (!who) {
      if (iouWord && /\b(add|new|make|create|record|log|start)\b/.test(lo)) return online ? R("Sure! Tell me who and how much, like “<b>sam owes me $20 for pizza</b>” or “<b>I owe kim $15</b>”.", { actions: [IOU_BTN] }) : need();
      if (iouWord && /\b(what|how|explain|work)\b/.test(lo)) return R("💸 <b>Borrowed Funds</b> keeps track of money between you and a friend. You both see it, either of you can change it, log a payment or settle it, and it shows who changed it last. You can also <b>Share</b> an entry so other people can see it (they can't change it). Find it in <b>Bills</b>, or tell me “sam owes me $20”.", { actions: [IOU_BTN] });
      return null;
    }
    // Add: "@sam owes me $40 for pizza", "I owe @kim $20", "I lent sam 50", "kim spotted me $15".
    const owesMe = new RegExp(`${escRe(who.slice(1).toLowerCase())}\\W*(?:still )?owes? me\\b`).test(lo.replace(/[@#]/g, "")) || /\bi (?:lent|loaned|spotted|fronted|covered)\b/.test(lo) || /\bowes? me\b/.test(lo) && iouWord;
    const iOwe = /\bi (?:still )?owe\b/.test(lo) || /\b(?:lent|loaned|spotted|fronted|covered) me\b/.test(lo) || /\bi borrowed\b/.test(lo);
    if ((owesMe || iOwe) && !/\b(paid|pay|settle|settled|even|square)\b/.test(lo) && !isQ) {
      if (!online) return need();
      const dir = owesMe ? "owes_me" : "i_owe";
      if (!amt) return R(`How much? Say it like “${dir === "owes_me" ? `${esc(bare(who))} owes me $20` : `I owe ${esc(bare(who))} $20`}${note ? ` for ${esc(note)}` : ""}”.`, { actions: [IOU_BTN] });
      return R("", { net: { type: "iadd", with: who, amount: amt, note, dir }, memo: {} });
    }
    // Payments: "sam paid me $20", "sam paid me back", "I paid kim back", "I sent @kim $10".
    const theyPaid = new RegExp(`${escRe(who.slice(1).toLowerCase())}\\W*(?:just |finally |already )?(?:paid|sent|gave|venmo'?e?d|zelle?d|cash ?app'?e?d)(?: me)?\\b`).test(lo.replace(/[@#]/g, ""));
    const iPaid = /\bi (?:just |finally |already )?(?:paid|sent|gave|venmo'?e?d|zelle?d|cash ?app'?e?d)\b/.test(lo);
    if ((theyPaid || iPaid) && !isQ) {
      const dir = theyPaid ? "owes_me" : "i_owe";
      if (!online) return iPaid ? null : need();
      let mine = open.filter((x) => iouIs(x, who) && x.dir === dir);
      const sp = splits.filter((x) => iouIs(x, who) && x.dir === dir);
      if (!mine.length && sp.length) return R(`${sp.slice(0, 3).map((x) => iouSay(x)).join("; ")}. That's for a split bill: tap <b>${dir === "owes_me" ? "They paid me" : "I paid it"}</b> on it in <b>Bills → Borrowed Funds</b> (or mark it paid on the bill).`, { actions: [IOU_BTN] });
      if (!mine.length) {
        if (iPaid && !/[@#]/.test(o)) return null; // "I paid rent": not borrowed money
        return R(dir === "owes_me" ? `I don't see anything open in Borrowed Funds where <b>${esc(bare(who))}</b> owes you.` : `I don't see anything open in Borrowed Funds where you owe <b>${esc(bare(who))}</b>.`, { actions: [IOU_BTN] });
      }
      if (mine.length > 1) {
        const byNote = mine.filter((x) => x.note && lo.includes(x.note.toLowerCase()));
        if (byNote.length === 1) mine = byNote;
        else return R(`You have ${mine.length} open entries with ${esc(bare(who))}: ${mine.map((x) => iouSay(x)).join("; ")}. Which one?`,
          { chips: mine.slice(0, 3).map((x) => `${theyPaid ? `${who} paid me` : `I paid ${who}`} ${amt ? "$" + amt : "back"} for ${x.note || M(x.amount)}`), actions: [IOU_BTN] });
      }
      const x = mine[0];
      const full = !amt && /\b(back|off|in full|all|everything|everything back|the rest|it)\b/.test(lo);
      if (!amt && !full) return R(`How much? ${iouSay(x)}.`, { chips: [`${theyPaid ? `${who} paid me` : `I paid ${who}`} back`, `${theyPaid ? `${who} paid me` : `I paid ${who}`} $${Math.max(1, Math.round(x.amount / 2))}`] });
      const pay = full || amt >= x.amount ? x.amount : amt;
      if (amt > x.amount + 0.001) return R(`That's more than the ${M(x.amount)} still owed. ${iouSay(x)}.`, { chips: [`${theyPaid ? `${who} paid me` : `I paid ${who}`} back`] });
      return R("", { net: { type: "iupdate", items: [{ id: x.id, version: x.version }], body: { pay }, who, what: "pay" }, memo: {} });
    }
    // Settle: "settle up with sam", "sam and I are even", "we're square with @kim".
    if (/\b(settle[ds]?|settling|squared?|(?:are|r|we'?re) even|call it even|all good)\b/.test(lo) && !isQ) {
      if (!online) return need();
      const mine = open.filter((x) => iouIs(x, who));
      if (!mine.length) return R(`Nothing's open with <b>${esc(bare(who))}</b> in Borrowed Funds, so you're already square. 🤝`, { actions: [IOU_BTN] });
      return R("", { net: { type: "iupdate", items: mine.map((x) => ({ id: x.id, version: x.version })), body: { settle: true }, who, what: "settle" }, memo: {} });
    }
    // Delete or change: "delete the IOU with sam", "change sam's IOU to $30" ("borrowed funds" works too).
    if (iouWord && /\b(delete|remove|cancel|forget|erase)\b/.test(lo)) {
      if (!online) return need();
      const mine = (list || []).filter((x) => iouIs(x, who) && x.status !== "deleted");
      if (!mine.length) return R(`You have nothing with <b>${esc(bare(who))}</b> in Borrowed Funds.`, { actions: [IOU_BTN] });
      if (mine.length > 1) return R(`You have ${mine.length} entries with ${esc(bare(who))}. Tap one in <b>Bills → Borrowed Funds</b>, then <b>Edit → Delete</b>.`, { actions: [IOU_BTN] });
      return R("", { net: { type: "iupdate", items: [{ id: mine[0].id, version: mine[0].version }], body: { remove: true }, who, what: "remove" }, memo: {} });
    }
    if (iouWord && /\b(change|update|edit|make|set|fix)\b/.test(lo) && amt) {
      if (!online) return need();
      const mine = open.filter((x) => iouIs(x, who));
      if (mine.length !== 1) return R(mine.length ? `You have ${mine.length} open entries with ${esc(bare(who))}. Tap the one to change in <b>Bills → Borrowed Funds</b>.` : `Nothing's open with <b>${esc(bare(who))}</b> in Borrowed Funds.`, { actions: [IOU_BTN] });
      return R("", { net: { type: "iupdate", items: [{ id: mine[0].id, version: mine[0].version }], body: { amount: amt }, who, what: "amount" }, memo: {} });
    }
    return null;
  }
  const NEED_ACCT = "To do that you need an account. Open <b>Messages</b> to create one or log in.";
  function social(ctx, t) {
    const o = String(ctx._orig || t).trim().replace(/[’‘]/g, "'"), lo = o.toLowerCase();
    const online = !!ctx.me;
    const S = ctx.S;
    // How long chats keep messages.
    if (/\bmessages? (?:are |get )?(?:kept|saved|stored)\b|\b(how many|how long|limit|max(imum)?|keep|kept|save[sd]?|store[sd]?)\b.*\b(messages|texts|pins?|pinned)\b|\bpinned messages?\b.*\b(how many|limit|max)/.test(t) && !/\bunread\b/.test(t))
      return R("💬 Each chat (one person or a group) keeps the last <b>100 messages</b> plus up to <b>10 pinned</b> ones. Tap a message to pin it so it's kept.", { actions: [{ label: "Open messages", go: "messages" }] });
    // Your groups.
    if (/\b(what|which|my|list|show)\b.*\bgroups?\b(?! chat with)|\bgroups? (am i|i'?m) in\b|^(my |the )?groups?( chats?)?\W*$/.test(t) && !/\b(make|create|start|new)\b/.test(t) && !findGroup(ctx, lo)) {
      if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
      const gs = ctx.groups || [];
      if (!gs.length) return R("You're not in any group chats yet. Want to make one? Say something like “make a group called Roommates with sam and kim”.", { chips: ["Make a group chat"] });
      return R(`You're in ${gs.length} group chat${gs.length === 1 ? "" : "s"}: ${gs.map((g) => `<b>${esc(g.name)}</b> (${g.size} people)`).join(", ")}.`,
        { chips: gs.slice(0, 2).map((g) => `Who's in ${g.name}?`), actions: [{ label: "Open messages", go: "messages" }] });
    }
    // Make a group.
    if (/\b(make|create|start|new|set up|form)\b.*\b(group|group ?chat|gc)\b/.test(t)) {
      if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
      const nm = /\b(?:called|named|name it|titled)\s+["“']?(.+?)["”']?(?=\s+(?:with|for|and add)\b|\W*$)/i.exec(o);
      const wm = /\bwith\s+(.+)$/i.exec(o);
      const members = wm ? peopleIn(wm[1].replace(/\b(?:called|named)\b.*$/i, "")) : [];
      const name = nm ? nm[1].trim().slice(0, 30) : "";
      if (!name || !members.length) return R(`Sure! Tell me the name and who's in it, like “make a group called <b>Roommates</b> with <b>sam</b> and <b>kim</b>”.${name ? ` (I've got the name <b>${esc(name)}</b>.)` : ""} Or tap <b>👥 New group chat</b> in Messages.`, { actions: [{ label: "Open messages", go: "messages" }] });
      return R("", { net: { type: "gcreate", name, members }, memo: {} });
    }
    const g = findGroup(ctx, lo);
    if (g) {
      // Message a group: "message House: rent is due", "tell the House group that…".
      const v = /^(?:please |can you |could you |can u )?(?:send (?:a |an )?(?:message|msg|text) to|send|message|text|msg|tell|ask)\s+(?:the\s+)?(?:group\s+(?:chat\s+)?)?/i.exec(o);
      if (v && lo.slice(v[0].length).startsWith(g.name.toLowerCase())) {
        const rest = o.slice(v[0].length + g.name.length).replace(/^\s*(?:group(?:\s+chat)?|gc|chat)\b/i, "").replace(/^\s*(?:saying|that says|and say|to say|that|:|,|-)\s*/i, "").trim();
        if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
        if (!rest) return R(`Sure! What should I send to the group <b>${esc(g.name)}</b>?`, { memo: { topic: "msgto", who: "g:" + g.id, name: g.name }, chips: ["Cancel"] });
        return R("", { sendMsg: { to: "g:" + g.id, name: g.name, text: rest.charAt(0).toUpperCase() + rest.slice(1, 500) }, memo: {} });
      }
      // Add people.
      const am = /^(?:please |can you |could you )?add\s+(.+?)\s+to\s+(?:the\s+)?(?:group\s+(?:chat\s+)?)?(.+?)\W*$/i.exec(o);
      if (am && findGroup(ctx, am[2]) === g) {
        const add = peopleIn(am[1]);
        if (add.length) return R("", { net: { type: "gadd", group: g.id, name: g.name, add }, memo: {} });
      }
      // Remove someone.
      const km = /^(?:please |can you |could you )?(?:remove|kick)\s+(.+?)\s+(?:from|out of)\s+(?:the\s+)?(?:group\s+(?:chat\s+)?)?(.+?)\W*$/i.exec(o);
      if (km && findGroup(ctx, km[2]) === g) {
        const who = peopleIn(km[1])[0];
        if (who) return R("", { net: { type: "gremove", group: g.id, name: g.name, who }, memo: {} });
      }
      // Rename it.
      const rn = /\brename\s+(?:the\s+)?(?:group\s+(?:chat\s+)?)?(.+?)\s+(?:group\s+)?(?:to|as)\s+["“']?(.+?)["”']?\W*$/i.exec(o) || /\b(?:change|call)\s+(?:the\s+)?(?:name of\s+)?(?:group\s+)?(.+?)(?:'s name)?\s+(?:to|as)\s+["“']?(.+?)["”']?\W*$/i.exec(o);
      if (rn && findGroup(ctx, rn[1]) === g && rn[2].trim()) return R("", { net: { type: "grename", group: g.id, name: g.name, to: rn[2].trim().slice(0, 30) }, memo: {} });
      // Leave it: ask first.
      if (/^(?:i want to |let me |please )?(?:leave|exit|quit|get out of)\b/.test(t)) {
        if (/\bnow\W*$/.test(t)) return R("", { net: { type: "gleave", group: g.id, name: g.name }, memo: {} });
        return R(`Leave <b>${esc(g.name)}</b>? You'll stop getting its messages, and bills shared with the group leave your Bills (you keep your own copy).`, { chips: [`Leave ${g.name} now`, "Never mind"] });
      }
      // Who's in it.
      if (/\b(who'?s|who is|who are|members|people)\b/.test(t)) {
        if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
        return R("", { net: { type: "ginfo", group: g.id, name: g.name }, memo: {} });
      }
    }
    // "Who's in House?" when there's no group called that.
    { const wi = /^(?:who'?s|who is|who are|whos)\s+in\s+(?:the\s+|my\s+|our\s+)?(.+?)(?:\s+(?:group|chat|gc|group chat))?\W*$/.exec(lo);
      if (wi && !g && !/^(charge|it|that|this|there|today|tonight|tomorrow|town|here|my (group|groups))$/.test(wi[1])) {
        if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
        const gs = ctx.groups || [];
        return R(`I don't see a group called <b>${esc(wi[1])}</b>.${gs.length ? ` Your groups: ${gs.map((x) => `<b>${esc(x.name)}</b>`).join(", ")}.` : " You're not in any group chats yet."}`,
          { chips: gs.length ? gs.slice(0, 2).map((x) => `Who's in ${x.name}?`) : ["Make a group chat", "What are my groups?"] });
      }
    }
    // Shared bills.
    const bills = S.bills || [];
    const shared = bills.filter((b) => b.shared);
    if (/\bshared bills?\b|\bbills? (?:are |i'?ve |i have )?shared\b|\bwhat'?s shared\b|\bwhich (?:of my )?bills\b.*\bshared\b|\bbills? i share\b|\bwho (?:do|am) i shar/.test(t) && !/^(share|stop|unshare|delete)\b/.test(t) && !/\b(notifications?|notifs?|alerts?)\b/.test(t)) {
      if (!shared.length) return R("None of your bills are shared right now. To share one, say something like “share rent with Roommates”, or open the bill in Bills and tap <b>👥 Share this bill</b>.", { actions: [OPEN_BILLS] });
      return R(`👥 ${shared.length} shared bill${shared.length === 1 ? "" : "s"}:<ul>${shared.map((b) => `<li><b>${esc(b.name)}</b> (${M(+b.amount || 0)}) with ${esc(sharedWith(ctx, b))}${updatedBy(ctx, b.shared) ? ", updated " + updatedBy(ctx, b.shared) : ""}</li>`).join("")}</ul>Anyone it's shared with can change, delete or stop sharing it.`,
        { actions: [OPEN_BILLS], chips: shared.slice(0, 1).map((b) => `Who changed ${b.name}?`) });
    }
    // Mutuals: the people you've shared bills with.
    const muts = ctx.mutuals || [];
    if (/\bmutuals?\b/.test(t) && !/^(?:please |can you |could you )?share\b/.test(t)) {
      if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
      if (!muts.length) return R("You don't have any mutuals yet. 🤝 Once you share a bill with someone (or they share one with you), they're saved as a mutual so you can share with them again in one tap.", { actions: [OPEN_BILLS] });
      const own = bills.filter((x) => !x.shared && x.name);
      return R(`🤝 Your mutuals (${muts.length}): ${muts.map((m) => `<b>${esc(whoName(m))}</b>`).join(", ")}.<br>They show up first when you tap <b>👥 Share this bill</b>.`,
        { actions: [OPEN_BILLS], chips: own.slice(0, 1).map((x) => `Share ${x.name} with ${muts[0].username || "#" + muts[0].id}`) });
    }
    // Share a bill: "share rent with Roommates", "share my phone bill with @sam and @kim".
    const sm = /^(?:please |can you |could you )?share\s+(?:my\s+|the\s+|our\s+)?(.+?)\s+(?:bill\s+)?with\s+(?:the\s+)?(.+?)\W*$/i.exec(o);
    if (sm && !/\b(schedule|week|shifts?|day off|data|code|id|username)\b/i.test(sm[1])) {
      const tg = findGroup(ctx, sm[2]);
      if (/^(?:(?:a|an|one|some|any)(?:\s+bills?)?|bills?)$/i.test(sm[1].trim())) {
        const own = bills.filter((x) => !x.shared && x.name);
        if (!own.length) return R("You don't have any unshared bills yet. Add one first, like “add rent $900 due the 1st”.", { actions: [OPEN_BILLS] });
        return R(`Which bill should I share${tg ? ` with <b>${esc(tg.name)}</b>` : ""}?`, { chips: own.slice(0, 4).map((x) => `Share ${x.name} with ${tg ? tg.name : sm[2]}`) });
      }
      const b = findBill(S, sm[1].toLowerCase());
      const allMuts = /^(?:all (?:of )?)?(?:my |our )?mutuals?$/i.test(sm[2].trim());
      const to = tg ? [] : allMuts ? muts.map((m) => "#" + m.id) : peopleIn(sm[2].replace(/\b(?:group|group chat)\b/i, ""));
      if (allMuts && !muts.length) return R("You don't have any mutuals yet. Share a bill with someone once, like “share rent with sam”, and they'll be saved as a mutual.", { actions: [OPEN_BILLS] });
      if (b) {
        if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
        if (!tg && !to.length) return R(`Who should I share <b>${esc(b.name)}</b> with? Say a group name or @username, like “share ${esc(b.name.toLowerCase())} with Roommates”.`, { chips: muts.slice(0, 2).map((m) => `Share ${b.name} with ${m.username || "#" + m.id}`).concat((ctx.groups || []).slice(0, 2).map((x) => `Share ${b.name} with ${x.name}`)).slice(0, 3) });
        if (b.shared) {
          if (tg || b.shared.group) return R(`<b>${esc(b.name)}</b> is already shared with ${esc(sharedWith(ctx, b))}.${tg && (!b.shared.group || b.shared.group.id !== tg.id) ? " To share it with a different group, stop sharing it first, then share it again." : ""}`, { chips: [`Stop sharing ${b.name}`], actions: [OPEN_BILLS] });
          return R("", { net: { type: "badd", billId: b.id, name: b.name, add: to }, memo: {} });
        }
        return R("", { net: Object.assign({ type: "bshare", billId: b.id, name: b.name }, tg ? { group: tg.id, groupName: tg.name } : { to }), memo: {} });
      }
      if (bills.length && /\b(bill|rent|payment|subscription|insurance|phone|car|utilit|electric|internet|wifi)\b/i.test(sm[1])) return R(`I couldn't find a bill called “${esc(sm[1])}”. Your bills: ${bills.map((x) => esc(x.name)).join(", ")}.`, { actions: [OPEN_BILLS] });
    }
    // Stop sharing / delete for everyone.
    if (/\b(stop sharing|unshare|un-share|don'?t share)\b/.test(t) || /\b(delete|remove)\b.*\bfor (?:everyone|everybody|all of us|all)\b/.test(t)) {
      const b = findBill(S, t);
      const del = !/\b(stop sharing|unshare|un-share|don'?t share)\b/.test(t);
      if (!b) return R(shared.length ? `Which bill? Your shared bills: ${shared.map((x) => esc(x.name)).join(", ")}.` : "None of your bills are shared.", { chips: shared.slice(0, 2).map((x) => del ? `Delete ${x.name} for everyone` : `Stop sharing ${x.name}`) });
      if (!b.shared) return R(`<b>${esc(b.name)}</b> isn't shared${del ? `. To remove it, say “remove ${esc(b.name.toLowerCase())}”.` : "."}`, { actions: [OPEN_BILLS] });
      if (!online) return R(NEED_ACCT, { actions: [{ label: "Open messages", go: "messages" }] });
      return R("", { net: { type: "bremove", billId: b.id, name: b.name, mode: del ? "delete" : "unshare" }, memo: {} });
    }
    // When was a bill last paid (and when's the next one).
    if (/\bwhen did i (?:last |actually )?pa(?:y|id)\b|\blast (?:paid|payment|time i paid)\b|\bwhen was\b.*\bpaid\b/.test(t) && !(/\blast payment (?:is|on|will be|date)\b/.test(t) && !/^(when|what|did|have|is)\b|\?\s*$/.test(t))) {
      const b = findBill(S, t);
      if (b && T.hasBalance(b) && /\b(when is|when'?s|when will|what is|what'?s)\b.*\b(last|final) payment\b/.test(t)) return R(balanceLine(ctx, b, S), { actions: [OPEN_BILLS] });
      if (b) {
        const st = T.billStatus(b, S, ctx.today);
        const next = st.next != null ? ` The next one is due <b>${fd(st.next)}</b>.` : "";
        if (st.overdue != null) return R(`⚠️ <b>${esc(b.name)}</b> for ${fd(st.overdue)} isn't marked paid yet.${st.last != null ? ` Before that you last paid it on ${fd(st.last)}.` : ""}${next}`, { chips: [`I paid ${b.name}`], actions: [OPEN_BILLS] });
        if (st.last != null) return R(`✅ You last paid <b>${esc(b.name)}</b> on <b>${fd(st.last)}</b>${st.lastDue != null && st.lastDue !== st.last ? ` (the ${fd(st.lastDue)} ${b.freq === "check" ? "paycheck" : "bill"})` : ""}.${next}`, { actions: [OPEN_BILLS] });
        return R(`I don't have <b>${esc(b.name)}</b> marked paid yet.${next} Tick it in Bills or tell me “I paid ${esc(b.name.toLowerCase())}”.`, { chips: [`I paid ${b.name}`], actions: [OPEN_BILLS] });
      }
    }
    // When was a bill last changed, and by whom.
    if (/\b(when|who)\b.*\b(updated?|changed?|edited?|modified|touched)\b|\blast (updated|changed|edited|update|change)\b/.test(t) && !/\b(balance|balances|schedule|shift|setting|settings|username|pay rate|upt|pto)\b/.test(t)) {
      const b = findBill(S, t);
      if (b) {
        if (b.shared) return R(updatedBy(ctx, b.shared) ? `<b>${esc(b.name)}</b> (${M(+b.amount || 0)}) was last updated <b>${updatedBy(ctx, b.shared)}</b>. It's shared with ${esc(sharedWith(ctx, b))}.` : `<b>${esc(b.name)}</b> (${M(+b.amount || 0)}) is shared with ${esc(sharedWith(ctx, b))}. Nobody has changed it since it was shared.`, { actions: [OPEN_BILLS] });
        if (b.updated) return R(`You last changed <b>${esc(b.name)}</b> ${agoText(b.updated, ctx.now)}. It isn't shared, so only you can change it.`, { actions: [OPEN_BILLS] });
        return R(`<b>${esc(b.name)}</b> hasn't been changed since before I started keeping track. It isn't shared, so only you can change it.`, { actions: [OPEN_BILLS] });
      }
      if (/\bbills?\b/.test(t) && bills.length) {
        const all = bills.map((x) => ({ b: x, at: x.shared ? x.shared.updated : x.updated || 0 })).filter((x) => x.at).sort((a, b) => b.at - a.at);
        if (all.length) return R(`Last changes:<ul>${all.slice(0, 5).map((x) => `<li><b>${esc(x.b.name)}</b>: ${agoText(x.at, ctx.now)}${x.b.shared ? ` by ${esc(x.b.shared.by && ctx.me && x.b.shared.by.id === ctx.me.id ? "you" : whoName(x.b.shared.by))}` : " by you"}</li>`).join("")}</ul>`, { actions: [OPEN_BILLS] });
      }
    }
    return null;
  }

  function billTo(ctx, t) {
    const raw = ctx._raw || t;
    let m = /^(?:please |can you |could you )?(remind|send|suggest|share)\s+(?:about |a |the |my )*(.+?)\s+(?:to|with)\s+(@[a-z0-9_.-]{3,20}|#[a-z0-9]{6})\s*[.!]?$/i.exec(raw);
    let verb, who, what;
    if (m) { verb = m[1]; what = m[2]; who = m[3]; }
    else {
      m = /^(?:please |can you |could you )?(remind|send|suggest|share|tell)\s+(@?[a-z0-9_.-]{3,20}|#[a-z0-9]{6})\s+(?:about |of |to pay |that |the |a |my |bill:? )*(.+)$/i.exec(raw);
      if (!m) return null;
      verb = m[1]; who = m[2]; what = m[3];
    }
    if (/^(me|my|myself|the|a|an|timely|you|him|her|them|us|it|everyone|about)$/i.test(who)) return null;
    const lw = what.toLowerCase();
    if (!/\b(bill|bills|due|rent|payment|owe|mortgage|subscription|insurance)\b/.test(lw) && !findBill(ctx.S, lw) && !/^[@#]/.test(who)) return null;
    const b = billFromText(/\b(bill|due)\b/.test(lw) ? lw : lw + " bill", ctx) || (findBill(ctx.S, lw) ? billFromText(findBill(ctx.S, lw).name + " bill", ctx) : null);
    if (!b) return null;
    const note = /^remind/i.test(verb) ? "remind" : /^suggest/i.test(verb) ? "suggest" : "share";
    const draft = billMsg(b, note);
    const at = bare(who);
    return R(`🧾 I wrote it for <b>${esc(at)}</b>: “${esc(draft)}”. They'll get buttons to add it to their bills or set a reminder. Check it, then tap <b>Send</b>.`,
      { actions: [{ label: "Open messages", go: "messages", with: who, draft, bill: Object.assign({}, b, { note }) }], auto: true });
  }

  function msgHelp(text, ctx, meta) {
    ctx = Object.assign({ memo: {} }, ctx);
    const S = ctx.S, t = String(text || "").toLowerCase();
    const replies = [];
    const bill = meta && meta.bill ? meta.bill : !/\b(swap|switch|trade|cover|pick up)\b/.test(t) ? billFromText(text, ctx) : null;
    if (bill && bill.name) {
      const a = billActions(bill, ctx), due = billDueText(bill);
      return { note: `🧾 ${bill.name}${+bill.amount > 0 ? ` (${M(+bill.amount)})` : ""}${due ? `, due ${due}` : ""}.${a.have ? " You already have it in your bills." : ""}`,
        q: "", bill, add: a.have ? "" : a.add, remind: a.remind,
        replies: [bill.note === "suggest" ? "Good idea, thanks!" : "Thanks, I'll pay it!", "Already paid ✅", "👍"] };
    }
    const fdx = T.findDates(t, ctx.today);
    let d = fdx.dates.length ? fdx.dates[0] : /\b(tonight|today)\b/.test(t) ? ctx.today : null;
    const p = d != null ? T.dayPlan(d, S, ctx.DAYS) : null;
    let note = "", q = "";
    if (d != null && /\bswap|switch|trade\b/.test(t)) {
      q = `Can I swap ${md(d)}?`;
      if (!p.working) note = `You're off ${wdn(d)}, so a swap would mean you work it. Ask me “${q}” for the rules.`;
      else {
        const cc = T.changeCheck("swap", d, p.shift.start, ctx.now, S, ctx.DAYS);
        const bad = cc.checks.find((c) => !c.ok);
        note = bad ? `❌ A swap for ${wdn(d)} won't work: ${bad.detail || bad.label}.` : `✅ You can swap ${wdn(d)}. Deadline: ${new Date(cc.deadline).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${C(new Date(cc.deadline).getHours() * 60 + new Date(cc.deadline).getMinutes())}.`;
        replies.push(bad ? `Sorry, I can't swap ${T.WEEKDAYS[T.weekday(d)]}` : `Yes, I can swap ${T.WEEKDAYS[T.weekday(d)]}!`);
      }
    } else if (d != null && /\bcover|pick up|take (my|her|his|their) shift\b/.test(t)) {
      q = `Do I work ${md(d)}?`;
      if (p.working) { note = `You already work ${wdn(d)} (${shiftLine(p)}), so you can't cover then.`; replies.push(`Sorry, I work ${T.WEEKDAYS[T.weekday(d)]} too`); }
      else {
        const flip = {}; flip[d] = true;
        const run = T.consecutiveRun ? T.consecutiveRun(d, S, ctx.DAYS, true) : 0;
        const max = +S.schedule.maxConsecutive || 6;
        note = run > max ? `❌ You're off ${wdn(d)}, but covering would make ${run} days in a row (max ${max}).` : `✅ You're off ${wdn(d)}, so you could cover it${run > 1 ? ` (that'd be ${run} days in a row)` : ""}.`;
        replies.push(run > max ? "Sorry, that'd be too many days in a row" : `I can cover ${T.WEEKDAYS[T.weekday(d)]}!`);
      }
    } else if (d != null && /\b(work(ing)?|off|shift|schedule|free|busy|get off|start)\b/.test(t)) {
      q = `What's my schedule on ${md(d)}?`;
      note = p.working ? `You work ${wdn(d)}, ${shiftLine(p)}.` : `You're off ${wdn(d)}. 🎉`;
      replies.push(p.working ? `I work ${T.WEEKDAYS[T.weekday(d)]} ${shiftLine(p)}` : `I'm off ${T.WEEKDAYS[T.weekday(d)]}!`);
    } else if (/\b(when|what time) (do|are) you (get off|off|done|working|work)\b|\byour schedule\b|\bare you working\b/.test(t)) {
      note = "Want to share your schedule? Tap a button below.";
    } else if (/\bpay ?day|paid|paycheck\b/.test(t)) {
      q = "When do I get paid?";
      const ws = T.nextPaycheckWeek(ctx.today, S), pd = T.paydayFor(ws, S);
      note = `Your next payday is ${wdn(pd)}.`;
    }
    replies.push("👍 Sounds good", "Let me check");
    return { note, q, replies: replies.slice(0, 3) };
  }
  root.TBAsk = { answer, msgHelp, billFromText, billMsg, billActions, shareText, help, isCommand, alerts: (ctx) => alerts(Object.assign({ memo: {} }, ctx)), autocorrect,
    billPrompt: (ctx) => billPrompt(Object.assign({ memo: {} }, ctx), [], "Quick bill check:") };
})(typeof self !== "undefined" ? self : this);
