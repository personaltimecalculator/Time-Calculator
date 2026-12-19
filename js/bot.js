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
      face: { x: 32, y: 34.5, s: 1, ex: 8, my: 13.6, ck: 13.5 }, head: { x: 32, y: 20, w: 27 }, ear: { x: 32, y: 37, r: 24.5 }, neck: { x: 32, y: 55.5 }, side: { x: 55, y: 51 } },
    moonie: { name: "Moonie", what: "Night-shift moon", color: "#fde68a", trim: "#fde047", trimName: "Stars",
      face: { x: 32, y: 35, s: 1, ex: 6.5, my: 5, ck: 11 }, head: { x: 32, y: 12.5, w: 28 }, ear: { x: 32, y: 34, r: 22.5 }, neck: { x: 32, y: 54 }, side: { x: 53, y: 51 } },
    bean: { name: "Bean", what: "Coffee cup", color: "#f8fafc", trim: "#c08457", trimName: "Sleeve",
      face: { x: 31.5, y: 31, s: 0.92, ex: 6.6, my: 5, ck: 11 }, head: { x: 31.5, y: 17.5, w: 33 }, ear: { x: 31.5, y: 32, r: 21.5 }, neck: { x: 31.5, y: 45.5 }, side: { x: 9, y: 51 } },
    bolt: { name: "Bolt", what: "Little robot", color: "#5eead4", trim: "#f97316", trimName: "Antenna & bolts",
      face: { x: 32, y: 33, s: 0.92, ex: 6.6, my: 5, ck: 10.5 }, head: { x: 32, y: 13.5, w: 33 }, ear: { x: 32, y: 33, r: 23.5 }, neck: { x: 32, y: 50.5 }, side: { x: 56, y: 51 } },
    mochi: { name: "Mochi", what: "Cat", color: "#f5f5f4", trim: "#f9a8d4", trimName: "Ears & nose",
      face: { x: 32, y: 34, s: 1, ex: 7.2, my: 7.4, ck: 12.5 }, head: { x: 32, y: 16, w: 27 }, ear: { x: 32, y: 35.5, r: 23 }, neck: { x: 32, y: 54.5 }, side: { x: 9, y: 51 } },
  };
  const CHAR_ORDER = ["timely", "penny", "moonie", "bean", "bolt", "mochi"];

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
  };

  /* ---------- moods ---------- */
  const MOODS = {
    happy: "Happy", excited: "Excited", proud: "Proud", love: "Love", cool: "Cool",
    thinking: "Thinking", surprised: "Surprised", worried: "Worried", sleepy: "Sleepy", dizzy: "Dizzy",
  };
  const MOOD_ORDER = ["happy", "excited", "proud", "love", "cool", "thinking", "surprised", "worried", "sleepy", "dizzy"];
  const INK = "#0f172a";
  const star4 = (x, y, r, fill, cls) => `<path${cls ? ` class="${cls}"` : ""} d="M${x} ${y - r}l${r * .32} ${r * .68} ${r * .68} ${r * .32}-${r * .68} ${r * .32}-${r * .32} ${r * .68}-${r * .32}-${r * .68}-${r * .68}-${r * .32} ${r * .68}-${r * .32}z" fill="${fill}"/>`;
  const heart = (x, y, k, fill, cls) => `<path${cls ? ` class="${cls}"` : ""} transform="translate(${x} ${y}) scale(${k})" d="M0 2.6C-4.6-.8-3.2-5 0-2.9 3.2-5 4.6-.8 0 2.6Z" fill="${fill}"/>`;
  const lenses = (ex) => `<g class="t-shades"><path d="M${-ex - 4.4} -6.2h8.8v1q0 4.9-4.4 4.9t-4.4-4.9z M${ex - 4.4} -6.2h8.8v1q0 4.9-4.4 4.9t-4.4-4.9z" fill="${INK}"/>
    <path d="M${-ex + 4.4} -5.6H${ex - 4.4}" stroke="${INK}" stroke-width="1.6"/><path d="M${-ex - 2.6} -4.8l1.6 2.2M${ex - 2.6} -4.8l1.6 2.2" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/></g>`;
  function face(mood, f, opts) {
    const { ex, my, ck } = f;
    const eye = (x) => `<g class="t-eye"><ellipse cx="${x}" cy="-3" rx="2.6" ry="3.4" fill="${INK}"/><circle cx="${x + .9}" cy="-4.2" r=".9" fill="#fff"/></g>`;
    const arcs = (d) => `<path d="M${-ex - 2.8} ${d[0]}q2.8 ${d[1]} 5.6 0M${ex - 2.8} ${d[0]}q2.8 ${d[1]} 5.6 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
    const line = (d, w) => `<path class="t-smile" d="${d}" fill="none" stroke="${INK}" stroke-width="${w || 2.2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const cheeks = (o) => `<g fill="${f.cheek || "#fda4af"}" opacity="${o == null ? .75 : o}"><circle cx="${-ck}" cy="4" r="2.4"/><circle cx="${ck}" cy="4" r="2.4"/></g>`;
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
    return { face: `${ch}${eyes}${mouth}${open}${glasses}`, extra };
  }

  /* ---------- outfits ---------- */
  const HEADS = { "": "None", beanie: "Beanie", cap: "Cap", crown: "Crown", headphones: "Headphones", sleepcap: "Sleep cap" };
  const FACES = { "": "None", glasses: "Glasses", shades: "Sunglasses" };
  const EXTRAS = { "": "None", bowtie: "Bow tie", mug: "Coffee mug" };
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

  /* ---------- the drawing ---------- */
  const DEFAULTS = { char: "timely", name: "", color: "", trim: "", head: "", face: "", extra: "", holiday: true, bday: "", mood: "auto", voice: "classic" };
  function clean(b) {
    const o = Object.assign({}, DEFAULTS, b || {});
    if (!CHARS[o.char]) o.char = "timely";
    if (!(o.head in HEADS)) o.head = "";
    if (!(o.face in FACES)) o.face = "";
    if (!(o.extra in EXTRAS)) o.extra = "";
    if (o.mood !== "auto" && !MOODS[o.mood]) o.mood = "auto";
    if (!VOICES[o.voice]) o.voice = "classic";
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
    const mood = MOODS[opts && opts.mood] ? opts.mood : "happy";
    const hol = opts && opts.noHoliday ? {} : holidayOutfit(o, date);
    const head = o.head || hol.head, extraSlot = o.extra || hol.extra; // what you picked wins over the holiday outfit
    const f = Object.assign({}, ch.face, o.char === "penny" ? { cheek: "#f472b6" } : {});
    const parts = BODY[o.char](c);
    const fc = face(mood, f, o);
    const ft = `translate(${f.x} ${f.y}) scale(${f.s})`;
    const hat = HAT[head] ? `<g class="t-hat" transform="translate(${ch.head.x} ${ch.head.y}) scale(${(ch.head.w / 30).toFixed(3)})">${HAT[head]()}</g>` : "";
    const phones = head === "headphones";
    const extra = EXTRA[extraSlot] ? EXTRA[extraSlot](extraSlot === "bowtie" ? ch.neck : ch.side) : "";
    const fw = hol.fireworks ? burst(9, 10, "#f472b6", "") + burst(56, 12, "#facc15", "t2") + burst(57, 46, "#38bdf8", "t3") : "";
    // With a hat on, the character gets a little smaller so the hat still fits in the box.
    const inner = `${phones ? phonesBack(ch.ear) : ""}${parts.back}${parts.body}<g class="t-face" transform="${ft}">${fc.face}</g>${hat}${phones ? phonesFront(ch.ear) : ""}${extra}<g class="t-mood" transform="${ft}">${fc.extra}</g>`;
    const body = HAT[head] ? `<g transform="translate(4.48 8.96) scale(.86)">${inner}</g>` : inner;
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
    if (voice === "hype") {
      const bad = /past due|overdue|short|late|⚠/i.test(s);
      return lead + pick(["Big news: ", "Okay, listen: ", "Real talk: "], s) + lower1(rest).replace(/\.$/, "!") + (bad ? "" : pick([" 🔥", " 💪", ""], s + "!"));
    }
    if (voice === "funny") return lead + pick(["Breaking news: ", "Fun fact: ", "Plot twist: ", "Not to alarm you, but "], s) + lower1(rest);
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

  const api = { svg, clean, nameOf, holidayOutfit, flavor, line, mix, hue, contrast, lum, hexRgb, okHex,
    CHARS, CHAR_ORDER, MOODS, MOOD_ORDER, HEADS, FACES, EXTRAS, VOICES, VOICE_ORDER, SWATCHES, DEFAULTS };
  root.TBot = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
