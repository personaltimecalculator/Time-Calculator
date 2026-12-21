/* The helper's silly side (Timely studio → Fun).
   Silly moments (on unless turned off): now and then it spins, bounces ("boing!"), sips a drink (and sometimes spills
   the coffee), sneezes its hat off, gets the hiccups, blows a bubble, plays peekaboo, makes a silly face, gets bumped
   by a little car and sent flying around the screen, has a friend over, or rolls off to the side and along the tab bar.
   Plays with its accessories: takes its glasses or hat off for a few seconds, or tries on another one for a while.
   The drawings come from bot.js; this file only moves them and never changes the saved look. Nothing starts while the
   chat or a window is open, while you type, with Animations off or in the background, and a tap on the helper ends it. */
(function (root) {
  "use strict";
  const TB = root.TBot;
  const STOP = { stop: true };
  const NS = "http://www.w3.org/2000/svg";
  // How often a silly moment comes, in milliseconds (a random wait between the two).
  const FREQ = { some: [150e3, 360e3], often: [45e3, 120e3], lots: [12e3, 30e3] };
  const FIDGET = [80e3, 200e3];
  const E = {
    lin: (k) => k,
    inQ: (k) => k * k,
    outQ: (k) => 1 - (1 - k) * (1 - k),
    io: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
    back: (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2),
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const gap = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const r1 = (n) => Math.round(n * 10) / 10;

  let C = null; // what the app hands over: see init()
  let cur = null; // the moment playing now
  let funT = null, fidT = null, backT = null, swapped = null;

  /* ---------- one moment at a time: everything it starts ends with it ---------- */
  function runner(id, hold) {
    const r = { id, hold, dead: false, els: [], timers: [], frames: new Set(), pend: new Set(), look: false };
    const later = (fn) => { r.pend.add(fn); return () => r.pend.delete(fn); };
    r.wait = (ms) => new Promise((res, rej) => {
      const done = later(() => rej(STOP));
      r.timers.push(setTimeout(() => { done(); if (r.dead) rej(STOP); else res(); }, ms));
    });
    // fn(eased k, raw k) runs every frame for ms; returning true ends it early.
    r.tween = (ms, fn, ease) => new Promise((res, rej) => {
      const done = later(() => rej(STOP));
      let t0 = 0, id0 = 0;
      const step = (now) => {
        r.frames.delete(id0);
        if (r.dead) { done(); rej(STOP); return; }
        if (!t0) t0 = now;
        const k = Math.min(1, (now - t0) / Math.max(1, ms));
        let quit = false;
        try { quit = fn(ease ? ease(k) : k, k) === true; } catch (e) { done(); rej(e); return; }
        if (k < 1 && !quit) { id0 = requestAnimationFrame(step); r.frames.add(id0); } else { done(); res(); }
      };
      id0 = requestAnimationFrame(step); r.frames.add(id0);
    });
    r.both = (list) => Promise.all(list.filter(Boolean));
    // The helper in its button, drawn again with a face (and anything else: extra, off).
    r.face = (mood, over) => {
      const b = C.bot(); if (!b) return null;
      b.innerHTML = C.draw(Object.assign({ cls: "t-float", mood }, over || {}));
      return b.querySelector("svg");
    };
    r.center = () => {
      const b = C.bot(), sv = b && (b.querySelector("svg") || b);
      const q = sv ? sv.getBoundingClientRect() : { left: innerWidth - 70, top: innerHeight - 140, width: 58, height: 58 };
      return { x: q.left + q.width / 2, y: q.top + q.height / 2, s: q.width || 58 };
    };
    // Things on top of the page (the helper out of its button, a car, a friend, words).
    r.el = (html, cls, w, h) => {
      const el = document.createElement("div");
      el.className = "fun-el " + (cls || "");
      el.setAttribute("aria-hidden", "true");
      if (w) { el._w = w; el._h = h || w; el.style.width = w + "px"; el.style.height = (h || w) + "px"; }
      el.innerHTML = html;
      document.body.appendChild(el);
      r.els.push(el);
      return el;
    };
    r.put = (el, x, y, rot, sx, sy) => {
      const w = el._w || el.offsetWidth, h = el._h || el.offsetHeight;
      el.style.transform = `translate(${r1(x - w / 2)}px, ${r1(y - h / 2)}px) rotate(${r1(rot || 0)}deg) scale(${sx == null ? 1 : r1(sx * 100) / 100}, ${r1((sy == null ? (sx == null ? 1 : sx) : sy) * 100) / 100})`;
    };
    r.actor = (over, size) => {
      const c = r.center(), s = size || c.s;
      const el = r.el(C.draw(Object.assign({ cls: "" }, over || {})), "fun-actor", s);
      r.put(el, c.x, c.y);
      return el;
    };
    r.redraw = (el, over) => { el.innerHTML = C.draw(Object.assign({ cls: "" }, over || {})); };
    // A word that pops up and floats away ("boing!", "BONK!").
    r.say = (text, x, y, o) => {
      o = o || {};
      const el = r.el(`<span>${esc(text)}</span>`, "fun-say" + (o.pow ? " pow" : "") + (o.plain ? " plain" : ""));
      const w = el.offsetWidth || 40, h = el.offsetHeight || 20;
      el._w = w; el._h = h;
      const X = Math.min(Math.max(x, w / 2 + 6), innerWidth - w / 2 - 6), tilt = o.tilt || 0, ms = o.ms || 1000;
      r.put(el, X, y, tilt, .4);
      r.tween(ms, (k) => {
        const pop = k < .18 ? E.back(k / .18) : 1;
        el.style.opacity = k < .72 ? 1 : Math.max(0, 1 - (k - .72) / .28);
        r.put(el, X, y - 18 * E.outQ(k), tilt, .4 + .6 * pop);
      }).then(() => el.remove(), () => {});
      return el;
    };
    // The helper leaves its button (the button waits, empty) and comes back.
    r.out = () => { const f = C.fab(); if (f) f.classList.add("fun-out"); };
    r.back = () => { const f = C.fab(); if (f) f.classList.remove("fun-out"); };
    r.kill = () => {
      if (r.ended) return;
      r.dead = true;
      r.timers.forEach(clearTimeout);
      r.frames.forEach((f) => cancelAnimationFrame(f));
      Array.from(r.pend).forEach((f) => f());
      r.end();
    };
    // Puts everything back. Runs once, right away when stopped, so a moment that starts next keeps what it sets.
    r.end = () => {
      if (r.ended) return;
      r.ended = r.dead = true;
      r.els.forEach((el) => el.remove());
      r.els = [];
      const f = C.fab(), b = C.bot();
      if (f) f.classList.remove("fun-out");
      if (b) { b.style.transform = ""; b.style.transformOrigin = ""; b.style.opacity = ""; b.style.clipPath = ""; }
      if (r.look) { r.look = false; C.setLook(null); }
    };
    return r;
  }

  /* ---------- small helpers for the drawing itself (in its own units, 64 wide) ---------- */
  const svgEl = (parent, tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k]));
    parent.appendChild(e);
    return e;
  };
  const look = () => {
    const c = C.cfg(), hol = TB.holidayOutfit(c), ch = TB.CHARS[c.char] || TB.CHARS.timely;
    return { c, ch, head: c.head || hol.head || "", face: c.face || "", extra: c.extra || hol.extra || "" };
  };
  // Takes a part off (it lifts away and fades) or puts it back (the other way round).
  const PART = { head: ".t-hatw", face: ".t-fitem", extra: ".t-xtra" };
  const LIFT = { head: -9, face: -5, extra: 6 };
  function part(r, slot, out) {
    const sv = C.bot() && C.bot().querySelector("svg"), g = sv && sv.querySelector(PART[slot]);
    if (!g) return Promise.resolve();
    const dy = LIFT[slot];
    const set = (k) => { g.setAttribute("transform", `translate(0 ${r1(dy * k)})`); g.setAttribute("opacity", String(1 - k)); };
    set(out ? 0 : 1);
    return r.tween(out ? 420 : 480, (k) => set(out ? k : 1 - k), out ? E.inQ : E.outQ);
  }

  /* ---------- the moments ---------- */
  async function spin(r) {
    const b = C.bot();
    r.face(pick(["happy", "excited", "silly"]));
    const turns = Math.random() < .5 ? 1 : 2, dir = Math.random() < .5 ? 1 : -1;
    await r.tween(2000 * turns + 500, (k) => { b.style.transform = `rotate(${r1(dir * 360 * turns * k)}deg)`; }, E.io);
    b.style.transform = "";
    r.face("dizzy");
    await r.wait(2600);
  }

  async function boing(r) {
    const b = C.bot();
    b.style.transformOrigin = "50% 100%";
    r.face("excited");
    const n = 3 + (Math.random() < .4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const c = r.center();
      r.say("boing!", c.x + (i % 2 ? 20 : -20), c.y - c.s * .8, { tilt: i % 2 ? 10 : -10 });
      C.sfx("boing");
      await r.tween(270, (k) => { b.style.transform = `translateY(${r1(-36 * k)}px) scale(${r1((1 - .06 * k) * 100) / 100}, ${r1((1 + .08 * k) * 100) / 100})`; }, E.outQ);
      await r.tween(250, (k) => { b.style.transform = `translateY(${r1(-36 * (1 - k))}px) scale(${r1((.94 + .06 * k) * 100) / 100}, ${r1((1.08 - .08 * k) * 100) / 100})`; }, E.inQ);
      await r.tween(150, (k) => { const q = Math.sin(k * Math.PI); b.style.transform = `scale(${r1((1 + .12 * q) * 100) / 100}, ${r1((1 - .14 * q) * 100) / 100})`; });
    }
    b.style.transform = "";
    r.face("happy");
    await r.wait(600);
  }

  // A sip of its drink (its own, or one it brings). Coffee sometimes tips over instead.
  const RIM = { mug: -5.2, energy: -10.2, soda: -7.8 };
  async function sip(r, spill) {
    const L = look(), own = TB.DRINKS[L.c.extra] ? L.c.extra : "";
    const drink = own || pick(Object.keys(TB.DRINKS));
    const spills = drink === "mug" && (spill === true || (spill == null && Math.random() < .3)); // spill: true, false, or null (by chance)
    const p = L.ch.side, f = L.ch.face;
    const dir = p.x > 32 ? -1 : 1; // the mouth is that way
    const mx = f.x, my = f.y + (f.my + .6) * f.s;
    const a = dir * 42, ar = a * Math.PI / 180, rim = RIM[drink];
    const tx = mx - dir * 1.2 + rim * Math.sin(ar), ty = my - rim * Math.cos(ar);
    let st = { x: p.x, y: p.y, a: 0, o: 1 };
    let g = null;
    const draw = (mood) => { const sv = r.face(mood, { extra: drink }); g = sv && sv.querySelector(".t-xtra"); apply(); return sv; };
    const apply = () => {
      if (!g) return;
      g.setAttribute("transform", `translate(${r1(st.x)} ${r1(st.y)}) rotate(${r1(st.a)}) translate(${-p.x} ${-p.y})`);
      g.setAttribute("opacity", String(r1(st.o * 100) / 100));
    };
    const go = (ms, to, ease) => { const s0 = Object.assign({}, st); return r.tween(ms, (k) => { Object.keys(to).forEach((key) => { st[key] = s0[key] + (to[key] - s0[key]) * k; }); apply(); }, ease || E.io); };
    if (!own) { st.o = 0; draw("happy"); await go(300, { o: 1 }); } else draw("happy");
    await r.wait(250);
    if (!spills) {
      await go(650, { x: tx, y: ty, a });
      draw("sip");
      const c = r.center();
      r.say(drink === "mug" ? "sip…" : "slurp!", c.x - dir * c.s * .55, c.y - c.s * .62, { plain: true, ms: 1100 });
      await r.tween(1400, (k) => { st.a = a + dir * 7 * Math.sin(k * Math.PI * 3); apply(); });
      await go(600, { x: p.x, y: p.y, a: 0 });
      draw("yum");
      const c2 = r.center();
      r.say("ahh!", c2.x, c2.y - c2.s * .72, { plain: true });
      await r.wait(900);
      if (!own) await go(350, { o: 0 });
      r.face("happy");
      await r.wait(700);
      return;
    }
    // Spilled! Lifts it, it wobbles, and over it goes.
    await go(420, { x: p.x + (tx - p.x) * .45, y: p.y + (ty - p.y) * .45, a: a * .4 });
    draw("surprised");
    await r.tween(520, (k) => { st.a = a * .4 + 22 * Math.sin(k * Math.PI * 4) * (1 - k * .3); apply(); });
    const tip = -dir * 108;
    await go(300, { x: st.x - dir * 4, y: p.y + 3, a: tip }, E.inQ);
    C.sfx("bonk");
    const sv = C.bot() && C.bot().querySelector("svg"), host = g && g.parentNode;
    const c = r.center();
    r.say("oops!", c.x, c.y - c.s * .75, { pow: true });
    if (host) {
      const rx = st.x - dir * 6, ry = st.y + 2, drops = [];
      for (let i = 0; i < 7; i++) drops.push({ el: svgEl(host, "circle", { cx: rx, cy: ry, r: String(.9 + Math.random() * .9), fill: "#6b3f22" }), vx: -dir * (2 + Math.random() * 6), vy: -3 - Math.random() * 4 });
      const pud = svgEl(host, "ellipse", { cx: String(r1(st.x - dir * 7)), cy: "61", rx: "0", ry: "0", fill: "#6b3f22", opacity: ".85" });
      await r.tween(800, (k) => {
        drops.forEach((d) => { d.el.setAttribute("cx", r1(rx + d.vx * k * 2.2)); d.el.setAttribute("cy", r1(ry + d.vy * k * 2 + 26 * k * k)); d.el.setAttribute("opacity", String(1 - k * .7)); });
        pud.setAttribute("rx", r1(10 * E.outQ(k))); pud.setAttribute("ry", r1(2.4 * E.outQ(k)));
      });
      drops.forEach((d) => d.el.remove());
      draw("oops");
      const pud2 = svgEl(g.parentNode, "ellipse", { cx: pud.getAttribute("cx"), cy: "61", rx: "10", ry: "2.4", fill: "#6b3f22", opacity: ".85" });
      await r.wait(1500);
      await r.both([go(500, { o: 0 }), r.tween(500, (k) => { pud2.setAttribute("opacity", String(r1((.85 * (1 - k)) * 100) / 100)); })]);
    } else if (sv) await r.wait(1500);
    r.face("laugh");
    await r.wait(1400);
  }

  async function sillyFace(r) {
    const b = C.bot();
    b.style.transformOrigin = "50% 90%";
    r.face(pick(["silly", "goofy", "wink", "laugh", "starry"]));
    await r.tween(1000, (k) => { b.style.transform = `rotate(${r1(Math.sin(k * Math.PI * 4) * 10 * (1 - k * .6))}deg)`; });
    b.style.transform = "";
    await r.wait(2400);
  }

  async function sneeze(r) {
    const b = C.bot(), L = look();
    b.style.transformOrigin = "50% 92%";
    r.face("surprised");
    let c = r.center();
    r.say("ah…", c.x - 16, c.y - c.s * .7, { plain: true });
    await r.tween(700, (k) => { b.style.transform = `rotate(${r1(-7 * k)}deg) scale(1, ${r1((1 + .05 * k) * 100) / 100})`; }, E.outQ);
    r.say("ah…", c.x + 6, c.y - c.s * .82, { plain: true });
    await r.tween(650, (k) => { b.style.transform = `rotate(${r1(-7 - 6 * k)}deg) scale(1, ${r1((1.05 + .04 * k) * 100) / 100})`; }, E.outQ);
    const sv = r.face("achoo");
    c = r.center();
    r.say("ACHOO!", c.x, c.y - c.s * .9, { pow: true });
    C.sfx("pop");
    const hat = sv && sv.querySelector(".t-hatw"), hx = L.ch.head.x, hy = L.ch.head.y - 6;
    // A little puff of sneeze in front of the mouth.
    const mood = sv && sv.querySelector(".t-mood"), my = L.ch.face.my;
    const puffs = mood ? [0, 1, 2].map((i) => svgEl(mood, "circle", { cx: "0", cy: String(my + 1), r: "0", fill: "#e2e8f0", opacity: ".9" })) : [];
    await r.both([
      r.tween(420, (k) => { b.style.transform = `rotate(${r1(-13 + 25 * E.back(k))}deg) translateY(${r1(-4 * Math.sin(k * Math.PI))}px)`; }),
      hat ? r.tween(1150, (k) => { hat.setAttribute("transform", `translate(0 ${r1(-30 * Math.sin(k * Math.PI))}) rotate(${r1(360 * E.io(k))} ${hx} ${hy})`); }) : null,
      puffs.length ? r.tween(700, (k) => { puffs.forEach((p, i) => { const a = (-25 + i * 25) * Math.PI / 180; p.setAttribute("cx", r1(Math.sin(a) * 14 * k)); p.setAttribute("cy", r1(my + 1 + Math.cos(a) * 9 * k)); p.setAttribute("r", r1(2.5 + 2.5 * k)); p.setAttribute("opacity", String(r1((1 - k) * 90) / 100)); }); }) : null,
    ]);
    r.face("oops");
    await r.tween(380, (k) => { b.style.transform = `rotate(${r1(12 * (1 - k))}deg)`; }, E.outQ);
    b.style.transform = "";
    await r.wait(1300);
    r.face("happy");
    await r.wait(400);
  }

  async function hiccup(r) {
    const b = C.bot();
    b.style.transformOrigin = "50% 100%";
    r.face("oops");
    await r.wait(400);
    for (let i = 0; i < 3; i++) {
      const c = r.center();
      r.face("surprised");
      r.say("hic!", c.x + (i % 2 ? 18 : -16), c.y - c.s * .72, { plain: true, tilt: i % 2 ? 8 : -8 });
      C.sfx("pop");
      await r.tween(160, (k) => { b.style.transform = `translateY(${r1(-11 * k)}px) scale(.97, 1.05)`; }, E.outQ);
      await r.tween(170, (k) => { b.style.transform = `translateY(${r1(-11 * (1 - k))}px)`; }, E.inQ);
      b.style.transform = "";
      r.face("oops");
      await r.wait(650 + Math.random() * 550);
    }
    r.face("laugh");
    await r.wait(1500);
  }

  async function gum(r) {
    const L = look(), my = L.ch.face.my;
    let sv = r.face("happy"), mood = sv && sv.querySelector(".t-mood");
    if (!mood) return;
    const ball = svgEl(mood, "circle", { cx: "0", cy: String(my + 1), r: "0", fill: "#f9a8d4", stroke: "#ec4899", "stroke-width": ".8", opacity: ".93" });
    const shine = svgEl(mood, "ellipse", { cx: "0", cy: "0", rx: "0", ry: "0", fill: "#ffffff", opacity: ".55" });
    await r.tween(1900, (k) => {
      const R = 11.5 * E.outQ(k) * (1 + .05 * Math.sin(k * 26));
      ball.setAttribute("r", r1(R)); ball.setAttribute("cy", r1(my + 1 + R * .35));
      shine.setAttribute("cx", r1(-R * .38)); shine.setAttribute("cy", r1(my + 1 - R * .2)); shine.setAttribute("rx", r1(R * .22)); shine.setAttribute("ry", r1(R * .14));
    });
    await r.wait(250);
    const c = r.center();
    C.sfx("pop");
    r.say("POP!", c.x, c.y - c.s * .8, { pow: true });
    sv = r.face("surprised"); mood = sv && sv.querySelector(".t-mood");
    if (mood) {
      // Gum all over its face for a moment.
      let d = "";
      for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2, rr = 10.5 + (i % 2 ? 2.6 : -.4) + (i % 5 === 0 ? 2 : 0); d += `${i ? "L" : "M"}${r1(Math.cos(a) * rr * 1.15)} ${r1(my + Math.sin(a) * rr * .72)}`; }
      const splat = svgEl(mood, "path", { d: d + "Z", fill: "#f9a8d4", stroke: "#ec4899", "stroke-width": ".7", opacity: ".95" });
      await r.tween(180, (k) => { splat.setAttribute("transform", `translate(0 ${my}) scale(${r1((.3 + .7 * k) * 100) / 100}) translate(0 ${-my})`); });
      await r.wait(1000);
      await r.tween(500, (k) => { splat.setAttribute("opacity", String(r1((1 - k) * 95) / 100)); });
    }
    r.face("laugh");
    await r.wait(1500);
  }

  // Sinks into its button (cut off at the button's circle, so the badge stays put), peeks out and pops up.
  async function peek(r) {
    const f = C.fab(), b = C.bot(), h = (b && b.offsetHeight) || 58, R = r1(((f && f.offsetWidth) || 62) / 2);
    const at = (y) => { b.style.transform = `translateY(${r1(y)}px)`; b.style.clipPath = `circle(${R}px at 50% calc(50% - ${r1(y)}px))`; };
    r.face("happy");
    await r.tween(520, (k) => at(h * 1.08 * k), E.inQ);
    await r.wait(900);
    r.face("wink");
    await r.tween(450, (k) => at(h * (1.08 - .76 * k)), E.outQ); // up to its eyes
    await r.wait(700);
    await r.tween(300, (k) => at(h * (.32 + .76 * k)), E.inQ);
    await r.wait(800);
    r.face("laugh");
    await r.tween(420, (k) => at(h * 1.08 * (1 - E.back(k))));
    b.style.transform = ""; b.style.clipPath = "";
    const c = r.center();
    r.say("boo!", c.x, c.y - c.s * .78, { pow: true });
    await r.wait(1600);
  }

  // A friend hops over, says hi and hops off again.
  const GUEST_HATS = ["party", "propeller", "cowboy", "crown", "bow", "flower", "beanie", "cap", "duck", "boppers"];
  async function visit(r) {
    const c = r.center(), W = innerWidth, s = c.s;
    const fromLeft = c.x > W / 2, side = fromLeft ? -1 : 1;
    const guest = { char: pick(TB.CHAR_ORDER.filter((k) => k !== C.cfg().char)), head: Math.random() < .6 ? pick(GUEST_HATS) : "", noHoliday: true, accent: C.accent() };
    const g = r.el(TB.svg(Object.assign({ mood: "happy" }, guest)), "fun-actor", s);
    const x0 = fromLeft ? -s : W + s, x1 = c.x + side * s * 1.08, y = c.y;
    r.put(g, x0, y);
    const hop = (from, to, ms) => r.tween(ms, (k) => { r.put(g, from + (to - from) * k, y - Math.abs(Math.sin(k * Math.PI * 4)) * 13, Math.sin(k * Math.PI * 8) * 5); });
    await hop(x0, x1, Math.max(900, Math.abs(x1 - x0) * 5));
    r.put(g, x1, y);
    g.innerHTML = TB.svg(Object.assign({ mood: "love" }, guest));
    r.say("hi!", x1, y - s * .78, { plain: true });
    r.face("excited");
    C.wave();
    await r.wait(700);
    r.face("love");
    const mid = (x1 + c.x) / 2;
    r.say("💕", mid, y - s * .55, { plain: true, ms: 1300 });
    await r.wait(900);
    r.say("💕", mid + 8, y - s * .7, { plain: true, ms: 1300 });
    await r.wait(1300);
    g.innerHTML = TB.svg(Object.assign({ mood: "excited" }, guest));
    r.say("bye!", x1, y - s * .78, { plain: true });
    await r.wait(500);
    await hop(x1, x0, Math.max(900, Math.abs(x1 - x0) * 5));
    g.remove();
    r.face("happy");
    await r.wait(500);
  }

  // A little car for the car moments. It faces the way it drives.
  const CAR_W = 84, CAR_H = 46;
  const CAR_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#14b8a6", "#ec4899"];
  function carEl(r, right) {
    const col = pick(CAR_COLORS), dk = TB.mix(col, "#000000", .35), hi = TB.mix(col, "#ffffff", .35);
    const wheel = (x) => `<g class="fun-wheel"><circle cx="${x}" cy="36" r="6.6" fill="#1f2937"/><circle cx="${x}" cy="36" r="2.9" fill="#cbd5e1"/><path d="M${x} 31.2v9.6M${x - 4.8} 36h9.6" stroke="#64748b" stroke-width="1.1"/></g>`;
    const svg = `<svg viewBox="0 0 84 46" style="${right ? "" : "transform:scaleX(-1)"}"><ellipse cx="42" cy="43" rx="35" ry="2.6" fill="#000" opacity=".22"/>
      <path d="M6 31Q6 23 14 22L23 21Q29 9 43 9H53Q61 9 65 20L74 22Q80 24 80 31V34Q80 37 77 37H9Q6 37 6 34Z" fill="${col}" stroke="${dk}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M27 21Q31 12.4 41 12.4H43V21Z" fill="#bae6fd" stroke="${dk}" stroke-width="1"/><path d="M47 12.4H52Q58 12.4 61 21H47Z" fill="#bae6fd" stroke="${dk}" stroke-width="1"/>
      <path d="M45 21V36" stroke="${dk}" stroke-width=".9" opacity=".6"/><rect x="48" y="24.4" width="5" height="1.7" rx=".85" fill="${dk}" opacity=".65"/>
      <circle cx="76" cy="27" r="2.7" fill="#fde047" stroke="#ca8a04" stroke-width=".6"/><rect x="7" y="25" width="3" height="4.4" rx="1" fill="#f87171"/>
      <path d="M14 25.6Q20 23.6 26 23.6" stroke="${hi}" stroke-width="1.8" stroke-linecap="round" fill="none"/>${wheel(21)}${wheel(63)}</svg>`;
    const el = r.el(svg, "fun-car", CAR_W, CAR_H);
    return el;
  }
  // Flies along arcs through the points, turning as it goes.
  function fly(r, el, pts, ms, turns, hit) {
    const segs = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], lift = b.lift || 0;
      const len = Math.hypot(b.x - a.x, b.y - a.y) + lift;
      segs.push({ a, b, len, cx: (a.x + b.x) / 2, cy: Math.max(30, Math.min(a.y, b.y) - lift) });
      total += len;
    }
    let seg = 0;
    return r.tween(ms, (k) => {
      let d = k * total, i = 0;
      while (i < segs.length - 1 && d > segs[i].len) { d -= segs[i].len; i++; }
      if (i !== seg) { seg = i; if (hit) hit(segs[i].a); }
      const sg = segs[i], t = Math.min(1, d / sg.len), u = 1 - t;
      r.put(el, u * u * sg.a.x + 2 * u * t * sg.cx + t * t * sg.b.x, u * u * sg.a.y + 2 * u * t * sg.cy + t * t * sg.b.y, turns * 360 * k);
    });
  }
  // Lands back in its button with a squash, a bit dizzy.
  async function land(r) {
    const b = C.bot();
    r.back();
    r.face("dizzy");
    b.style.transformOrigin = "50% 100%";
    await r.tween(420, (k) => { const q = 1 - E.back(k); b.style.transform = `scale(${r1((1 + .25 * q) * 100) / 100}, ${r1((1 - .3 * q) * 100) / 100})`; });
    b.style.transform = "";
  }
  async function bump(r, at, home, s) {
    C.sfx("bonk"); C.buzz(25);
    r.say("BONK!", at.x, at.y - s * .6, { pow: true });
    return home;
  }

  // A car drives up and bumps it: it flies around the screen, bouncing off the sides, and lands back home.
  async function car(r) {
    const c = r.center(), W = innerWidth, H = innerHeight, s = c.s;
    const fromLeft = c.x > W / 2, dir = fromLeft ? 1 : -1;
    const k0 = carEl(r, fromLeft);
    const road = c.y + s / 2 - CAR_H / 2 + 3, hitX = c.x - dir * (s / 2 + CAR_W / 2 - 10), x0 = fromLeft ? -CAR_W : W + CAR_W;
    r.put(k0, x0, road);
    r.say("beep beep!", fromLeft ? 60 : W - 60, road - 34, { plain: true, ms: 1200 });
    C.sfx("honk");
    let seen = false;
    await r.tween(Math.max(700, Math.abs(hitX - x0) * 3.4), (k) => {
      r.put(k0, x0 + (hitX - x0) * k, road);
      if (!seen && k > .55) { seen = true; r.face("surprised"); }
    });
    const a = r.actor({ mood: "surprised" });
    r.out();
    await bump(r, c, null, s);
    r.redraw(a, { mood: "dizzy" });
    const m = s / 2 + 4, home = { x: c.x, y: c.y };
    const pts = [home,
      { x: dir > 0 ? W - m : m, y: H * (.28 + Math.random() * .12), lift: 70 },
      { x: W * (.35 + Math.random() * .3), y: Math.max(m, H * .1), lift: 40 },
      { x: dir > 0 ? m : W - m, y: H * (.42 + Math.random() * .12), lift: 30 },
      { x: home.x, y: home.y, lift: 90 }];
    const xEnd = fromLeft ? W + CAR_W : -CAR_W;
    await r.both([
      r.tween(Math.max(600, Math.abs(xEnd - hitX) * 2.6), (k) => r.put(k0, hitX + (xEnd - hitX) * k, road)),
      fly(r, a, pts, 3400, dir * 3, (p) => { r.say(pick(["pow!", "bonk!", "ow!"]), p.x, p.y - s * .45, { pow: true, ms: 700 }); C.sfx("bonk"); }),
    ]);
    a.remove(); k0.remove();
    await land(r);
    await r.wait(2400);
    r.face("happy");
  }

  // Rolls off to the nearer side, drops down and rolls along the tab bar from that side; sometimes a car comes along.
  async function roll(r) {
    const c = r.center(), W = innerWidth, s = c.s;
    const left = c.x < W / 2, dir = left ? -1 : 1;
    const a = r.actor({ mood: pick(["silly", "excited", "goofy"]) });
    r.out();
    let rot = 0;
    const xOff = left ? -s * .7 : W + s * .7;
    await r.tween(Math.max(900, Math.abs(xOff - c.x) * 9), (k) => { const x = c.x + (xOff - c.x) * k; rot = (x - c.x) / (s / 2) * 57.3; r.put(a, x, c.y, rot); }, E.inQ);
    a.style.visibility = "hidden";
    await r.wait(700);
    // Down it falls at the same side, onto the tabs (it rolls along the row of tab icons).
    const bar = document.querySelector(".tabbar"), br = bar && bar.offsetHeight ? bar.getBoundingClientRect() : null;
    const ic = bar && bar.querySelector("button .ic"), ir = ic && ic.offsetHeight ? ic.getBoundingClientRect() : null;
    const sc = .82, s2 = s * sc;
    const yRest = Math.min(innerHeight - s2 / 2, ir ? ir.top + ir.height / 2 + 4 : br && br.top > c.y ? br.top + 24 : innerHeight - s2 / 2 - 6);
    const floor = yRest + s2 / 2, xEdge = left ? s2 * .4 : W - s2 * .4;
    a.style.visibility = "";
    r.redraw(a, { mood: "surprised" });
    const yTop = Math.min(c.y, yRest - 90); // from a little higher up, so the drop shows
    await r.tween(560, (k) => { r.put(a, xEdge, yTop + (yRest - yTop) * k, rot, sc); }, E.inQ);
    await r.tween(300, (k) => { const q = Math.sin(k * Math.PI); r.put(a, xEdge, yRest - 12 * q, rot, sc * (1 + .08 * (1 - q)), sc * (1 - .1 * (1 - q))); });
    r.redraw(a, { mood: pick(["happy", "silly", "excited"]) });
    // Then slowly across the tabs, toward the other side.
    const go = -dir, xFar = left ? W + s2 : -s2, speed = .085; // px per ms; go: the way it rolls (1 right, -1 left)
    const withCar = Math.random() < .35;
    let x = xEdge, hit = null;
    let k0 = null, cx0 = 0, road = 0;
    if (withCar) {
      k0 = carEl(r, !left);
      road = floor - CAR_H / 2 + 2; cx0 = left ? W + CAR_W : -CAR_W;
      r.put(k0, cx0, road);
      C.sfx("honk");
    }
    const t0 = performance.now();
    await r.tween(Math.abs(xFar - xEdge) / speed, (k) => {
      x = xEdge + (xFar - xEdge) * k;
      r.put(a, x, yRest, ((x - xEdge) / (s2 / 2)) * 57.3 + rot, sc); // turns as far as it rolls
      if (k0) {
        const cxNow = cx0 - go * (performance.now() - t0) * .2; // the car drives the other way
        r.put(k0, cxNow, road);
        if (Math.abs(cxNow - x) < s2 / 2 + CAR_W / 2 - 12) { hit = { x, y: yRest, cx: cxNow }; return true; }
      }
      return false;
    });
    if (hit) {
      // BONK: back up into the air and home to its button.
      r.redraw(a, { mood: "dizzy" });
      await bump(r, hit, null, s2);
      const home = r.center();
      const xEnd = left ? -CAR_W : W + CAR_W;
      await r.both([
        r.tween(Math.max(500, Math.abs(xEnd - hit.cx) * 2.4), (k) => r.put(k0, hit.cx + (xEnd - hit.cx) * k, road)),
        fly(r, a, [{ x: hit.x, y: hit.y }, { x: home.x, y: home.y, lift: Math.max(80, Math.min(hit.y, home.y) - s) }], 1500, dir * -2),
      ]);
      a.remove(); k0.remove();
      await land(r);
      await r.wait(2200);
      r.face("happy");
      return;
    }
    if (k0) k0.remove();
    a.remove();
    await r.wait(500);
    // Back in its button: ta-da!
    const b = C.bot();
    r.back();
    r.face("excited");
    b.style.transformOrigin = "50% 60%";
    await r.tween(460, (k) => { b.style.transform = `scale(${r1(E.back(k) * 100) / 100})`; });
    b.style.transform = "";
    const h = r.center();
    r.say("ta-da!", h.x, h.y - h.s * .8, { plain: true });
    await r.wait(1400);
    r.face("happy");
  }

  // Takes an accessory off for a few seconds, or tries on another one for a while.
  const SWAP = {
    head: ["beanie", "cap", "crown", "party", "propeller", "cowboy", "wizard", "tophat", "bow", "flower", "duck", "halo", "boppers", "chef", "viking", "sleepcap"],
    face: ["glasses", "shades", "hearts", "stars", "3d", "googly", "monocle"],
    faceSilly: ["nose", "groucho", "mustache", "eyepatch"],
    extra: ["mug", "energy", "soda", "icecream", "lollipop", "pizza", "balloon", "moneybag"],
  };
  const EYEWEAR = { glasses: 1, shades: 1, hearts: 1, stars: 1, "3d": 1, googly: 1, monocle: 1 };
  // how: "off" (takes one off for a few seconds), "swap" (tries on another for a while) or nothing (either: the timer).
  // On its own it only plays with what it wears; "Try another" with nothing on tries something on.
  async function fidget(r, how) {
    if (swapped) { swapped = null; clearTimeout(backT); backT = null; C.setLook(null); }
    const L = look(), have = ["head", "face", "extra"].filter((k) => L[k]);
    if (!have.length && how !== "swap") return;
    const slot = have.length ? pick(have) : pick(["head", "head", "face", "extra"]);
    if (have.length && (how === "off" || (how !== "swap" && Math.random() < .6))) {
      await part(r, slot, true);
      r.look = true; C.setLook({ off: slot });
      await r.wait(3000 + Math.random() * 3500);
      C.setLook(null); r.look = false;
      await part(r, slot, false);
      return;
    }
    const nowItem = L[slot];
    const list = slot === "face" ? (EYEWEAR[nowItem] && Math.random() < .8 ? SWAP.face : SWAP.face.concat(SWAP.faceSilly)) : SWAP[slot];
    if (!list.length) return;
    const other = pick(list.filter((k) => k !== nowItem));
    await part(r, slot, true);
    C.setLook({ [slot]: other });
    swapped = slot;
    clearTimeout(backT);
    backT = setTimeout(unswap, 20e3 + Math.random() * 25e3);
    await part(r, slot, false);
  }
  // The swapped accessory goes back to the one you picked.
  function unswap() {
    clearTimeout(backT); backT = null;
    if (!swapped) return;
    if (cur || !C.canPlay(false) || C.motion() === "off") { swapped = null; C.setLook(null); return; }
    const slot = swapped;
    start({ id: "unswap", hold: false, run: async (r) => { await part(r, slot, true); swapped = null; C.setLook(null); await part(r, slot, false); } });
  }

  const MOMENTS = [
    { id: "spin", label: "Spin", w: 3, run: spin },
    { id: "boing", label: "Boing", w: 3, run: boing },
    { id: "sip", label: "Sip a drink", w: 4, run: (r, auto) => sip(r, auto ? null : false) }, // on its own, coffee spills now and then
    { id: "spill", label: "Spill the coffee", w: 0, run: (r) => sip(r, true) },
    { id: "face", label: "Silly face", w: 4, run: sillyFace },
    { id: "sneeze", label: "Sneeze", w: 2, run: sneeze },
    { id: "hiccup", label: "Hiccups", w: 2, run: hiccup },
    { id: "gum", label: "Bubble gum", w: 2, run: gum },
    { id: "peek", label: "Peekaboo", w: 2, run: peek },
    { id: "visit", label: "A friend visits", w: 2, big: true, run: visit },
    { id: "car", label: "Car bump", w: 1.2, big: true, run: car },
    { id: "roll", label: "Roll away", w: 1.2, big: true, run: roll },
    // Accessory play, from "Try one" (the timer runs it on its own, see fidTick).
    { id: "off", label: "Take it off", w: 0, acc: true, hold: false, run: (r) => fidget(r, "off") },
    { id: "swap", label: "Try another", w: 0, acc: true, hold: false, run: (r) => fidget(r, "swap") },
  ];

  /* ---------- starting and stopping ---------- */
  function start(m, auto) {
    stop();
    const r = runner(m.id, m.hold !== false);
    cur = r;
    if (r.hold) C.hold(true);
    (async () => {
      try { await m.run(r, !!auto); } catch (e) { /* stopped, or something went wrong: it just ends */ } finally {
        r.end();
        if (cur === r) { cur = null; if (r.hold) C.hold(false); }
      }
    })();
    return true;
  }
  // Plays a moment now (id), or a random one. auto: from the timer (only when you're not doing anything).
  function play(id, auto) {
    if (!C || C.motion() === "off" || !C.canPlay(!!auto)) return false;
    const full = C.motion() === "full";
    let m = id ? MOMENTS.find((x) => x.id === id) : null;
    if (!m) {
      const list = MOMENTS.filter((x) => x.w > 0 && (full || !x.big));
      let n = Math.random() * list.reduce((t, x) => t + x.w, 0);
      m = list.find((x) => (n -= x.w) < 0) || list[0];
    }
    if (!m || (m.big && !full)) return false;
    return start(m, auto);
  }
  // Ends what's playing now (a tap on the helper, the chat opening, the app going to the background).
  function stop() {
    if (!cur) return;
    const r = cur;
    cur = null;
    r.kill();
    if (r.hold) C.hold(false);
  }
  // Back to the look you picked right away (the look changed, or the app went to the background).
  function reset() {
    stop();
    clearTimeout(backT); backT = null;
    if (swapped) { swapped = null; C.setLook(null); }
  }
  function funTick() {
    funT = null;
    const c = C.cfg();
    if (!c.silly) return;
    if (!cur) play(null, true);
    funT = setTimeout(funTick, gap(FREQ[c.funOften] || FREQ.often));
  }
  function fidTick() {
    fidT = null;
    const c = C.cfg();
    if (c.fidget === false) return;
    const L = look();
    if (!cur && !swapped && (L.head || L.face || L.extra) && C.motion() !== "off" && C.canPlay(true)) start({ id: "fidget", hold: false, run: (r) => fidget(r) });
    fidT = setTimeout(fidTick, gap(FIDGET));
  }
  // (Re)starts the timers from the studio settings.
  function plan() {
    if (!C) return;
    clearTimeout(funT); clearTimeout(fidT); funT = fidT = null;
    const c = C.cfg();
    if (c.silly) funT = setTimeout(funTick, gap(FREQ[c.funOften] || FREQ.often));
    if (c.fidget !== false) fidT = setTimeout(fidTick, gap(FIDGET));
    else if (swapped) reset();
  }
  // ctx: { fab(), bot(), draw(over), cfg(), motion(), canPlay(auto), hold(on), setLook(over), sfx(name), buzz(p), accent(), wave() }
  function init(ctx) { C = ctx; plan(); }

  root.TBFun = { init, play, stop, reset, plan, busy: () => !!cur, holding: () => !!(cur && cur.hold), playing: () => (cur ? cur.id : ""),
    MOMENTS: MOMENTS.map((m) => ({ id: m.id, label: m.label, big: !!m.big, acc: !!m.acc })), FREQ };
  if (typeof module !== "undefined" && module.exports) module.exports = root.TBFun;
})(typeof self !== "undefined" ? self : this);
