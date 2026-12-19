/* Timely • commute weather. Place labels and caches belong to this device's UI state.
   The forecast service receives only rounded points, never account data. */
(function (root) {
  "use strict";
  const T = root.TB || (typeof module !== "undefined" && module.exports ? require("./calc.js") : null);
  const TILES = "https://tile.openstreetmap.org/";
  const CREDIT = '<a class="cm-credit" target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';
  const FIX_MAP = '<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Fix the map</a>';
  const HOUR = 3600e3, WX_TTL = HOUR / 2, RETRY = 5 * 60e3;
  const coord = (p) => p.lat.toFixed(2) + "," + p.lon.toFixed(2);
  const xy = (p) => [p.lon, p.lat];
  const clock = (ms) => { const d = new Date(ms); return T.fmtClock(d.getHours() * 60 + d.getMinutes()); };
  const dayTime = (ms, now) => (T.todayNum(new Date(ms)) === T.todayNum(new Date(now)) ? "" : T.WEEKDAYS[new Date(ms).getDay()] + " ") + clock(ms);
  const icon = (name) => {
    const paths = {
      car: "M4 11l2-6h12l2 6m-16 0h16l1 2v5H3v-5zM5 18v2m14-2v2M6 14h2m8 0h2",
      nav: "M3 10L21 3l-7 18-3-8z",
      home: "M3 10l9-7 9 7v10h-7v-7h-4v7H3z",
      work: "M3 7h18v13H3zM9 7V4h6v3M3 12h18m-9-1v3",
      external: "M5 19L19 5M6 5h13v13",
    };
    return `<svg class="cm-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  function directionsLink(a, b, apple) {
    const start = encodeURIComponent(coord(a)), end = encodeURIComponent(coord(b));
    return apple ? `https://maps.apple.com/?saddr=${start}&daddr=${end}&dirflg=d`
      : `https://www.google.com/maps/dir/?api=1&origin=${start}&destination=${end}&travelmode=driving`;
  }
  async function json(url) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, { credentials: "omit", signal: controller.signal });
      if (!res.ok) throw new Error("Unavailable");
      return await res.json();
    } finally { clearTimeout(timer); }
  }
  function create(env) {
    const { esc, weather, open, close, redraw, store, ui, states } = env;
    let chooseBack = null, viewKey = "", active = null;
    const same = (a, b) => a && b && coord(a) === coord(b);
    const current = () => ui().commute;
    if (typeof document !== "undefined") {
      document.addEventListener("error", (e) => {
        const img = e.target;
        if (!img.matches || !img.matches(".cm-tiles img")) return;
        img.style.visibility = "hidden";
        img.parentNode.classList.add("cm-missing");
      }, true);
    }
    const valid = (job) => active === job && current() === job.trip && env.enabled();
    const stale = (entry, ttl) => !entry || !entry.at || Date.now() - entry.at >= ttl || entry.at > Date.now() + 60e3;
    const pinPos = (m, p) => {
      const [x, y] = m.screen(p);
      return `left:${x / m.w * 100}%;top:${y / m.h * 100}%`;
    };
    function map(m, markers) {
      const tiles = m.tiles.map((tile) => `<img alt="" loading="lazy" referrerpolicy="origin" src="${TILES}${tile.key}.png" style="left:${tile.x / m.w * 100}%;top:${tile.y / m.h * 100}%;width:${(m.tile + 0.5) / m.w * 100}%;height:${(m.tile + 0.5) / m.h * 100}%"/>`).join("");
      return `<div class="cm-map"><div class="cm-tiles">${tiles}</div>${markers}${CREDIT}</div>`;
    }
    function tripMap(pts, labels, reports) {
      const m = T.driveMap(pts);
      const marks = pts.map((p, i) => {
        const a = reports[i], name = labels[i], kind = name.toLowerCase();
        return `<span class="cm-mark ${kind}" style="${pinPos(m, p)}" aria-label="${name}${a ? ", " + a.temp + " degrees" : ""}">${icon(kind)}${a ? `<b>${a.ic} ${a.temp}°</b>` : ""}</span>`;
      }).join("");
      return map(m, marks);
    }
    // One forecast covers both places in either direction. It asks only while the card is on screen
    // (env.live); a reply that lands after you look away is still kept.
    function refresh(trip, force) {
      if (!env.enabled() || (env.live && !env.live())) return;
      if (active && active.trip === trip) return;
      if (!force && ((!trip.wxFail && !stale(trip.wx, WX_TTL)) || (trip.fail && Date.now() - trip.fail < RETRY))) return;
      const job = { trip };
      active = job;
      const locs = [trip.home, trip.work], id = locs.map(coord).join("|");
      // Run after the card is rendered. Changing or removing the places drops the old response.
      Promise.resolve().then(async () => {
        if (!valid(job)) return;
        if (trip.wx && trip.wx.id !== id) delete trip.wx;
        let failed = false;
        try {
          const lat = locs.map((p) => p.lat).join(","), lon = locs.map((p) => p.lon).join(",");
          const data = await json(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,weather_code&temperature_unit=fahrenheit&timeformat=unixtime&timezone=GMT&past_days=1&forecast_days=8`);
          if (!valid(job)) return;
          if (!Array.isArray(data) || data.length !== locs.length || data.some((x) => !x.hourly || !Array.isArray(x.hourly.time))) throw new Error("No weather");
          trip.wx = { at: Date.now(), id, hourly: data.map((x) => x.hourly) };
          delete trip.wxFail;
        } catch (_) {
          if (!valid(job)) return;
          failed = true; trip.wxFail = true;
        }
        trip.fail = failed ? Date.now() : 0;
        active = null; store(); redraw();
      }).finally(() => { if (active === job) active = null; });
    }
    function view(shift, now) {
      const trip = current();
      const k = shift ? shift.start + ":" + (now >= shift.start) : "off";
      if (viewKey !== k) { viewKey = k; chooseBack = null; }
      const back = chooseBack == null ? !!(shift && now >= shift.start) : chooseBack;
      const a = back ? trip.work : trip.home, b = back ? trip.home : trip.work;
      const names = back ? ["Work", "Home"] : ["Home", "Work"];
      const both = trip.wx && trip.wx.hourly.length === 2 ? trip.wx.hourly : [];
      const hourly = back ? [both[1], both[0]] : both;
      function at(i, ms) {
        const x = T.driveHour(hourly[i], ms);
        if (!x) return null;
        const h = new Date(ms).getHours(), [ic, word] = weather(x.code, h < 6 || h >= 18);
        return { ic, word, temp: x.temp, rain: x.rain };
      }
      const reports = [at(0, now), at(1, now)];
      return { trip, back, a, b, names, reports, at };
    }
    function traffic(a, b) {
      const apple = typeof navigator !== "undefined" && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
      const link = (ios) => `<a href="${esc(directionsLink(a, b, ios))}" target="_blank" rel="noopener noreferrer">${ios ? "Apple" : "Google"} Maps ${icon("external")}</a>`;
      return `<div class="cm-traffic"><strong>Directions &amp; live traffic</strong><p>Open Maps for the drive time, delays and turn-by-turn directions. Both pins are approximate, so check them before you go.</p><div>${link(apple)}${link(!apple)}</div></div>`;
    }
    function card(shift, now) {
      const { trip, back, a, b, names, reports, at } = view(shift, now);
      refresh(trip, false);
      const busy = !!(active && active.trip === trip);
      const toggle = (key, label, on) => `<button type="button" data-drive="${key}" aria-pressed="${on}">${label}</button>`;
      const stations = names.map((label, i) => {
        const x = reports[i];
        return `<div><b>${label}</b><small>Now</small>${x ? `<strong>${x.ic} ${x.temp}°</strong><small>${esc(x.word)}</small>${x.rain >= 20 ? `<small class="cm-rain">${x.rain}% precip.</small>` : ""}` : `<strong>—</strong>`}</div>`;
      }).join("");
      const work = back ? 0 : 1;
      const edge = (label, ms) => { const x = at(work, ms); return x ? `<span>${label} ${dayTime(ms, now)} · ${x.ic} ${x.temp}°${x.rain >= 20 ? " (" + x.rain + "%)" : ""}</span>` : ""; };
      const shiftLine = shift && [now < shift.start && edge("Start", shift.start), edge("Off", shift.end)].filter(Boolean).join("");
      const status = [];
      if (trip.wxFail) status.push(trip.wx ? "Saved forecast. Couldn’t update weather." : "Forecast unavailable.");
      if (busy) status.push(trip.wx ? "Updating weather…" : "Loading weather…");
      else if (!trip.wxFail && reports.some((x) => !x)) status.push("Some hours are outside the forecast.");
      return `<div class="card td-card cm" data-td="weather">
        <div class="td-h"><h2>${icon("car")} Commute forecast</h2><button type="button" class="td-link" data-drive="setup">Edit</button></div>
        <div class="cm-seg">${toggle("out", "To work", !back)}${toggle("back", "To home", back)}</div>
        <div class="cm-places">${a.place === b.place ? esc(a.place) + " · " + names[0] + " → " + names[1] : esc(a.place) + " → " + esc(b.place)}</div>
        ${tripMap([xy(a), xy(b)], names, reports)}
        <div class="cm-forecasts">${stations}</div>
        ${shiftLine ? `<p class="cm-shift"><b>At work</b>${shiftLine}</p>` : ""}
        ${status.length ? `<p role="status" class="td-sub">${status.join(" ")}</p>` : ""}
        <div class="cm-tools"><button class="cm-text" type="button" data-drive="refresh" ${busy ? "disabled" : ""}>${trip.fail ? "Retry" : "Refresh"}</button></div>
        ${traffic(a, b)}
        <div class="cm-source"><a target="_blank" rel="noopener" href="https://open-meteo.com/">Open-Meteo</a>${trip.wx ? " · Updated " + dayTime(trip.wx.at, now) : ""}<br>${FIX_MAP}</div>
      </div>`;
    }
    // Both places are drafts until Save. Searches never silently pick a namesake.
    function setup() {
      const old = current() || {}, draft = { home: old.home, work: old.work };
      const saved = ui().wx;
      const section = (id, label) => `<section class="cm-place" data-end="${id}">
        <label class="field"><span>${icon(id)} ${label} Location</span>
        <input id="cm-${id}" type="text" value="${esc(draft[id] ? draft[id].place : "")}" placeholder="City, ZIP or coordinates" maxlength="90" autocomplete="off" /></label>
        <div class="cm-tools"><button type="button" data-use="find" class="btn small">Find</button><button type="button" data-use="gps" class="cm-text">Use my location</button>${saved ? '<button type="button" class="cm-text" data-use="saved">Saved city</button>' : ""}</div>
        <div class="cm-result" aria-live="polite"></div></section>`;
      const hide = () => {
        active = null; delete ui().commute; delete ui().wxData; delete ui().wx;
        env.hide();
      };
      const actions = [{ label: "Save trip", act: save }, { label: "Cancel", cls: "ghost", act: close }];
      if (old.home) actions.push({ label: "Turn off", cls: "ghost", act: hide });
      open("Your commute", `<div class="cm" id="cm-setup"><p class="td-sub">Choose two nearby points. Use a city or ZIP, then tap the map to move a pin. Avoid full addresses.</p>
        ${section("home", "Home")}${section("work", "Work")}
        <p class="cm-privacy">Labels stay on this phone. Open-Meteo gets searches and rounded points. OpenStreetMap serves the map area. Maps gets them only when you open it.</p>
        <p class="wiz-err" role="alert" id="cm-error"></p></div>`, actions);
      const panel = document.getElementById("cm-setup"), error = panel.querySelector("#cm-error");
      const rows = {}, revisions = { home: 0, work: 0 };
      const alive = () => document.getElementById("cm-setup") === panel && env.isOpen();
      function select(id, p, name, show) {
        const row = rows[id], result = row.querySelector(".cm-result");
        revisions[id]++;
        if (!p) { result.textContent = "Choose a different point."; return; }
        draft[id] = { lat: p.lat, lon: p.lon, place: name.slice(0, 65) };
        row.querySelector("input").value = draft[id].place;
        error.textContent = "";
        result.innerHTML = `<div class="cm-chosen">✓ ${coord(p)} <button type="button" class="cm-text" data-use="map">${show ? "Done" : "Adjust pin"}</button></div>`;
        if (!show) return;
        const m = T.driveMap([xy(p)], xy(p), 11);
        result.insertAdjacentHTML("beforeend", map(m, `<span class="cm-mark ${id}" style="left:50%;top:50%">${icon(id)}</span>`) +
          '<div class="cm-move"><small>Tap to move</small><button type="button" aria-label="Move west" data-move="-1,0">←</button><button type="button" aria-label="Move north" data-move="0,1">↑</button><button type="button" aria-label="Move south" data-move="0,-1">↓</button><button type="button" aria-label="Move east" data-move="1,0">→</button></div>');
        const area = result.querySelector(".cm-map");
        area.addEventListener("click", (e) => {
          if (e.target.closest("a")) return;
          const rect = area.getBoundingClientRect(), c = m.geo((e.clientX - rect.left) * m.w / rect.width, (e.clientY - rect.top) * m.h / rect.height);
          select(id, T.drivePoint(c[1], c[0]), name, true);
        });
        result.querySelectorAll("[data-move]").forEach((el) => el.addEventListener("click", () => {
          const [x, y] = el.dataset.move.split(",").map(Number);
          select(id, T.drivePoint(p.lat + y / 100, p.lon + x / 100), name, true);
        }));
      }
      async function find(id, gps) {
        const row = rows[id], result = row.querySelector(".cm-result"), text = row.querySelector("input").value.trim();
        const rev = ++revisions[id], fresh = () => alive() && rev === revisions[id];
        delete draft[id];
        if (gps) {
          if (!navigator.geolocation) { result.textContent = "Location isn’t available. Try a ZIP."; return; }
          result.textContent = "Finding your approximate location…";
          navigator.geolocation.getCurrentPosition((pos) => {
            if (fresh()) select(id, T.drivePoint(pos.coords.latitude, pos.coords.longitude), "Near " + id, true);
          }, () => { if (fresh()) result.textContent = "Location wasn’t shared. Try a city or ZIP."; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
          return;
        }
        const coords = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(text);
        if (coords) {
          select(id, T.drivePoint(+coords[1], +coords[2]), "Near " + id, true); return;
        }
        const bits = text.split(",").map((s) => s.trim());
        if (bits[0].length < 2 || bits.length > 2 || (/\d/.test(text) && !/^\d{5}$/.test(bits[0]))) {
          result.textContent = "Use a city, ZIP or latitude, longitude."; return;
        }
        const region = String(states[(bits[1] || "").toUpperCase()] || bits[1] || "").toLowerCase();
        result.textContent = "Finding places…";
        try {
          const matches = await json("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(bits[0]) + "&count=10&language=en&format=json");
          if (!fresh()) return;
          const list = (matches.results || []).filter((p) => (!region || [p.admin1, p.country, p.country_code].some((s) => s && s.toLowerCase() === region)) && T.drivePoint(p.latitude, p.longitude));
          if (!list.length) { result.textContent = "No match. Try a nearby city, ZIP or coordinates."; return; }
          const pick = (p) => {
            const state = Object.keys(states).find((k) => states[k] === p.admin1);
            select(id, T.drivePoint(p.latitude, p.longitude), [p.name, state || p.admin1 || p.country_code].filter(Boolean).join(", "), true);
          };
          if (list.length === 1) { pick(list[0]); return; }
          result.textContent = "Choose a match";
          list.slice(0, 6).forEach((p) => {
            const b = document.createElement("button");
            b.type = "button"; b.className = "cm-match"; b.textContent = [p.name, p.admin1, p.country_code].filter(Boolean).join(", ");
            b.addEventListener("click", () => pick(p));
            result.appendChild(b);
          });
        } catch (_) { if (fresh()) result.textContent = "Search unavailable. Try again or enter coordinates."; }
      }
      panel.querySelectorAll("[data-end]").forEach((row) => {
        const id = row.dataset.end; rows[id] = row;
        const field = row.querySelector("input");
        field.addEventListener("input", () => { revisions[id]++; delete draft[id]; error.textContent = ""; row.querySelector(".cm-result").textContent = ""; });
        field.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); find(id); } });
        row.addEventListener("click", (e) => {
          const b = e.target.closest("[data-use]"); if (!b) return;
          const use = b.dataset.use;
          if (use === "map") select(id, draft[id], draft[id].place, !row.querySelector(".cm-map"));
          else if (use === "saved") select(id, T.drivePoint(saved.lat, saved.lon), saved.place || "Saved city", true);
          else find(id, use === "gps");
        });
        if (draft[id]) select(id, draft[id], draft[id].place, false);
      });
      async function save() {
        for (const id of ["home", "work"]) {
          if (!draft[id]) await find(id);
          if (!alive()) return;
          if (!draft[id]) { error.textContent = "Choose a " + id + " location first."; rows[id].scrollIntoView({ block: "nearest" }); return; }
        }
        if (!draft.home || !draft.work) return;
        if (same(draft.home, draft.work)) { error.textContent = "The pins overlap. Move one pin a little farther away."; return; }
        active = null; viewKey = "";
        const reuse = same(draft.home, old.home) && same(draft.work, old.work);
        ui().commute = Object.assign(reuse ? old : {}, draft);
        if (!store()) { if (!reuse) { if (old.home) ui().commute = old; else delete ui().commute; } error.textContent = "Couldn’t save to this phone. Check available storage."; return; }
        close(); redraw();
      }
    }
    function start() {
      return `<div class="card td-card cm cm-start" data-td="weather"><div class="td-h"><h2>${icon("car")} Commute forecast</h2></div>
        <div class="cm-pair"><span>${icon("home")} Home</span><i></i>${icon("nav")}<i></i><span>${icon("work")} Work</span></div>
        <p class="td-sub">See the weather now at home and at work, plus at work when your shift starts and ends.</p>
        <div class="cm-tools"><button type="button" class="btn small" data-drive="setup">Set locations</button><button class="cm-text" type="button" data-wx="setup">Shift weather only</button></div></div>`;
    }
    function action(key, shift, now) {
      if (key === "setup") { setup(); return; }
      if (!current()) return;
      const v = view(shift, now);
      if (key === "refresh") refresh(v.trip, true);
      if ((key === "out" || key === "back") && (key === "back") !== v.back) chooseBack = key === "back";
      redraw();
    }
    return { start, setup, card, action };
  }
  const api = { create, directionsLink };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TBCommute = api;
})(typeof self !== "undefined" ? self : globalThis);
