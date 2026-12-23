/* The helper's looks and voice: six characters, colors, outfits, moods and personalities.
   Everything is drawn as SVG here (no image files), so it works offline and with the site's script rules. */
(function (root) {
  "use strict";

  /* ---------- colors ---------- */
  const hexRgb = (h) => {
    h = String(h || "").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return Number.isFinite(n) && h.length === 6 ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [59, 130, 246];
  };
  const rgbHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const okHex = (h) => /^#[0-9a-f]{6}$/i.test(String(h || ""));
  const lum = (h) => { const c = hexRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  // The same color turned around the color wheel (for a second glow that goes with the first).
  const hue = (h, deg) => {
    let [r, g, b] = hexRgb(h).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let hh = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh *= 60;
    }
    hh = (hh + deg + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((hh / 60) % 2) - 1)), m = l - c / 2;
    const [a, bb, cc] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
    return rgbHex([a + m, bb + m, cc + m].map((v) => v * 255));
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /* ---------- the characters ---------- */
  // face: where the eyes and mouth go (x, y = face center; s = size; ex = eye gap; my = mouth drop; ck = cheek gap).
  // head: top middle of the head and its width (hats sit here). ear: headphones. neck: bow tie. side: what it holds.
  const CHARS = {
    timely: { name: "Timely", what: "Alarm clock", color: "#3b82f6", trim: "#facc15", trimName: "Bells",
      face: { x: 32, y: 35, s: 1, ex: 6.5, my: 5, ck: 11 }, head: { x: 32, y: 13.5, w: 28 }, ear: { x: 32, y: 35, r: 22.5 }, neck: { x: 32, y: 53.5 }, side: { x: 53, y: 51 } },
    penny: { name: "Penny", what: "Piggy bank", color: "#f9a8d4", trim: "#f472b6", trimName: "Ears",
      face: { x: 32, y: 34.5, s: 1, ex: 8, my: 13.6, ck: 13.5, cheek: "#f472b6", nose: 7.3 }, head: { x: 32, y: 20, w: 27 }, ear: { x: 32, y: 37, r: 24.5 }, neck: { x: 32, y: 55.5 }, side: { x: 55, y: 51 } },
    moonie: { name: "Moonie", what: "Night-shift moon", color: "#fde68a", trim: "#fde047", trimName: "Stars",
      face: { x: 32, y: 35, s: 1, ex: 6.5, my: 5, ck: 11 }, head: { x: 32, y: 12.5, w: 28 }, ear: { x: 32, y: 34, r: 22.5 }, neck: { x: 32, y: 54 }, side: { x: 53, y: 51 } },
    bean: { name: "Bean", what: "Coffee cup", color: "#f8fafc", trim: "#c08457", trimName: "Sleeve",
      face: { x: 31.5, y: 31, s: 0.92, ex: 6.6, my: 5, ck: 11 }, head: { x: 31.5, y: 17.5, w: 33 }, ear: { x: 31.5, y: 32, r: 21.5 }, neck: { x: 31.5, y: 45.5 }, side: { x: 9, y: 51 } },
    bolt: { name: "Bolt", what: "Little robot", color: "#5eead4", trim: "#f97316", trimName: "Antenna & bolts",
      face: { x: 32, y: 33, s: 0.92, ex: 6.6, my: 5, ck: 10.5 }, head: { x: 32, y: 13.5, w: 33 }, ear: { x: 32, y: 33, r: 23.5 }, neck: { x: 32, y: 50.5 }, side: { x: 56, y: 51 } },
    mochi: { name: "Mochi", what: "Cat", color: "#f5f5f4", trim: "#f9a8d4", trimName: "Ears & nose",
      face: { x: 32, y: 34, s: 1, ex: 7.2, my: 7.4, ck: 12.5, nose: 4.5 }, head: { x: 32, y: 16, w: 27 }, ear: { x: 32, y: 35.5, r: 23 }, neck: { x: 32, y: 54.5 }, side: { x: 9, y: 51 } },
    bao: { name: "Dumpling", what: "Steamed bun", color: "#fdf3e1", trim: "#efcfa6", trimName: "Folds",
      face: { x: 32, y: 39.5, s: .95, ex: 7, my: 3.8, ck: 11.5, cheek: "#fba98a" }, head: { x: 32, y: 17.5, w: 27 }, ear: { x: 32, y: 37, r: 24.5 }, neck: { x: 32, y: 51 }, side: { x: 57, y: 51 } },
    gyoza: { name: "Pan Dumpling", what: "Potsticker", color: "#fbf0dc", trim: "#d98e48", trimName: "Crispy bottom",
      face: { x: 32, y: 37.5, s: .95, ex: 6.8, my: 5, ck: 11.5 }, head: { x: 32, y: 15, w: 27 }, ear: { x: 32, y: 36, r: 23.5 }, neck: { x: 32, y: 49 }, side: { x: 56, y: 51 } },
    sunny: { name: "Sunny", what: "Sunshine", color: "#fcd34d", trim: "#fb923c", trimName: "Rays",
      face: { x: 32, y: 34.5, s: .95, ex: 6.4, my: 4.8, ck: 10.5 }, head: { x: 32, y: 17.5, w: 26 }, ear: { x: 32, y: 34, r: 19.5 }, neck: { x: 32, y: 50 }, side: { x: 54, y: 53 } },
    sprout: { name: "Sprout", what: "Little plant", color: "#86efac", trim: "#e2825a", trimName: "Pot",
      face: { x: 32, y: 31.5, s: .92, ex: 6.4, my: 4.6, ck: 10.5 }, head: { x: 32, y: 18, w: 27 }, ear: { x: 32, y: 31.5, r: 19.5 }, neck: { x: 32, y: 45.5 }, side: { x: 55, y: 53 } },
    boba: { name: "Boba", what: "Bubble tea", color: "#e7c9a1", trim: "#4b2e1f", trimName: "Pearls",
      face: { x: 32, y: 36.5, s: .92, ex: 6.4, my: 4.6, ck: 10.5 }, head: { x: 32, y: 11, w: 24 }, ear: { x: 32, y: 33, r: 20.5 }, neck: { x: 32, y: 49.5 }, side: { x: 55, y: 53 } },
    pup: { name: "Pup", what: "Puppy", color: "#e3b386", trim: "#8b5a3c", trimName: "Ears & patch",
      face: { x: 32, y: 34.5, s: 1, ex: 7.6, my: 7.6, ck: 12.5, nose: 4.1 }, head: { x: 32, y: 16.5, w: 27 }, ear: { x: 32, y: 35.5, r: 23 }, neck: { x: 32, y: 54.5 }, side: { x: 55, y: 52 } },
    bunny: { name: "Bunny", what: "Rabbit", color: "#ede9fe", trim: "#f9a8d4", trimName: "Ears & nose",
      face: { x: 32, y: 38.5, s: .95, ex: 7, my: 7, ck: 12, nose: 2.8 }, head: { x: 32, y: 22, w: 27 }, ear: { x: 32, y: 40, r: 21.5 }, neck: { x: 32, y: 55 }, side: { x: 55, y: 53 } },
  };
  const CHAR_ORDER = ["timely", "penny", "moonie", "bean", "bolt", "mochi", "bao", "gyoza", "sunny", "sprout", "boba", "pup", "bunny"];

  // Body parts behind the face. c = { main, hi, lo, dk, trim, trimDk, gid }.
  const BODY = {
    timely: (c) => ({
      back: `<g fill="${c.dk}"><rect x="15" y="52" width="8" height="7" rx="3" transform="rotate(20 19 55)"/><rect x="41" y="52" width="8" height="7" rx="3" transform="rotate(-20 45 55)"/></g>
        <g class="t-bells" fill="${c.trim}" stroke="${c.trimDk}" stroke-width="1.2"><path class="t-bell l" d="M7 21A11 11 0 0 1 22 7Z"/><path class="t-bell r" d="M57 21A11 11 0 0 0 42 7Z"/><rect x="29" y="5" width="6" height="5" rx="2"/></g>`,
      body: `<circle cx="32" cy="35" r="22" fill="url(#${c.gid})"/><circle cx="32" cy="35" r="17" fill="#f8fafc"/>
        <g stroke="${mix(c.main, "#ffffff", 0.45)}" stroke-width="2" stroke-linecap="round"><path d="M32 20v3M47 35h-3M17 35h3M32 50v-3"/></g>`,
    }),
    penny: (c) => {
      const ear = (m) => `<path class="t-bell ${m ? "r" : "l"}" d="${m ? "M48.5 27 L47.5 13.5 Q47 11.5 45.2 12.6 L35.5 20.5 Z" : "M15.5 27 L16.5 13.5 Q17 11.5 18.8 12.6 L28.5 20.5 Z"}" fill="${c.main}" stroke="${c.lo}" stroke-width=".8"/>`;
      return {
        back: `<g fill="${c.dk}"><rect x="15" y="50" width="8" height="10" rx="3.6"/><rect x="41" y="50" width="8" height="10" rx="3.6"/></g>
          <path d="M55 40c3.6.4 5.6-2.4 3.8-4.4-1.8-2-4.6.4-2.6 2.3 1.8 1.6 4.8.4 5.4-2.6" fill="none" stroke="${c.dk}" stroke-width="2" stroke-linecap="round"/>
          ${ear(0)}${ear(1)}<path d="M18.2 23.6 18.8 16.3 25 21.2Z" fill="${c.trim}"/><path d="M45.8 23.6 45.2 16.3 39 21.2Z" fill="${c.trim}"/>`,
        body: `<ellipse cx="32" cy="38" rx="24" ry="19.5" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".8"/>
          <rect x="26" y="21.4" width="12" height="2.8" rx="1.4" fill="${c.dk}" opacity=".5"/>
          <ellipse cx="32" cy="41.8" rx="7.4" ry="5.4" fill="${mix(c.main, "#ffffff", 0.4)}" stroke="${c.lo}" stroke-width=".9"/>
          <g fill="${mix(c.main, "#000000", 0.45)}"><ellipse cx="29.3" cy="41.8" rx="1.3" ry="1.9"/><ellipse cx="34.7" cy="41.8" rx="1.3" ry="1.9"/></g>`,
      };
    },
    moonie: (c) => ({
      back: `<g class="t-bells" fill="${c.trim}"><path class="t-bell r" d="M53 2.5l1.7 4.6 4.6 1.7-4.6 1.7L53 15.1l-1.7-4.6-4.6-1.7 4.6-1.7z"/><path class="t-bell l" d="M10.5 6l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" opacity=".85"/></g>`,
      body: `<circle cx="32" cy="34" r="22" fill="url(#${c.gid})"/>
        <path d="M32 12a22 22 0 0 1 0 44a17 22 0 0 0 0-44z" fill="${c.lo}" opacity=".28"/>
        <g fill="${c.lo}" opacity=".38"><circle cx="20.5" cy="22.5" r="3"/><circle cx="44" cy="21.5" r="2.2"/><circle cx="46.5" cy="46" r="3.1"/><circle cx="19" cy="46.5" r="2"/></g>`,
    }),
    bean: (c) => ({
      back: `<g class="t-steam" fill="none" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round" opacity=".8"><path d="M24 13.5q-3-3.4 0-6.8t0-6.4"/><path d="M32 14q-3-3.4 0-6.8t0-6.4"/><path d="M40 13.5q-3-3.4 0-6.8t0-6.4"/></g>
        <path d="M49.5 25.5h2.4a8 8 0 0 1 0 16h-4.2" fill="none" stroke="${c.lo}" stroke-width="4.4" stroke-linecap="round"/>`,
      body: `<path d="M11.5 19.5h40l-4.3 33.3q-.6 5-5.6 5H21.4q-5 0-5.6-5Z" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
        <path d="M15.6 41.4h31.8l-1.1 8.8H16.7Z" fill="${c.trim}"/><path d="M15.6 41.4h31.8M16.7 50.2h29.6" stroke="${c.trimDk}" stroke-width=".8" opacity=".6"/>
        <ellipse cx="31.5" cy="19.5" rx="20" ry="3.9" fill="${c.hi}" stroke="${c.lo}" stroke-width=".9"/>
        <ellipse cx="31.5" cy="20" rx="16.8" ry="2.6" fill="#6b3f22"/><ellipse cx="27" cy="19.6" rx="5" ry=".9" fill="#a0673d" opacity=".8"/>`,
    }),
    bolt: (c) => ({
      back: `<g class="t-bell"><path d="M32 14V7.5" stroke="${c.dk}" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="5.6" r="4.6" fill="${c.trim}" opacity=".3"/><circle cx="32" cy="5.6" r="3" fill="${c.trim}"/></g>
        <g fill="${c.trim}" stroke="${c.trimDk}" stroke-width=".8"><rect x="6.5" y="26.5" width="6" height="14" rx="2.6"/><rect x="51.5" y="26.5" width="6" height="14" rx="2.6"/></g>
        <g fill="${c.dk}"><rect x="18" y="53" width="9" height="7" rx="2.6"/><rect x="37" y="53" width="9" height="7" rx="2.6"/></g>`,
      body: `<rect x="11" y="13" width="42" height="43" rx="12" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
        <rect x="16" y="18.5" width="32" height="27.5" rx="8.5" fill="#f1f5f9" stroke="${c.lo}" stroke-width=".9"/>
        <g><circle cx="24.5" cy="50.6" r="1.8" fill="${c.trim}"/><circle cx="32" cy="50.6" r="1.8" fill="#22c55e"/><circle cx="39.5" cy="50.6" r="1.8" fill="#f43f5e"/></g>`,
    }),
    mochi: (c) => {
      const ear = (m) => `<path class="t-bell ${m ? "r" : "l"}" d="${m ? "M50.5 28 L49 9.8 Q48.6 7.8 46.8 8.8 L35 17.6 Z" : "M13.5 28 L15 9.8 Q15.4 7.8 17.2 8.8 L29 17.6 Z"}" fill="${c.main}" stroke="${c.lo}" stroke-width=".9"/>`;
      return {
        back: `<path class="t-tail" d="M47 53c9.5-1.6 12.5-10.8 8-18.5" fill="none" stroke="${c.lo}" stroke-width="5.2" stroke-linecap="round"/>
          ${ear(0)}${ear(1)}<path d="M17.2 23.4 17.9 13.5 25.4 18.8Z" fill="${c.trim}"/><path d="M46.8 23.4 46.1 13.5 38.6 18.8Z" fill="${c.trim}"/>`,
        body: `<ellipse cx="32" cy="36" rx="22.5" ry="21" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
          <g fill="${mix(c.main, "#ffffff", 0.35)}" stroke="${c.lo}" stroke-width=".9"><ellipse cx="24.5" cy="56" rx="4.8" ry="3.2"/><ellipse cx="39.5" cy="56" rx="4.8" ry="3.2"/></g>
          <path d="M30 37.5h4l-2 2.4z" fill="${c.trim}" stroke="${c.trimDk}" stroke-width=".7" stroke-linejoin="round"/>
          <g stroke="${c.lo}" stroke-width="1" stroke-linecap="round" opacity=".75"><path d="M19 38.6l-8-1.6M19 41.2l-8 1"/><path d="M45 38.6l8-1.6M45 41.2l8 1"/></g>`,
      };
    },
    bao: (c) => {
      // A steamed bun: round and plump, pinched into a little twist on top, with folds running down from it.
      const shape = "M32 56C22 56 12.5 55 8.6 50.6C5.6 47.2 5.8 41 7 36.5C8.6 30.4 12.5 25 17.5 21.2C21 18.5 24.5 16.6 27.2 15.4" +
        "C27.6 13.4 29.6 12.9 30.2 14.6C30.6 12.2 33.6 11.3 34 13.9C34.8 12.3 37.2 12.6 36.9 14.9" +
        "C40 16.2 43.5 18.2 46.6 21C51.6 25 55.4 30.4 57 36.5C58.2 41 58.4 47.2 55.4 50.6C51.5 55 42 56 32 56Z";
      const r2 = (n) => Math.round(n * 100) / 100;
      // Each fold: top, bend, bottom. A soft shade sits on its right and a line runs down it, thickest in the middle.
      const FOLDS = [[29.4, 19.3, 23.4, 21.6, 18.5, 26.8], [31.6, 19.2, 28, 23.6, 25.3, 29.6], [33.4, 19.3, 34.4, 24.4, 33.7, 29.6], [35.6, 19, 39.6, 22.6, 41.5, 28]];
      let shade = "", lines = "";
      FOLDS.forEach(([x0, y0, x1, y1, x2, y2]) => {
        const L = Math.hypot(x2 - x0, y2 - y0); let nx = -(y2 - y0) / L, ny = (x2 - x0) / L;
        if (nx < 0) { nx = -nx; ny = -ny; } // always the side away from the light (upper left)
        shade += `M${x0} ${y0}Q${r2(x1 + nx * 4.2)} ${r2(y1 + ny * 4.2)} ${x2} ${y2}Q${x1} ${y1} ${x0} ${y0}Z`;
        lines += `M${x0} ${y0}Q${r2(x1 + nx * .9)} ${r2(y1 + ny * .9)} ${x2} ${y2}Q${r2(x1 - nx * .9)} ${r2(y1 - ny * .9)} ${x0} ${y0}Z`;
      });
      return {
        back: "",
        body: `<path d="${shape}" fill="url(#${c.gid})"/>
          <path d="${shade}" fill="${c.trim}" opacity=".75"/>
          <path d="${lines}" fill="${c.dk}"/>
          <path d="M30.2 14.6q.6 1.4.2 2.8M34 13.9q.5 1.5-.2 3" fill="none" stroke="${c.dk}" stroke-width=".8" stroke-linecap="round"/>
          <path d="M12.6 39.4q-.8-4.8 2.2-8.8" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" opacity=".8"/><circle cx="12.4" cy="43.2" r=".95" fill="#ffffff" opacity=".75"/>
          <path d="${shape}" fill="none" stroke="${c.dk}" stroke-width="1.3" stroke-linejoin="round"/>`,
      };
    },
    gyoza: (c) => {
      const shape = "M4.5 42.5C14 49 21 55.5 32 55.5C43 55.5 50 49 59.5 42.5C56 24 46 14 32 14C18 14 8 24 4.5 42.5Z";
      // The pleated seam along the top: little bumps on the arc, with a fold under each one.
      const bez = (a, b, d, e, t) => { const m = 1 - t; return [0, 1].map((i) => m * m * m * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * d[i] + t * t * t * e[i]); };
      const at = (u) => (u < .5 ? bez([4.5, 42.5], [8, 24], [18, 14], [32, 14], u * 2) : bez([32, 14], [46, 14], [56, 24], [59.5, 42.5], u * 2 - 1));
      const r2 = (n) => Math.round(n * 100) / 100, N = 7, pts = [];
      for (let i = 0; i <= N; i++) pts.push(at(.17 + i * .66 / N));
      let crest = `M${r2(pts[0][0])} ${r2(pts[0][1])}`, folds = "";
      const nrm = (i) => { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1); return [(y2 - y1) / L, -(x2 - x1) / L]; };
      for (let i = 0; i < N; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [nx, ny] = nrm(i);
        crest += `Q${r2((x1 + x2) / 2 + nx * 4.6)} ${r2((y1 + y2) / 2 + ny * 4.6)} ${r2(x2)} ${r2(y2)}`;
        if (i) {
          const [ax, ay] = nrm(i - 1), mx = (ax + nx) / 2, my = (ay + ny) / 2, L = Math.hypot(mx, my), ux = mx / L, uy = my / L;
          folds += `M${r2(x1)} ${r2(y1)}q${r2(-ux * 2.4 - uy * 1)} ${r2(-uy * 2.4 + ux * 1)} ${r2(-ux * 4.6 - uy * .4)} ${r2(-uy * 4.6 + ux * .4)}`;
        }
      }
      const back = pts.slice().reverse().map(([x, y]) => `L${r2(x)} ${r2(y)}`).join("");
      return {
        back: `<g class="t-steam" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M25.5 10.5q-2.6-3 0-6t0-5.6"/><path d="M38.5 10.5q-2.6-3 0-6t0-5.6"/></g>`,
        body: `<clipPath id="${c.gid}-k"><path d="${shape}"/></clipPath>
          <path d="${shape}" fill="url(#${c.gid})"/>
          <g clip-path="url(#${c.gid}-k)"><path d="M0 44Q32 57 64 44V64H0Z" fill="${c.trim}"/><g fill="${c.trimDk}" opacity=".45"><circle cx="22" cy="52.6" r="1"/><circle cx="35" cy="53.4" r=".8"/><circle cx="44.5" cy="51.4" r="1.1"/><circle cx="28.5" cy="54.2" r=".7"/></g></g>
          <path d="${shape}" fill="none" stroke="${c.lo}" stroke-width=".9"/>
          <path d="${crest}${back}Z" fill="${c.hi}"/><path d="${crest}" fill="none" stroke="${c.lo}" stroke-width=".9" stroke-linejoin="round"/>
          <path d="${folds}" fill="none" stroke="${c.lo}" stroke-width=".9" stroke-linecap="round" opacity=".7"/>`,
      };
    },
    sunny: (c) => {
      const r2 = (n) => Math.round(n * 100) / 100;
      let rays = "";
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 - 90) * Math.PI / 180, long = i % 2 === 0, r1 = long ? 27.4 : 24.6, w = long ? .2 : .16;
        const p = (r, d) => `${r2(32 + Math.cos(a + d) * r)} ${r2(34 + Math.sin(a + d) * r)}`;
        rays += `M${p(18.6, -w)}L${p(r1, 0)}L${p(18.6, w)}Z`;
      }
      return {
        back: `<g class="t-rays"><path d="${rays}" fill="${c.trim}" stroke="${c.trim}" stroke-width="2.4" stroke-linejoin="round"/></g>`,
        body: `<circle cx="32" cy="34" r="18" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
          <path d="M20.6 28.6a12.6 12.6 0 0 1 6.8-7.8" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`,
      };
    },
    sprout: (c) => ({
      back: `<g class="t-sway"><path d="M32 19V12" stroke="${c.lo}" stroke-width="2" stroke-linecap="round"/>
          <path d="M32 13.5C29 7 21.5 5 16 7.5c2 5.6 9 8.6 16 6Z" fill="${c.main}" stroke="${c.lo}" stroke-width=".9" stroke-linejoin="round"/>
          <path d="M32 12C35.5 5 43.5 3.2 49 6c-2.2 6-9.6 8.6-17 6Z" fill="${c.hi}" stroke="${c.lo}" stroke-width=".9" stroke-linejoin="round"/>
          <path d="M30.5 12.6C27 10 22.5 8.8 19 8.6M33.5 11.2C37 8.4 41.5 7 45.5 6.8" fill="none" stroke="${c.lo}" stroke-width=".8" stroke-linecap="round" opacity=".8"/></g>`,
      body: `<path d="M13.5 33C13.5 23 21.5 17 32 17S50.5 23 50.5 33c0 5.4-1.6 9-3.6 11.5H17.1c-2-2.5-3.6-6.1-3.6-11.5Z" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
        <path d="M17.5 47.5H46.5L43.8 58.6Q43.3 61 40.9 61H23.1Q20.7 61 20.2 58.6Z" fill="${c.trim}" stroke="${c.trimDk}" stroke-width=".9" stroke-linejoin="round"/>
        <rect x="14.5" y="43" width="35" height="6.6" rx="2.6" fill="${mix(c.trim, "#ffffff", 0.14)}" stroke="${c.trimDk}" stroke-width=".9"/>`,
    }),
    boba: (c) => {
      const cup = "M14.5 21H49.5L46.2 55Q45.8 58.5 42.3 58.5H21.7Q18.2 58.5 17.8 55Z";
      const P = [[21.6, 55.4], [26.6, 56.2], [31.6, 55.6], [36.6, 56.2], [41.8, 55.4], [24, 51.4], [29, 52], [34.2, 51.6], [39.4, 52.2], [44.2, 51.2]];
      return {
        back: `<path d="M35.5 15L41.5 1.8" stroke="#f472b6" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M16 18.5Q17 8 32 8T48 18.5Z" fill="#ffffff" fill-opacity=".5" stroke="#cbd5e1" stroke-width=".9"/>`,
        body: `<clipPath id="${c.gid}-k"><path d="${cup}"/></clipPath>
          <path d="${cup}" fill="url(#${c.gid})"/>
          <g clip-path="url(#${c.gid}-k)"><g fill="${c.trim}">${P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join("")}</g>
            <g fill="#ffffff" opacity=".35">${P.map(([x, y]) => `<circle cx="${x - .8}" cy="${y - .8}" r=".7"/>`).join("")}</g></g>
          <path d="${cup}" fill="none" stroke="${c.lo}" stroke-width=".9"/>
          <rect x="12.5" y="17.5" width="39" height="5" rx="2.2" fill="#f8fafc" stroke="#cbd5e1" stroke-width=".9"/>`,
      };
    },
    pup: (c) => {
      // Floppy ears hang over the sides of the head; the right one is the left one flipped.
      const ear = `<path d="M17.5 18.5C10.5 17 5.5 23.5 6 33c.4 6.6 3.6 10 6.6 9 2.6-.9 2.4-6.2 3.6-11.4.8-3.6 2-6.6 1.3-12.1Z" fill="${c.trim}" stroke="${c.trimDk}" stroke-width=".9" stroke-linejoin="round"/>`;
      return {
        back: "",
        body: `<ellipse cx="32" cy="36" rx="21.5" ry="20" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
          <ellipse cx="39.6" cy="30.6" rx="5.6" ry="5" fill="${c.trim}" opacity=".85"/>
          <ellipse cx="32" cy="42" rx="8.4" ry="6.2" fill="${mix(c.main, "#ffffff", 0.45)}" stroke="${c.lo}" stroke-width=".8"/>
          <g class="t-ear">${ear}</g><g class="t-ear"><g transform="matrix(-1 0 0 1 64 0)">${ear}</g></g>
          <ellipse cx="32" cy="38.6" rx="3.1" ry="2.2" fill="#3b2a20"/><ellipse cx="31.1" cy="38" rx="1" ry=".55" fill="#ffffff" opacity=".6"/>
          <path d="M32 40.6v1.2" stroke="#3b2a20" stroke-width="1" stroke-linecap="round"/>`,
      };
    },
    bunny: (c) => {
      const ear = (m) => { const x = m ? 40.5 : 23.5, t = `rotate(${m ? 10 : -10} ${x} 13.5)`;
        return `<g class="t-bell ${m ? "r" : "l"}"><ellipse cx="${x}" cy="13.5" rx="5.4" ry="12.5" transform="${t}" fill="${c.main}" stroke="${c.lo}" stroke-width=".9"/><ellipse cx="${x}" cy="15" rx="2.6" ry="9" transform="${t}" fill="${c.trim}"/></g>`; };
      return {
        back: ear(0) + ear(1),
        body: `<ellipse cx="32" cy="40" rx="21.5" ry="18.5" fill="url(#${c.gid})" stroke="${c.lo}" stroke-width=".9"/>
          <g fill="${mix(c.main, "#ffffff", 0.35)}" stroke="${c.lo}" stroke-width=".9"><ellipse cx="24.5" cy="57.5" rx="4.8" ry="3"/><ellipse cx="39.5" cy="57.5" rx="4.8" ry="3"/></g>
          <path d="M30.4 40.4h3.2l-1.6 2z" fill="${c.trim}" stroke="${c.trimDk}" stroke-width=".7" stroke-linejoin="round"/>`,
      };
    },
  };

  /* ---------- moods ---------- */
  const MOODS = {
    happy: "Happy", excited: "Excited", proud: "Proud", love: "Love", cool: "Cool",
    thinking: "Thinking", surprised: "Surprised", worried: "Worried", sleepy: "Sleepy", dizzy: "Dizzy",
    silly: "Silly", wink: "Wink", laugh: "Laughing", starry: "Starstruck", goofy: "Goofy", yum: "Yum", oops: "Oops",
  };
  const MOOD_ORDER = ["happy", "excited", "proud", "love", "cool", "thinking", "surprised", "worried", "sleepy", "dizzy",
    "silly", "wink", "laugh", "starry", "goofy", "yum", "oops"];
  // Faces only the silly moments use (a sip, a sneeze); they can't be picked in the studio.
  const FX_MOODS = { sip: 1, achoo: 1 };
  const INK = "#0f172a";
  const star4 = (x, y, r, fill, cls) => `<path${cls ? ` class="${cls}"` : ""} d="M${x} ${y - r}l${r * .32} ${r * .68} ${r * .68} ${r * .32}-${r * .68} ${r * .32}-${r * .32} ${r * .68}-${r * .32}-${r * .68}-${r * .68}-${r * .32} ${r * .68}-${r * .32}z" fill="${fill}"/>`;
  const STACHE = "M0-.8C-1.4-2.6-4-2.8-5.6-1.4-6.6-.6-7.4.4-8.8 0-7.8 1.8-5.6 2.4-3.4 1.6-1.8 1-.6.4 0 0 .6.4 1.8 1 3.4 1.6 5.6 2.4 7.8 1.8 8.8 0 7.4.4 6.6-.6 5.6-1.4 4-2.8 1.4-2.6 0-.8Z";
  // A five-pointed star around (0, 0): outer and inner radius.
  const star5 = (R, r) => { let d = ""; for (let i = 0; i < 10; i++) { const a = (i * 36 - 90) * Math.PI / 180, q = i % 2 ? r : R; d += `${i ? "L" : "M"}${(Math.cos(a) * q).toFixed(2)} ${(Math.sin(a) * q).toFixed(2)}`; } return d + "Z"; };
  const heart = (x, y, k, fill, cls) => `<path${cls ? ` class="${cls}"` : ""} transform="translate(${x} ${y}) scale(${k})" d="M0 2.6C-4.6-.8-3.2-5 0-2.9 3.2-5 4.6-.8 0 2.6Z" fill="${fill}"/>`;
  const lenses = (ex) => `<g class="t-shades"><path d="M${-ex - 4.4} -6.2h8.8v1q0 4.9-4.4 4.9t-4.4-4.9z M${ex - 4.4} -6.2h8.8v1q0 4.9-4.4 4.9t-4.4-4.9z" fill="${INK}"/>
    <path d="M${-ex + 4.4} -5.6H${ex - 4.4}" stroke="${INK}" stroke-width="1.6"/><path d="M${-ex - 2.6} -4.8l1.6 2.2M${ex - 2.6} -4.8l1.6 2.2" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/></g>`;
  function face(mood, f, opts) {
    const { ex, my, ck } = f;
    // The everyday eyes, in the style picked in the studio. Lashes go on the outer side.
    const es = opts.eyes, side = (x) => (x < 0 ? -1 : 1);
    const eye = (x) => (es === "dots" ? `<g class="t-eye"><circle cx="${x}" cy="-3" r="2.4" fill="${INK}"/></g>`
      : es === "sparkly" ? `<g class="t-eye"><ellipse cx="${x}" cy="-3.2" rx="3" ry="3.8" fill="${INK}"/><circle cx="${x + 1}" cy="-4.7" r="1.25" fill="#fff"/><circle cx="${x - 1.1}" cy="-1.6" r=".6" fill="#fff"/></g>`
      : `<g class="t-eye"><ellipse cx="${x}" cy="-3" rx="2.6" ry="3.4" fill="${INK}"/><circle cx="${x + .9}" cy="-4.2" r=".9" fill="#fff"/>${es === "lashes" ? `<path d="M${x + side(x) * 1.5} -5.9l${side(x) * 1.5} -1.5M${x + side(x) * 2.4} -4.4l${side(x) * 2} -.6" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>` : ""}</g>`);
    const arcs = (d) => `<path d="M${-ex - 2.8} ${d[0]}q2.8 ${d[1]} 5.6 0M${ex - 2.8} ${d[0]}q2.8 ${d[1]} 5.6 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
    // An eye squeezed shut: ">" on the left, "<" on the right (d = 1 or -1).
    const squint = (x, d) => `<path d="M${x - 2.6 * d} -5.5l${5 * d} 2.5l${-5 * d} 2.5" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
    const tongue = (x, y) => `<path d="M${x - 2.2} ${y}v1.9a2.2 2.2 0 0 0 4.4 0V${y}z" fill="#fb7185" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/><path d="M${x} ${y + .3}v1.9" stroke="#e11d48" stroke-width=".7" stroke-linecap="round"/>`;
    const line = (d, w) => `<path class="t-smile" d="${d}" fill="none" stroke="${INK}" stroke-width="${w || 2.2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    // Cheeks: the character's own blush, another color, freckles or nothing.
    const blush = CHEEK_COLOR[opts.cheeks] || f.cheek || "#fda4af";
    const freckles = (x) => `<circle cx="${x - 1.5}" cy="3.3" r=".65"/><circle cx="${x + .1}" cy="4.7" r=".65"/><circle cx="${x + 1.6}" cy="3.4" r=".65"/>`;
    const cheeks = (o) => (opts.cheeks === "none" ? "" : opts.cheeks === "freckles" ? `<g fill="#9a6a3a" opacity=".6">${freckles(-ck)}${freckles(ck)}</g>`
      : `<g fill="${blush}" opacity="${o == null ? .75 : o}"><circle cx="${-ck}" cy="4" r="2.4"/><circle cx="${ck}" cy="4" r="2.4"/></g>`);
    let eyes = `<g class="t-eyes">${eye(-ex)}${eye(ex)}</g>`, mouth = line(`M-4.5 ${my}q4.5 4.5 9 0`), extra = "", ch = cheeks();
    if (mood === "excited") {
      eyes = arcs([-1.6, -4.4]);
      mouth = `<g class="t-smile"><path d="M-5.6 ${my - .6}h11.2q0 7.2-5.6 7.2t-5.6-7.2z" fill="${INK}"/><ellipse cx="0" cy="${my + 4}" rx="2.6" ry="1.5" fill="#fb7185"/></g>`;
      extra = star4(-15, -14, 3.4, "#facc15", "t-spark") + star4(15, -16, 2.6, "#facc15", "t-spark t2");
    } else if (mood === "proud") {
      eyes = arcs([-1.8, -3.6]);
      mouth = line(`M-5.4 ${my - .6}q5.4 6 10.8 0`);
      extra = `<path class="t-spark" transform="translate(15.5 -15)" d="M0-4.2 1.2-1.3 4.3-1.1 1.9.9 2.6 3.9 0 2.3-2.6 3.9-1.9.9-4.3-1.1-1.2-1.3Z" fill="#facc15" stroke="#ca8a04" stroke-width=".6" stroke-linejoin="round"/>`;
    } else if (mood === "love") {
      eyes = heart(-ex, -3, 1.35, "#f43f5e") + heart(ex, -3, 1.35, "#f43f5e");
      ch = cheeks(.95);
      extra = heart(14, -15, .8, "#fb7185", "t-heart") + heart(-15, -12, .6, "#fb7185", "t-heart t2");
    } else if (mood === "cool") {
      eyes = lenses(ex);
      mouth = line(`M-3.6 ${my + .8}q4.4 3.4 8.2-1.4`);
      ch = cheeks(.4);
    } else if (mood === "thinking") {
      eyes = `<g class="t-eyes">${`<g class="t-eye"><ellipse cx="${-ex + 1.2}" cy="-4" rx="2.3" ry="3.1" fill="${INK}"/></g><g class="t-eye"><ellipse cx="${ex + 1.2}" cy="-4" rx="2.3" ry="3.1" fill="${INK}"/></g>`}</g>
        <path d="M${-ex - 3} -9.4q3-2.6 6-.8" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
      mouth = line(`M-2.8 ${my + 1.8}l5.8-1.5`);
      ch = "";
      extra = `<g class="t-think" fill="#f8fafc" stroke="#94a3b8" stroke-width=".7"><circle cx="11.5" cy="-12" r="1.2"/><circle cx="15" cy="-16.5" r="1.7"/><circle cx="19.5" cy="-22" r="2.4"/></g>`;
    } else if (mood === "surprised") {
      eyes = `<g class="t-eyes"><g class="t-eye"><circle cx="${-ex}" cy="-3" r="3.5" fill="${INK}"/><circle cx="${-ex + 1.1}" cy="-4.3" r="1.2" fill="#fff"/></g><g class="t-eye"><circle cx="${ex}" cy="-3" r="3.5" fill="${INK}"/><circle cx="${ex + 1.1}" cy="-4.3" r="1.2" fill="#fff"/></g></g>
        <path d="M${-ex - 3} -10.6q3-2.4 6 0M${ex - 3} -10.6q3-2.4 6 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
      mouth = `<ellipse class="t-smile" cx="0" cy="${my + 2}" rx="2.6" ry="3.2" fill="${INK}"/>`;
      ch = "";
      extra = `<g class="t-spark" transform="translate(16 -16)"><path d="M0-6V-.6" stroke="#f97316" stroke-width="2.4" stroke-linecap="round"/><circle cy="2.8" r="1.3" fill="#f97316"/></g>`;
    } else if (mood === "worried") {
      eyes += `<path d="M${-ex - 3} -8.2L${-ex + 2.6} -10.4M${ex + 3} -8.2L${ex - 2.6} -10.4" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
      mouth = line(`M-4 ${my + 3}q4-3.6 8 0`);
      ch = "";
      extra = `<path class="t-drop" transform="translate(${ex + 6.5} -9)" d="M0-3.6q-2.5 3.4-2.5 4.9a2.5 2.5 0 0 0 5 0q0-1.5-2.5-4.9z" fill="#7dd3fc" stroke="#38bdf8" stroke-width=".5"/>`;
    } else if (mood === "sleepy") {
      eyes = arcs([-3.4, 2.6]);
      mouth = `<ellipse class="t-smile" cx="0" cy="${my + 1.4}" rx="1.6" ry="1.9" fill="${INK}"/>`;
      ch = cheeks(.45);
      extra = `<g fill="none" stroke="#93c5fd" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path class="t-z" d="M11 -15h3.6l-3.6 4h3.6"/><path class="t-z t2" d="M16.5 -22h4.6l-4.6 5.2h4.6"/></g>`;
    } else if (mood === "silly") {
      // One eye squeezed shut and the tongue out.
      eyes = `<g class="t-eyes">${squint(-ex, 1)}${eye(ex)}</g>`;
      mouth = `<g class="t-smile"><path d="M-5 ${my}q5 4.6 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>${tongue(1.7, my + 1.9)}</g>`;
      ch = cheeks(.9);
    } else if (mood === "wink") {
      eyes = `<g class="t-eyes">${eye(-ex)}</g><path d="M${ex - 2.8} -2.4q2.8 -3.6 5.6 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
      mouth = line(`M-4.6 ${my - .2}q4.8 5 9.6 -.8`);
      extra = star4(ex + 8.5, -11.5, 2.8, "#facc15", "t-spark");
    } else if (mood === "laugh") {
      eyes = squint(-ex, 1) + squint(ex, -1);
      mouth = `<g class="t-smile"><path d="M-6 ${my - 1}h12q0 7.6-6 7.6t-6-7.6z" fill="${INK}"/><path d="M-3.2 ${my + 4.7}q3.2-2.8 6.4 0q-3.2 2.1-6.4 0z" fill="#fb7185"/></g>`;
      ch = cheeks(.9);
      extra = `<g fill="#7dd3fc" stroke="#38bdf8" stroke-width=".4"><path class="t-drop" transform="translate(${-ex - 4.8} -.6)" d="M0-1.8q-1.7 2.3-1.7 3.3a1.7 1.7 0 0 0 3.4 0q0-1-1.7-3.3z"/><path class="t-drop t2" transform="translate(${ex + 4.8} -.6)" d="M0-1.8q-1.7 2.3-1.7 3.3a1.7 1.7 0 0 0 3.4 0q0-1-1.7-3.3z"/></g>`;
    } else if (mood === "starry") {
      const st = (x) => `<path class="t-starry" transform="translate(${x} -3.2)" d="${star5(4.9, 2.1)}" fill="#facc15" stroke="#ca8a04" stroke-width=".8" stroke-linejoin="round"/>`;
      eyes = `<g class="t-eyes">${st(-ex)}${st(ex)}</g>`;
      mouth = `<g class="t-smile"><path d="M-5.4 ${my - .6}h10.8q0 6.8-5.4 6.8t-5.4-6.8z" fill="${INK}"/><ellipse cx="0" cy="${my + 3.8}" rx="2.4" ry="1.4" fill="#fb7185"/></g>`;
      extra = star4(-15, -13, 2.8, "#facc15", "t-spark") + star4(15.5, -15, 3.2, "#fde68a", "t-spark t2");
    } else if (mood === "goofy") {
      // One big eye, one small one, looking different ways, and a wobbly grin.
      eyes = `<g class="t-eyes"><g class="t-eye"><circle cx="${-ex}" cy="-3.4" r="4" fill="#ffffff" stroke="${INK}" stroke-width="1.1"/><circle cx="${-ex + 1.5}" cy="-2.1" r="1.8" fill="${INK}"/></g>
        <g class="t-eye"><circle cx="${ex}" cy="-2.8" r="2.6" fill="#ffffff" stroke="${INK}" stroke-width="1.1"/><circle cx="${ex - 1}" cy="-3.7" r="1.15" fill="${INK}"/></g></g>`;
      mouth = `<g class="t-smile"><path d="M-5.4 ${my + .4}q2.7 3 5.4 .6t5.4-1.4" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>${tongue(-2.4, my + 2)}</g>`;
      ch = cheeks(.6);
    } else if (mood === "yum") {
      eyes = arcs([-1.6, -4]);
      mouth = `<g class="t-smile"><path d="M-5 ${my - .2}q5 5.4 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><path d="M2.6 ${my + .9}q3.2-.9 3.9 1.9q-2.4 2.2-4.5.4z" fill="#fb7185" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/></g>`;
      ch = cheeks(.95);
    } else if (mood === "oops") {
      eyes = `<g class="t-eyes">${eye(-ex)}${eye(ex)}</g><path d="M${-ex - 2.8} -9.4q2.8-2.2 5.6 0M${ex - 2.8} -9.4q2.8-2.2 5.6 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
      mouth = `<g class="t-smile"><rect x="-5.4" y="${my - 1}" width="10.8" height="5" rx="2.2" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/><path d="M-4.6 ${my + 1.5}h9.2M-1.8 ${my - .6}v4.2M1.8 ${my - .6}v4.2" stroke="${INK}" stroke-width=".9"/></g>`;
      ch = "";
      extra = `<path class="t-drop" transform="translate(${ex + 6.5} -9)" d="M0-3.6q-2.5 3.4-2.5 4.9a2.5 2.5 0 0 0 5 0q0-1.5-2.5-4.9z" fill="#7dd3fc" stroke="#38bdf8" stroke-width=".5"/>`;
    } else if (mood === "sip") {
      eyes = arcs([-2.6, 2.6]);
      mouth = `<ellipse class="t-smile" cx="1" cy="${my + 1}" rx="1.7" ry="1.4" fill="${INK}"/>`;
      ch = cheeks(.9);
    } else if (mood === "achoo") {
      eyes = squint(-ex, 1) + squint(ex, -1);
      mouth = `<ellipse class="t-smile" cx="0" cy="${my + 2}" rx="3.6" ry="3.1" fill="${INK}"/>`;
      ch = "";
    } else if (mood === "dizzy") {
      const sp = (x) => `<path transform="translate(${x} -3)" d="M0 0a1 1 0 0 1 2 0a2 2 0 0 1-4 0a3 3 0 0 1 6 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
      eyes = `<g class="t-spin">${sp(-ex)}</g><g class="t-spin">${sp(ex)}</g>`;
      mouth = line(`M-6 ${my + 1.2}q1.5-1.8 3 0t3 0t3 0t3 0`, 1.8);
      ch = cheeks(.5);
      extra = `<g class="t-orbit">${star4(-10, -18, 2.6, "#facc15")}${star4(9, -21, 2.2, "#fde68a")}${star4(1, -24.5, 1.8, "#facc15")}</g>`;
    }
    // Talking: the mouth opens and closes (CSS swaps .t-smile for .t-mouth-open).
    const open = `<g class="t-mouth-open"><ellipse cx="0" cy="${my + 1.6}" rx="3.6" ry="2.9" fill="${INK}"/><ellipse cx="0" cy="${my + 3}" rx="2" ry="1.1" fill="#fb7185"/></g>`;
    let glasses = "";
    if (opts.face === "shades" && mood !== "cool") glasses = lenses(ex);
    if (opts.face === "glasses" && mood !== "cool") glasses = `<g fill="#ffffff" fill-opacity=".22" stroke="#1f2937" stroke-width="1.5"><circle cx="${-ex}" cy="-3" r="4.6"/><circle cx="${ex}" cy="-3" r="4.6"/></g>
      <path d="M${-ex + 4.6} -3.6Q0 -5.6 ${ex - 4.6} -3.6M${-ex - 4.6} -3.8l-3.6-1.4M${ex + 4.6} -3.8l3.6-1.4" fill="none" stroke="#1f2937" stroke-width="1.4" stroke-linecap="round"/>`;
    if (opts.face === "hearts" && mood !== "cool") {
      const h = (x) => `<path transform="translate(${x} -2.2) scale(1.5)" d="M0 2.6C-4.6-.8-3.2-5 0-2.9 3.2-5 4.6-.8 0 2.6Z"/>`;
      glasses = `<g class="t-shades"><g fill="#f43f5e" stroke="#be123c" stroke-width=".5">${h(-ex)}${h(ex)}</g>
        <path d="M${-ex + 4} -4.6Q0 -6 ${ex - 4} -4.6" fill="none" stroke="#be123c" stroke-width="1.2" stroke-linecap="round"/><path d="M${-ex - 2.6} -5.4l1.2 1.4M${ex - 2.6} -5.4l1.2 1.4" stroke="#ffffff" stroke-opacity=".6" stroke-width="1" stroke-linecap="round"/></g>`;
    }
    if (opts.face === "monocle" && mood !== "cool") glasses = `<circle cx="${ex}" cy="-3" r="4.7" fill="#ffffff" fill-opacity=".22" stroke="#ca8a04" stroke-width="1.3"/>
      <path d="M${ex + 3.3} .4q2.4 3.6 1.2 8.6" fill="none" stroke="#ca8a04" stroke-width=".8" stroke-linecap="round"/>`;
    if (opts.face === "mustache") glasses = `<path transform="translate(0 ${my - 1.3})" d="${STACHE}" fill="#3f2a1d"/>`;
    // Where a nose goes: the character's own nose or snout, or halfway between the eyes and the mouth.
    const ny = f.nose != null ? f.nose : (my - 3) / 2;
    const cool = mood === "cool";
    if (opts.face === "nose") glasses = `<circle cx="0" cy="${ny}" r="3.1" fill="#ef4444" stroke="#b91c1c" stroke-width=".7"/><circle cx="-1" cy="${ny - 1.1}" r="1" fill="#ffffff" opacity=".7"/>`;
    if (opts.face === "googly" && !cool) {
      const g = (x, k) => `<circle cx="${x}" cy="-3.2" r="4.6" fill="#ffffff" stroke="${INK}" stroke-width="1"/><circle class="t-pupil${k}" cx="${x + .8}" cy="-2" r="2.1" fill="${INK}"/>`;
      glasses = g(-ex, "") + g(ex, " t2");
    }
    if (opts.face === "groucho" && !cool) glasses = `<g fill="#ffffff" fill-opacity=".2" stroke="#111827" stroke-width="1.9"><circle cx="${-ex}" cy="-3" r="4.3"/><circle cx="${ex}" cy="-3" r="4.3"/></g>
      <path d="M${-ex + 4.3} -3.6Q0 -5 ${ex - 4.3} -3.6" fill="none" stroke="#111827" stroke-width="1.6"/>
      <path d="M${-ex - 4.6} -9.4q4.6-3.4 9.2-.2M${ex - 4.6} -9.6q4.6-3.2 9.2.2" fill="none" stroke="#111827" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="0" cy="${ny + .6}" rx="2.9" ry="3.7" fill="#f4a58a" stroke="#c2410c" stroke-width=".7"/><ellipse cx="-.9" cy="${ny - .6}" rx=".8" ry="1.2" fill="#ffffff" opacity=".5"/>
      <path transform="translate(0 ${Math.max(my - 1.1, ny + 4.6)})" d="${STACHE}" fill="#111827"/>`;
    if (opts.face === "stars" && !cool) {
      const st = (x) => `<path transform="translate(${x} -3)" d="${star5(5.6, 2.9)}" fill="#f0abfc" fill-opacity=".3" stroke="#c026d3" stroke-width="1.5" stroke-linejoin="round"/>`;
      glasses = `<g class="t-shades">${st(-ex)}${st(ex)}<path d="M${-ex + 2.6} -4.6Q0 -6.2 ${ex - 2.6} -4.6" fill="none" stroke="#c026d3" stroke-width="1.3" stroke-linecap="round"/></g>`;
    }
    if (opts.face === "3d" && !cool) glasses = `<path d="M${-ex - 5.2} -5.8l-3.2-1.4M${ex + 5.2} -5.8l3.2-1.4" stroke="#94a3b8" stroke-width="1.2" stroke-linecap="round"/>
      <rect x="${-ex - 5.2}" y="-7.6" width="${2 * ex + 10.4}" height="8.8" rx="1.8" fill="#f8fafc" stroke="#94a3b8" stroke-width=".7"/>
      <rect x="${-ex - 3.7}" y="-6.2" width="7.4" height="5.8" rx="1.2" fill="#ef4444" fill-opacity=".78"/><rect x="${ex - 3.7}" y="-6.2" width="7.4" height="5.8" rx="1.2" fill="#22d3ee" fill-opacity=".78"/>`;
    if (opts.face === "eyepatch" && !cool) glasses = `<path d="M${ex - 3.4} -5.4L${-ex - 6.4} -11.2M${ex + 3.6} -4.4l3.8 1" stroke="#111827" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M${ex - 4} -6.6h8v3.6q0 4.3-4 4.3t-4-4.3z" fill="#111827"/><path d="M${ex - 2.3} -5.3h3" stroke="#ffffff" stroke-opacity=".3" stroke-width="1" stroke-linecap="round"/>`;
    return { face: `${ch}${eyes}${mouth}${open}${glasses ? `<g class="t-fitem">${glasses}</g>` : ""}`, extra };
  }

  /* ---------- outfits ---------- */
  const HEADS = { "": "None", beanie: "Beanie", cap: "Cap", crown: "Crown", headphones: "Headphones", sleepcap: "Sleep cap",
    party: "Party hat", chef: "Chef hat", tophat: "Top hat", hardhat: "Hard hat", bow: "Bow", flower: "Flower",
    propeller: "Propeller cap", cone: "Traffic cone", duck: "Rubber duck", wizard: "Wizard hat", viking: "Viking helmet",
    cowboy: "Cowboy hat", halo: "Halo", boppers: "Boppers" };
  const FACES = { "": "None", glasses: "Glasses", shades: "Sunglasses", hearts: "Heart glasses", monocle: "Monocle", mustache: "Mustache",
    nose: "Clown nose", googly: "Googly eyes", groucho: "Disguise", stars: "Star glasses", "3d": "3D glasses", eyepatch: "Eye patch" };
  const EXTRAS = { "": "None", bowtie: "Bow tie", mug: "Coffee mug", scarf: "Scarf", badge: "Work badge", balloon: "Balloon", moneybag: "Money bag",
    energy: "Energy drink", soda: "Soda can", icecream: "Ice cream", lollipop: "Lollipop", pizza: "Pizza slice" };
  // The drinks it can take a sip of in a silly moment.
  const DRINKS = { mug: "coffee", energy: "energy drink", soda: "soda" };
  const EYES = { "": "Classic", dots: "Dots", sparkly: "Sparkly", lashes: "Lashes" };
  const CHEEKS = { "": "Original", pink: "Pink", peach: "Peach", freckles: "Freckles", none: "None" };
  const CHEEK_COLOR = { pink: "#fda4af", peach: "#fba98a" };
  // Hats are drawn for a head 30 wide whose top middle is (0, 0); they're moved and sized to each character.
  const nightcap = (fill, band, dots) => `<path d="M-13.5 3C-13-9-4-16.5 7-15c7 1 12.5 6 15 12.5-4-3.5-9-5-13-3.5 2.5 2.5 4 5.5 4.5 9Z" fill="${fill}"/>
    ${dots ? `<g fill="${band}"><circle cx="-4" cy="-6" r="1"/><circle cx="4" cy="-10.5" r=".9"/><circle cx="12" cy="-9.5" r=".8"/><circle cx="-7.5" cy="-1" r=".7"/></g>` : ""}
    <rect x="-14.6" y="-.5" width="29.2" height="5.4" rx="2.7" fill="${band}"/><circle cx="22.3" cy="-1.8" r="3.4" fill="${band}"/>`;
  const HAT = {
    beanie: () => `<path d="M-13.5 3C-13.5-9-7-14.5 0-14.5S13.5-9 13.5 3Z" fill="#ef4444"/>
      <g stroke="#dc2626" stroke-width="1.1" fill="none" opacity=".7"><path d="M-7 2C-7.4-5-5-10.5-2-13.6"/><path d="M7 2C7.4-5 5-10.5 2-13.6"/></g>
      <rect x="-14.8" y="-1" width="29.6" height="6.4" rx="3.2" fill="#b91c1c"/><circle cx="0" cy="-15.6" r="4" fill="#fee2e2"/>`,
    cap: () => `<path d="M-13 3C-13-8-7-13.5 0-13.5S13-8 13 3Z" fill="#2563eb"/><path d="M0-13.2V2.6" stroke="#1e40af" stroke-width="1" opacity=".6"/>
      <path d="M-13.4 3H22.6q3 0 2.2 2.6-.5 1.4-2.6 1.2L-13.4 5.4Z" fill="#1e3a8a"/><circle cx="0" cy="-13.3" r="1.7" fill="#1e3a8a"/>`,
    crown: () => `<path d="M-12 3V-9l6 6 6-9.5 6 9.5 6-6V3Z" fill="#facc15" stroke="#ca8a04" stroke-width="1.2" stroke-linejoin="round"/>
      <rect x="-12" y=".2" width="24" height="3.2" fill="#eab308"/><circle cx="0" cy="-3.2" r="1.9" fill="#ef4444"/><circle cx="-6.8" cy="-1" r="1.3" fill="#3b82f6"/><circle cx="6.8" cy="-1" r="1.3" fill="#22c55e"/>
      <g fill="#fef3c7"><circle cx="-12" cy="-9.2" r="1.4"/><circle cx="0" cy="-12.6" r="1.4"/><circle cx="12" cy="-9.2" r="1.4"/></g>`,
    sleepcap: () => nightcap("#6366f1", "#e0e7ff", true),
    santa: () => nightcap("#dc2626", "#f8fafc", false),
    chef: () => {
      // Drawn twice, outline first, so the puffs read as one hat.
      const puff = `<rect x="-10.5" y="-10" width="21" height="13"/><circle cx="-6.6" cy="-11" r="5.8"/><circle cx="0" cy="-14" r="6.8"/><circle cx="6.6" cy="-11" r="5.8"/>`;
      return `<g fill="#cbd5e1" stroke="#cbd5e1" stroke-width="1.8">${puff}</g><g fill="#ffffff">${puff}</g>
        <path d="M-5.5-7v4M0-7.6v4.6M5.5-7v4" stroke="#e2e8f0" stroke-width="1.1" stroke-linecap="round"/>
        <rect x="-11.5" y="-1.5" width="23" height="5.6" rx="1.6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width=".9"/>`;
    },
    tophat: () => `<path d="M-9-17.5h18v18h-18z" fill="#1f2937"/><path d="M-9-6.4h18v3.6h-18z" fill="#ef4444"/>
      <path d="M-6.2-15.6v8" stroke="#ffffff" stroke-opacity=".18" stroke-width="2" stroke-linecap="round"/><rect x="-15" y="-.4" width="30" height="4" rx="2" fill="#111827"/>`,
    hardhat: () => `<path d="M-13 2C-13-8.6-7-13.6 0-13.6S13-8.6 13 2Z" fill="#facc15" stroke="#ca8a04" stroke-width=".9"/><path d="M-2.3-13.3h4.6V1.6h-4.6z" fill="#eab308"/>
      <path d="M-7.6-10.6c-1.6 2.4-2.6 5.6-2.8 9.4" fill="none" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>
      <rect x="-17" y="1" width="34" height="4.2" rx="2.1" fill="#eab308" stroke="#ca8a04" stroke-width=".9"/>`,
    bow: () => `<g transform="translate(8 -2) rotate(18)"><path d="M0 0L-7.6-5q-1.6 5 0 10ZM0 0L7.6-5q1.6 5 0 10Z" fill="#f472b6" stroke="#db2777" stroke-width=".9" stroke-linejoin="round"/><circle r="2.4" fill="#db2777"/></g>`,
    flower: () => `<g transform="translate(-8.5 -1.5)"><path d="M2.6 3.2q4.6-.6 6.8 3.4-4.6.8-6.8-3.4z" fill="#4ade80" stroke="#16a34a" stroke-width=".6"/>
      <g fill="#f9a8d4" stroke="#ec4899" stroke-width=".7">${[0, 72, 144, 216, 288].map((a) => { const r = (a - 90) * Math.PI / 180; return `<circle cx="${(Math.cos(r) * 3.6).toFixed(2)}" cy="${(Math.sin(r) * 3.6).toFixed(2)}" r="3.1"/>`; }).join("")}</g>
      <circle r="2.4" fill="#facc15" stroke="#eab308" stroke-width=".6"/></g>`,
    propeller: () => `<path d="M-13 3C-13-8-7-13.5 0-13.5S13-8 13 3Z" fill="#3b82f6"/><path d="M-4.4 3C-4.8-5.6-3-11.6 0-13.5 3-11.6 4.8-5.6 4.4 3Z" fill="#facc15"/>
      <path d="M-13 3C-13-8-7-13.5 0-13.5S13-8 13 3Z" fill="none" stroke="#1d4ed8" stroke-width=".9"/><rect x="-14.4" y=".8" width="28.8" height="4.2" rx="2.1" fill="#ef4444"/>
      <path d="M0-13.5v-4.2" stroke="#64748b" stroke-width="1.5" stroke-linecap="round"/>
      <g transform="translate(0 -18)"><g class="t-propel"><path d="M0 0C-3-2.2-8.6-2-9.6-.2-8.6 1.6-3 1.4 0 0Z" fill="#ef4444"/><path d="M0 0C3 2.2 8.6 2 9.6.2 8.6-1.6 3-1.4 0 0Z" fill="#22c55e"/></g><circle r="1.6" fill="#facc15" stroke="#ca8a04" stroke-width=".5"/></g>`,
    cone: () => `<g transform="rotate(-8)"><path d="M-3.2-19.4Q0-21 3.2-19.4L10.6 1.2H-10.6Z" fill="#f97316" stroke="#c2410c" stroke-width=".8" stroke-linejoin="round"/>
      <path d="M-4.59-15.6H4.59L5.52-13H-5.52ZM-7.66-7H7.66L8.58-4.4H-8.58Z" fill="#f8fafc"/><path d="M-2.2-17l-1.6 4.4M-5-8.4l-1.4 3.6" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.1" stroke-linecap="round"/>
      <rect x="-14" y=".2" width="28" height="4.4" rx="1.4" fill="#ea580c" stroke="#c2410c" stroke-width=".8"/></g>`,
    duck: () => `<g class="t-bob"><path d="M-10.6-5.4Q-12.4-9.6-9.4-10.6-9-7.6-7.4-6.4" fill="#facc15" stroke="#ca8a04" stroke-width=".8" stroke-linejoin="round"/>
      <path d="M-10.6-5.4C-11.6-1-8 2.4-1.6 2.4H6.4C10.4 2.4 12.6-.6 11.6-4.4 10.6-7.4 7.6-7.6 5.6-7.2-3-6-6.6-6.6-10.6-5.4Z" fill="#facc15" stroke="#ca8a04" stroke-width=".8"/>
      <path d="M-3.8-3.6q3.2 2.6 6.6-.4" fill="none" stroke="#ca8a04" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="4.6" cy="-12" r="5.6" fill="#facc15" stroke="#ca8a04" stroke-width=".8"/><path d="M9.2-12.9q4-.7 5 1.3-1.5 2.1-4.8 1.4z" fill="#f97316" stroke="#c2410c" stroke-width=".6" stroke-linejoin="round"/>
      <circle cx="6.3" cy="-13.4" r="1.05" fill="${INK}"/><circle cx="6.6" cy="-13.8" r=".35" fill="#ffffff"/><path d="M1.4-14.6q1-1.6 2.6-1.4" fill="none" stroke="#fef9c3" stroke-width="1" stroke-linecap="round" opacity=".8"/></g>`,
    wizard: () => `<path d="M-10.6 2C-7-6-3-14 2.6-19.4q3.4-2.6 6.6-.6-3.6.4-4.6 3.4C3.6-11 6.8-4.4 10.6 2Z" fill="#7c3aed" stroke="#5b21b6" stroke-width=".8" stroke-linejoin="round"/>
      <ellipse cx="0" cy="2.3" rx="16.5" ry="3.3" fill="#6d28d9" stroke="#4c1d95" stroke-width=".8"/><path d="M-9.6-1Q0 1.4 9.8-1" fill="none" stroke="#facc15" stroke-width="1.6"/>
      ${star4(-2.8, -7.6, 2.1, "#facc15")}${star4(2.6, -12.4, 1.5, "#fde68a")}<path d="M5.2-7.4a2.6 2.6 0 1 0 1.8 4.2 2 2 0 1 1-1.8-4.2z" fill="#fde68a"/>`,
    viking: () => {
      const horn = `<path d="M-10.4-4.6C-15.4-5.4-18.6-10-18-16.4c1.6 3.4 4.2 5.4 8.4 5.6Z" fill="#fef3c7" stroke="#a8a29e" stroke-width=".8" stroke-linejoin="round"/><path d="M-12.8-6.4l-1-3M-15.3-8.8l-.3-2.4" stroke="#d6d3d1" stroke-width=".8" stroke-linecap="round"/>`;
      return `${horn}<g transform="scale(-1 1)">${horn}</g>
        <path d="M-12.6 3C-12.6-7.6-7-12.6 0-12.6S12.6-7.6 12.6 3Z" fill="#94a3b8" stroke="#475569" stroke-width=".8"/><path d="M-1.6-12.4h3.2V3h-3.2z" fill="#64748b"/>
        <path d="M-7.4-9.4c-1.8 2.4-2.8 5.6-3 9" fill="none" stroke="#e2e8f0" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
        <rect x="-13.6" y=".2" width="27.2" height="4.4" rx="1.6" fill="#64748b" stroke="#475569" stroke-width=".8"/>
        <g fill="#cbd5e1"><circle cx="-9" cy="2.4" r=".9"/><circle cx="-3" cy="2.4" r=".9"/><circle cx="3" cy="2.4" r=".9"/><circle cx="9" cy="2.4" r=".9"/></g>`;
    },
    cowboy: () => `<path d="M-9.4 1.6C-9.8-5-9-11.6-5.6-13.2-3.4-14.2-1.6-12.4 0-12.4S3.4-14.2 5.6-13.2C9-11.6 9.8-5 9.4 1.6Z" fill="#b45309" stroke="#78350f" stroke-width=".8"/>
      <path d="M-9.3-2.6h18.6v3.4H-9.3z" fill="#78350f"/><path d="M-4.6-11.2c-1.8 2.4-2.6 5-2.6 7.6" fill="none" stroke="#fbbf24" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
      <path d="M-20-3.4C-17 2.4-8 3.8 0 3.8S17 2.4 20-3.4C21 .8 16.4 6.4 0 6.4S-21 .8-20-3.4Z" fill="#d97706" stroke="#78350f" stroke-width=".8" stroke-linejoin="round"/>`,
    halo: () => `<g class="t-bob"><ellipse cx="0" cy="-7.5" rx="11.5" ry="3.3" fill="none" stroke="#fde047" stroke-width="3.4" opacity=".35"/>
      <ellipse cx="0" cy="-7.5" rx="11.5" ry="3.3" fill="none" stroke="#facc15" stroke-width="2"/><ellipse cx="0" cy="-7.5" rx="11.5" ry="3.3" fill="none" stroke="#fef9c3" stroke-width=".6"/></g>`,
    boppers: () => {
      const bop = (m) => `<g class="t-bop${m ? " r" : ""}"><path d="M${m * 6} -1.6C${m * 6.6} -5.6 ${m * 9.6} -8.6 ${m * 10.2} -12.4" fill="none" stroke="#64748b" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="${m * 10.4}" cy="-15.4" r="3.5" fill="${m > 0 ? "#a855f7" : "#f472b6"}" stroke="${m > 0 ? "#7e22ce" : "#db2777"}" stroke-width=".7"/><circle cx="${m * 10.4 - 1.2}" cy="-16.6" r="1.1" fill="#ffffff" opacity=".7"/>
        <g fill="#ffffff" opacity=".8"><circle cx="${m * 10.4 + 1.4}" cy="-14.2" r=".45"/><circle cx="${m * 10.4 + .2}" cy="-13" r=".35"/></g></g>`;
      return `${bop(-1)}${bop(1)}<path d="M-13.6 4Q0-6.2 13.6 4" fill="none" stroke="#ec4899" stroke-width="2.6" stroke-linecap="round"/>`;
    },
    party: () => `<path d="M-9.5 3L0-19 9.5 3Z" fill="#a855f7"/><g fill="#fde047"><circle cx="-3.4" cy="-1.6" r="1.4"/><circle cx="3.6" cy="-5.6" r="1.3"/><circle cx="-1.2" cy="-11" r="1.1"/><circle cx="3" cy="-.4" r="1"/></g>
      <path d="M-10.2 3H10.2" stroke="#f472b6" stroke-width="2.2" stroke-linecap="round"/><circle cx="0" cy="-19.6" r="2.9" fill="#f472b6"/>`,
  };
  const phonesBack = (e) => `<path d="M${e.x - e.r} ${e.y + 1}A${e.r} ${e.r} 0 0 1 ${e.x + e.r} ${e.y + 1}" fill="none" stroke="#ef4444" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M${e.x - e.r + 1.2} ${e.y - 1}A${e.r - 1.2} ${e.r - 1.2} 0 0 1 ${e.x + e.r - 1.2} ${e.y - 1}" fill="none" stroke="#fecaca" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`;
  const phonesFront = (e) => `<g fill="#ef4444" stroke="#b91c1c" stroke-width=".8"><rect x="${e.x - e.r - 3.8}" y="${e.y - 5}" width="7.6" height="13" rx="3.4"/><rect x="${e.x + e.r - 3.8}" y="${e.y - 5}" width="7.6" height="13" rx="3.4"/></g>
    <g fill="#1f2937"><rect x="${e.x - e.r - 1.6}" y="${e.y - 2.5}" width="3.2" height="8" rx="1.6"/><rect x="${e.x + e.r - 1.6}" y="${e.y - 2.5}" width="3.2" height="8" rx="1.6"/></g>`;
  const EXTRA = {
    bowtie: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M0 0L-8-4.6q-1.4 4.6 0 9.2ZM0 0L8-4.6q1.4 4.6 0 9.2Z" fill="#ef4444" stroke="#b91c1c" stroke-width=".8" stroke-linejoin="round"/><circle r="2.3" fill="#b91c1c"/></g>`,
    mug: (p) => `<g transform="translate(${p.x} ${p.y})"><path class="t-steam" d="M-1.6-7.2q-1.5-1.6 0-3.2M1.8-7.2q-1.5-1.6 0-3.2" fill="none" stroke="#e2e8f0" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M4.6-3h1.6a2.5 2.5 0 0 1 0 5H4.6" fill="none" stroke="#64748b" stroke-width="1.3"/><path d="M-4.6-5.2h9.2v8q0 3.2-3.2 3.2h-2.8q-3.2 0-3.2-3.2z" fill="#f8fafc" stroke="#64748b" stroke-width=".9"/><rect x="-4.6" y="-1.6" width="9.2" height="2.6" fill="#ef4444"/></g>`,
    scarf: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M5 1.5l1.2 9.6q.2 1 1.2.8l3.4-.8q1-.2.8-1.2L10 .6Z" fill="#dc2626" stroke="#991b1b" stroke-width=".8" stroke-linejoin="round"/>
      <path d="M-13-3.6Q0 1.6 13-3.6L13.8 1Q0 6.8-13.8 1Z" fill="#ef4444" stroke="#991b1b" stroke-width=".8" stroke-linejoin="round"/>
      <path d="M-6-1.2l.8 4.6M0 .4v4.8M6-1.2l-.8 4.6M6.6 6.6l4-.9M7.1 9.2l3.8-.9" stroke="#fecaca" stroke-width="1" stroke-linecap="round" opacity=".7"/></g>`,
    badge: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M-6.5-9.5L-1.8-3.6M6.5-9.5L1.8-3.6" stroke="#2563eb" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="-4.6" y="-4" width="9.2" height="11.4" rx="1.6" fill="#ffffff" stroke="#94a3b8" stroke-width=".8"/><path d="M-4.6-1.4v-1q0-1.6 1.6-1.6h6q1.6 0 1.6 1.6v1z" fill="#2563eb"/>
      <circle cx="0" cy="1.8" r="1.9" fill="#93c5fd"/><path d="M-2.6 4.8h5.2M-1.8 6.1h3.6" stroke="#cbd5e1" stroke-width=".8" stroke-linecap="round"/></g>`,
    // A balloon floats up beside whoever holds it (on the left for those who hold things on the left).
    balloon: (p) => `<g transform="translate(${p.x} ${p.y})${p.x < 32 ? " scale(-1 1)" : ""}"><g class="t-bob"><path d="M0 1C2.6-6-1.8-13 2.4-21.6" fill="none" stroke="#94a3b8" stroke-width=".8" stroke-linecap="round"/>
      <ellipse cx="3" cy="-28.6" rx="5.6" ry="6.8" fill="#f43f5e"/><path d="M3-21.9l-1.4 1.6h2.8Z" fill="#e11d48"/><ellipse cx="1" cy="-31" rx="1.4" ry="2.2" fill="#ffffff" opacity=".55" transform="rotate(-20 1 -31)"/></g></g>`,
    moneybag: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M-5.4 6.6Q-7.8 6.6-7.4 3.4C-6.8-1.4-4.2-3.8-2.4-4.4L-3.8-7.4Q-4-8.4-3-8.2L0-7.4 3-8.2Q4-8.4 3.8-7.4L2.4-4.4C4.2-3.8 6.8-1.4 7.4 3.4Q7.8 6.6 5.4 6.6Z" fill="#e0b35a" stroke="#a16207" stroke-width=".8" stroke-linejoin="round"/>
      <path d="M-2.8-4.4h5.6" stroke="#a16207" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M1.7-.2Q1.2-1.2 0-1.2T-1.7 0Q-1.5 1 0 1.3T1.7 2.7Q1.5 3.8 0 3.8T-1.8 2.8M0-2.4V5" fill="none" stroke="#166534" stroke-width=".95" stroke-linecap="round"/></g>`,
    energy: (p) => `<g transform="translate(${p.x} ${p.y})"><rect x="-3.6" y="-9.6" width="7.2" height="16" rx="1.6" fill="#1f2937" stroke="#030712" stroke-width=".8"/>
      <rect x="-3.1" y="-10.7" width="6.2" height="1.9" rx=".9" fill="#cbd5e1" stroke="#94a3b8" stroke-width=".5"/><path d="M-3.6-6.4h7.2M-3.6 4.4h7.2" stroke="#84cc16" stroke-width="1"/>
      <path d="M1.1-4.8L-1.9-.4h2.1L-1 3.6 2.4-1.4H.2Z" fill="#a3e635" stroke="#4d7c0f" stroke-width=".4" stroke-linejoin="round"/><path d="M-2.3-8.2v13" stroke="#ffffff" stroke-opacity=".16" stroke-width="1.1" stroke-linecap="round"/></g>`,
    soda: (p) => `<g transform="translate(${p.x} ${p.y})"><rect x="-4" y="-7" width="8" height="12.6" rx="1.8" fill="#f97316" stroke="#c2410c" stroke-width=".8"/>
      <rect x="-3.5" y="-8.1" width="7" height="1.9" rx=".9" fill="#cbd5e1" stroke="#94a3b8" stroke-width=".5"/><path d="M-4-1.8q2-1.4 4 0t4 0v2.8q-2-1.4-4 0t-4 0z" fill="#ffffff"/>
      <g fill="#ffffff" opacity=".75"><circle cx="-1.6" cy="-4.4" r=".7"/><circle cx="1.5" cy="-5.1" r=".5"/><circle cx="1.8" cy="3" r=".6"/></g><path d="M-2.5-5.6v9.4" stroke="#ffffff" stroke-opacity=".2" stroke-width="1" stroke-linecap="round"/></g>`,
    icecream: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M-4.4-2.6L0 8.6 4.4-2.6Z" fill="#e0a55b" stroke="#a16207" stroke-width=".7" stroke-linejoin="round"/>
      <path d="M-3.4 0L1.2 3.4M-1.6-2.2L2.8 1M-2.4 2.4L2.4-1.4M-.8 5L1.4 3" stroke="#a16207" stroke-width=".5" opacity=".7"/>
      <path d="M-5.4-2.6C-6.2-7.8-2.6-10.8 0-10.8S6.2-7.8 5.4-2.6C3.8-1.2 2-2.4 0-1.2S-3.8-1.2-5.4-2.6Z" fill="#f9a8d4" stroke="#db2777" stroke-width=".7"/>
      <g stroke-width=".9" stroke-linecap="round"><path d="M-2.8-7.2l.8-.6" stroke="#38bdf8"/><path d="M1.2-8.4l.9.4" stroke="#facc15"/><path d="M2.4-4.8l.6-.8" stroke="#4ade80"/><path d="M-1.4-4.4l.9.3" stroke="#a78bfa"/></g>
      <path d="M.4-13q.5-1.9 2.1-2.4" fill="none" stroke="#15803d" stroke-width=".6" stroke-linecap="round"/><circle cx=".4" cy="-11.6" r="1.7" fill="#ef4444"/></g>`,
    lollipop: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M0 8V-2.4" stroke="#f8fafc" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="0" cy="-7.6" r="6" fill="#f472b6" stroke="#be185d" stroke-width=".8"/>
      <path d="M0-7.6a1.3 1.3 0 0 1 2.6 0 2.6 2.6 0 0 1-5.2 0 3.9 3.9 0 0 1 7.8 0" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="-2.6" cy="-10.4" r="1" fill="#ffffff" opacity=".6"/></g>`,
    pizza: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M-6.6-6.4Q0-9.2 6.6-6.4L0 8.4Z" fill="#facc15" stroke="#ca8a04" stroke-width=".7" stroke-linejoin="round"/>
      <path d="M-7.2-6.6Q0-10 7.2-6.6L6.4-4.4Q0-7.6-6.4-4.4Z" fill="#d97706" stroke="#92400e" stroke-width=".7" stroke-linejoin="round"/>
      <g fill="#dc2626"><circle cx="-2" cy="-2.4" r="1.5"/><circle cx="2.2" cy="-1" r="1.4"/><circle cx="0" cy="2.8" r="1.2"/></g><path d="M-3.3 1q.4 1.8-.4 3.2" stroke="#fde68a" stroke-width="1" stroke-linecap="round" fill="none"/></g>`,
    pumpkin: (p) => `<g transform="translate(${p.x} ${p.y})"><path d="M.2-5.2q.4-2.6 2.6-3.2" fill="none" stroke="#15803d" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse rx="7.4" ry="5.8" fill="#f97316"/><ellipse rx="3.4" ry="5.8" fill="#fb923c"/><path d="M-3.4-5.2q-2 5.2 0 10.4M3.4-5.2q2 5.2 0 10.4" fill="none" stroke="#ea580c" stroke-width=".8"/></g>`,
  };
  const burst = (x, y, col, cls) => `<g class="t-fw ${cls}" transform="translate(${x} ${y})" stroke="${col}" stroke-width="1.4" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return `<path d="M${(c * 2.4).toFixed(2)} ${(s * 2.4).toFixed(2)}L${(c * 5.6).toFixed(2)} ${(s * 5.6).toFixed(2)}"/>`; }).join("")}</g>`;

  /* ---------- holidays ---------- */
  // December: a Santa hat. October: a pumpkin. Your birthday: a party hat. New Year's Eve and Day: a party hat and fireworks.
  function holidayOutfit(b, date) {
    if (b && b.holiday === false) return {};
    const d = date || new Date(), m = d.getMonth() + 1, day = d.getDate();
    const md = `${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (b && b.bday && String(b.bday).slice(-5) === md) return { head: "party", why: "birthday" };
    if ((m === 12 && day === 31) || (m === 1 && day === 1)) return { head: "party", fireworks: true, why: "newyear" };
    if (m === 12) return { head: "santa", why: "december" };
    if (m === 10) return { extra: "pumpkin", why: "october" };
    return {};
  }

  /* ---------- the day's mood ---------- */
  // With "Changes with your day" on, a face is picked from this mix every few minutes: everyday faces (mostly happy),
  // plus the ones your day brings. No single face sticks all day, not even worried while a bill is past due.
  // why: { overdue, payday, longWeek, night, allPaid } (true or false). r: a number from 0 up to 1.
  const DAY_MIX = [["happy", 4], ["excited", 1], ["love", 1]];
  const DAY_WHY = { payday: ["cool", 6], night: ["sleepy", 4], allPaid: ["proud", 3], longWeek: ["dizzy", 2], overdue: ["worried", 1.5] };
  const DAY_FACE = { overdue: "worried", payday: "cool", longWeek: "dizzy", night: "sleepy", allPaid: "proud" };
  // Worried gets 5 points less than its weight alone would give it, whatever else is in the mix
  // (15% instead of 20% with nothing else going on, 6% instead of 11% on a payday).
  const WORRY_LESS = 0.05;
  function dayMoods(why) {
    const list = DAY_MIX.slice();
    Object.keys(DAY_WHY).forEach((k) => { if (why && why[k] && k !== "overdue") list.push(DAY_WHY[k]); });
    if (why && why.overdue) {
      const rest = list.reduce((n, x) => n + x[1], 0), w = DAY_WHY.overdue[1];
      const share = Math.max(w / (rest + w) - WORRY_LESS, 0.02);
      list.push(["worried", share * rest / (1 - share)]);
    }
    return list;
  }
  function dayMood(why, r) {
    const list = dayMoods(why), total = list.reduce((n, x) => n + x[1], 0);
    let x = Math.min(Math.max(+r || 0, 0), 0.999999) * total;
    for (const [m, w] of list) { if (x < w) return m; x -= w; }
    return "happy";
  }

  /* ---------- the drawing ---------- */
  // silly: silly moments (on unless you turn them off); funOften: how often ("some", "often" or "lots");
  // fidget: plays with its accessories (takes its glasses off for a bit, tries on another hat).
  const DEFAULTS = { char: "timely", name: "", color: "", trim: "", head: "", face: "", extra: "", eyes: "", cheeks: "", holiday: true, bday: "", mood: "auto", voice: "classic",
    silly: true, funOften: "often", fidget: true };
  const FUN_OFTEN = { some: "Sometimes", often: "Often", lots: "All the time" };
  // Only a list's own keys count ("constructor" is not a hat).
  const own = (m, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(m, k);
  const NECK = { bowtie: 1, scarf: 1, badge: 1 };
  function clean(b) {
    const o = Object.assign({}, DEFAULTS, b || {});
    if (!own(CHARS, o.char)) o.char = "timely";
    if (!own(HEADS, o.head)) o.head = "";
    if (!own(FACES, o.face)) o.face = "";
    if (!own(EXTRAS, o.extra)) o.extra = "";
    if (!own(EYES, o.eyes)) o.eyes = "";
    if (!own(CHEEKS, o.cheeks)) o.cheeks = "";
    if (o.mood !== "auto" && !own(MOODS, o.mood)) o.mood = "auto";
    if (!own(VOICES, o.voice)) o.voice = "classic";
    // Silly moments are on unless turned off. 12.01 had them off by default under the key "fun", saved with any
    // studio change, so that key is dropped: everyone starts with them on (12.02).
    o.silly = o.silly !== false;
    delete o.fun;
    o.fidget = o.fidget !== false;
    if (!own(FUN_OFTEN, o.funOften)) o.funOften = "often";
    return o;
  }
  // opts: the saved look (char, color, trim, head, face, extra, holiday, bday) plus mood (a MOODS key), cls and accent
  // (the site's accent color, for "match my accent"). date: today, for holiday outfits.
  let uid = 0;
  function svg(opts, date) {
    const o = clean(opts);
    const ch = CHARS[o.char];
    const pick = (v, d) => (v === "accent" && okHex(opts && opts.accent) ? opts.accent : okHex(v) ? v : d);
    const main = pick(o.color, ch.color), trim = pick(o.trim, ch.trim);
    // A new id each time: the first copy of an id on the page wins, and it may sit in something hidden.
    const gid = `tg-${o.char}-${main.slice(1)}-${(uid = (uid + 1) % 1e9)}`;
    const c = { main, trim, gid, hi: mix(main, "#ffffff", 0.3), lo: mix(main, "#000000", 0.16), dk: mix(main, "#000000", 0.34), trimDk: mix(trim, "#000000", 0.25) };
    const mood = own(MOODS, opts && opts.mood) || own(FX_MOODS, opts && opts.mood) ? opts.mood : "happy";
    const hol = opts && opts.noHoliday ? {} : holidayOutfit(o, date);
    // opts.off: parts taken off for a moment ("head", "face", "extra"), even a holiday hat.
    const off = String((opts && opts.off) || "");
    const head = off.includes("head") ? "" : o.head || hol.head, extraSlot = off.includes("extra") ? "" : o.extra || hol.extra; // what you picked wins over the holiday outfit
    const f = Object.assign({}, ch.face);
    const parts = BODY[o.char](c);
    const fc = face(mood, f, off.includes("face") ? Object.assign({}, o, { face: "" }) : o);
    const ft = `translate(${f.x} ${f.y}) scale(${f.s})`;
    const hat = own(HAT, head) ? `<g class="t-hatw"><g class="t-hat" transform="translate(${ch.head.x} ${ch.head.y}) scale(${(ch.head.w / 30).toFixed(3)})">${HAT[head]()}</g></g>` : "";
    const phones = head === "headphones";
    const extra = own(EXTRA, extraSlot) ? `<g class="t-xtra">${EXTRA[extraSlot](NECK[extraSlot] ? ch.neck : ch.side)}</g>` : "";
    const fw = hol.fireworks ? burst(9, 10, "#f472b6", "") + burst(56, 12, "#facc15", "t2") + burst(57, 46, "#38bdf8", "t3") : "";
    // With a hat on, the character gets a little smaller so the hat still fits in the box.
    const inner = `${phones ? phonesBack(ch.ear) : ""}${parts.back}${parts.body}<g class="t-face" transform="${ft}">${fc.face}</g>${hat}${phones ? phonesFront(ch.ear) : ""}${extra}<g class="t-mood" transform="${ft}">${fc.extra}</g>`;
    const body = own(HAT, head) ? `<g transform="translate(4.48 8.96) scale(.86)">${inner}</g>` : inner;
    const label = opts && opts.label ? `<title>${String(opts.label).replace(/[<&>]/g, "")}</title>` : "";
    return `<svg class="timely ch-${o.char} mood-${mood} ${opts && opts.cls ? opts.cls : ""}" viewBox="0 0 64 64" ${label ? 'role="img"' : 'aria-hidden="true"'}>${label}
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.hi}"/><stop offset="1" stop-color="${c.lo}"/></linearGradient></defs>
      ${fw}<g class="t-body">${body}</g></svg>`;
  }
  function nameOf(b) {
    const o = clean(b);
    const n = String(o.name || "").trim();
    return n || CHARS[o.char].name;
  }

  /* ---------- personality ---------- */
  const VOICES = {
    classic: { label: "Friendly", hint: "Warm and clear (the original)" },
    chill: { label: "Chill", hint: "Calm, no pressure" },
    hype: { label: "Hype", hint: "Your biggest fan" },
    direct: { label: "Straight to the point", hint: "Short and plain" },
    funny: { label: "Funny", hint: "A joke here and there" },
  };
  const VOICE_ORDER = ["classic", "chill", "hype", "direct", "funny"];
  // The same small pick every time for the same text, so a heads-up doesn't change while you look at it.
  const pick = (list, seed) => { let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return list[h % list.length]; };
  const LEAD = /^((?:[\p{Extended_Pictographic}\p{Regional_Indicator}\u2190-\u21FF\u2600-\u27BF\u2B00-\u2BFF](?:\uFE0F|\u200D\p{Extended_Pictographic})*\s*)+)/u;
  // Only everyday words get a small first letter ("Payday tomorrow" → "payday tomorrow"); names like "Rent" keep theirs.
  const SMALL = /^(Your|You|You're|Payday|Today|Tomorrow|Tonight|This|That|The|There|It|It's|A|An|Next|All|Every|No|Only|Don't|Remember|Heads|Time|Shift|Bills?|Paycheck|Pay|Nothing|Nice|Good|One|Two|Three)\b/;
  const lower1 = (s) => (SMALL.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  // A heads-up in the helper's voice ("💵 Payday tomorrow…" → "💵 Big news: payday tomorrow…!").
  function flavor(voice, text) {
    const s = String(text || "");
    if (!s || voice === "classic" || voice === "direct" || !VOICES[voice]) return s;
    const m = s.match(LEAD), lead = m ? m[1] : "", rest = s.slice(lead.length);
    if (voice === "chill") return lead + pick(["Just so you know, ", "No rush, but ", "Heads up, "], s) + lower1(rest);
    // Something to fix (past due, over the cap, last chance) doesn't get a cheer or a "Fun fact".
    const bad = /past due|overdue|marked paid|more than your|last chance|\bcap\b|short|late|⚠/i.test(s);
    if (voice === "hype") return lead + pick(["Big news: ", "Okay, listen: ", "Real talk: "], s) + lower1(rest).replace(/\.$/, "!") + (bad ? "" : pick([" 🔥", " 💪", ""], s + "!"));
    if (voice === "funny") return lead + pick(bad ? ["Not to alarm you, but ", "Plot twist: ", "Small problem: "] : ["Breaking news: ", "Fun fact: ", "Plot twist: "], s) + lower1(rest);
    return s;
  }
  // Lines the helper says. v: voice; d: { name (yours), bot (its name), bill, month }.
  const LINES = {
    greet: {
      classic: (d) => `Hi${d.name ? ", " + d.name : ""}! I'm ${d.bot}. Ask me about your time off, pay or schedule, or tell me to change something (like “set UPT to 12h”).`,
      chill: (d) => `Hey${d.name ? " " + d.name : ""}. I'm ${d.bot}. Whenever you're ready, ask me about time off, pay or your schedule, or tell me to change something (like “set UPT to 12h”).`,
      hype: (d) => `Let's go${d.name ? ", " + d.name : ""}! I'm ${d.bot} and I'm ready! Ask me anything about time off, pay or your schedule, or tell me to change something (like “set UPT to 12h”)!`,
      direct: (d) => `${d.bot} here. Ask about time off, pay or your schedule, or give a command like “set UPT to 12h”.`,
      funny: (d) => `Hi${d.name ? ", " + d.name : ""}! I'm ${d.bot}, the only coworker who never calls out. Ask me about time off, pay or your schedule, or tell me to change something (like “set UPT to 12h”).`,
    },
    paid: {
      classic: (d) => `Marked ${d.bill} paid. ✅`,
      chill: (d) => `${d.bill}'s paid. Nice and easy. ✅`,
      hype: (d) => `${d.bill}: PAID! 🎉`,
      direct: (d) => `${d.bill} marked paid.`,
      funny: (d) => pick([`${d.bill} is paid. One less thing living in your head. ✅`, `${d.bill} paid! I'd high-five you if I had hands. ✅`, `${d.bill} paid. Your wallet felt that one. ✅`], d.bill),
    },
    allPaid: {
      classic: (d) => `All of ${d.month}'s bills are paid! 🎉`,
      chill: (d) => `That's every ${d.month} bill paid. Relax, you earned it. 🎉`,
      hype: (d) => `EVERY. SINGLE. BILL. Paid for ${d.month}! 🔥🎉`,
      direct: (d) => `All ${d.month} bills are paid.`,
      funny: (d) => `All of ${d.month}'s bills are paid. The bills are speechless. 🎉`,
    },
    says: {
      classic: (d) => `${d.bot} says`, chill: (d) => `${d.bot} says`, hype: (d) => `${d.bot} says`, direct: (d) => `${d.bot}`, funny: (d) => `${d.bot} says`,
    },
    payday: {
      classic: () => "It's payday! 🎉", chill: () => "Payday. Treat yourself a little.", hype: () => "IT'S PAYDAY! 💰🔥", direct: () => "Payday today.", funny: () => "Payday! Your bank account just woke up. 💰",
    },
  };
  function line(voice, key, d) {
    const set = LINES[key]; if (!set) return "";
    return (set[voice] || set.classic)(Object.assign({ name: "", bot: "Timely", bill: "It", month: "this month" }, d || {}));
  }

  // The look of the color swatches in the studio.
  const SWATCHES = ["#3b82f6", "#38bdf8", "#2dd4bf", "#4ade80", "#a3e635", "#facc15", "#fb923c", "#f87171", "#f472b6", "#a78bfa", "#f8fafc", "#94a3b8", "#334155"];

  const api = { svg, clean, nameOf, holidayOutfit, flavor, line, mix, hue, contrast, lum, hexRgb, okHex, dayMood, dayMoods, DAY_FACE,
    CHARS, CHAR_ORDER, MOODS, MOOD_ORDER, FX_MOODS, HEADS, FACES, EXTRAS, DRINKS, NECK, EYES, CHEEKS, VOICES, VOICE_ORDER, SWATCHES, DEFAULTS, FUN_OFTEN };
  root.TBot = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
