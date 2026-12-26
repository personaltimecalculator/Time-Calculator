/* TimeBank page logic: reads inputs, saves on this device, and shows results from calc.js. */
(function () {
  "use strict";
  const T = window.TB;
  const $ = (id) => document.getElementById(id);
  const qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const qs = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEY_S = "timebank-settings-v6", KEY_D = "timebank-days-v6", KEY_U = "timebank-ui-v6";
  // Line icons drawn to match the tab bar (one style everywhere). Parts with class "a" take the accent color.
  const ICONS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path class="a" d="M16 16l4.5 4.5"/>',
    split: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12"/><path class="a" d="M12 12l6.3 5.7M12 12l-6.3 5.7"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path class="a" d="M10 20.5a2 2 0 0 0 4 0"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path class="a" d="M8 14h3M8 17h6"/>',
    calplus: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path class="a" d="M12 12.5v5M9.5 15h5"/>',
    calstar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path class="a" d="M12 12.4l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.4 1.6"/><path class="a" d="M9.5 3h5M12 3v3"/>',
    trend: '<path d="M4 19.5h16"/><path class="a" d="M5 15l4.5-4.5 3.5 3L19 7.5M14.5 7.5H19V12"/>',
    cash: '<rect x="2.5" y="6.5" width="19" height="11" rx="2.5"/><circle class="a" cx="12" cy="12" r="2.6"/><path d="M6.2 9.6v4.8M17.8 9.6v4.8"/>',
    receipt: '<path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9 8h6M9 11.5h6"/><path class="a" d="M9 15h3"/>',
    landmark: '<path d="M3.5 9.5 12 4.5l8.5 5z"/><path d="M6 11.5v6M10 11.5v6M14 11.5v6M18 11.5v6"/><path class="a" d="M3.5 20.5h17"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2-.9 2-1.9 0-1.4-1.1-1.6-1.1-2.8 0-1 .8-1.8 1.8-1.8h2.4a3.4 3.4 0 0 0 3.4-3.4c0-4.1-3.8-7.1-8.5-7.1z"/><g class="a dot"><circle cx="7.6" cy="11.2" r="1.3"/><circle cx="10.2" cy="7.6" r="1.3"/><circle cx="14.6" cy="7.6" r="1.3"/></g>',
    chat: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-8.5L6 19.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z"/><path class="a" d="M8 9.5h8M8 12.5h5"/>',
    react: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-8.5L6 19.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z"/><path class="a" d="M12 13.6c-2.2-1.4-3.4-2.7-3.4-4.1a1.7 1.7 0 0 1 3.4-.5 1.7 1.7 0 0 1 3.4.5c0 1.4-1.2 2.7-3.4 4.1z"/>',
    plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path class="a" d="M12 8v8M8 12h8"/>',
    leave: '<path d="M13.5 4.5H7.5A1.5 1.5 0 0 0 6 6v12a1.5 1.5 0 0 0 1.5 1.5h6"/><path class="a" d="M10.5 12h9.5M16.5 8.5 20 12l-3.5 3.5"/>',
    hourglass: '<path d="M7 3.5h10M7 20.5h10"/><path d="M8 3.5c0 4 4 5 4 8.5s-4 4.5-4 8.5M16 3.5c0 4-4 5-4 8.5s4 4.5 4 8.5"/><path class="a" d="M10 18.5h4"/>',
    coins: '<ellipse cx="9.5" cy="7" rx="5.5" ry="2.5"/><path d="M4 7v4c0 1.4 2.5 2.5 5.5 2.5S15 12.4 15 11V7"/><path class="a" d="M9.5 15.5V17c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4c0-1.4-2.5-2.5-5.5-2.5"/>',
    shield: '<path d="M12 3.5l7 2.6v5.4c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6.1z"/><path class="a" d="M9 12l2.2 2.2L15.2 10"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path class="a" d="M10.5 18.5h3"/>',
    sparkle: '<path class="a" d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 15.5v4M16.5 17.5h4"/>',
    moon: '<path d="M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.6 7.6 0 1 0 10.1 10.1z"/><path class="a" d="M16.5 4v3M15 5.5h3"/>',
    sun: '<circle class="a" cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    done: '<circle cx="12" cy="12" r="8.5"/><path class="a" d="M8 12.3l2.7 2.7L16.2 9.5"/>',
    couch: '<path d="M5.5 11V8.5A2.5 2.5 0 0 1 8 6h8a2.5 2.5 0 0 1 2.5 2.5V11"/><path d="M3.5 12.5a1.5 1.5 0 0 1 3 0v1.5h11v-1.5a1.5 1.5 0 0 1 3 0V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17z"/><path class="a" d="M6 18.5V20M18 18.5V20"/>',
    work: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5"/><path class="a" d="M3.5 12.5h17M11 12.5v2h2v-2"/>',
    card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 9.5h19"/><path class="a" d="M6 14.5h4"/>',
    swap: '<path d="M4 8.5h13.5M14 5l3.5 3.5L14 12"/><path class="a" d="M20 15.5H6.5M10 12l-3.5 3.5L10 19"/>',
    ticket: '<path d="M3.5 8.5v-2A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5v2a2.5 2.5 0 0 0 0 5v2A1.5 1.5 0 0 1 19 17H5a1.5 1.5 0 0 1-1.5-1.5v-2a2.5 2.5 0 0 0 0-5z"/><path class="a" d="M14 7v1.5M14 10.5v1.5M14 14v1.5"/>',
    wrench: '<path d="M15 4.5a4.5 4.5 0 0 0-4.3 5.8l-6.2 6.2a2 2 0 0 0 2.9 2.9l6.2-6.2A4.5 4.5 0 0 0 19.5 9l-2.7 2.7-2.9-.6-.6-2.9z"/><circle class="a dot" cx="6" cy="18" r=".9"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h7"/><g class="a dot"><circle cx="4.8" cy="6.5" r="1.2"/><circle cx="4.8" cy="12" r="1.2"/><circle cx="4.8" cy="17.5" r="1.2"/></g>',
    bot: '<rect x="4.5" y="7" width="15" height="12.5" rx="4"/><path d="M12 7V4.3"/><circle class="a dot" cx="12" cy="3.6" r="1.3"/><g class="dot"><circle cx="9.4" cy="12.6" r="1.1"/><circle cx="14.6" cy="12.6" r="1.1"/></g><path d="M9.8 15.8q2.2 1.5 4.4 0"/>',
    chart: '<path d="M4 20.5h16"/><path d="M6.5 20.5V13M11 20.5V8.5"/><path class="a" d="M15.5 20.5v-9M20 20.5V5"/>',
    jar: '<path d="M8 3.5h8M8.5 3.5v2.2C6 6.6 5 8.3 5 10.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-7.5c0-2.2-1-3.9-3.5-4.8V3.5"/><path class="a" d="M5 13.5c2.3-1.2 4.7 1.2 7 0s4.7 1.2 7 0"/>',
    flame: '<path d="M12 3.5c.5 3.2 4.8 5.2 4.8 10a4.8 4.8 0 0 1-9.6 0c0-2.4 1.3-3.9 2.4-5 .2 1.8 1 2.8 2.1 3.3-.4-2.9-.4-5.4.3-8.3z"/><path class="a" d="M12 20.5a2.2 2.2 0 0 1-2.2-2.2c0-1.6 1.3-2.2 2.2-3.6.9 1.4 2.2 2 2.2 3.6a2.2 2.2 0 0 1-2.2 2.2z"/>',
    medal: '<path d="M8 3.5l2.6 5.2M16 3.5l-2.6 5.2"/><circle cx="12" cy="14.5" r="5.5"/><path class="a" d="M12 11.6l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>',
    trophy: '<path d="M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6.5h-3c0 3 1.5 4.5 3.4 4.7M16.5 6.5h3c0 3-1.5 4.5-3.4 4.7M12 14v3"/><path class="a" d="M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle class="a dot" cx="12" cy="12" r="1.6"/>',
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.9-3.3 3.3-4.8 6-4.8s5.1 1.5 6 4.8"/><path class="a" d="M15.5 5.6a3.1 3.1 0 0 1 0 5.8M17.5 14.9c1.6.6 2.8 2 3.4 4.6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path class="a" d="M12 14.5v2.5"/>',
    check: '<path class="a" d="M5 12.5l4.2 4.2L19 7"/>',
    cake: '<path d="M5 20.5v-6.2a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6.2"/><path d="M3.5 20.5h17"/><path d="M5 16c1.2 0 1.2.9 2.3.9s1.2-.9 2.4-.9 1.2.9 2.3.9 1.2-.9 2.3-.9 1.2.9 2.4.9 1.1-.9 2.3-.9"/><path class="a" d="M12 12.3V9.2"/><path class="a" d="M12 7.2c-.95-.8-.95-1.9 0-3.1.95 1.2.95 2.3 0 3.1z"/>',
    gift: '<rect x="4" y="9" width="16" height="11.5" rx="2"/><path d="M3 9h18M12 9v11.5"/><path class="a" d="M12 9c-1-3.5-5-4.2-5-1.6C7 9 12 9 12 9zm0 0c1-3.5 5-4.2 5-1.6C17 9 12 9 12 9z"/>',
    pencil: '<path d="M15.5 4.5l4 4L9 19H5v-4z"/><path class="a" d="M13 7l4 4"/>',
    grip: '<g class="dot"><circle cx="9" cy="6.5" r="1.3"/><circle cx="15" cy="6.5" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="17.5" r="1.3"/><circle cx="15" cy="17.5" r="1.3"/></g>',
    up: '<path class="a" d="M6.5 14.5 12 9l5.5 5.5"/>',
    down: '<path class="a" d="M6.5 9.5 12 15l5.5-5.5"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle class="a" cx="12" cy="12" r="2.8"/>',
    eyeoff: '<path d="M4 4l16 16"/><path d="M9.9 6c.7-.3 1.4-.5 2.1-.5 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.6 7.7A16 16 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.2-1.1"/>',
    speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="a" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    vibrate: '<rect x="8" y="4" width="8" height="16" rx="2"/><path class="a" d="M4.5 8.5v7M19.5 8.5v7M2 10.5v3M22 10.5v3"/>',
    wave: '<path d="M8 13.5V6.8a1.4 1.4 0 0 1 2.8 0V12M10.8 11V5.4a1.4 1.4 0 0 1 2.8 0V11M13.6 11V6.4a1.4 1.4 0 0 1 2.8 0v6.3M8 13.5l-1.6-1.8a1.4 1.4 0 0 0-2.1 1.8l3 4c1.4 1.9 3 3 5.4 3 3.4 0 3.7-2.6 3.7-5.4v-2.4"/><path class="a" d="M17.5 4.5c1.4.6 2.4 1.8 2.8 3.2"/>',
    font: '<path d="M4 19.5 9.5 5h1L16 19.5M6.2 14h7.6"/><path class="a" d="M18.5 19.5v-6.5M16 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0"/>',
    filter: '<path d="M3.5 5h17l-6.5 7.6v5.6l-4 2.3v-7.9z"/><path class="a" d="M7.6 8.4h8.8"/>',
    sort: '<path d="M7.5 19.5v-15M4.2 7.8 7.5 4.5l3.3 3.3"/><path class="a" d="M16.5 4.5v15M13.2 16.2l3.3 3.3 3.3-3.3"/>',
    pause: '<circle cx="12" cy="12" r="8.5"/><path class="a" d="M10 8.8v6.4M14 8.8v6.4"/>',
    play: '<circle cx="12" cy="12" r="8.5"/><path class="a" d="M10.2 8.6v6.8l5.4-3.4z"/>',
    tabs: '<rect x="3.5" y="14" width="17" height="6.5" rx="2.5"/><path d="M4 9.5h16M4 5.5h10"/><g class="a dot"><circle cx="8" cy="17.2" r="1.1"/><circle cx="12" cy="17.2" r="1.1"/><circle cx="16" cy="17.2" r="1.1"/></g>',
    // The kinds of bills (drawn white on their colored square; calc.js BILL_ICONS names them in "s"), notifications and heads-ups.
    cloud: '<path d="M7 17.8h10a3.75 3.75 0 0 0 .4-7.48A5.5 5.5 0 0 0 6.8 10.3 3.75 3.75 0 0 0 7 17.8z"/>',
    car: '<path d="M5.6 10.5 7 6.6A2 2 0 0 1 8.9 5.2h6.2A2 2 0 0 1 17 6.6l1.4 3.9"/><rect x="3.5" y="10.5" width="17" height="6.5" rx="2.2"/><path d="M6.2 17v1.6a1 1 0 0 0 1 1h1.1a1 1 0 0 0 1-1V17M14.7 17v1.6a1 1 0 0 0 1 1h1.1a1 1 0 0 0 1-1V17"/><g class="a dot"><circle cx="7.4" cy="13.7" r="1.2"/><circle cx="16.6" cy="13.7" r="1.2"/></g>',
    carins: '<path d="M3.9 13.6l.9-2.6a1.6 1.6 0 0 1 1.5-1.1h4.5a1.6 1.6 0 0 1 1.5 1.1l.9 2.6"/><rect x="2.5" y="13.6" width="12.6" height="4.8" rx="1.7"/><path d="M4.6 18.4v1.4M13 18.4v1.4"/><g class="dot"><circle cx="5.3" cy="16" r=".9"/><circle cx="12.3" cy="16" r=".9"/></g><path class="a" d="M18.2 3.3l3.3 1.3v2.9c0 2.2-1.4 3.9-3.3 4.6-1.9-.7-3.3-2.4-3.3-4.6V4.6z"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.8 9.3V19a1.5 1.5 0 0 0 1.5 1.5h9.4a1.5 1.5 0 0 0 1.5-1.5V9.3"/><path class="a" d="M10 20.5v-4.6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4.6"/>',
    wifi: '<path d="M3.9 9.1a11.5 11.5 0 0 1 16.2 0"/><path d="M6.7 11.9a7.5 7.5 0 0 1 10.6 0"/><path class="a" d="M9.5 14.7a3.5 3.5 0 0 1 5 0"/><circle class="dot" cx="12" cy="17.6" r="1.3"/>',
    bulb: '<path d="M9.2 14.2c-1.6-1.1-2.7-2.9-2.7-5A5.5 5.5 0 0 1 17.5 9.2c0 2.1-1.1 3.9-2.7 5V16H9.2z"/><path d="M9.5 18.5h5M10.5 20.6h3"/><path class="a" d="M10.6 9.4 12 11l1.4-1.6M12 11v2.6"/>',
    drop: '<path d="M12 3.5C9.4 7 6.5 10.2 6.5 14a5.5 5.5 0 0 0 11 0c0-3.8-2.9-7-5.5-10.5z"/><path class="a" d="M9.4 14.4a2.8 2.8 0 0 0 2.5 2.6"/>',
    trash: '<path d="M4.5 7h15"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.8 11.6a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7"/><path class="a" d="M10.2 10.8v5.6M13.8 10.8v5.6"/>',
    fuel: '<path d="M4.5 20.5v-15A1.5 1.5 0 0 1 6 4h6.5A1.5 1.5 0 0 1 14 5.5v15"/><path d="M3 20.5h12.5"/><path d="M14 9h1.6a1.4 1.4 0 0 1 1.4 1.4v5.1a1.5 1.5 0 0 0 3 0V8.2L17.8 6"/><rect class="a" x="7" y="7" width="4.5" height="3.6" rx=".8"/>',
    cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6V16c1.5 1.4 3.5 2.2 5.5 2.2s4-.8 5.5-2.2v-4.4"/><path class="a" d="M21.5 9.5V15"/>',
    bag: '<path d="M9.6 7.9 8.2 4.5h7.6l-1.4 3.4"/><path d="M9.6 7.9C6.3 9.8 4.5 12.9 4.5 15.7c0 2.8 2 4.8 4.8 4.8h5.4c2.8 0 4.8-2 4.8-4.8 0-2.8-1.8-5.9-5.1-7.8z"/><path d="M9.6 7.9h4.8"/><path class="a" d="M14 12.4c-.4-.6-1.1-.9-1.9-.9-1.1 0-1.9.6-1.9 1.4 0 1.9 3.9 1 3.9 3 0 .9-.9 1.5-2 1.5-.9 0-1.6-.4-2-1M12.1 10.2v1.2M12.1 17.4v1.2"/>',
    heart: '<path d="M12 20.2C7 17 3.8 13.6 3.8 9.8A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.2 2.2c0 3.8-3.2 7.2-8.2 10.4z"/><path class="a" d="M6.5 12.5h3l1.4-2.4 2.3 4.6 1.4-2.2h3"/>',
    gym: '<rect x="5" y="7" width="3.2" height="10" rx="1.2"/><rect x="15.8" y="7" width="3.2" height="10" rx="1.2"/><path d="M3 10v4M21 10v4"/><path class="a" d="M8.2 12h7.6"/>',
    bear: '<circle cx="12" cy="13.2" r="6.3"/><path d="M6.47 10.19a2.4 2.4 0 1 1 2.62-2.58M14.91 7.61a2.4 2.4 0 1 1 2.62 2.58"/><g class="dot"><circle cx="9.7" cy="12" r="1"/><circle cx="14.3" cy="12" r="1"/></g><ellipse class="a" cx="12" cy="15.6" rx="2.6" ry="2"/><circle class="a dot" cx="12" cy="15" r=".7"/>',
    paw: '<path d="M7.6 16.6c0-2.6 2.1-4.9 4.4-4.9s4.4 2.3 4.4 4.9c0 1.6-1.2 2.6-2.5 2.6-.8 0-1.3-.4-1.9-.4s-1.1.4-1.9.4c-1.3 0-2.5-1-2.5-2.6z"/><g class="a"><ellipse cx="5.4" cy="11" rx="1.6" ry="2.1" transform="rotate(-18 5.4 11)"/><ellipse cx="9.3" cy="7" rx="1.7" ry="2.2" transform="rotate(-6 9.3 7)"/><ellipse cx="14.7" cy="7" rx="1.7" ry="2.2" transform="rotate(6 14.7 7)"/><ellipse cx="18.6" cy="11" rx="1.6" ry="2.1" transform="rotate(18 18.6 11)"/></g>',
    cart: '<path d="M2.5 4h2.3l2.1 10.6a1.6 1.6 0 0 0 1.6 1.3h8.6a1.6 1.6 0 0 0 1.6-1.2L20.5 7.5H5.4"/><g class="a"><circle cx="9.3" cy="19.4" r="1.3"/><circle cx="17" cy="19.4" r="1.3"/></g>',
    repeat: '<path d="M17 3.5l3 3-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12"/><path class="a" d="M7 20.5l-3-3 3-3"/><path class="a" d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
    box: '<path d="M3.5 7.6 12 3.5l8.5 4.1v8.8L12 20.5l-8.5-4.1z"/><path d="M3.5 7.6 12 11.7l8.5-4.1M12 11.7v8.8"/><path class="a" d="M7.75 5.55l8.5 4.1v3.2"/>',
    piggy: '<path d="M4.5 12.5c0-3.4 3.3-5.9 7.6-5.9 1.3 0 2.6.2 3.7.7l2.7-1.6v3.1c.9.8 1.6 1.7 1.9 2.7h1.1v3.4h-1.4c-.5.9-1.2 1.6-2 2.2v2.4h-2.6v-1.4c-1 .3-2.1.4-3.4.4s-2.4-.1-3.4-.4v1.4H6.1v-2.6C4.9 16 4.5 14.3 4.5 12.5z"/><path d="M4.6 11.6c-1.2-.1-1.9-.8-1.9-1.7"/><path class="a" d="M10.3 9.3h3.4"/><circle class="dot" cx="16.6" cy="10.8" r=".9"/>',
    alarm: '<circle cx="12" cy="13" r="7"/><path class="a" d="M12 9.5V13l2.4 1.6"/><path d="M3.6 6.4l2.9-2.9M20.4 6.4l-2.9-2.9M7.2 19.4 6 21M16.8 19.4 18 21"/>',
    mega: '<path d="M4 10.2v3.6a1 1 0 0 0 1 1h2l7.5 4.2V5L7 9.2H5a1 1 0 0 0-1 1z"/><path d="M7 14.8l1.2 4.7h2.4l-1-4"/><path class="a" d="M17.5 9.5a3.5 3.5 0 0 1 0 5M19.8 7.2a6.8 6.8 0 0 1 0 9.6"/>',
    alert: '<path d="M10.3 5.2a2 2 0 0 1 3.4 0l7.4 12.8a2 2 0 0 1-1.7 3H4.6a2 2 0 0 1-1.7-3z"/><path class="a" d="M12 10v4.2"/><circle class="a dot" cx="12" cy="17.2" r="1.1"/>',
    note: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/><path class="a" d="M8.5 12.5h7M8.5 16h4.5"/>',
    history: '<path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.8V9h4.2"/><path class="a" d="M12 8.3V12l2.6 1.6"/>',
    camera: '<path d="M4.5 8h2.6l1.5-2.5h6.8L16.9 8h2.6A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-9A1.5 1.5 0 0 1 4.5 8z"/><circle class="a" cx="12" cy="13.6" r="3.4"/>',
    arrow: '<path class="a" d="M4.5 12h14M13.5 7l5 5-5 5"/>',
    // 12.12: holidays and calendar subjects.
    tree: '<path d="M12 3 7.4 9h2.5L5.8 14.5H9L5 20h14l-4-5.5h3.2L14.1 9h2.5z"/><path d="M12 20v1.5"/><g class="a dot"><circle cx="10.6" cy="12" r="1"/><circle cx="13.8" cy="16.6" r="1"/><circle cx="9.6" cy="17.6" r=".9"/></g>',
    pumpkin: '<path d="M12 7.6c-4.8 0-8 2.6-8 6.4s3.2 6.5 8 6.5 8-2.7 8-6.5-3.2-6.4-8-6.4z"/><path d="M12 7.7c-1.9 1.6-2.6 3.9-2.6 6.3s.7 4.8 2.6 6.4M12 7.7c1.9 1.6 2.6 3.9 2.6 6.3s-.7 4.8-2.6 6.4"/><path class="a" d="M12 7.6c0-1.7.7-3 2.1-4"/>',
    flag: '<path d="M5.5 21V3.8"/><path d="M5.5 4.6c2.2-1.3 4.3-1.3 6.5 0s4.3 1.3 6.5 0v8.6c-2.2 1.3-4.3 1.3-6.5 0s-4.3-1.3-6.5 0"/><path class="a" d="M5.5 8.9c2.2-1.3 4.3-1.3 6.5 0s4.3 1.3 6.5 0"/>',
    clover: '<path d="M12 12c-2.6-1.6-4.2-3.1-4.2-5a2.1 2.1 0 0 1 4.2-.4 2.1 2.1 0 0 1 4.2.4c0 1.9-1.6 3.4-4.2 5z"/><path d="M12 12c-2.6-1.6-4.2-3.1-4.2-5a2.1 2.1 0 0 1 4.2-.4 2.1 2.1 0 0 1 4.2.4c0 1.9-1.6 3.4-4.2 5z" transform="rotate(120 12 12)"/><path d="M12 12c-2.6-1.6-4.2-3.1-4.2-5a2.1 2.1 0 0 1 4.2-.4 2.1 2.1 0 0 1 4.2.4c0 1.9-1.6 3.4-4.2 5z" transform="rotate(240 12 12)"/><path class="a" d="M12 12.2c.1 3.3 1 6 2.7 8.3"/>',
    egg: '<path d="M12 3.5c-3.4 0-6 5.4-6 9.6a6 6 0 0 0 12 0c0-4.2-2.6-9.6-6-9.6z"/><path class="a" d="M6.4 12.6 8.7 11l2.2 1.6 2.2-1.6 2.2 1.6 2.3-1.6"/>',
    flower: '<circle cx="12" cy="5.7" r="2.2"/><circle cx="15.1" cy="7.9" r="2.2"/><circle cx="13.9" cy="11.6" r="2.2"/><circle cx="10.1" cy="11.6" r="2.2"/><circle cx="8.9" cy="7.9" r="2.2"/><circle class="a dot" cx="12" cy="9.1" r="1.7"/><path d="M12 13.8v6.7M12 18c-1.6-2-3.9-2.3-5.2-1.7.9 2.2 3 2.8 5.2 1.7z"/>',
    tie: '<path d="M9.6 3.5h4.8l-1.1 3h-2.6z"/><path d="M10.7 6.5 8.6 16l3.4 4.5 3.4-4.5-2.1-9.5"/><path class="a" d="M10 11.6l4.3-2.2M9.4 15l5.7-2.9"/>',
    leaf: '<path d="M19.5 4.5C10.2 4.5 4.5 9 4.5 15.4c0 1.6.4 2.9 1 4.1 6.6.5 14-3.4 14-15z"/><path class="a" d="M3.8 20.6c3.9-5.4 7.5-8.7 11.6-11.4"/>',
    fireworks: '<path class="a" d="M12 3v3M12 13.4v2.6M5.6 9.7h3M15.4 9.7h3M7.5 5.2l2.1 2.1M14.4 12.1l2.1 2.1M7.5 14.2l2.1-2.1M14.4 7.3l2.1-2.1"/><path d="M12 16c0 2.1-.6 3.4-1.6 4.5"/><g class="dot"><circle cx="18.6" cy="18.4" r="1"/><circle cx="5.2" cy="18.6" r="1"/><circle cx="19.4" cy="3.8" r=".9"/></g>',
    steth: '<path d="M6.5 3.5V8a4 4 0 0 0 8 0V3.5"/><path d="M5.3 3.5h2.4M13.3 3.5h2.4"/><path d="M10.5 12v3a4 4 0 0 0 8 0v-1.2"/><circle class="a" cx="18.5" cy="11.8" r="2"/>',
    tooth: '<path d="M8 4c-2.4 0-3.8 1.9-3.8 4.4 0 2.2.8 3.6 1.5 5.2.8 1.9 1 6.9 2.9 6.9 1.6 0 1.6-4.6 3.4-4.6s1.8 4.6 3.4 4.6c1.9 0 2.1-5 2.9-6.9.7-1.6 1.5-3 1.5-5.2C19.8 5.9 18.4 4 16 4c-1.7 0-2.6.9-4 .9S9.7 4 8 4z"/><path class="a" d="M8.2 7.6c1.2.6 2.5.9 3.8.9"/>',
    plane: '<path d="M12 2.6c1 0 1.6 1.2 1.6 2.6v4.5l6.9 4v2.1l-6.9-2v4l2.3 1.7v1.6L12 20.2l-3.9.9v-1.6l2.3-1.7v-4l-6.9 2v-2.1l6.9-4V5.2c0-1.4.6-2.6 1.6-2.6z" transform="rotate(45 12 12)"/><path class="a" d="M3.5 20.5l2.6-2.6"/>',
    dine: '<path d="M6.8 3.5V9a2.2 2.2 0 0 0 4.4 0V3.5M9 11.2v9.3M9 3.5V8"/><path class="a" d="M17.2 20.5v-17c-2.1 1.2-3.2 3.7-3.2 6.6 0 2.1 1.1 3.2 3.2 3.2"/>',
    music: '<path d="M9 17.8V5.6l10-2.1v12.3"/><circle cx="6.6" cy="17.8" r="2.4"/><circle cx="16.6" cy="15.8" r="2.4"/><path class="a" d="M9 9.6l10-2.1"/>',
    ball: '<circle cx="12" cy="12" r="8.5"/><path class="a" d="M12 7.7l3.9 2.8-1.5 4.6H9.6l-1.5-4.6z"/><path d="M12 3.5v4.2M15.9 10.5l4.2-1.3M14.4 15.1l2.6 3.5M9.6 15.1 7 18.6M8.1 10.5 3.9 9.2"/>',
    scissors: '<circle cx="6.6" cy="17.6" r="2.8"/><circle cx="17.4" cy="17.6" r="2.8"/><path d="M8.5 15.5 18 4M15.5 15.5 6 4"/><circle class="a dot" cx="12" cy="11.3" r="1"/>',
    pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path class="a" d="M9.5 9.5l5 5"/>',
    hair: '<path d="M8.5 4.5h7.2l3.3 1.4v4.4l-3.3 1.4H8.5a3.6 3.6 0 0 1 0-7.2z"/><circle cx="8.5" cy="8.1" r="1.4"/><path d="M9.6 11.7l1.1 7.3a1.4 1.4 0 0 0 1.4 1.2h.6a1.4 1.4 0 0 0 1.4-1.6l-1-6.9"/><path class="a" d="M20.6 5.9l1.4-.8M20.9 8.1h1.6M20.6 10.3l1.4.8"/>',
    lashes: '<path d="M3 13.5c2.3-3 5.3-4.5 9-4.5s6.7 1.5 9 4.5c-2.3 3-5.3 4.5-9 4.5s-6.7-1.5-9-4.5z"/><circle cx="12" cy="13.5" r="2.3"/><path class="a" d="M5.4 11 4 9.3M8.4 9.7l-.8-2.1M12 9V6.8M15.6 9.7l.8-2.1M18.6 11l1.4-1.7"/>',
    nail: '<rect x="10" y="2.8" width="4" height="6.2" rx="1"/><path d="M8.2 9h7.6a1.6 1.6 0 0 1 1.6 1.6v8.3a1.6 1.6 0 0 1-1.6 1.6H8.2a1.6 1.6 0 0 1-1.6-1.6v-8.3A1.6 1.6 0 0 1 8.2 9z"/><path class="a" d="M6.6 13.6h10.8"/>',
    date: '<g transform="rotate(9 7 18)"><path d="M4 4.5h6v3a3 3 0 0 1-6 0z"/><path d="M7 10.5V18M4.8 18h4.4"/><path class="a" d="M4.3 7h5.4"/></g><g transform="rotate(-9 17 18)"><path d="M14 4.5h6v3a3 3 0 0 1-6 0z"/><path d="M17 10.5V18M14.8 18h4.4"/><path class="a" d="M14.3 7h5.4"/></g><path class="a" d="M12 1.6v1.7M9.7 2.4l.8 1.3M14.3 2.4l-.8 1.3"/>',
    golf: '<path d="M9 18.6V3.5"/><path class="a" d="M9 3.5l7.4 3.1L9 9.7"/><ellipse cx="9" cy="19" rx="5.5" ry="1.8"/><circle cx="18" cy="17.4" r="1.7"/>',
    bowling: '<path d="M8 3c-1.4 0-2.2 1.1-2.2 2.5 0 1.3.7 2 .7 3.2 0 1.6-2.3 3.2-2.3 6.6 0 2.3.8 4.2 1.4 5.2h4.8c.6-1 1.4-2.9 1.4-5.2 0-3.4-2.3-5-2.3-6.6 0-1.2.7-1.9.7-3.2C10.2 4.1 9.4 3 8 3z"/><path class="a" d="M6.7 8.7h2.6"/><circle cx="16.9" cy="15.5" r="4.6"/><g class="a dot"><circle cx="15.6" cy="13.8" r=".85"/><circle cx="18.1" cy="13.3" r=".85"/><circle cx="17.9" cy="15.9" r=".85"/></g>',
    hotel: '<path d="M3.5 19.5v-14M3.5 15.5h17v4M20.5 15.5v-3a2.5 2.5 0 0 0-2.5-2.5h-7v5.5"/><circle class="a" cx="7.4" cy="12.2" r="2"/>',
    rings: '<circle cx="9" cy="14.2" r="5.3"/><circle class="a" cx="15" cy="14.2" r="5.3"/><path class="a" d="M13.5 6.8l1.5-2 1.5 2-1.5 2.1z"/>',
    cat: '<path d="M5 9.5V4l4.2 3.3a9.2 9.2 0 0 1 5.6 0L19 4v5.5c.9 1.2 1.5 2.7 1.5 4.3 0 4-3.8 6.7-8.5 6.7s-8.5-2.7-8.5-6.7c0-1.6.6-3.1 1.5-4.3z"/><g class="a dot"><circle cx="9.2" cy="13" r="1"/><circle cx="14.8" cy="13" r="1"/></g><path class="a" d="M11.2 15.6h1.6L12 16.5zM5.7 15.2l2.5.4M6 17.4l2.3-.6M18.3 15.2l-2.5.4M18 17.4l-2.3-.6"/>',
    catpaw: '<path d="M12 11.6c-2.9 0-5.6 2.7-5.6 5.4 0 1.9 1.4 3.1 3 3.1 1.1 0 1.8-.6 2.6-.6s1.5.6 2.6.6c1.6 0 3-1.2 3-3.1 0-2.7-2.7-5.4-5.6-5.4z"/><g class="a dot"><ellipse cx="5.3" cy="11.2" rx="1.7" ry="2.1"/><ellipse cx="9.2" cy="7.1" rx="1.8" ry="2.3"/><ellipse cx="14.8" cy="7.1" rx="1.8" ry="2.3"/><ellipse cx="18.7" cy="11.2" rx="1.7" ry="2.1"/></g>',
    pc: '<rect x="2.5" y="4.5" width="12.5" height="9.5" rx="1.6"/><path d="M8.75 14v3.5M6 17.5h5.5"/><rect x="17" y="4.5" width="4.5" height="15" rx="1.2"/><path class="a" d="M19.25 7.5v.01M18.6 10h1.3M6.3 9.2h2.8M7.7 7.8v2.8"/><circle class="a dot" cx="11.6" cy="9.2" r=".8"/>',
    gamepad: '<path d="M7.2 7h9.6a4.6 4.6 0 0 1 4.5 3.7l1 5.2a2.6 2.6 0 0 1-4.6 2.1L15.9 16H8.1l-1.8 2a2.6 2.6 0 0 1-4.6-2.1l1-5.2A4.6 4.6 0 0 1 7.2 7z"/><path d="M7.6 10v3.2M6 11.6h3.2"/><g class="a dot"><circle cx="15.6" cy="10.6" r="1"/><circle cx="17.6" cy="12.6" r="1"/></g>',
    coffee: '<path d="M4.5 9.5h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 11h1.3a2.3 2.3 0 0 1 0 4.6h-1.6"/><path class="a" d="M8 3.8c-.8.9-.8 1.8 0 2.7M11.5 3.5c-.8.9-.8 1.8 0 2.7M15 3.8c-.8.9-.8 1.8 0 2.7"/>',
    book: '<path d="M12 6.5C10.3 5 7.9 4.5 4.5 4.5v13c3.4 0 5.8.5 7.5 2 1.7-1.5 4.1-2 7.5-2v-13c-3.4 0-5.8.5-7.5 2z"/><path class="a" d="M12 6.5v13"/>',
    tent: '<path d="M2.5 19.5h19M12 4.5 4 19.5M12 4.5l8 15M10.5 4.5h3"/><path class="a" d="M12 11.5l-3 8M12 11.5l3 8"/>',
    mountain: '<path d="M2.5 19.5 9 8l4.2 6.8 2.6-3.6 5.7 8.3z"/><path class="a" d="M7.2 11.2 9 8l1.9 3.1-1.1-.6-.9.9z"/>',
    bike: '<circle cx="5.8" cy="16" r="3.7"/><circle cx="18.2" cy="16" r="3.7"/><path d="M5.8 16H11L9.4 9.5 5.8 16M9.4 9.5H16L11 16M16 9.5l2.2 6.5"/><path class="a" d="M8.2 8.4h2.6M16 9.5V7.6h1.6M14.6 7.6H16"/>',
    bottle: '<path d="M9.5 7.5h5v.5c1.2.6 2 1.8 2 3.2v7.6a1.7 1.7 0 0 1-1.7 1.7H9.2a1.7 1.7 0 0 1-1.7-1.7v-7.6c0-1.4.8-2.6 2-3.2z"/><path d="M10.2 7.5V5.8h3.6v1.7M11 5.8c0-1.6.4-2.6 1-2.6s1 1 1 2.6"/><path class="a" d="M7.5 12.5h3M7.5 15.5h3"/>',
    popcorn: '<path d="M5.5 9.5h13l-1.6 10.2a1.5 1.5 0 0 1-1.5 1.3H8.6a1.5 1.5 0 0 1-1.5-1.3z"/><path class="a" d="M9.7 9.5l.5 11.5M14.3 9.5l-.5 11.5"/><path d="M5.5 9.5c-1-2.2.6-4 2.6-3.5.3-1.9 2.2-2.8 3.9-2 1.7-.8 3.6.1 3.9 2 2-.5 3.6 1.3 2.6 3.5"/>',
    lipstick: '<rect x="8.5" y="13.5" width="7" height="7.5" rx="1"/><path d="M9.6 13.5V10h4.8v3.5"/><path class="a" d="M10.4 10V6.4L13.6 4v6"/>',
    spa: '<path d="M12 19.5c-3.3-1.6-5-4.4-5-7.6 0-1.6.4-3.2 1.3-4.6 1.6 1.3 2.9 2.7 3.7 4.3.8-1.6 2.1-3 3.7-4.3.9 1.4 1.3 3 1.3 4.6 0 3.2-1.7 6-5 7.6z"/><path class="a" d="M12 19.5c-4.6 0-8-1.9-9.2-5 1.9-.5 3.7-.4 5.3.2M12 19.5c4.6 0 8-1.9 9.2-5-1.9-.5-3.7-.4-5.3.2"/>',
  };
  const ico = (name, cls) => `<svg class="hi${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  // Put the drawn icons in the page (anything with data-ic="name").
  function fillIcons(root) { qsa("[data-ic]", root).forEach((el) => { if (!el.firstChild) el.innerHTML = ico(el.dataset.ic); }); }
  // A check mark that draws itself.
  const CHECK = '<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const UNX = '<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M7 7l10 10M17 7L7 17"/></svg>';
  const UNDO = '<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  // Numbers worked out from all your bills and pay (charts, the streak) are kept until something changes.
  let dataVer = 0;
  const memoBox = new Map();
  function memo(key, fn) {
    const k = `${key}|${dataVer}|${T.todayNum()}`;
    if (memoBox.has(k)) return memoBox.get(k);
    const v = fn();
    if (memoBox.size > 80) memoBox.clear();
    memoBox.set(k, v);
    return v;
  }

  /* ---------- sounds and vibration (Appearance; saved on this phone) ----------
     Sounds are made right here with the phone's audio (no sound files) and are off until you turn them on.
     Vibration only works on Android: iPhones don't let web pages vibrate. */
  let actx = null;
  function audio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = actx || new AC();
      if (actx.state === "suspended") actx.resume();
    } catch (_) { actx = null; }
    return actx;
  }
  // One short note: f (Hz) starting `at` seconds from now for `len` seconds; f2 slides the pitch.
  function tone(a, f, at, len, type, vol, f2) {
    const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + at;
    o.type = type || "sine";
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + len);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + len + 0.05);
  }
  const SOUNDS = {
    paid: (a) => { tone(a, 1318.5, 0, 0.08, "square", 0.04); tone(a, 1760, 0.075, 0.32, "square", 0.04); tone(a, 2637, 0.075, 0.36, "sine", 0.03); }, // cha-ching
    coin: (a) => { tone(a, 988, 0, 0.07, "square", 0.035); tone(a, 1319, 0.06, 0.25, "square", 0.035); },
    party: (a) => [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(a, f, i * 0.085, 0.24, "triangle", 0.08)),
    badge: (a) => [784, 988, 1175, 1568].forEach((f, i) => tone(a, f, i * 0.07, 0.32, "sine", 0.07)),
    send: (a) => tone(a, 480, 0, 0.13, "sine", 0.06, 1150),
    ding: (a) => { tone(a, 1175, 0, 0.4, "sine", 0.06); tone(a, 1760, 0.012, 0.45, "sine", 0.025); },
    pop: (a) => tone(a, 600, 0, 0.07, "sine", 0.06, 950),
    boing: (a) => { tone(a, 170, 0, 0.2, "triangle", 0.08, 560); tone(a, 560, 0.13, 0.18, "sine", 0.035, 330); },
    honk: (a) => [0, 0.2].forEach((t) => { tone(a, 440, t, 0.13, "square", 0.025); tone(a, 349.2, t, 0.13, "square", 0.025); }), // beep beep
    bonk: (a) => tone(a, 320, 0, 0.16, "triangle", 0.1, 85),
  };
  function sfx(name) {
    if (!L.sound || document.hidden || !SOUNDS[name]) return;
    const a = audio(); if (!a) return;
    try { SOUNDS[name](a); } catch (_) { /* no audio here */ }
  }
  const canBuzz = () => typeof navigator.vibrate === "function";
  // A buzz for big moments (paid, swipes, wrong PIN), unless vibration is off. L.haptic: "off", "moments" or "taps".
  function buzz(pattern) {
    if (L.haptic === "off" || !canBuzz()) return;
    try { navigator.vibrate(pattern); } catch (_) { /* blocked */ }
  }

  // Timely's reminder server (a Cloudflare Worker). It only gets reminder text and times, never pay or balances.
  const SERVER = "https://timely-server.timecalc.workers.dev";
  const today = () => T.todayNum();
  const D = T.fmtDur, C = T.fmtClock, M = T.money;
  // 12.18: Whole dollars (Settings › Bills, off at first): money on the Bills tab and in Today's bills without the
  // cents. A function that draws bills starts with `const M = MB;`.
  const MB = (x) => (S.wholeDollars ? T.money(Math.round(+x || 0)).replace(/\.00$/, "") : T.money(x));
  let S, DAYS, U;
  let firstRun = false;
  let booting = true;
  const MAX_WORK_DAYS = 4; // regular schedule; overtime/extra days go on the Calendar
  const MAX_DAYS_MSG = "Your regular schedule can have up to 4 work days. Add extra or overtime days on the Calendar.";
  const undoStack = {};

  /* ---------- storage ---------- */
  function read(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (_) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } }

  /* ---------- problem reports ---------- */
  // Errors on this device go to the Admin's Problems list, with the screen, the last few taps and the app version.
  // The same error is sent once per visit. Before there's an account they wait on the device (10 at most).
  const KEY_PROB = "timebank-problems";
  const APP_V = (() => { const el = document.currentScript || document.querySelector('script[src*="app.js"]'); const m = el && el.src && el.src.match(/v=([\d.]+)/); return m ? m[1] : ""; })();
  const crumbs = [], probSent = new Set();
  let probReady = false;
  function crumb(t) { crumbs.push(String(t).replace(/\s+/g, " ").trim().slice(0, 60)); if (crumbs.length > 12) crumbs.shift(); }
  const probScreen = () => { try { return U ? (U.tab || "") + (U.sub && U.tab === "more" ? "/" + U.sub : "") + (chatOpen() ? " + chat" : "") : "starting"; } catch (_) { return ""; } };
  const probWhere = (src, line, col) => String(src || "").replace(location.origin, "").replace(/\?v=[\d.]+/, "") + (line ? `:${line}:${col || 0}` : "");
  function probSend(p) {
    try {
      const key = p.kind + "|" + p.msg + "|" + (p.where || "");
      if (probSent.has(key) || probSent.size > 30) return;
      probSent.add(key);
      const body = Object.assign({ ver: APP_V, screen: probScreen(), crumbs: crumbs.slice() }, p);
      if (!probReady || !U || !U.msgMe || U.adminAs) { const q = read(KEY_PROB) || []; q.push(body); write(KEY_PROB, q.slice(-10)); return; }
      mapi("report", body).then((r) => { if (r && r.error && !r.status) { const q = read(KEY_PROB) || []; q.push(body); write(KEY_PROB, q.slice(-10)); } });
    } catch (_) { /* never let reporting break the app */ }
  }
  // Called once the account is ready: send what waited on the device.
  function probFlush() {
    probReady = true;
    const q = read(KEY_PROB) || [];
    if (!q.length || !U || !U.msgMe || U.adminAs) return;
    write(KEY_PROB, []);
    q.forEach((b) => mapi("report", b));
  }
  // Settings → App → Report a problem: says what went wrong, in your words, with the screen and last taps.
  function reportProblem() {
    if (!U.msgMe || U.adminAs) { toast(U.adminAs ? "Exit Admin mode first." : "Make an account first, so the Admin can see your report."); return; }
    const was = crumbs.slice(-8);
    openModal("Report a problem", `<p class="small">What went wrong? The Admin gets it in their Problems list.</p>
      <label class="field"><span>What happened</span><textarea id="repNote" rows="4" maxlength="1000" placeholder="Like: the Pay tab showed the wrong date for my next check"></textarea></label>
      <p class="muted small">Sent with it: the app version (${esc(APP_V || "?")}), your device type, the screen you were on and your last few taps. Not your pay or balances.</p><p class="wiz-err hidden" id="repErr"></p>`,
      [{ label: "Send", act: async () => {
        const note = $("repNote").value.trim();
        if (note.length < 3) { $("repErr").textContent = "Say a few words about what happened."; $("repErr").classList.remove("hidden"); return; }
        const r = await mapi("report", { kind: "report", msg: note.split(/[.!?\n]/)[0].slice(0, 120) || "Problem report", note, ver: APP_V, screen: probScreen(), crumbs: was });
        if (r.error) { $("repErr").textContent = r.error; $("repErr").classList.remove("hidden"); return; }
        closeModal(); toast("Sent to the Admin. Thanks! 🐞");
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    setTimeout(() => { const t = $("repNote"); if (t) t.focus(); }, 60);
  }
  window.addEventListener("error", (e) => {
    if (!e || !e.message || /^Script error/i.test(e.message) || /ResizeObserver loop/.test(e.message)) return;
    if (e.filename && e.filename.indexOf(location.origin) !== 0) return; // browser add-ons, not the app
    const st = e.error && e.error.stack ? String(e.error.stack).split("\n").slice(0, 8).join("\n") : "";
    probSend({ kind: "error", msg: String(e.message).slice(0, 300), where: probWhere(e.filename, e.lineno, e.colno), stack: st });
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e && e.reason, msg = r && r.message ? String(r.message) : String(r || "A promise failed");
    if (/fetch|network|load failed|aborted|NotAllowedError|AbortError/i.test(msg + " " + (r && r.name))) return; // offline or canceled, not a bug
    const at = r && r.stack ? /(https?:[^\s)]+?):(\d+):(\d+)/.exec(String(r.stack)) : null;
    probSend({ kind: "error", msg: ("Unhandled: " + msg).slice(0, 300), where: at ? probWhere(at[1], at[2], at[3]) : "", stack: r && r.stack ? String(r.stack).split("\n").slice(0, 8).join("\n") : "" });
  });
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest ? e.target.closest("button, a, summary, label, [data-go]") : null;
    if (!b) return;
    if (b.closest(".cm")) { crumb("tap commute"); return; }
    const t = b.id ? "#" + b.id : (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 30);
    if (t) crumb("tap " + t);
  }, true);
  function defaultUI() {
    return {
      tab: "plan", sub: "rules", mode: "earliest", plan: null,
      att: { in: "18:15", out: "04:45", took: true, lo: "23:00", li: "23:30" },
      earnRange: "month", eFrom: null, eTo: null, payRange: "month", rFrom: null, rTo: null,
      calMonth: null, payOffset: 0, anytime: {}, rKind: "swap", rDate: null, rStart: null, chat: [],
    };
  }
  function planDefaults() {
    const sc = S.schedule;
    return { start: sc.start, end: sc.end, lunch: sc.lunchStart, met: false, grace: sc.grace, useUpt: true, useFlex: true, useStd: true, sameUpt: true, useAll: false, protect: "upt", order: "flex_first", uptFirst: true, desired: "01:00" };
  }
  function load() {
    const saved = read(KEY_S);
    firstRun = !saved;
    S = T.withDefaults(saved);
    DAYS = read(KEY_D) || {};
    U = Object.assign(defaultUI(), read(KEY_U) || {});
    const home = read("timebank-admin-home");
    if (home) {
      S = T.withDefaults(home.S || {}); DAYS = home.DAYS || {}; delete U.adminAs; histShadow = null;
      write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U);
      try { localStorage.removeItem("timebank-admin-home"); } catch (_) { /* storage blocked */ }
    }
    if (!saved) migrateOld();
    if (keepShownOnce(home ? home.S : saved)) write(KEY_S, S);
    if (!U.plan) U.plan = planDefaults();
  }
  function save() {
    dataVer++;
    try { histTrack(); } catch (_) { /* history is extra: never block saving */ }
    U.chat = (U.chat || []).slice(-40);
    write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U);
    queueSync();
    queueData();
    sbQueue();
  }
  /* ---------- Appearance: saved on this phone only (each screen is different) ---------- */
  const KEY_L = "timebank-look-v1";
  const TB = window.TBot;
  const LOOK_DEFAULTS = { theme: "", darkAs: "dark", accent: "blue", custom: "", bg: "plain", cards: "rounded", text: "m", compact: false, motion: "full",
    fab: { side: "right", size: "m", show: "scroll", ring: true }, font: "system", greet: "hi", headPic: false, sound: false, haptic: "moments" };
  // The tab bar's buttons, in the order they come. Today and More can't be hidden (More holds the settings).
  const TAB_LIST = [["today", "Today"], ["time", "Time"], ["cal", "Calendar"], ["pay", "Pay"], ["bills", "Bills"], ["more", "More"]];
  const BAL_COLORS = { upt: ["UPT", "#f59e0b"], flex: ["Flexible", "#2dd4bf"], std: ["Standard", "#a78bfa"] };
  const ACCENTS = { blue: "#3b82f6", indigo: "#6366f1", purple: "#8b5cf6", pink: "#ec4899", red: "#ef4444", orange: "#f97316",
    gold: "#eab308", green: "#10b981", teal: "#14b8a6", sky: "#0ea5e9", mono: "" };
  const ACCENT_NAMES = { blue: "Blue", indigo: "Indigo", purple: "Purple", pink: "Pink", red: "Red", orange: "Orange", gold: "Gold", green: "Green", teal: "Teal", sky: "Sky", mono: "Black & white" };
  const THEMES = { auto: "Auto", dark: "Dark", dim: "Dim", black: "Black", light: "Light" };
  const THEME_HINT = { auto: "Follows your phone", dark: "Deep blue", dim: "Softer dark", black: "True black (saves battery on most phones)", light: "Bright" };
  const BGS = { plain: "Plain", gradient: "Gradient", dots: "Dots", grid: "Grid", aurora: "Aurora" };
  const CARD_STYLES = { rounded: "Rounded", glass: "Glass", outlined: "Outlined", flat: "Flat" };
  const TEXT_SIZES = { s: "Small", m: "Normal", l: "Large", xl: "Extra large" };
  const MOTIONS = { full: "Full", less: "Less", off: "Off" };
  const PRESETS = [
    { id: "classic", name: "Classic", theme: "dark", accent: "blue", bg: "plain", cards: "rounded" },
    { id: "ocean", name: "Ocean", theme: "dim", accent: "sky", bg: "gradient", cards: "rounded" },
    { id: "sunset", name: "Sunset", theme: "dark", accent: "orange", bg: "aurora", cards: "glass" },
    { id: "forest", name: "Forest", theme: "dim", accent: "green", bg: "dots", cards: "rounded" },
    { id: "grape", name: "Grape", theme: "black", accent: "purple", bg: "aurora", cards: "glass" },
    { id: "rose", name: "Rose", theme: "light", accent: "pink", bg: "gradient", cards: "rounded" },
    { id: "midnight", name: "Midnight", theme: "black", accent: "indigo", bg: "grid", cards: "outlined" },
    { id: "paper", name: "Paper", theme: "light", accent: "mono", bg: "plain", cards: "flat" },
  ];
  const TONE = {
    dark: { bg: "#0b1220", card: "#141e33", text: "#e8edf7" }, dim: { bg: "#15202b", card: "#1e2a38", text: "#eef2f7" },
    black: { bg: "#000000", card: "#0e1016", text: "#f3f4f6" }, light: { bg: "#f3f5f9", card: "#ffffff", text: "#172033" },
  };
  let L = Object.assign({}, LOOK_DEFAULTS, read(KEY_L) || {});
  L.fab = Object.assign({}, LOOK_DEFAULTS.fab, L.fab || {});
  let ACC = ACCENTS.blue;
  const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {} });
  const osLight = mq("(prefers-color-scheme: light)"), osCalm = mq("(prefers-reduced-motion: reduce)");
  // dark, dim, black or light: what the page shows right now.
  function toneNow() {
    const t = L.theme === "auto" ? (osLight.matches ? "light" : L.darkAs || "dark") : L.theme;
    return TONE[t] ? t : "dark";
  }
  // "full", "less" or "off". Reduce Motion on the phone always wins.
  function motion() { return osCalm.matches ? "off" : MOTIONS[L.motion] ? L.motion : "full"; }
  const noFx = () => motion() === "off";
  const lessFx = () => motion() !== "full";
  function saveLook() { write(KEY_L, L); }
  function applyLook() {
    const b = document.body, t = toneNow(), dark = t !== "light";
    b.dataset.theme = dark ? "dark" : "light";
    b.dataset.tone = t;
    b.dataset.bg = BGS[L.bg] ? L.bg : "plain";
    b.dataset.cards = CARD_STYLES[L.cards] ? L.cards : "rounded";
    b.dataset.text = simpleOn() ? simpleText() : TEXT_SIZES[L.text] ? L.text : "m";
    b.classList.toggle("simple", simpleOn());
    b.dataset.motion = motion();
    b.dataset.fab = ["s", "m", "l"].indexOf(L.fab.size) >= 0 ? L.fab.size : "m";
    b.classList.toggle("compact", !!L.compact);
    b.dataset.font = L.font === "rounded" ? "rounded" : "system";
    // Your own colors for the balances (UPT, Flexible, Standard).
    const cl = L.colors || {};
    Object.keys(BAL_COLORS).forEach((k) => { if (TB.okHex(cl[k])) b.style.setProperty("--" + k, cl[k]); else b.style.removeProperty("--" + k); });
    applyTabs();
    b.classList.toggle("fab-off", L.fab.show === "hidden");
    b.classList.toggle("fab-left", L.fab.side === "left");
    b.classList.toggle("fab-bare", L.fab.ring === false); // no circle behind the helper
    if (L.fab.show !== "scroll") b.classList.remove("fab-away");
    if ((motion() === "off" || L.fab.show === "hidden") && window.TBFun) window.TBFun.reset(); // nothing silly with animations off or the button hidden
    // The accent color: buttons, the active tab, links, highlights and the paycheck card.
    let acc = L.accent === "custom" && TB.okHex(L.custom) ? L.custom : ACCENTS[L.accent] || ACCENTS.blue;
    if (L.accent === "mono") acc = dark ? "#e5e7eb" : "#1f2937";
    ACC = acc;
    const card = TONE[t].card;
    let txt = acc;
    for (let i = 0; i < 10 && TB.contrast(txt, card) < 4.5; i++) txt = TB.mix(txt, dark ? "#ffffff" : "#000000", 0.15);
    const rgb = TB.hexRgb(acc).join(", "), rgb2 = TB.hexRgb(TB.hue(acc, 45)).join(", ");
    const st = b.style;
    st.setProperty("--blue", acc);
    st.setProperty("--acc-hi", TB.mix(acc, "#ffffff", 0.3));
    st.setProperty("--acc-lo", TB.mix(acc, "#000000", 0.32));
    st.setProperty("--acc-rgb", rgb);
    st.setProperty("--acc2-rgb", rgb2);
    st.setProperty("--on-acc", TB.contrast("#ffffff", acc) >= 2.7 ? "#ffffff" : "#0b1220");
    st.setProperty("--acc-text", txt);
    st.setProperty("--blue-soft", `rgba(${rgb}, ${dark ? 0.16 : 0.1})`);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", TONE[t].bg);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }
  // Pick a look: one setting, or several at once (a ready-made theme).
  function setLook(ch) {
    if (ch.theme && ch.theme !== "auto" && ch.theme !== "light") ch.darkAs = ch.theme;
    Object.assign(L, ch);
    saveLook(); applyLook();
    if (typeof paintBot === "function") paintBot(true);
    if (typeof placeTabPill === "function") placeTabPill();
  }
  // The first time: keep the theme you had (it used to be saved with your account).
  function lookStart() {
    if (!L.theme) { L.theme = S && S.theme === "light" ? "light" : "dark"; saveLook(); }
    applyLook();
    const again = () => { applyLook(); if (typeof paintBot === "function") paintBot(true); };
    try { osLight.addEventListener("change", again); osCalm.addEventListener("change", again); } catch (_) { /* older Safari */ }
  }
  // Bring balances and shift times over from the older versions of the site, if they were saved on this device.
  function migrateOld() {
    const old = read("time-calculator-state-v5") || read("timebank-state-v2") || read("timebank-state-v1");
    if (!old) return;
    const hm = (h, m) => Math.round((+old[h] || 0) * 60 + (+old[m] || 0));
    if ("uptHours" in old) S.balances.upt = hm("uptHours", "uptMinutes");
    if ("flexHours" in old) S.balances.flex = hm("flexHours", "flexMinutes");
    if ("standardHours" in old) S.balances.standard = hm("standardHours", "standardMinutes");
    S.balances.asOf = T.dstr(today());
    if (old.shiftStart) S.schedule.start = old.shiftStart;
    if (old.shiftEnd) S.schedule.end = old.shiftEnd;
    if (old.lunchStart) S.schedule.lunchStart = old.lunchStart;
    else if (old.breakStart) S.schedule.lunchStart = old.breakStart;
    if ("graceEnabled" in old) S.schedule.grace = !!old.graceEnabled;
    U.migrated = true;
  }

  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__tbToast);
    window.__tbToast = setTimeout(() => t.classList.remove("show"), 2600);
  }
  const stat = (label, value, cls) => `<div class="${cls || ""}"><span>${label}</span><strong>${value}</strong></div>`;
  const usableUpt = (m) => Math.floor(m / S.accrual.uptBlock) * S.accrual.uptBlock;
  const fmtD = (dn, y) => T.fmtDate(dn, { year: y });
  const diffRate = (kind) => +((S.pay.diffs || {})[kind || S.schedule.kind] || 0);
  // Balances at the start of today: what was entered, plus what was earned or used since.
  function balNow() {
    const r = T.projectRange(today(), today(), S, DAYS, today());
    const b = r.startBal;
    return b ? { upt: b.upt, flex: b.flex, standard: b.std } : { upt: +S.balances.upt || 0, flex: +S.balances.flex || 0, standard: +S.balances.standard || 0 };
  }
  // Keep the balances Timely shows now (with today's 12:00 AM PTO), dated today, so turning
  // "Add what I earn on its own" on or off doesn't change them.
  function keepShown() {
    if (!S.balances.asOf) return;
    const t = today(), b = T.shiftBalances(t, S, DAYS, t).bal;
    S.balances.upt = b.upt; S.balances.flex = b.flex; S.balances.standard = b.standard;
    S.balances.asOf = T.dstr(t);
  }
  // Data from before 11.93, when Timely always added what you earn: keep the numbers it was showing, then stop adding.
  function keepShownOnce(raw) {
    if (!raw || (raw.accrual && "autoAdd" in raw.accrual)) return false;
    S.accrual.autoAdd = true; keepShown(); S.accrual.autoAdd = false;
    return true;
  }
  // Save balances as of today (bringing the others forward first so nothing earned is dropped).
  function setBalances(vals) {
    const b = balNow();
    S.balances.upt = b.upt; S.balances.flex = b.flex; S.balances.standard = b.standard;
    Object.assign(S.balances, vals);
    S.balances.asOf = T.dstr(today());
  }

  /* ---------- duration widget (hours + minutes) ---------- */
  function makeDur(el, get, set, short) {
    el.innerHTML = `<label><input type="number" min="0" inputmode="numeric" class="h"><small>${short ? "hr" : "hours"}</small></label><label><input type="number" min="0" max="59" inputmode="numeric" class="m"><small>min</small></label>`;
    const h = el.querySelector(".h"), m = el.querySelector(".m");
    const show = () => { const v = Math.max(0, Math.round(get() || 0)); h.value = Math.floor(v / 60); m.value = v % 60; };
    const onIn = () => set(Math.max(0, Math.round((+h.value || 0) * 60 + (+m.value || 0))));
    h.addEventListener("input", onIn);
    m.addEventListener("input", onIn);
    el.__show = show;
    show();
  }

  /* ---------- settings binding ---------- */
  function getPath(o, path) { return path.split(".").reduce((a, k) => (a == null ? a : a[k]), o); }
  function bindSettings() {
    qsa("[data-k]").forEach((el) => {
      if (el.classList.contains("dur")) {
        const bk = el.dataset.k.startsWith("balances.") ? el.dataset.k.split(".")[1] : null;
        makeDur(el, () => (bk ? balNow()[bk] : getPath(S, el.dataset.k)), (v) => {
          if (bk) setBalances({ [bk]: v });
          else setPath(S, el.dataset.k, v);
          changed();
        });
        // 12.18: a fixed balance gets 5 seconds to undo, once you're done with the boxes.
        if (bk) {
          const nm = { upt: "UPT", flex: "Flexible PTO", standard: "Standard PTO" }[bk] || bk;
          el.addEventListener("focusin", () => { if (el._was == null) el._was = balNow()[bk]; });
          el.addEventListener("focusout", (e) => {
            if (e.relatedTarget && el.contains(e.relatedTarget)) return; // from hours to minutes
            const was = el._was; el._was = null;
            const now = balNow()[bk];
            if (was != null && Math.round(was) !== Math.round(now)) undoBar(`${nm} is now ${D(now)}.`, () => { setBalances({ [bk]: was }); changed(); if (el.__show) el.__show(); toast(`${nm} is back to ${D(was)}.`); });
          });
        }
        return;
      }
      if (el.classList.contains("daypick")) return;
      const ev = el.tagName === "SELECT" || el.type === "checkbox" || el.type === "date" ? "change" : "input";
      el.addEventListener(ev, () => {
        let v;
        if (el.type === "checkbox") v = el.checked;
        else if (el.dataset.type === "num") v = el.value === "" ? 0 : +el.value;
        else if (el.dataset.type === "numblank") v = el.value === "" ? "" : +el.value;
        else if (el.dataset.type === "hours") v = Math.round((+el.value || 0) * 60);
        else v = el.value;
        if (el.dataset.k === "accrual.autoAdd") keepShown();
        setPath(S, el.dataset.k, v);
        if (el.dataset.k.startsWith("schedule.")) U.plan = Object.assign(U.plan, { start: S.schedule.start, end: S.schedule.end, lunch: S.schedule.lunchStart, grace: S.schedule.grace });
        changed(el);
      });
    });
    const dp = qsa(".daypick")[0];
    dp.innerHTML = T.WEEKDAYS.map((w, i) => `<button type="button" data-i="${i}">${w}</button>`).join("");
    dp.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const i = +b.dataset.i;
      if (!S.schedule.days[i] && S.schedule.days.filter(Boolean).length >= MAX_WORK_DAYS) { toast(MAX_DAYS_MSG); return; }
      S.schedule.days[i] = !S.schedule.days[i];
      changed();
    });
    qsa(".wd-select").forEach((sel) => { sel.innerHTML = T.WEEKDAYS_LONG.map((w, i) => `<option value="${i}">${w}</option>`).join(""); });
  }
  // The one-line summary under each Settings section, so you don't have to open it to check.
  function setupSubs() {
    const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    const me = U.msgMe;
    set("acctSub", me ? `#${me.id}${me.username ? ` · ${me.username}` : ""}` : "Not signed in");
    set("notifSub", S.notify && typeof Notification !== "undefined" && Notification.permission === "granted" ? "On" : "Off");
    set("lookSub", lookSubText());
    set("billSetSub", `${S.yearlyCost ? "Yearly cost on" : "Yearly cost off"} · Savings ${savingsOn() ? "on" : "off"}${S.wholeDollars ? " · Whole dollars" : ""}`);
    if ($("yearlyToggle")) $("yearlyToggle").checked = !!S.yearlyCost;
    if ($("savingsToggle")) $("savingsToggle").checked = savingsOn();
    if ($("wholeToggle")) $("wholeToggle").checked = !!S.wholeDollars;
    set("advSub", simpleOn() ? "Simple mode on" : S.stubScan ? "Pay stub scan on" : "Pay stub scan off");
    if ($("stubScanToggle")) $("stubScanToggle").checked = !!S.stubScan;
    if ($("simpleToggle")) $("simpleToggle").checked = simpleOn();
    const bc = botCfg(), bn = botName(), cn = TB.CHARS[bc.char].name;
    set("botSub", `${bn}${bn !== cn ? ` (${cn})` : ""} · ${TB.VOICES[bc.voice].label}`);
    set("botCardTitle", `${bn} studio`);
    const sc = S.schedule || {}, days = (sc.days || []).map((on, i) => (on ? T.WEEKDAYS[i] : null)).filter(Boolean);
    const tm = (v) => { const m = T.parseTime(v); return m == null ? "" : C(m); };
    set("subSchedule", days.length ? `${days.join(", ")} · ${tm(sc.start)}–${tm(sc.end)}` : "No work days set");
    const b = balNow();
    set("subBalances", `UPT ${DS(b.upt)} · Flexible ${DS(b.flex)} · Standard ${DS(b.standard)}`);
    const kq = S.safeguard || {}, kt = [["UPT", kq.upt], ["Flexible", kq.flex], ["Standard", kq.standard]].filter((x) => +x[1] > 0);
    set("subSafeguard", kt.length ? `Keep ${kt.map((x) => `${x[0]} ${DS(+x[1])}`).join(" · ")}` : "Off");
    set("subPay", +S.pay.base > 0 ? `${M(+S.pay.base)} an hour` : "No pay rate yet");
    set("subBackup", me && me.id ? "Saved with your account · weekly backups" : "Only on this device");
  }
  function renderSetupValues(except) {
    setupSubs();
    qsa("[data-k]").forEach((el) => {
      if (el === except) return;
      const v = getPath(S, el.dataset.k);
      if (el.classList.contains("dur")) { if (el.__show && !el.contains(document.activeElement)) el.__show(); return; }
      if (el.classList.contains("daypick")) {
        qsa("button", el).forEach((b) => b.classList.toggle("on", !!S.schedule.days[+b.dataset.i]));
        return;
      }
      if (el === document.activeElement) return;
      if (el.type === "checkbox") el.checked = !!v;
      else if (el.dataset.type === "hours") el.value = Math.round(((+v || 0) / 60) * 100) / 100;
      else el.value = v == null ? "" : v;
    });
    renderKindOptions();
    guessUI(!!S.taxes.guess, qs('[data-k="taxes.fedPct"]'), qs('[data-k="taxes.statePct"]'));
    $("taxBr").classList.toggle("hidden", S.taxes.mode !== "brackets");
    $("taxFlat").classList.toggle("hidden", S.taxes.mode !== "flat");
    $("taxFit").classList.toggle("hidden", S.taxes.mode !== "fit");
    const ty = T.taxYear(T.parts(T.paydayFor(T.nextPaycheckWeek(today(), S), S)).y);
    $("taxBrNote").textContent = `Federal and California income tax worked out from the tax brackets, the way payroll does it (${ty.fedYear} federal, ${ty.caYear} California${ty.caYear < ty.year ? ` until ${ty.year}'s are out` : ""}). There's no city income tax in California. Payroll's own tables can differ by a little; your pay stubs fine-tune it.`;
    const w = T.scheduledWorkMin(S);
    const n = S.schedule.days.filter(Boolean).length;
    const sh = T.shiftTimes(S);
    $("schedSummary").textContent = sh
      ? `Per shift: ${D(sh.end - sh.start)} − ${D(sh.lunchMin)} lunch = ${D(w)} worked → ${D(T.uptEarned(w, S))} UPT. ${n} shift${n === 1 ? "" : "s"} a week = ${D(w * n)}.`
      : "";
    $("asOfNote").textContent = !S.balances.asOf ? "Enter today's balances from your work app."
      : T.autoAdds(S) ? `Shown as of today. You last entered them on ${fmtD(T.dnum(S.balances.asOf), true)}; Timely adds what you earn and subtracts what's on your calendar. Update them whenever you check your work app.`
      : `Last set on ${fmtD(T.dnum(S.balances.asOf), true)}. Timely takes off time you use on your calendar but doesn't add what you earn, so update them whenever you check your work app.`;
  }
  function renderKindOptions() {
    const opts = Object.keys(S.pay.diffs).map((k) => `<option value="${esc(k)}">${esc(k[0].toUpperCase() + k.slice(1))} (+${M(+S.pay.diffs[k] || 0)}/hr)</option>`).join("");
    const ks = $("kindSelect");
    if (ks.innerHTML !== opts) ks.innerHTML = opts;
    ks.value = S.schedule.kind;
    $("dKind").innerHTML = opts;
  }
  function renderLists() {
    // shift differentials
    $("diffList").innerHTML = Object.keys(S.pay.diffs).map((k) => `
      <div class="loan-row two" data-diff="${esc(k)}">
        <label>Shift type<input type="text" value="${esc(k)}" data-f="name"></label>
        <label>Shift pay per hr ($)<input type="number" step="0.01" min="0" value="${esc(S.pay.diffs[k])}" data-f="rate"></label>
        <button type="button" class="x" aria-label="Remove">✕</button>
      </div>`).join("");
    // loans
    $("loanList").innerHTML = (S.deductions.loans || []).map((l, i) => {
      const payoff = T.loanPayoff(l, S, today());
      const meta = payoff != null ? `Last deduction around ${fmtD(payoff, true)}${+l.balance > 0 && +l.amount > 0 ? ` (${Math.ceil(+l.balance / +l.amount - 1e-9)} paychecks)` : ""}.` : "No end date: deducted every paycheck.";
      return `<div class="loan-row" data-loan="${i}">
        <label>Name<input type="text" value="${esc(l.name || "")}" data-f="name"></label>
        <label>$ per check<input type="number" step="0.01" min="0" value="${esc(l.amount || "")}" data-f="amount"></label>
        <label>End date<input type="date" value="${esc(l.endDate || "")}" data-f="endDate"></label>
        <label>Balance left $<input type="number" step="0.01" min="0" value="${esc(l.balance || "")}" data-f="balance"></label>
        <button type="button" class="x" aria-label="Remove">✕</button>
      </div><p class="loan-meta">${meta}</p>`;
    }).join("") || `<p class="muted small">No loans added.</p>`;
    // tax points
    $("pointList").innerHTML = (S.taxes.points || []).map((p, i) => `
      <div class="loan-row three" data-point="${i}">
        <label>Taxable pay $<input type="number" step="0.01" value="${esc(p.taxable)}" data-f="taxable"></label>
        <label>Federal $<input type="number" step="0.01" value="${esc(p.fed)}" data-f="fed"></label>
        <label>State $<input type="number" step="0.01" value="${esc(p.state)}" data-f="state"></label>
        <button type="button" class="x" aria-label="Remove">✕</button>
      </div>`).join("") || `<p class="muted small">No pay stubs added yet.</p>`;
    // holidays
    const y = T.parts(today()).y;
    const on = S.holidays.enabled;
    $("holidayList").innerHTML = T.HOLIDAY_RULES.map((r) => `
      <div class="hol-row"><label class="check"><input type="checkbox" data-hol="${r.id}" ${on[r.id] === false ? "" : "checked"}> ${esc(r.name)}</label>
      <span class="muted small">${T.fmtDate(r.f(y))} · ${T.fmtDate(r.f(y + 1), { year: true })}</span></div>`).join("") +
      (S.holidays.custom || []).map((c, i) => `
      <div class="loan-row two" data-custom="${i}">
        <label>Name<input type="text" value="${esc(c.name)}" data-f="name"></label>
        <label>Date<input type="date" value="${esc(c.date)}" data-f="date"></label>
        <button type="button" class="x" aria-label="Remove">✕</button>
      </div>`).join("") + `<button type="button" class="link-btn" id="addHoliday">+ Add another paid holiday</button>`;
    // HVE
    $("hveList").innerHTML = (S.hve || []).map((h, i) => `
      <div class="loan-row three" data-hve="${i}">
        <label>Name<input type="text" value="${esc(h.name || "")}" data-f="name"></label>
        <label>From<input type="date" value="${esc(h.from || "")}" data-f="from"></label>
        <label>To<input type="date" value="${esc(h.to || "")}" data-f="to"></label>
        <button type="button" class="x" aria-label="Remove">✕</button>
      </div>`).join("") || `<p class="muted small">None. During these dates the swap rules change to 96 hours / 2 weeks.</p>`;
  }
  function wireLists() {
    const listInput = (containerId, attr, apply) => {
      $(containerId).addEventListener("change", (e) => {
        const row = e.target.closest(`[${attr}]`);
        if (!row || !e.target.dataset.f) return;
        apply(row.getAttribute(attr), e.target.dataset.f, e.target.type === "number" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value);
        changed();
        renderLists();
      });
    };
    const listRemove = (containerId, attr, remove) => {
      $(containerId).addEventListener("click", (e) => {
        if (!e.target.classList.contains("x")) return;
        const row = e.target.closest(`[${attr}]`);
        remove(row.getAttribute(attr));
        changed();
        renderLists();
      });
    };
    listInput("diffList", "data-diff", (k, f, v) => {
      if (f === "rate") { S.pay.diffs[k] = +v || 0; return; }
      const name = String(v).trim().toLowerCase();
      if (!name || name === k || name in S.pay.diffs) return;
      const out = {};
      Object.keys(S.pay.diffs).forEach((x) => { out[x === k ? name : x] = S.pay.diffs[x]; });
      S.pay.diffs = out;
      if (S.schedule.kind === k) S.schedule.kind = name;
      Object.keys(DAYS).forEach((d) => { if (DAYS[d].kind === k) DAYS[d].kind = name; });
    });
    listRemove("diffList", "data-diff", (k) => {
      if (Object.keys(S.pay.diffs).length <= 1) { toast("Keep at least one shift type"); return; }
      delete S.pay.diffs[k];
      if (S.schedule.kind === k) S.schedule.kind = Object.keys(S.pay.diffs)[0];
    });
    $("addDiff").addEventListener("click", () => {
      let n = 1;
      while (("custom " + n) in S.pay.diffs) n++;
      S.pay.diffs["custom " + n] = 0;
      changed(); renderLists();
    });
    listInput("loanList", "data-loan", (i, f, v) => {
      const l = S.deductions.loans[+i];
      l[f] = v;
      if (f === "balance") l.balanceAsOf = T.dstr(today());
    });
    listRemove("loanList", "data-loan", (i) => S.deductions.loans.splice(+i, 1));
    $("addLoan").addEventListener("click", () => { S.deductions.loans.push({ name: "401(k) loan", amount: "", endDate: "", balance: "" }); changed(); renderLists(); });
    listInput("pointList", "data-point", (i, f, v) => { S.taxes.points[+i][f] = v; });
    listRemove("pointList", "data-point", (i) => S.taxes.points.splice(+i, 1));
    $("addPoint").addEventListener("click", () => { S.taxes.points.push({ taxable: "", fed: "", state: "" }); changed(); renderLists(); });
    $("holidayList").addEventListener("change", (e) => {
      if (e.target.dataset.hol) { S.holidays.enabled[e.target.dataset.hol] = e.target.checked; changed(); return; }
      const row = e.target.closest("[data-custom]");
      if (row) { S.holidays.custom[+row.dataset.custom][e.target.dataset.f] = e.target.value; changed(); }
    });
    $("holidayList").addEventListener("click", (e) => {
      if (e.target.id === "addHoliday") { S.holidays.custom.push({ name: "Holiday", date: "" }); changed(); renderLists(); return; }
      if (e.target.classList.contains("x")) { S.holidays.custom.splice(+e.target.closest("[data-custom]").dataset.custom, 1); changed(); renderLists(); }
    });
    listInput("hveList", "data-hve", (i, f, v) => { S.hve[+i][f] = v; });
    listRemove("hveList", "data-hve", (i) => S.hve.splice(+i, 1));
    $("addHve").addEventListener("click", () => { S.hve.push({ name: "High Volume Event", from: "", to: "" }); changed(); renderLists(); });
  }

  /* ---------- header ---------- */
  function renderHeader() {
    const b = balNow(), A = S.accrual;
    const u = usableUpt(b.upt);
    const nm = callName();
    const hl = $("hdrTitle");
    hl.textContent = L.greet === "time" ? `${greetWord()}${nm ? ", " + nm : ""}` : nm ? `Hi, ${nm}` : "Hi there";
    // A long greeting gets smaller and can take two lines instead of being cut off.
    const hn = hl.textContent.length;
    hl.classList.toggle("len-m", hn > 13 && hn <= 19); hl.classList.toggle("len-l", hn > 19);
    paintHeadPic();
    slimHdr();
    const hd = $("hdrDate"), dt = new Date();
    hd.textContent = dt.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
    // On a narrow screen (or with big text) "Fri, Dec 18" fits on one line where "Friday, December 18" wouldn't.
    if (hd.scrollWidth > hd.clientWidth + 1) hd.textContent = dt.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
    timelyMood();
    let hu = $("hdrUptV");
    if (!hu) { $("hdrUpt").innerHTML = '<span id="hdrUptV"></span><small class="muted" id="hdrUptU"></small>'; hu = $("hdrUptV"); }
    odoText(hu, DS(b.upt));
    $("hdrUptU").textContent = u !== b.upt ? ` ${DS(u)} usable` : "";
    odoText($("hdrFlex"), DS(b.flex));
    odoText($("hdrStd"), DS(b.standard));
    [["upt", b.upt], ["flex", b.flex], ["standard", b.standard]].forEach(([k, v]) => { const el = qs(`.balance-strip [data-bal="${k}"]`); if (el) { const tl = leftTone(k, v); if (el.dataset.tl !== tl) el.dataset.tl = tl; } });
    let warn = "";
    if (A.uptCapMin > 0) {
      if (b.upt >= A.uptCapMin) warn = `⚠️ UPT is at the ${D(A.uptCapMin)} cap. Anything you earn now is lost until you use some.`;
      else {
        const r = T.projectRange(today(), today() + 56, S, DAYS, today(), true);
        if (r.capDate != null) warn = `⚠️ At your schedule, UPT reaches the ${D(A.uptCapMin)} cap on ${fmtD(r.capDate)}.`;
      }
    }
    $("capWarn").textContent = warn;
    $("capWarn").classList.toggle("hidden", !warn);
    $("setupBanner").classList.toggle("hidden", !!S.setupDone || simpleOn());
    if ($("finishSetup")) $("finishSetup").classList.toggle("hidden", !!S.setupDone); // Settings saves on its own once setup is done
    // 12.09: only when the balances are more than a week old (the tiles show them; the date matters once it's stale).
    const lu = $("lastUpdated"), asOf = S.balances.asOf ? T.dnum(S.balances.asOf) : null, age = asOf == null ? 0 : today() - asOf;
    lu.textContent = age > 7 ? `Balances last set ${fmtD(asOf, true)}, ${age} days ago. Tap one to update it.` : "";
    lu.classList.toggle("hidden", age <= 7);
  }

  /* ---------- plan ---------- */
  function renderPlanInputs() {
    const p = U.plan;
    $("pStart").value = p.start; $("pEnd").value = p.end; $("pLunch").value = p.lunch;
    $("pMet").checked = !!p.met; $("pGrace").checked = !!p.grace; $("pAll").checked = !!p.useAll; $("pDesired").value = p.desired;
    $("pUseUpt").checked = p.useUpt; $("pUseFlex").checked = p.useFlex; $("pUseStd").checked = p.useStd;
    $("pSameUpt").checked = p.sameUpt !== false; $("pSameUpt").disabled = !p.useUpt; $("pSameUptChip").classList.toggle("off", !p.useUpt);
    renderPlanUse();
    $("pProtect").value = p.protect; $("pOrder").value = (p.uptFirst !== false ? "upt|" : "paid|") + (p.order === "standard_first" ? "standard_first" : "flex_first");
    qsa("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === U.mode));
    $("desiredWrap").classList.toggle("hidden", U.mode !== "desired");
    const a = U.att;
    $("aIn").value = a.in; $("aOut").value = a.out; $("aTookLunch").checked = a.took; $("aLunchOut").value = a.lo; $("aLunchIn").value = a.li;
    $("aLunchFields").classList.toggle("hidden", !a.took);
    // Day chips: Today, your next 4 shifts, and "Other" for any date.
    const pd = planDay(), quick = nextShiftDays(4);
    const other = pd > today() && quick.indexOf(pd) < 0;
    $("pDay").min = T.dstr(today()); $("pDay").value = T.dstr(pd);
    $("pDayWrap").classList.toggle("hidden", !(other || dayPicking));
    const chip = (key, label, on) => `<button type="button" class="chip${on ? " on" : ""}" data-pday="${key}" aria-pressed="${on}">${label}</button>`;
    $("pDayQuick").innerHTML = chip("today", "Today", pd === today() && !dayPicking)
      + quick.map((dn) => chip(T.dstr(dn), `${T.WEEKDAYS[T.weekday(dn)]} ${T.parts(dn).d}`, dn === pd && !dayPicking)).join("")
      + chip("other", other ? `📅 ${T.fmtDate(pd, { noWeekday: true })}` : "📅 Other", other || dayPicking);
    const row = $("pDayQuick"), on = qs(".chip.on", row);
    if (on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = Math.max(0, on.offsetLeft - 16);
  }
  // What the planner counts, in one line: only what's on ("● UPT ● Flexible ● Standard · +UPT earned").
  // Edit opens every option; what you turn off stays hidden until you tap Edit again.
  function renderPlanUse() {
    if ($("pUseBox").open) { $("pUseSummary").textContent = "What to count"; return; }
    const p = U.plan, kinds = [["useUpt", "upt", "UPT"], ["useFlex", "flex", "Flexible"], ["useStd", "std", "Standard"]].filter((k) => p[k[0]]);
    const extra = [[p.useUpt && p.sameUpt !== false, "+UPT earned"], [p.met, "MET +1h"], [p.grace, "Grace"], [p.useAll, "Every minute"]].filter((x) => x[0]).map((x) => x[1]);
    $("pUseSummary").innerHTML = (kinds.length ? kinds.map(([, c, n]) => `<span class="use-k"><span class="dot ${c}"></span>${n}</span>`).join("") : '<span class="late">No time picked</span>')
      + (extra.length ? `<span class="use-x">${extra.map(esc).join(" · ")}</span>` : "");
  }
  let dayPicking = false; // "Other" tapped: show the date box until a day is chosen
  // The day being planned: today, or a future day picked with "Plan a future day".
  function planDay() {
    const p = U.plan, t = today();
    if (!p.dayOn || !p.day) return t;
    const dn = T.dnum ? T.dnum(p.day) : null;
    return dn != null && dn > t ? dn : t;
  }
  // Balances you'll have when that day's shift starts (everything earned and used before then counted).
  function balOn(dn) { return T.shiftBalances(Math.max(dn, today()), S, DAYS, today()).bal; }
  function laterOn(dn) { return T.shiftBalances(Math.max(dn, today()), S, DAYS, today()).later; }
  function nextShiftDays(n) {
    const out = [];
    for (let dn = today() + 1; dn <= today() + 21 && out.length < n; dn++) if (T.dayPlan(dn, S, DAYS).working) out.push(dn);
    return out;
  }
  function planOpts(extra) {
    const p = U.plan, sc = S.schedule;
    return Object.assign({
      start: p.start, end: p.end, lunchStart: p.lunch, lunchMin: sc.lunchMin, met: p.met, metMin: sc.metMin, grace: p.grace,
      sosGrace: sc.sosGrace, eosGrace: sc.eosGrace, lunchGrace: sc.lunchGrace, block: S.accrual.uptBlock, s: S,
      bal: balOn(planDay()), later: laterOn(planDay()),
      use: { upt: p.useUpt, flex: p.useFlex, standard: p.useStd }, sameShiftUpt: p.sameUpt !== false, protect: p.protect, order: p.order, uptFirst: p.uptFirst !== false,
      mode: U.mode, desired: p.desired, otAfter: S.pay.dailyOtAfterMin,
      // Quarter-hour leave times unless "Use every minute" is on; Settings → Safeguards are never planned past.
      step: p.useAll ? 1 : 15, keep: S.safeguard,
    }, extra || {});
  }
  // A shift as a bar: work, lunch, and the time off it uses (or the time that's charged), with pins for when you leave or punch.
  const SB_NAMES = { work: "Work", lunch: "Lunch", upt: "UPT", flex: "Flexible PTO", std: "Standard PTO", grace: "Grace (nothing needed)", miss: "Charged as UPT" };
  // keyHide: kinds left out of the color key (the Plan's "What to put in" list names the time-off colors).
  function shiftBar(a, z, segs, pins, label, keyHide) {
    const len = z - a; if (!(len > 0)) return "";
    const x = (m) => Math.max(0, Math.min(100, ((m - a) / len) * 100)), used = [];
    const bars = segs.filter((g) => g[2] > g[1]).map((g) => { if (used.indexOf(g[0]) < 0) used.push(g[0]); return `<i class="sb-${g[0]}" style="left:${x(g[1]).toFixed(2)}%;width:${(x(g[2]) - x(g[1])).toFixed(2)}%"></i>`; }).join("");
    const mid = Math.ceil(a / 1440) * 1440;
    const pin = (q) => { const at = x(q.at); return `<span class="sb-pin${at < 14 ? " l" : at > 86 ? " r" : ""}" style="left:${at.toFixed(2)}%"><b>${esc(q.label)}</b></span>`; };
    const order = ["work", "lunch", "upt", "flex", "std", "grace", "miss"];
    return `<div class="sbar-wrap" role="img" aria-label="${esc(label)}"><div class="sbar${(pins || []).length ? " pinned" : ""}"><div class="sb-track">${bars}${mid > a && mid < z ? `<span class="sb-mid" style="left:${x(mid).toFixed(2)}%"></span>` : ""}</div>${(pins || []).map(pin).join("")}</div>
      <div class="sb-ends"><span>${C(a)}</span>${mid > a && mid < z && x(mid) > 18 && x(mid) < 82 ? `<span class="sb-midl" style="left:${x(mid).toFixed(2)}%">12 AM</span>` : ""}<span>${C(z)}</span></div>
      ${(() => { const ks = order.filter((k) => used.indexOf(k) >= 0 && (keyHide || []).indexOf(k) < 0); return ks.length ? `<div class="sb-key">${ks.map((k) => `<span><i class="sb-${k}"></i>${SB_NAMES[k]}</span>`).join("")}</div>` : ""; })()}</div>`;
  }
  function planBarHtml(r, slots, offAll) {
    const sh = r.shift; if (!sh) return "";
    const a = sh.start, z = sh.end, leave = offAll ? a : Math.max(a, Math.min(r.leaveAt != null ? r.leaveAt : r.target, z));
    const segs = [];
    if (leave > a) {
      if (sh.le > sh.ls && sh.ls < leave) { segs.push(["work", a, Math.min(sh.ls, leave)]); segs.push(["lunch", sh.ls, Math.min(sh.le, leave)]); if (leave > sh.le) segs.push(["work", sh.le, leave]); }
      else segs.push(["work", a, leave]);
    }
    const sl = (slots || []).slice().sort((p, q) => p.from - q.from);
    // Time between leaving and the end that no time off covers: lunch, or the end-of-shift grace window.
    const free = (p, q) => {
      if (q <= p) return;
      const l1 = Math.max(p, sh.ls), l2 = Math.min(q, sh.le);
      if (sh.le > sh.ls && l2 > l1) { free(p, l1); segs.push(["lunch", l1, l2]); free(l2, q); return; }
      segs.push(["grace", p, q]);
    };
    let cur = leave;
    sl.forEach((g) => { free(cur, g.from); cur = Math.max(cur, g.to); });
    free(cur, z);
    sl.forEach((g) => segs.push([g.kind === "standard" ? "std" : g.kind, g.from, g.to]));
    const NM = { upt: "UPT", flex: "Flexible PTO", standard: "Standard PTO" };
    const label = `Your shift, ${C(a)} to ${C(z)}: ${offAll ? "all of it off" : `work until ${C(leave)}`}${sl.length ? ", then " + sl.map((g) => `${NM[g.kind]} ${C(g.from)} to ${C(g.to)}`).join(", ") : ""}.`;
    return shiftBar(a, z, segs, offAll || leave >= z ? [] : [{ at: leave, label: `Leave ${C(leave)}` }], label, sl.length ? ["upt", "flex", "std"] : null);
  }
  function attBarHtml(r) {
    if (r.ain == null || r.aout == null || !(r.aout > r.ain)) return "";
    const a = Math.min(r.start, r.ain), z = Math.max(r.end, r.aout), segs = [];
    if (r.lo != null && r.li != null && r.li > r.lo) { segs.push(["work", r.ain, Math.min(r.lo, r.aout)]); segs.push(["lunch", Math.max(r.lo, r.ain), Math.min(r.li, r.aout)]); if (r.aout > r.li) segs.push(["work", Math.max(r.li, r.ain), r.aout]); }
    else segs.push(["work", r.ain, r.aout]);
    (r.gaps || []).forEach((g) => segs.push(["miss", g[0], g[1]]));
    const pins = [{ at: r.ain, label: `In ${C(r.ain)}` }];
    if (r.aout - r.ain > (z - a) * 0.3) pins.push({ at: r.aout, label: `Out ${C(r.aout)}` });
    return shiftBar(a, z, segs, pins, `Clocked in ${C(r.ain)}, out ${C(r.aout)}, for a shift of ${C(r.start)} to ${C(r.end)}${r.total ? `, ${D(r.total)} charged` : ""}.`);
  }
  function renderPlan() {
    const p = U.plan;
    if (T.parseTime(p.start) == null || T.parseTime(p.end) == null || T.parseTime(p.lunch) == null) return;
    const r = T.leavePlan(planOpts());
    $("pShiftSummary").textContent = `${C(r.shift.start)} → ${C(r.shift.end)}${p.met ? " (MET)" : ""} · Lunch ${C(r.shift.ls)}–${C(r.shift.le)}${p.grace ? " · Grace on" : ""}`;
    const box = $("pResult");
    if (r.error) { box.innerHTML = ""; return; }
    if (r.outside) {
      box.innerHTML = `<div class="hero-result neutral"><div class="kicker">Outside your shift</div><div class="big">${C(r.target)}</div><p>Choose a time between ${C(r.shift.start)} and ${C(r.shift.end)}.</p></div>`;
      return;
    }
    const rate = +S.pay.base || 0;
    const notes = [];
    const pd = planDay(), bal0 = balOn(pd), later0 = laterOn(pd);
    // Safeguards that apply here (for the balances turned on above).
    const kp = S.safeguard || {}, kparts = [["UPT", p.useUpt && kp.upt], ["Flexible", p.useFlex && kp.flex], ["Standard", p.useStd && kp.standard]].filter((x) => +x[1] > 0);
    const co = T.callOffPlan(planOpts({ mode: "earliest" }));
    const dayTag = pd > today() ? ` ${T.fmtDate(pd, { weekday: true })}` : "";
    let html;
    const callOff = U.mode !== "desired" && co.ok;
    const plan = callOff ? co.plan : r.ok ? r.plan : r.earliestPlan;
    if (r.ok) {
      const kicker = (U.mode === "desired" ? "Yes, you can leave at" : "Earliest you can leave") + dayTag;
      const bz = bal0.upt + bal0.flex + bal0.standard;
      const msg = r.required === 0
        ? (r.inGrace ? `Inside the ${S.schedule.eosGrace || 5}-minute end-of-shift grace window, so no PTO or UPT is needed.${bz <= 0 && U.mode !== "desired" ? " Your balances are at 0, so this is as early as you can go." : ""}` : "No time off is needed.")
        : `Covering ${D(r.required)} from your punch to the end of the shift.`;
      html = `<div class="hero-result"><div class="kicker">${kicker}</div><div class="big">${C(r.target)}</div><p>${msg}${U.mode !== "desired" && r.exactEarliest < r.target ? `<br><small>Rounded up to the quarter hour. <b>Use every minute</b> gives ${C(r.exactEarliest)}.</small>` : ""}</p></div>`;
      if (callOff) html = `<div class="hero-result"><div class="kicker">You have enough to${dayTag}</div><div class="big">Call off</div><p>the whole shift: ${D(co.need)} of paid time, entered as shown below.</p></div>`;
    } else {
      html = `<div class="hero-result bad"><div class="kicker">Not enough time for ${C(r.target)}${dayTag}</div><div class="big">${C(r.earliest)}</div><p>That's the earliest you can leave. You're short ${D(r.short)} for ${C(r.target)}${kparts.length ? " after your safeguards" : ""}.</p></div>`;
    }
    // What to put in, by time.
    const slots = U.mode !== "desired" && co.ok ? co.slots : r.slots;
    html += planBarHtml(r, slots, callOff);
    if (slots && slots.length) {
      const NM = { upt: "UPT", flex: "Flexible PTO", standard: "Standard PTO" };
      const rows = [];
      slots.forEach((x) => { const l = rows[rows.length - 1]; if (l && l.kind === x.kind) { l.parts.push(x); l.min += x.to - x.from; } else rows.push({ kind: x.kind, parts: [x], min: x.to - x.from, charged: x.charged }); });
      html += `<div class="slots-box"><b>What to put in</b><ul class="slots">${rows.map((x) => `<li><span class="dot ${x.kind === "standard" ? "std" : x.kind}"></span>${NM[x.kind]}: <b>${x.parts.map((q) => `${C(q.from)}–${C(q.to)}`).join(", ")}</b> <span class="muted">(${D(x.min)}${x.charged && x.charged !== x.min ? `, charged ${D(x.charged)}` : ""})</span></li>`).join("")}</ul></div>`;
    }
    // A short, plain summary instead of a wall of number boxes.
    const kv = [];
    if (plan) {
      const bn = bal0;
      // 12.09: today's balances are in the tiles up top; a later day shows what you'll have by then.
      const kSafe = kparts.length ? `Safeguards keep ${kparts.map((x) => `${DS(+x[1])} ${x[0]}`).join(" · ")}` : "";
      if (pd > today()) kv.push(["You'll have by then", `UPT ${DS(bn.upt)} · Flexible ${DS(bn.flex)} · Standard ${DS(bn.standard)}<br><b>Total ${DS(bn.upt + bn.flex + bn.standard)}</b>${kSafe ? `<br><small>${kSafe}</small>` : ""}`]);
      else if (kSafe) kv.push(["Safeguards", kSafe]);
      if (later0 && (later0.flex + later0.standard)) kv.push(["Posts at 12:00 AM", `+${DS(later0.flex)} Flexible · +${DS(later0.standard)} Standard<br><small>Only for time after midnight</small>`]);
      const used = [["upt", "UPT", plan.upt], ["flex", "Flexible", plan.flex], ["std", "Standard", plan.standard]].filter((x) => x[2] > 0);
      if (!(slots && slots.length) || !used.length) kv.push(["Uses", used.length ? used.map((x) => `<span class="dot ${x[0]}"></span>${DS(x[2])} ${x[1]}`).join("<br>") : "Nothing", used.length ? "bad" : "good"]);
      const lx = later0 || { flex: 0, standard: 0 };
      const earnedIn = callOff ? 0 : r.sameShiftUpt || 0;
      // PTO left past the safeguards while UPT is used: say why it can't get you out earlier.
      const spare = (p.useFlex ? Math.max(0, bn.flex + lx.flex - plan.flex - (+kp.flex || 0)) : 0) + (p.useStd ? Math.max(0, bn.standard + lx.standard - plan.standard - (+kp.standard || 0)) : 0);
      const why = !callOff && U.mode !== "desired" && r.ok && plan.upt > 0 && spare > 0 && r.exactEarliest >= r.target
        ? `<br><small>${D(spare)} of PTO is left: UPT only goes in 15-minute blocks${lx.flex + lx.standard ? " and PTO that posts at 12:00 AM only covers time after midnight" : ""}, so using it wouldn't get you out any earlier.</small>` : "";
      const lu = Math.max(0, bn.upt + earnedIn - plan.upt), lf = bn.flex + lx.flex - plan.flex, ls = bn.standard + lx.standard - plan.standard;
      kv.push(["Left after", `UPT ${leftHtml("upt", lu, DS(lu))} · Flexible ${leftHtml("flex", lf, DS(lf))} · Standard ${leftHtml("standard", ls, DS(ls))}${why}`]);
      if (plan.over) notes.push(`UPT rounds up to 15-minute blocks, so ${D(plan.over)} extra is charged.`);
    }
    const wk = callOff ? 0 : r.worked;
    kv.push(["You'll work", callOff ? "Nothing (the shift is off)" : `${DS(r.worked)} · earns ${DS(r.earned)} UPT`]);
    if (rate) kv.push(["Pay", `${M((wk / 60) * (rate + diffRate()))} for time worked${plan && plan.flex + plan.standard ? ` + ${M(((plan.flex + plan.standard) / 60) * (rate + (S.pay.diffOnPto ? diffRate() : 0)))} PTO` : ""}`, "good"]);
    html += `<dl class="kv">${kv.map((x) => `<div><dt>${x[0]}</dt><dd class="${x[2] || ""}">${x[1]}</dd></div>`).join("")}</dl>`;
    if (r.lunchSafe) notes.push(`Your time runs out at ${C(r.lunchSafe.from)}, during lunch (${C(r.shift.ls)}–${C(r.shift.le)}). You'd clock back in at ${C(r.shift.le)}, so clock out at ${C(r.lunchSafe.to)} to be safe.`);
    if (r.duringLunch) notes.push(`${C(r.target)} is during lunch (${C(r.shift.ls)}–${C(r.shift.le)}). You'd clock back in at ${C(r.shift.le)}, so clock out at ${C(r.duringLunch)} to be safe, or leave at ${C(r.shift.ls)} when lunch starts.`);
    if (r.beforeLunch) notes.push("You leave before lunch, so the 30-minute lunch is part of the absence and isn't subtracted.");
    if (!callOff && r.sameShiftUpt && r.required > 0) notes.push(`Includes the ${D(r.sameShiftUpt)} UPT you earn before you leave: it's added when you clock out, so it counts toward this shift. Turn off <b>+UPT earned this shift</b> to leave it out.`);
    if (!callOff && p.useUpt && p.sameUpt === false && r.required > 0 && r.earned > 0) notes.push(`Not counting the ${D(r.earned)} UPT you'd earn this shift (<b>+UPT earned this shift</b> is off).`);
    if (p.grace && r.required > 0) notes.push("Grace doesn't stack with PTO/UPT: outside the end-of-shift grace window, the full gap to the end of the shift is covered.");
    if (!p.useUpt || !p.useFlex || !p.useStd) notes.push("Some balances are turned off above.");
    if (pd > today()) notes.push(`Balances are projected to the start of your shift on ${fmtD(pd)}: what you earn before then is added (weekly PTO posts at 12:00 AM on its day), and time off already planned on the calendar is taken out. UPT from that shift itself only counts after you clock out.`);
    if (later0 && (later0.flex + later0.standard)) notes.push("PTO that posts at 12:00 AM during this shift can only cover time after midnight, so it's placed at the end of the shift.");
    if (notes.length) html += `<details class="why"><summary>How this was figured</summary><p>${notes.join(" ")}</p></details>`;
    box.innerHTML = html;
    $("pOptsSummary").textContent = `${{ upt: "Save UPT", flex: "Save Flexible", standard: "Save Standard" }[p.protect] || ""} · ${(p.uptFirst !== false ? ["UPT"] : []).concat(p.order === "standard_first" ? ["Standard", "Flexible"] : ["Flexible", "Standard"], p.uptFirst !== false ? [] : ["UPT"]).join(" → ")}`;
  }
  function renderAttendance() {
    const a = U.att;
    if ([a.in, a.out].some((x) => T.parseTime(x) == null)) return;
    const r = T.attendance(planOpts({ in: a.in, out: a.out, tookLunch: a.took, lunchOut: a.lo, lunchIn: a.li }));
    const head = r.charge
      ? `<div class="hero-result bad"><div class="kicker">UPT charge</div><div class="big">${D(r.charge)}</div><p>${D(r.total)} uncovered, rounded up to 15-minute blocks.</p></div>`
      : `<div class="hero-result"><div class="kicker">UPT charge</div><div class="big">None</div><p>No uncovered time${U.plan.grace ? " (grace windows applied)" : ""}.</p></div>`;
    const notes = [];
    if (r.early) notes.push(`You clocked in ${D(r.early)} early: that time earns UPT but doesn't offset other gaps.`);
    if (r.ot) notes.push(`Worked past ${D(S.pay.dailyOtAfterMin)}: ${D(r.ot)} counts as overtime.`);
    $("aResult").innerHTML = head + attBarHtml(r) + `<div class="stats">
      ${stat("Late start", D(r.sos), r.sos ? "bad" : "")}
      ${stat("Lunch gap", D(r.lunch), r.lunch ? "bad" : "")}
      ${stat("Left early", D(r.eos), r.eos ? "bad" : "")}
      ${stat("Actually worked", D(r.worked))}
      ${stat("UPT earned", D(r.earned), "gain")}
    </div>` + (notes.length ? `<p class="note">${notes.join(" ")}</p>` : "");
  }

  /* ---------- ranges ---------- */
  function presetRange(kind) {
    const t = today(), p = T.parts(t);
    if (kind === "week") { const ws = T.weekStartOf(t, S.payroll.weekStart); return [ws, ws + 6]; }
    if (kind === "month") { const f = T.fromYMD(p.y, p.m, 1); return [f, f + T.daysInMonth(p.y, p.m) - 1]; }
    if (kind === "3m") return [t, T.addMonths(t, 3) - 1];
    if (kind === "year") return [t, T.addMonths(t, 12) - 1];
    return null;
  }
  function ensureRange(rangeKey, fromKey, toKey) {
    if (U[rangeKey] !== "custom" || U[fromKey] == null || U[toKey] == null) {
      const r = presetRange(U[rangeKey] === "custom" ? "month" : U[rangeKey]);
      U[fromKey] = T.dstr(r[0]); U[toKey] = T.dstr(r[1]);
    }
    return [T.dnum(U[fromKey]), T.dnum(U[toKey])];
  }

  /* ---------- earn ---------- */
  function renderEarn() {
    const [from, to] = ensureRange("earnRange", "eFrom", "eTo");
    $("eFrom").value = U.eFrom; $("eTo").value = U.eTo;
    qsa('[data-range-for="earn"] button').forEach((b) => b.classList.toggle("active", b.dataset.range === U.earnRange));
    $("eDates").classList.toggle("hidden", U.earnRange !== "custom"); // 12.09: the dates are written out below for the others
    if (to < from) { $("eResult").innerHTML = `<p class="note warn">The end date is before the start date.</p>`; return; }
    const r = T.projectRange(from, to, S, DAYS, today(), true);
    let html = `<p class="muted small">${fmtD(from, true)} – ${fmtD(to, true)} · <b>${r.shifts} shift${r.shifts === 1 ? "" : "s"}</b> · ${D(r.worked)} worked</p>`;
    // One small table: what you earn, and what you'll have at the end.
    const eb = r.endBal;
    html += `<table class="mini"><tr><th></th><th>You earn</th>${eb ? `<th>You'll have</th>` : ""}</tr>
      <tr><td><span class="dot upt"></span>UPT</td><td class="gain">+${DS(r.upt)}</td>${eb ? `<td>${DS(eb.upt)}</td>` : ""}</tr>
      <tr><td><span class="dot flex"></span>Flexible</td><td class="gain">+${DS(r.flex)}</td>${eb ? `<td>${DS(eb.flex)}</td>` : ""}</tr>
      <tr><td><span class="dot std"></span>Standard</td><td class="gain">+${DS(r.std)}</td>${eb ? `<td>${DS(eb.std)}</td>` : ""}</tr>
      <tr class="tot"><td>Total</td><td class="gain">+${DS(r.upt + r.flex + r.std)}</td>${eb ? `<td></td>` : ""}</tr></table>`;
    if (r.uptUsed || r.flexUsed || r.stdUsed) html += `<p class="note">Planned use in this range: UPT ${D(r.uptUsed)}, Flexible ${D(r.flexUsed)}, Standard ${D(r.stdUsed)} (from the calendar).</p>`;
    if (r.endBal) html += `<p class="muted small">“You'll have” is your balance on ${fmtD(to, true)}${T.autoAdds(S) ? "" : ", counting what you'll earn from today on. Your balances themselves only change when you type them in"}.</p>`;
    else html += `<p class="note">This range is before your balances' date (${fmtD(r.asOf)}), so only earnings are shown.</p>`;
    if (r.lost > 0) html += `<p class="note warn">⚠️ UPT reaches the ${D(S.accrual.uptCapMin)} cap on <b>${fmtD(r.capDate, true)}</b>. About <b>${D(r.lost)}</b> would be lost unless you use some.</p>`;
    if (r.holidays.length) html += `<p class="note">★ Paid holidays in range: ${r.holidays.map((h) => `${esc(h.name)} (${fmtD(h.dn)})`).join(", ")}.</p>`;
    // Each bank's cell: what that week adds (green), and the balance at the end of the week under it.
    const hm = (m) => { m = Math.round(m); const h = Math.floor(Math.abs(m) / 60), mm = Math.abs(m) % 60; return (m < 0 ? "−" : "") + (h ? `${h}h${mm ? ` ${mm}m` : ""}` : `${mm}m`); };
    const cell = (add, bal, mark = "") => `<td><span class="gain">+${hm(add)}${mark}</span>${bal == null ? "" : `<br><span class="wk-bal">${hm(bal)}</span>`}</td>`;
    const hasGrant = r.weeks.some((w) => w.grant);
    html += `<details class="paycheck"><summary><span>Week by week</span><span class="muted">${r.weeks.length} weeks ▾</span></summary><div class="table-wrap"><table class="table wk">
      <tr><th>Week of</th><th>UPT</th><th>Flex</th><th>Std</th></tr>
      ${r.weeks.map((w) => `<tr><td><b>${T.fmtDate(w.ws, { noWeekday: true })}</b><br><span class="wk-bal">${w.shifts} shift${w.shifts === 1 ? "" : "s"} · ${+(w.worked / 60).toFixed(1)}h${w.days < 7 ? `<br>${w.days} of 7 days` : ""}</span></td>${cell(w.upt, w.bal && w.bal.upt)}${cell(w.flex, w.bal && w.bal.flex, w.grant ? "★" : "")}${cell(w.std, w.bal && w.bal.std)}</tr>`).join("")}
    </table></div><p class="muted small">The top number is what the week adds; the one under it is your balance at the end of that week${r.uptUsed || r.flexUsed || r.stdUsed ? " (after time you've planned to use)" : ""}. Flexible and Standard PTO post at 12:00 AM Saturday.${hasGrant ? ` ★ The week with Jan 1 includes the ${hm(+S.accrual.flexYearGrant || 0)} yearly Flexible grant.` : ""}</p></details>`;
    $("eResult").innerHTML = html;
    renderGoal();
  }
  function renderGoal() {
    const target = Math.round((+$("gHours").value || 0) * 60);
    const kind = $("gKind").value;
    const r = T.whenHave(kind, target, S, DAYS, today());
    const name = { flex: "Flexible PTO", standard: "Standard PTO", upt: "UPT" }[kind];
    if (kind === "upt" && target > S.accrual.uptCapMin && S.accrual.uptCapMin > 0) { $("gResult").innerHTML = `<p class="note warn">UPT can't go above ${D(S.accrual.uptCapMin)}.</p>`; return; }
    if (!r) { $("gResult").innerHTML = `<p class="note warn">Not within the next 3 years at your current schedule.</p>`; return; }
    const weeks = Math.max(0, Math.round((r.dn - today()) / 7));
    $("gResult").innerHTML = r.already
      ? `<div class="hero-result"><div class="kicker">${name}</div><div class="big">Already there</div><p>You have at least ${D(target)} now.</p></div>`
      : `<div class="hero-result"><div class="kicker">You'll have ${D(target)} of ${name} on</div><div class="big big-date">${fmtD(r.dn, true)}</div><p>About ${weeks} week${weeks === 1 ? "" : "s"} from now, if you don't use any first.</p></div>`;
  }

  /* ---------- pay ---------- */
  /* ---------- the helper: Timely, or the character you picked in the Timely studio ---------- */
  const botCfg = () => TB.clean(S && S.bot);
  const botName = () => TB.nameOf(S && S.bot);
  const voice = () => botCfg().voice;
  let moodAuto = "happy", moodTemp = null, moodTimer = null, botSig = "";
  // lookTemp: a change to the button's look for a moment (glasses off, another hat for a while; see fun.js).
  // funHold: a silly moment is drawing the button itself, so it's left alone until it ends.
  let lookTemp = null, funHold = false, funSig = "";
  // The mood showing now: a quick reaction (thinking, excited…), the one you locked in, or what the day calls for.
  function botMood() {
    if (moodTemp) return moodTemp;
    const b = botCfg();
    return b.mood !== "auto" ? b.mood : moodAuto;
  }
  // The helper's drawing. opts.mood forces a mood (the studio's previews).
  function timely(cls, opts) {
    return TB.svg(Object.assign({}, botCfg(), { mood: botMood(), accent: ACC }, opts || {}, { cls: cls || "" }));
  }
  // Redraw the helper everywhere it shows when its look or mood changed.
  function paintBot(force) {
    const b = botCfg(), fs = [b.silly, b.funOften, b.fidget].join();
    if (fs !== funSig) { funSig = fs; if (window.TBFun) window.TBFun.plan(); } // the fun settings changed (here or on another device)
    const sig = JSON.stringify([b, botMood(), ACC, lookTemp, funHold, new Date().toDateString()]);
    if (!force && sig === botSig) return;
    botSig = sig;
    const put = (el, cls, over) => {
      if (!el) return;
      const was = qs(".timely.talking", el);
      el.innerHTML = timely(cls, over);
      if (was && el.firstElementChild) el.firstElementChild.classList.add("talking");
    };
    if (!funHold) put($("fabBot"), "t-float", lookTemp);
    put($("askHeadIcon"), "t-head"); put($("tabBotIc"), "t-tab"); put($("tBubbleIc"), "");
    const ptr = qs(".ptr"); if (ptr) ptr.innerHTML = timely("");
    const nm = botName();
    if ($("askTitleText")) $("askTitleText").textContent = paneHead(nm);
    if ($("tabBotName")) $("tabBotName").textContent = `Ask ${nm}`;
    qsa("[data-botname]").forEach((el) => { el.textContent = nm; });
    if (typeof askInputMode === "function" && $("askInput")) askInputMode();
    const card = $("botCard"); if (card && card.open) botStage();
  }
  /* ---------- the helper's idle life: it looks around or yawns when things are quiet, waves when you come back,
     and its eyes follow your taps ---------- */
  let idleT = null, lastAct = Date.now(), awayAt = 0, eyeT = null;
  // The button is fixed in place, so offsetParent is always null: check its size and whether it's tucked away instead.
  const fabShown = (f) => !!f && f.offsetWidth > 0 && !document.body.classList.contains("fab-away");
  function playIdle(cls, ms) {
    const f = $("askFab"); if (noFx() || !fabShown(f)) return;
    f.classList.remove(cls); void f.offsetWidth; f.classList.add(cls);
    setTimeout(() => f.classList.remove(cls), ms);
  }
  function idleLoop() {
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const quiet = Date.now() - lastAct > 20000;
      if (quiet && !document.hidden && !document.body.classList.contains("chat-open") && !modal && !moodTemp && !funBusy()) {
        const r = Math.random();
        if (r < 0.45) playIdle("idle-look", 2700);
        else if (r < 0.75 && !lessFx()) { if (botCfg().mood === "auto") flashMood("sleepy", 2600); playIdle("idle-yawn", 2600); }
        else playIdle(lessFx() ? "idle-look" : "idle-hop", lessFx() ? 2700 : 1000);
      }
      idleLoop();
    }, 15000 + Math.random() * 15000);
  }
  const funBusy = () => !!(window.TBFun && window.TBFun.busy());
  // force: a silly moment waves on purpose (a friend came to visit).
  function botWave(force) {
    const f = $("askFab"); if (noFx() || !fabShown(f) || document.body.classList.contains("chat-open") || (force !== true && funBusy())) return;
    if (!f.querySelector(".fab-hand")) f.insertAdjacentHTML("beforeend", '<span class="fab-hand" aria-hidden="true">👋</span>');
    playIdle("idle-wave", 1900);
  }
  function wireIdle() {
    // Back after a while (switched apps, or opened the app again): a wave.
    const KEY_SEEN = "timebank-seen";
    let seen = 0; try { seen = +localStorage.getItem(KEY_SEEN) || 0; } catch (_) { /* storage blocked */ }
    if (Date.now() - seen > 3600e3) setTimeout(botWave, 1800);
    const markSeen = () => { try { localStorage.setItem(KEY_SEEN, String(Date.now())); } catch (_) { /* storage blocked */ } };
    markSeen();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { awayAt = Date.now(); markSeen(); if (window.TBFun) window.TBFun.reset(); return; }
      if (awayAt && Date.now() - awayAt > 90e3) { setTimeout(botWave, 600); worryTill = 0; moodNext = 0; }
      awayAt = 0; lastAct = Date.now();
      timelyMood();
    });
    // Its eyes look toward where you tap.
    document.addEventListener("pointerdown", (e) => {
      lastAct = Date.now();
      const f = $("askFab"); if (!f || noFx() || (e.target.closest && e.target.closest("#askFab"))) return;
      const r = f.getBoundingClientRect(); if (!r.width) return;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
      f.style.setProperty("--ex", `${((dx / d) * 2.4).toFixed(2)}px`); f.style.setProperty("--ey", `${((dy / d) * 1.8).toFixed(2)}px`);
      f.classList.add("eyes-follow");
      clearTimeout(eyeT); eyeT = setTimeout(() => f.classList.remove("eyes-follow"), 1800);
    }, { capture: true, passive: true });
    document.addEventListener("keydown", () => { lastAct = Date.now(); }, true);
    window.addEventListener("scroll", () => { lastAct = Date.now(); }, { passive: true });
    idleLoop();
  }
  // A quick reaction: excited after a payment, thinking while it answers, surprised at something new.
  function flashMood(m, ms) {
    if (botCfg().mood !== "auto" && m !== "thinking") return;
    moodTemp = m; paintBot();
    clearTimeout(moodTimer);
    moodTimer = setTimeout(() => { moodTemp = null; paintBot(); }, ms || 2500);
  }

  /* ---------- the helper's silly side (fun.js): silly moments and playing with its accessories ---------- */
  // auto: started by the timer, so only while you're not doing anything (no typing, no scrolling, no taps for a few seconds).
  function funCanPlay(auto) {
    if (simpleOn()) return false; // 12.17: no silly moments in Simple mode
    const b = document.body, f = $("askFab");
    if (document.hidden || !f || !f.offsetWidth || modal || chatOpen() || pinBusy || b.classList.contains("gate-mode") || b.classList.contains("fab-off")) return false;
    if (($("tour") && !$("tour").classList.contains("hidden")) || ($("sheetWrap") && !$("sheetWrap").classList.contains("hidden"))) return false;
    if (!auto) return true;
    const ae = document.activeElement, typing = ae && ae.matches && ae.matches('textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="range"]):not([type="color"])');
    return !b.classList.contains("fab-away") && !f.classList.contains("dragging") && Date.now() - lastAct > 4000 && !typing;
  }
  function wireFun() {
    if (!window.TBFun) return;
    window.TBFun.init({
      fab: () => $("askFab"), bot: () => $("fabBot"),
      draw: (over) => timely(over && over.cls != null ? over.cls : "t-float", Object.assign({}, lookTemp || {}, over || {})),
      cfg: botCfg, motion, canPlay: funCanPlay,
      hold: (on) => { funHold = !!on; if (!on) paintBot(true); },
      setLook: (over) => { lookTemp = over || null; paintBot(true); },
      sfx, buzz, accent: () => ACC, wave: () => botWave(true),
    });
  }
  // A "Try one" button in the Timely studio.
  function tryFun(id) {
    const F = window.TBFun, nm = botName(), m = motion();
    if (!F) return;
    if (m === "off") { toast(osCalm.matches ? "Reduce Motion is on in your phone's settings, so it stays still." : "Animations are off. Turn them on in More → Look → Animations."); return; }
    const mo = F.MOMENTS.find((x) => x.id === id);
    if (mo && mo.big && m !== "full") { toast("This one needs Animations set to Full (More → Look)."); return; }
    if (L.fab.show === "hidden") { toast(`The button is hidden. Set “Show it” to Always to watch ${nm}.`); return; }
    if (id === "off") {
      const b = botCfg(), hol = TB.holidayOutfit(b);
      if (!(b.head || b.face || b.extra || hol.head || hol.extra)) { toast(`${nm} has nothing on to take off. Pick a hat, a face item or an extra first.`); return; }
    }
    document.body.classList.remove("fab-away");
    if (!F.play(id || null, false)) toast("Try again in a moment.");
  }

  /* ---------- pull down to refresh (top of the page) ---------- */
  function pullRefresh() {
    const ind = document.createElement("div");
    ind.className = "ptr"; ind.innerHTML = timely(""); ind.setAttribute("aria-hidden", "true");
    document.body.appendChild(ind);
    let y0 = null, dy = 0, busy = false;
    const blocked = () => modal || chatOpen() || pinBusy || ($("tour") && !$("tour").classList.contains("hidden")) || document.body.classList.contains("gate-mode");
    window.addEventListener("touchstart", (e) => { if (busy || blocked() || window.scrollY > 0 || e.touches.length !== 1) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0 || window.scrollY > 0) { ind.style.transform = ""; ind.classList.remove("on", "ready"); return; }
      const d = Math.min(90, dy * .5);
      ind.classList.add("on"); ind.classList.toggle("ready", d >= 60);
      ind.style.transform = `translate(-50%, ${d}px) rotate(${d * 4}deg)`;
    }, { passive: true });
    window.addEventListener("touchend", async () => {
      if (y0 == null) return;
      y0 = null;
      if (!ind.classList.contains("ready")) { ind.style.transform = ""; ind.classList.remove("on"); return; }
      busy = true; ind.classList.add("spin"); ind.style.transform = "translate(-50%, 60px)";
      buzz(12);
      try {
        if (sbOk()) { beat = null; await Promise.all([dataPull(), sbSync(0), notesFetch(), msgLoadList()].map((x) => Promise.resolve(x).catch(() => null))); }
      } finally {
        refreshAll(); if (U.tab === "more" && U.sub === "admin") renderAdminPanel(true);
        setTimeout(() => { ind.classList.remove("spin", "on", "ready"); ind.style.transform = ""; busy = false; }, 350);
      }
    });
  }
  // The day's mood (with "Changes with your day" on). Your day brings its own faces: worried while a bill is past due,
  // cool on payday, dizzy in a long week, sleepy late at night (when you're not at work), proud once every bill this
  // month is paid. They mix with everyday faces (mostly happy) and a new one is picked at a random time, 1 to 5 minutes
  // after the last (TB.dayMood), so no face sticks all day. Something that starts while you're looking (the last bill
  // paid) shows its face right away, and a bill past due gets the worried look for a few seconds the first time the
  // app is opened each day.
  const MOOD_MIN = 60e3, MOOD_MAX = 5 * 60e3, WORRY_KEY = "timebank-worry-day";
  const moodGap = () => MOOD_MIN + Math.random() * (MOOD_MAX - MOOD_MIN);
  let moodPick = "happy", moodNext = 0, moodWas = null, worryTill = 0, moodT = null;
  function timelyMood() {
    const now = Date.now(), h = new Date(now).getHours(), t = today();
    let why = {};
    try {
      const working = [shiftSpan(t - 1), shiftSpan(t)].some((x) => x && x.start <= now && now < x.end);
      why = {
        overdue: (S.bills || []).some((b) => b.name && !b.autopay && T.billStatus(b, S, t).overdue != null),
        payday: +S.pay.base > 0 && T.paydayFor(T.nextPaycheckWeek(t, S), S) === t,
        longWeek: weekHours(t) >= 45 * 60,
        night: (h >= 23 || h < 6) && !working,
        allPaid: monthAllPaid(t),
      };
    } catch (_) { why = {}; }
    if (why.overdue && !worryTill) {
      let seen = ""; try { seen = localStorage.getItem(WORRY_KEY) || ""; } catch (_) { /* storage blocked */ }
      worryTill = seen === String(t) ? 1 : now + 15e3;
      try { localStorage.setItem(WORRY_KEY, String(t)); } catch (_) { /* storage blocked */ }
    }
    const fresh = moodWas ? Object.keys(TB.DAY_FACE).find((k) => why[k] && !moodWas[k]) : null;
    if (fresh) { moodPick = TB.DAY_FACE[fresh]; moodNext = now + moodGap(); }
    else if (now >= moodNext || !TB.dayMoods(why).some(([m]) => m === moodPick)) { moodPick = TB.dayMood(why, Math.random()); moodNext = now + moodGap(); }
    moodWas = why;
    moodAuto = why.overdue && now < worryTill ? "worried" : moodPick;
    paintBot();
    // Look again when the worried look ends or the next pick is due, while the app is in front.
    clearTimeout(moodT);
    if (!document.hidden && botCfg().mood === "auto") moodT = setTimeout(timelyMood, Math.max(0, Math.min(now < worryTill ? worryTill - now : MOOD_MAX, moodNext - now)) + 50);
  }
  // Minutes of work scheduled in this Sunday–Saturday week.
  function weekHours(t) {
    const ws = t - new Date(T.dstr(t) + "T12:00:00").getDay();
    let m = 0;
    for (let d = ws; d < ws + 7; d++) { const p = T.dayPlan(d, S, DAYS); if (p.working) m += (p.worked && p.worked.total) || 0; }
    return m;
  }
  // Every bill you pay by hand this month is marked paid (and there's at least one).
  function monthAllPaid(dn, key) {
    const p = key ? { y: +key.slice(0, 4), m: +key.slice(5, 7) } : T.parts(dn);
    let r; try { r = T.billsMonth(p.y, p.m, S, DAYS, today(), U.anytime || {}); } catch (_) { return false; }
    const list = r.bills.filter((b) => !b.perCheck && !b.autopay).concat(r.undated || []);
    return list.length > 0 && list.every((b) => b.paid);
  }

  /* ---------- Today: the day at a glance (the tab the app opens on) ---------- */
  const DS = (m) => { m = Math.round(+m || 0); const neg = m < 0; m = Math.abs(m); const h = Math.floor(m / 60), mm = m % 60; return (neg ? "−" : "") + (h ? `${h}h${mm ? ` ${mm}m` : ""}` : `${mm}m`); };
  const dayMs = (dn) => new Date(T.dstr(dn) + "T00:00:00").getTime();
  function shiftSpan(dn) {
    const p = T.dayPlan(dn, S, DAYS);
    if (!p.working || !p.shift) return null;
    const a = dayMs(dn) + p.shift.start * 60e3, e = p.shift.end <= p.shift.start ? p.shift.end + 1440 : p.shift.end;
    return { dn, p, start: a, end: dayMs(dn) + e * 60e3 };
  }
  const inWords = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : DS(m); };
  function todayShift(t, now) {
    const y = shiftSpan(t - 1), d = shiftSpan(t);
    const on = [y, d].find((x) => x && x.start <= now && now < x.end);
    const line = (x) => `${C(x.p.shift.start)} – ${C(x.p.shift.end)}${x.p.type !== "regular" ? ` · ${esc(T.DAY_TYPES[x.p.type] || "")}` : ""}`;
    if (on) {
      const pct = Math.round(100 * (now - on.start) / (on.end - on.start));
      return `<div class="td-shift on"><span class="td-ic live">${ico("work")}</span><div><b>On shift now</b><small>${line(on)} · ends in ${esc(inWords(on.end - now))}</small>
        <div class="td-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div></div>
        <button type="button" class="td-link" data-go="plan">Can I leave early? →</button>`;
    }
    if (d && now < d.start) {
      const night = d.p.shift.start >= 15 * 60;
      return `<div class="td-shift"><span class="td-ic">${ico(night ? "moon" : "sun")}</span><div><b>${night ? "Shift tonight" : "Shift today"}</b><small>${line(d)} · starts in ${esc(inWords(d.start - now))}</small></div></div>
        <button type="button" class="td-link" data-go="plan">Plan when to leave →</button>`;
    }
    let nx = null;
    for (let k = 1; k <= 21 && !nx; k++) nx = shiftSpan(t + k);
    const p = T.dayPlan(t, S, DAYS), off = !p.working && p.type && p.type !== "off" ? T.DAY_TYPES[p.type] : "";
    return `<div class="td-shift"><span class="td-ic">${ico(d ? "done" : "couch")}</span><div><b>${d ? "Done for today" : off ? esc(off) + " today" : "Day off"}</b><small>${nx ? `Next shift ${esc(T.fmtDate(nx.dn))}, ${C(nx.p.shift.start)}` : "No shifts in the next 3 weeks"}</small></div></div>
      <button type="button" class="td-link" data-go="cal">Open calendar →</button>`;
  }
  // Bills due in the next week (and any past due this month), with a button to mark each one paid.
  function todayBills(t) {
    const out = [];
    const p = T.parts(t), nm = T.parts(T.addMonths(T.fromYMD(p.y, p.m, 1), 1));
    [[p.y, p.m], [nm.y, nm.m]].forEach(([y, m]) => {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      let r; try { r = T.billsMonth(y, m, S, DAYS, t, U.anytime || {}); } catch (_) { return; }
      r.bills.filter((b) => !b.perCheck && !b.paid && b.dueDn <= t + 7 && (b.dueDn >= t || (y === p.y && m === p.m))).forEach((b) => out.push(Object.assign({ key }, b)));
    });
    return out.sort((a, b) => a.dueDn - b.dueDn);
  }
  function todayDue(dn, t) { return dn < t ? `<span class="late">Past due · ${esc(T.fmtDate(dn, { noWeekday: true }))}</span>` : dn === t ? '<span class="due-now">Due today</span>' : dn === t + 1 ? "Due tomorrow" : `Due ${esc(T.fmtDate(dn))}`; }
  // The cards on Today, in the order they come out of the box. Edit Today (per phone) can move or hide them.
  const TD_CARDS = [["balcheck", "Weekly balance check-in", "timer"], ["shift", "Your shift", "work"], ["weather", "Commute & weather", "sun"], ["pay", "Next paycheck", "cash"], ["week", "This week", "calendar"], ["count", "Countdowns", "hourglass"], ["bills", "Bills to pay", "receipt"],
    ["inbox", "Messages and notifications", "chat"], ["goals", "Savings and streak", "jar"], ["tips", "Heads-ups from your helper", "bot"], ["quick", "Shortcuts", "sparkle"]];
  function tdOrder() { return cardOrder(TD_CARDS, (L.today || {}).order); }
  // A saved order of cards, tidied: unknown or repeated ones dropped, and a card added in a later version goes after
  // the card it follows out of the box.
  function cardOrder(list, saved) {
    const ids = list.map((c) => c[0]);
    const o = (Array.isArray(saved) ? saved : []).filter((x, i, arr) => ids.indexOf(x) >= 0 && arr.indexOf(x) === i);
    ids.forEach((id, i) => { if (o.indexOf(id) >= 0) return; const prev = ids.slice(0, i).reverse().find((x) => o.indexOf(x) >= 0); o.splice(prev ? o.indexOf(prev) + 1 : 0, 0, id); });
    return o;
  }
  // Commute & weather and Next paycheck start hidden; Edit Today turns them on. A layout saved before
  // version 2 of this list hides them once, then keeps whatever the person picks.
  // Cards off for someone new. TD_ADDED: which ones each layout version turned off, so a saved layout only
  // hides the newer ones once (12.09 v3: Messages and notifications, which repeats the Inbox count up top).
  const TD_OFF = ["weather", "pay", "inbox"], TD_V = 3, TD_ADDED = [[2, ["weather", "pay"]], [3, ["inbox"]]];
  const tdHide = () => (L.today && Array.isArray(L.today.hide) ? L.today.hide : TD_OFF).slice();
  const tdHidden = (id) => tdHide().indexOf(id) >= 0;
  // 12.18: the cards on the Bills tab, moved and hidden with Edit Bills (saved with your account: S.billCards {order, hide}).
  // [id, name, icon, where]: "s" only in Simple mode, "d" only in Default mode. Your bills can't be hidden.
  // Hiding Savings turns the jars off everywhere (Bills, Today, Search). They're kept, and shared ones still sync.
  const BL_CARDS = [["tops", "Due this week and left this month", "calendar", "s"], ["bills", "Your bills", "receipt", ""], ["iou", "Borrowed Funds", "coins", ""],
    ["insights", "Insights", "chart", "d"], ["savings", "Savings", "jar", ""], ["streak", "On-time streak", "flame", "d"], ["badges", "Badges", "medal", "d"]];
  function blOrder() { return cardOrder(BL_CARDS, (S.billCards || {}).order); }
  function blHide() { const h = (S.billCards || {}).hide; return (Array.isArray(h) ? h : []).filter((x, i, a) => x !== "bills" && a.indexOf(x) === i); }
  function blHidden(id) { return blHide().indexOf(id) >= 0; }
  function savingsOn() { return !blHidden("savings"); }
  // The jars to show: none while Savings is off.
  function goalsShown() { return savingsOn() ? goalsAll() : []; }
  // Savings on or off, from Timely, Settings or the Admin's sheet (Edit Bills keeps its own copy of the list).
  function setSavings(on) {
    const h = blHide().filter((x) => x !== "savings");
    if (!on) h.push("savings");
    S.billCards = { order: blOrder(), hide: h }; changed();
  }
  if (L.today && L.today.v !== TD_V) {
    const was = +L.today.v || 1, add = TD_ADDED.filter((x) => x[0] > was).reduce((t, x) => t.concat(x[1]), []);
    L.today = Object.assign({}, L.today, { hide: tdHide().filter((x) => add.indexOf(x) < 0).concat(add), v: TD_V }); saveLook();
  }
  /* ---------- Weather for your shift ----------
     From Open-Meteo (free, no account). The place is kept on this phone only (U.wx, never synced),
     rounded to about 1 km; the forecast is saved for 30 minutes. */
  const WX_TTL = 30 * 60e3;
  const US_ST = "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,DC District of Columbia"
    .split(",").reduce((o, x) => { o[x.slice(0, 2)] = x.slice(3); return o; }, {});
  let wxBusy = false;
  // Weather and the map ask for nothing unless you're looking: Today open on screen with this card shown.
  // Hidden, turned off, another tab or the app in the background sends nothing; the saved forecast waits.
  const wxLive = () => U.tab === "today" && !document.hidden && !tdHidden("weather");
  // When the commute card is the one showing (signed in, your own view), it brings its own forecast.
  const commuteOn = () => !!(commute && !U.adminAs && U.commute && U.msgMe && hasAccess());
  function wxWord(code, night) {
    const c = +code;
    if (c === 0) return [night ? "🌙" : "☀️", "clear"];
    if (c <= 2) return [night ? "☁️" : "🌤️", "partly cloudy"];
    if (c === 3) return ["☁️", "cloudy"];
    if (c === 45 || c === 48) return ["🌫️", "fog"];
    if (c >= 51 && c <= 57) return ["🌦️", "drizzle"];
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ["🌧️", "rain"];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["🌨️", "snow"];
    if (c >= 95) return ["⛈️", "storms"];
    return ["🌡️", ""];
  }
  // The forecast hour closest to a time ("2026-12-20T18:00" in the place's own time zone, like the phone's).
  const wxKey = (ms) => { const d = new Date(ms + 30 * 60e3), z = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:00`; };
  function wxAt(ms) {
    const h = U.wxData && U.wxData.hourly; if (!h || !h.time) return null;
    const i = h.time.indexOf(wxKey(ms)); if (i < 0 || h.temperature_2m[i] == null) return null;
    const hr = new Date(ms).getHours(), w = wxWord(h.weather_code[i], hr < 6 || hr >= 18);
    return { ic: w[0], word: w[1], temp: Math.round(+h.temperature_2m[i]), rain: Math.round(+h.precipitation_probability[i] || 0) };
  }
  async function wxFetch(force) {
    const w = U.wx, d = U.wxData; if (!w || wxBusy || commuteOn() || !wxLive()) return;
    if (!force && d && Date.now() - d.at < WX_TTL && d.lat === w.lat && d.lon === w.lon) return;
    if (!force && d && d.fail && Date.now() - d.fail < 5 * 60e3) return; // offline: try again in a few minutes
    wxBusy = true;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${w.lat}&longitude=${w.lon}&hourly=temperature_2m,precipitation_probability,weather_code&temperature_unit=fahrenheit&timezone=auto&forecast_days=7`);
      const j = r.ok ? await r.json() : null;
      if (U.wx !== w || commuteOn()) return;
      if (!j || !j.hourly || !Array.isArray(j.hourly.time)) throw new Error("no forecast");
      U.wxData = { at: Date.now(), lat: w.lat, lon: w.lon, hourly: j.hourly };
    } catch (_) {
      if (U.wx !== w || commuteOn()) return;
      U.wxData = Object.assign({}, U.wxData && U.wxData.lat === w.lat ? U.wxData : {}, { fail: Date.now() });
    }
    finally { wxBusy = false; }
    write(KEY_U, U);
    if (U.tab === "today" && !modal && !qs("#todayBody .swiping, #todayBody .sw-done")) renderToday();
  }
  // The commute belongs to U on this phone. Never put its places or forecasts in S, DAYS or a chat.
  function hideWeather() {
    delete U.wx; delete U.wxData; delete U.commute; write(KEY_U, U);
    const hide = tdHide().filter((x) => x !== "weather").concat(["weather"]);
    L.today = { order: tdOrder(), hide, v: TD_V }; saveLook(); closeModal(); renderToday(); toast("Weather is hidden. Turn it back on in Edit Today.");
  }
  const commute = window.TBCommute && window.TBCommute.create({
    esc, weather: wxWord, states: US_ST, ui: () => U, open: openModal, close: closeModal, hide: hideWeather,
    enabled: () => !!(U.msgMe && !U.adminAs && hasAccess() && !tdHidden("weather")),
    live: wxLive,
    isOpen: () => !!modal,
    store() {
      try { localStorage.setItem(KEY_U, JSON.stringify(U)); return true; }
      catch (_) { return false; }
    },
    redraw() {
      if (U.tab !== "today" || tdHidden("weather")) return;
      const card = qs('#todayBody [data-td="weather"]');
      if (card) card.outerHTML = wxCard(today(), Date.now());
      else renderToday();
    },
  });
  function wxCard(t, now) {
    if (commute && !U.adminAs) {
      if (commuteOn()) return commute.card(T.commuteShift(now, S, DAYS), now);
      if (!U.wx) return commute.start();
    }
    const head = `<div class="td-h"><h2>${ico("sun", "h-ic")} Shift weather</h2>${U.wx ? `<button type="button" class="td-link" data-wx="setup">${esc(U.wx.place || "Change")} →</button>` : ""}</div>`;
    if (!U.wx) return `<div class="card td-card td-wxc" data-td="weather">${head}<p class="td-sub">See the weather when your shift starts and when you get off.</p><button type="button" class="td-link" data-wx="setup">Set your city →</button></div>`;
    wxFetch();
    const y = shiftSpan(t - 1), d = shiftSpan(t);
    let x = [y, d].find((sp) => sp && sp.start <= now && now < sp.end) || (d && now < d.start ? d : null);
    for (let k = 1; k <= 6 && !x; k++) x = shiftSpan(t + k);
    if (!x) return `<div class="card td-card td-wxc" data-td="weather">${head}<p class="td-sub">No shifts in the next week.</p>${setupTripButton()}</div>`;
    const on = x.start <= now, a = on ? null : wxAt(x.start), b = wxAt(x.end);
    const day = (ms) => { const dt = new Date(ms), dn = T.fromYMD(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); return dn === t ? "" : (dn === t + 1 ? "tomorrow" : T.WEEKDAYS[T.weekday(dn)]) + " "; };
    const part = (lbl, w) => `<div class="td-wx"><span class="td-wx-ic" aria-hidden="true">${w ? w.ic : "·"}</span><span><small>${esc(lbl)}</small>${w ? `<b>${w.temp}°</b> ${esc(w.word)}${w.rain >= 20 ? `<small>${w.rain}% chance${/rain|drizzle|snow|storm/.test(w.word) ? "" : " of rain"}</small>` : ""}` : `<b>—</b>`}</span></div>`;
    let body = "";
    if (a || b) body = `<div class="td-wx-row">${on ? "" : part(`Start ${day(x.start)}${C(x.p.shift.start)}`, a)}${part(`Off ${day(x.end)}${C(x.p.shift.end)}`, b)}</div>`;
    else body = `<p class="td-sub">${U.wxData && U.wxData.fail ? "Can't get the weather right now. It'll try again soon." : U.wxData && U.wxData.hourly ? "No forecast that far ahead yet." : "Getting the weather…"}</p>`;
    return `<div class="card td-card td-wxc" data-td="weather">${head}${body}${setupTripButton()}</div>`;
  }
  function setupTripButton() {
    return commute && !U.adminAs ? '<button type="button" class="td-link" data-drive="setup">Add a commute forecast →</button>' : "";
  }
  function wxErr(m) { const e = $("wxErr"); if (e) { e.textContent = m; e.classList.remove("hidden"); } }
  function wxSave(lat, lon, place) {
    U.wx = { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, place: String(place || "").slice(0, 60) };
    delete U.wxData; write(KEY_U, U);
    closeModal(); renderToday(); wxFetch(true);
  }
  function wxLocate() {
    if (!navigator.geolocation) { wxErr("This phone can't share its location here. Type your city instead."); return; }
    wxErr("Finding you…");
    navigator.geolocation.getCurrentPosition((p) => wxSave(p.coords.latitude, p.coords.longitude, "Your location"),
      () => wxErr("Location wasn't allowed. Type your city instead."), { maximumAge: 3600e3, timeout: 15000, enableHighAccuracy: false });
  }
  async function wxSearch() {
    const q = (($("wxCity") || {}).value || "").trim();
    if (q.length < 2) { wxErr("Type your city, like “Riverside, CA”."); return; }
    const bits = q.split(",").map((x) => x.trim()), st = (bits[1] || "").toUpperCase(), stName = (US_ST[st] || bits[1] || "").toLowerCase();
    let list = [];
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(bits[0])}&count=10&language=en&format=json`);
      list = ((r.ok ? await r.json() : null) || {}).results || [];
    } catch (_) { wxErr("Couldn't look that up. Check your connection and try again."); return; }
    const pick = (stName && list.find((x) => String(x.admin1 || "").toLowerCase() === stName)) || list.find((x) => x.country_code === "US") || list[0];
    if (!pick) { wxErr(`Couldn't find “${bits[0]}”. Try the nearest city.`); return; }
    const abbr = Object.keys(US_ST).find((k) => US_ST[k] === pick.admin1);
    wxSave(pick.latitude, pick.longitude, `${pick.name}${abbr ? ", " + abbr : pick.admin1 ? ", " + pick.admin1 : ""}`);
  }
  function wxSetup() {
    const w = U.wx;
    openModal("Weather for your shift", `<p class="small">Shows the weather when your shift starts and when you get off, from Open-Meteo (free).</p>
      ${w ? `<p class="small">Now showing: <b>${esc(w.place || "your location")}</b></p>` : ""}
      <label class="field"><span>Your city</span><input id="wxCity" type="text" autocomplete="address-level2" placeholder="Like Riverside, CA" /></label>
      <p class="muted small">Your city stays on this phone. Only a rough location (about 1 km) is sent to get the forecast.</p><p class="wiz-err hidden" id="wxErr"></p>`,
      [{ label: "Search", act: wxSearch }, { label: "Use my location", cls: "ghost", act: wxLocate },
        { label: w ? "Turn off" : "Hide this card", cls: "ghost", act: hideWeather }]);
    const c = $("wxCity"); if (c) c.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); wxSearch(); } });
  }
  /* ---------- 12.09: "Finish setting up" (Today) ----------
     After the short setup (S.setupMore), the parts that can wait, one row each, until they're done or you tap Not now. */
  function setupMoreDone(step) {
    if (!S.setupMore) return;
    const d = (S.setupMore.done || []).filter((x) => x !== step).concat([step]);
    S.setupMore = Object.assign({}, S.setupMore, { done: d }); changed();
  }
  function setupMoreCard() {
    const m = S.setupMore; if (!m || m.hide || !S.setupDone) return "";
    const dd = S.deductions || {}, has = { 4: +dd.k401Pct > 0 || +dd.benefits > 0 || (dd.loans || []).length > 0 };
    const left = WIZ_MORE.filter((x) => (m.done || []).indexOf(x[0]) < 0 && !has[x[0]]);
    if (!left.length) return "";
    return `<div class="card td-card td-more" data-td="setupmore"><div class="td-h"><h2>${ico("sparkle", "h-ic")} Finish setting up</h2><button type="button" class="td-link" data-go="setupmore-hide">Not now</button></div>
      <p class="td-sub">These make your paycheck estimates closer. Each takes about a minute.</p>
      ${left.map(([k, name, sub, ic]) => `<button type="button" class="td-more-row" data-wiz="${k}"><span class="td-ic">${ico(ic)}</span><span class="tm-txt"><b>${esc(name)}</b><small>${esc(sub)}</small></span><span class="go" aria-hidden="true">›</span></button>`).join("")}</div>`;
  }
  /* ---------- Weekly balance check-in ----------
     Timely doesn't add what you earn, so once a week (after PTO posts) Today asks if the balances still match the work app. */
  function balCheckCard(t) {
    const due = T.balCheckDue(S, t); if (!due) return "";
    const b = balNow(), grant = +S.accrual.flexYearGrant || 0;
    const when = due.post === t ? "today" : T.WEEKDAYS_LONG ? T.WEEKDAYS_LONG[T.weekday(due.post)] : T.WEEKDAYS[T.weekday(due.post)];
    return `<div class="card td-card td-balchk" data-td="balcheck"><div class="td-h"><h2>${ico("timer", "h-ic")} Check your balances</h2></div>
      <p class="td-sub">Your PTO posted ${due.post === t ? "today" : `on ${esc(when)}`}. Do these still match your work app?</p>
      <div class="td-balchk-row"><span><small>UPT</small><b>${DS(b.upt)}</b></span><span><small>Flexible</small><b>${DS(b.flex)}</b></span><span><small>Standard</small><b>${DS(b.standard)}</b></span></div>
      ${due.jan1 && grant ? `<p class="td-sub">🎉 Happy New Year! Your yearly Flexible PTO (+${esc(DS(grant))}) should be in your work app now. Add it when you update.</p>` : ""}
      <div class="btn-row"><button type="button" class="btn small" data-bc="ok">Still right</button><button type="button" class="btn small ghost" data-bc="edit">Update</button></div></div>`;
  }
  function balCheckEdit() {
    const b = balNow(), v = { upt: b.upt, flex: b.flex, standard: b.standard };
    openModal("Update your balances", `<p class="small">Type what your work app shows right now.</p>
      <div class="bal-row"><span><span class="dot upt"></span>UPT</span><span class="dur" id="bcUpt"></span></div>
      <div class="bal-row"><span><span class="dot flex"></span>Flexible PTO</span><span class="dur" id="bcFlex"></span></div>
      <div class="bal-row"><span><span class="dot std"></span>Standard PTO</span><span class="dur" id="bcStd"></span></div>`,
      [{ label: "Save", act: () => { setBalances(v); closeModal(); changed(); toast("Balances updated."); } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    [["bcUpt", "upt"], ["bcFlex", "flex"], ["bcStd", "standard"]].forEach(([id, k]) => makeDur($(id), () => v[k], (x) => { v[k] = x; }));
  }
  function renderToday() {
    const el = $("todayBody"); if (!el) return;
    const t = today(), now = Date.now();
    let payday = false;
    const parts = {
      shift: () => `<div class="card td-card" data-td="shift">${todayShift(t, now)}</div>`,
      weather: () => wxCard(t, now),
      balcheck: () => balCheckCard(t),
      count: () => countCard(t),
      // Paycheck: the ring fills up through the pay week and is full on payday.
      pay: () => {
        if (!(+S.pay.base > 0)) return "";
        const ws = T.nextPaycheckWeek(t, S), payDn = T.paydayFor(ws, S);
        let net = 0; try { net = T.paycheck(ws, S, DAYS, t).ded.net; } catch (_) { net = 0; }
        let free = "";
        if ((S.bills || []).some((b) => +b.amount > 0)) {
          try { const pp = T.parts(payDn), g = T.billsMonth(pp.y, pp.m, S, DAYS, t, U.anytime || {}).ahead.find((x) => x.payDn === payDn && !x.prior); if (g) free = !g.bills.length ? "No bills come out of this check" : g.left >= 0 ? `About <b>${M(g.left)}</b> free after the bills it pays` : `<span class="late">${M(-g.left)} short of the bills it pays</span>`; } catch (_) { free = ""; }
        }
        const left = Math.max(0, payDn - t);
        payday = left === 0;
        const when = payday ? "Today!" : left === 1 ? "Tomorrow" : `${T.fmtDate(payDn)} · in ${left}\u00a0days`;
        const pct = Math.round(100 * Math.max(0, Math.min(7, 7 - left)) / 7);
        const ring = `<span class="pay-ring" role="img" aria-label="${payday ? "Payday is today" : `${left} day${left === 1 ? "" : "s"} to payday`}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="pr-bg" cx="22" cy="22" r="18" pathLength="100"/><circle class="pr-fg" cx="22" cy="22" r="18" pathLength="100" style="--p:${pct}"/></svg>
          <span class="pr-in">${payday ? ico("coins") : `<b>${left}</b><small>day${left === 1 ? "" : "s"}</small>`}</span></span>`;
        return `<button type="button" class="card td-card td-pay${payday ? " payday" : ""}" data-td="pay" data-go="pay"><span class="td-pay-row"><span class="td-pay-main"><span class="td-label">${ico("cash")} Next paycheck · ${esc(when)}</span>
          <b class="td-big" data-count="${Math.round(net * 100) / 100}" data-fmt="money">${M(net)}</b><small>${free || "Estimated take-home"}</small></span>${ring}</span>${payday ? `<span class="td-payday">${esc(TB.line(voice(), "payday", { bot: botName() }))}</span>` : ""}</button>`;
      },
      week: () => weekStripHtml(t, now),
      // Bills due: swipe right to mark one paid, left to open it.
      bills: () => {
        const M = MB, due = todayBills(t);
        const billRow = (b) => {
          const full = (S.bills || []).find((x) => x.id === b.id) || b;
          const ref = `${esc(b.key)}|${esc(b.payKey)}`;
          return `<div class="td-bill sw-row" data-tdbill="${esc(b.id)}"${b.autopay ? "" : ` data-sw-r="${ref}"`} data-sw-l="${esc(b.id)}">
            <div class="sw-bg" aria-hidden="true"><span class="sw-paid">${CHECK} Paid</span><span class="sw-edit">Edit ${ico("receipt")}</span></div>
            <div class="sw-fg">${b.autopay ? `<span class="td-check auto" title="Autopay">${ico("repeat")}</span>` : `<button type="button" class="td-check" data-tdpaid="${ref}" aria-label="Mark ${esc(b.name)} paid">${CHECK}</button>`}${billIconHtml(full, "xs")}<button type="button" class="td-bn" data-billgo="${esc(b.id)}"><b>${esc(b.name)}</b><small>${todayDue(b.dueDn, t)}${b.autopay ? " · autopay" : ""}</small></button>
            <span class="td-amt">${M(+b.amount || 0)}${b.part ? '<small class="pp-left">left</small>' : ""}</span></div></div>`;
        };
        // Coming up first (today, tomorrow, this week), then anything past due; long lists fold into "N more".
        const soon = due.filter((b) => b.dueDn >= t), late = due.filter((b) => b.dueDn < t);
        const list = soon.slice(0, 5).concat(late.slice(0, Math.max(2, 6 - Math.min(5, soon.length)))), more = due.length - list.length;
        const swipeTip = due.some((b) => !b.autopay) && !(U.swipeTip >= 2) ? `<p class="td-sub sw-tip">Tip: swipe a bill right to mark it paid, or left to open it.</p>` : "";
        let und = [];
        try { const tp = T.parts(t); und = T.billsMonth(tp.y, tp.m, S, DAYS, t, U.anytime || {}).undated.filter((b) => !b.paid); } catch (_) { und = []; }
        const undLine = und.length ? `<p class="td-sub td-nodate">🗓️ No set date, still to pay this month: <b>${esc(und.slice(0, 3).map((b) => b.name).join(", "))}</b>${und.length > 3 ? ` +${und.length - 3} more` : ""}</p>` : "";
        return `<div class="card td-card" data-td="bills"><div class="td-h"><h2>${ico("receipt", "h-ic")} Bills to pay</h2><button type="button" class="td-link" data-go="bills">All bills →</button></div>
          ${late.length ? `<p class="td-sub"><span class="late">${late.length} past due</span>${soon.length ? ` · ${soon.length} due this week` : ""}</p>` : ""}
          ${due.length ? list.map(billRow).join("") + (more > 0 ? `<button type="button" class="td-link" data-go="bills">+ ${more} more →</button>` : "") + undLine + swipeTip
            : `<p class="td-empty">${monthAllPaid(t) ? "🎉 Every bill this month is paid." : "✅ Nothing due in the next 7 days."}</p>${undLine}`}</div>`;
      },
      // Messages, notifications, Borrowed Funds: the latest of each, not just a count.
      inbox: () => `<div class="td-tiles" id="tdInbox" data-td="inbox">${inboxTiles()}</div>`,
      goals: () => todayGoalHtml(t),
      // The helper's heads-ups (the shift and payday are already shown above), in its own voice.
      tips: () => {
        // 12.09: the Bills card lists what's due, so bill lines aren't repeated here (the "more than your paychecks" one stays).
        const billsUp = !tdHidden("bills");
        const tips = alertsNow().filter((x) => !/^🕕|^💵 Payday/.test(x) && !(billsUp && /^(🧾|🔄|🔔)/.test(x) && !/more than your paychecks/.test(x))).slice(0, 4);
        const v = voice(), nm = botName();
        return tips.length ? `<div class="card td-card td-tips" data-td="tips"><div class="td-h"><h2>${timely("t-float")} ${esc(TB.line(v, "says", { bot: nm }))}</h2></div>${tips.map((x) => huLine(TB.flavor(v, x), "p")).join("")}
          <button type="button" class="td-link" data-go="ask">Ask ${esc(nm)} →</button></div>` : "";
      },
      // 12.09: "Mark a day" opens today's day; "Leave early?" steps aside while the shift card asks "Can I leave early?".
      quick: () => {
        const onNow = !tdHidden("shift") && [shiftSpan(t - 1), shiftSpan(t)].some((x) => x && x.start <= now && now < x.end);
        return `<div class="td-quick${onNow ? " n3" : ""}" data-td="quick"><button type="button" data-go="addbill">${ico("plus")} Add a bill</button><button type="button" data-go="markday">${ico("calplus")} Mark a day</button>${onNow ? "" : `<button type="button" data-go="plan">${ico("leave")} Leave early?</button>`}<button type="button" data-go="earn">${ico("hourglass")} What I'll earn</button></div>`;
      },
    };
    const cards = tdOrder().filter((id) => !tdHidden(id)).map((id) => { try { return parts[id] ? parts[id]() : ""; } catch (e) { return ""; } }).filter(Boolean);
    const more = setupMoreCard(); if (more) cards.unshift(more);
    withOdo(el, () => { el.innerHTML = cards.join("") + `<button type="button" class="td-edit" data-go="edit">${ico("pencil")} Edit Today</button>`; });
    if (todayAnim) { todayAnim = false; countUp(el); }
    if (payday) paydayFx(t);
    cdTick();
  }
  // This week at a glance: each day's shift or time off, hours so far and what they've earned (before taxes).
  function weekStripHtml(t, now) {
    if (!S.schedule) return "";
    const ws = T.weekStartOf(t, (S.payroll || {}).weekStart), hasPay = +S.pay.base > 0;
    // Earned so far: days that are over. A shift that hasn't ended yet doesn't count until it does.
    const yd = shiftSpan(t - 1), td = shiftSpan(t);
    let upTo = t;
    if (td && now < td.end) upTo = t - 1;
    if (yd && now < yd.end) upTo = Math.min(upTo, t - 2);
    const full = T.payWeek(ws, S, DAYS), so = T.payWeek(ws, S, DAYS, upTo);
    const L1 = ["S", "M", "T", "W", "T", "F", "S"];
    let cells = "";
    for (let i = 0; i < 7; i++) {
      const dn = ws + i, p = T.dayPlan(dn, S, DAYS), sp = shiftSpan(dn), wd = T.weekday(dn);
      let cls = "off", tag = "", say = "Off";
      if (p.working && sp) {
        const h = Math.round((p.worked.total / 60) * 10) / 10;
        cls = "work " + (now >= sp.end ? "done" : now >= sp.start ? "now" : "plan") + (p.type !== "regular" ? " " + p.type : "");
        tag = `${h % 1 ? h.toFixed(1) : h}h`;
        say = `${p.type !== "regular" ? (T.DAY_TYPES[p.type] || "") + " " : ""}shift ${C(p.shift.start)} to ${C(p.shift.end)}${now >= sp.end ? ", done" : now >= sp.start ? ", working now" : ""}`;
      } else if (p.type === "pto") { cls = "pto"; tag = "PTO"; say = "PTO day"; }
      else if (p.type === "upt") { cls = "upt"; tag = "UPT"; say = "Called out (UPT)"; }
      if (p.holiday) { cls += " hol"; say += `, ${p.holiday}`; }
      if (dn === t) cls += " today";
      cells += `<span class="wk-d ${cls}" title="${esc(`${T.fmtDate(dn)}: ${say}`)}"><small>${L1[wd]}</small><b>${T.parts(dn).d}</b><i>${tag || "·"}</i></span>`;
    }
    const pct = full.worked > 0 ? Math.min(100, Math.round((100 * so.worked) / full.worked)) : 0;
    const payDn = T.paydayFor(ws, S);
    const sum = hasPay ? `<span class="wk-sum"><b data-odo="wk">${M(so.gross)}</b><small>earned so far${full.gross > so.gross ? ` of about ${M(full.gross)}` : ""}</small></span>` : "";
    return `<button type="button" class="card td-card td-week" data-td="week" data-go="cal"><span class="td-h"><span class="td-label">${ico("calendar")} This week · ${esc(T.fmtDate(ws, { noWeekday: true }))} – ${esc(T.fmtDate(ws + 6, { noWeekday: true }))}</span></span>
      <span class="wk-row" role="img" aria-label="${esc(`This week: ${DS(so.worked)} worked of ${DS(full.worked)} planned`)}">${cells}</span>
      <span class="wk-foot">${sum}<span class="wk-hrs"><b>${esc(DS(so.worked))}</b><small>of ${esc(DS(full.worked))} worked</small></span></span>
      <span class="meter wk-meter" aria-hidden="true"><i style="width:${pct}%"></i></span>
      ${hasPay ? `<small class="wk-note">Paid ${esc(T.fmtDate(payDn))}. Before taxes and deductions.</small>` : ""}</button>`;
  }
  // The newest notification (for the Today tile).
  function latestNote() {
    const all = NB.srv.map((x) => ({ text: x.text, at: x.at })).concat(NB.loc.map((x) => ({ text: x.text, at: x.at })));
    return all.sort((a, b) => b.at - a.at)[0] || null;
  }
  function inboxTiles() {
    const mu = U.msgUnread || 0, nu = inboxNotes(), pk = U.msgPeek, nt = latestNote();
    const tile = (go, icon, title, n, line, when, extra) => `<button type="button" class="td-tile${n ? " has-new" : ""}${extra || ""}" data-go="${go}"><span class="tt-h">${ico(icon)}<span>${title}</span>${n ? `<b class="tt-n">${n > 99 ? "99+" : n}</b>` : ""}</span><span class="tt-line">${line}</span>${when ? `<small class="tt-when">${esc(when)}</small>` : ""}</button>`;
    const out = [];
    const msgLine = !U.msgMe ? "Make an account to message people" : pk && pk.text ? `${pk.mine ? "You" : esc(pk.who)}: ${esc(pk.text)}` : "No messages yet";
    out.push(tile("messages", "chat", "Messages", mu, msgLine, U.msgMe && pk && pk.at ? ago(pk.at) : ""));
    const noteLine = nt ? esc(noteText(nt.text)) : "You're all caught up";
    out.push(tile("notes", "bell", "Notifications", nu, noteLine, nt ? ago(nt.at) : ""));
    if (sbOk() && (iouOwn().length || splitOwed().length)) { const it = iouTotals(), net = it.owed - it.owe; out.push(tile("bills", "coins", "Borrowed Funds", 0, `<b>${M(Math.abs(net))}</b> ${net >= 0 ? "owed to you" : "you owe"}`, "", " wide")); }
    return out.join("");
  }
  // Your savings jar (the one you added to last) and your on-time streak.
  function todayGoalHtml(t) {
    const gl = goalsShown();
    let sk = null; try { sk = streakInfo(); } catch (_) { sk = null; }
    if (!gl.length && !(sk && sk.months)) return "";
    const open = gl.filter((g) => !T.goalPlan(g, S, t).done), g = (open.length ? open : gl).slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))[0] || null;
    const p = g ? T.goalPlan(g, S, t) : null;
    const streak = sk && sk.months ? `<span class="td-streak">${ico("flame")}<span><b>${sk.months}</b><small>month${sk.months === 1 ? "" : "s"} on time</small></span></span>` : "";
    if (!g) return `<button type="button" class="card td-card td-goal" data-td="goals" data-go="goals"><span class="td-goal-main"><span class="td-label">${ico("flame")} On-time streak</span><b>${sk.months} month${sk.months === 1 ? "" : "s"} in a row</b><small>Every bill paid on time. Start a savings goal in Bills → Goals.</small></span></button>`;
    return `<button type="button" class="card td-card td-goal" data-td="goals" data-go="goals">${jarSvg(p.pct, goalColor(g), "sm")}<span class="td-goal-main"><span class="td-label">${ico("jar")} ${esc(g.name || "Savings")}</span><b>${M(p.saved)}</b><small>${p.done ? "This jar is full! 🎉" : `of ${M(p.target)} · ${Math.round(p.pct * 100)}%${p.per ? ` · ${M(p.per)} a payday` : ""}`}</small></span>${streak}</button>`;
  }
  // Payday: coins fall once (the first time you open the app that day) and the helper says so.
  function paydayFx(t) {
    const k = T.dstr(t);
    if (U.coinsDay === k) return;
    U.coinsDay = k; write(KEY_U, U);
    flashMood("excited", 3500);
    setTimeout(() => showBubble(TB.line(voice(), "payday", { bot: botName() }), 5000), 900);
    if (noFx()) return;
    const n = lessFx() ? 8 : 18;
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i");
      c.className = "coin";
      c.style.cssText = `left:${4 + Math.random() * 92}vw;--d:${1.6 + Math.random() * 1.4}s;--w:${(Math.random() * 2 - 1) * 40}px;animation-delay:${Math.random() * .9}s`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  }
  let todayAnim = true;
  function todayCounts() {
    const box = $("tdInbox");
    if (box && U.tab === "today") { const h = inboxTiles(); if (box.dataset.sig !== h) { box.dataset.sig = h; box.innerHTML = h; } }
  }
  // Edit Today: drag the cards into your order (or use the arrows) and hide the ones you don't use. Kept on this phone.
  function editTodayModal() {
    const name = (id) => (TD_CARDS.find((c) => c[0] === id) || [id, id])[1];
    cardSheet({
      title: "Edit Today",
      help: "Drag a card by its handle, or use the arrows, to change the order. Tap the eye to hide a card you don't use. This is saved on this phone.",
      groups: () => [["", tdOrder()]], card: (id) => TD_CARDS.find((c) => c[0] === id) || [id, id, "sparkle"],
      order: tdOrder, hide: tdHide, hidden: tdHidden,
      keep: (order, hide) => { L.today = { order, hide, v: TD_V }; saveLook(); renderToday(); },
      reset: () => { delete L.today; saveLook(); renderToday(); return "Today is back to how it came."; },
      said: (id, shown) => (shown ? `${name(id)} is back on Today.` : `${name(id)} is hidden. Tap the eye again to bring it back.`),
    });
  }
  // 12.18: Edit Bills: the same sheet for the Bills tab's cards, saved with your account. In Default mode the cards
  // are grouped by the part they're on (Bills, Insights, Goals) and move inside it. Simple mode has one page.
  function editBillsModal() {
    const simple = simpleOn(), card = (id) => BL_CARDS.find((c) => c[0] === id) || [id, id, "sparkle", ""];
    const here = (id) => { const w = card(id)[3]; return !w || w === (simple ? "s" : "d"); };
    const grp = (ids) => blOrder().filter((id) => ids.indexOf(id) >= 0 && here(id));
    cardSheet({
      title: "Edit Bills",
      help: "Drag a card by its handle, or use the arrows, to change the order. Tap the eye to hide a card you don't use. Hiding Savings hides your jars everywhere, and they're kept. This is saved with your account.",
      groups: () => (simple ? [["", grp(["tops", "bills", "iou", "savings"])]] : [["Bills", grp(["bills", "iou"])], ["Insights", grp(["insights"])], ["Goals", grp(["savings", "streak", "badges"])]]),
      card, order: blOrder, hide: blHide, hidden: blHidden, fixed: (id) => id === "bills",
      sub: (id, off) => (id === "savings" ? (off ? "Off. Your jars are kept." : "Jars on Bills and Today") : id === "bills" ? "Always shown" : ""),
      keep: (order, hide) => { S.billCards = { order, hide }; changed(); },
      reset: () => { delete S.billCards; changed(); return "Bills is back to how it came."; },
      said: (id, shown) => (id === "savings" ? (shown ? "Savings is back on." : "Savings is off. Your jars are kept: tap the eye again to bring them back.")
        : shown ? `${card(id)[1]} is back on Bills.` : `${card(id)[1]} is hidden. Tap the eye again to bring it back.`),
    });
  }
  // The sheet behind Edit Today and Edit Bills. o.groups() gives [label, ids in order] for each list, and a card moves
  // inside its own list: o.order() is the whole order, so cards in other lists keep their places. o.fixed(id): can't hide.
  function cardSheet(o) {
    const fixed = (id) => !!(o.fixed && o.fixed(id));
    const row = (id, solo) => {
      const c = o.card(id), off = !fixed(id) && o.hidden(id), nm = esc(c[1]), sub = o.sub ? o.sub(id, off) : "", tag = off && !sub ? "Hidden" : sub;
      return `<li class="et-row${off ? " off" : ""}" data-et="${id}">${solo ? '<span class="et-grip et-na" aria-hidden="true"></span>' : `<span class="et-grip" aria-hidden="true">${ico("grip")}</span>`}${ico(c[2], "et-ic")}<span class="et-nm">${nm}${tag ? `<small>${esc(tag)}</small>` : ""}</span>
        ${solo ? "" : `<button type="button" class="et-btn" data-etmv="-1" aria-label="Move ${nm} up">${ico("up")}</button><button type="button" class="et-btn" data-etmv="1" aria-label="Move ${nm} down">${ico("down")}</button>`}
        ${fixed(id) ? '<span class="et-btn et-na" aria-hidden="true"></span>' : `<button type="button" class="et-btn et-eye" data-eteye aria-pressed="${!off}" aria-label="${off ? "Show" : "Hide"} ${nm}">${ico(off ? "eyeoff" : "eye")}</button>`}</li>`;
    };
    const paint = () => {
      const box = $("etGroups"); if (!box) return;
      box.innerHTML = o.groups().map(([lb, ids], gi) => (ids.length ? `${lb ? `<p class="et-grp">${esc(lb)}</p>` : ""}<ul class="et-list" data-etg="${gi}"${gi === 0 ? ' id="etList"' : ""}>${ids.map((id) => row(id, ids.length < 2)).join("")}</ul>` : "")).join("");
    };
    // Put a card at place `to` in its list: the list's cards trade the places they hold in the whole order.
    const moveIn = (gi, id, to) => {
      const g = o.groups()[gi], ids = g ? g[1].slice() : [], from = ids.indexOf(id);
      if (from < 0 || to < 0 || to >= ids.length || to === from) return false;
      const order = o.order(), slots = ids.map((x) => order.indexOf(x)).sort((a, b) => a - b);
      ids.splice(from, 1); ids.splice(to, 0, id);
      slots.forEach((s, k) => { order[s] = ids[k]; });
      o.keep(order, o.hide()); return true;
    };
    openModal(o.title, `<p class="muted small">${o.help}</p><div id="etGroups"></div>`,
      [{ label: "Done", act: closeModal }, { label: "Reset", cls: "ghost", act: () => { const msg = o.reset(); paint(); toast(msg); } }]);
    paint();
    const box = $("etGroups");
    box.addEventListener("click", (e) => {
      const li = e.target.closest(".et-row"); if (!li) return;
      const id = li.dataset.et, gi = +li.closest(".et-list").dataset.etg;
      const mv = e.target.closest("[data-etmv]");
      if (mv) {
        const ids = (o.groups()[gi] || ["", []])[1];
        if (!moveIn(gi, id, ids.indexOf(id) + +mv.dataset.etmv)) return;
        paint();
        const b = qs(`#etGroups [data-et="${id}"] [data-etmv="${mv.dataset.etmv}"]`); if (b) b.focus();
        buzz(8); return;
      }
      if (e.target.closest("[data-eteye]") && !fixed(id)) {
        const hide = o.hide(), k = hide.indexOf(id);
        if (k >= 0) hide.splice(k, 1); else hide.push(id);
        o.keep(o.order(), hide); paint();
        const b = qs(`#etGroups [data-et="${id}"] [data-eteye]`); if (b) b.focus();
        toast(o.said(id, k >= 0));
      }
    });
    // Dragging by the handle: the row follows your finger, the others in its list make room, and the order is saved when you let go.
    let drag = null;
    box.addEventListener("pointerdown", (e) => {
      const g = e.target.closest(".et-grip:not(.et-na)"); if (!g || drag) return;
      const li = g.closest(".et-row"), ul = li.closest(".et-list"); e.preventDefault();
      const rows = qsa(".et-row", ul), r0 = li.getBoundingClientRect();
      drag = { li, ul, gi: +ul.dataset.etg, id: li.dataset.et, y0: e.clientY, h: r0.height + 6, from: rows.indexOf(li), to: rows.indexOf(li), rows, pid: e.pointerId };
      try { g.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ }
      li.classList.add("dragging"); ul.classList.add("sorting"); buzz(10);
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dy = e.clientY - drag.y0, n = drag.rows.length;
      drag.li.style.transform = `translateY(${dy}px)`;
      const to = Math.max(0, Math.min(n - 1, drag.from + Math.round(dy / drag.h)));
      if (to !== drag.to) { drag.to = to; buzz(5); }
      drag.rows.forEach((r, i) => { if (r === drag.li) return; let off = 0; if (drag.from < to && i > drag.from && i <= to) off = -drag.h; if (drag.from > to && i < drag.from && i >= to) off = drag.h; r.style.transform = off ? `translateY(${off}px)` : ""; });
    });
    const drop = (e) => {
      if (!drag || (e && e.pointerId !== drag.pid)) return;
      const d = drag; drag = null;
      d.rows.forEach((r) => { r.style.transform = ""; }); d.li.classList.remove("dragging"); d.ul.classList.remove("sorting");
      if (d.to !== d.from) moveIn(d.gi, d.id, d.to);
      paint();
    };
    box.addEventListener("pointerup", drop); box.addEventListener("pointercancel", drop);
  }
  function wireToday() {
    $("todayBody").addEventListener("click", (e) => {
      const pd = e.target.closest("[data-tdpaid]");
      if (pd) { payBill(pd.dataset.tdpaid, pd, pd.closest(".td-bill")); return; }
      const bg = e.target.closest("[data-billgo]");
      if (bg) { billExp.clear(); billExp.add(bg.dataset.billgo); showTab("bills", null, "list"); setTimeout(() => { const r = document.querySelector(`#billsList [data-id="${bg.dataset.billgo}"]`); if (r) r.scrollIntoView({ block: "center", behavior: "smooth" }); }, 80); return; }
      const drive = e.target.closest("[data-drive]");
      if (drive && commute) { const now = Date.now(); commute.action(drive.dataset.drive, T.commuteShift(now, S, DAYS), now); return; }
      if (e.target.closest("[data-wx]")) { wxSetup(); return; }
      const bc = e.target.closest("[data-bc]");
      if (bc) { if (bc.dataset.bc === "ok") { setBalances({}); changed(); toast("Thanks! I'll ask again next week."); } else balCheckEdit(); return; }
      const wz = e.target.closest("[data-wiz]");
      if (wz) { wizard(+wz.dataset.wiz, true); return; }
      const pj = e.target.closest("[data-pjump]");
      if (pj) { pcalJump(+pj.dataset.pjump, "top"); return; }
      const g = e.target.closest("[data-go]"); if (!g) return;
      const go = g.dataset.go;
      if (go === "edit") { editTodayModal(); return; }
      if (go === "setupmore-hide") { S.setupMore = Object.assign({}, S.setupMore, { hide: true }); changed(); toast("You can set these up any time in More → Settings."); return; }
      if (go === "messages") { openMessages(); return; }
      if (go === "notes") { openChat(); showPane("notes"); return; }
      if (go === "ask") { openChat(); showPane("timely"); return; }
      if (go === "addbill") { showTab("bills", null, "list"); setTimeout(() => $("billAdd").click(), 60); return; }
      if (go === "markday") { U.calView = "work"; showTab("cal"); window.scrollTo(0, 0); setTimeout(() => openSheet(today()), 60); return; }
      if (go === "pcal") { pcalJump(null, "top"); return; }
      if (go === "cal") U.calView = "work";
      if (go === "bills" || go === "goals" || go === "insights") { showTab("bills", null, go === "bills" ? "list" : go); window.scrollTo(0, 0); return; }
      showTab(go); window.scrollTo(0, 0);
    });
    swipeRows($("todayBody"), (ref, row) => payBill(ref, row.querySelector(".sw-paid"), row), (id) => editBill(id));
    setInterval(() => { if (U.tab === "today" && !document.hidden && !modal && !qs("#todayBody .swiping, #todayBody .sw-done")) renderToday(); }, 60e3);
    // Back on screen: the weather catches up now, since nothing was asked for while the app was away.
    document.addEventListener("visibilitychange", () => {
      if (modal || !wxLive()) return;
      const card = qs('#todayBody [data-td="weather"]'); if (card) card.outerHTML = wxCard(today(), Date.now());
    });
  }
  // A swipe or button changed a bill: it's saved right away (so a quick second swipe, and the server, see it), and the
  // screen is redrawn once the row's check mark has played. A swipe on that row before then redraws it first (swipeRows).
  let swRedraw = null;
  function savedRow(row, cls) {
    if (!row) { changed(); return; }
    row.classList.add(cls);
    if (!booting) S.updatedAt = Date.now();
    save(); if (!booting) badgeCheckSoon();
    clearTimeout(swRedraw); swRedraw = setTimeout(() => { swRedraw = null; redraw(); }, noFx() ? 100 : 380);
  }
  function flushRedraw() { if (!swRedraw) return false; clearTimeout(swRedraw); swRedraw = null; redraw(); return true; }
  // Mark one bill paid (Today, Your bills, a swipe): confetti and a line from the helper,
  // or the big party when it was the last one left that month. row: the line to check off and slide away first.
  function payBill(ref, from, row, stay) {
    const [key, k] = ref.split("|");
    const before = monthAllPaid(null, key);
    setBillPaid(key, k, true);
    const id = k.split("@")[0], b = (S.bills || []).find((x) => x.id === id);
    const party = !before && monthAllPaid(null, key);
    // 12.17: it stays where it is for 5 seconds, fading, with an Undo. Then it goes to the Paid group.
    fadeStart(id, "paid");
    if (row) { row.classList.add("fading"); row.style.setProperty("--fd", "0ms"); }
    savedRow(row, stay ? "sw-ok" : "sw-done");
    if (party) allPaidParty(key, from);
    else { celebrate(from); sfx("paid"); }
    undoBar(party ? "Everything's paid! 🎉" : TB.line(voice(), "paid", { bill: b ? b.name : "It", bot: botName() }), () => {
      fadeStop(id);
      if (((S.billsPaid || {})[key] || []).indexOf(k) >= 0) { setBillPaid(key, k, false); changed(); }
      billsRedraw();
    });
  }
  /* ---------- 12.18: mark several paid ----------
     Press and hold a bill in Your bills to start picking, tap more, then Mark paid marks them all at once,
     with one Undo for all of them. Only bills with something to pay now can be picked. */
  const billSel = { on: false, ids: new Set(), eat: false };
  function selStart(id) {
    if (billOpen) closeBillEditor();
    billExp.clear();
    billSel.on = true; billSel.ids = new Set([id]);
    // Letting go of the press that started it isn't a tap on the bill.
    billSel.eat = true;
    document.addEventListener("pointerup", () => setTimeout(() => { billSel.eat = false; }, 150), { once: true, capture: true });
    buzz(14); renderBillsList();
  }
  function selEnd() { if (!billSel.on) return; billSel.on = false; billSel.ids.clear(); if ($("billsList")) renderBillsList(); else selBar(); }
  function selBar() {
    let el = $("selBar");
    if (!billSel.on) { if (el) el.classList.remove("show"); return; }
    if (!el) {
      el = document.createElement("div"); el.id = "selBar"; el.className = "sel-bar"; el.setAttribute("role", "toolbar"); el.setAttribute("aria-label", "Bills you picked");
      el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.sel === "pay") selPay(b); else selEnd(); });
      document.body.appendChild(el);
    }
    const refs = selRefs(), sum = refs.reduce((t, r) => { const b = (S.bills || []).find((x) => x.id === r.split("|")[1].split("@")[0]); return t + (b ? +b.amount || 0 : 0); }, 0), n = refs.length;
    el.innerHTML = `<span><span><b>${n}</b> picked</span>${sum ? `<small>${MB(sum)}</small>` : ""}</span><button type="button" class="btn small" data-sel="pay"${n ? "" : " disabled"}>✓ Mark ${n > 1 ? `all ${n}` : "it"} paid</button><button type="button" class="btn small ghost" data-sel="x">Cancel</button>`;
    el.classList.add("show");
  }
  function selRefs() { return [...billSel.ids].map((id) => { const r = qs(`#billsList .bill-edit.closed[data-id="${CSS.escape(id)}"]`); return r ? r.dataset.selr || "" : ""; }).filter(Boolean); }
  function selPay(btn) { const refs = selRefs(); billSel.on = false; billSel.ids.clear(); payMany(refs, btn); }
  // Several bills marked paid at once (they fade like one does), with one Undo for all of them.
  function payMany(refs, from) {
    const done = [];
    refs.forEach((ref) => {
      const [key, k] = ref.split("|");
      if (!key || !k || ((S.billsPaid || {})[key] || []).indexOf(k) >= 0 || done.some((d) => d.k === k)) return;
      done.push({ key, k, id: k.split("@")[0], was: monthAllPaid(null, key) });
    });
    if (!done.length) { renderBillsList(); return; }
    done.forEach((d) => { setBillPaid(d.key, d.k, true); holdBill(d.k); fadeStart(d.id, "paid"); });
    const party = done.some((d) => !d.was && monthAllPaid(null, d.key));
    changed(); billsRedraw();
    if (party) allPaidParty(done[0].key, from); else { celebrate(from); sfx("paid"); }
    undoBar(party ? "Everything's paid! 🎉" : `Marked ${plural(done.length, "bill")} paid.`, () => {
      done.forEach((d) => { fadeStop(d.id); if (((S.billsPaid || {})[d.key] || []).indexOf(d.k) >= 0) setBillPaid(d.key, d.k, false); });
      changed(); billsRedraw();
    });
  }
  // 12.18: a new amount (in either bill editor) gets 5 seconds to undo, like Paid and Delete.
  function amountUndo(b, was) {
    undoBar(`${b.name || "The bill"} is now ${MB(+b.amount || 0)}.`, () => {
      const x = (S.bills || []).find((y) => y.id === b.id); if (!x) return;
      x.amount = was; x.updated = Date.now();
      // Undone in time: the change comes off the bill's history too, instead of a change and a change back.
      const h = x.hist || [], last = h[h.length - 1];
      if (last && /^changed the amount due/.test(last.t) && Date.now() - last.at < FADE_MS + 2000) h.pop();
      if (histShadow && !x.shared && x.id !== billOpen) histShadow.bills[x.id] = histFields(x);
      changed(); renderBillsList(); renderBills(); if (simpleOn()) renderSimpleBills();
      if (x.shared) sbQueue(0);
      toast(`${x.name || "The bill"} is back to ${MB(+was || 0)}.`);
    });
  }
  // Take a bill's paid mark off (Mark unpaid, or a swipe on a paid one). A shared one is unpaid for everyone.
  // Within 5 minutes of starting an expired bill again, it undoes that instead (reviveUndo).
  function unpayBill(ref, row) {
    const [key, k] = ref.split("|");
    const b = (S.bills || []).find((x) => x.id === k.split("@")[0]);
    const how = setBillPaid(key, k, false);
    savedRow(row, "sw-ok");
    if (how === "undone") toast(undoneMsg(b));
    else toast(b ? `Marked ${b.name || "the bill"} (${paidLabel(b, key, k)}) unpaid${b.shared ? " for everyone" : ""}.` : "Marked it unpaid.");
  }
  // A cancelled bill (still counting down or already expired) marked paid in Your bills: it starts again today
  // (T.billRevive). Its due date moves to today and the next one comes a period later. Un-marking it within
  // 5 minutes undoes all of that. One still counting down that's already marked paid this month is marked unpaid
  // by its swipe like any paid bill; a monthly one gets a Restart button (it starts again from the day it was paid).
  const REVIVE_MS = 5 * 60e3, REVIVE_FIELDS = ["expires", "due", "due2", "start", "pauses", "noDate"];
  let reviveTimer = null;
  const canRevive = (b) => !!b && b.freq !== "check" && !!(b.name || +b.amount) && T.billExpires(b) != null && !cxPaid(b);
  // A cancelled bill that hasn't expired yet and is already marked paid this month: that paid mark, or null.
  function cxPaid(b) {
    if (!b || T.billExpires(b) == null || expGone(b)) return null;
    const t = today(), st = T.billStatus(b, S, t), p = T.parts(t);
    return st.state === "paid" && st.lastRef && st.lastRef.key === `${p.y}-${String(p.m).padStart(2, "0")}` ? st.lastRef : null;
  }
  // The day a bill started from a paid mark counts from: the day it was marked paid (not after today).
  const paidDay = (ref) => { const on = (S.billsPaidOn || {})[`${ref.key}|${ref.payKey}`], d = on ? T.dnum(on) : null; return d != null ? Math.min(d, today()) : today(); };
  function revivedNow(b) {
    const r = b && (U.revived || {})[b.id];
    return r && Date.now() - r.at < REVIVE_MS ? r : null;
  }
  const undoneMsg = (b) => {
    const ex = T.billExpires(b);
    return `Undone: ${b ? b.name || "the bill" : "it"} is cancelled again${ex != null ? ` (it ${ex < today() ? "expired" : "expires"} ${dayShort(ex)})` : ""}${b && b.shared ? " for everyone" : ""}.`;
  };
  // ref: a paid mark it already has (Restart): it starts again from the day that was paid, with no new paid mark.
  function reviveBill(b, from, row, ref) {
    const t = today(), r = T.billRevive(b, S, ref ? paidDay(ref) : t), now = Date.now(), was = {};
    if (ref) { r.key = ref.key; r.pk = ref.payKey; }
    REVIVE_FIELDS.forEach((f) => { if (b[f] !== undefined) was[f] = JSON.parse(JSON.stringify(b[f])); });
    const had = ((S.billsPaid || {})[r.key] || []).indexOf(r.pk) >= 0, on0 = (S.billsPaidOn || {})[`${r.key}|${r.pk}`] || null;
    REVIVE_FIELDS.forEach((f) => { if (r.bill[f] === undefined) delete b[f]; else b[f] = r.bill[f]; });
    if (!ref) tickPaid(r.key, r.pk, true);
    const keep = {};
    Object.keys(U.revived || {}).forEach((id) => { if (now - U.revived[id].at < REVIVE_MS) keep[id] = U.revived[id]; });
    keep[b.id] = { at: now, was, key: r.key, pk: r.pk, had, on0 };
    U.revived = keep;
    // Your own bill's history gets one line for all of it (a shared bill's is written by the server).
    if (!b.shared && histShadow) {
      histShadow.bills[b.id] = histFields(b); if (!ref) histShadow.paid.add(`${r.key}|${r.pk}`);
      const due = T.billNoDate(b) ? "" : `due ${dueWordsC(b)} from now on`;
      histAdd(b, `started it again${ref ? (due ? `: ${due}` : "") : `: paid ${paidLabel(b, r.key, r.pk)}${due ? `, ${due}` : ""}`}`);
    }
    savedRow(row, "sw-ok");
    celebrate(from); sfx("paid");
    const nx = T.billNext(b, t + 1, S);
    const next = b.freq === "once" ? "" : T.billNoDate(b) ? ` Next one: ${T.MONTHS_LONG[T.parts(T.addMonths(t, 1)).m - 1]}.` : nx != null ? ` Next one due ${fmtD(nx)}.` : "";
    const how = !ref ? ": paid today" : T.billNoDate(b) ? "" : `: due ${dueWordsC(b)} from now on`;
    toast(`${b.name || "The bill"} is back on${b.shared ? " for everyone" : ""}${how}.${next}`);
    // When the 5 minutes are up, its swipe goes back to plain Unpaid.
    clearTimeout(reviveTimer); reviveTimer = setTimeout(() => { if (!billOpen) renderBillsList(); }, REVIVE_MS + 300);
  }
  // Undo a restart (within 5 minutes): it's cancelled again with its old due date, and today's paid mark comes off.
  function reviveUndo(b) {
    const r = revivedNow(b);
    if (!r) return false;
    REVIVE_FIELDS.forEach((f) => { if (r.was[f] === undefined) delete b[f]; else b[f] = JSON.parse(JSON.stringify(r.was[f])); });
    if (!r.had) tickPaid(r.key, r.pk, false);
    else if (r.on0) { S.billsPaidOn = S.billsPaidOn || {}; S.billsPaidOn[`${r.key}|${r.pk}`] = r.on0; }
    U.revived = Object.assign({}, U.revived); delete U.revived[b.id];
    if (!b.shared && histShadow) {
      histShadow.bills[b.id] = histFields(b); if (!r.had) histShadow.paid.delete(`${r.key}|${r.pk}`);
      const h = b.hist || []; if (h.length && /^started it again/.test(h[h.length - 1].t)) h.pop();
    }
    return true;
  }
  // Open a bill's editor on the Bills tab.
  function editBill(id) {
    closeBillEditor(); billExp.clear(); billOpen = id;
    showTab("bills", null, "list");
    setTimeout(() => { const r = qs("#billsList .bill-edit.open"); if (r) r.scrollIntoView({ block: "center", behavior: noFx() ? "auto" : "smooth" }); }, 80);
  }
  // Every bill this month is paid: a big burst of confetti, the helper dances and says so.
  function allPaidParty(key, from) {
    const month = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1).toLocaleString("en-US", { month: "long" });
    const msg = TB.line(voice(), "allPaid", { month, bot: botName() });
    flashMood("excited", 4500);
    buzz([20, 60, 20, 60, 40]);
    sfx("party");
    setTimeout(() => { toast(msg); if (window.scrollY < 200) showBubble(msg, 6000); }, 250);
    const f = $("askFab");
    if (f && !noFx()) { f.classList.remove("t-dance"); void f.offsetWidth; f.classList.add("t-dance"); setTimeout(() => f.classList.remove("t-dance"), 3000); }
    if (noFx()) return;
    celebrate(from, true);
    const colors = [ACC, "#22c55e", "#facc15", "#f472b6", "#a78bfa", "#38bdf8", "#fb923c"];
    const n = lessFx() ? 36 : 110;
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      p.className = "confetti rain";
      p.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % colors.length]};--x:${Math.round((Math.random() * 2 - 1) * 120)}px;--r:${Math.round(Math.random() * 900 - 450)}deg;--d:${(2.2 + Math.random() * 1.6).toFixed(2)}s;animation-delay:${(Math.random() * .7).toFixed(2)}s;width:${(6 + Math.random() * 5).toFixed(1)}px;height:${(8 + Math.random() * 8).toFixed(1)}px`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 4800);
    }
  }
  /* ---------- swipe a bill: right = paid, left = open it ----------
     Rows (.sw-row) hold .sw-bg (what shows underneath) and .sw-fg (the part that moves).
     data-sw-r = "month|payKey" to mark paid, data-sw-l = the bill's id to open. Up and down still scrolls.
     Notifications use it too (right = delete, left = open); opt.tip = the U key that remembers you've swiped there. */
  function swipeRows(box, onRight, onLeft, opt) {
    let sw = null, eat = false;
    const reset = (el) => { el.classList.remove("swiping", "sw-r", "sw-l"); const fg = qs(".sw-fg", el); if (fg) fg.style.transform = ""; };
    box.addEventListener("pointerdown", (e) => {
      let el = e.target.closest(".sw-row");
      if (!el || e.button > 0 || box.classList.contains("selecting") || e.target.closest("input, select, textarea, a, [contenteditable]") || el.classList.contains("sw-done")) return;
      if (el.classList.contains("sw-ok")) {
        // Still showing the last swipe's check mark: draw it as it is now, then swipe that (the same bill only).
        const id = el.dataset.swL;
        if (!flushRedraw()) return;
        const hit = document.elementFromPoint(e.clientX, e.clientY), nr = hit && box.contains(hit) ? hit.closest(".sw-row") : null;
        if (!nr || nr.dataset.swL !== id || nr.classList.contains("sw-ok")) return;
        el = nr;
      }
      if (!el.dataset.swR && !el.dataset.swL) return;
      sw = { el, fg: qs(".sw-fg", el), x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
    });
    box.addEventListener("pointermove", (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        if (Math.abs(dx) < 12) return;
        sw.on = true; sw.el.classList.add("swiping");
        try { sw.el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const r = !!sw.el.dataset.swR, l = !!sw.el.dataset.swL;
      let d = dx;
      if ((d > 0 && !r) || (d < 0 && !l)) d /= 5; // barely moves toward a side that does nothing
      d = Math.max(-140, Math.min(140, d));
      sw.dx = d;
      if (sw.fg) sw.fg.style.transform = `translateX(${d}px)`;
      const goR = r && d > 72, goL = l && d < -72;
      if ((goR && !sw.el.classList.contains("sw-r")) || (goL && !sw.el.classList.contains("sw-l"))) buzz(8);
      sw.el.classList.toggle("sw-r", goR); sw.el.classList.toggle("sw-l", goL);
    });
    box.addEventListener("pointerup", (e) => {
      if (!sw || e.pointerId !== sw.id) { sw = null; return; }
      const { el, on } = sw; sw = null;
      if (!on) return;
      eat = true; setTimeout(() => { eat = false; }, 400);
      const goR = el.classList.contains("sw-r"), goL = el.classList.contains("sw-l");
      if (goR || goL) { const k = (opt && opt.tip) || "swipeTip"; U[k] = Math.max(2, +U[k] || 0); }
      if (goR) { el.classList.remove("swiping", "sw-l"); const fg = qs(".sw-fg", el); if (fg) fg.style.transform = ""; onRight(el.dataset.swR, el); return; }
      reset(el);
      if (goL) onLeft(el.dataset.swL, el);
    });
    box.addEventListener("pointercancel", () => { if (sw) { reset(sw.el); sw = null; } });
    // A swipe ends with a click: don't let it press the button under your finger.
    box.addEventListener("click", (e) => { if (eat && e.target.closest(".sw-row")) { e.preventDefault(); e.stopPropagation(); eat = false; } }, true);
  }
  // A little burst of confetti from a button (marking a bill paid). Skipped when the phone asks for less motion.
  function celebrate(from, big) {
    const f = $("askFab"); if (f && !big) { f.classList.remove("t-happy"); void f.offsetWidth; f.classList.add("t-happy"); }
    if (!big) flashMood("excited", 2200);
    if (!big) buzz(18);
    if (noFx() || !from || !from.getBoundingClientRect) return;
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (!r.width && !r.height) return;
    const colors = ["#22c55e", ACC, "#facc15", "#f472b6", "#a78bfa"];
    const n = lessFx() ? 8 : big ? 28 : 16;
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      p.className = "confetti";
      const a = (Math.PI * 2 * i) / n + Math.random() * .4, d = (big ? 60 : 40) + Math.random() * (big ? 80 : 50);
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px;--r:${Math.random() * 540 - 270}deg`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }

  /* ---------- guided tour (Timely shows new users around) ---------- */
  let tourStep = -1;
  // 12.09: one stop per tab (it was 15), then Timely's button.
  function tourSteps() {
    const nm = String(S.name || "").trim();
    return [
      { sel: ".balance-strip", tab: "today", t: `Thanks${nm ? ", " + esc(nm) : ""}! Here's a quick tour, one stop per tab. These are your balances: <b>UPT</b>, <b>Flexible</b> and <b>Standard PTO</b>. Tap one to update it. Below them is <b>Today</b>: your shift, bills due (tap ✓ to mark one paid) and anything new.` },
      { sel: "#pResult .hero-result", tab: "plan", t: "<b>Time</b> has two parts. <b>Plan</b> shows the earliest you can leave, or if you can leave at a certain time, and what it uses. <b>Earn</b> shows how much UPT and PTO you'll build up." },
      { sel: "#nextPayCard", tab: "pay", t: "<b>Pay</b> estimates each paycheck: gross, taxes and take-home, and which bills it pays. After payday, add your pay stub and I'll learn your real numbers." },
      { sel: "#tab-cal .cal-card", tab: "cal", t: "Your <b>Calendar</b>. In <b>Work</b>, tap any day to mark VET, MET, PTO or a call-out, and check if you can <b>swap</b> or <b>cover</b> a shift. <b>Personal</b> is for your own plans, birthdays and holidays." },
      { sel: "#billsEditCard", tab: "bills", t: "<b>Bills</b>: add what you pay, and swipe one right to mark it paid. <b>By paycheck</b> shows which check pays each bill. <b>Borrowed Funds</b>, <b>Insights</b> and <b>Goals</b> are here too." },
      { sel: "#moreNav", tab: "more", t: "<b>More</b> has the rules and your <b>Settings</b>: your schedule, pay, backup, themes and how I look." },
      { sel: "#askFab", tab: "today", t: `And that's me! Tap me any time to ask something, like “Can I leave at 2 AM?”. The Inbox button at the top has your messages and notifications. You're all set${nm ? ", " + esc(nm) : ""}! 🎉`, last: true },
    ];
  }
  // Type a message like Timely is writing it (HTML tags appear at once, letters one by one).
  let typing = null;
  function typeTour(html) {
    const p = $("tourText");
    if (typing) { clearInterval(typing.id); typing = null; }
    p.style.minHeight = "";
    p.innerHTML = html;
    if (noFx()) return;
    p.style.minHeight = p.offsetHeight + "px"; // keep the bubble's size steady while typing
    const parts = html.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/gi) || [];
    let i = 0, out = "";
    p.innerHTML = "";
    p.classList.add("typing-now");
    const tav = document.querySelector(".tour-head .timely"); if (tav) tav.classList.add("talking");
    const id = setInterval(() => {
      // 2 characters per tick: about 65 letters a second
      for (let n = 0; n < 2 && i < parts.length; ) { const t = parts[i++]; out += t; if (t[0] !== "<") n++; }
      p.innerHTML = out;
      if (i >= parts.length) finishTyping();
    }, 30);
    typing = { id, html };
  }
  function finishTyping() {
    if (!typing) return false;
    clearInterval(typing.id);
    $("tourText").innerHTML = typing.html;
    $("tourText").classList.remove("typing-now");
    const tav = document.querySelector(".tour-head .timely"); if (tav) tav.classList.remove("talking");
    typing = null;
    return true;
  }
  function startTour() {
    if (window.TBFun) window.TBFun.stop();
    closeChat(); hideBubble();
    U.calView = "work"; // the tour's Calendar stop is the Work calendar
    if (!$("tour")) {
      const el = document.createElement("div");
      el.id = "tour"; el.className = "tour hidden";
      el.innerHTML = `<div class="tour-spot"></div><div class="tour-tip" role="dialog" aria-live="polite">
        <div class="tour-head">${timely("t-float")}<b data-botname>${esc(botName())}</b><span class="muted small" id="tourCount"></span></div>
        <p id="tourText"></p>
        <div class="tour-btns"><button type="button" class="link-btn" id="tourSkip">Skip tour</button><span></span>
          <button type="button" class="btn ghost small" id="tourBack">Back</button><button type="button" class="btn small" id="tourNext">Next</button></div></div>`;
      document.body.appendChild(el);
      $("tourNext").addEventListener("click", () => { if (!finishTyping()) showTourStep(tourStep + 1); });
      $("tourBack").addEventListener("click", () => showTourStep(tourStep - 1));
      $("tourSkip").addEventListener("click", endTour);
      window.addEventListener("resize", () => { if (tourStep >= 0) placeTour(); });
    }
    $("tour").classList.remove("hidden");
    fabTuck(false);
    showTourStep(0);
  }
  function endTour() {
    finishTyping();
    tourStep = -1;
    if ($("tour")) $("tour").classList.add("hidden");
    S.toured = true; save();
    showTab("today"); window.scrollTo(0, 0); // the tour always ends on Today
    fabTuckSoon(4000);
    if (!S.homeTip && !isInstalled()) setTimeout(homeScreenTip, 500);
    const f = $("askFab"); f.classList.remove("t-wave"); void f.offsetWidth; f.classList.add("t-wave");
  }
  function showTourStep(i) {
    const steps = tourSteps();
    if (i >= steps.length) return endTour();
    if (i < 0) i = 0;
    tourStep = i;
    const st = steps[i];
    if (st.tab && (U.tab !== st.tab || (st.tab === "bills" && U.billsSub !== "list"))) { showTab(st.tab, null, st.tab === "bills" ? "list" : null); window.scrollTo(0, 0); }
    typeTour(st.t);
    $("tourCount").textContent = `${i + 1} of ${steps.length}`;
    $("tourBack").classList.toggle("hidden", i === 0 || !!st.last);
    $("tourSkip").classList.toggle("hidden", !!st.last);
    $("tourNext").textContent = st.last ? "Done" : i === 0 ? "Show me" : "Next";
    const svg = qs("#tour .timely"); svg.classList.remove("t-pop"); void svg.getBoundingClientRect(); svg.classList.add("t-pop");
    const el = st.sel ? qs(st.sel) : null;
    // A card taller than half the screen (lots of bills) shows from its top instead.
    if (el && st.sel.indexOf(".tabbar") < 0 && st.sel !== "#askFab") el.scrollIntoView({ block: el.offsetHeight > window.innerHeight * 0.5 ? "start" : "center" });
    placeTour();
  }
  function placeTour() {
    const st = tourSteps()[tourStep], spot = qs("#tour .tour-spot"), tip = qs("#tour .tour-tip");
    const el = st && st.sel ? qs(st.sel) : null;
    if (!el) {
      spot.classList.add("none");
      tip.style.top = "50%"; tip.style.transform = "translate(-50%, -50%)";
      return;
    }
    const b = el.getBoundingClientRect(), pad = 6, tall = window.innerHeight * 0.5;
    const r = b.height > tall ? { left: b.left, width: b.width, top: Math.max(b.top, 10), height: tall, bottom: Math.max(b.top, 10) + tall } : b;
    spot.classList.remove("none");
    spot.style.borderRadius = el.id === "askFab" ? "50%" : "16px";
    Object.assign(spot.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    const below = r.top + r.height / 2 < window.innerHeight / 2;
    tip.style.transform = "translateX(-50%)";
    if (below) tip.style.top = Math.min(r.bottom + 14, window.innerHeight - tip.offsetHeight - 10) + "px";
    else tip.style.top = Math.max(10, r.top - tip.offsetHeight - 14) + "px";
  }

  // While "guess" is on, the tax boxes are greyed out and show the estimated range.
  function guessUI(on, fedEl, stateEl) {
    [[fedEl, "fed"], [stateEl, "state"]].forEach(([el, k]) => {
      if (!el) return;
      const [lo, hi] = T.taxRange(k);
      if (on) { el.value = ""; el.placeholder = `≈ ${lo}–${hi}%`; }
      else { el.placeholder = "blank"; if (el.value === "") el.value = S.taxes[k + "Pct"] === "" || S.taxes[k + "Pct"] == null ? "" : S.taxes[k + "Pct"]; }
      el.disabled = on;
      el.closest(".field").classList.toggle("locked", on);
    });
  }
  // Rough take-home range: 1% lower to 1% higher than the estimate.
  function netRange(net) { return net > 0 ? `${M(net * 0.99)} – ${M(net * 1.01)}` : M(net); }
  // "December 13th" style date for a day number.
  function ordDate(dn) {
    const d = new Date(dn * 864e5), n = d.getUTCDate();
    const suf = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
    return `${d.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })} ${n}${suf}`;
  }
  function payTable(pc) {
    const w = pc.week, d = pc.ded;
    const rows = w.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${l.hours.toFixed(2)}</td><td>${M(l.rate)}/hr</td><td>${M(l.amount)}</td></tr>`).join("");
    const groups = {};
    d.items.forEach((i) => { (groups[i.group] = groups[i.group] || []).push(i); });
    const dedRows = Object.keys(groups).map((g) => {
      const sum = groups[g].reduce((t, i) => t + i.amount, 0);
      const gc = "ded-" + g.toLowerCase();
      return `<tr class="${gc}"><td><b>${g}</b></td><td>−${M(sum)}</td></tr>` + groups[g].map((i) => `<tr class="sub ${gc}"><td>${esc(i.label)}</td><td>−${M(i.amount)}</td></tr>`).join("");
    }).join("");
    return `<div class="table-wrap"><table class="table"><tr><th>Earnings</th><th>Hours</th><th>Pay per hr</th><th>Amount</th></tr>${rows || `<tr><td colspan="4" class="muted">No paid hours this week.</td></tr>`}
      <tr class="total gross-row"><td>Gross</td><td>${(w.worked / 60 + (w.min.flex + w.min.std + w.min.hol) / 60).toFixed(2)}</td><td></td><td>${M(w.gross)}</td></tr></table></div>
      ${d.items.length ? `<div class="table-wrap"><table class="table"><tr><th>Deductions</th><th>Amount</th></tr>${dedRows}<tr class="total net-row"><td>Pay after deductions</td><td>${M(d.net)}</td></tr></table></div>` : ""}`;
  }
  function renderPay() {
    const has = +S.pay.base > 0;
    $("payNeedsSetup").classList.toggle("hidden", has);
    $("nextPayCard").classList.toggle("hidden", !has);
    $("payChartCard").classList.toggle("hidden", !has);
    if (!has) { $("payRange").innerHTML = `<p class="muted">Add your pay per hr in Settings to see estimates.</p>`; return; }
    const ws = T.nextPaycheckWeek(today(), S) + 7 * (U.payOffset || 0);
    const pc = T.paycheck(ws, S, DAYS, today());
    const key = T.dstr(pc.payDn);
    const started = pc.ws <= today();
    const any = started ? +(U.anytime[key] || 0) : 0;
    const pd = new Date(pc.payDn * 864e5);
    const wdName = pd.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const md = pd.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    $("nextPayCard").querySelector("h2").textContent = `Paycheck · ${wdName}`;
    const past = pc.payDn < today();
    const when = past ? "Paid" : U.payOffset === 0 ? "Next paycheck" : "Upcoming";
    const w = pc.week;
    // Once you add the pay stub for this check, its numbers replace the estimate (and the estimate is shown next to them).
    const st = T.stubForWeek(S, pc.ws), real = st ? T.stubTotals(st) : null;
    const net = real ? real.net : pc.ded.net, gross = real ? real.gross : w.gross;
    const estNet = st && st.est ? +st.est.net || 0 : pc.ded.net;
    const depo = S.deductions.anytime && any && started ? Math.max(0, net - any) : null;
    const upt = w.rows.reduce((t, r) => t + (r.p.working ? T.uptEarned(r.p.worked.total, S) : 0), 0);
    const canStub = pc.payDn - 2 <= today();
    payStubShown = canStub && !real; // 12.09: then the Taxes card doesn't show a second "Add pay stub" button
    const sub = depo != null ? `Take-home after the ${M(any)} Anytime Pay you took` : real ? `From your pay stub · ${stubDiffText(net - estNet)}` : `Take-home, about ${netRange(net)}`;
    // One big number (what lands in your account), then a short plain list.
    $("payOne").innerHTML = `<div class="hero-result pay-hero"><div class="kicker">${when} · ${md}, ${pd.getUTCFullYear()}${real ? ` · <span class="stub-tag">${ico("check", "in-ic")}stub</span>` : ""}</div><div class="big" data-odo="pay" data-count="${Math.round((depo != null ? depo : net) * 100) / 100}" data-fmt="money">${M(depo != null ? depo : net)}</div>
        <p>${sub}</p></div>
      ${!past && T.holidayName(pc.payDn, S) ? `<p class="hol-note">★ Payday is ${esc(T.holidayName(pc.payDn, S))}, so this check may arrive early.</p>` : ""}
      ${depo != null && any > net ? `<p class="note warn">That's more than this paycheck's take-home, so the deposit shows $0.00.</p>` : ""}
      <dl class="kv">
        <div><dt>For work</dt><dd>${ordDate(pc.ws)} – ${ordDate(pc.we)}</dd></div>
        <div><dt>Hours worked</dt><dd>${D(w.worked)}${upt ? ` <span class="muted">· +${D(upt)} UPT</span>` : ""}</dd></div>
        <div><dt>Before taxes</dt><dd>${M(gross)}</dd></div>
        <div><dt>Taxes & deductions</dt><dd class="bad-t">−${M(gross - net)}</dd></div>
        ${depo != null ? `<div><dt>Anytime Pay taken</dt><dd class="bad-t">−${M(any)}</dd></div>` : ""}
      </dl>
      ${checkCoversHtml(pc.payDn)}
      ${real ? `<details class="paycheck" open><summary><span>Your stub vs. the estimate</span><span class="muted">details ▾</span></summary>${stubCompareHtml(st, pc)}</details>
        <div class="stub-btns"><button type="button" class="btn ghost small" data-stub-edit="${esc(st.id || "")}">${ico("pencil", "in-ic")}Edit pay stub</button></div>`
      : `<details class="paycheck"><summary><span>Pay stub estimate</span><span class="muted">details ▾</span></summary>${payTable(pc)}${pc.ded.learned ? `<p class="muted small">Income tax fine-tuned from your pay stubs.</p>` : ""}</details>
        ${canStub ? `<div class="stub-btns"><button type="button" class="btn small" data-stub-add="${pc.ws}">📄 Add your pay stub</button>${S.stubScan ? `<button type="button" class="btn ghost small" data-stub-scan="${pc.ws}">${ico("camera", "in-ic")}Scan it</button>` : ""}<span class="muted small">See how close the estimate was, and Timely learns your real numbers.</span></div>` : ""}`}`;
    $("anytimeFold").classList.toggle("hidden", !S.deductions.anytime || !started);
    if (any > 0) $("anytimeFold").open = true;
    $("anytimeLater").classList.toggle("hidden", !S.deductions.anytime || started);
    $("anytimeLater").textContent = `Anytime Pay for this check opens once the pay period starts on ${ordDate(pc.ws)}.`;
    $("payAnytime").dataset.net = pc.ded.net;
    if (document.activeElement !== $("payAnytime")) $("payAnytime").value = any || "";
    $("payAnytime").dataset.key = key;
    renderTaxCard();
    renderPayChart();
    renderPayRange();
  }
  // Which bills a paycheck pays: Bills puts each bill with the last paycheck before its due date,
  // so that's the bills due from this payday until the next one (some may be early next month).
  function checkCovers(payDn) {
    if (!(S.bills || []).some((b) => +b.amount > 0)) return null;
    const t = today(), any = U.anytime || {}, p = T.parts(payDn), np = T.parts(T.addMonths(T.fromYMD(p.y, p.m, 1), 1));
    const r1 = T.billsMonth(p.y, p.m, S, DAYS, t, any), r2 = T.billsMonth(np.y, np.m, S, DAYS, t, any);
    const g1 = r1.groups.find((g) => g.payDn === payDn && !g.prior), g2 = r2.groups.find((g) => g.payDn === payDn && g.prior);
    if (!g1) return null;
    const bills = g1.bills.concat(g2 ? g2.bills : []).sort((a, b) => a.dueDn - b.dueDn);
    const total = Math.round(bills.reduce((x, b) => x + b.amount, 0) * 100) / 100;
    const next = r1.groups.concat(r2.groups).filter((g) => !g.prior && g.payDn > payDn).sort((a, b) => a.payDn - b.payDn)[0];
    return { bills, total, deposit: g1.deposit, left: Math.round((g1.deposit - total) * 100) / 100, next: next ? next.payDn : null, past: payDn < t };
  }
  function checkCoversHtml(payDn) {
    let c = null; try { c = checkCovers(payDn); } catch (_) { c = null; }
    if (!c) return "";
    const till = c.next != null ? ` until ${esc(fmtD(c.next))}` : "";
    if (!c.bills.length) return `<div class="pay-covers"><div class="pcv-head"><b>${ico("receipt", "in-ic")} This check pays</b></div><p class="muted small">No bills are due${till}. All ${M(c.deposit)} is yours to keep or save.</p></div>`;
    const unpaid = c.bills.filter((b) => !b.paid).length;
    return `<div class="pay-covers"><div class="pcv-head"><b>${ico("receipt", "in-ic")} This check pays</b><span class="muted small">${c.bills.length} bill${c.bills.length === 1 ? "" : "s"} due${till}</span></div>
      <ul class="pcv-list">${c.bills.map((b) => `<li class="${b.paid ? "paid" : ""}">${billIconHtml(billSrc(b), "xs")}<span>${esc(b.name)}<small>${b.perCheck ? "Each paycheck" : `Due ${esc(fmtD(b.dueDn))}`}${b.paid ? ` · <span class="c-net">${ico("check", "in-ic")}paid</span>` : b.autopay ? " · autopay" : ""}</small></span><b>${M(b.amount)}</b></li>`).join("")}</ul>
      <div class="pcv-left${c.left < 0 ? " short" : ""}"><span>${c.left < 0 ? "Short by" : "Left after bills"}</span><b>${M(Math.abs(c.left))}</b></div>
      ${c.left < 0 ? `<p class="small late">These bills are more than this check. Pay some from the check before, or move a due date.</p>` : ""}
      ${unpaid ? `<button type="button" class="link-btn" data-bgo="list">Open in Bills ›</button>` : ""}</div>`;
  }
  /* ---------- pay stubs, tax brackets and the refund check ---------- */
  // "$12.40 more than the estimate" / "$3.10 less" / "right on the estimate".
  function stubDiffText(diff) {
    if (Math.abs(diff) < 0.5) return "right on the estimate";
    return `${M(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than the estimate`;
  }
  // The estimate a stub is compared to: the one Timely showed when you added it (or today's, for older stubs).
  function stubEstFor(st, pc) {
    if (st.est && typeof st.est === "object") return st.est;
    return T.stubFlat(T.stubFromEstimate(pc || T.paycheck(T.dnum(st.ws || st.pay), S, DAYS, today())));
  }
  function stubCompareHtml(st, pc) {
    const rows = T.stubCompare(st, stubEstFor(st, pc));
    const cell = (r) => (Math.abs(r.diff) < 0.005 ? `<td class="muted">—</td>` : `<td class="${(r.key === "gross" || r.key === "net" ? r.diff > 0 : r.diff < 0) ? "c-net" : "late"}">${r.diff > 0 ? "+" : "−"}${M(Math.abs(r.diff)).replace("−", "")}</td>`);
    const t = T.stubTotals(st);
    return `<div class="table-wrap"><table class="table stub-cmp"><tr><th></th><th>Estimate</th><th>Your stub</th><th>Diff</th></tr>
      ${rows.map((r) => `<tr class="${r.key === "gross" || r.key === "net" ? "total" : ""}"><td>${esc(r.label)}</td><td>${M(r.est)}</td><td>${M(r.act)}</td>${cell(r)}</tr>`).join("")}</table></div>
      ${Math.abs(t.off) >= 0.05 ? `<p class="muted small">Your stub's take-home is ${M(t.net)}; its lines add up to ${M(t.calc)}. A line may be missing (that's okay).</p>` : ""}`;
  }
  // The last paychecks you could have a stub for (paid, or paid in the next 2 days), newest first.
  function stubWeeks(n) {
    let ws = T.nextPaycheckWeek(today(), S);
    while (T.paydayFor(ws, S) - 2 > today()) ws -= 7;
    const out = [];
    for (let i = 0; i < (n || 8); i++, ws -= 7) out.push(ws);
    return out;
  }
  // Money in a short "$1,234" or "$12.50" form for chips.
  const M0 = (x) => (Math.abs(x) >= 100 ? M(Math.round(x)).replace(/\.00$/, "") : M(x));
  // Yearly amounts (12.11): whole dollars ("$99", "$144", "$14,400"), cents only under $100 when there are some ("$59.88").
  const MY = (x) => (Math.abs(x) >= 100 || Math.round(x) === x ? M(Math.round(x)).replace(/\.00$/, "") : M(x));
  function taxYearShown() {
    // Jan 1 – Apr 15 is filing season: the refund check looks at last year.
    const p = T.parts(today());
    return p.m < 4 || (p.m === 4 && p.d <= 15) ? p.y - 1 : p.y;
  }
  const W4_ST = { single: "Single", mfj: "Married filing jointly", hoh: "Head of household" };
  const DE4_ST = { single: "Single", mfj: "Married, one income", hoh: "Head of household" };
  function sugText(x) {
    if (x.key === "w4") return `Your stubs match a W-4 of <b>${esc(W4_ST[x.to.status])}${x.to.step2 ? ", Step 2 checked" : ""}</b> (about ${M(x.miss)} off a check instead of ${M(x.was)}).`;
    if (x.key === "de4") return `Your stubs match a DE 4 of <b>${esc(DE4_ST[x.to.status])}, ${x.to.allow} allowance${x.to.allow === 1 ? "" : "s"}</b> (about ${M(x.miss)} off a check instead of ${M(x.was)}).`;
    const f = (v) => (x.money ? M(v) : `${v}%`);
    return `${esc(x.label)}: your stub says <b>${f(x.to)}</b>, Settings has ${f(x.now)}.`;
  }
  let payStubShown = false;
  function renderTaxCard() {
    const el = $("taxCard");
    if (!el) return;
    const has = +S.pay.base > 0;
    el.classList.toggle("hidden", !has);
    if (!has) { el.innerHTML = ""; return; }
    const t0 = today(), ws = T.nextPaycheckWeek(t0, S), pc = T.paycheck(ws, S, DAYS, t0), d = pc.ded, w = pc.week;
    const br = T.taxBrackets(d.taxable || 0, S, pc.payDn), mode = S.taxes.mode;
    const after = (x) => T.round2(T.deductions(w.gross + x, S, pc.payDn, t0).net - d.net);
    const diff = +((S.pay.diffs || {})[S.schedule.kind] || 0);
    const otHr = T.round2(((+S.pay.base || 0) + (S.pay.diffOnOtDt ? diff : 0)) * (+S.pay.otMult || 1.5));
    const pct = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : 0);
    const stubs = (S.stubs || []).slice().sort((a, b) => (a.pay < b.pay ? 1 : -1));
    const k = T.taxLearn(S), sp = T.stubPcts(S), sug = memo("stubSuggest", () => T.stubSuggest(S));
    const yr = taxYearShown(), rc = memo("yearTax|" + yr, () => T.yearTaxCheck(yr, S, DAYS, t0));
    const back = (v) => (Math.abs(v) < 1 ? `<b>about even</b>` : v > 0 ? `<b class="c-net">refund about ${M0(v)}</b>` : `<b class="late">owe about ${M0(-v)}</b>`);
    const howMode = mode === "brackets"
      ? `${esc(W4_ST[(S.taxes.w4 || {}).status] || "Single")}${(S.taxes.w4 || {}).step2 ? " (Step 2)" : ""} · CA ${esc(DE4_ST[(S.taxes.de4 || {}).status] || "Single")}, ${+(S.taxes.de4 || {}).allow || 0} allowance${+(S.taxes.de4 || {}).allow === 1 ? "" : "s"}`
      : mode === "fit" ? "matched to your pay stub points" : S.taxes.guess ? "a rough guess" : `flat ${+S.taxes.fedPct || 0}% federal, ${+S.taxes.statePct || 0}% state`;
    const list = stubs.slice(0, U.stubsAll ? 104 : 4).map((st) => {
      const tt = T.stubTotals(st), e = stubEstFor(st), dd = tt.net - (+e.net || 0);
      return `<button type="button" class="stub-row" data-stub-edit="${esc(st.id || "")}"><span class="stub-ic">📄</span><span class="stub-main"><b>${esc(fmtD(T.dnum(st.pay)))}</b><small>${M(tt.gross)} gross · ${M(tt.taxes)} taxes</small></span>
        <span class="stub-amt"><b>${M(tt.net)}</b><small class="${Math.abs(dd) < 0.5 ? "muted" : dd > 0 ? "c-net" : "late"}">${Math.abs(dd) < 0.5 ? "on the estimate" : `${dd > 0 ? "+" : "−"}${M(Math.abs(dd))} vs. estimate`}</small></span></button>`;
    }).join("");
    const learnLine = !stubs.length ? `<p class="muted small">After payday, add your pay stub. Timely compares it to the estimate and learns your real tax.</p>`
      : mode === "brackets" && S.taxes.learn !== false && (k.fedN || k.stateN)
        ? `<p class="small">📚 Learned from ${k.n} stub${k.n === 1 ? "" : "s"}: estimates use ${k.fedN ? `<b>${Math.round(k.fed * 100)}%</b> of the federal bracket math` : ""}${k.fedN && k.stateN ? " and " : ""}${k.stateN ? `<b>${Math.round(k.state * 100)}%</b> of California's` : ""}.</p>`
        : `<p class="muted small">From ${stubs.length} stub${stubs.length === 1 ? "" : "s"}.${mode !== "brackets" ? " Switch Settings → Taxes to the tax brackets so Timely can learn from them." : ""}</p>`;
    const pcts = sp.n ? `<div class="tax-pcts">${[["Federal", sp.fed, "of taxable pay"], ["California", sp.state, "of taxable pay"], ["Social Security", sp.ss], ["Medicare", sp.med], ["SDI", sp.sdi], ["Take-home", sp.net, "of gross"]]
      .filter((x) => x[1] != null).map((x) => `<span class="tax-pct"><b>${x[1]}%</b><small>${x[0]}${x[2] ? ` <i>${x[2]}</i>` : ""}</small></span>`).join("")}</div>` : "";
    el.innerHTML = `<div class="card-head"><h2>${ico("landmark", "h-ic")}Taxes &amp; pay stubs</h2>${mode === "brackets" ? `<span class="chip" title="${br.fedYear} federal, ${br.caYear} California tables">${br.year} brackets</span>` : ""}</div>
      <div class="tax-brs"><div class="tax-br"><small>Federal bracket</small><b>${br.fed}%</b></div><div class="tax-br"><small>California bracket</small><b>${br.state}%</b></div>
        <div class="tax-br"><small>Each extra $100</small><b>${M(after(100))}</b><small>take-home</small></div><div class="tax-br"><small>1 more OT hour</small><b>${M(after(otHr))}</b><small>of ${M(otHr)}</small></div></div>
      <p class="muted small">Your next check: federal tax is ${pct(d.fed || 0, d.taxable)}% and California ${pct(d.state || 0, d.taxable)}% of its ${M(d.taxable || 0)} taxable pay (after benefits and 401(k)). Brackets are for a year of checks like it. Set up as: ${howMode}.</p>
      ${pcts}
      ${learnLine}
      ${sug.length ? `<div class="tax-sugs">${sug.map((x, i) => `<div class="tax-sug"><span>💡 ${sugText(x)}</span><button type="button" class="btn small" data-sug="${i}">Use it</button></div>`).join("")}</div>` : ""}
      <div class="stub-list">${list}</div>
      <div class="stub-btns">${stubs.length > 4 ? `<button type="button" class="link-btn" data-stubs-all>${U.stubsAll ? "Show fewer" : `See all ${stubs.length} stubs`}</button>` : ""}${payStubShown ? "" : `<button type="button" class="btn small" data-stub-add="">📄 Add a pay stub</button>${S.stubScan ? `<button type="button" class="btn ghost small" data-stub-scan="">${ico("camera", "in-ic")}Scan one</button>` : ""}`}</div>
      <div class="refund"><div class="refund-h"><b>🧮 ${yr} refund check</b><span class="muted small">${rc.ytdFrom ? `from your ${esc(fmtD(T.dnum(rc.ytdFrom)))} stub` : "rough"}</span></div>
        <div class="refund-row"><span>Federal</span>${back(rc.fedBack)}</div><div class="refund-row"><span>California</span>${back(rc.stateBack)}</div>
        <details class="why"><summary>How Timely worked it out</summary>
          <ul class="small refund-how">
            <li>Pay for ${yr} after benefits and 401(k): <b>${M(rc.wages)}</b> (${[rc.ytdFrom ? `year-to-date from your ${esc(fmtD(T.dnum(rc.ytdFrom)))} stub` : "", rc.stubs ? `${rc.stubs} more stub${rc.stubs === 1 ? "" : "s"}` : "", rc.est ? `${rc.est} estimated check${rc.est === 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ")}).</li>
            <li>Federal: minus the ${M0(rc.fed.std)} standard deduction${rc.fed.otDed ? ` and ${M0(rc.fed.otDed)} for the overtime premium (no tax on overtime)` : ""} = ${M0(rc.fed.taxable)} taxed, top bracket ${rc.fed.rate}%. Tax ${M(rc.fed.owed)}; taken out ${M(rc.fedPaid)}.</li>
            <li>California: minus the ${M0(rc.state.std)} standard deduction = ${M0(rc.state.taxable)} taxed, top bracket ${rc.state.rate}%. Tax after credits ${M(rc.state.owed)}; taken out ${M(rc.statePaid)}. California doesn't take the overtime deduction.</li>
            ${rc.fed.otDed ? `<li>The overtime deduction only counts overtime for hours over 40 in a week. Your W-2 will show the real amount.</li>` : ""}
          </ul>
          <p class="muted small">${rc.ytdFrom ? "" : "Add the year-to-date numbers from your latest stub (in the stub's “Year to date” part) to make this much closer. "}Only your pay from this job, the standard deduction and your W-4 / DE 4 credits are counted. It's an estimate, not tax advice.</p>
        </details></div>`;
  }
  // Add or edit a pay stub. A new one starts out as the estimate for that check, so you only fix what's different.
  const STUB_EARN = [["regular", "Regular"], ["overtime", "Overtime"], ["double", "Double time"], ["holiday", "Holiday pay"], ["holprem", "Holiday premium"], ["pto", "PTO (Flexible + Standard)"], ["shift", "Shift pay (all of it)"], ["meal", "Meal / rest premium"], ["other", "Other pay (bonus and such)"]];
  const STUB_PRE = [["benefits", "Benefits (medical, dental, vision)"], ["k401", "401(k)"]];
  const STUB_TAX = [["fed", "Federal income tax"], ["ss", "Social Security (OASDI)"], ["med", "Medicare"], ["state", "California income tax"], ["sdi", "California SDI"]];
  const STUB_YTD = [["gross", "Gross pay"], ["fed", "Federal income tax"], ["state", "California income tax"], ["benefits", "Benefits"], ["k401", "401(k)"], ["overtime", "Overtime pay"]];
  // 12.16: pay stub scan. stubscan.js (and the reader it uses) only loads when someone scans or pastes a stub.
  let stubScanP = null, stubScanTok = 0;
  function loadStubScan() {
    if (window.StubScan) return Promise.resolve(window.StubScan);
    if (!stubScanP) stubScanP = new Promise((ok, no) => {
      const sc = document.createElement("script");
      sc.src = "js/stubscan.js?v=" + (APP_V || "1");
      sc.onload = () => (window.StubScan ? ok(window.StubScan) : no(new Error("load")));
      sc.onerror = () => { stubScanP = null; sc.remove(); no(new Error("load")); };
      document.head.appendChild(sc);
    });
    return stubScanP;
  }
  // Take the downloaded reader off this phone (the switch turned off, or everything erased). It's only the reader's own files.
  function dropStubReader() {
    if (window.StubScan) window.StubScan.stop();
    const a = window.caches ? caches.keys().then((ks) => Promise.all(ks.filter((k) => /^timely-ocr-/.test(k)).map((k) => caches.delete(k)))).catch(() => null) : Promise.resolve();
    const b = new Promise((ok) => { try { const q = indexedDB.deleteDatabase("keyval-store"); q.onsuccess = q.onerror = q.onblocked = () => ok(); } catch (e) { ok(); } });
    return Promise.all([a, b]);
  }
  // Put what the scan read into the stub. Pay lines it didn't find are 0 (they aren't on the stub); hours it didn't find stay Timely's.
  function stubApplyScan(st, r, readK, chkK) {
    const got = r.st || {}, groups = { earn: STUB_EARN, pre: STUB_PRE, tax: STUB_TAX, post: [["other"]] };
    Object.keys(groups).forEach((g) => groups[g].forEach(([k]) => { const v = got[g] && +got[g][k]; st[g][k] = v > 0 ? Math.round(v * 100) / 100 : 0; }));
    (r.lines || []).forEach((l) => { if (l.key) { readK[l.key] = 1; if (l.check) chkK[l.key] = 1; } });
    (r.filled || []).forEach((k) => { readK[(k === "other" ? "post." : "pre.") + k] = 1; });
    ["regular", "overtime"].forEach((k) => {
      const v = got.hrs && +got.hrs[k];
      if (v > 0) { st.hrs[k] = Math.round(v * 100) / 100; readK["hrs." + k] = 1; } else if (!(st.earn[k] > 0)) st.hrs[k] = 0;
    });
    Object.keys(got.ytd || {}).forEach((k) => { if (+got.ytd[k] > 0) { st.ytd[k] = Math.round(got.ytd[k] * 100) / 100; readK["ytd." + k] = 1; } });
    if (+got.net > 0) { st.net = Math.round(got.net * 100) / 100; readK.net = 1; } else st.net = "";
    const pd = r.pay || r.guess;
    if (pd && T.dnum(pd)) { st.pay = pd; readK.pay = 1; }
  }
  function openStub(wsIn, id, opt) {
    opt = opt || {};
    if (!(+S.pay.base > 0)) { toast("Add your pay per hour first (More → Settings → Pay rates)."); return; }
    const list = S.stubs || [];
    const ex = id ? list.find((x) => x.id === id) : wsIn != null && wsIn !== "" ? T.stubForWeek(S, +wsIn) : null;
    let ws = ex ? (ex.ws ? T.dnum(ex.ws) : T.weekForPayday(T.dnum(ex.pay), S)) : wsIn != null && wsIn !== "" ? +wsIn : null;
    const weeks = stubWeeks(10);
    if (ws == null) ws = weeks.find((x) => !T.stubForWeek(S, x)) || weeks[0];
    const pc = T.paycheck(ws, S, DAYS, today()), est = T.stubFromEstimate(pc), estFlat = T.stubFlat(est);
    const st = JSON.parse(JSON.stringify(ex || est));
    ["earn", "hrs", "pre", "tax", "post", "ytd"].forEach((g) => { if (!st[g] || typeof st[g] !== "object") st[g] = {}; });
    const scan = opt.prefill || null, readK = {}, chkK = {}, myTok = ++stubScanTok;
    if (scan) stubApplyScan(st, scan, readK, chkK);
    const r2 = (v) => (v === "" || v == null || !Number.isFinite(+v) ? "" : Math.round(+v * 100) / 100);
    const f2 = (v) => (v === "" ? "" : v.toFixed(2)); // 770.40, not 770.4
    const mark = (key) => (!scan ? "" : chkK[key] ? " st-chk" : readK[key] ? " st-read" : "");
    const field = (g, k, label, hint) => {
      const v = r2(st[g][k]), e = hint != null ? r2(hint) : "", key = g + "." + k;
      return `<label class="field st-f${mark(key)}"><span>${esc(label)}${scan && chkK[key] ? ' <em class="st-tag">check</em>' : ""}</span><input type="number" step="0.01" min="0" inputmode="decimal" data-sf="${key}" value="${esc(f2(v))}" placeholder="0.00" />${(ex || scan) && e !== "" && Math.abs((+v || 0) - e) >= 0.005 ? `<small class="muted">Estimate ${M(e)}</small>` : ""}</label>`;
    };
    const scanNote = () => {
      const n = (scan.lines || []).length, net = (scan.checks || []).find((c) => c.what === "net");
      const out = [`Read ${n} line${n === 1 ? "" : "s"}${scan.pics ? (scan.pics > 1 ? ` from ${scan.pics} pictures` : "") : " from the text"}.`];
      if (net && net.ok) out.push('<span class="st-ok">✓ They add up to the take-home on the stub.</span>');
      else if (net) out.push('<span class="late">⚠️ They don\'t add up to the take-home on the stub: a line may be misread or missing.</span>');
      else out.push("The take-home wasn't found, so it's worked out from the lines.");
      if (Object.keys(chkK).length) out.push("Look closely at the lines marked <b>check</b>.");
      if (scan.moved) out.push(`This is your ${esc(fmtD(pc.payDn))} paycheck (from the stub's pay date).`);
      if (ex && !id) out.push("That paycheck already had a stub: saving replaces it.");
      out.push("Fix anything that's off, then save.");
      return out.join(" ");
    };
    const scanBox = !S.stubScan ? "" : `<div class="st-scan" id="stScan">
        <div class="st-scan-row"><button type="button" class="btn small" id="stScanBtn">${ico("camera", "in-ic")}${scan ? "Scan again" : "Scan pay stub"}</button><button type="button" class="link-btn" id="stPasteBtn">or paste its text</button></div>
        <input type="file" id="stScanFile" class="sr-only" accept="image/*" multiple tabindex="-1" aria-hidden="true" />
        <p class="muted small${scan ? " hidden" : ""}" id="stScanHint">A photo of the stub, or screenshots of your pay app (pick a few for a long one). It's read on this phone: the pictures aren't sent or kept.</p>
        <div class="st-paste hidden" id="stPasteBox"><textarea id="stPasteTxt" rows="5" placeholder="Paste the text of your pay stub"></textarea><button type="button" class="btn small" id="stPasteGo">Fill in from the text</button></div>
        <p class="st-scan-msg${scan ? "" : " hidden"}" id="stScanMsg" role="status">${scan ? scanNote() : ""}</p>
      </div>`;
    const opts = weeks.map((x) => { const pd = T.paydayFor(x, S), has = T.stubForWeek(S, x); return `<option value="${x}"${x === ws ? " selected" : ""}>${esc(fmtD(pd))} · work ${esc(T.fmtDate(x, { noWeekday: true }))} – ${esc(T.fmtDate(x + 6, { noWeekday: true }))}${has && (!ex || has.id !== ex.id) ? " (has a stub)" : ""}</option>`; }).join("");
    const ytdOn = Object.keys(st.ytd).some((k) => st.ytd[k] !== "" && st.ytd[k] != null);
    openModal(ex ? "Edit pay stub" : "Add your pay stub", `<div id="stForm" class="st-form">
      ${scanBox}
      ${ex ? "" : `<p class="small${scan ? " hidden" : ""}">It starts out as Timely's estimate for this check. Change each line to match your stub; leave a line as is if it matches.</p>
      <label class="field"><span>Which paycheck</span><select id="stWeek">${opts}</select></label>`}
      <label class="field${mark("pay")}"><span>Pay date on the stub</span><input type="date" id="stPay" value="${esc(st.pay || T.dstr(pc.payDn))}" /></label>
      <p class="q">Earnings</p><div class="grid2">${STUB_EARN.map(([k, l]) => field("earn", k, l, est.earn[k])).join("")}</div>
      <div class="grid2">${field("hrs", "regular", "Regular hours", est.hrs.regular)}${field("hrs", "overtime", "Overtime hours", est.hrs.overtime)}</div>
      <p class="q">Before-tax deductions</p><div class="grid2">${STUB_PRE.map(([k, l]) => field("pre", k, l, est.pre[k])).join("")}</div>
      <p class="q">Taxes</p><div class="grid2">${STUB_TAX.map(([k, l]) => field("tax", k, l, est.tax[k])).join("")}</div>
      <p class="q">After-tax deductions</p><div class="grid2">${field("post", "other", "Loans and other deductions", est.post.other)}</div>
      <label class="field${mark("net")}"><span>Take-home (net pay)</span><input type="number" step="0.01" inputmode="decimal" id="stNet" value="${esc(f2(r2(st.net)))}" placeholder="Worked out from the lines" /></label>
      <p class="small" id="stSum"></p>
      <details class="why"${ytdOn ? " open" : ""}><summary>Year to date (for the refund check)</summary>
        <p class="muted small">From the YTD column of this stub. Only needed on your latest stub.</p>
        <div class="grid2">${STUB_YTD.map(([k, l]) => field("ytd", k, l)).join("")}</div></details>
      <p class="wiz-err hidden" id="stErr"></p></div>`,
      [{ label: "Save stub", act: () => saveStub() }].concat(ex ? [{ label: "Delete", cls: "ghost danger", act: () => {
        if (!window.confirm("Delete this pay stub?")) return;
        S.stubs = (S.stubs || []).filter((x) => x !== ex && x.id !== ex.id);
        changed(); closeModal(); toast("Pay stub deleted");
      } }] : []).concat([{ label: "Cancel", cls: "ghost", act: closeModal }]));
    const body = $("stForm");
    const sum = () => {
      const tt = T.stubTotals(st), el2 = $("stSum");
      if (!el2) return;
      el2.innerHTML = `Lines add up to <b>${M(tt.calc)}</b> take-home: ${M(tt.gross)} − ${M(tt.pre)} before tax − ${M(tt.taxes)} taxes${tt.post ? ` − ${M(tt.post)} after tax` : ""}.${Math.abs(tt.off) >= 0.05 ? ` <span class="late">Your take-home is ${M(tt.net)}, ${M(Math.abs(tt.off))} ${tt.off > 0 ? "more" : "less"}: check for a missing line (it's okay to save anyway).</span>` : ""}`;
    };
    body.addEventListener("input", (e) => {
      const f = e.target.dataset && e.target.dataset.sf;
      if (f) { const [g, k] = f.split("."); st[g][k] = e.target.value === "" ? "" : Math.max(0, +e.target.value || 0); sum(); return; }
      if (e.target.id === "stNet") { st.net = e.target.value === "" ? "" : +e.target.value; sum(); }
    });
    const wk = $("stWeek");
    if (wk) wk.addEventListener("change", () => openStub(+wk.value, null, scan ? { prefill: Object.assign({}, scan, { moved: false }) } : null));
    sum();
    if (S.stubScan) {
      const estMap = {};
      ["earn", "pre", "tax", "post"].forEach((g) => Object.keys(est[g] || {}).forEach((k) => { estMap[g + "." + k] = +est[g][k] || 0; }));
      const ctx = { rate: +S.pay.base || 0, est: estMap };
      const live = () => myTok === stubScanTok && !!$("stForm");
      const say = (html, cls) => {
        const m = $("stScanMsg"), h = $("stScanHint");
        if (!m) return;
        m.className = "st-scan-msg" + (cls ? " " + cls : "");
        m.innerHTML = html;
        if (h) h.classList.add("hidden");
      };
      const busy = (on) => ["stScanBtn", "stPasteGo", "stPasteBtn"].forEach((x) => { const b = $(x); if (b) b.disabled = on; });
      const done = (r) => {
        busy(false);
        if (!r || !r.ok) { say("Timely couldn't find the lines of a pay stub in that. Try a closer, straight-on photo or a screenshot, or type the numbers in.", "late"); return; }
        let to = ws;
        const pd = r.pay || r.guess;
        if (!ex && pd && T.dnum(pd)) { const w2 = T.weekForPayday(T.dnum(pd), S); if (w2 != null && w2 !== ws && weeks.indexOf(w2) >= 0) { to = w2; r.moved = true; } }
        openStub(to, ex && ex.id ? ex.id : null, { prefill: r });
      };
      const fail = (err) => {
        if (!live()) return;
        busy(false);
        const why = String((err && err.message) || "");
        say(why === "none" ? "Pick a picture: a photo of the stub or a screenshot."
          : why === "load" || why === "reader" ? (navigator.onLine === false ? "The reader has to download once (about 4.5 MB): try again when you're online." : "Timely couldn't get the reader ready. Try again in a moment.")
          : "Timely couldn't read that picture. Try another one, or type the numbers in.", "late");
      };
      const runScan = async (files) => {
        busy(true);
        say('<span id="stProgT">Getting ready…</span><span class="st-prog"><i id="stProgB"></i></span>');
        try {
          const SS = await loadStubScan();
          const r = await SS.read(files.slice(0, 8), { ctx, progress: (t, f) => {
            if (!live()) return;
            const a = $("stProgT"), b = $("stProgB");
            if (a) a.textContent = /reader ready/.test(t) ? "Getting the reader ready (the first time it downloads about 4.5 MB)…" : t;
            if (b) b.style.width = Math.round(Math.max(0.04, Math.min(1, +f || 0)) * 100) + "%";
          } });
          if (live()) done(r);
        } catch (err) { fail(err); }
      };
      $("stScanBtn").addEventListener("click", () => $("stScanFile").click());
      $("stScanFile").addEventListener("change", (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (files.length) runScan(files);
      });
      $("stPasteBtn").addEventListener("click", () => { $("stPasteBox").classList.toggle("hidden"); if (!$("stPasteBox").classList.contains("hidden")) $("stPasteTxt").focus(); });
      $("stPasteGo").addEventListener("click", async () => {
        const txt = $("stPasteTxt").value;
        if (!txt.trim()) { $("stPasteTxt").focus(); return; }
        busy(true);
        try { const SS = await loadStubScan(); if (live()) done(SS.parse(txt, ctx)); } catch (err) { fail(err); }
      });
      if (opt.pick) $("stScanFile").click(); // still inside the tap, so the phone lets it open the picker
    }
    function saveStub() {
      const pay = $("stPay").value;
      if (!T.dnum(pay)) { $("stErr").textContent = "Pick the pay date on the stub."; $("stErr").classList.remove("hidden"); return; }
      const tt = T.stubTotals(st);
      if (!(tt.gross > 0)) { $("stErr").textContent = "Enter the earnings from your stub."; $("stErr").classList.remove("hidden"); return; }
      st.pay = pay;
      st.ws = T.dstr(ws);
      if (!Object.keys(st.ytd).some((k) => st.ytd[k] !== "" && st.ytd[k] != null && +st.ytd[k] > 0)) delete st.ytd;
      if (!ex) { st.id = "st" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); st.added = Date.now(); st.est = estFlat; }
      const keep = (S.stubs || []).filter((x) => x.id !== st.id && x.ws !== st.ws);
      S.stubs = keep.concat([st]).sort((a, b) => (a.pay < b.pay ? -1 : 1)).slice(-104);
      changed(); closeModal();
      const dd = tt.net - (+(st.est || estFlat).net || 0);
      toast(`Pay stub saved: ${M(tt.net)} take-home, ${stubDiffText(dd)}.`);
    }
    if (!scan && !opt.pick) setTimeout(() => { const f = qs('#modalBody [data-sf="earn.regular"]'); if (f && !ex) f.focus(); }, 80);
  }
  function applyStubSuggestion(i) {
    const x = memo("stubSuggest", () => T.stubSuggest(S))[+i];
    if (!x) return;
    setPath(S, x.path, x.value);
    changed();
    toast(x.key === "w4" ? "W-4 setting updated" : x.key === "de4" ? "DE 4 setting updated" : `${x.label} updated`);
  }
  function wireTaxCard() {
    $("tab-pay").addEventListener("click", (e) => {
      const add = e.target.closest("[data-stub-add]");
      if (add) { openStub(add.dataset.stubAdd === "" ? null : +add.dataset.stubAdd); return; }
      const scn = e.target.closest("[data-stub-scan]");
      if (scn) { openStub(scn.dataset.stubScan === "" ? null : +scn.dataset.stubScan, null, { pick: true }); return; }
      const ed = e.target.closest("[data-stub-edit]");
      if (ed) { openStub(null, ed.dataset.stubEdit || null); return; }
      const sg = e.target.closest("[data-sug]");
      if (sg) { applyStubSuggestion(sg.dataset.sug); return; }
      if (e.target.closest("[data-stubs-all]")) { U.stubsAll = !U.stubsAll; renderTaxCard(); }
    });
  }
  // Take-home by month: paychecks that came (solid) and estimates still to come (light).
  function payMonths() {
    const mode = U.payChart === "year" ? "year" : "6m";
    return memo("payMonths|" + mode, () => {
      const tp = T.parts(today());
      if (mode === "year") return T.payByMonth(tp.y, 1, 12, S, DAYS, today());
      const f = T.parts(T.addMonths(T.fromYMD(tp.y, tp.m, 1), -4));
      return T.payByMonth(f.y, f.m, 6, S, DAYS, today());
    });
  }
  function renderPayChart() {
    const el = $("payChartCard"); if (!el || el.classList.contains("hidden")) return;
    const mode = U.payChart === "year" ? "year" : "6m", months = payMonths(), tp = T.parts(today());
    let sel = months.findIndex((m) => monthKey(m.y, m.m) === U.payMonth);
    if (sel < 0) sel = months.findIndex((m) => m.y === tp.y && m.m === tp.m);
    if (sel < 0) sel = months.length - 1;
    const r = months[sel];
    const done = months.filter((m) => m.checks && !m.ahead && m.net > 0), avg = done.length >= 2 ? done.reduce((t, m) => t + m.net, 0) / done.length : 0;
    const cols = months.map((m) => ({ label: mode === "year" ? T.MONTHS[m.m - 1].slice(0, 1) : T.MONTHS[m.m - 1], parts: [{ v: m.paid, cls: "p-paid" }, { v: m.ahead, cls: "p-est" }],
      title: `${T.MONTHS_LONG[m.m - 1]} ${m.y}: ${M(m.net)} take-home from ${m.checks} paycheck${m.checks === 1 ? "" : "s"}` }));
    const name = `${T.MONTHS_LONG[r.m - 1]}${r.y !== tp.y ? " " + r.y : ""}`;
    const detail = r.checks ? `<b>${esc(name)}:</b> ${M(r.net)} take-home from ${r.checks} paycheck${r.checks === 1 ? "" : "s"}, ${D(r.worked)} worked, ${M(r.gross)} before taxes.${r.ahead && r.paid ? ` ${M(r.ahead)} of it is still to come.` : r.ahead ? " These are estimates from your schedule." : ""}`
      : `<b>${esc(name)}:</b> no paychecks.`;
    const yr = mode === "year" ? months.reduce((t, m) => t + m.net, 0) : 0;
    // 12.09: the picked month's paychecks, right under the chart (this was "Pay over a range").
    const mFirst = T.fromYMD(r.y, r.m, 1), checks = r.checks ? T.paychecksInRange(mFirst, mFirst + T.daysInMonth(r.y, r.m) - 1, S, DAYS, today()) : [];
    $("payChartBody").innerHTML = `<div class="card-head"><h2>${ico("chart", "h-ic")} Take-home by month</h2></div>
      <div class="seg wide pay-chart-seg"><button type="button" data-pcs="6m" class="${mode === "6m" ? "active" : ""}">6 months</button><button type="button" data-pcs="year" class="${mode === "year" ? "active" : ""}">${tp.y}</button></div>
      ${mode === "year" ? `<p class="pay-yr"><b data-odo>${M(yr)}</b> <span class="muted small">take-home in ${tp.y}, with estimates for what's still to come</span></p>` : ""}
      <div class="ch-legend"><span><i class="p-paid"></i>Paid</span><span><i class="p-est"></i>Estimate</span>${avg ? '<span><i class="ref"></i>Average</span>' : ""}</div>
      <div class="ch-wrap" data-chart="pay">${colChart(cols, { sel, label: `Take-home by month: ${months.map((m) => `${T.MONTHS_LONG[m.m - 1]} ${M(m.net)}`).join(", ")}`, ref: avg ? { v: avg, label: `Avg ${kMoney(avg)}` } : null })}</div>
      <p class="small ch-detail">${detail}</p>
      ${checks.length ? `<div class="pc-month">${payRows(checks)}</div>` : ""}
      <details class="ins-table"><summary>See the numbers</summary><div class="table-wrap"><table class="table pay-nums"><tr><th>Month</th><th>Before taxes</th><th>Take-home</th></tr>${months.map((m, i) => `<tr${i === sel ? ' class="on"' : ""}><td>${T.MONTHS[m.m - 1]} ${m.y}<small>${m.checks} check${m.checks === 1 ? "" : "s"} · ${D(m.worked)}</small></td><td>${M(m.gross)}</td><td>${M(m.net)}${m.ahead ? "*" : ""}</td></tr>`).join("")}</table></div><p class="muted small">* includes estimates for paychecks still to come.</p></details>`;
  }
  function wirePayChart() {
    $("payRangeFold").addEventListener("toggle", () => { if ($("payRangeFold").open) renderPayRange(); });
    $("payChartCard").addEventListener("click", (e) => {
      const sg = e.target.closest("[data-pcs]");
      if (sg) { if (U.payChart !== sg.dataset.pcs) { U.payChart = sg.dataset.pcs; U.payMonth = null; save(); withOdo($("payChartCard"), renderPayChart); } return; }
      const col = e.target.closest("[data-col]");
      if (col) { const m = payMonths()[+col.dataset.col]; if (m) { U.payMonth = monthKey(m.y, m.m); save(); renderPayChart(); } }
    });
    $("payOne").addEventListener("click", (e) => { if (e.target.closest('[data-bgo="list"]')) { showTab("bills", null, "list"); window.scrollTo(0, 0); } });
    wireTaxCard();
  }
  // One fold per paycheck: gross → take-home, opening to its pay stub or the estimate.
  const payRows = (list) => list.map((p) => {
    const st = p.real ? T.stubForWeek(S, p.ws) : null, G = p.real ? p.real.gross : p.week.gross, N = p.real ? p.real.net : p.ded.net;
    return `<details class="paycheck"><summary><span>${fmtD(p.payDn)}${st ? ` <span class="stub-tag">stub</span>` : ""}</span><span><span class="c-gross">${M(G)}</span> → <b class="c-net">${M(N)}</b></span></summary>${st ? stubCompareHtml(st, p) : payTable(p)}</details>`;
  }).join("");
  function renderPayRange() {
    if (!$("payRangeFold").open) return; // worked out only once you open "Pick your own dates"
    const [from, to] = ensureRange("payRange", "rFrom", "rTo");
    $("rFrom").value = U.rFrom; $("rTo").value = U.rTo;
    if (to < from) { $("payRange").innerHTML = `<p class="note warn">The end date is before the start date.</p>`; return; }
    const list = T.paychecksInRange(from, to, S, DAYS, today());
    const sum = (f) => list.reduce((t, p) => t + f(p), 0);
    // Checks with a pay stub use the stub's numbers.
    const G = (p) => (p.real ? p.real.gross : p.week.gross), N = (p) => (p.real ? p.real.net : p.ded.net);
    const gross = sum(G), net = sum(N), taxes = sum((p) => (p.real ? p.real.taxes : p.ded.taxes)), hrs = sum((p) => p.week.worked);
    $("payRange").innerHTML = `<p class="muted small">${list.length ? `${list.length} paycheck${list.length === 1 ? "" : "s"}` : "No paychecks"} with a payday from ${fmtD(from, true)} to ${fmtD(to, true)}</p>
      <div class="stats">${stat("Gross", M(gross), "gain")}${stat("After deductions", `${M(net)}<small class="range">About ${netRange(net)}</small>`, "good")}${stat("Taxes", M(taxes), "bad")}${stat("Hours worked", D(hrs))}</div>
      ${payRows(list)}`;
  }

  /* ---------- calendar ---------- */
  /* ---------- Bills tab ---------- */
  const ordN = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  function billsMonthDn() {
    const t = T.parts(today()), cur = T.fromYMD(t.y, t.m, 1);
    const dn = U.billsMonth ? T.dnum(U.billsMonth) : null;
    return dn != null && dn > cur ? dn : cur; // past months aren't shown
  }
  // A month calendar of bills (and paydays), shown with the 📅 button on Monthly bills.
  let billsCalDay = null;
  const shortMoney = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : `$${v % 1 ? v.toFixed(2) : v}`);
  function renderBillsCal(r, first) {
    const box = $("billsCal"), on = !!U.billsCal;
    $("billsCalBtn").classList.toggle("on", on);
    $("billsCalBtn").setAttribute("aria-pressed", on);
    $("billsCalBtn").setAttribute("aria-label", on ? "Hide calendar" : "Show calendar");
    box.classList.toggle("hidden", !on);
    if (!on) return;
    const t = today(), fp = T.parts(first), last = first + T.daysInMonth(fp.y, fp.m) - 1;
    const start = T.weekStartOf(first, 0), end = last + (6 - T.weekday(last));
    const byDay = {};
    (r ? r.bills : []).forEach((b) => { if (!b.perCheck) (byDay[b.dueDn] = byDay[b.dueDn] || []).push(b); });
    const pays = {};
    (r ? r.groups : []).forEach((g) => { pays[g.payDn] = g; });
    if (billsCalDay != null && (billsCalDay < first || billsCalDay > last)) billsCalDay = null;
    let h = '<div class="cal-grid cal-dow"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="cal-grid bc-grid">';
    for (let dn = start; dn <= end; dn++) {
      const out = dn < first || dn > last, bl = out ? [] : byDay[dn] || [];
      const st = !bl.length ? "" : bl.every((b) => b.paid) ? "paid" : bl.some((b) => !b.paid && dn < t) ? "late" : "due";
      const isPay = !out && (T.weekday(dn) === +S.payroll.payday);
      const cls = ["bc-cell", out ? "out" : "", st, dn === t ? "today" : "", dn === billsCalDay ? "sel" : ""].filter(Boolean).join(" ");
      const label = `${T.fmtDate(dn, { year: true })}${isPay ? ", payday" : ""}${bl.length ? `, bills: ${bl.map((b) => `${b.name} ${M(b.amount)}${b.paid ? " paid" : ""}`).join(", ")}` : ""}`;
      h += `<button type="button" class="${cls}" data-bcday="${dn}" aria-label="${esc(label)}"${out ? " disabled" : ""}><span class="d">${T.parts(dn).d}</span>${isPay ? '<span class="bc-pay">💵</span>' : ""}${bl.length ? `<span class="bc-amt">${shortMoney(bl.reduce((a, b) => a + b.amount, 0))}</span>` : ""}</button>`;
    }
    h += "</div>";
    const sel = billsCalDay;
    if (sel != null) {
      const bl = byDay[sel] || [], g = pays[sel];
      h += `<div class="bc-day"><b>${esc(T.fmtDate(sel))}</b>${g && !g.prior ? ` · 💵 payday ≈ +${M(g.deposit)}` : T.weekday(sel) === +S.payroll.payday ? " · 💵 payday" : ""}`;
      const full = (b) => (S.bills || []).find((x) => x.id === b.id) || { name: b.name };
      h += bl.length ? bl.map((b) => `<div class="bc-line"><span>${billIconHtml(full(b), "xs")}${esc(b.name)}${b.shared ? " " + ico("users", "mi-ic") : ""}${b.paid ? ` <span class="good">${ico("check", "mi-ic")}\u00a0paid</span>` : b.dueDn < t ? ` <span class="late">${ico("alert", "mi-ic")}\u00a0past due</span>` : ""}${b.autopay ? ' <span class="muted small">autopay</span>' : ""}</span><span>${M(b.amount)}</span></div>`).join("") : '<div class="muted small">No bills due this day.</div>';
      h += "</div>";
    } else h += '<p class="muted small bc-hint">Tap a day to see its bills. 💵 = payday · <span class="bc-key due"></span> due · <span class="bc-key paid"></span> paid · <span class="bc-key late"></span> past due</p>';
    box.innerHTML = h;
  }
  // 12.09: "Your bills" shows the list, or the same bills grouped by the paycheck that pays them.
  const blView = () => (U.blView === "check" ? "check" : "list");
  function paintBlView() {
    const v = blView();
    if ($("blList")) $("blList").classList.toggle("hidden", v !== "list");
    if ($("billsCard")) $("billsCard").classList.toggle("hidden", v !== "check");
    qsa(".bl-view button").forEach((x) => { const on = x.dataset.blview === v; x.classList.toggle("active", on); x.setAttribute("aria-selected", on); });
  }
  function renderBills() {
    const M = MB;
    paintBlView();
    if (blView() !== "check") return; // nothing to work out while the list is showing
    const first = billsMonthDn(), p = T.parts(first), tp = T.parts(today());
    const isNow = p.y === tp.y && p.m === tp.m;
    $("billsTitle").textContent = `${T.MONTHS_LONG[p.m - 1]} ${p.y} bills`;
    $("billsPrev").disabled = isNow;
    if (!(+S.pay.base > 0)) {
      renderBillsCal(T.billsMonth(p.y, p.m, S, DAYS, today(), U.anytime), first);
      $("billsSummary").innerHTML = `<p class="muted">Add your pay per hr in Settings to see your paychecks here.</p>`;
      return;
    }
    const r = T.billsMonth(p.y, p.m, S, DAYS, today(), U.anytime);
    renderBillsCal(r, first);
    const neg = (v) => `${v < 0 ? "−" : ""}${M(Math.abs(v))}`;
    const line = (b) => `<label class="bill-line${b.paid ? " paid" : ""}"><input type="checkbox" data-paid="${esc(b.payKey)}"${b.paid ? " checked" : ""} aria-label="Paid: ${esc(b.name)}" /><span class="nm">${billIconHtml((S.bills || []).find((x) => x.id === b.id) || b, "xs")}${esc(b.name)}<small>${b.undated ? (b.freq === "once" ? "One time · no set date" : "No set date") : b.perCheck ? "Every paycheck" : `Due ${fmtD(b.dueDn)}${b.freq && b.freq !== "month" ? ` · ${FREQ_LABEL[b.freq].toLowerCase()}` : ""}`}${b.autopay ? ` · <span class="auto">autopay</span>` : ""}${b.late ? ` · <span class="late">late${b.fee ? `, +${M(b.fee)} fee` : ""}</span>` : !b.paid && !b.perCheck && !b.undated && b.dueDn < today() ? ` · <span class="late">past due</span>` : ""}${b.remind != null && !b.undated ? ` · 🔔 ${b.remind ? `${b.remind}d before` : "on the day"}` : ""}${b.shared ? ` · 👥 updated ${esc(ago(b.shared.updated))} by ${esc(sbBy(b))}` : ""}${b.final ? ` · <span class="good">🎉 last payment</span>` : ""}</small></span><span class="amt${b.noAmt ? " none" : ""}">${b.noAmt ? "No amount" : `−${M(b.amount)}`}${b.part ? `<small class="pp-of">${M(b.part)} of ${M(b.full)} paid</small>` : ""}</span></label>`;
    let h = `<div class="bill-sum"><div class="good"><span>Paychecks ahead</span><strong>${M(r.coming)}</strong></div><div class="bad"><span>Still to pay</span><strong>${M(r.owe)}</strong></div><div class="${r.leftAhead >= 0 ? "gain" : "bad"}"><span>Left over</span><strong>${neg(r.leftAhead)}</strong></div></div>`;
    if (r.total) h += `<p class="muted small">${T.MONTHS_LONG[p.m - 1]} bills: ${M(r.total)}${r.paidTotal ? ` · Paid: ${M(r.paidTotal)}` : ""}. Paychecks are estimates from the Pay tab; past ones aren't shown.</p>`;
    // Bills whose paycheck already came (or that come before any paycheck): pay them from what you have now.
    const dueNow = r.early.filter((b) => !b.paid), donePaid = r.early.filter((b) => b.paid);
    if (dueNow.length) h += `<div class="bill-check now"><header><b>Due before payday</b><span class="amt bad">−${M(r.earlyOwe)}</span></header>${dueNow.map(line).join("")}<div class="bill-left"><span class="muted small">Pay these from the money you have now.</span><span></span></div></div>`;
    r.ahead.forEach((g) => {
      const lines = g.bills.map(line).join("");
      if (g.prior) { if (lines) h += `<div class="bill-check"><header><b>${fmtD(g.payDn)} paycheck</b><span class="prior">from ${T.MONTHS_LONG[T.parts(g.payDn).m - 1]}</span></header>${lines}</div>`; return; }
      h += `<div class="bill-check"><header><b>${fmtD(g.payDn)}${g.payDn === today() ? " · today" : ""}</b><span class="amt">≈ +${M(g.deposit)}</span></header>${lines || `<div class="bill-line"><span></span><span class="muted small">No bills due before the next paycheck</span><span></span></div>`}
        <div class="bill-left"><span>Left from this check</span><span class="${g.left >= 0 ? "good" : "bad"}">${neg(g.left)}</span></div></div>`;
    });
    // Bills with no set date: pay them any time this month.
    const und = r.undated || [];
    if (und.length) h += `<div class="bill-check nodate"><header><b>No set date</b><span class="amt${r.undatedOwe ? " bad" : ""}">${r.undatedOwe ? "−" + M(r.undatedOwe) : und.every((b) => b.paid) ? "All paid" : ""}</span></header>${und.map(line).join("")}<div class="bill-left"><span class="muted small">Pay these any time in ${T.MONTHS_LONG[p.m - 1]}.</span><span></span></div></div>`;
    if (donePaid.length) h += `<details class="bill-done"><summary>Paid already (${donePaid.length}) · ${M(donePaid.reduce((a, b) => a + b.amount, 0))}</summary>${donePaid.map(line).join("")}</details>`;
    if (!r.bills.length && !und.length) h += `<p class="bill-empty">${(S.bills || []).length ? "No bills left this month." : "Add your bills below, or tell Timely, to see what each paycheck covers."}</p>`;
    $("billsSummary").innerHTML = h;
  }
  /* ---------- Bills → Insights: where the money goes ---------- */
  // One color per kind of spending, checked for color-blind safety on the dark and light cards (or your own, in Appearance).
  const CAT_COLORS = {
    dark: { home: "#338ced", car: "#e76624", utilities: "#00a888", food: "#d28e05", family: "#e24d8b", health: "#0aac23", fun: "#9887ef", debt: "#eb6263", other: "#7c8aa3" },
    light: { home: "#257de0", car: "#f47230", utilities: "#00b894", food: "#f2a600", family: "#ee7fac", health: "#008a17", fun: "#6a4ce2", debt: "#ec4647", other: "#94a3b8" },
  };
  const catName = (k) => (T.SPEND_CATS.find((c) => c.k === k) || { l: "Other" }).l;
  function catColor(k) {
    const own = L.colors && L.colors.cat ? L.colors.cat[k] : "";
    return TB.okHex(own) ? own : CAT_COLORS[toneNow() === "light" ? "light" : "dark"][k] || "#94a3b8";
  }
  const billSrc = (row) => (S.bills || []).find((x) => x.id === row.id) || row;
  // A round step for chart gridlines: 1, 2 or 5 times a power of ten.
  function niceStep(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  const kMoney = (v) => { const a = Math.abs(Math.round(v)); return (v < 0 ? "−" : "") + (a >= 10000 ? `$${Math.round(a / 1000)}K` : a >= 1000 ? `$${(a / 1000).toFixed(1).replace(/\.0$/, "")}K` : `$${a}`); };
  // Columns, one per month, drawn as SVG (the site loads no chart scripts). A column's parts stack up from the
  // baseline with a 2px gap; the picked column (o.sel) shows its total. o.ref: a dashed line, like the average.
  function colChart(cols, o) {
    o = o || {};
    const W = 320, H = o.h || 170, L0 = 46, R0 = 6, T0 = 22, B0 = 24, n = Math.max(1, cols.length);
    const tot = (c) => c.parts.reduce((t, p) => t + Math.max(0, p.v || 0), 0);
    const max = Math.max(1, ...cols.map(tot), o.ref ? o.ref.v : 0);
    const step = niceStep(max / 3), top = Math.max(step, Math.ceil(max / step - 1e-9) * step);
    const ph = H - T0 - B0, band = (W - L0 - R0) / n, bw = Math.min(24, band * 0.56);
    const y = (v) => T0 + ph - (v / top) * ph, f1 = (v) => String(Math.round(v * 10) / 10);
    const tick = (v) => (top >= 10000 ? kMoney(v) : `$${Math.round(v).toLocaleString("en-US")}`);
    let out = "";
    for (let v = 0; v <= top + step / 2; v += step) out += `<line class="ch-grid${v ? "" : " base"}" x1="${L0}" x2="${W - R0}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text class="ch-tick" x="${L0 - 6}" y="${f1(y(v) + 3.5)}" text-anchor="end">${esc(tick(v))}</text>`;
    cols.forEach((c, i) => {
      const cx = L0 + band * (i + 0.5), x = cx - bw / 2, sel = o.sel === i, segs = c.parts.filter((p) => p.v > 0);
      let base = 0, bars = "";
      segs.forEach((p, j) => {
        const yb = y(base) - (j ? 2 : 0), yt = Math.min(y(base + p.v), yb - 1);
        base += p.v;
        const r = j === segs.length - 1 ? Math.min(4, (yb - yt) / 2, bw / 2) : 0;
        bars += `<path class="${p.cls}" d="M${f1(x)} ${f1(yb)}V${f1(yt + r)}${r ? `a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(-r)}` : ""}H${f1(x + bw - r)}${r ? `a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(r)}` : ""}V${f1(yb)}Z"/>`;
      });
      const t = tot(c);
      out += `<g class="ch-col${sel ? " sel" : ""}" data-col="${i}">${sel ? `<rect class="ch-hl" x="${f1(cx - band / 2 + 1.5)}" y="4" width="${f1(band - 3)}" height="${H - 6}" rx="8"/>` : ""}${bars}${sel && t > 0 ? `<text class="ch-val" x="${f1(cx)}" y="${f1(y(t) - 6)}" text-anchor="middle">${esc(kMoney(t))}</text>` : ""}<text class="ch-x${sel ? " on" : ""}" x="${f1(cx)}" y="${H - 7}" text-anchor="middle">${esc(c.label)}</text><rect class="ch-hit" x="${f1(cx - band / 2)}" y="0" width="${f1(band)}" height="${H}"><title>${esc(c.title || "")}</title></rect></g>`;
    });
    if (o.ref && o.ref.v > 0) {
      // Its name goes at the right end of the line, or the left end, or just under it: wherever it doesn't cover
      // the selected column's value or the bars.
      const ry = y(o.ref.v), lw = o.ref.label.length * 5.6 + 4;
      const boxes = [];
      if (o.sel != null && o.sel >= 0 && o.sel < n) { const t = tot(cols[o.sel]); if (t > 0) { const cx = L0 + band * (o.sel + 0.5); boxes.push([cx - 22, y(t) - 18, cx + 22, y(t) - 2]); } }
      cols.forEach((c, i) => { const t = tot(c); if (t > 0) { const cx = L0 + band * (i + 0.5); boxes.push([cx - bw / 2, y(t), cx + bw / 2, y(0)]); } });
      const hit = (x1, y1, x2, y2) => boxes.some((b) => x1 < b[2] && x2 > b[0] && y1 < b[3] && y2 > b[1]);
      const spots = [[W - R0 - lw, ry - 13, "end", W - R0, ry - 4], [L0 + 2, ry - 13, "start", L0 + 4, ry - 4], [W - R0 - lw, ry + 2, "end", W - R0, ry + 11], [L0 + 2, ry + 2, "start", L0 + 4, ry + 11]];
      const sp = spots.find((q) => !hit(q[0], q[1], q[0] + lw, q[1] + 11)) || spots[0];
      out += `<line class="ch-ref" x1="${L0}" x2="${W - R0}" y1="${f1(ry)}" y2="${f1(ry)}"/><text class="ch-ref-t" x="${f1(sp[3])}" y="${f1(sp[4])}" text-anchor="${sp[2]}">${esc(o.ref.label)}</text>`;
    }
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "")}">${out}</svg>`;
  }
  let insCat = null; // the kind of spending opened in the list
  function insMonths() {
    return memo("insMonths", () => {
      const t = today(), tp = T.parts(t), cur = T.fromYMD(tp.y, tp.m, 1);
      return Array.from({ length: 6 }, (_, i) => { const p = T.parts(T.addMonths(cur, i - 3)); return T.billTotals(p.y, p.m, S, DAYS, t, U.anytime || {}); });
    });
  }
  const monthKey = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
  function renderInsights() {
    const el = $("insBody"); if (!el) return;
    if (!(S.bills || []).some((b) => +b.amount > 0)) {
      el.innerHTML = `<div class="card ins-empty">${ico("chart", "big-ic")}<h2>Where your money goes</h2><p class="muted">Add your bills to see what you spend each month, what kind of bills take the most (home, car, phone…), and how it compares to your pay.</p><button type="button" class="btn" data-bgo="add">+ Add a bill</button></div>`;
      return;
    }
    const months = insMonths(), tp = T.parts(today());
    let sel = months.findIndex((m) => monthKey(m.y, m.m) === U.insMonth);
    if (sel < 0) sel = 3;
    const r = months[sel], mName = T.MONTHS_LONG[r.m - 1], isNow = r.y === tp.y && r.m === tp.m;
    const cats = Object.keys(r.byCat).filter((k) => r.byCat[k] > 0).sort((a, b) => r.byCat[b] - r.byCat[a]);
    const big = Math.max(1, ...cats.map((k) => r.byCat[k]));
    const pct = (v) => (r.total > 0 ? Math.round((100 * v) / r.total) : 0);
    const row = (k) => {
      const open = insCat === k, list = r.bills.filter((b) => b.cat === k);
      return `<div class="ins-cat${open ? " open" : ""}"><button type="button" class="ins-row" data-icat="${k}" aria-expanded="${open}">
        <span class="ins-sw" style="background:${catColor(k)}" aria-hidden="true"></span><span class="ins-nm">${esc(catName(k))}<small>${list.length} bill${list.length === 1 ? "" : "s"} · ${pct(r.byCat[k])}%</small></span><b class="ins-amt">${M(r.byCat[k])}</b>
        <span class="ins-meter" aria-hidden="true"><i style="width:${((100 * r.byCat[k]) / big).toFixed(1)}%;background:${catColor(k)}"></i></span></button>
        ${open ? `<div class="ins-bills">${list.map((b) => `<div class="ins-bill">${billIconHtml(billSrc(b), "xs")}<span>${esc(b.name)}<small>${b.perCheck ? "Paycheck" : "Due"} ${esc(fmtD(b.dueDn))}${b.paid ? " · paid" : ""}</small></span><b>${M(b.amount)}</b></div>`).join("")}
          <p class="muted small">To move a bill to another group, open it under <b>Bills</b>, tap <b>Edit</b> and pick its category.</p></div>` : ""}</div>`;
    };
    const use = r.income > 0 ? r.total / r.income : null;
    const card1 = `<div class="card ins-card"><div class="card-head"><h2>${ico("chart", "h-ic")} ${esc(mName)}${r.y !== tp.y ? " " + r.y : ""}</h2><div class="pager"><button type="button" data-ins="-1" aria-label="Previous month"${sel === 0 ? " disabled" : ""}>‹</button><button type="button" data-ins="1" aria-label="Next month"${sel === months.length - 1 ? " disabled" : ""}>›</button></div></div>
      <div class="ins-hero"><b data-odo>${M(r.total)}</b><span>in bills${isNow ? " this month" : ""}${r.paid ? ` · ${M(r.paid)} paid` : ""}</span></div>
      ${use != null ? `<div class="ins-use${use > 1 ? " over" : ""}"><div class="meter" aria-hidden="true"><i style="width:${Math.min(100, use * 100).toFixed(1)}%"></i></div><p class="small">${use > 1 ? `<span class="late">Bills are ${M(r.total - r.income)} more than ${esc(mName)}'s take-home (${M(r.income)}).</span>` : `Bills take <b>${Math.round(use * 100)}%</b> of ${esc(mName)}'s take-home (${M(r.income)}), leaving about <b>${M(r.income - r.total)}</b>.`}</p></div>` : ""}
      ${cats.length ? `<div class="segbar" role="img" aria-label="${esc(cats.map((k) => `${catName(k)} ${pct(r.byCat[k])}%`).join(", "))}">${cats.map((k) => `<i style="flex:${r.byCat[k]} 1 0;background:${catColor(k)}"></i>`).join("")}</div>
      <div class="ins-list">${cats.map(row).join("")}</div>` : `<p class="muted">No bills in ${esc(mName)}.</p>`}</div>`;
    const withBills = months.filter((m) => m.total > 0), avg = withBills.length >= 2 ? withBills.reduce((t, m) => t + m.total, 0) / withBills.length : 0;
    const cols = months.map((m) => ({ label: T.MONTHS[m.m - 1], parts: [{ v: m.paid, cls: "p-paid" }, { v: m.unpaid, cls: "p-due" }], title: `${T.MONTHS_LONG[m.m - 1]} ${m.y}: ${M(m.total)} in bills, ${M(m.paid)} paid` }));
    const card2 = `<div class="card ins-card"><div class="card-head"><h2>Bills by month</h2></div>
      <div class="ch-legend"><span><i class="p-paid"></i>Paid</span><span><i class="p-due"></i>Not paid yet</span>${avg ? '<span><i class="ref"></i>Average</span>' : ""}</div>
      <div class="ch-wrap" data-chart="ins">${colChart(cols, { sel, label: `Bills by month: ${months.map((m) => `${T.MONTHS_LONG[m.m - 1]} ${M(m.total)}`).join(", ")}`, ref: avg ? { v: avg, label: `Avg ${kMoney(avg)}` } : null })}</div>
      <p class="muted small">Tap a month to see its bills above.</p>
      <details class="ins-table"><summary>See the numbers</summary><div class="table-wrap"><table class="table"><tr><th>Month</th><th>Bills</th><th>Paid</th><th>Take-home</th></tr>${months.map((m, i) => `<tr${i === sel ? ' class="on"' : ""}><td>${T.MONTHS[m.m - 1]} ${m.y}</td><td>${M(m.total)}</td><td>${M(m.paid)}</td><td>${m.income ? M(m.income) : "—"}</td></tr>`).join("")}</table></div></details></div>`;
    // 12.11: bills whose price changed in the past year, and what that adds up to each month.
    const pc = T.priceChanges(S, today());
    const pcSum = pc.perMonth > 0 ? `Your bills cost <b>${M(pc.perMonth)}</b> more a month than a year ago` : pc.perMonth < 0 ? `Your bills cost <b>${M(-pc.perMonth)}</b> less a month than a year ago` : "Your bills cost about the same as a year ago";
    const card3 = pc.list.length ? `<div class="card ins-card ins-price"><div class="card-head"><h2>${ico("trend", "h-ic")} Price changes</h2></div>
      <p class="ins-pc-sum">${pcSum}${S.yearlyCost && pc.perMonth ? ` (${MY(Math.abs(pc.perMonth) * 12)} a year)` : ""}.</p>
      <div class="ins-pc">${pc.list.map((x) => `<div class="ins-bill">${billIconHtml(x.b, "xs")}<span>${esc(x.b.name)}<small>${M(x.from)} → ${M(x.to)} · since ${esc(dayShort(x.on))}</small></span><b class="${x.diff > 0 ? "late" : "good"}">${x.diff > 0 ? "+" : "−"}${M(Math.abs(x.diff))}</b></div>`).join("")}</div>
      <p class="muted small">From the last year of price changes. Each bill's History shows them all.</p></div>` : "";
    el.innerHTML = card1 + card2 + card3;
  }
  function wireInsights() {
    $("insBody").addEventListener("click", (e) => {
      const months = insMonths();
      let sel = months.findIndex((m) => monthKey(m.y, m.m) === U.insMonth); if (sel < 0) sel = 3;
      const pg = e.target.closest("[data-ins]");
      const col = e.target.closest("[data-col]");
      if (pg || col) {
        const i = pg ? Math.max(0, Math.min(months.length - 1, sel + +pg.dataset.ins)) : +col.dataset.col;
        U.insMonth = monthKey(months[i].y, months[i].m); insCat = null; save(); withOdo($("insBody"), renderInsights); return;
      }
      const c = e.target.closest("[data-icat]");
      if (c) { insCat = insCat === c.dataset.icat ? null : c.dataset.icat; renderInsights(); return; }
      if (e.target.closest('[data-bgo="add"]')) { showTab("bills", null, "list"); setTimeout(() => $("billAdd").click(), 60); }
    });
  }

  /* ---------- Bills → Goals: savings jars, the on-time streak and badges ---------- */
  const JAR_COLORS = ["#10b981", "#3b82f6", "#f472b6", "#f59e0b", "#a78bfa", "#14b8a6", "#ef4444"];
  const goalsAll = () => (Array.isArray(S.goals) ? S.goals : []).filter((g) => g && g.id);
  const goalColor = (g) => (TB.okHex(g.color) ? g.color : JAR_COLORS[0]);
  const JAR_TOP = 32, JAR_BOT = 113;
  const jarLevel = (pct) => (JAR_BOT - (JAR_BOT - JAR_TOP) * Math.max(0, Math.min(1, pct))).toFixed(1);
  let jarN = 0;
  // A jar that fills up to pct (0–1), with a slow wave on top.
  function jarSvg(pct, color, cls) {
    const id = `jar${(jarN = (jarN + 1) % 1e9)}`;
    const lo = TB.mix(color, "#000000", 0.22), hi = TB.mix(color, "#ffffff", 0.3), wave = (dy, a) => `M-100 ${dy}q12.5 -${a} 25 0${" t25 0".repeat(11)}V130H-100Z`;
    return `<svg class="jar${cls ? " " + cls : ""}" viewBox="0 0 100 120" aria-hidden="true">
      <defs><clipPath id="${id}"><rect x="15" y="28" width="70" height="87" rx="16"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>
      <rect class="jar-glass" x="12" y="25" width="76" height="92" rx="19"/>
      <g clip-path="url(#${id})"><g class="jar-fill${pct > 0 ? "" : " empty"}" style="transform:translateY(${jarLevel(pct)}px)"><path class="jar-wave" d="${wave(0, 5)}" fill="url(#${id}g)"/><path class="jar-wave w2" d="${wave(2, 4)}" fill="${color}" opacity=".5"/></g></g>
      <rect class="jar-neck" x="23" y="15" width="54" height="12" rx="4"/><rect x="19" y="5" width="62" height="12" rx="5" fill="${lo}"/><rect x="19" y="5" width="62" height="4" rx="2" fill="${hi}" opacity=".6"/><rect x="38" y="9.5" width="24" height="3.4" rx="1.7" fill="#0b1220" opacity=".5"/>
      <path class="jar-shine" d="M25 42v52"/></svg>`;
  }
  // The streak and badges look at months of bills, so they're worked out once and kept until something changes.
  function streakInfo() {
    return memo("streak", () => {
      const t = today(), tp = T.parts(t), cur = T.fromYMD(tp.y, tp.m, 1), any = U.anytime || {};
      const last12 = Array.from({ length: 12 }, (_, i) => { const p = T.parts(T.addMonths(cur, i - 11)); return T.billMonthCheck(p.y, p.m, S, DAYS, t, any); });
      const st = T.billStreak(S, DAYS, t, any, 24);
      return { months: st.months, current: st.current, last12, early: last12.reduce((a, c) => a + c.early, 0), anyOk: last12.some((c) => c.state === "ok") };
    });
  }
  const BADGES = [
    { id: "first", name: "First bill paid", hint: "Mark a bill paid.", ic: "check", c: "#22c55e" },
    { id: "sweep", name: "Clean sweep", hint: "Pay every bill in a month on time.", ic: "sparkle", c: "#3b82f6" },
    { id: "streak3", name: "On a roll", hint: "3 months in a row with every bill on time.", ic: "flame", c: "#f97316" },
    { id: "streak6", name: "Half a year", hint: "6 months in a row with every bill on time.", ic: "medal", c: "#a855f7" },
    { id: "streak12", name: "Year of on time", hint: "12 months in a row with every bill on time.", ic: "trophy", c: "#eab308" },
    { id: "early", name: "Early bird", hint: "Pay a bill 3 or more days before it's due.", ic: "sun", c: "#0ea5e9" },
    { id: "payoff", name: "Paid it off", hint: "Pay off a balance (a card, a loan or back rent).", ic: "gift", c: "#ec4899" },
    { id: "organized", name: "Organized", hint: "Keep track of 5 or more bills.", ic: "list", c: "#14b8a6" },
    { id: "team", name: "Team player", hint: "Share a bill with someone.", ic: "users", c: "#6366f1" },
    { id: "jar", name: "Saver", hint: "Start a savings goal.", ic: "jar", c: "#10b981" },
    { id: "saved100", name: "$100 saved", hint: "Have $100 in your savings goals.", ic: "coins", c: "#84cc16" },
    { id: "saved1k", name: "$1,000 saved", hint: "Have $1,000 in your savings goals.", ic: "cash", c: "#16a34a" },
    { id: "goal", name: "Goal reached", hint: "Fill a savings jar all the way.", ic: "target", c: "#f43f5e" },
    { id: "bigweek", name: "Big week", hint: "Work 45 hours or more in one week.", ic: "work", c: "#f59e0b" },
  ];
  // Badges for saving, left out of the grid while Savings is off (ones you earned stay earned).
  const SAVE_BADGES = ["jar", "saved100", "saved1k", "goal"];
  function badgesEarned() {
    const out = new Set(), t = today(), bills = S.bills || [];
    if (Object.keys(S.billsPaid || {}).some((k) => (S.billsPaid[k] || []).length)) out.add("first");
    const sk = streakInfo();
    if (sk.anyOk) out.add("sweep");
    if (sk.months >= 3) out.add("streak3");
    if (sk.months >= 6) out.add("streak6");
    if (sk.months >= 12) out.add("streak12");
    if (sk.early > 0) out.add("early");
    if (bills.some((b) => { if (!T.hasBalance(b)) return false; const x = T.billBalance(b, S, t); return x && x.done; })) out.add("payoff");
    if (bills.filter((b) => b.name && +b.amount > 0).length >= 5) out.add("organized");
    if (bills.some((b) => b.shared)) out.add("team");
    const gl = goalsAll(), saved = gl.reduce((a, g) => a + (+g.saved || 0), 0);
    if (gl.length) out.add("jar");
    if (saved >= 100) out.add("saved100");
    if (saved >= 1000) out.add("saved1k");
    if (gl.some((g) => T.goalPlan(g, S, t).done)) out.add("goal");
    const big = memo("bigweek", () => { const ws = T.weekStartOf(t, 0); for (let k = 0; k < 8; k++) if (T.payWeek(ws - 7 * k, S, DAYS, t).worked >= 45 * 60) return true; return false; });
    if (big) out.add("bigweek");
    return out;
  }
  let badgeTimer = null;
  function badgeCheckSoon() { clearTimeout(badgeTimer); badgeTimer = setTimeout(badgeCheck, 900); }
  // New badges: written down once (they stay even if things change later), with a little party.
  // The first time, the ones you already have are just added, with one note.
  function badgeCheck() {
    if (U.adminAs || !S.setupDone || booting) return;
    let now; try { now = badgesEarned(); } catch (_) { return; }
    const first = !S.badges || typeof S.badges !== "object";
    if (first) S.badges = {};
    const fresh = BADGES.filter((b) => now.has(b.id) && !S.badges[b.id]);
    if (!fresh.length) { if (first) save(); return; }
    fresh.forEach((b) => { S.badges[b.id] = T.dstr(today()); });
    save();
    if (U.tab === "bills" && U.billsSub === "goals") renderGoals();
    if (first) {
      // Only once per phone, even if the badges come back from the server later.
      if (!U.badgeIntro) { U.badgeIntro = true; write(KEY_U, U); toast(`🏅 You already have ${fresh.length} badge${fresh.length === 1 ? "" : "s"}!${U.tab === "bills" && U.billsSub === "goals" ? "" : " See them in Bills → Goals."}`); if (U.tab === "bills" && U.billsSub === "goals") renderGoals(); }
      return;
    }
    toast(`🏅 New badge: ${fresh[0].name}!${fresh.length > 1 ? ` (and ${fresh.length - 1} more)` : ""}`);
    flashMood("proud", 3500); sfx("badge"); buzz([15, 40, 15]);
    const el = qs(`#goalsBody [data-badge="${fresh[0].id}"]`);
    celebrate(el || $("askFab"), true);
  }
  function badgeHtml(b) {
    const when = (S.badges || {})[b.id];
    return `<button type="button" class="badge${when ? " got" : ""}" data-badge="${b.id}" style="--bc:${b.c}" aria-label="${esc(b.name)}: ${when ? "earned" : "not earned yet"}"><span class="bd-med" aria-hidden="true">${ico(when ? b.ic : "lock")}</span><small>${esc(b.name)}</small></button>`;
  }
  function jarCard(g) {
    const M = MB, p = T.goalPlan(g, S, today());
    return `<button type="button" class="jar-card${p.done ? " done" : ""}${g.shared ? " shared" : ""}" data-goal="${esc(g.id)}"${g.shared ? ` aria-label="${esc(g.name || "Savings")}, shared with ${esc(jarWith(g, true))}"` : ""}>${g.shared ? `<span class="jar-sh" aria-hidden="true">${ico("users")}</span>` : ""}${jarSvg(p.pct, goalColor(g))}<b>${esc(g.name || "Savings")}</b><small>${M(p.saved)} of ${M(p.target)} · ${Math.round(p.pct * 100)}%</small>${p.done ? '<span class="jar-tag good">Reached!</span>' : p.per ? `<span class="jar-tag">${M(p.per)} each payday</span>` : p.late ? '<span class="jar-tag late">Past its date</span>' : ""}</button>`;
  }
  function streakHtml(sk) {
    const word = { ok: "every bill on time", late: "a bill was late or missed", open: "still going", none: "no bills" };
    const dots = sk.last12.map((c) => `<span class="sk-m ${c.state}" title="${esc(`${T.MONTHS_LONG[c.m - 1]} ${c.y}: ${word[c.state]}`)}"><i aria-hidden="true">${c.state === "ok" ? ico("check") : c.state === "late" ? "!" : ""}</i><small>${T.MONTHS[c.m - 1].slice(0, 1)}</small></span>`).join("");
    const cur = sk.current || {};
    const sub = cur.state === "late" ? "A bill this month was late or is past due. Next month is a fresh start."
      : cur.state === "open" ? `Pay this month's bills by their due dates to make it ${sk.months + 1}.`
      : cur.state === "ok" ? "Every bill this month is paid on time. 🎉" : "Add bills and mark them paid to start one.";
    return `<div class="card streak-card"><div class="sk-top"><span class="sk-flame${sk.months ? " on" : ""}" aria-hidden="true">${ico("flame")}</span><div><b>${sk.months ? `${sk.months} month${sk.months === 1 ? "" : "s"} in a row` : "No streak yet"}</b><small>${sk.months ? "with every bill paid on time. " : ""}${esc(sub)}</small></div></div>
      <div class="sk-row" role="img" aria-label="${esc(sk.last12.map((c) => `${T.MONTHS_LONG[c.m - 1]}: ${word[c.state]}`).join(", "))}">${dots}</div>
      <div class="sk-key muted small"><span><i class="sk-k ok"></i>On time</span><span><i class="sk-k late"></i>Late</span><span><i class="sk-k open"></i>This month</span></div></div>`;
  }
  function renderGoals() {
    const el = $("goalsBody"); if (!el) return;
    const gl = goalsAll();
    const jars = gl.length ? `<div class="jar-grid">${gl.map(jarCard).join("")}<button type="button" class="jar-card add" data-gnew>${ico("plus")}<b>New goal</b></button></div>`
      : `<div class="goal-empty">${jarSvg(0.4, JAR_COLORS[0], "demo")}<p>Save for something: a trip, a new phone, a cushion for slow weeks. Add money as you go and watch the jar fill up.</p><button type="button" class="btn" data-gnew>+ Start a savings goal</button></div>`;
    let sk = null; try { sk = streakInfo(); } catch (_) { sk = null; }
    // 12.18: the cards in your Edit Bills order, without the hidden ones. With Savings off, no savings badges either.
    const bl = savingsOn() ? BADGES : BADGES.filter((b) => SAVE_BADGES.indexOf(b.id) < 0), got = bl.filter((b) => (S.badges || {})[b.id]).length;
    const parts = {
      savings: () => `<div class="card goals-card"><div class="card-head"><h2>${ico("jar", "h-ic")} Savings goals</h2></div>${jars}</div>`,
      streak: () => (sk ? streakHtml(sk) : ""),
      badges: () => `<div class="card badge-card"><div class="card-head"><h2>${ico("medal", "h-ic")} Badges</h2><span class="muted small">${got} of ${bl.length}</span></div><div class="badge-grid">${bl.map(badgeHtml).join("")}</div></div>`,
    };
    el.innerHTML = `${blOrder().filter((id) => parts[id] && !blHidden(id)).map((id) => parts[id]()).join("")}
      <p class="fineprint">Goals and badges are saved with your account. Money in a goal is only a note for you: Timely never moves money.</p>`;
  }
  // One goal: add money (the jar fills and coins drop in), take some out, see what you added lately.
  let jarOpen = null; // the jar whose sheet is open
  // Redraw the open jar's numbers and list (a shared jar changed on someone else's phone).
  function jarSheetRedraw() {
    if (!jarOpen || !modal || !qs("#modalBody .goal-sheet")) return;
    const g = goalsAll().find((x) => x.id === jarOpen);
    if (!g) { closeModal(); return; }
    if (qs("#modalBody .goal-sheet")._redraw) qs("#modalBody .goal-sheet")._redraw();
  }
  function goalSheet(id, dir) {
    let g = goalsAll().find((x) => x.id === id); if (!g) return;
    const all = goalsAll(), at = all.indexOf(g), me = (U.msgMe || {}).id;
    jarOpen = g.id;
    // The jar as it is now (syncing can swap in a newer copy while this is open).
    const fresh = () => { const x = goalsAll().find((y) => y.id === id); if (x) g = x; return g; };
    const info = () => {
      fresh();
      const p = T.goalPlan(g, S, today());
      return `<div class="goal-num"><b data-odo="goal">${M(p.saved)}</b><span>of ${M(p.target)}${p.by != null ? ` by ${esc(T.fmtDate(p.by, { noWeekday: true, year: true }))}` : ""}</span></div>
        <div class="meter goal-meter" aria-hidden="true"><i style="width:${(p.pct * 100).toFixed(1)}%;background:${goalColor(g)}"></i></div>
        <p class="small goal-tip">${p.done ? "🎉 You did it! This jar is full." : p.per ? `Put away <b>${M(p.per)}</b> each payday (${p.checks} payday${p.checks === 1 ? "" : "s"} left) to get there by ${esc(T.fmtDate(p.by, { noWeekday: true }))}.` : p.late ? `The date passed with ${M(p.left)} to go. Pick a new date in Edit.` : `${M(p.left)} to go.`}</p>`;
    };
    const who = (x) => (g.shared && x.by ? ` <span class="muted">· ${x.by.id === me ? "you" : esc(msgName(x.by))}</span>` : "");
    const logHtml = () => {
      fresh();
      const log = (g.log || []).slice(-5).reverse();
      return log.length ? `<ul class="goal-log">${log.map((x) => `<li><span>${x.amt >= 0 ? "Added" : "Took out"} <b>${M(Math.abs(x.amt))}</b>${who(x)}</span><small>${esc(new Date(x.at).toLocaleDateString([], { month: "short", day: "numeric" }))}</small></li>`).join("")}</ul>` : "";
    };
    const p0 = T.goalPlan(g, S, today());
    // 12.13: more than one jar: swipe the jar left or right (or tap the arrows or dots) for the next one.
    const nav = all.length > 1 ? `<div class="jar-nav"><button type="button" class="jar-arw" data-jstep="-1" aria-label="Last jar: ${esc(all[(at - 1 + all.length) % all.length].name || "Savings")}">‹</button>
        <div class="jar-dots" role="group" aria-label="Your jars">${all.map((x, i) => `<button type="button" class="jar-dot${i === at ? " on" : ""}" data-jgo="${esc(x.id)}" aria-label="${esc(x.name || "Savings")}"${i === at ? ' aria-current="true"' : ""}></button>`).join("")}</div>
        <button type="button" class="jar-arw" data-jstep="1" aria-label="Next jar: ${esc(all[(at + 1) % all.length].name || "Savings")}">›</button></div>` : "";
    const shLine = g.shared ? `<p class="small jar-shline">${ico("users", "mi-ic")} Shared with <b>${esc(jarWith(g, true))}</b>. Everyone on it can add money or take some out.</p>`
      : sbOk() ? `<p class="small jar-shline"><button type="button" class="link-btn" data-jshare="1">${ico("users", "mi-ic")} Share this jar</button> <span class="muted">· save up together, like for a trip</span></p>` : "";
    openModal(g.name || "Savings goal", `<div class="goal-sheet"><div class="goal-swipe${dir && !noFx() ? (dir > 0 ? " m-in-r" : " m-in-l") : ""}"><div class="goal-jar">${jarSvg(p0.pct, goalColor(g), "lg")}</div><div id="goalInfo">${info()}</div></div>${nav}${shLine}
      <div class="chips goal-quick">${[5, 10, 20, 50, 100].map((v) => `<button type="button" class="chip" data-gadd="${v}">+$${v}</button>`).join("")}</div>
      <div class="goal-amt"><input type="number" id="goalAmt" min="0" step="0.01" inputmode="decimal" placeholder="Amount ($)" aria-label="Amount" /><button type="button" class="btn small" data-gact="add">Add</button><button type="button" class="btn small ghost" data-gact="take">Take out</button></div><div id="goalLog">${logHtml()}</div></div>`,
      [{ label: "Done", act: closeModal }, { label: "Edit goal", cls: "ghost", act: () => goalEdit(g.id) }], () => { jarOpen = null; renderGoals(); if (U.tab === "today") renderToday(); });
    const box = qs("#modalBody .goal-sheet");
    const step = (d) => { const n = goalsAll(); if (n.length < 2) return; const i = n.findIndex((x) => x.id === g.id); goalSheet(n[(i + d + n.length) % n.length].id, d); };
    swipeMonths(qs("#modalBody .goal-swipe"), step);
    box._redraw = () => {
      fresh();
      const p = T.goalPlan(g, S, today()), fill = qs("#modalBody .jar-fill");
      if (fill) { fill.classList.toggle("empty", !(p.pct > 0)); fill.style.transform = `translateY(${jarLevel(p.pct)}px)`; }
      if ($("goalInfo")) withOdo($("goalInfo"), () => { $("goalInfo").innerHTML = info(); });
      if ($("goalLog")) $("goalLog").innerHTML = logHtml();
      if ($("modalTitle")) $("modalTitle").textContent = g.name || "Savings goal";
    };
    const move = (amt) => {
      fresh();
      const before = T.goalPlan(g, S, today());
      amt = Math.round(amt * 100) / 100;
      if (amt < 0) amt = -Math.min(-amt, before.saved);
      if (!amt) { toast(before.saved ? "Enter an amount first." : "There's nothing in this jar yet."); return; }
      g.saved = Math.round((before.saved + amt) * 100) / 100;
      // 12.13: a shared jar's money goes to the server too (ck: so a retry doesn't count it twice).
      const ck = g.shared ? Math.random().toString(36).slice(2, 12) : null;
      g.log = (g.log || []).concat([Object.assign({ at: Date.now(), amt }, ck ? { ck, by: U.msgMe } : {})]).slice(-60);
      g.updated = Date.now();
      changed();
      if (ck) jarMoveSend(g, amt, ck);
      const p = T.goalPlan(g, S, today());
      const fill = qs("#modalBody .jar-fill");
      if (fill) { fill.classList.toggle("empty", !(p.pct > 0)); fill.style.transform = `translateY(${jarLevel(p.pct)}px)`; }
      if ($("goalInfo")) withOdo($("goalInfo"), () => { $("goalInfo").innerHTML = info(); });
      if ($("goalLog")) $("goalLog").innerHTML = logHtml();
      if ($("goalAmt")) $("goalAmt").value = "";
      if (amt > 0) { coinsInto(qs("#modalBody .goal-jar")); sfx("coin"); buzz(10); }
      if (!before.done && p.done) { setTimeout(() => { celebrate(qs("#modalBody .goal-jar"), true); sfx("party"); flashMood("excited", 3500); toast(`🎉 ${g.name || "Your goal"} is full!`); }, 650); }
      badgeCheckSoon();
    };
    box.addEventListener("click", (e) => {
      const q = e.target.closest("[data-gadd]");
      if (q) { move(+q.dataset.gadd); return; }
      const js = e.target.closest("[data-jstep]");
      if (js) { step(+js.dataset.jstep); return; }
      const jg = e.target.closest("[data-jgo]");
      if (jg) { if (jg.dataset.jgo !== g.id) goalSheet(jg.dataset.jgo, goalsAll().findIndex((x) => x.id === jg.dataset.jgo) > at ? 1 : -1); return; }
      if (e.target.closest("[data-jshare]")) { jarShareModal(g); return; }
      const a = e.target.closest("[data-gact]");
      if (a) { const v = +$("goalAmt").value || 0; if (!(v > 0)) { toast("Enter an amount first."); $("goalAmt").focus(); return; } move(a.dataset.gact === "take" ? -v : v); }
    });
    $("goalAmt").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const v = +e.target.value || 0; if (v > 0) move(v); } });
    // The arrow keys go to the next or last jar too (not while typing an amount).
    box.addEventListener("keydown", (e) => { if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); } });
  }
  // Numbers that roll like an odometer when they change (balances, paychecks, totals). Screen readers get the new number.
  function odoRoll(el, from, to) {
    if (!el || noFx() || from == null || from === to || !/\d/.test(to)) return;
    const n = Math.max(from.length, to.length), a = from.padStart(n, " "), b = to.padStart(n, " ");
    let h = "";
    for (let i = 0; i < n; i++) {
      const c = b[i];
      if (/\d/.test(c)) { const s0 = /\d/.test(a[i]) ? +a[i] : 0; h += `<span class="odo-d"><span class="odo-s" style="transform:translateY(-${s0 * 10}%)" data-to="${c}">${"0123456789".split("").map((d) => `<i>${d}</i>`).join("")}</span></span>`; }
      else if (c !== " ") h += `<span class="odo-c">${esc(c)}</span>`;
    }
    clearTimeout(el._odo);
    el.innerHTML = `<span class="odo-sr">${esc(to)}</span><span class="odo" aria-hidden="true">${h}</span>`;
    requestAnimationFrame(() => requestAnimationFrame(() => qsa(".odo-s", el).forEach((x, i) => { x.style.transitionDelay = `${Math.min(i, 8) * 25}ms`; x.style.transform = `translateY(-${+x.dataset.to * 10}%)`; })));
    el._odo = setTimeout(() => { if (el.isConnected) el.textContent = to; }, 1100);
  }
  // Set a number's text; if it was showing a different number, roll to the new one.
  function odoText(el, text) {
    if (!el) return;
    const was = el.dataset.v;
    el.dataset.v = text;
    if (was == null || was === text) { if (el._odo == null || was !== text) el.textContent = text; return; }
    el.textContent = text; odoRoll(el, was, text);
  }
  // Redraw part of the page; the numbers marked data-odo roll from what they showed before.
  function withOdo(root, render) {
    const before = {};
    if (root) qsa("[data-odo]", root).forEach((e) => { before[e.dataset.odo || "x"] = e.textContent; });
    render();
    if (root) qsa("[data-odo]", root).forEach((e) => { const k = e.dataset.odo || "x", w = before[k]; if (w && w !== e.textContent) odoRoll(e, w, e.textContent); });
  }
  // Coins that drop into the jar.
  function coinsInto(box) {
    if (!box || noFx()) return;
    const n = lessFx() ? 2 : 5;
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i");
      c.className = "jar-coin";
      c.style.cssText = `left:${38 + Math.random() * 24}%;animation-delay:${i * 0.09}s`;
      box.appendChild(c);
      setTimeout(() => c.remove(), 1200);
    }
  }
  function goalEdit(id) {
    const g0 = id ? goalsAll().find((x) => x.id === id) : null;
    const g = Object.assign({ name: "", target: "", saved: "", by: "", color: JAR_COLORS[goalsAll().length % JAR_COLORS.length] }, g0 || {});
    let color = goalColor(g);
    const sh = !!(g0 && g0.shared);
    let orig = sh ? jarFields(g0) : null; // what the form started from: after a clash, what you changed goes on top of the newest copy
    const keep = async () => {
      // The goal as it is now (syncing can swap in a newer copy while this is open).
      const g1 = id ? goalsAll().find((x) => x.id === id) : null;
      if (id && !g1) { closeModal(); toast("That goal isn't here anymore."); return; }
      const name = $("goalName").value.trim().slice(0, 30), target = Math.round((+$("goalTarget").value || 0) * 100) / 100, saved = sh ? +g1.saved || 0 : Math.max(0, Math.round((+$("goalSaved").value || 0) * 100) / 100), by = $("goalBy").value || "";
      const err = !name ? "Give it a name, like “Trip” or “New phone”." : !(target > 0) ? "Enter how much you want to save." : target >= 1e7 ? "That goal is too big." : "";
      if (err) { $("goalErr").textContent = err; $("goalErr").classList.remove("hidden"); return; }
      if (sh && g1.shared) {
        // A shared jar: everyone sees the change, so it goes to the server first.
        const r = await mapi("jupdate", { id: g1.shared.id, version: g1.shared.version, jar: jarFields({ name, target, by, color }) });
        if (r.conflict && r.shared) {
          jarApply([r.shared], true);
          if (r.shared.status !== "live") { closeModal(); return; }
          // What you didn't change takes the newest values, so Save again keeps their change and yours.
          const nw = jarFields(r.shared.jar);
          if (name === orig.name) $("goalName").value = nw.name;
          if (target === orig.target) $("goalTarget").value = nw.target;
          if (by === (orig.by || "")) $("goalBy").value = nw.by || "";
          if (String(color || "").toLowerCase() === (orig.color || "") && nw.color) {
            color = nw.color;
            qsa("#goalColors [data-gcolor]").forEach((x) => { const on = x.dataset.gcolor.toLowerCase() === color; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
          }
          orig = nw;
          $("goalErr").textContent = "Someone just changed this jar. Their change is in now: tap Save again to add yours."; $("goalErr").classList.remove("hidden");
          return;
        }
        if (r.error) { $("goalErr").textContent = /reach the server/.test(r.error) ? "You're offline. Try again when you're back online." : r.error; $("goalErr").classList.remove("hidden"); if (r.gone) jarSync(); return; }
        jarTake(g1, r.shared); S.updatedAt = Date.now(); save(); closeModal(); renderGoals();
        toast("Goal saved. Everyone on it sees the change.");
        return;
      }
      S.goals = goalsAll();
      if (g1) {
        const g0 = g1;
        if (saved !== Math.round((+g0.saved || 0) * 100) / 100) g0.log = (g0.log || []).concat([{ at: Date.now(), amt: Math.round((saved - (+g0.saved || 0)) * 100) / 100 }]).slice(-60);
        Object.assign(g0, { name, target, saved, by, color, updated: Date.now() });
      } else S.goals.push({ id: "g" + Date.now().toString(36), name, target, saved, by, color, made: Date.now(), updated: Date.now(), log: saved ? [{ at: Date.now(), amt: saved }] : [] });
      changed(); badgeCheckSoon();
      const gid = g0 ? g0.id : S.goals[S.goals.length - 1].id;
      closeModal();
      if (U.tab !== "bills" || U.billsSub !== "goals") showTab("bills", null, "goals");
      toast(g0 ? "Goal saved." : `${name} goal made. Add money any time.`);
      if (!g0) setTimeout(() => { const c = qs(`#goalsBody [data-goal="${gid}"]`); if (c) { c.scrollIntoView({ block: "center", behavior: "smooth" }); c.classList.add("pop-in"); } }, 120);
    };
    const del = () => {
      const g1 = goalsAll().find((x) => x.id === id) || g0;
      if (g1.shared) { jarRemoveModal(g1); return; }
      if (!window.confirm(`Delete the ${g0.name || "savings"} goal? What you saved in it is only a note, so no money moves.`)) return;
      S.goals = goalsAll().filter((x) => x.id !== g0.id);
      changed(); closeModal(); toast("Goal deleted.");
    };
    openModal(g0 ? "Edit goal" : "New savings goal", `<div class="goal-form">
      <label class="field"><span>What are you saving for?</span><input id="goalName" type="text" maxlength="30" placeholder="Like: Trip, new phone, emergency fund" value="${esc(g.name)}" /></label>
      <div class="grid2"><label class="field"><span>Goal ($)</span><input id="goalTarget" type="number" min="1" step="1" inputmode="decimal" placeholder="1000" value="${esc(g.target)}" /></label>
      ${sh ? `<div class="field"><span>In the jar now</span><b class="goal-now">${M(+g.saved || 0)}</b><small class="muted">Add money or take some out on the jar.</small></div>` : `<label class="field"><span>${g0 ? "In the jar now ($)" : "Already saved ($)"}</span><input id="goalSaved" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" value="${g0 ? esc(g.saved) : ""}" /></label>`}</div>
      ${sh ? `<p class="muted small">${ico("users", "mi-ic")} Shared with <b>${esc(jarWith(g0, true))}</b>: they see your changes.</p>` : ""}
      <label class="field"><span>By when? <span class="muted small">(optional: shows how much to put away each payday)</span></span><input id="goalBy" type="date" value="${esc(g.by || "")}" /></label>
      <p class="q">Jar color</p><div class="swatches" id="goalColors">${JAR_COLORS.map((c) => `<button type="button" class="sw${c === color ? " on" : ""}" data-gcolor="${c}" style="--c:${c}" aria-label="Jar color" aria-pressed="${c === color}"></button>`).join("")}</div>
      <p class="wiz-err hidden" id="goalErr"></p></div>`,
      [{ label: g0 ? "Save" : "Make goal", act: keep }].concat(g0 ? [{ label: sh ? "Remove…" : "Delete", cls: "ghost danger", act: del }] : [], [{ label: "Cancel", cls: "ghost", act: closeModal }]));
    $("goalColors").addEventListener("click", (e) => {
      const b = e.target.closest("[data-gcolor]"); if (!b) return;
      color = b.dataset.gcolor;
      qsa("#goalColors .sw").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    });
    if (!g0) setTimeout(() => { if ($("goalName")) $("goalName").focus(); }, 60);
  }
  function badgeModal(id) {
    const b = BADGES.find((x) => x.id === id); if (!b) return;
    const when = (S.badges || {})[id];
    openModal(b.name, `<div class="badge-big${when ? " got" : ""}" style="--bc:${b.c}"><span class="bd-med">${ico(when ? b.ic : "lock")}</span></div>
      <p class="center">${esc(b.hint)}</p><p class="center muted small">${when ? `Earned ${esc(T.fmtDate(T.dnum(when), { noWeekday: true, year: true }))}` : "Not earned yet."}</p>`, [{ label: "Close", act: closeModal }]);
  }
  function wireGoals() {
    $("goalsBody").addEventListener("click", (e) => {
      if (e.target.closest("[data-gnew]")) { goalEdit(null); return; }
      const g = e.target.closest("[data-goal]");
      if (g) { goalSheet(g.dataset.goal); return; }
      const b = e.target.closest("[data-badge]");
      if (b) badgeModal(b.dataset.badge);
    });
  }
  const FREQ_LABEL = { month: "Monthly", twice: "Twice a month", check: "Every paycheck", biweekly: "Every 2 weeks", bimonth: "Every 2 months", quarter: "Every 3 months", half: "Every 6 months", year: "Once a year", once: "One time", custom: "Custom…" };
  // A date for bills that need one (every 2 weeks, every 3 months, yearly, one time): the next time its day comes.
  function billStartFor(b) {
    if (b.start) return b.start;
    const t = T.parts(today());
    let dn = T.fromYMD(t.y, t.m, Math.min(+b.due || t.d, T.daysInMonth(t.y, t.m)));
    if (dn < today()) dn = T.addMonths(dn, 1);
    return T.dstr(dn);
  }
  /* ---------- pictures: bill icons and profile pictures ---------- */
  // A picture someone picks, made small: a square, as a JPEG data URL under maxLen characters.
  // "cover" crops to fill (profile photos); "contain" fits it all on white (wide logos; a square one still fills).
  function shrinkImage(file, size, maxLen, fit) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type || "image/")) { rej(new Error("That isn't a picture.")); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = c.height = size;
        const g = c.getContext("2d"), w = img.naturalWidth, h = img.naturalHeight;
        g.fillStyle = "#ffffff"; g.fillRect(0, 0, size, size);
        if (fit === "contain" && Math.max(w, h) / Math.min(w, h) > 1.15) { const k = Math.min(size / w, size / h) * 0.9; g.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k); }
        else { const m = Math.min(w, h); g.drawImage(img, (w - m) / 2, (h - m) / 2, m, m, 0, 0, size, size); }
        URL.revokeObjectURL(url);
        let out = "";
        for (const q of [0.85, 0.72, 0.6, 0.45, 0.3]) { out = c.toDataURL("image/jpeg", q); if (out.length <= maxLen) break; }
        if (out.length <= maxLen && /^data:image\/jpeg;base64,/.test(out)) res(out); else rej(new Error("That picture is too big. Try another one."));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("I couldn't open that picture. Try a JPG or PNG.")); };
      img.src = url;
    });
  }
  const MAX_BILL_ICON = 16000, MAX_AV = 28000;
  function billIconHtml(b, cls) {
    const x = T.billIcon(b);
    if (x.img) return `<span class="bicon pic ${cls || ""}" aria-hidden="true"><img src="${esc(x.img)}" alt="" /></span>`;
    return builtIconHtml(x.key, x.icon, cls);
  }
  // A built-in icon as it came (a logo, or an emoji or letters on a color).
  // A drawn icon on a colored square (kinds of bills, notifications): white lines with a soft shine.
  function drawnTile(name, bg, cls, fg) {
    return `<span class="bicon drawn ${cls || ""}" style="background-color:${bg};color:${fg || "#fff"}" aria-hidden="true"><svg class="bi-s" viewBox="0 0 24 24">${ICONS[name] || ""}</svg></span>`;
  }
  function builtIconHtml(key, i, cls) {
    const logo = window.TB_BRANDS && window.TB_BRANDS[key];
    if (logo) return `<span class="bicon logo ${cls || ""}" style="background:${logo.bg};color:${logo.fg}" aria-hidden="true"><svg viewBox="0 0 24 24" role="img"><path fill="currentColor" d="${logo.p}"/></svg></span>`;
    if (i.s && ICONS[i.s]) return drawnTile(i.s, i.bg, cls, i.fg);
    return `<span class="bicon ${cls || ""}" style="background:${i.bg};color:${i.fg || "#fff"}" aria-hidden="true">${i.e ? `<span class="bi-e">${i.e}</span>` : `<span class="bi-t${i.t.length > 2 ? " long" : ""}">${esc(i.t)}</span>`}</span>`;
  }
  const BI_GROUPS = [["bill", "Bills"], ["stream", "Streaming & apps"], ["later", "Pay later"], ["card", "Cards & banks"], ["phone", "Phone & internet"], ["home", "Cars & home"]];
  // The shared icon library (the Admin adds icons and categories; everyone can use them). Kept on this phone.
  const KEY_LIB = "timebank-icons";
  T.iconLib(read(KEY_LIB) || undefined);
  const libAdmin = () => !!(U.isAdmin && !U.adminAs && SERVER);
  function libApply(r) {
    if (!r || !r.ok) return;
    T.iconLib(r);
    write(KEY_LIB, { v: r.v || 0, cats: r.cats || [], icons: r.icons || [], overs: r.overs || [], catOvers: r.catOvers || [] });
    if (!billOpen) { renderBillsList(); renderBills(); }
  }
  let libBusy = false;
  async function libFetch() {
    if (libBusy) return; libBusy = true;
    try { libApply(await mapi("icons")); } catch (_) { /* offline */ } finally { libBusy = false; }
  }
  // Categories: the built-in ones (with the Admin's new names, or hidden), then the Admin's own.
  const libGroups = () => {
    const co = Object.fromEntries((T.iconLib().catOvers || []).map((c) => [c.id, c]));
    return BI_GROUPS.map(([id, name]) => ({ id, name: (co[id] && co[id].name) || name, orig: name, own: false, hidden: !!(co[id] && co[id].hidden), deleted: !!(co[id] && co[id].deleted), changed: !!co[id] }))
      .concat(T.iconLib().cats.map((c) => ({ id: c.id, name: c.name, own: true })));
  };
  // The icon picker for a bill, or (b = null, from Settings) the Admin's icon editor with no bill.
  function billIconModal(b) {
    const cur = b ? T.billIcon(b) : null, chosen = (b && b.icon) || "", adm = libAdmin(), lib = T.iconLib();
    const label = (x) => (x.lib ? x.lib.name : x.icon ? x.icon.l : "Your picture");
    const tile = (i) => `<button type="button" class="bi-pick${chosen === i.k ? " on" : ""}${i.hidden ? " bi-hidden" : ""}" data-bik="${i.k}">${billIconHtml({ icon: i.k })}<span>${esc(i.l)}${i.hidden ? " (hidden)" : ""}</span>${adm ? `<span class="bi-edit" data-bibuilt="${i.k}" role="button" aria-label="Edit ${esc(i.l)}">✎</span>` : ""}</button>`;
    const libTile = (x) => `<button type="button" class="bi-pick${chosen === x.id ? " on" : ""}" data-bik="${esc(x.id)}">${billIconHtml({ icon: x.id })}<span>${esc(x.name)}</span>${adm ? `<span class="bi-edit" data-biedit="${esc(x.id)}" role="button" aria-label="Edit ${esc(x.name)}">✎</span>` : ""}</button>`;
    const addTile = (g) => (adm ? `<button type="button" class="bi-pick bi-add" data-biadd="${esc(g)}"><span class="bi-plus">＋</span><span>Add icon</span></button>` : "");
    const built = T.builtIcons().filter((i) => !i.deleted && (adm || !i.hidden));
    const groups = libGroups().filter((g) => !g.deleted && (adm || !g.hidden)).map((g) => {
      const mine = lib.icons.filter((x) => x.cat === g.id);
      const tiles = built.filter((i) => i.g === g.id).map(tile).join("") + mine.map(libTile).join("") + addTile(g.id);
      if (!tiles) return "";
      return `<div class="bi-g${g.hidden ? " bi-hidden" : ""}">${esc(g.name)}${g.hidden ? " (hidden)" : ""}${adm ? ` <button type="button" class="link-btn bi-catedit" data-bicat="${esc(g.id)}">Edit</button>` : ""}</div><div class="bi-grid${g.hidden ? " bi-hidden" : ""}">${tiles}</div>`;
    }).join("");
    openModal(b ? `Icon for “${b.name || "this bill"}”` : "Bill icons", `<div class="bi-modal">
        ${b ? `<div class="bi-cur">${billIconHtml(b, "big")}<div><b>${chosen ? esc(label(cur)) : `Automatic: ${esc(label(cur))}`}</b><br><span class="muted small">${b.shared ? "Everyone this bill is shared with sees the same icon." : "Picked from the bill's name until you choose one."}</span></div></div>
        <div class="btn-row"><label class="btn ghost small">${ico("camera", "mi-ic")} Use my own picture<input type="file" accept="image/*" id="biFile" hidden /></label>${chosen ? '<button type="button" class="btn ghost small" data-bik="">↺ Automatic</button>' : ""}</div>` : `<p class="muted small">Every icon people can pick for their bills. Tap one to change it, ＋ to add one, or Edit on a category.</p>`}
        ${groups}
        ${adm ? `<div class="btn-row"><button type="button" class="btn ghost small" data-binewcat="1">＋ New category</button></div>${b ? "" : deletedHtml()}<p class="muted small">You're the Admin: icons and categories you add or change are saved to the server, for everyone. Tap ✎ on any icon, or Edit on a category, to change it. Built-in ones can always be reset.</p>` : ""}
        <p class="muted small">Logos from Simple Icons; each is its company's trademark. Companies without one there show their initials. For any other logo, save the picture to your phone, then tap <b>Use my own picture</b>.</p>
      </div>`, [{ label: "Close", cls: "ghost", act: () => closeModal() }]);
    const set = (v) => {
      if (v) b.icon = v; else delete b.icon;
      b.updated = Date.now(); S.updatedAt = Date.now(); save(); closeModal(); renderBillsList(); renderBills();
      if (b.shared) sbQueue(0);
      toast(v ? `Icon changed${b.shared ? " for everyone on this bill" : ""}.` : "Back to the automatic icon.");
    };
    $("modalBody").onclick = (e) => {
      const ed = e.target.closest("[data-biedit]");
      if (ed) { e.preventDefault(); e.stopPropagation(); libIconEdit(b, T.iconLib().icons.find((x) => x.id === ed.dataset.biedit)); return; }
      const ad = e.target.closest("[data-biadd]"); if (ad) { libIconEdit(b, null, ad.dataset.biadd); return; }
      const rs = e.target.closest("[data-birestore]");
      if (rs) { aapi("iconbuilt", { key: rs.dataset.birestore, restore: true }).then((r) => { if (r.error) return toast(r.error); libApply(r); toast("Restored."); billIconModal(b); }); return; }
      const rc = e.target.closest("[data-bicatrestore]");
      if (rc) { aapi("iconcat", { op: "show", id: rc.dataset.bicatrestore }).then((r) => { if (r.error) return toast(r.error); libApply(r); toast("Restored."); billIconModal(b); }); return; }
      const bb = e.target.closest("[data-bibuilt]");
      if (bb) { e.preventDefault(); e.stopPropagation(); builtIconEdit(b, bb.dataset.bibuilt); return; }
      const ce = e.target.closest("[data-bicat]"); if (ce) { libCatEdit(b, libGroups().find((c) => c.id === ce.dataset.bicat)); return; }
      if (e.target.closest("[data-binewcat]")) { libCatEdit(b, null); return; }
      const t = e.target.closest("[data-bik]"); if (!t) return;
      if (b) { set(t.dataset.bik); return; }
      // No bill (from Settings): tapping an icon edits it.
      const own = T.iconLib().icons.find((x) => x.id === t.dataset.bik);
      if (own) libIconEdit(null, own); else if (adm) builtIconEdit(null, t.dataset.bik);
    };
    if (b) $("biFile").onchange = async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { set(await shrinkImage(f, 96, MAX_BILL_ICON, "contain")); } catch (er) { toast(er.message); } };
  }
  // Admin: add an icon to the library (x = null), or change or delete one.
  function libIconEdit(b, x, cat) {
    if (x === undefined) { toast("That icon is gone."); billIconModal(b); return; }
    let img = x ? x.img : (b && /^data:image\//.test(b.icon || "") ? b.icon : "");
    const back = () => billIconModal(b);
    const opts = libGroups().map((g) => `<option value="${esc(g.id)}"${(x ? x.cat : cat) === g.id ? " selected" : ""}>${esc(g.name)}</option>`).join("");
    const prev = () => { $("liPrev").innerHTML = img ? `<span class="bicon pic big"><img src="${esc(img)}" alt="" /></span>` : `<span class="bicon big bi-empty">?</span>`; };
    const err = (m) => { $("liErr").textContent = m; $("liErr").classList.remove("hidden"); };
    const btns = [{ label: x ? "Save" : "Add icon", act: async () => {
      const name = $("liName").value.trim();
      if (!img) return err("Choose a picture first.");
      if (!name) return err("Give the icon a name.");
      const r = await aapi("icon", { op: x ? "edit" : "add", id: x ? x.id : undefined, cat: $("liCat").value, name, img: x && img === x.img ? undefined : img, words: $("liWords").value });
      if (r.error) return err(r.error);
      libApply(r); toast(x ? `Saved ${name}.` : `Added ${name} for everyone.${b ? " Tap it to use it." : ""}`); back();
    } }];
    if (x) btns.push({ label: "Delete", cls: "danger", act: async () => {
      if (!confirm(`Delete the ${x.name} icon for everyone? Bills using it go back to their automatic icon.`)) return;
      const r = await aapi("icon", { op: "delete", id: x.id });
      if (r.error) return err(r.error);
      libApply(r); toast(`Deleted ${x.name}.`); back();
    } });
    btns.push({ label: "Cancel", cls: "ghost", act: back });
    openModal(x ? `Edit ${x.name}` : "Add an icon", `<div class="bi-modal">
        <div class="bi-cur"><span id="liPrev"></span><label class="btn ghost small">📷 ${x ? "Change picture" : "Choose a picture"}<input type="file" accept="image/*" id="liFile" hidden /></label></div>
        <label class="field"><span>Name</span><input id="liName" type="text" maxlength="30" placeholder="Like: T-Mobile" value="${esc(x ? x.name : "")}" /></label>
        <label class="field"><span>Category</span><select id="liCat">${opts}</select></label>
        <label class="field"><span>Match words (optional)</span><input id="liWords" type="text" maxlength="200" autocapitalize="off" placeholder="Like: t-mobile, tmobile" value="${esc(x ? x.words || "" : "")}" /></label>
        <p class="muted small">Bills with one of these words in their name get this icon on their own. Separate words with commas.</p>
        <p class="wiz-err hidden" id="liErr"></p>
      </div>`, btns);
    prev();
    $("liFile").onchange = async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { img = await shrinkImage(f, 96, MAX_BILL_ICON, "contain"); prev(); } catch (er) { err(er.message); } };
    if (!x) setTimeout(() => $("liName") && $("liName").focus(), 50);
  }
  // Admin → Tools → Bill icons: deleted built-in icons and categories, to restore.
  function deletedHtml() {
    const cats = libGroups().filter((g) => g.deleted);
    const icons = T.builtIcons().filter((i) => i.over && i.over.deleted && !cats.some((g) => g.id === i.g));
    if (!cats.length && !icons.length) return "";
    return `<div class="bi-g">Deleted</div><div class="bi-del">${cats.map((g) => `<div class="bi-del-row"><span>📁 ${esc(g.name)} <span class="muted small">(category)</span></span><button type="button" class="link-btn" data-bicatrestore="${esc(g.id)}">Restore</button></div>`).join("")}${icons.map((i) => `<div class="bi-del-row"><span>${builtIconHtml(i.k, T.BILL_ICONS.find((x) => x.k === i.k), "xs")}${esc(i.l)}</span><button type="button" class="link-btn" data-birestore="${esc(i.k)}">Restore</button></div>`).join("")}</div>`;
  }
  // Admin: a built-in category: rename, hide or show, or reset.
  function builtCatEdit(b, c) {
    const back = () => billIconModal(b);
    const err = (m) => { $("lcErr").textContent = m; $("lcErr").classList.remove("hidden"); };
    const go = async (op, extra) => {
      const r = await aapi("iconcat", Object.assign({ op, id: c.id }, extra || {}));
      if (r.error) return err(r.error);
      libApply(r); toast(op === "delete" ? `Deleted ${c.name}.` : op === "hide" ? `${c.name} is hidden from everyone's picker.` : op === "show" ? `${c.name} is back.` : op === "reset" ? "Back to how it came." : "Renamed."); back();
    };
    const btns = [{ label: "Rename", act: () => { const name = $("lcName").value.trim(); if (!name) return err("Give the category a name."); return go("rename", { name }); } },
      { label: c.hidden ? "Show it" : "Hide it", cls: "ghost", act: () => go(c.hidden ? "show" : "hide") }];
    if (c.changed) btns.push({ label: "Reset", cls: "ghost", act: () => go("reset") });
    btns.push({ label: "Delete", cls: "danger", act: () => {
      const mine = T.iconLib().icons.filter((x) => x.cat === c.id).length;
      if (!confirm(`Delete ${c.name} for everyone? Its built-in icons go with it (you can restore it from Admin → Tools → Bill icons)${mine ? `, and the ${mine} icon${mine === 1 ? "" : "s"} you added to it are deleted for good` : ""}.`)) return;
      return go("delete");
    } });
    btns.push({ label: "Cancel", cls: "ghost", act: back });
    openModal(`Edit ${c.name}`, `<label class="field"><span>Name</span><input id="lcName" type="text" maxlength="30" value="${esc(c.name)}" /></label>
      <p class="muted small">A built-in category${c.name !== c.orig ? ` (first called “${esc(c.orig)}”)` : ""}. Hiding it hides it and its icons from everyone's picker (bills already using them keep them). Reset puts back its name and shows it again.</p><p class="wiz-err hidden" id="lcErr"></p>`, btns);
  }
  // Admin: change a built-in icon (picture, name, category, match words, hidden), or reset it.
  function builtIconEdit(b, key) {
    const orig = T.BILL_ICONS.find((i) => i.k === key), cur = T.builtIcons().find((i) => i.k === key);
    if (!orig || !cur) return;
    const o = cur.over || {};
    let img = o.img || "";
    const back = () => billIconModal(b);
    const opts = libGroups().map((g) => `<option value="${esc(g.id)}"${cur.g === g.id ? " selected" : ""}>${esc(g.name)}</option>`).join("");
    const prev = () => { $("liPrev").innerHTML = img ? `<span class="bicon pic big"><img src="${esc(img)}" alt="" /></span>` : builtIconHtml(key, orig, "big"); };
    const err = (m) => { $("liErr").textContent = m; $("liErr").classList.remove("hidden"); };
    const btns = [{ label: "Save", act: async () => {
      const name = $("liName").value.trim();
      const r = await aapi("iconbuilt", { key, name: name && name !== orig.l ? name : "", img: img || null, cat: $("liCat").value !== orig.g ? $("liCat").value : null, words: $("liWords").value, hidden: $("liHide").checked });
      if (r.error) return err(r.error);
      libApply(r); toast(`Saved ${name || orig.l} for everyone.`); back();
    } }];
    if (cur.over) btns.push({ label: "Reset", cls: "ghost", act: async () => {
      const r = await aapi("iconbuilt", { key, reset: true });
      if (r.error) return err(r.error);
      libApply(r); toast(`${orig.l} is back to how it came.`); back();
    } });
    btns.push({ label: "Delete", cls: "danger", act: async () => {
      if (!confirm(`Delete ${cur.l} for everyone? Bills using it go back to their automatic icon. You can restore it from Admin → Tools → Bill icons.`)) return;
      const r = await aapi("iconbuilt", { key, del: true });
      if (r.error) return err(r.error);
      libApply(r); toast(`Deleted ${cur.l}.`); back();
    } });
    btns.push({ label: "Cancel", cls: "ghost", act: back });
    openModal(`Edit ${cur.l}`, `<div class="bi-modal">
        <div class="bi-cur"><span id="liPrev"></span><div class="btn-row"><label class="btn ghost small">📷 Change picture<input type="file" accept="image/*" id="liFile" hidden /></label><button type="button" class="btn ghost small${img ? "" : " hidden"}" id="liOrig">↺ Original picture</button></div></div>
        <label class="field"><span>Name</span><input id="liName" type="text" maxlength="30" value="${esc(cur.l)}" /></label>
        <label class="field"><span>Category</span><select id="liCat">${opts}</select></label>
        <label class="field"><span>More match words (optional)</span><input id="liWords" type="text" maxlength="200" autocapitalize="off" placeholder="Like: t-mobile, tmobile" value="${esc(o.words || "")}" /></label>
        <p class="muted small">Bills with one of these words in their name get this icon on their own, on top of the words it already knows.</p>
        <label class="check"><input type="checkbox" id="liHide"${o.hidden ? " checked" : ""} /> Hide it from everyone's picker</label>
        <p class="muted small">A built-in icon (first called “${esc(orig.l)}”). Reset undoes all your changes to it.</p>
        <p class="wiz-err hidden" id="liErr"></p>
      </div>`, btns);
    prev();
    $("liFile").onchange = async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { img = await shrinkImage(f, 96, MAX_BILL_ICON, "contain"); prev(); $("liOrig").classList.remove("hidden"); } catch (er) { err(er.message); } };
    $("liOrig").onclick = () => { img = ""; prev(); $("liOrig").classList.add("hidden"); };
  }
  // Admin: make a category (c = null), or rename or delete one.
  function libCatEdit(b, c) {
    const back = () => billIconModal(b);
    if (c && !c.own) return builtCatEdit(b, c);
    const err = (m) => { $("lcErr").textContent = m; $("lcErr").classList.remove("hidden"); };
    const n = c ? T.iconLib().icons.filter((x) => x.cat === c.id).length : 0;
    const btns = [{ label: c ? "Rename" : "Add category", act: async () => {
      const name = $("lcName").value.trim();
      if (!name) return err("Give the category a name.");
      const r = await aapi("iconcat", { op: c ? "rename" : "add", id: c ? c.id : undefined, name });
      if (r.error) return err(r.error);
      libApply(r); toast(c ? "Renamed." : `Added ${name}. Tap ＋ in it to add icons.`); back();
    } }];
    if (c) btns.push({ label: "Delete", cls: "danger", act: async () => {
      if (!confirm(`Delete ${c.name}${n ? ` and its ${n} icon${n === 1 ? "" : "s"}` : ""} for everyone?`)) return;
      const r = await aapi("iconcat", { op: "delete", id: c.id });
      if (r.error) return err(r.error);
      libApply(r); toast(`Deleted ${c.name}.`); back();
    } });
    btns.push({ label: "Cancel", cls: "ghost", act: back });
    openModal(c ? `Edit ${c.name}` : "New category", `<label class="field"><span>Name</span><input id="lcName" type="text" maxlength="30" placeholder="Like: Gaming" value="${esc(c ? c.name : "")}" /></label>
      ${c ? `<p class="muted small">${n} icon${n === 1 ? "" : "s"} in it. Deleting it deletes them too.</p>` : ""}<p class="wiz-err hidden" id="lcErr"></p>`, btns);
    setTimeout(() => $("lcName") && $("lcName").focus(), 50);
  }
  // Profile pictures. People carry a version number (av); the pictures are fetched once and kept on this phone.
  const KEY_AV = "timebank-avatars";
  const AV = read(KEY_AV) || {};
  const AV_COLORS = ["#2563eb", "#7c3aed", "#db2777", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#475569", "#111827"];
  const AV_EMOJI = ["😀", "😎", "🥳", "😴", "🤠", "👑", "🐶", "🐱", "🐻", "🐼", "🦊", "🐸", "🐢", "🦄", "🐝", "🦋", "🌸", "🌻", "🌙", "⭐", "🔥", "⚡", "🌈", "🍕", "🍩", "☕", "🎮", "🎧", "🏀", "⚽", "🚗", "💪", "💜", "💙", "🖤", "⏰", "🏠", "🏡", "💼", "🎉", "👨‍👩‍👧"];
  const avColor = (id) => AV_COLORS[[...String(id || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % (AV_COLORS.length - 1)];
  const avWant = new Set(); let avTimer = null;
  function avatarHtml(p, cls) {
    if (!p || !p.id) return "";
    const v = +p.av || 0, c = AV[p.id];
    if (v && (!c || c.av !== v)) avNeed(p.id);
    const pic = v && c ? c.img : null;
    const grp = /^g:/.test(p.id);
    const attrs = `class="av ${cls || ""}${grp && !pic ? " grp" : ""}" data-av="${esc(p.id)}" data-avv="${v}" data-avn="${esc(p.username || "")}" data-avc="${esc(cls || "")}" aria-hidden="true"`;
    if (pic && /^data:image\//.test(pic)) return `<span ${attrs}><img src="${esc(pic)}" alt="" /></span>`;
    const e = pic && /^e:([^:]+):(#[0-9a-f]{6})$/.exec(pic);
    if (e) return `<span ${attrs} style="background:${e[2]}"><span class="av-e">${esc(e[1])}</span></span>`;
    if (grp) return `<span ${attrs}><span class="av-e">👥</span></span>`;
    const letter = String(p.username || p.id).replace(/^[@#]/, "").charAt(0).toUpperCase();
    return `<span ${attrs} style="background:${avColor(p.id)}"><span class="av-l">${esc(letter)}</span></span>`;
  }
  function avNeed(id) {
    avWant.add(id);
    clearTimeout(avTimer);
    avTimer = setTimeout(async () => {
      const ids = [...avWant].slice(0, 50); ids.forEach((x) => avWant.delete(x));
      const r = await mapi("avatars", { ids });
      if (!r || !r.ok) return;
      Object.keys(r.avatars).forEach((id) => { if (r.avatars[id].av) AV[id] = r.avatars[id]; else delete AV[id]; });
      write(KEY_AV, AV);
      avPaint(ids);
    }, 60);
  }
  // Redraw the pictures already on screen for these people.
  function avPaint(ids) {
    ids.forEach((id) => qsa(`[data-av="${id}"]`).forEach((el) => {
      const c = AV[id];
      el.outerHTML = avatarHtml({ id, username: el.dataset.avn, av: c ? c.av : +el.dataset.avv || 0 }, el.dataset.avc);
    }));
  }
  // A group's picture uses the same pictures, under "g:" + the group's ID.
  const groupAv = (g, cls) => (g ? avatarHtml({ id: "g:" + g.id, username: g.name, av: g.av || 0 }, cls) : "");
  // Your picture, a group's (pass the group), or, for the Admin, someone else's (pass them as `who`).
  function avatarModal(grp, who) {
    const me = grp ? { id: "g:" + grp.id, username: grp.name, av: grp.av || 0 } : who || U.msgMe || {};
    let pick = AV[me.id] && me.av ? AV[me.id].img : "", emo = grp ? "🏠" : "😎", col = AV_COLORS[0];
    const m = /^e:([^:]+):(#[0-9a-f]{6})$/.exec(pick || ""); if (m) { emo = m[1]; col = m[2]; }
    const save = (img) => (grp ? groupPicSave(grp, img) : who ? adminPicSave(who, img) : avSave(img));
    const prev = () => { const el = $("avPrev"); if (!el) return; AV.__prev = { av: 1, img: pick }; el.innerHTML = pick ? avatarHtml({ id: "__prev", username: me.username || me.id, av: 1 }, "xl") : avatarHtml(Object.assign({}, me, { av: 0 }), "xl"); };
    openModal(grp ? `Picture for ${grp.name}` : who ? `Picture for ${who.username || "#" + who.id}` : "Your picture", `<div class="av-modal">
        <div class="av-top"><span id="avPrev"></span><div class="muted small">${grp ? "Everyone in the group sees it in their chats. Anyone in the group can change it." : who ? "You're changing their profile picture as the Admin. Everyone sees it next to their name." : "People see it next to your messages, in their chats and when you share bills."}</div></div>
        <div class="btn-row"><label class="btn small">📷 Choose a photo<input type="file" accept="image/*" id="avFile" hidden /></label>${me.av ? '<button type="button" class="btn ghost small" id="avRemove">Remove picture</button>' : ""}</div>
        <div class="bi-g">Or an emoji</div><div class="av-emojis">${AV_EMOJI.map((e) => `<button type="button" data-ave="${e}">${e}</button>`).join("")}</div>
        <div class="av-colors">${AV_COLORS.map((c) => `<button type="button" data-avc2="${c}" style="background:${c}" aria-label="Color"></button>`).join("")}</div>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => { delete AV.__prev; closeModal(); } }, { label: "Save", act: () => save(pick || null) }]);
    prev();
    $("modalBody").onclick = (e) => {
      const a = e.target.closest("[data-ave]"), c = e.target.closest("[data-avc2]");
      if (a) { emo = a.dataset.ave; pick = `e:${emo}:${col}`; prev(); }
      if (c) { col = c.dataset.avc2; pick = `e:${emo}:${col}`; prev(); }
      if (e.target.closest("#avRemove")) save(null);
    };
    $("avFile").onchange = async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { pick = await shrinkImage(f, 160, MAX_AV, "cover"); prev(); } catch (er) { toast(er.message); } };
  }
  async function groupPicSave(g, img) {
    delete AV.__prev;
    const r = await mapi("gupdate", { group: g.id, picture: img });
    if (r.error) { toast(r.error); return; }
    const id = "g:" + g.id, av = (r.group && r.group.av) || 0;
    if (av) AV[id] = { av, img }; else delete AV[id];
    write(KEY_AV, AV); closeModal();
    if (msgWith && msgWith.g && msgWith.id === g.id) { msgWith = Object.assign({ g: true }, r.group, { people: msgWith.people }); if (msgView === "ginfo") msgGroupInfo(); }
    avPaint([id]);
    toast(img ? "Group picture saved. 📸" : "Group picture removed.");
  }
  // The Admin sets or removes someone else's picture.
  async function adminPicSave(who, img) {
    delete AV.__prev;
    const r = await aapi("avatar", { id: who.id, set: img });
    if (r.error) { toast(r.error); return; }
    if (r.av) AV[who.id] = { av: r.av, img }; else delete AV[who.id];
    write(KEY_AV, AV); closeModal();
    avPaint([who.id]);
    toast(img ? `Saved ${who.username || "#" + who.id}'s picture. 📸` : "Picture removed.");
    renderAdminPanel(true);
  }
  async function avSave(img) {
    delete AV.__prev;
    const r = await mapi("avatar", { set: img });
    if (r.error) { toast(r.error); return; }
    U.msgMe = Object.assign({}, U.msgMe, { av: r.me.av || 0 });
    if (r.me.av) AV[r.me.id] = { av: r.me.av, img }; else delete AV[r.me.id];
    write(KEY_AV, AV); save(); closeModal();
    avPaint([r.me.id]);
    if ($("avChange")) $("avChange").textContent = r.me.av ? "Change picture" : "📷 Add a picture";
    toast(img ? "Picture saved. 📸" : "Picture removed.");
  }
  // The icon for a bill in a message: your own bill with that name if you have one, else the icon it was sent with, else from its name.
  function msgBillLook(bill) {
    const nm = String(bill.name || "").trim().toLowerCase();
    const mine = (S.bills || []).find((x) => String(x.name || "").trim().toLowerCase() === nm);
    return mine || { name: bill.name, icon: bill.icon };
  }
  /* ---------- bills you pause, pay only some months, or have no set date ---------- */
  const dayShort = (dn) => T.fmtDate(dn, { noWeekday: true, year: T.parts(dn).y !== T.parts(today()).y });
  // The pause that's on today ({ from, to } as day numbers; to is null until you turn it back on), or null.
  const pausedNow = (b) => { const p = T.billPause(b, today()); return p && p.from <= today() ? p : null; };
  const pauseWords = (p) => (p.from > today() ? `Pauses ${dayShort(p.from)}${p.to != null ? ` through ${dayShort(p.to)}` : ""}`
    : `Paused${p.to != null ? ` through ${dayShort(p.to)}` : " until you turn it back on"}`);
  const pauseHtml = (p) => `${ico("pause", "pz-ic")} ${esc(pauseWords(p))}`;
  // A cancelled bill counts down to the day it expires: "Expires in 5 days", "Expires today", "Expired 5 days ago".
  const expLeft = (b) => T.billExpiry(b, today());
  const expGone = (b) => { const n = expLeft(b); return n != null && n < 0; };
  const expWords = (b) => {
    const n = expLeft(b);
    if (n == null) return "";
    if (n < 0) return `Expired ${-n === 1 ? "1 day" : `${-n} days`} ago`;
    return n === 0 ? "Expires today" : n === 1 ? "Expires tomorrow" : `Expires in ${n} days`;
  };
  const expHtml = (b) => `${ico("hourglass", "ex-ic")}${esc(expWords(b))}`;
  // The day a bill you cancel expires unless you pick another: the day before the next payment you haven't made
  // (what you already paid for runs out then), the end of this month for bills with no set date, or today.
  const expDefault = (b) => {
    const t = today();
    if (T.billNoDate(b)) { const p = T.parts(t); return T.fromYMD(p.y, p.m, T.daysInMonth(p.y, p.m)); }
    const nx = b.freq === "check" ? T.billNext(b, t + 1, S) : T.billStatus(b, S, t).next;
    return nx != null && nx - 1 > t ? nx - 1 : t;
  };
  // What's still due before it expires: "2 more payments before then, the last on Jan 1."
  function expNote(b) {
    const ex = T.billExpires(b), t = today(), mon = (dn) => T.MONTHS_LONG[T.parts(dn).m - 1];
    if (ex == null) return "";
    const head = `${esc(expWords(b))} (${esc(dayShort(ex))}).`, again = "Paying it again? Mark it paid in Your bills and it starts again that day";
    if (ex < t) return `${head} Nothing is due after that. ${again}, or turn this off.`;
    if (T.billNoDate(b)) return `${head} It still counts for ${esc(mon(ex))}, then it's done. ${again}. To just mark a month paid, use Monthly bills.`;
    const left = [];
    let d = b.freq === "check" ? T.billNext(b, t, S) : T.billStatus(b, S, t).next;
    for (let i = 0; d != null && d <= ex && i < 120; i++) { left.push(d); d = T.billNext(b, d + 1, S); }
    if (!left.length) return `${head} No more payments are due before then. ${again}.`;
    return `${head} ${left.length === 1 ? `1 more payment before then: <b>${esc(dayShort(left[0]))}</b>` : `${left.length} more payments before then, the last on <b>${esc(dayShort(left[left.length - 1]))}</b>`} (mark ${left.length === 1 ? "it" : "them"} paid on Monthly bills). ${again}.`;
  }
  function billPauseModal(b) {
    const t = today(), pz = T.billPause(b, t);
    const from = T.dstr(pz ? pz.from : t), to = pz && pz.to != null ? T.dstr(pz.to) : "";
    openModal(`Pause ${b.name || "this bill"}`, `<div class="pz-sheet">
      <p class="muted small">While it's paused it isn't due: it's left out of your monthly bills, Today and reminders.${b.shared ? " It's paused for everyone it's shared with." : ""}</p>
      <label class="pz-f"><span>Pause from</span><input type="date" id="pzFrom" value="${from}" /></label>
      <label class="pz-f"><span>Through <span class="muted small">(optional)</span></span><input type="date" id="pzTo" value="${to}" /></label>
      <p class="muted small">Leave “Through” empty to keep it paused until you turn it back on.</p>
      <p class="late small pz-err" id="pzErr" role="alert"></p></div>`,
    [{ label: pz ? "Save" : "Pause it", act: () => {
      const f = $("pzFrom").value, u = $("pzTo").value, err = (m) => { $("pzErr").textContent = m; };
      if (!f || T.dnum(f) == null) return err("Pick the day the pause starts.");
      if (u && (T.dnum(u) == null || u < f)) return err("“Through” has to be on or after the day it starts.");
      if (u && T.dnum(u) < t) return err("That pause would already be over. Pick a “Through” day that's today or later, or leave it empty.");
      closeModal(); setPause(b, f, u || null);
    } }].concat(pz ? [{ label: pz.from > t ? "Cancel pause" : "Turn back on", cls: "ghost", act: () => { closeModal(); resumeBill(b); } }] : [], [{ label: "Cancel", cls: "ghost", act: closeModal }]));
  }
  // Pauses that already ended stay (they explain the months it wasn't paid); the one on now or coming up is replaced.
  function setPause(b, from, to) {
    const t = today();
    const keep = T.billPauses(b).filter((p) => p.to && T.dnum(p.to) < t && p.to < from);
    b.pauses = keep.concat([to ? { from, to } : { from }]).slice(-24);
    const p = T.billPause(b, t);
    const nm = b.name || "The bill";
    billPauseDone(b, !p ? `${nm} is paused.` : p.from > t ? `${nm} pauses ${dayShort(p.from)}${p.to != null ? ` through ${dayShort(p.to)}` : ""}.` : `${nm} is paused${p.to != null ? ` through ${dayShort(p.to)}` : " until you turn it back on"}.`);
  }
  // Turn it back on: a pause that's on ends yesterday (so it's due again from today); one that hadn't started is dropped.
  function resumeBill(b) {
    const t = today();
    b.pauses = T.billPauses(b).map((p) => {
      const f = T.dnum(p.from), u = p.to ? T.dnum(p.to) : null;
      if (u != null && u < t) return p;
      if (f >= t) return null;
      return { from: p.from, to: T.dstr(t - 1) };
    }).filter(Boolean);
    billPauseDone(b, `${b.name || "The bill"} is back on.`);
  }
  function billPauseDone(b, msg) {
    if (!b.pauses || !b.pauses.length) delete b.pauses;
    b.updated = Date.now();
    changed();
    if (b.shared) sbQueue(0);
    toast(msg);
  }
  // A month chip in the editor: tap to skip that month (a 10-month plan skips 2). At least one month stays on.
  function billMonthTap(el) {
    const row = el.closest(".bill-edit"), b = row && (S.bills || []).find((x) => x.id === row.dataset.id); if (!b) return;
    const m = +el.dataset.mo, cur = T.billMonths(b) || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const next = cur.indexOf(m) >= 0 ? cur.filter((x) => x !== m) : cur.concat([m]).sort((a, c) => a - c);
    if (!next.length) { toast("A bill needs at least one month. To stop it for a while, pause it instead."); return; }
    if (next.length === 12) delete b.months; else b.months = next;
    b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
    const again = qs(`#billsList .bill-edit.open [data-mo="${m}"]`); if (again) again.focus();
  }

  /* ---------- Your bills: filter and sort (saved on this phone) ----------
     In a group a bill matches any choice ("Paid" or "Past due"); it has to match every group used ("Shared" and "Not paid").
     Borrowed Funds aren't bills: picking it keeps the Borrowed Funds card on screen, and with only it picked the bills step aside. */
  const BV_SHOW = [["soon", "Due soon"], ["unpaid", "Not paid"], ["paid", "Paid"], ["late", "Past due"]];
  const BV_TYPE = [["autopay", "Autopay"], ["shared", "Shared"], ["ious", "Borrowed Funds"], ["paused", "Paused"], ["nodate", "No set date"], ["noamt", "No amount"], ["balance", "Paying off"], ["cancelled", "Cancelled"]];
  // 12.09: one "Due date" sort, soonest first (it was two: by day of the month, and "Due next"; a saved "next" reads as it).
  const BV_SORT = [["day", "Due date"], ["name", "Name (A–Z)"], ["amtHi", "Amount: high to low"], ["amtLo", "Amount: low to high"], ["new", "Newest first"]];
  const BV_YEARLY = [["mix", "Mixed in"], ["top", "On top"], ["bottom", "At the bottom"]];
  const bvSorts = () => (S.yearlyCost ? BV_SORT.concat([["yrHi", "Cost a year: high to low"]]) : BV_SORT);
  function billsView() {
    const v = U.billsView && typeof U.billsView === "object" ? U.billsView : {};
    const pick = (a, ok) => (Array.isArray(a) ? a.filter((x, i) => ok(x) && a.indexOf(x) === i) : []);
    const has = (list) => (x) => list.some((o) => o[0] === x);
    return { show: pick(v.show, has(BV_SHOW)), type: pick(v.type, has(BV_TYPE)), freq: pick(v.freq, (x) => T.BILL_FREQS.indexOf(x) >= 0),
      cat: pick(v.cat, (x) => T.SPEND_CATS.some((c) => c.k === x)), sort: has(bvSorts())(v.sort) ? v.sort : "day", yearly: has(BV_YEARLY)(v.yearly) ? v.yearly : "mix" };
  }
  const bvCount = (v) => v.show.length + v.type.length + v.freq.length + v.cat.length;
  const bvSave = (v) => { U.billsView = v; write(KEY_U, U); billHold.ids.clear(); };
  // A bill you just swiped or tapped (paid, unpaid, restart) keeps its place in Your bills until you leave Bills or
  // change the sort, even when that changes its due day, so a quick second swipe (undo) lands on the same bill.
  const billHold = { ids: new Set(), order: [], at: 0 };
  const holdBill = (id) => { if (id) { billHold.ids.add(String(id).split("@")[0]); billHold.at = Date.now(); } };
  function holdOrder(list) {
    const prev = billHold.order;
    if (billHold.ids.size && Date.now() - billHold.at > REVIVE_MS) billHold.ids.clear();
    let out = list;
    const held = billHold.ids.size ? list.filter((b) => billHold.ids.has(b.id) && prev.indexOf(b.id) >= 0) : [];
    if (held.length) {
      out = list.filter((b) => held.indexOf(b) < 0);
      held.map((b) => [b, prev.indexOf(b.id)]).sort((x, y) => x[1] - y[1]).forEach(([b, i]) => out.splice(Math.min(i, out.length), 0, b));
    }
    billHold.order = out.map((b) => b.id);
    return out;
  }
  const billReal = (b) => !!(String(b.name || "").trim() || +b.amount > 0);
  // 12.18: pinned bills come first in Your bills and on Simple mode's Bills page. Pins are yours alone
  // (S.billPins), even on a shared bill.
  function billPinned(b) { return !!b && (S.billPins || []).indexOf(b.id) >= 0; }
  function setPin(id, on) { const l = (S.billPins || []).filter((x) => x !== id && (S.bills || []).some((b) => b.id === x)); if (on) l.push(id); S.billPins = l; }
  // The bills Your bills shows, filtered and in order. The one being edited always stays.
  function billsShown() {
    const v = billsView(), t = today(), n = bvCount(v), all = S.bills || [];
    const p = T.parts(t), mEnd = T.fromYMD(p.y, p.m, T.daysInMonth(p.y, p.m));
    const facts = new Map();
    const fact = (b) => {
      if (facts.has(b)) return facts.get(b);
      const st = T.billStatus(b, S, t), fq = b.freq || "month";
      const next = st.overdue != null ? st.overdue : st.undated ? (st.nextRef ? mEnd : fq === "month" && !st.off ? mEnd + 31 : null) : st.next != null ? st.next : T.billNext(b, t, S);
      let ckPaid = false;
      if (fq === "check" && next != null) { const q = T.parts(next); ckPaid = (((S.billsPaid || {})[`${q.y}-${String(q.m).padStart(2, "0")}`]) || []).indexOf(`${b.id}@${T.dstr(next)}`) >= 0; }
      const late = st.overdue != null, paid = st.state === "paid" || (fq === "check" && ckPaid);
      // Cancelled, with nothing left to pay before it expires: it sorts by the day it expires.
      const ex = T.billExpires(b), soonest = ex != null && ex >= t && (next == null || next > ex) ? ex : next;
      // Something still to pay by a day: past due, this month's no-date one, the next paycheck's, or the next unpaid due date.
      const dueBy = (lim) => late || (st.undated ? !!st.nextRef && mEnd <= lim : fq === "check" ? next != null && next <= lim && !ckPaid : st.next != null && st.next <= lim);
      const f = { next: soonest, late, paid, unpaid: !paid && dueBy(mEnd), soon: dueBy(t + 7), autopay: !!b.autopay && !T.billNoDate(b), shared: !!b.shared,
        paused: !!T.billPause(b, t), nodate: T.billNoDate(b), noamt: !(+b.amount > 0), balance: T.hasBalance(b), cancelled: T.billExpires(b) != null };
      facts.set(b, f);
      return f;
    };
    const kinds = v.type.filter((k) => k !== "ious");
    const any = (list, test) => !list.length || list.some(test);
    const match = (b) => { const f = fact(b); return any(v.show, (k) => f[k]) && any(kinds, (k) => f[k]) && any(v.freq, (k) => (b.freq || "month") === k) && any(v.cat, (k) => T.spendCat(b) === k); };
    const iousOnly = n === 1 && v.type[0] === "ious";
    const base = T.billOrder(all), idx = new Map(base.map((b, i) => [b, i]));
    const unnamed = (b) => !String(b.name || "").trim();
    const amt = (b) => (+b.amount > 0 ? +b.amount : null);
    const born = (b) => { const m = /^b([0-9a-z]{6,})$/.exec(String(b.id || "")), ms = m ? parseInt(m[1], 36) : 0; if (ms > 1.5e12 && ms < 4.1e12) return ms; const d = T.billAdded(b, S); return d != null ? d * 864e5 : 0; };
    const far = (x) => (x == null ? 1e9 : x);
    const yrs = new Map(), yr = (b) => { if (!yrs.has(b)) yrs.set(b, T.billYearly(b, S, today())); return yrs.get(b); };
    const cmp = {
      day: (a, c) => far(fact(a).next) - far(fact(c).next),
      name: (a, c) => String(a.name).trim().localeCompare(String(c.name).trim(), undefined, { sensitivity: "base", numeric: true }),
      amtHi: (a, c) => (amt(a) == null) - (amt(c) == null) || (amt(c) || 0) - (amt(a) || 0),
      amtLo: (a, c) => (amt(a) == null) - (amt(c) == null) || (amt(a) || 0) - (amt(c) || 0),
      new: (a, c) => born(c) - born(a),
      yrHi: (a, c) => (yr(a) == null) - (yr(c) == null) || (yr(c) || 0) - (yr(a) || 0),
    }[v.sort];
    let list = base.slice().sort((a, c) => unnamed(a) - unnamed(c) || billPinned(c) - billPinned(a) || cmp(a, c) || idx.get(a) - idx.get(c));
    if (v.yearly !== "mix") {
      const yr = (b) => !unnamed(b) && (b.freq || "month") === "year";
      const top = list.filter(yr), rest = list.filter((b) => !yr(b));
      list = v.yearly === "top" ? top.concat(rest) : rest.filter((b) => !unnamed(b)).concat(top, rest.filter(unnamed));
    }
    // Bills that expired go last, the one that expired most recently first. Unnamed new ones stay at the very end.
    const gone = (b) => !unnamed(b) && expGone(b);
    if (list.some(gone)) list = list.filter((b) => !gone(b) && !unnamed(b)).concat(list.filter(gone).sort((a, c) => T.billExpires(c) - T.billExpires(a)), list.filter(unnamed));
    const shown = list.filter((b) => b.id === billOpen || (!iousOnly && (!n || match(b))));
    return { v, n, list: shown, total: all.filter(billReal).length, count: shown.filter(billReal).length, iousOnly, paid: new Set(shown.filter((b) => billReal(b) && fact(b).paid).map((b) => b.id)) };
  }
  const bvCountLine = (bv) => (bv.iousOnly ? "Showing Borrowed Funds only (below)." : bv.n ? `Showing ${bv.count} of ${bv.total} bill${bv.total === 1 ? "" : "s"}${bv.v.type.indexOf("ious") >= 0 ? " and Borrowed Funds" : ""}.` : `Showing all ${bv.total} bill${bv.total === 1 ? "" : "s"}.`);
  function billsBarHtml(bv) {
    const v = bv.v, n = bv.n;
    const label = (list, k) => (list.find((o) => o[0] === k) || [k, k])[1];
    const chips = v.show.map((k) => ["show", k, label(BV_SHOW, k)]).concat(v.type.map((k) => ["type", k, label(BV_TYPE, k)]), v.freq.map((k) => ["freq", k, FREQ_LABEL[k]]), v.cat.map((k) => ["cat", k, catName(k)]));
    if (v.yearly !== "mix") chips.push(["yearly", "mix", `Yearly bills ${v.yearly === "top" ? "on top" : "at the bottom"}`]);
    return `<div class="bf-bar">
      <button type="button" class="bf-btn${n ? " on" : ""}" data-bf="open" aria-haspopup="dialog">${ico("filter")}<span>Filter</span>${n ? `<b class="bf-n"><span class="sr-only">, </span>${n}<span class="sr-only"> on</span></b>` : ""}</button>
      <label class="bf-sort${v.sort !== "day" ? " on" : ""}">${ico("sort")}<select data-bfsort aria-label="Sort bills by">${bvSorts().map(([k, l]) => `<option value="${k}"${v.sort === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
    </div>${chips.length ? `<div class="bf-chips">${chips.map(([g, k, l]) => `<button type="button" class="bf-chip" data-bfx="${g}:${esc(k)}" aria-label="Remove: ${esc(l)}">${esc(l)}<span aria-hidden="true">✕</span></button>`).join("")}${n ? `<button type="button" class="link-btn bf-clear" data-bf="clear">Clear filters</button>` : ""}</div>` : ""}${n ? `<p class="muted small bf-count">${esc(bvCountLine(bv))}</p>` : ""}`;
  }
  function billsFilterSheet() {
    const draw = () => {
      const v = billsView(), bills = (S.bills || []).filter(billReal);
      const freqs = T.BILL_FREQS.filter((k) => bills.some((b) => (b.freq || "month") === k) || v.freq.indexOf(k) >= 0);
      const cats = T.SPEND_CATS.map((c) => c.k).filter((k) => bills.some((b) => T.spendCat(b) === k) || v.cat.indexOf(k) >= 0);
      const types = BV_TYPE.filter(([k]) => k !== "ious" || sbOk() || (U.ious || []).length || v.type.indexOf(k) >= 0);
      const opt = (g, k, l) => { const on = v[g].indexOf(k) >= 0; return `<button type="button" class="bf-opt${on ? " on" : ""}" data-bft="${g}:${esc(k)}" aria-pressed="${on}">${esc(l)}</button>`; };
      const moreOn = v.type.length + v.cat.length + (v.yearly !== "mix" ? 1 : 0);
      const one = (g, list, l) => `<div class="bf-opts one" role="radiogroup" aria-label="${l}">${list.map(([k, x]) => `<button type="button" class="bf-opt${v[g] === k ? " on" : ""}" data-bfr="${g}:${k}" role="radio" aria-checked="${v[g] === k}">${esc(x)}</button>`).join("")}</div>`;
      return `<p class="muted small">Pick as many as you like. A bill shows when it matches one of your picks in each group.</p>
        <h3 class="bf-h">Show</h3><div class="bf-opts">${BV_SHOW.map(([k, l]) => opt("show", k, l)).join("")}</div>
        ${freqs.length > 1 ? `<h3 class="bf-h">How often</h3><div class="bf-opts">${freqs.map((k) => opt("freq", k, FREQ_LABEL[k])).join("")}</div>` : ""}
        <h3 class="bf-h">Sort by</h3>${one("sort", bvSorts(), "Sort by")}
        <details class="sub-fold bf-more"${moreOn ? " open" : ""}><summary>More filters${moreOn ? ` (${moreOn} on)` : ""}</summary>
          <h3 class="bf-h">Kind</h3><div class="bf-opts">${types.map(([k, l]) => opt("type", k, l)).join("")}</div>
          ${cats.length > 1 ? `<h3 class="bf-h">Category</h3><div class="bf-opts">${cats.map((k) => opt("cat", k, catName(k))).join("")}</div>` : ""}
          <h3 class="bf-h">Yearly bills</h3>${one("yearly", BV_YEARLY, "Yearly bills")}
        </details>
        <p class="bf-live" aria-live="polite"></p>`;
    };
    const live = () => { const el = qs("#bfSheet .bf-live"); if (el) el.textContent = bvCountLine(billsShown()); };
    openModal("Filter & sort", `<div class="bf-sheet" id="bfSheet">${draw()}</div>`, [{ label: "Done", act: closeModal },
      { label: "Reset", cls: "ghost", act: () => { bvSave({}); renderBillsList(); const sh = $("bfSheet"); if (sh) { sh.innerHTML = draw(); live(); } } }]);
    live();
    $("bfSheet").addEventListener("click", (e) => {
      const tg = e.target.closest("[data-bft],[data-bfr]"); if (!tg) return;
      const v = billsView();
      if (tg.dataset.bft) {
        const [g, k] = tg.dataset.bft.split(":"), on = v[g].indexOf(k) < 0;
        v[g] = on ? v[g].concat([k]) : v[g].filter((x) => x !== k);
        tg.classList.toggle("on", on); tg.setAttribute("aria-pressed", on);
      } else {
        const [g, k] = tg.dataset.bfr.split(":"); v[g] = k;
        qsa("[data-bfr]", tg.parentNode).forEach((x) => { const on = x === tg; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
      }
      bvSave(v); renderBillsList(); live();
    });
  }
  let billOpen = null;
  const beOpts = new Set(); // bills whose "More options" are open
  const billExp = new Set(); // bills shown expanded in Your bills (this visit only) // the one bill whose editor is open; the rest show as "Name ($) · due"
  // Close the open editor: a bill left with no name and no amount is dropped.
  // Done (or opening another bill, or leaving the bills list): the editing is over. That's when the note history
  // gets the version from before, and when a shared bill's changes go to everyone, all at once.
  function closeBillEditor() {
    const b = (S.bills || []).find((x) => x.id === billOpen);
    billOpen = null;
    if (b) { noteDone(b); priceLog(b); }
    if (b && !String(b.name || "").trim() && (b.amount === "" || b.amount == null) && !b.notes) { S.bills = S.bills.filter((x) => x !== b); changed(); }
    else if (b && !String(b.name || "").trim()) { b.name = "Bill"; changed(); }
    if (b) save(); // writes down what changed while it was open
    if (b && b.shared) sbQueue(0);
  }
  // 12.11: a new price, once you're done editing. What it cost before goes in its price history ("up $2.00 since Jun 3").
  function priceLog(b) {
    const a = histShadow && histShadow.bills[b.id];
    if (a && a.amount != null && b.amount !== "" && b.amount != null) T.priceChanged(b, a.amount, +b.amount, today());
  }
  // A payment plan's line in the editor: "3 of 6 paid · $120.00 left · last one May 15, 2027".
  function planNote(b) {
    if (!(+b.amount > 0)) return "Put the amount of each payment at the top.";
    const p = T.billPlan(b, S, today());
    if (!p) return "";
    if (p.done) return `🎉 All ${p.n} payments made.`;
    return `${p.made} of ${p.n} paid · <b>${M(p.left)}</b> left${p.last != null ? ` · last one <b>${esc(T.fmtDate(p.last, { noWeekday: true, year: true }))}</b>` : ""}`;
  }
  // 12.11: done with a free trial. Keep it: it's a regular bill from the day it starts charging. Cancel it: it expires
  // the day before (and isn't due), like any cancelled bill.
  function trialDecide(b, keep) {
    const tr = T.billTrial(b);
    if (tr == null) return;
    const nm = b.name || "the bill";
    const go = () => {
      if (keep) b.trialKept = true; else b.expires = T.dstr(tr - 1);
      b.updated = Date.now();
      changed(); renderBillsList(); renderBills();
      if (b.shared) sbQueue(0);
      toast(keep ? `Keeping ${nm}: it's a regular bill from ${fmtD(T.billNext(b, tr, S) || tr)}.` : `Trial cancelled. Cancel it with ${nm} too, before ${fmtD(tr)}.`);
    };
    if (keep) { go(); return; }
    openModal(`Cancel the ${nm} trial?`, `<p>It ends ${esc(fmtD(tr - 1))} and won't come due${b.shared ? " for anyone it's shared with" : ""}.</p><p class="muted small">This only changes Timely. Cancel it with ${esc(nm)} too, so you aren't charged.</p>`,
      [{ label: "Keep the trial", cls: "ghost", act: closeModal }, { label: "Cancel trial", cls: "danger", act: () => { closeModal(); go(); } }]);
  }
  // 12.13: the first month a new split counts for: this month's bill, unless it's paid already (then next month's).
  function splitFromFor(b) {
    const t = today(), p = T.parts(t), key = `${p.y}-${String(p.m).padStart(2, "0")}`;
    const paidNow = ((S.billsPaid || {})[key] || []).some((pk) => pk === b.id || pk.indexOf(b.id + "@") === 0);
    if (!paidNow) return key;
    const n = T.parts(T.addMonths(t, 1));
    return `${n.y}-${String(n.m).padStart(2, "0")}`;
  }
  function splitNote(b) {
    const sp = T.billSplit(b);
    if (!sp) return "";
    const ppl = sbPeople(b), me = (U.msgMe || {}).id, amt = Math.round((+b.amount || 0) * 100) / 100, bits = [];
    if (sp.how === "set" && amt > 0) {
      const d = Math.round((ppl.reduce((t, p) => t + (+(sp.parts || {})[p.id] || 0), 0) - amt) * 100) / 100;
      bits.push(Math.abs(d) < 0.005 ? `Adds up to the ${M(amt)} bill.` : `<span class="late">That's ${d < 0 ? `${M(-d)} short of` : `${M(d)} more than`} the ${M(amt)} bill.</span>`);
    }
    const payer = ppl.find((p) => p.id === sp.payer);
    bits.push(payer ? (payer.id === me ? "You pay the bill, and the others pay you back." : `${esc(msgName(payer))} pays the bill, and the others pay them back.`) : "It's paid once everyone's part is.");
    if (sp.from) {
      const [y, m] = sp.from.split("-").map(Number), cur = T.parts(today());
      bits.push(y === cur.y && m === cur.m ? "Starts with this month's bill." : `Starts with the ${T.MONTHS_LONG[m - 1]}${y !== cur.y ? " " + y : ""} bill.`);
    }
    return bits.join(" ");
  }
  // 12.13: a split bill's parts for one due date: what each person's part is, and whose part is paid.
  function splitAtRef(b, ref) {
    const sp = T.billSplit(b), me = (U.msgMe || {}).id, ppl = sbPeople(b);
    if (!sp || !ref || !me || !b.shared || ppl.length < 2) return null;
    const t = ref.key + "|" + ref.payKey.slice(b.id.length);
    if (!T.splitOn(sp, t)) return null;
    const ids = ppl.map((p) => p.id), shares = T.splitShares(sp, ids, T.billAmountAt(b, t)), m = (U.sbMarks || {})[b.shared.id] || { w: {}, p: {} };
    const whole = t in m.w ? m.w[t] : null, paid = {};
    ids.forEach((id) => { paid[id] = (t + "|" + id) in m.p || (whole != null && id === whole); });
    return { sp, t, ids, ppl, shares, me, mine: shares[me] || 0, payer: sp.payer, whole, paid, iPay: sp.payer === me };
  }
  function renderBillsList() {
    const M = MB, t = today();
    // 12.18: a bill you can only look at opens as its details, not the editor.
    if (billOpen) { const ob = (S.bills || []).find((x) => x.id === billOpen); if (ob && lookOnly(ob)) { billOpen = null; billExp.add(ob.id); } }
    if ($("billsHelp")) $("billsHelp").classList.toggle("hidden", (S.bills || []).length >= 3);
    const days = (sel) => Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${+sel === i + 1 ? " selected" : ""}>${ordN(i + 1)}</option>`).join("");
    const when = (b) => {
      const fq = b.freq || "month";
      if (T.billNoDate(b)) return `<span class="muted small be-nd">${fq === "once" ? "Whenever it comes up" : "Any day of the month"}</span>`;
      if (fq === "month") return `<select data-f="due" aria-label="Day it's due">${days(b.due || 1)}</select>`;
      if (fq === "twice") return `<select data-f="due" aria-label="First day">${days(b.due || 1)}</select><select data-f="due2" aria-label="Second day">${days(b.due2 || 15)}</select>`;
      if (fq === "check") return `<span class="muted small">Paid from each paycheck</span>`;
      return `<input type="date" data-f="start" value="${esc(billStartFor(b))}" aria-label="${fq === "once" ? "Date" : "Next due date"}" />`;
    };
    const sum = (b) => {
      const fq = b.freq || "month", nd = T.billNoDate(b);
      let w;
      if (nd) w = fq === "once" ? "One time · no set date" : "Monthly · no set date";
      else if (fq === "month") w = `Due the ${ordN(+b.due || 1)}`;
      else if (fq === "twice") w = `Due the ${ordN(+b.due || 1)} & ${ordN(+b.due2 || 15)}`;
      else if (fq === "check") w = "Every paycheck";
      else { const n = T.billNext(Object.assign({}, b, { start: billStartFor(b) }), t, S); w = `${fq === "once" ? "Due" : "Next"} ${n != null ? fmtD(n) : "—"} · ${fq === "custom" ? T.everyWords(b) : (FREQ_LABEL[fq] || fq).toLowerCase()}`; }
      const ms = T.billMonths(b);
      if (ms) w += ` · ${T.monthWords(ms)}`;
      return w + (b.autopay && !nd ? " · autopay" : "");
    };
    // Which paycheck pays the next one, from the same plan as the monthly bills below ("Dec 19 check"),
    // or "now" when its paycheck already came (pay it from the money you have).
    const plans = new Map();
    const planFor = (key) => {
      if (!plans.has(key)) { const [y, m] = key.split("-").map(Number); let r = null; try { r = T.billsMonth(y, m, S, DAYS, today(), U.anytime || {}); } catch (_) { r = null; } plans.set(key, r); }
      return plans.get(key);
    };
    const coverOf = (b) => {
      if (!(+S.pay.base > 0) || b.freq === "check" || !(b.name || +b.amount)) return null;
      const st = T.billStatus(b, S, today()), ref = st.overdueRef || st.nextRef, due = st.overdueRef ? st.overdue : st.next;
      if (!ref || due == null || due - today() > 45) return null;
      const r = planFor(ref.key); if (!r) return null;
      const g = r.groups.find((x) => x.bills.some((y) => y.payKey === ref.payKey));
      if (!g || g.payDn < today()) return { now: true };
      return { payDn: g.payDn };
    };
    // "Last paid Dec 17 · Next bill Jan 1" (or a warning when this month's is past due and not ticked).
    const monthOf = (key) => T.MONTHS_LONG[+key.slice(5, 7) - 1];
    // 12.13: a split bill's parts for one of its paid marks (ref: { key, payKey }): { sp, t, ids, shares, me, mine,
    // payer (who pays the bill itself), whole (who marked the whole bill paid), paid: id -> part paid }.
    const splitAt = splitAtRef;
    const splitWho = (x, id) => (id === x.me ? "you" : msgName(x.ppl.find((p) => p.id === id) || { id }));
    // Who still owes the one who paid the whole bill: [{ id, amt }].
    const splitOwing = (x) => (x.whole ? x.ids.filter((id) => id !== x.whole && x.shares[id] > 0 && !x.paid[id]).map((id) => ({ id, amt: x.shares[id] })) : []);
    const paidLine = (b) => {
      if (!b.name && (b.amount === "" || b.amount == null)) return "";
      const st = T.billStatus(b, S, t);
      const bits = [];
      if (st.overdue != null) bits.push(`<span class="late">⚠️ ${esc(fmtD(st.overdue))} bill not paid yet</span>`);
      else if (st.last != null) {
        const by = st.lastRef && (S.billsPaidBy || {})[`${st.lastRef.key}|${st.lastRef.payKey}`];
        const which = st.undated ? (b.freq === "once" ? "" : ` <span class="muted">(for ${esc(monthOf(st.lastKey))})</span>`)
          : st.lastDue != null && st.lastDue !== st.last ? ` <span class="muted">(the ${esc(fmtD(st.lastDue))} ${b.freq === "check" ? "paycheck" : "bill"})</span>` : "";
        bits.push(`✅ Last paid <b>${esc(fmtD(st.last))}</b>${by ? ` by <b>${esc(by)}</b>` : ""}${which}`);
      }
      const ppi = st.state !== "paid" && hasPart(b) ? partInfo(b) : null;
      if (ppi && ppi.part > 0) bits.push(`💵 <b>${esc(M(ppi.part))}</b> paid so far · <b>${esc(M(ppi.left))}</b> left`); // 12.18
      if (st.undated && st.nextRef) bits.push(b.freq === "once" ? "Not paid yet" : `Not paid yet for ${esc(monthOf(st.nextRef.key))}`);
      else if (st.undated && st.off) bits.push(`Nothing due in ${esc(T.MONTHS_LONG[T.parts(t).m - 1])}`);
      const bx = T.billBalance(b, S, t);
      if (st.next != null && !(bx && bx.done)) bits.push(`Next ${bx ? "payment" : "bill"} <b>${esc(fmtD(st.next))}</b>`);
      const cv = coverOf(b);
      if (cv) bits.push(cv.now ? "Its paycheck already came: pay it from what you have" : `Paid from the <b>${esc(T.fmtDate(cv.payDn))}</b> paycheck`);
      return bits.join(" · ");
    };
    // The months it's paid in and its pause: "📅 Paid in Mar–Dec only (10 of 12 months) · Paused through Jan 5".
    const planLine = (b) => {
      const bits = [], ms = T.billMonths(b), pz = T.billPause(b, t);
      if (ms) bits.push(`📅 Paid in <b>${esc(T.monthWords(ms))}</b> only (${ms.length} of 12 months)`);
      if (pz) bits.push(pauseHtml(pz));
      const ex = T.billExpires(b);
      if (ex != null) bits.push(`<span class="exp${expGone(b) ? " gone" : ""}">${ico("hourglass", "ex-ic")}Cancelled · ${expGone(b) ? "expired" : "expires"} <b>${esc(dayShort(ex))}</b> (${esc(expWords(b).replace(/^Expire[sd] /, ""))})</span>`);
      return bits.join(" · ");
    };
    // A balance being paid down: "💳 $2,624.00 left · paid off Feb 15, 2028 (14 payments)".
    const balLine = (b) => {
      const x = T.billBalance(b, S, today());
      if (!x) return "";
      const lim = x.limit != null ? ` · ${M(x.available)} available of ${M(x.limit)}` : "";
      const p = x.type === "plan" ? T.billPlan(b, S, today()) : null;
      if (p) return p.done ? `🎉 <b>Paid off!</b> All ${p.n} payments made.` : `💳 <b>${p.made} of ${p.n}</b> paid · <b>${M(p.left)}</b> left${p.last != null ? ` · last one <b>${esc(T.fmtDate(p.last, { noWeekday: true, year: true }))}</b>` : ""}`;
      if (x.done) return `🎉 <b>Paid off!</b> ${M(x.start)} paid down.${lim}`;
      const n = x.schedule.length;
      if (x.type === "open") return `💳 <b>${M(x.left)}</b> balance · no set payoff date${lim}`;
      if (x.type === "rent") return x.left > 0 ? `🏠 <b>${M(x.left)}</b> past due` : `🏠 <b>Caught up on rent!</b> 🎉`;
      if (x.type === "end" && x.end != null) return `💳 <b>${M(x.left)}</b> left · last payment <b>${esc(T.fmtDate(x.end, { noWeekday: true, year: true }))}</b> (${n} payment${n === 1 ? "" : "s"})${x.short > 0.01 ? ` · <span class="late">⚠️ those payments leave ${M(x.short)} unpaid</span>` : ""}${lim}`;
      return `💳 <b>${M(x.left)}</b> left${x.payoffDn != null ? ` · paid off <b>${esc(T.fmtDate(x.payoffDn, { noWeekday: true, year: true }))}</b> (${n} payment${n === 1 ? "" : "s"})` : +b.amount > 0 ? ` · more than ${n} payments to go` : ""}${lim}`;
    };
    // 12.11: "Free trial until Mar 3, then $15.99", and "📈 Up $2.00 since Jun 3 (was $10.99)".
    const trialLine = (b) => {
      const tr = T.billTrial(b);
      if (tr == null || tr <= t || T.billExpires(b) != null) return "";
      if (b.trialKept) { const f = T.billNext(b, tr, S); return `${ico("gift", "mi-ic")} Keeping it after the free trial: the first charge is <b>${esc(dayShort(f != null ? f : tr))}</b>.`; }
      return `${ico("gift", "mi-ic")} <b>Free trial</b> until ${esc(dayShort(tr))}${+b.amount > 0 ? `, then ${M(+b.amount)}` : ""}. Keep it or cancel it before then.`;
    };
    // 12.13: "Split evenly: you $40.00 · Blake $40.00. You pay the bill." and, for this one, who's paid their part.
    const splitLine = (b) => {
      const st = T.billStatus(b, S, t), x = splitAt(b, st.state === "paid" ? st.lastRef : st.overdueRef || st.nextRef || st.lastRef);
      if (!x) return "";
      const parts = x.ids.map((id) => `${esc(splitWho(x, id))} <b>${M(x.shares[id])}</b>`).join(" · ");
      const pays = x.payer ? `${x.iPay ? "You pay" : `${esc(splitWho(x, x.payer))} pays`} the bill.` : "Everyone pays their own part.";
      const ref = st.state === "paid" ? st.lastRef : st.overdueRef || st.nextRef || st.lastRef, when = esc(paidLabel(b, ref.key, ref.payKey));
      const owing = splitOwing(x), each = x.ids.filter((id) => x.shares[id] > 0 && id !== x.payer);
      const now = x.whole && owing.length ? owing.map((o) => `${esc(splitWho(x, o.id))} ${o.id === x.me ? "owe" : "owes"} ${esc(splitWho(x, x.whole))} ${M(o.amt)}`).join(" · ")
        : each.length ? each.map((id) => `${esc(splitWho(x, id))}${x.paid[id] ? " ✅" : ": not yet"}`).join(" · ") : "";
      const nu = nudgeInfo(b, x, ref); // 12.18
      return `${ico("split", "mi-ic")} Split ${x.sp.how === "even" ? "evenly" : "by set amounts"}: ${parts}. ${pays}${now ? `<br><span class="muted">${when}: ${now}</span>` : ""}${nu ? `<br>${nudgeHtml(b, nu)}` : ""}`;
    };
    const priceLine = (b) => {
      const pc = T.billPriceChange(b, t);
      return pc ? `${pc.diff > 0 ? "📈 Up" : "📉 Down"} <b>${M(Math.abs(pc.diff))}</b> since ${esc(dayShort(pc.on))} (was ${M(pc.from)})` : "";
    };
    const trialBar = (b) => {
      const nm = esc(b.name || "the bill"), link = T.billLink(b.link);
      return `<div class="be-paybar">${link ? `<a class="be-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-paylink="${esc(b.id)}" aria-label="Go to ${esc(linkHost(link))} for ${nm}">🔗 ${esc(linkHost(link))} ↗</a>` : ""}<button type="button" class="be-pay" data-trkeep="${esc(b.id)}" aria-label="Keep ${nm} after the free trial">✓ Keep it</button><button type="button" class="be-unpay" data-trcancel="${esc(b.id)}" aria-label="Cancel the ${nm} free trial"><span class="un-x" aria-hidden="true">✕&#xFE0E;</span> Cancel trial</button></div>`;
    };
    // Mark paid / unpaid right here: the past-due one first, else the next one (paying early is fine).
    // A bill with no set date is marked for the month (a one-time one just once).
    const payBar = (b) => {
      if (b.freq === "check" || (!b.name && (b.amount === "" || b.amount == null))) return "";
      if (T.trialOn(b, t)) return trialBar(b);
      const st = T.billStatus(b, S, t), btns = [], nm = esc(b.name || "the bill"), rv = canRevive(b), rvd = revivedNow(b);
      const undo = (ref) => rvd && ref && rvd.key === ref.key && rvd.pk === ref.payKey;
      const undoBtn = (ref) => `<button type="button" class="be-unpay" data-mkunpaid="${esc(ref.key)}|${esc(ref.payKey)}" aria-label="Undo: cancel ${nm} again"><span class="un-x" aria-hidden="true">↩&#xFE0E;</span> Undo restart</button>`;
      if (rv) btns.push(`<button type="button" class="be-pay" data-revive="${esc(b.id)}" aria-label="Mark ${nm} paid today and start it again">✓ Mark paid &amp; restart</button>`);
      // Cancelled but already paid this month: start it again from the day it was paid.
      const cx = !rv && !rvd && (b.freq || "month") === "month" ? cxPaid(b) : null;
      if (cx) { const dd = `the ${ordN(T.parts(paidDay(cx)).d)}`; btns.push(`<button type="button" class="be-pay" data-restart="${esc(b.id)}" aria-label="Start ${nm} again, due ${dd} from now on">↻&#xFE0E; Restart, due ${dd}</button>`); }
      if (st.undated) {
        const mon = (key) => (b.freq === "once" ? "" : monthOf(key) + " ");
        if (st.nextRef && !rv) btns.push(`<button type="button" class="be-pay" data-mkpaid="${esc(st.nextRef.key)}|${esc(st.nextRef.payKey)}" aria-label="Mark ${nm} paid${b.freq === "once" ? "" : ` for ${esc(monthOf(st.nextRef.key))}`}">✓ Mark ${esc(mon(st.nextRef.key))}paid</button>`);
        if (undo(st.lastRef)) btns.push(undoBtn(st.lastRef));
        else if (st.lastRef) btns.push(`<button type="button" class="be-unpay" data-mkunpaid="${esc(st.lastRef.key)}|${esc(st.lastRef.payKey)}" aria-label="Mark ${nm} unpaid${b.freq === "once" ? "" : ` for ${esc(monthOf(st.lastRef.key))}`}"><span class="un-x" aria-hidden="true">✕&#xFE0E;</span> Mark ${esc(mon(st.lastRef.key))}unpaid</button>`);
      } else {
        const to = st.overdueRef || st.nextRef, due = st.overdueRef ? st.overdue : st.next;
        const bx = T.billBalance(b, S, t);
        if (to && !rv && !b.autopay && !(bx && bx.done) && (st.overdueRef || due - t <= 14)) btns.push(`<button type="button" class="be-pay" data-mkpaid="${esc(to.key)}|${esc(to.payKey)}" aria-label="Mark the ${esc(fmtD(due))} ${esc(b.name)} bill paid">✓ Mark ${esc(T.fmtDate(due, { noWeekday: true }))} paid</button>`);
        if (undo(st.lastRef)) btns.push(undoBtn(st.lastRef));
        else if (st.lastRef) btns.push(`<button type="button" class="be-unpay" data-mkunpaid="${esc(st.lastRef.key)}|${esc(st.lastRef.payKey)}" aria-label="Mark the ${esc(fmtD(st.lastDue))} ${esc(b.name)} bill unpaid"><span class="un-x" aria-hidden="true">✕&#xFE0E;</span> Mark ${esc(T.fmtDate(st.lastDue, { noWeekday: true }))} unpaid</button>`);
      }
      // 12.18: paid part of it ($50 of $120).
      if (!rv && !rvd && partRefOf(b)) btns.push(`<button type="button" class="be-unpay be-part" data-partbill="${esc(b.id)}" aria-label="Paid part of ${nm}">💵 Paid part…</button>`);
      const link = T.billLink(b.link);
      if (link) btns.unshift(`<a class="be-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-paylink="${esc(b.id)}" aria-label="Pay ${esc(b.name || "the bill")} at ${esc(linkHost(link))}">🔗 Pay at ${esc(linkHost(link))} ↗</a>`);
      return btns.length ? `<div class="be-paybar">${btns.join("")}</div>` : "";
    };
    const upd = (b) => b.shared ? `<span class="sb-tag">${ico("users", "mi-ic")} ${esc(sbWith(b))}</span> · updated ${esc(ago(b.shared.updated))} by ${esc(sbBy(b))}`
      : b.updated ? `Updated ${esc(ago(b.updated))}` : "";
    // Compact: icon, name, amount and one short line. Tap it for the rest (balance, paid, shared, the paid buttons).
    // The line is "Due the 12th · ✅ paid" (or unpaid, or past due), or for a cancelled or paused bill just
    // "Expires in 5 days", "Expired 5 days ago" or "Paused"; then the shared mark when it's shared. Edit is always there.
    const mEnd = T.fromYMD(T.parts(t).y, T.parts(t).m, T.daysInMonth(T.parts(t).y, T.parts(t).m));
    // The status line: due day, then paid / unpaid / past due (an autopay bill with none of those says "autopay"),
    // then the notes and shared marks. Too long for the row, it goes on to a second line, breaking only after a "·".
    const mini = (b) => {
      const nb = (x) => x.replace(/ /g, "\u00a0"), sep = "\u00a0· ";
      const ic = (b.notes ? '\u00a0<span class="be-nt" aria-hidden="true">' + ico("note", "mi-ic") + "</span>" : "") + (b.shared ? '\u00a0<span class="be-sh" aria-hidden="true">' + ico("users", "mi-ic") + "</span>" : "");
      if (!(b.name || +b.amount)) return esc(sum(b)) + ic;
      if (T.billExpires(b) != null) return `<span class="exp${expGone(b) ? " gone" : ""}">${expHtml(b)}</span>${ic}`;
      const pz = pausedNow(b);
      if (pz) return `<span class="pz">${ico("pause", "pz-ic")}${pz.to != null ? `Paused through ${esc(dayShort(pz.to))}` : "Paused"}</span>${ic}`;
      // 12.11: a free trial says when it ends; a payment plan how many are paid.
      if (T.trialOn(b, t)) { const tr = T.billTrial(b); return `<span class="tri">${ico("gift", "mi-ic")}${nb(" Free trial")}${sep}${esc(nb(`ends ${dayShort(tr)}`))} (${esc(nb(dueWhen(tr - t)))})</span>${ic}`; }
      const pl = T.billPlan(b, S, t);
      if (pl && pl.done) return `<span class="good">${ico("check", "mi-ic")}${nb(` Paid off · all ${pl.n} made`)}</span>${ic}`;
      const st = T.billStatus(b, S, t);
      let s = sum(b);
      const auto = / · autopay$/.test(s);
      if (auto) s = s.slice(0, -" · autopay".length);
      if (s === "Monthly · no set date") s = "No set date";
      // Unpaid: one is still to pay this month (autopay ones pay themselves, so they say autopay).
      const owed = st.undated ? !!st.nextRef : b.freq !== "check" && !b.autopay && st.next != null && st.next <= mEnd;
      const ppi = owed && hasPart(b) ? partInfo(b) : null, ppd = ppi && ppi.part > 0 ? `<span class="pp-tag">${esc(nb(`${M(ppi.part)} paid`))}</span>` : "";
      const tag = st.overdue != null ? `<span class="late">${ico("alert", "mi-ic")}${nb(" past due")}</span>${ppd ? sep + ppd : ""}` : st.state === "paid" ? `<span class="good">${ico("check", "mi-ic")}${nb(" paid")}</span>` : owed ? ppd || "unpaid" : auto ? "autopay" : "";
      const sx = splitAt(b, st.state === "paid" ? st.lastRef : st.overdueRef || st.nextRef || st.lastRef);
      // Your part shows as the amount (see closed()); what the others owe you goes after paid.
      let spl = "";
      if (sx && sx.iPay && st.state === "paid") { const ow = splitOwing(sx).filter(() => sx.whole === sx.me); if (ow.length) spl = sep + `<span class="spo">${esc(nb(ow.length === 1 ? `${splitWho(sx, ow[0].id)} owes you ${M(ow[0].amt)}` : `${ow.length} owe you ${M(ow.reduce((t, o) => t + o.amt, 0))}`))}</span>`; }
      return `${s.split(" · ").map((x) => esc(nb(x))).join(sep)}${pl ? sep + esc(nb(`${pl.made} of ${pl.n} paid`)) : ""}${tag ? sep + tag : ""}${spl}${ic}`;
    };
    // Swipe right flips it: an unpaid one is marked paid (the same one the Mark paid button would), a paid one
    // unpaid again (the same one Mark unpaid would). Left opens the editor.
    const swipeRef = (b) => {
      if (b.freq === "check" || !(b.name || +b.amount) || T.trialOn(b, t)) return "";
      const st = T.billStatus(b, S, t);
      if (st.undated) return st.nextRef ? `${st.nextRef.key}|${st.nextRef.payKey}` : "";
      if (b.autopay) return "";
      const to = st.overdueRef || st.nextRef, due = st.overdueRef ? st.overdue : st.next, bx = T.billBalance(b, S, t);
      return to && !(bx && bx.done) && (st.overdueRef || due - t <= 14) ? `${to.key}|${to.payKey}` : "";
    };
    // Paid (its row is green): the swipe takes the last paid mark off. Not for autopay, paused or expired ones.
    const unswipeRef = (b) => {
      if (b.freq === "check" || !(b.name || +b.amount) || pausedNow(b) || expGone(b)) return "";
      const st = T.billStatus(b, S, t);
      return st.state === "paid" && st.lastRef ? `${st.lastRef.key}|${st.lastRef.payKey}` : "";
    };
    const closed = (b) => {
      const lk = lookOnly(b), open = billExp.has(b.id), more = [["be-look", lk ? `🔒 ${esc(lookWords(b))}` : ""], ["be-trial", trialLine(b)], ["be-plan", planLine(b)], ["be-bal", balLine(b)], ["be-price", priceLine(b)], ["be-split", splitLine(b)], ["be-paid", paidLine(b)], ["be-upd", upd(b)]].filter((x) => x[1]);
      const yr = S.yearlyCost ? T.billYearly(b, S, t) : null;
      const pz = pausedNow(b), gone = expGone(b), stx = !pz && (b.name || +b.amount) ? T.billStatus(b, S, t) : null, st0 = stx ? stx.state : "";
      // 12.13: a split bill you don't pay shows your part, "of" the whole bill.
      const sxa = stx && b.shared ? splitAt(b, stx.state === "paid" ? stx.lastRef : stx.overdueRef || stx.nextRef || stx.lastRef) : null, part = sxa && !sxa.iPay ? sxa.mine : null;
      const ppi = hasPart(b) ? partInfo(b) : null, pp = ppi && ppi.part > 0 ? ppi : null; // 12.18: shows $70 left of $120
      const state = gone && st0 !== "late" ? "" : st0;
      const rv = canRevive(b), swU = rv ? "" : unswipeRef(b), swR = rv ? `rv|${b.id}` : swU || swipeRef(b), amt = +b.amount > 0;
      // 12.18: what a press and hold can pick to mark paid with others (something to pay now, nothing special).
      const selR = !rv && !swU && !pz && !gone ? swipeRef(b) : "";
      return `<div class="bill-edit closed${open ? " expanded" : ""}${state ? " st-" + state : ""}${pz ? " paused" : ""}${gone ? " expired" : ""}${billSel.on && selR && billSel.ids.has(b.id) ? " sel" : ""}" data-id="${esc(b.id)}"${selR ? ` data-selr="${esc(selR)}"` : ""}>
      <div class="be-row sw-row${swU ? " sw-un" : ""}"${swR ? ` data-sw-r="${esc(swR)}"` : ""}${swU ? ' data-sw-un="1"' : ""}${rv ? ' data-sw-rv="1"' : ""} data-sw-l="${esc(b.id)}">
        <div class="sw-bg" aria-hidden="true"><span class="sw-paid">${swU ? (revivedNow(b) ? `${UNDO} Undo` : `${UNX} Unpaid`) : `${CHECK} Paid`}</span><span class="sw-edit">Edit ${ico("receipt")}</span></div>
        <button type="button" class="be-tap sw-fg" data-exp="${esc(b.id)}" aria-expanded="${open}" aria-label="${open ? "Show less" : "Show more"} for ${esc(b.name || "bill")}${b.notes ? " (has notes)" : ""}">
          ${billIconHtml(b)}<span class="nm">${esc(b.name || "Unnamed bill")}${billPinned(b) ? ' <span class="be-pin" aria-label="(pinned)">📌</span>' : ""}${lookOnly(b) ? ' <span class="be-lock" aria-label="(look only)">🔒</span>' : ""}${open ? `<small>${esc(sum(b))}</small>` : `<small class="be-mini">${mini(b)}</small>`}</span>
          <span class="be-amt${amt ? "" : " none"}">${amt ? (pp ? `${M(pp.left)}<small class="be-yr be-of">left of ${M(pp.full)}</small>` : part != null ? `${M(part)}<small class="be-yr be-of">of ${M(+b.amount)}</small>` : M(+b.amount)) : "No amount"}${yr != null ? `<small class="be-yr">${MY(yr)}/yr</small>` : ""}</span>
          <span class="be-chev" aria-hidden="true">▾</span>
        </button>
      </div>${open ? `<div class="be-more">${more.map(([c, x]) => `<small class="${c}">${x}</small>`).join("")}${noteView(b)}${payBar(b)}<div class="be-acts">${lk ? `<button type="button" class="btn small ghost be-lookb" data-lookwhy="${esc(b.id)}">🔒 Look only</button>` : `<button type="button" class="btn small" data-open="${esc(b.id)}" aria-label="Edit ${esc(b.name || "bill")}">✏️ Edit</button>`}<button type="button" class="btn small ghost be-hist" data-hist="${esc(b.id)}">🕘 History</button><button type="button" class="btn small ghost be-pinb" data-pinbill="${esc(b.id)}" aria-pressed="${billPinned(b)}">📌 ${billPinned(b) ? "Unpin" : "Pin"}</button>${lk ? "" : pz
        ? `<button type="button" class="btn small ghost be-pz" data-resume="${esc(b.id)}" aria-label="Turn ${esc(b.name || "the bill")} back on">${ico("play")}Turn on</button>`
        : `<button type="button" class="btn small ghost be-pz" data-pause="${esc(b.id)}" aria-label="Pause ${esc(b.name || "the bill")}">${ico("pause")}Pause</button>`}</div></div>` : ""}
    </div>`;
    };
    // Custom: "Repeats every [3] [weeks]", counting from the next due date above.
    const everyRow = (b) => {
      const e = T.billEvery(b), lim = T.EVERY_UNITS[e.unit];
      return `<div class="be-every"><span>Repeats every</span><input type="number" data-f="every" min="${lim[0]}" max="${lim[1]}" step="1" inputmode="numeric" value="${e.n}" aria-label="How many ${e.unit}s" />
        <select data-f="unit" aria-label="Days, weeks, months or years">${Object.keys(T.EVERY_UNITS).map((u) => `<option value="${u}"${u === e.unit ? " selected" : ""}>${e.n === 1 && u !== "day" ? u : u + "s"}</option>`).join("")}</select></div>`;
    };
    // 12.13: split a shared bill: evenly or a set amount each, and who pays the bill itself (or everyone their own part).
    const splitBox = (b) => {
      const ppl = sbPeople(b);
      if (!b.shared || ppl.length < 2 || (b.freq || "month") === "check") return "";
      const sp = T.billSplit(b), me = (U.msgMe || {}).id, on = !!sp;
      const name = (p) => (p.id === me ? "You" : esc(msgName(p)));
      const rows = on ? ppl.map((p) => sp.how === "set"
        ? `<label class="be-sprow"><span>${avatarHtml(p, "xs")}${name(p)}</span><input type="number" data-f="splitPart" data-u="${esc(p.id)}" min="0" step="0.01" inputmode="decimal" placeholder="$0.00" value="${sp.parts && sp.parts[p.id] != null ? esc(sp.parts[p.id]) : ""}" aria-label="${p.id === me ? "Your part" : `${esc(msgName(p))}'s part`}" /></label>`
        : `<div class="be-sprow"><span>${avatarHtml(p, "xs")}${name(p)}</span><b>${M(T.splitShares(sp, ppl.map((x) => x.id), +b.amount || 0)[p.id] || 0)}</b></div>`).join("") : "";
      return `<div class="be-splitbox${on ? " on" : ""}">
        <label class="notif-switch be-splitsw"><span><b>${ico("split", "mi-ic")} Split it</b><small class="muted">${on ? "Each person marks their own part paid. Anything not paid back shows in Borrowed Funds." : "Share the cost: evenly, or a set amount each."}</small></span><input type="checkbox" role="switch" data-f="splitOn"${on ? " checked" : ""} /></label>
        ${on ? `<div class="seg wide be-sphow" role="group" aria-label="How it's split"><button type="button" data-splithow="even" class="${sp.how === "even" ? "active" : ""}" aria-pressed="${sp.how === "even"}">Evenly</button><button type="button" data-splithow="set" class="${sp.how === "set" ? "active" : ""}" aria-pressed="${sp.how === "set"}">Set amounts</button></div>
        <label class="be-sppay"><span>Who pays the bill</span><select data-f="splitPayer" aria-label="Who pays the bill">${ppl.map((p) => `<option value="${esc(p.id)}"${sp.payer === p.id ? " selected" : ""}>${name(p)}</option>`).join("")}<option value=""${sp.payer ? "" : " selected"}>Everyone pays their own part</option></select></label>
        <div class="be-sprows">${rows}</div>
        <small class="muted be-splitnote" aria-live="polite">${splitNote(b)}</small>` : ""}
      </div>`;
    };
    const editor = (b) => {
      const fq = b.freq || "month", nd = T.billNoDate(b), ms = T.billMonths(b), pz = T.billPause(b, t);
      const months = T.MONTH_FREQS.indexOf(fq) < 0 ? "" : `<div class="be-months"><span class="be-lbl">Months you pay it <span class="muted small">(tap a month to skip it)</span></span>
        <div class="mo-grid" role="group" aria-label="Months you pay it">${T.MONTHS.map((n, i) => { const on = !ms || ms.indexOf(i + 1) >= 0; return `<button type="button" class="mo${on ? " on" : ""}" data-mo="${i + 1}" aria-pressed="${on}" aria-label="${T.MONTHS_LONG[i]}">${n}</button>`; }).join("")}</div>
        <small class="muted">${ms ? `Paid ${ms.length} of 12 months (${esc(T.monthWords(ms))}). Nothing is due in the other ${12 - ms.length}.` : "On a 10-month plan, like some car insurance? Turn off the 2 months you don't pay."}</small></div>`;
      const pause = `<div class="be-pausebox${pz && pz.from <= t ? " on" : ""}">${pz
        ? `<span class="pz-now">${pauseHtml(pz)}</span><span class="be-pzb"><button type="button" class="link-btn" data-pause="${esc(b.id)}">Change</button><button type="button" class="link-btn" data-resume="${esc(b.id)}">${pz.from > t ? "Cancel pause" : "Turn back on"}</button></span>`
        : `<button type="button" class="link-btn" data-pause="${esc(b.id)}">${ico("pause")} Pause this bill</button><span class="muted small">Skip it for a while, like a membership you froze.</span>`}</div>`;
      // 12.11: a payment plan (a set number of payments) and a free trial (nothing due before it starts charging).
      const isPlan = b.balType === "plan" && T.hasBalance(b), pl = isPlan ? T.billPlan(b, S, t) : null;
      const planBox = fq === "once" || nd ? "" : `<div class="be-planbox${isPlan ? " on" : ""}">
        <label class="notif-switch be-plansw"><span><b>Payment plan</b><small class="muted">${isPlan ? "A set number of payments, then it's paid off." : "Pay-in-4 or financing? Count the payments down."}</small></span><input type="checkbox" role="switch" data-f="planOn"${isPlan ? " checked" : ""} /><i aria-hidden="true"></i></label>
        ${isPlan ? `<div class="be-planf"><label><span>Payments in all</span><input type="number" data-f="planN" min="2" max="${T.MAX_PLAN}" step="1" inputmode="numeric" value="${pl ? pl.n : Math.round(+b.planN) || 4}" /></label>
          <label><span>Already paid</span><input type="number" data-f="planMade" min="0" max="${T.MAX_PLAN}" step="1" inputmode="numeric" value="${pl ? pl.made : 0}" /></label></div>
        <small class="muted be-plannote" aria-live="polite">${planNote(b)}</small>` : ""}</div>`;
      const trOn = T.billTrial(b) != null;
      const trialBox = fq === "check" ? "" : `<div class="be-trialbox${trOn ? " on" : ""}">
        <label class="notif-switch be-trialsw"><span><b>Free trial</b><small class="muted">${trOn ? (b.trialKept ? "You're keeping it: it's a regular bill from the day it starts charging." : "Nothing is due before it starts charging. You get a heads-up 2 days before.") : "Trying it free? Pick the day it starts charging."}</small></span><input type="checkbox" role="switch" data-f="trialOn"${trOn ? " checked" : ""} /><i aria-hidden="true"></i></label>
        ${trOn ? `<label class="be-trialf"><span>Starts charging</span><input type="date" data-f="trial" value="${esc(b.trial)}" aria-label="Day it starts charging" /></label>` : ""}</div>`;
      const exOn = T.billExpires(b) != null;
      const expire = `<div class="be-expbox${exOn ? " on" : ""}${expGone(b) ? " gone" : ""}">
        <label class="notif-switch be-expsw"><span><b>Cancel this bill</b><small class="muted">${exOn ? `It isn't due after the day it expires${b.shared ? ", for everyone it's shared with" : ""}.` : "Cancelled it? Pick the day it expires and it counts down."}</small></span><input type="checkbox" role="switch" data-f="expireOn"${exOn ? " checked" : ""} /><i aria-hidden="true"></i></label>
        ${exOn ? `<label class="be-expf"><span>Expires on</span><input type="date" data-f="expires" value="${esc(b.expires)}" aria-label="Day it expires" /></label>
        <small class="muted be-expnote" aria-live="polite">${expNote(b)}</small>` : ""}</div>`;
      const optSet = [ms ? `${ms.length} of 12 months` : "", b.cat ? catName(b.cat) : "", trOn ? "free trial" : "", pz ? (pz.from > t ? "pause set" : "paused") : "", exOn ? "cancelled" : "", b.link ? "pay link" : "", isPlan ? "payment plan" : T.hasBalance(b) ? "balance to pay off" : ""].filter(Boolean);
      return `<div class="bill-edit open" data-id="${esc(b.id)}">
      <div class="be-top">
        <button type="button" class="be-icon" data-icon="${esc(b.id)}" aria-label="Change icon">${billIconHtml(b)}<span>Icon</span></button>
        <input type="text" data-f="name" maxlength="40" enterkeyhint="next" placeholder="Rent, phone…" value="${esc(b.name || "")}" aria-label="Bill name" />
        <input type="number" data-f="amount" min="0" step="0.01" inputmode="decimal" placeholder="$0.00" value="${b.amount === "" || b.amount == null ? "" : esc(b.amount)}" aria-label="Amount (optional)" />
      </div>
      <div class="be-when">
        <select data-f="freq" aria-label="How often">${T.BILL_FREQS.map((k) => `<option value="${k}"${fq === k ? " selected" : ""}>${FREQ_LABEL[k]}</option>`).join("")}</select>
        <span class="be-sub">${when(b)}</span>
      </div>
      ${fq === "custom" ? everyRow(b) : ""}
      ${T.NODATE_FREQS.indexOf(fq) >= 0 ? `<label class="be-auto be-nodate"><input type="checkbox" data-f="noDate"${nd ? " checked" : ""} /> No set date <span class="muted small">(${fq === "once" ? "pay it whenever it comes up" : "pay it any day of the month"})</span></label>` : ""}
      ${nd ? "" : `<label class="be-auto"><input type="checkbox" data-f="autopay"${b.autopay ? " checked" : ""} /> Autopay (counts as paid on the due date)</label>`}
      <button type="button" class="be-optbtn" data-beopt="${esc(b.id)}" aria-expanded="${beOpts.has(b.id)}"><span><b>More options</b><small>${optSet.length ? esc(optSet.join(" · ")) : "Months, category, trial, pause, cancel, pay link, plan or balance"}</small></span><span class="be-chev" aria-hidden="true">▾</span></button>
      <div class="be-opts${beOpts.has(b.id) ? "" : " hidden"}">
      ${months}
      <label class="be-cat"><span>Category <span class="muted small">(for Insights)</span></span><select data-f="cat" aria-label="Category">${[["", `Automatic: ${catName(T.spendCat(Object.assign({}, b, { cat: "" })))}`]].concat(T.SPEND_CATS.map((c) => [c.k, c.l])).map(([k, l]) => `<option value="${k}"${(T.SPEND_CATS.some((c) => c.k === b.cat) ? b.cat : "") === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      ${pause}
      ${trialBox}
      ${expire}
      <label class="be-linkf"><span>Pay link <span class="muted small">(optional: the page where you pay it)</span></span>
        <input type="url" data-f="link" maxlength="300" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Like: chase.com/pay" value="${esc(b.link || "")}" aria-label="Pay link" />
        ${b.link && !T.billLink(b.link) ? '<small class="late">That doesn\'t look like a web address.</small>' : ""}</label>
      ${planBox}
      ${isPlan ? "" : `<label class="be-balance"><span>${T.hasBalance(b) && T.balTypeOf(b) === "rent" ? "Past due amount" : `Balance left to pay off <span class="muted small">(optional: past-due rent, credit card, loan…)</span>`}</span>
        <input type="number" data-f="balance" min="0" step="0.01" inputmode="decimal" placeholder="$0.00" value="${T.hasBalance(b) ? esc(T.billBalance(b, S, today()).left) : ""}" aria-label="Balance left to pay off" /></label>
      ${T.hasBalance(b) ? `<div class="be-baltype">
        <label>Payoff<select data-f="balType">${[["fixed", "💳 Fixed payments until it's paid off"], ["rent", "🏠 Rent (past due)"], ["end", "📅 Set last payment date"], ["open", "💳 No set payoff date (credit line)"]].map(([k, l]) => `<option value="${k}"${T.balTypeOf(b) === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        ${b.balType === "end" ? `<label>Last payment<input type="date" data-f="balEnd" value="${esc(b.balEnd || "")}" /></label>` : ""}
        ${T.balTypeOf(b) === "rent" ? "" : `<label>Credit limit <span class="muted small">(optional)</span><input type="number" data-f="limit" min="0" step="0.01" inputmode="decimal" placeholder="$0.00" value="${esc(b.limit == null ? "" : b.limit)}" /></label>`}
      </div>
      <p class="muted small be-balnote">${({ fixed: "Each payment you mark paid comes off the balance until it's paid off.", rent: "Each payment you mark paid comes off what's past due. Rent keeps coming every month, so there's no last payment date.", end: "Payments stop after the last payment date.", open: "Payments you mark paid come off the balance, and the payments keep going. Update the balance from your statement when you use the card." })[T.balTypeOf(b)]} The amount above is the payment due each time.</p>` : ""}`}
      </div>
      ${noteEditor(b)}
      <div class="be-share">${b.shared ? sbShareHtml(b)
        : `<button type="button" class="link-btn" data-share="${esc(b.id)}">${ico("users", "mi-ic")} Share this bill</button>${upd(b) && b.name ? ` <span class="muted small">· ${upd(b)}</span>` : ""}`}</div>
      ${splitBox(b)}
      <div class="be-foot">
        <button type="button" class="btn ghost be-rm" data-rm="${esc(b.id)}">${b.shared ? "Remove…" : "Remove"}</button>
        ${billReal(b) ? `<button type="button" class="btn ghost be-copy" data-copybill="${esc(b.id)}">Copy</button>` : ""}
        <button type="button" class="btn be-done" data-done="${esc(b.id)}">Done</button>
      </div>
    </div>`;
    };
    const bv = billsShown();
    bv.list = holdOrder(bv.list);
    const nTrash = T.billTrashList(S, Date.now()).length;
    const trash = nTrash ? `<div class="bills-trash"><button type="button" class="link-btn" data-trash="1">${ico("trash", "mi-ic")} Recently Deleted (${nTrash})</button></div>` : "";
    // 12.09: the swipe tip shows once, here, until the first swipe (Today's goes away then too).
    const tip = !billOpen && !(U.swipeTip >= 2) && bv.list.some((b) => !b.autopay && +b.amount > 0) ? '<p class="muted small sw-tip bl-tip">Tip: swipe a bill right to mark it paid, or left to open it. Press and hold one to pick several.</p>' : "";
    // 12.11: what they cost in a year, all together (Settings → Bills → Show yearly cost).
    const yt = S.yearlyCost && bv.list.length ? T.billsYearly(Object.assign({}, S, { bills: bv.list }), t) : null;
    const yrLine = yt && yt.n ? `<div class="bl-yearly"><span>${bv.n ? `These ${yt.n} bill${yt.n === 1 ? "" : "s"}` : `Your ${yt.n} bill${yt.n === 1 ? "" : "s"}`} cost about</span><b>${MY(yt.total)} a year</b></div>` : "";
    // 12.17: paid bills go to a folded Paid group at the bottom, 5 seconds after they're marked (they fade there first).
    // A deleted one fades out where it was.
    const inPaid = (b) => b.id !== billOpen && bv.paid.has(b.id) && !fading.has(b.id);
    const main = bv.list.filter((b) => !inPaid(b)), paidL = bv.list.filter(inPaid);
    const fadeRow = (b, html) => (fading.has(b.id) ? html.replace('<div class="bill-edit closed', `<div style="--fd:-${fadeAt(b.id)}ms" class="bill-edit closed ${fading.get(b.id).kind === "del" ? "fade-gone" : "fading"}`) : html);
    const ghosts = []; fading.forEach((f, id) => { if (f.kind === "del" && f.bill && !(S.bills || []).some((x) => x.id === id)) ghosts.push(f); });
    const mainHtml = main.map((b) => (b.id !== billOpen ? fadeRow(b, closed(b)) : editor(b)));
    ghosts.forEach((f) => mainHtml.splice(Math.min(f.pos == null ? mainHtml.length : f.pos, mainHtml.length), 0, fadeRow(f.bill, closed(f.bill)).replace('<div style', '<div inert style')));
    const paidGrp = paidL.length ? `<details class="paid-group" data-paidgrp="1"${U.paidOpen ? " open" : ""}><summary>${ico("check", "mi-ic")} Paid <span class="muted">(${paidL.length})</span></summary>${paidL.map(closed).join("")}</details>` : "";
    const rows = (bv.list.length ? yrLine + tip : "") + mainHtml.join("") + paidGrp + (bv.list.length ? trash : "");
    const bar = $("billsBar");
    if (bar) { const h = bv.total >= 2 || bv.n || bv.v.sort !== "day" || bv.v.yearly !== "mix" ? billsBarHtml(bv) : ""; if (bar._h !== h) { bar._h = h; bar.innerHTML = h; } }
    $("billsList").innerHTML = rows || (bv.total ? `<p class="bill-empty">${bv.iousOnly ? "Your bills are hidden while only Borrowed Funds is picked." : "No bills match your filters."} <button type="button" class="link-btn" data-bf="clear">Clear filters</button></p>` : `<p class="bill-empty">No bills yet.</p>`) + (bv.list.length ? "" : trash);
    const iou = $("iouCard"); if (iou) iou.classList.toggle("bf-hide", bv.n > 0 && bv.v.type.indexOf("ious") < 0);
    $("billsList").classList.toggle("selecting", billSel.on);
    selBar();
  }
  /* ---------- 12.17: Paid and Delete wait 5 seconds, fading, with an Undo (both modes) ---------- */
  // A bill marked paid stays where it is for 5 seconds, slowly fading, then goes to the folded Paid group at the bottom.
  // A deleted one fades the same way and goes to Recently Deleted. Undo puts either back.
  const FADE_MS = 5000;
  const fading = new Map(); // bill id -> { kind: "paid" | "del", at, bill and pos (a deleted one, and where it was) }
  let undoTimer = null;
  function fadeAt(id) { const f = fading.get(id); return f ? Math.min(FADE_MS, Date.now() - f.at) : 0; }
  function fadeStart(id, kind, extra) {
    fadeStop(id);
    const f = Object.assign({ kind, at: Date.now() }, extra || {});
    f.timer = setTimeout(() => { if (fading.get(id) === f) { fading.delete(id); billsRedraw(); } }, FADE_MS + 60);
    fading.set(id, f);
    return f;
  }
  function fadeStop(id) { const f = fading.get(id); if (f) { clearTimeout(f.timer); fading.delete(id); } }
  function billsRedraw() { if (billOpen == null) renderBillsList(); renderBills(); if (simpleOn()) renderSimpleBills(); }
  // A bar at the bottom with an Undo button, for 5 seconds.
  function undoBar(msg, fn) {
    let el = $("undoBar");
    if (!el) { el = document.createElement("div"); el.id = "undoBar"; el.className = "undo-bar"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    const hide = () => { clearTimeout(undoTimer); el.classList.remove("show"); };
    el.innerHTML = '<span></span><button type="button" class="btn small">Undo</button>';
    el.querySelector("span").textContent = msg;
    el.querySelector("button").onclick = () => { hide(); fn(); };
    el.classList.add("show");
    clearTimeout(undoTimer); undoTimer = setTimeout(hide, FADE_MS);
  }
  // 12.18: Copy: a new bill with the same details, named "Rent (copy)". It's yours alone (a copy is never shared)
  // and starts fresh: unpaid, with no notes, history or split.
  function billCopy(b) {
    const c = JSON.parse(JSON.stringify(b));
    Object.keys(c).forEach((k) => { if (/^notes/.test(k) || ["shared", "hist", "split", "updated"].indexOf(k) >= 0) delete c[k]; });
    c.id = "b" + Date.now().toString(36);
    c.name = `${String(b.name || "Bill").trim().slice(0, 33)} (copy)`;
    c.updated = Date.now();
    S.bills = (S.bills || []).concat([c]);
    return c;
  }
  // Delete your own bill: it goes to Recently Deleted, with 5 seconds to undo.
  function billDelete(b) {
    const rows = qsa("#billsList > .bill-edit, #sBillsList > .s-row"), pos = rows.findIndex((el) => el.dataset.id === b.id);
    T.billTrashAdd(S, b, Date.now());
    S.bills = (S.bills || []).filter((x) => x !== b);
    if (billOpen === b.id) billOpen = null;
    fadeStart(b.id, "del", { bill: JSON.parse(JSON.stringify(b)), pos: pos < 0 ? null : pos });
    changed(); billsRedraw();
    undoBar(`Deleted ${b.name || "the bill"}. It's in Recently Deleted.`, () => {
      fadeStop(b.id);
      const list = T.billTrashList(S, Date.now()), x = list.find((y) => y.bill.id === b.id);
      if (!x || (S.bills || []).some((y) => y.id === b.id)) { billsRedraw(); return; }
      S.billsTrash = list.filter((y) => y !== x);
      const nb = JSON.parse(JSON.stringify(x.bill));
      S.bills = (S.bills || []).concat([nb]);
      if (histShadow) histShadow.bills[nb.id] = histFields(nb);
      changed(); billsRedraw(); toast(`${nb.name || "The bill"} is back.`);
    });
  }
  // Paid from one of Timely's answers. Already paid (on another phone, or a second tap): nothing changes.
  function chatPaid(ref, btn) {
    const [key, k] = ref.split("|");
    if (((S.billsPaid || {})[key] || []).indexOf(k) >= 0) { toast("That one's already marked paid."); return; }
    payBill(ref, btn, null, true);
  }
  /* ---------- 12.17: the Bills tab in Simple mode ---------- */
  // Big rows (name, amount, due date, paid or not) with a big Paid button, what's due this week and left this month,
  // Borrowed Funds (when there's any), and your own savings jars. Swiping works as usual.
  function renderSimpleBills() {
    const M = MB, box = $("simpleBills"); if (!box || !simpleOn()) return;
    const t = today(), me = (U.msgMe || {}).id, p = T.parts(t);
    // What's due this week and left this month (this month's bills, and next month's due within the week).
    let rowsM = []; try { rowsM = T.billsMonth(p.y, p.m, S, DAYS, t, U.anytime || {}).bills; } catch (_) { rowsM = []; }
    const nx = T.parts(T.addMonths(T.fromYMD(p.y, p.m, 1), 1));
    let rowsN = []; try { rowsN = T.billsMonth(nx.y, nx.m, S, DAYS, t, U.anytime || {}).bills; } catch (_) { rowsN = []; }
    const open = (x) => !x.paid && !x.perCheck && !x.noAmt;
    // "This week" is the next 7 days plus anything still unpaid from earlier this month: what Timely counts in Simple mode.
    const week = rowsM.filter((x) => open(x) && x.dueDn <= t + 6).concat(rowsN.filter((x) => open(x) && x.dueDn <= t + 6));
    const left = rowsM.filter(open);
    const sum = (l) => l.reduce((a, x) => a + (+x.amount || 0), 0);
    const tops = `<div class="s-tops"><div class="s-top${week.some((x) => x.dueDn < t) ? " late" : ""}"><span>Due this week</span><b>${week.length ? `${plural(week.length, "bill")}, ${M(sum(week))}` : "Nothing"}</b></div>
      <div class="s-top"><span>Left this month</span><b>${left.length ? `${plural(left.length, "bill")}, ${M(sum(left))}` : "All paid ✓"}</b></div></div>`;
    // One row per bill.
    const who = (b, st) => {
      if (!b.shared) return "";
      const by = st.lastRef && (S.billsPaidBy || {})[`${st.lastRef.key}|${st.lastRef.payKey}`];
      if (st.state === "paid" && by) return `<span class="s-who">Paid by ${esc(by)}</span>`;
      const sh = b.shared, ch = sh.by && sh.by.id !== me && sh.updated && new Date(sh.updated).toDateString() === new Date().toDateString();
      return ch ? `<span class="s-who">Changed by ${esc(msgName(sh.by))} today</span>` : `<span class="s-who">Shared</span>`;
    };
    const row = (b, paidGrp) => {
      const pz = pausedNow(b), gone = expGone(b), st = T.billStatus(b, S, t), amt = +b.amount > 0;
      let ref = "", line, cls = "";
      if (pz) line = "Paused";
      else if (gone) line = "Ended";
      else if (st.state === "paid" && st.lastRef) { line = `Paid ✓${st.last != null ? ` · ${esc(fmtD(st.last))}` : ""}`; cls = " paid"; }
      else {
        const to = st.overdueRef || st.nextRef, due = st.overdueRef ? st.overdue : st.next, bx = T.billBalance(b, S, t);
        if (b.autopay && !st.undated) line = due != null ? `Autopay · ${esc(fmtD(due))}` : "Autopay";
        else {
          if (to && !(bx && bx.done) && (st.overdueRef || st.undated || due - t <= 14)) ref = `${to.key}|${to.payKey}`;
          line = st.overdue != null ? `<span class="late">Past due · ${esc(fmtD(st.overdue))}</span>` : st.undated ? "Due this month" : due != null ? `Due ${esc(fmtD(due))}` : "No date";
          if (st.overdue != null) cls = " late";
        }
      }
      const un = paidGrp && st.lastRef ? `${st.lastRef.key}|${st.lastRef.payKey}` : "";
      const swR = un || ref;
      const ppi = !paidGrp && st.state !== "paid" && hasPart(b) ? partInfo(b) : null, pp = ppi && ppi.part > 0 ? ppi : null; // 12.18
      if (pp) line += ` · ${esc(M(pp.part))} paid`;
      return `<div class="s-row sw-row${cls}${fading.has(b.id) ? (fading.get(b.id).kind === "del" ? " fade-gone" : " fading") : ""}" data-id="${esc(b.id)}"${fading.has(b.id) ? ` style="--fd:-${fadeAt(b.id)}ms"` : ""}${swR ? ` data-sw-r="${esc(swR)}"` : ""}${un ? ' data-sw-un="1"' : ""} data-sw-l="${esc(b.id)}">
        <div class="sw-bg" aria-hidden="true"><span class="sw-paid">${un ? `${UNX} Unpaid` : `${CHECK} Paid`}</span><span class="sw-edit">Edit ${ico("receipt")}</span></div>
        <div class="sw-fg s-fg"><button type="button" class="s-main" data-sopen="${esc(b.id)}" aria-label="Open ${esc(b.name || "bill")}"><span class="s-nm">${esc(b.name || "Unnamed bill")}${billPinned(b) ? ' <span class="be-pin" aria-label="(pinned)">📌</span>' : ""}${lookOnly(b) ? ' <span class="be-lock" aria-label="(look only)">🔒</span>' : ""}</span><span class="s-sub">${line}</span>${who(b, st)}</button>
          <span class="s-amt${amt ? "" : " none"}">${amt ? (pp ? `${M(pp.left)}<small class="pp-left">left</small>` : M(+b.amount)) : "—"}</span>
          ${ref && !paidGrp ? `<button type="button" class="s-pay" data-spaid="${esc(ref)}" aria-label="Mark ${esc(b.name || "the bill")} paid">Paid</button>` : ""}</div></div>`;
    };
    const all = T.billOrder((S.bills || []).filter(billReal));
    const isPaid = (b) => { const st = T.billStatus(b, S, t); return st.state === "paid" && !fading.has(b.id); };
    const main = all.filter((b) => !isPaid(b)), paidL = all.filter(isPaid);
    // Unpaid first by due date; ones with nothing due soon after.
    const dueOf = (b) => { const st = T.billStatus(b, S, t); return st.overdue != null ? st.overdue : st.next != null ? st.next : 1e9; };
    main.sort((a, c) => billPinned(c) - billPinned(a) || dueOf(a) - dueOf(c));
    const rowsH = main.map((b) => row(b, false));
    fading.forEach((f, id) => { if (f.kind === "del" && f.bill && !(S.bills || []).some((x) => x.id === id)) rowsH.splice(Math.min(f.pos == null ? rowsH.length : f.pos, rowsH.length), 0, row(f.bill, false).replace('<div class="s-row', '<div inert class="s-row')); });
    const nTrash = T.billTrashList(S, Date.now()).length;
    const list = rowsH.length || paidL.length ? `<div id="sBillsList">${rowsH.join("")}</div>${paidL.length ? `<details class="paid-group s-paidgrp" data-paidgrp="1"${U.paidOpen ? " open" : ""}><summary>${ico("check", "mi-ic")} Paid <span class="muted">(${paidL.length})</span></summary>${paidL.map((b) => row(b, true)).join("")}</details>` : ""}`
      : `<p class="s-empty">No bills yet. Add the ones you pay, and I'll keep track of what's due.</p>`;
    // Borrowed Funds, only when there's any; your own savings jars.
    const ious = sbOk() ? iouOpen() : [];
    const iouH = ious.length ? `<div class="card s-card"><h2>Borrowed Funds</h2>${ious.map((x) => `<div class="s-row s-iou"><div class="s-fg"><span class="s-main"><span class="s-nm">${iouLine(x)}</span>${x.note ? `<span class="s-sub">${esc(x.note)}</span>` : ""}</span><span class="s-amt">${M(x.amount)}</span><button type="button" class="s-pay" data-siou="${esc(x.id)}">Paid back</button></div></div>`).join("")}</div>` : "";
    const jars = savingsOn() ? goalsAll().filter((g) => !g.shared) : [];
    const jarH = jars.length ? `<div class="card s-card"><h2>Savings</h2>${jars.map((g) => { const gp = T.goalPlan(g, S, t); return `<div class="s-row s-jar"><div class="s-fg"><span class="s-main"><span class="s-nm">${esc(g.name || "Savings")}</span><span class="s-sub">${M(gp.saved)}${gp.target > 0 ? ` of ${M(gp.target)}` : ""}${gp.done ? " · Done ✓" : ""}</span></span><button type="button" class="s-pay" data-sjar="${esc(g.id)}">Add money</button></div></div>`; }).join("")}</div>` : "";
    // 12.18: the cards in your Edit Bills order. Due this week sits inside the bills card when it comes right before it.
    const ord = blOrder().filter((id) => ["tops", "bills", "iou", "savings"].indexOf(id) >= 0 && !blHidden(id)), topIn = ord[ord.indexOf("bills") - 1] === "tops";
    const pieces = {
      tops: topIn ? "" : tops.replace('class="s-tops"', 'class="s-tops s-alone"'),
      bills: `<div class="card s-card s-bills">${topIn ? tops : ""}${list}<button type="button" class="btn block s-add" data-sadd="1">+ Add a bill</button>${nTrash ? `<button type="button" class="link-btn s-trash" data-trash="1">${ico("trash", "mi-ic")} Recently Deleted (${nTrash})</button>` : ""}</div>`,
      iou: iouH, savings: jarH,
    };
    box.innerHTML = ord.map((id) => pieces[id]).join("");
  }
  // Simple mode's bill editor: name, amount, how often and when. The rest is under More options.
  // 12.18: Simple mode's sheet for a bill you can only look at: what it is, its notes, and your own reminder and pin.
  function lookSheet(b) {
    const M = MB, st = T.billStatus(b, S, today()), nu = nudgeNow(b);
    const when = st.state === "paid" && st.lastRef ? `Paid ✓${st.last != null ? ` · ${esc(fmtD(st.last))}` : ""}` : st.overdue != null ? `<span class="late">Past due · ${esc(fmtD(st.overdue))}</span>`
      : st.undated ? "Due this month" : st.next != null ? `Due ${esc(fmtD(st.next))}` : "No date";
    openModal(b.name || "Bill", `<div class="s-edit look-sheet"><p class="look-note">🔒 ${esc(lookWords(b))}</p>
      <div class="look-facts"><div><span>Amount</span><b>${+b.amount > 0 ? M(+b.amount) : "No amount"}</b></div><div><span>When</span><b>${when}</b></div></div>
      ${b.notes ? `<div class="s-notes"><b>Notes</b>${noteView(b)}</div>` : ""}
      ${nu ? nudgeHtml(b, nu, "btn ghost block s-nudge") : ""}
      <label class="field big-field"><span>Remind me (days before it's due)</span><input id="sbRemind" type="number" inputmode="numeric" min="0" max="30" value="${b.remind == null || b.remind === "" ? "" : esc(String(b.remind))}" placeholder="Off" /></label>
      <label class="check big-check"><input type="checkbox" id="sbPin"${billPinned(b) ? " checked" : ""} /> Pin it to the top</label>
      <button type="button" class="btn ghost block" id="sbCopy">Copy this bill</button></div>`,
    [{ label: "Done", act: () => {
      const rm = $("sbRemind").value, pin = $("sbPin").checked;
      if (rm === "") delete b.remind; else b.remind = Math.max(0, Math.min(30, Math.round(+rm)));
      if (pin !== billPinned(b)) setPin(b.id, pin);
      closeModal(); changed(); billsRedraw();
    } }]);
    $("sbCopy").addEventListener("click", () => { closeModal(); const c = billCopy(b); changed(); billsRedraw(); simpleBillEdit(c.id); toast("Copied. The copy is yours alone, so change what you like."); });
    const nb = qs("#modalBody [data-nudge]"); if (nb) nb.addEventListener("click", () => nudgeSend(b, nb));
  }
  function simpleBillEdit(id) {
    const b0 = id ? (S.bills || []).find((x) => x.id === id) : null;
    if (id && !b0) return;
    if (b0 && lookOnly(b0)) { lookSheet(b0); return; } // 12.18
    const b = b0 ? JSON.parse(JSON.stringify(b0)) : { id: "b" + Date.now().toString(36), name: "", amount: "", due: 1, freq: "month" };
    const FQ = [["month", "Every month"], ["biweekly", "Every 2 weeks"], ["check", "Every paycheck"], ["year", "Once a year"], ["once", "One time"]];
    const fqs = FQ.some((x) => x[0] === (b.freq || "month")) ? FQ : FQ.concat([[b.freq, FREQ_LABEL[b.freq] || "Other"]]);
    const days = Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${+b.due === i + 1 ? " selected" : ""}>${ordN(i + 1)}</option>`).join("");
    const whenH = () => {
      const f = $("sbFreq").value;
      $("sbWhen").innerHTML = f === "month" ? `<label class="field big-field"><span>Due on the</span><select id="sbDue">${days}</select></label>`
        : f === "check" ? '<p class="muted">Paid from each paycheck.</p>'
        : f === "twice" ? '<p class="muted">Twice a month. Change the days under More options.</p>'
        : `<label class="field big-field"><span>${f === "once" ? "Due on" : "Next due"}</span><input id="sbStart" type="date" value="${esc(billStartFor(Object.assign({}, b, { freq: f })))}" /></label>`;
    };
    const sharedNote = b.shared ? `<p class="muted small">Shared with ${esc(sbPeople(b).filter((x) => x.id !== (U.msgMe || {}).id).map(msgName).join(", ") || "others")}. Changes show for everyone.</p>` : "";
    const nu = b0 ? nudgeNow(b0) : null; // 12.18: remind the others on a split bill to pay their part
    openModal(b0 ? b.name || "Bill" : "Add a bill", `<div class="s-edit">${sharedNote}${nu ? nudgeHtml(b0, nu, "btn ghost block s-nudge") : ""}
      <label class="field big-field"><span>Name</span><input id="sbName" type="text" maxlength="40" value="${esc(b.name || "")}" placeholder="Like Rent or Phone" /></label>
      <label class="field big-field"><span>Amount ($)</span><input id="sbAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${+b.amount > 0 ? esc(String(b.amount)) : ""}" /></label>
      <label class="field big-field"><span>How often</span><select id="sbFreq">${fqs.map(([k, n]) => `<option value="${k}"${(b.freq || "month") === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <div id="sbWhen"></div>
      <details class="s-more-opts"><summary>More options</summary>
        <label class="check big-check"><input type="checkbox" id="sbAuto"${b.autopay ? " checked" : ""} /> It pays itself (autopay)</label>
        <label class="field big-field"><span>Remind me (days before it's due)</span><input id="sbRemind" type="number" inputmode="numeric" min="0" max="30" value="${b.remind == null || b.remind === "" ? "" : esc(String(b.remind))}" placeholder="Off" /></label>
        ${b0 && b0.notes ? `<div class="s-notes"><b>Notes</b>${noteView(b0)}</div>` : ""}
        <label class="check big-check"><input type="checkbox" id="sbPin"${b0 && billPinned(b0) ? " checked" : ""} /> Pin it to the top</label>
        ${b0 && partRefOf(b0) ? `<button type="button" class="btn ghost block" id="sbPart">💵 Paid part of it…</button>` : ""}
        ${b0 ? `<button type="button" class="btn ghost block" id="sbCopy">Copy this bill</button>` : ""}
        ${b0 ? `<button type="button" class="btn ghost danger block" id="sbDel">${ico("trash")} Delete this bill</button>` : ""}
      </details><p class="wiz-err hidden" id="sbErr"></p></div>`,
      [{ label: "Save", act: () => {
        const nm = $("sbName").value.trim(), a = $("sbAmt").value === "" ? "" : Math.round(+$("sbAmt").value * 100) / 100, f = $("sbFreq").value;
        if (!nm) { $("sbErr").textContent = "Give it a name."; $("sbErr").classList.remove("hidden"); $("sbName").focus(); return; }
        if (a !== "" && !(a >= 0)) { $("sbErr").textContent = "The amount should be a number."; $("sbErr").classList.remove("hidden"); return; }
        const tgt = b0 || b, amt0 = b0 ? b0.amount : "";
        tgt.name = nm; tgt.amount = a; tgt.freq = f; tgt.autopay = $("sbAuto").checked;
        setPin(tgt.id, $("sbPin").checked);
        const rm = $("sbRemind").value; if (rm === "") delete tgt.remind; else tgt.remind = Math.max(0, Math.min(30, Math.round(+rm)));
        if (f === "month" && $("sbDue")) { tgt.due = +$("sbDue").value; delete tgt.start; }
        else if ($("sbStart") && $("sbStart").value) tgt.start = $("sbStart").value;
        tgt.updated = Date.now();
        if (!b0) S.bills = (S.bills || []).concat([tgt]);
        closeModal(); changed(); billsRedraw();
        // 12.18: a new amount gets the same 5-second Undo as Paid and Delete.
        if (b0 && amt0 !== "" && amt0 != null && +amt0 !== +a) amountUndo(tgt, amt0);
        else toast(b0 ? "Saved." : `Added ${nm}.`);
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    whenH();
    $("sbFreq").addEventListener("change", whenH);
    const del = $("sbDel");
    if (del) del.addEventListener("click", () => { closeModal(); if (b0.shared) sbRemoveModal(b0); else billDelete(b0); });
    const spt = $("sbPart");
    if (spt) spt.addEventListener("click", () => { closeModal(); partModal(b0); });
    const cp = $("sbCopy");
    if (cp) cp.addEventListener("click", () => { closeModal(); const c = billCopy(b0); changed(); billsRedraw(); simpleBillEdit(c.id); toast("Copied. The copy is yours alone, so change what you like."); });
    const nb = qs("#modalBody [data-nudge]"); if (nb) nb.addEventListener("click", () => nudgeSend(b0, nb));
    if (!b0) setTimeout(() => $("sbName").focus(), 60);
  }
  // 12.17: no double taps. A second tap on the same button right after the first is ignored (a bill marked twice,
  // something sent twice). Typing, steppers and the jar's quick amounts aren't affected.
  function wireNoDoubleTap() {
    const last = new WeakMap();
    document.addEventListener("click", (e) => {
      const el = e.target && e.target.closest && e.target.closest(".btn, .s-pay, .t-paid, .td-check, [data-spaid], [data-tpaid], [data-siou], [data-sjar]");
      if (!el || el.closest(".seg, .s-sizes, .dur, .chips")) return;
      const now = Date.now(), t = last.get(el);
      if (t && now - t < 600) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      last.set(el, now);
    }, true);
  }
  function wireSimpleBills() {
    const box = $("simpleBills"); if (!box) return;
    box.addEventListener("click", (e) => {
      const pb = e.target.closest("[data-spaid]");
      if (pb) { const row = pb.closest(".s-row"); pb.disabled = true; payBill(pb.dataset.spaid, pb, row, true); return; }
      const o = e.target.closest("[data-sopen]"); if (o) { simpleBillEdit(o.dataset.sopen); return; }
      if (e.target.closest("[data-sadd]")) { simpleBillEdit(null); return; }
      if (e.target.closest("[data-trash]")) { trashModal(); return; }
      const io = e.target.closest("[data-siou]"); if (io) { const x = iouOpen().find((y) => y.id === io.dataset.siou); if (x) iouPayModal(x); return; }
      const jr = e.target.closest("[data-sjar]"); if (jr) { goalSheet(jr.dataset.sjar); return; }
    });
    box.addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches("[data-paidgrp]")) { U.paidOpen = e.target.open; write(KEY_U, U); } }, true);
    swipeRows(box, (ref, row) => { if (row.dataset.swUn) unpayBill(ref, row); else payBill(ref, row.querySelector(".sw-paid"), row, true); }, (id) => simpleBillEdit(id));
  }
  function wireBills() {
    wireSimpleBills();
    wireNoDoubleTap();
    $("billsList").addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches("[data-paidgrp]")) { U.paidOpen = e.target.open; write(KEY_U, U); } }, true);
    // Filter & sort: chips remove one filter, the sort menu changes the order.
    const bvClick = (e) => {
      const x = e.target.closest("[data-bfx]");
      if (x) { const [g, k] = x.dataset.bfx.split(":"), v = billsView(); if (g === "yearly") v.yearly = "mix"; else v[g] = v[g].filter((y) => y !== k); bvSave(v); renderBillsList(); return; }
      const b = e.target.closest("[data-bf]"); if (!b) return;
      if (b.dataset.bf === "open") billsFilterSheet();
      else if (b.dataset.bf === "clear") { const v = billsView(); bvSave({ sort: v.sort, yearly: v.yearly }); renderBillsList(); }
    };
    $("billsBar").addEventListener("click", bvClick);
    $("billsBar").addEventListener("change", (e) => { if (!e.target.matches("[data-bfsort]")) return; const v = billsView(); v.sort = e.target.value; bvSave(v); renderBillsList(); });
    qsa(".bl-view button").forEach((x) => x.addEventListener("click", () => {
      if (blView() === x.dataset.blview) return;
      if (billOpen) closeBillEditor();
      U.blView = x.dataset.blview; save(); renderBillsList(); renderBills();
    }));
    $("billsCalBtn").addEventListener("click", () => { U.billsCal = !U.billsCal; billsCalDay = null; save(); renderBills(); });
    swipeMonths($("billsCal"), (d) => { const was = billsMonthDn(); U.billsMonth = T.dstr(T.addMonths(was, d)); save(); renderBills(); });
    $("billsCal").addEventListener("click", (e) => {
      if (Date.now() - ($("billsCal")._noClick || 0) < 450) return;
      const c = e.target.closest("[data-bcday]"); if (!c) return;
      const dn = +c.dataset.bcday;
      billsCalDay = billsCalDay === dn ? null : dn;
      renderBills();
    });
    $("billsPrev").addEventListener("click", () => { U.billsMonth = T.dstr(T.addMonths(billsMonthDn(), -1)); save(); renderBills(); });
    $("billsNext").addEventListener("click", () => { U.billsMonth = T.dstr(T.addMonths(billsMonthDn(), 1)); save(); renderBills(); });
    $("billAdd").addEventListener("click", () => {
      closeBillEditor();
      const id = "b" + Date.now().toString(36);
      S.bills = (S.bills || []).concat([{ id, name: "", amount: "", due: 1, freq: "month", updated: Date.now() }]);
      billOpen = id;
      changed(); renderBillsList(); renderBills();
      const row = document.querySelector("#billsList .bill-edit.open"); if (row) { row.querySelector("input").focus(); row.scrollIntoView({ block: "nearest" }); }
    });
    const edit = (e) => {
      const row = e.target.closest(".bill-edit"); if (!row) return;
      const b = (S.bills || []).find((x) => x.id === row.dataset.id); if (!b) return;
      const f = e.target.dataset.f;
      if (f === "notes") { if (e.type === "input") noteTyped(e.target, b, e.isComposing); return; }
      if (f === "every" || f === "unit") {
        const was = T.billEvery(b);
        if (f === "unit") { if (e.type !== "change") return; b.unit = e.target.value; }
        else {
          const n = Math.round(+e.target.value);
          if (e.type === "input" && (!(n >= 1) || T.billEvery(Object.assign({}, b, { every: n })).n !== n)) return; // still typing
          b.every = n;
        }
        const ev = T.billEvery(b); b.every = ev.n; b.unit = ev.unit;
        if (ev.n === was.n && ev.unit === was.unit && e.type === "input") return;
        b.updated = Date.now(); S.updatedAt = Date.now(); save();
        if (e.type === "change") renderBillsList();
        renderBills();
        return;
      }
      if (f === "name") b.name = e.target.value.slice(0, 40);
      else if (f === "amount") {
        b.amount = e.target.value === "" ? "" : Math.max(0, +e.target.value || 0);
        // A payment plan keeps its counts (as the editor shows them) when the payment changes.
        const nI = row.querySelector('[data-f="planN"]'), mI = row.querySelector('[data-f="planMade"]');
        if (nI && mI && b.balType === "plan" && nI.value !== "" && mI.value !== "") { T.planSet(b, +nI.value, +mI.value, S, today()); const pn = row.querySelector(".be-plannote"); if (pn) pn.innerHTML = planNote(b); }
      }
      else if (f === "planOn") {
        if (e.type !== "change") return;
        if (e.target.checked) { const x = T.billBalance(b, S, today()); T.planSet(b, x && !x.open && x.schedule.length >= 2 ? x.schedule.length : 4, 0, S, today()); }
        else ["balance", "balAsOf", "balType", "balEnd", "planN"].forEach((k) => delete b[k]);
        b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        const sw = document.querySelector('#billsList .bill-edit.open [data-f="planOn"]'); if (sw) sw.focus();
        return;
      }
      else if (f === "planN" || f === "planMade") {
        const nI = row.querySelector('[data-f="planN"]'), mI = row.querySelector('[data-f="planMade"]');
        const n = Math.round(+nI.value), made = Math.round(+mI.value);
        if (nI.value === "" || mI.value === "" || !(n >= 2) || !(made >= 0)) { if (e.type === "change") { const p = T.billPlan(b, S, today()); if (p) { nI.value = p.n; mI.value = p.made; } } return; } // still typing
        T.planSet(b, n, Math.min(made, n), S, today());
        if (e.type === "change") { const p = T.billPlan(b, S, today()); if (p) { nI.value = p.n; mI.value = p.made; } }
        const pn = row.querySelector(".be-plannote"); if (pn) pn.innerHTML = planNote(b);
      }
      else if (f === "trialOn" || f === "trial") {
        if (e.type !== "change") return;
        if (f === "trialOn") { if (e.target.checked) T.trialSet(b, T.dstr(today() + 7)); else { delete b.trial; delete b.trialKept; } }
        else if (e.target.value && T.dnum(e.target.value) != null) T.trialSet(b, e.target.value);
        else { e.target.value = b.trial || ""; return; } // a date is needed while it's a trial
        b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        const sw = document.querySelector(`#billsList .bill-edit.open [data-f="${f}"]`); if (sw) sw.focus();
        return;
      }
      else if (f === "splitPart") {
        const sp = T.billSplit(b);
        if (!sp || sp.how !== "set") return;
        const v = e.target.value, u = e.target.dataset.u;
        sp.parts = sp.parts || {};
        if (v === "" || !(+v >= 0)) delete sp.parts[u]; else sp.parts[u] = Math.round(+v * 100) / 100;
        b.split = sp;
        const n = row.querySelector(".be-splitnote"); if (n) n.innerHTML = splitNote(b);
      }
      else if (f === "splitOn" || f === "splitPayer") {
        if (e.type !== "change") return;
        if (f === "splitOn") { if (e.target.checked) b.split = { how: "even", payer: (U.msgMe || {}).id || "", from: splitFromFor(b) }; else delete b.split; }
        else { const sp = T.billSplit(b); if (!sp) return; sp.payer = e.target.value; b.split = sp; }
        b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        const sw = document.querySelector(`#billsList .bill-edit.open [data-f="${f}"]`); if (sw) sw.focus();
        return;
      }
      else if (f === "due") b.due = +e.target.value;
      else if (f === "due2") b.due2 = +e.target.value;
      else if (f === "start") { if (e.target.value) b.start = e.target.value; }
      else if (f === "autopay") b.autopay = e.target.checked;
      else if (f === "cat") { if (e.type !== "change") return; if (e.target.value) b.cat = e.target.value; else delete b.cat; b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills(); return; } // redraw: "More options" names it
      else if (f === "link") {
        const v = e.target.value.trim().slice(0, 300);
        if (v) b.link = v; else delete b.link;
        // Tidy it ("chase.com" -> "https://chase.com") once you're done typing.
        if (e.type === "change" && T.billLink(b.link)) { b.link = T.billLink(b.link); e.target.value = b.link; }
      }
      else if (f === "balType" || f === "balEnd") {
        if (f === "balType") { b.balType = e.target.value; if (b.balType === "end" && !b.balEnd) { const x = T.billBalance(Object.assign({}, b, { balType: "fixed" }), S, today()); if (x && x.payoffDn != null) b.balEnd = T.dstr(x.payoffDn); } }
        else if (e.target.value) b.balEnd = e.target.value;
        b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        return;
      }
      else if (f === "expireOn" || f === "expires") {
        if (e.type !== "change") return;
        if (f === "expireOn") { if (e.target.checked) b.expires = T.dstr(expDefault(b)); else delete b.expires; }
        else if (e.target.value && T.dnum(e.target.value) != null) b.expires = e.target.value;
        else { e.target.value = b.expires || ""; return; } // a date is needed while it's cancelled
        b.updated = Date.now(); S.updatedAt = Date.now(); save();
        if (f === "expires") { const n = row.querySelector(".be-expnote"); if (n) n.innerHTML = expNote(b); row.querySelector(".be-expbox").classList.toggle("gone", expGone(b)); renderBills(); return; }
        renderBillsList(); renderBills();
        const sw = document.querySelector('#billsList .bill-edit.open [data-f="expireOn"]'); if (sw) sw.focus();
        return;
      }
      else if (f === "noDate") {
        if (e.type !== "change") return;
        if (e.target.checked) b.noDate = true; else delete b.noDate;
        b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        return;
      }
      else if (f === "limit") b.limit = e.target.value === "" ? "" : Math.max(0, +e.target.value || 0);
      else if (f === "balance") {
        if (e.target.value === "") { delete b.balance; delete b.balAsOf; }
        else Object.assign(b, T.balanceToSet(b, Math.max(0, +e.target.value || 0), S, today()));
        if (e.type === "change") { b.updated = Date.now(); S.updatedAt = Date.now(); save(); const v = e.target.value; renderBillsList(); renderBills(); const i = document.querySelector('#billsList .open [data-f="balance"]'); if (i && document.activeElement !== i) i.value = v; return; }
      }
      else if (f === "freq") {
        if (e.type !== "change") return;
        b.freq = e.target.value;
        if (b.freq === "custom") { const ev = T.billEvery(Object.assign({ every: 4, unit: "week" }, b)); b.every = ev.n; b.unit = ev.unit; }
        else { delete b.every; delete b.unit; }
        if (["biweekly", "bimonth", "quarter", "half", "year", "once", "custom"].indexOf(b.freq) >= 0) b.start = billStartFor(b);
        if (b.freq === "twice" && !b.due2) b.due2 = (+b.due || 1) <= 15 ? (+b.due || 1) + 14 : (+b.due || 1) - 14;
        b.updated = Date.now();
        S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        return;
      }
      b.updated = Date.now();
      S.updatedAt = Date.now(); save(); renderBills(); // keep the editor (and its focus) as is
    };
    $("iouBody").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".iou-main[role=button]")) { e.preventDefault(); e.target.click(); } });
    $("iouBody").addEventListener("click", (e) => {
      if (e.target.closest("[data-iou-acct]")) { openMessages(); return; }
      const spd = e.target.closest("[data-spaid]");
      if (spd) {
        const x = splitOwed().find((y) => y.id === spd.dataset.spaid), b = x && (S.bills || []).find((y) => y.id === x.billId);
        if (b && b.shared) { buzz(12); sbPartMark(b, x.tick, x.user, true); toast(x.dir === "owes_me" ? `Marked ${msgName(x.with)}'s part of “${b.name}” paid. 🤝` : `Marked your part of “${b.name}” paid. 🤝`); }
        return;
      }
      const b = e.target.closest("[data-iact]");
      if (!b) { const r = e.target.closest(".iou-row.tap"); if (r) { iouOpenId = iouOpenId === r.dataset.iou ? null : r.dataset.iou; renderIous(); } return; }
      if (b.dataset.iact === "add") { iouAddModal(); return; }
      const x = (U.ious || []).find((y) => y.id === b.closest("[data-iou]").dataset.iou); if (!x) return;
      if (b.dataset.iact === "pay") iouPayModal(x);
      else if (b.dataset.iact === "edit") iouEditModal(x);
      else if (b.dataset.iact === "share") iouShareModal(x);
      else if (b.dataset.iact === "view") iouViewModal(x);
      else if (b.dataset.iact === "leave") iouLeaveModal(x);
      else if (b.dataset.iact === "settle") iouSend(x, { settle: true }, () => `Settled with ${msgName(x.with)}. 🤝`);
      else if (b.dataset.iact === "reopen") iouSend(x, { reopen: true }, (n) => `Reopened: ${M(n.amount)} owed.`);
    });
    // A tap anywhere outside the open bill closes it (not while a window is open on top).
    document.addEventListener("click", (e) => {
      if (!billExp.size || (modal && !$("modalWrap").classList.contains("hidden"))) return;
      if (e.target.closest && e.target.closest("#billsBar")) return;
      const row = e.target.closest && e.target.closest("[data-id]");
      if (row && billExp.has(row.dataset.id)) return;
      if (e.target.closest && e.target.closest("#modalWrap")) return;
      billExp.clear(); renderBillsList();
    });
    $("billsList").addEventListener("input", edit);
    $("billsList").addEventListener("change", edit);
    // 12.18: Undo for a new amount: what it was when you started typing, offered once you're done with the box.
    const amtWas = new Map();
    $("billsList").addEventListener("focusin", (e) => { const a = e.target.closest && e.target.closest('[data-f="amount"]'); const r = a && a.closest(".bill-edit"); if (r && !amtWas.has(r.dataset.id)) { const b = (S.bills || []).find((x) => x.id === r.dataset.id); if (b) amtWas.set(b.id, b.amount); } });
    $("billsList").addEventListener("change", (e) => {
      const a = e.target.closest && e.target.closest('[data-f="amount"]'), r = a && a.closest(".bill-edit"); if (!r || !amtWas.has(r.dataset.id)) return;
      const was = amtWas.get(r.dataset.id), b = (S.bills || []).find((x) => x.id === r.dataset.id); amtWas.delete(r.dataset.id);
      if (b && was !== "" && was != null && b.amount !== "" && +was !== +b.amount) amountUndo(b, was);
    });
    // 12.18: press and hold a bill to pick several, then mark them all paid together.
    let hold = null;
    const unhold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
    $("billsList").addEventListener("pointerdown", (e) => {
      if (billSel.on || e.button > 0 || billOpen) return;
      const row = e.target.closest(".bill-edit.closed[data-selr]");
      if (!row || e.target.closest("input, select, textarea, a, .be-more")) return;
      unhold();
      hold = { x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; $("billsList").dispatchEvent(new Event("pointercancel")); selStart(row.dataset.id); }, 550) };
    });
    $("billsList").addEventListener("pointermove", (e) => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) unhold(); });
    $("billsList").addEventListener("pointerup", unhold);
    $("billsList").addEventListener("pointercancel", unhold);
    $("billsList").addEventListener("contextmenu", (e) => { if (billSel.on || hold) e.preventDefault(); });
    // While picking, a tap picks or un-picks a bill (and nothing else happens).
    $("billsList").addEventListener("click", (e) => {
      if (!billSel.on) return;
      const row = e.target.closest(".bill-edit.closed"); if (!row) return;
      e.preventDefault(); e.stopPropagation();
      if (billSel.eat) { billSel.eat = false; return; }
      if (!row.dataset.selr) { toast("That one has nothing to pay right now."); return; }
      const id = row.dataset.id;
      if (billSel.ids.has(id)) billSel.ids.delete(id); else billSel.ids.add(id);
      row.classList.toggle("sel", billSel.ids.has(id)); buzz(6); selBar();
    }, true);
    noteWire($("billsList"));
    $("billsList").addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !e.target.dataset || !e.target.dataset.f) return;
      if (e.target.dataset.f === "name") { e.preventDefault(); const a = e.target.closest(".bill-edit").querySelector('[data-f="amount"]'); if (a) a.focus(); }
      else if (e.target.dataset.f === "amount") { e.preventDefault(); e.target.blur(); }
    });
    $("billsList").addEventListener("click", (e) => {
      if (e.target.closest("[data-bf]")) { bvClick(e); return; }
      const nst = e.target.closest("[data-nst]");
      if (nst) { noteStyleTap(nst); return; }
      const nh = e.target.closest("[data-nhist]");
      if (nh) { const b = (S.bills || []).find((x) => x.id === nh.dataset.nhist); if (b) noteHistModal(b); return; }
      const nl = e.target.closest("[data-notelink]");
      if (nl) { e.preventDefault(); const b = (S.bills || []).find((x) => x.id === nl.closest("[data-id]").dataset.id); noteLinkOpen(b, nl.href); return; }
      if (e.target.closest("[data-trash]")) { trashModal(); return; }
      const mo = e.target.closest("[data-mo]");
      if (mo) { billMonthTap(mo); return; }
      const pzb = e.target.closest("[data-pause],[data-resume]");
      if (pzb) { const b = (S.bills || []).find((x) => x.id === (pzb.dataset.pause || pzb.dataset.resume)); if (b) { if (pzb.dataset.pause) billPauseModal(b); else resumeBill(b); } return; }
      const bo = e.target.closest("[data-beopt]");
      if (bo) { const id = bo.dataset.beopt, on = !beOpts.has(id); if (on) beOpts.add(id); else beOpts.delete(id); bo.setAttribute("aria-expanded", on); const box = bo.nextElementSibling; if (box) box.classList.toggle("hidden", !on); return; }
      const ex = e.target.closest("[data-exp]");
      // One bill open at a time: opening one closes the others.
      if (ex) { const id = ex.dataset.exp, was = billExp.has(id); billExp.clear(); if (!was) billExp.add(id); renderBillsList(); return; }
      const op = e.target.closest("[data-open]");
      if (op) { closeBillEditor(); billOpen = op.dataset.open; renderBillsList(); renderBills(); const r = document.querySelector("#billsList .bill-edit.open"); if (r) r.scrollIntoView({ block: "nearest" }); return; }
      const pl = e.target.closest("[data-paylink]");
      if (pl) { e.preventDefault(); const b = (S.bills || []).find((x) => x.id === pl.dataset.paylink); if (b) payLinkOpen(b, pl.href); return; }
      const tk = e.target.closest("[data-trkeep],[data-trcancel]");
      if (tk) { const b = (S.bills || []).find((x) => x.id === (tk.dataset.trkeep || tk.dataset.trcancel)); if (b) { holdBill(b.id); trialDecide(b, !!tk.dataset.trkeep); } return; }
      const rvb = e.target.closest("[data-revive]");
      if (rvb) { const b = (S.bills || []).find((x) => x.id === rvb.dataset.revive); if (b && canRevive(b)) { holdBill(b.id); reviveBill(b, rvb); } return; }
      const rsb = e.target.closest("[data-restart]");
      if (rsb) { const b = (S.bills || []).find((x) => x.id === rsb.dataset.restart), ref = cxPaid(b); if (ref) { holdBill(b.id); reviveBill(b, rsb, null, ref); } return; }
      const mk = e.target.closest("[data-mkpaid],[data-mkunpaid]");
      if (mk) {
        holdBill((mk.dataset.mkpaid || mk.dataset.mkunpaid || "").split("|")[1]);
        if (mk.dataset.mkpaid) { payBill(mk.dataset.mkpaid, mk); return; }
        unpayBill(mk.dataset.mkunpaid);
        return;
      }
      if (e.target.closest("[data-done]")) { closeBillEditor(); renderBillsList(); renderBills(); sbQueue(0); return; }
      const hs = e.target.closest("[data-hist]");
      if (hs) { const b = (S.bills || []).find((x) => x.id === hs.dataset.hist); if (b) billHistory(b); return; }
      const pt = e.target.closest("[data-partbill]");
      if (pt) { const b = (S.bills || []).find((x) => x.id === pt.dataset.partbill); if (b) partModal(b); return; }
      // 12.18: pin to the top, and copy a bill.
      const nd = e.target.closest("[data-nudge]");
      if (nd) { const b = (S.bills || []).find((x) => x.id === nd.dataset.nudge); if (b) nudgeSend(b, nd); return; }
      const lw = e.target.closest("[data-lookwhy]");
      if (lw) { const b = (S.bills || []).find((x) => x.id === lw.dataset.lookwhy); if (b) toast(lookWords(b)); return; }
      const ls = e.target.closest("[data-lookset]");
      if (ls) { const b = (S.bills || []).find((x) => x.id === ls.dataset.lookset); if (b) lookSetModal(b); return; }
      const pn = e.target.closest("[data-pinbill]");
      if (pn) {
        const b = (S.bills || []).find((x) => x.id === pn.dataset.pinbill); if (!b) return;
        const on = !billPinned(b); setPin(b.id, on); changed(); renderBillsList();
        toast(on ? `${b.name || "The bill"} is pinned to the top.` : `${b.name || "The bill"} isn't pinned anymore.`); return;
      }
      const cpb = e.target.closest("[data-copybill]");
      if (cpb) {
        const b = (S.bills || []).find((x) => x.id === cpb.dataset.copybill); if (!b) return;
        closeBillEditor(); const c = billCopy(b); billOpen = c.id; changed(); renderBillsList(); renderBills();
        const r = document.querySelector("#billsList .bill-edit.open"); if (r) { r.scrollIntoView({ block: "nearest" }); const n = r.querySelector('[data-f="name"]'); if (n) n.focus(); }
        toast("Copied. The copy is yours alone, so change what you like."); return;
      }
      const ic = e.target.closest("[data-icon]");
      if (ic) { const b = (S.bills || []).find((x) => x.id === ic.dataset.icon); if (b) billIconModal(b); return; }
      const sh = e.target.closest("[data-share]");
      if (sh) { const b = (S.bills || []).find((x) => x.id === sh.dataset.share); if (b) sbShareModal(b); return; }
      // 12.13: split evenly or by set amounts (set amounts start from the even ones).
      const shw = e.target.closest("[data-splithow]");
      if (shw) {
        const row = shw.closest(".bill-edit"), b = row && (S.bills || []).find((x) => x.id === row.dataset.id), sp = b && T.billSplit(b);
        if (!sp || sp.how === shw.dataset.splithow) return;
        sp.how = shw.dataset.splithow;
        if (sp.how === "set") sp.parts = T.splitShares({ how: "even", payer: sp.payer }, sbPeople(b).map((p) => p.id), +b.amount || 0); else delete sp.parts;
        b.split = sp; b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
        const nb = document.querySelector(`#billsList .bill-edit.open [data-splithow="${sp.how}"]`); if (nb) nb.focus();
        return;
      }
      const rm = e.target.closest("[data-rm]"); if (!rm) return;
      const b = (S.bills || []).find((x) => x.id === rm.dataset.rm);
      if (b && b.shared) { sbRemoveModal(b); return; }
      if (b && !billReal(b)) { S.bills = (S.bills || []).filter((x) => x !== b); if (billOpen === b.id) billOpen = null; changed(); renderBillsList(); renderBills(); return; }
      if (b) billDelete(b);
    });
    // Your bills: swipe right = paid (unpaid again if it's paid; a cancelled one starts again), left = edit.
    swipeRows($("billsList"), (ref, row) => {
      holdBill(row.dataset.swL);
      if (row.dataset.swRv) { const b = (S.bills || []).find((x) => x.id === ref.slice(3)); if (b && canRevive(b)) reviveBill(b, row.querySelector(".sw-paid"), row); return; }
      if (row.dataset.swUn) unpayBill(ref, row); else payBill(ref, row.querySelector(".sw-paid"), row, true);
    }, (id) => {
      closeBillEditor(); billExp.clear(); billOpen = id; renderBillsList(); renderBills();
      const r = qs("#billsList .bill-edit.open"); if (r) r.scrollIntoView({ block: "nearest" });
    });
    // Swipe a bill line: right flips it (paid / not paid), left = not paid. Vertical moves still scroll.
    let sw = null, swClick = false;
    const box = $("billsSummary");
    box.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".bill-line"); if (!el || e.button > 0) return;
      sw = { el, cb: el.querySelector("input[data-paid]"), x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
    });
    box.addEventListener("pointermove", (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        if (Math.abs(dx) < 12) return;
        sw.on = true; sw.el.classList.add("swiping");
        try { sw.el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      sw.dx = Math.max(-110, Math.min(110, dx));
      sw.el.style.transform = `translateX(${sw.dx}px)`;
      const ck = !!(sw.cb && sw.cb.checked);
      sw.el.classList.toggle("sw-pay", sw.dx > 70 && !ck);
      sw.el.classList.toggle("sw-unpay", sw.dx > 70 && ck);
      sw.el.classList.toggle("sw-undo", sw.dx < -70);
    });
    const swEnd = () => {
      if (!sw) return;
      const { el, dx, on } = sw; sw = null;
      if (!on) return;
      swClick = true; setTimeout(() => { swClick = false; }, 350);
      el.classList.remove("swiping", "sw-pay", "sw-unpay", "sw-undo"); el.style.transform = "";
      if (Math.abs(dx) <= 70) return;
      const cb = el.querySelector("input[data-paid]"); if (!cb) return;
      const want = dx > 0 ? !cb.checked : false;
      if (cb.checked === want) return;
      cb.checked = want;
      if (!U.swipeTip) U.swipeTip = 1;
      buzz(15);
      cb.dispatchEvent(new Event("change", { bubbles: true }));
    };
    box.addEventListener("pointerup", swEnd);
    box.addEventListener("pointercancel", () => { if (sw) { sw.el.classList.remove("swiping", "sw-pay", "sw-unpay", "sw-undo"); sw.el.style.transform = ""; sw = null; } });
    // A swipe ends with a click on the label: don't let it flip the box back.
    box.addEventListener("click", (e) => { if (swClick && e.target.closest(".bill-line")) { e.preventDefault(); e.stopPropagation(); swClick = false; } }, true);
    $("billsSummary").addEventListener("change", (e) => {
      const k = e.target.dataset && e.target.dataset.paid; if (!k) return;
      const p = T.parts(billsMonthDn()), key = `${p.y}-${String(p.m).padStart(2, "0")}`, before = monthAllPaid(null, key);
      const how = setBillPaid(key, k, e.target.checked);
      if (e.target.checked && !before && monthAllPaid(null, key)) allPaidParty(key, e.target);
      else if (e.target.checked) celebrate(e.target);
      if (how === "undone") toast(undoneMsg((S.bills || []).find((x) => x.id === k.split("@")[0])));
      changed(); renderBills();
    });
  }

  // "chase.com" from a pay link, so people see where it goes before they tap.
  function linkHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (_) { return "the pay page"; } }
  function payLinkOpen(b, link) {
    const host = linkHost(link), mine = !b.shared || !b.shared.by || b.shared.by === (U.msgMe || {}).id;
    openModal("Open the pay page?", `<p>This opens <b>${esc(host)}</b> in your browser.</p><p class="muted small link-full">${esc(link)}</p>
      <p class="muted small">${b.shared ? "Anyone this bill is shared with can change its pay link. " : ""}Only pay if the address is the company you expect. Timely never asks for card numbers or passwords.</p>`,
      [{ label: `Open ${host}`, act: () => { closeModal(); window.open(link, "_blank", "noopener,noreferrer"); } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    return mine;
  }
  /* ---------- Bill notes ----------
     Every bill can have notes: plain text with styles over it (bold, italic, underline, struck out, 5 highlight
     colors) kept as ranges in b.notesFmt, when they were written and last changed (notesMade, notesAt), by who on
     shared bills (notesBy), and the 10 versions before (notesHist). The editor is a contenteditable box; what's in it
     is read back as text and ranges (noteRead), so no markup from the browser is ever saved. */
  const NOTE_HL_NAMES = { hy: "yellow", hg: "green", hb: "blue", hp: "pink", ho: "orange" };
  const NOTE_BLOCK = /^(DIV|P|LI|UL|OL|H[1-6]|BLOCKQUOTE|PRE)$/;
  const noteMe = () => (U.msgMe ? msgName(U.msgMe) : "");
  const noteWho = (by) => (by && by === noteMe() ? "you" : by || "someone");
  // "today at 3:05 PM", "yesterday at 9:12 AM", "Dec 20 at 3:05 PM", "Dec 20, 2025 at 3:05 PM"
  function noteWhen(ms) {
    const d = new Date(ms), now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return `today at ${t}`;
    if (d.toDateString() === y.toDateString()) return `yesterday at ${t}`;
    return `${d.toLocaleDateString([], d.getFullYear() === now.getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" })} at ${t}`;
  }
  // "Written Dec 20 at 3:05 PM · edited today at 9:12 AM by sam"
  function noteMetaHtml(b) {
    if (!b.notes) return "";
    const made = +b.notesMade > 0 ? +b.notesMade : 0, at = +b.notesAt > 0 ? +b.notesAt : made;
    if (!made && !at) return "";
    const by = b.shared && b.notesBy ? ` by <b>${esc(noteWho(b.notesBy))}</b>` : "";
    if (made && at - made < 60e3) return `Written ${esc(noteWhen(made))}${by}`;
    return `${made ? `Written ${esc(noteWhen(made))} · edited` : "Edited"} ${esc(noteWhen(at))}${by}`;
  }
  const noteMetaLine = (b) => {
    const n = T.noteHist(b.notesHist).length;
    return [noteMetaHtml(b), n ? `<button type="button" class="link-btn" data-nhist="${esc(b.id)}">${ico("history", "mi-ic")} Note history (${n})</button>` : ""].filter(Boolean).join(" · ");
  };
  function noteMetaUpdate(ed, b) {
    const box = ed.closest(".be-notes"), x = box && box.querySelector(".note-meta");
    if (!x) return;
    const h = noteMetaLine(b);
    if (x._h !== h) { x._h = h; x.innerHTML = h; }
  }
  // The note as HTML: a <div> for each line, styled pieces in spans, links tappable (not in the editor).
  function noteSegHtml(g) {
    const cls = ["b", "i", "u", "s"].filter((k) => g[k]).map((k) => "n-" + k).concat(g.hl ? ["n-" + g.hl] : []);
    const h = cls.length ? `<span class="${cls.join(" ")}">${esc(g.text)}</span>` : esc(g.text);
    return g.href ? `<a class="n-link" href="${esc(g.href)}" target="_blank" rel="noopener noreferrer" data-notelink="1">${h}</a>` : h;
  }
  function noteHtml(text, fmt, edit) {
    const lines = [[]];
    T.noteSegs(text, fmt, edit).forEach((g) => g.text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length - 1].push(Object.assign({}, g, { text: part }));
    }));
    if (lines.length === 1 && !lines[0].length) return "";
    return lines.map((ln) => `<div>${ln.length ? ln.map(noteSegHtml).join("") : "<br>"}</div>`).join("");
  }
  // Shown when the bill is open in the list.
  function noteView(b) {
    if (!b.notes) return "";
    const m = noteMetaHtml(b);
    return `<div class="be-note"><div class="note-text">${noteHtml(b.notes, b.notesFmt)}</div>${m ? `<small class="muted">${ico("note", "mi-ic")} ${m}</small>` : ""}</div>`;
  }
  // In the bill's editor: the style buttons, the note, when it was written and its history.
  function noteEditor(b) {
    const tools = [["b", "<b>B</b>", "Bold"], ["i", "<i>I</i>", "Italic"], ["u", "<u>U</u>", "Underline"], ["s", "<s>S</s>", "Strike out"]]
      .map(([k, l, a]) => `<button type="button" class="nt nt-${k}" data-nst="${k}" aria-label="${a}" title="${a}">${l}</button>`).join("");
    const colors = T.NOTE_HL.map((k) => `<button type="button" class="nt nt-hl nt-${k}" data-nst="${k}" aria-label="Highlight ${NOTE_HL_NAMES[k]}" title="Highlight ${NOTE_HL_NAMES[k]}"></button>`).join("")
      + `<button type="button" class="nt nt-x" data-nst="x" aria-label="Take the styles off" title="Take the styles off">Clear</button>`;
    return `<div class="be-notes${b.notes ? " ed-on" : ""}"><span class="be-lbl">${ico("note", "mi-ic")} Notes <span class="muted small">(optional: anything else to remember)</span></span>
      <div class="note-tools" role="toolbar" aria-label="Text styles"><span class="nt-grp">${tools}</span><span class="nt-grp">${colors}</span></div>
      <div class="note-ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Notes for ${esc(b.name || "this bill")}" data-f="notes" data-ph="Who to call, what it covers, confirmation numbers…" spellcheck="true" autocapitalize="sentences">${noteHtml(b.notes, b.notesFmt, true)}</div>
      <div class="note-meta muted small">${noteMetaLine(b)}</div>
      <small class="muted note-tip">Select words, then tap a style. ${b.shared ? "Everyone it's shared with sees the notes and can change them. " : ""}Don't put passwords or full card numbers here.</small></div>`;
  }
  // What's in the editor, as text and style ranges (and where the selection is in that text, if it's in there).
  // A <div> (or <p>) is a line; a <br> is a line break unless it's the last thing in its line (the browser's
  // placeholder for an empty line). Styles come from our classes and from tags or styles a browser may add.
  function noteRead(root) {
    const sel = window.getSelection ? window.getSelection() : null;
    const pts = sel && sel.rangeCount && root.contains(sel.anchorNode) && root.contains(sel.focusNode) ? [[sel.anchorNode, sel.anchorOffset], [sel.focusNode, sel.focusOffset]] : null;
    const at = [null, null], fmt = [];
    let text = "", need = false, started = false;
    const mark = (node, off) => { if (pts) pts.forEach((p, k) => { if (at[k] == null && p[0] === node && p[1] === off) at[k] = text.length + (need ? 1 : 0); }); };
    const deco = (cs) => String(cs.textDecorationLine || cs.textDecoration || "");
    const styles = (el, st) => {
      const o = Object.assign({}, st), c = el.classList, tg = el.tagName, cs = el.style || {};
      if (c.contains("n-b") || tg === "B" || tg === "STRONG" || cs.fontWeight === "bold" || +cs.fontWeight >= 600) o.b = 1;
      if (c.contains("n-i") || tg === "I" || tg === "EM" || cs.fontStyle === "italic") o.i = 1;
      if (c.contains("n-u") || tg === "U" || /underline/.test(deco(cs))) o.u = 1;
      if (c.contains("n-s") || tg === "S" || tg === "STRIKE" || tg === "DEL" || /line-through/.test(deco(cs))) o.s = 1;
      T.NOTE_HL.forEach((k) => { if (c.contains("n-" + k)) o.hl = k; });
      if (tg === "MARK" && !o.hl) o.hl = "hy";
      return o;
    };
    const lastInLine = (n) => {
      for (; n && n !== root; n = n.parentNode) {
        for (let x = n.nextSibling; x; x = x.nextSibling) if (x.nodeType === 1 || (x.nodeType === 3 && x.nodeValue.replace(/\u200b/g, ""))) return false;
        if (n.parentNode === root || NOTE_BLOCK.test(n.parentNode.tagName || "")) return true;
      }
      return true;
    };
    const walk = (node, st) => {
      let i = 0;
      for (let n = node.firstChild; n; n = n.nextSibling, i++) {
        mark(node, i);
        if (n.nodeType === 3) {
          const v = n.nodeValue, clean = v.replace(/\u200b/g, "");
          if (clean && need) { text += "\n"; need = false; }
          if (pts) pts.forEach((p, k) => { if (at[k] == null && p[0] === n) at[k] = text.length + v.slice(0, p[1]).replace(/\u200b/g, "").length; });
          if (!clean) continue;
          const a = text.length;
          text += clean; started = true;
          ["b", "i", "u", "s"].forEach((k) => { if (st[k]) fmt.push([a, text.length, k]); });
          if (st.hl) fmt.push([a, text.length, st.hl]);
        } else if (n.nodeType === 1) {
          if (n.tagName === "BR") {
            if (need) { text += "\n"; need = false; }
            if (!lastInLine(n)) text += "\n";
            started = true;
            continue;
          }
          const blk = NOTE_BLOCK.test(n.tagName);
          if (blk) { if (started && (need || (text && text[text.length - 1] !== "\n"))) text += "\n"; need = false; started = true; }
          walk(n, styles(n, st));
          if (blk) need = true;
        }
      }
      mark(node, i);
    };
    walk(root, {});
    return { text, fmt, sel: at[0] != null && at[1] != null ? [Math.min(at[0], at[1]), Math.max(at[0], at[1])] : null };
  }
  // Select letters from..to of the note just drawn in the editor.
  function noteSelect(ed, from, to) {
    const pos = (p) => {
      const lines = Array.from(ed.children);
      let off = 0;
      for (let i = 0; i < lines.length; i++) {
        const len = lines[i].textContent.length;
        if (p <= off + len || i === lines.length - 1) {
          let r = Math.max(0, p - off);
          const w = document.createTreeWalker(lines[i], NodeFilter.SHOW_TEXT);
          for (let t = w.nextNode(); t; t = w.nextNode()) { if (r <= t.nodeValue.length) return [t, r]; r -= t.nodeValue.length; }
          return [lines[i], 0];
        }
        off += len + 1;
      }
      return [ed, 0];
    };
    const a = pos(from), z = pos(to), rg = document.createRange(), sel = window.getSelection();
    rg.setStart(a[0], a[1]); rg.setEnd(z[0], z[1]);
    sel.removeAllRanges(); sel.addRange(rg);
  }
  // Save a change to the notes. The version from before you started goes in the note history once you're done
  // (noteDone), however many changes you made. Until then it's kept on this phone (U.noteBase), so it isn't lost if
  // the app closes first. keep: an older version put back, which goes in right away, after what was there.
  function noteSet(b, text, fmt, keep) {
    U.noteBase = U.noteBase || {};
    if (keep) noteDone(b);
    else if (!Object.prototype.hasOwnProperty.call(U.noteBase, b.id)) U.noteBase[b.id] = T.noteVer(b);
    if (!T.noteChange(b, text, fmt, Date.now(), b.shared ? noteMe() : "", keep, !keep)) return false;
    if (keep && b.shared) noteKeep.add(b.id);
    b.updated = Date.now(); S.updatedAt = Date.now(); save(); renderBills();
    return true;
  }
  function noteDone(b) {
    if (!U.noteBase || !Object.prototype.hasOwnProperty.call(U.noteBase, b.id)) return;
    const base = U.noteBase[b.id];
    delete U.noteBase[b.id];
    T.noteCommit(b, base, Date.now());
  }
  let noteSel = { ed: null, r: null }; // the last words selected in a note, for style buttons that take the focus
  function noteTyped(ed, b, composing) {
    const r = noteRead(ed), d = T.cleanNoteDoc(r.text, r.fmt);
    noteSel = { ed: null, r: null };
    if (!d.text && !composing && ed.innerHTML && !ed.textContent.replace(/[\s\u200b]/g, "")) ed.innerHTML = ""; // empty: show the hint again
    if (r.text.trim().length > T.MAX_BILL_NOTES && !ed._capTold) { ed._capTold = 1; toast(`Notes can be up to ${T.MAX_BILL_NOTES.toLocaleString()} characters, so the end won't be kept.`); }
    noteSet(b, d.text, d.fmt);
    noteMetaUpdate(ed, b);
  }
  // A style button (or Ctrl+B, or the phone's own B / I / U menu): style the selected words, or take it off.
  function noteApply(ed, style) {
    const row = ed.closest(".bill-edit"), b = row && (S.bills || []).find((x) => x.id === row.dataset.id);
    if (!b) return;
    const r = noteRead(ed), sel = r.sel && r.sel[1] > r.sel[0] ? r.sel : noteSel.ed === ed ? noteSel.r : null;
    const lead = r.text.length - r.text.replace(/^\s+/, "").length, d = T.cleanNoteDoc(r.text, r.fmt);
    const from = sel ? Math.max(0, sel[0] - lead) : 0, to = sel ? Math.min(d.text.length, sel[1] - lead) : 0;
    if (!(to > from)) { toast(d.text ? "Select some words first, then tap a style." : "Write a note first, then select words to style them."); return; }
    const fmt = T.noteStyle(d.text, d.fmt, from, to, style);
    noteSet(b, d.text, fmt);
    ed.innerHTML = noteHtml(d.text, fmt, true);
    try { ed.focus({ preventScroll: true }); noteSelect(ed, from, to); } catch (_) { /* the selection is only a nicety */ }
    noteSel = { ed, r: [from, to] };
    noteMetaUpdate(ed, b);
  }
  function noteStyleTap(btn) {
    const box = btn.closest(".be-notes"), ed = box && box.querySelector(".note-ed");
    if (ed) noteApply(ed, btn.dataset.nst);
  }
  function noteWire(box) {
    const edOf = (e) => (e.target && e.target.closest ? e.target.closest(".note-ed") : null);
    // Style buttons keep the words selected (they don't take the focus from the note).
    const keep = (e) => { if (e.target.closest && e.target.closest("[data-nst]")) e.preventDefault(); };
    box.addEventListener("pointerdown", keep);
    box.addEventListener("mousedown", keep);
    box.addEventListener("keydown", (e) => {
      const ed = edOf(e); if (!ed || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase(), st = e.shiftKey ? (k === "x" ? "s" : null) : ({ b: "b", i: "i", u: "u" })[k];
      if (st) { e.preventDefault(); noteApply(ed, st); }
    });
    box.addEventListener("beforeinput", (e) => {
      const ed = edOf(e); if (!ed) return;
      const fm = { formatBold: "b", formatItalic: "i", formatUnderline: "u", formatStrikeThrough: "s" }[e.inputType];
      if (fm || /^format/.test(e.inputType || "")) { e.preventDefault(); if (fm) noteApply(ed, fm); return; }
      if (!/^insert/.test(e.inputType || "") || /FromPaste|FromDrop/.test(e.inputType) || e.isComposing) return;
      const add = /^insert(Paragraph|LineBreak)$/.test(e.inputType) ? 1 : String(e.data || "").length;
      const r = noteRead(ed), cut = r.sel ? r.sel[1] - r.sel[0] : 0;
      if (add && r.text.trim().length - cut + add > T.MAX_BILL_NOTES) { e.preventDefault(); toast(`Notes can be up to ${T.MAX_BILL_NOTES.toLocaleString()} characters.`); }
    });
    // Pasted in: just the text, no pictures or web page styles.
    box.addEventListener("paste", (e) => {
      const ed = edOf(e); if (!ed) return;
      e.preventDefault();
      const cd = e.clipboardData || window.clipboardData;
      let t = String((cd && cd.getData("text/plain")) || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "");
      const r = noteRead(ed), room = T.MAX_BILL_NOTES - (r.text.trim().length - (r.sel ? r.sel[1] - r.sel[0] : 0));
      if (t.length > room) { t = t.slice(0, Math.max(0, room)); toast(`Notes can be up to ${T.MAX_BILL_NOTES.toLocaleString()} characters, so only part of it fit.`); }
      if (t) document.execCommand("insertText", false, t);
    });
    box.addEventListener("drop", (e) => { if (edOf(e)) e.preventDefault(); });
  }
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.anchorNode) return;
    const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement, ed = el && el.closest ? el.closest(".note-ed") : null;
    if (!ed) return; // left the note (a style button on some phones): keep the last words selected
    const r = noteRead(ed).sel;
    noteSel = r && r[1] > r[0] ? { ed, r } : { ed: null, r: null };
  });
  // Note history: the versions before, newest first. Putting one back keeps the current one in the history too.
  function noteHistModal(b) {
    const h = T.noteHist(b.notesHist), list = h.map((v, i) => [v, i]).reverse();
    const now = b.notes ? `<div class="nh-item nh-now"><div class="nh-h"><b>Now</b>${noteMetaHtml(b) ? ` · ${noteMetaHtml(b)}` : ""}</div><div class="note-text">${noteHtml(b.notes, b.notesFmt, true)}</div></div>` : `<p class="muted small">There are no notes on this bill right now.</p>`;
    openModal(`🕘 Note history: ${b.name || "Bill"}`, `<div class="nh-list">${now}${list.map(([v, i]) => `<div class="nh-item"><div class="nh-h">${esc(noteWhen(v.at).replace(/^./, (c) => c.toUpperCase()))}${b.shared && v.by ? ` · by <b>${esc(noteWho(v.by))}</b>` : ""}</div>
        <div class="note-text">${noteHtml(v.notes, v.fmt, true)}</div><button type="button" class="btn small ghost" data-nhr="${i}">↩&#xFE0E; Put this one back</button></div>`).join("")}</div>
      <p class="muted small">The last ${T.NOTE_HIST_MAX} versions are kept${b.shared ? ", the same for everyone on the bill" : ""}. A version is saved each time someone changes the notes and taps Done.</p>`,
      [{ label: "Close", act: closeModal }]);
    $("modalBody").onclick = (e) => {
      const x = e.target.closest("[data-nhr]"); if (!x) return;
      const v = T.noteHist(b.notesHist)[+x.dataset.nhr]; if (!v) return;
      noteSet(b, v.notes, v.fmt || [], true);
      closeModal(); renderBillsList(); renderBills();
      toast(`Put back the notes from ${noteWhen(v.at)}.`);
    };
  }
  // A link in a note: say where it goes first (on a shared bill anyone on it can change the notes).
  function noteLinkOpen(b, link) {
    const host = linkHost(link);
    openModal("Open this link?", `<p>This opens <b>${esc(host)}</b> in your browser.</p><p class="muted small link-full">${esc(link)}</p>
      <p class="muted small">${b && b.shared ? "Anyone this bill is shared with can change its notes. " : ""}Only open it if it's the site you expect. Timely never asks for card numbers or passwords.</p>`,
      [{ label: `Open ${host}`, act: () => { closeModal(); window.open(link, "_blank", "noopener,noreferrer"); } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
  }
  // Sharing a bill: its notes go too and keep when they were written (not their earlier versions).
  const sbShareFields = (b) => Object.assign(sbFields(b), b.notes && +b.notesMade > 0 ? { notesMade: +b.notesMade, notesAt: +b.notesAt || +b.notesMade } : {});
  /* ---------- Recently Deleted ----------
     Bills you remove (and shared ones deleted for everyone) stay 30 days in S.billsTrash, so they can be put back:
     notes, history and paid marks included. A shared one comes back as your own bill. */
  function trashModal() {
    const now = Date.now(), list = T.billTrashList(S, now);
    if (!list.length) { closeModal(); toast("Recently Deleted is empty."); renderBillsList(); return; }
    const row = (x, i) => { const n = T.trashDaysLeft(x, now), b = x.bill; return `<div class="tr-item">${billIconHtml(b)}<span class="nm">${esc(b.name || "Unnamed bill")}<small class="muted">${+b.amount > 0 ? `${M(+b.amount)} · ` : ""}Deleted ${esc(ago(x.at))}${x.shared ? " · was shared" : ""} · ${n} day${n === 1 ? "" : "s"} left</small></span>
      <span class="tr-btns"><button type="button" class="btn small" data-trr="${i}" aria-label="Put back ${esc(b.name || "the bill")}">Put back</button><button type="button" class="btn small ghost" data-trd="${i}" aria-label="Delete ${esc(b.name || "the bill")} for good">Delete</button></span></div>`; };
    openModal("🗑️ Recently Deleted", `<p class="muted small">Bills you remove stay here for ${T.TRASH_DAYS} days, then they're gone for good. Putting one back brings back its notes, history and paid marks.</p>
      <div class="tr-list">${list.map(row).join("")}</div>`,
      [{ label: "Empty it", cls: "danger", act: () => {
        if (!window.confirm(`Delete ${list.length === 1 ? "this bill" : `all ${list.length} bills`} for good? This can't be undone.`)) return;
        S.billsTrash = []; S.updatedAt = Date.now(); save(); closeModal(); renderBillsList(); toast("Recently Deleted is empty.");
      } }, { label: "Close", act: closeModal }]);
    $("modalBody").onclick = (e) => {
      const btn = e.target.closest("[data-trr],[data-trd]"); if (!btn) return;
      const cur = T.billTrashList(S, Date.now()), x = cur[+(btn.dataset.trr != null ? btn.dataset.trr : btn.dataset.trd)];
      if (!x) return;
      if (btn.dataset.trr != null) trashRestore(x);
      else { S.billsTrash = cur.filter((y) => y !== x); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills(); if (simpleOn()) renderSimpleBills(); }
      if (T.billTrashList(S, Date.now()).length) trashModal(); else closeModal();
    };
  }
  // Tick (or un-tick) one bill for one month. key = "2026-12", payKey = the bill's id (monthly) or id@date.
  // Mark a bill paid or not. Un-marking the paid mark of a bill you just started again (within 5 minutes) undoes
  // the restart too: it returns "undone" then.
  function setBillPaid(key, k, on) {
    const b = (S.bills || []).find((x) => x.id === k.split("@")[0]), rv = !on && revivedNow(b);
    if (rv && rv.key === key && rv.pk === k) { reviveUndo(b); return "undone"; }
    tickPaid(key, k, on);
    return "";
  }
  function tickPaid(key, k, on) {
    S.billsPaid = S.billsPaid || {};
    const was = (S.billsPaid[key] || []).indexOf(k) >= 0;
    const list = (S.billsPaid[key] || []).filter((x) => x !== k);
    if (on) list.push(k);
    S.billsPaid[key] = list;
    S.billsPaidOn = S.billsPaidOn || {};
    if (on) S.billsPaidOn[`${key}|${k}`] = T.dstr(today()); else delete S.billsPaidOn[`${key}|${k}`];
    // Money you told Timely you have: paying a bill takes it out (un-ticking puts it back).
    if (was !== !!on && T.cashNow(S, today())) {
      const [y, m] = key.split("-").map(Number);
      const rm = T.billsMonth(y, m, S, DAYS, today(), U.anytime), row = rm.bills.concat(rm.undated || []).find((b) => b.payKey === k);
      // 12.18: a part already paid came out when it was paid, so only the rest goes now (or comes back).
      const amt = row ? (row.paid ? Math.max(0, row.amount - billPartAt(key, k)) : row.amount) : 0;
      if (row) S.cash = Object.assign({}, S.cash, { amount: Math.max(0, Math.round((+S.cash.amount + (on ? -1 : 1) * amt) * 100) / 100) });
    }
  }
  /* ---------- 12.18: part of a bill paid ----------
     "$50 of a $120 bill": S.billsPart[month][payKey] is what's paid so far on that one. Its row then shows "$70 left",
     the month's "left to pay" counts $70, and paying the rest marks it paid. Your own bills only: a shared one is
     paid in full or split. Marking it paid keeps the part, so marking it unpaid again goes back to "$70 left". */
  function billPartAt(key, k) { return +(((S.billsPart || {})[key] || {})[k]) || 0; }
  function hasPart(b) { const m = S.billsPart || {}; return !!b && Object.keys(m).some((key) => Object.keys(m[key] || {}).some((k) => k === b.id || k.indexOf(b.id + "@") === 0)); }
  function setBillPart(key, k, amt) {
    const was = billPartAt(key, k), now = amt > 0 ? Math.round(amt * 100) / 100 : 0;
    const all = Object.assign({}, S.billsPart), m = Object.assign({}, all[key]);
    if (now) m[k] = now; else delete m[k];
    if (Object.keys(m).length) all[key] = m; else delete all[key];
    S.billsPart = all;
    // Money you told Timely you have: what you paid comes out of it (and goes back in if it's undone).
    if (was !== now && T.cashNow(S, today())) S.cash = Object.assign({}, S.cash, { amount: Math.max(0, Math.round((+S.cash.amount - (now - was)) * 100) / 100) });
  }
  // The one a part goes toward: the one past due, else the next one (however far ahead). "" when there's none.
  function partRefOf(b) {
    const t = today();
    if (!b || b.shared || b.freq === "check" || !(+b.amount > 0) || T.trialOn(b, t) || pausedNow(b) || expGone(b)) return "";
    const st = T.billStatus(b, S, t);
    if (st.undated) return st.nextRef ? `${st.nextRef.key}|${st.nextRef.payKey}` : "";
    if (b.autopay) return "";
    const to = st.overdueRef || st.nextRef, bx = T.billBalance(b, S, t);
    return to && !(bx && bx.done) ? `${to.key}|${to.payKey}` : "";
  }
  // What's paid on that one: { ref, key, k, part, full, left, dueDn, undated } (part is 0 before any is paid), or null.
  function partInfo(b) {
    const ref = partRefOf(b); if (!ref) return null;
    const [key, k] = ref.split("|"), [y, m] = key.split("-").map(Number);
    let r; try { r = T.billsMonth(y, m, S, DAYS, today(), U.anytime || {}); } catch (_) { return null; }
    const row = r.bills.concat(r.undated || []).find((x) => x.payKey === k);
    if (!row || row.paid || !(row.amount > 0 || row.part > 0)) return null;
    return { ref, key, k, part: row.part || 0, full: row.full != null ? row.full : row.amount, left: row.amount, dueDn: row.dueDn, undated: !!row.undated };
  }
  // Pay part of it (from the sheet or Timely's button). All of what's left: it's marked paid.
  function partPay(b, amt, from) {
    const pi = partInfo(b); if (!pi || !(amt > 0)) return false;
    const was = pi.part, tot = Math.round((was + amt) * 100) / 100, nm = b.name || "The bill";
    if (tot >= pi.full - 0.005) {
      const before = monthAllPaid(null, pi.key);
      setBillPart(pi.key, pi.k, 0); setBillPaid(pi.key, pi.k, true); fadeStart(b.id, "paid");
      changed(); billsRedraw();
      const party = !before && monthAllPaid(null, pi.key);
      if (party) allPaidParty(pi.key, from); else { celebrate(from); sfx("paid"); }
      undoBar(party ? "Everything's paid! 🎉" : `That's the rest of ${nm}: it's paid.`, () => {
        fadeStop(b.id);
        if (((S.billsPaid || {})[pi.key] || []).indexOf(pi.k) >= 0) setBillPaid(pi.key, pi.k, false);
        setBillPart(pi.key, pi.k, was); changed(); billsRedraw();
      });
      return true;
    }
    setBillPart(pi.key, pi.k, tot);
    histAdd(b, `paid ${M(amt)} of it (${M(pi.full - tot)} left)`);
    changed(); billsRedraw(); buzz(10);
    undoBar(`Paid ${MB(amt)} on ${nm}. ${MB(pi.full - tot)} left.`, () => {
      setBillPart(pi.key, pi.k, was);
      const h = b.hist || [], l = h[h.length - 1]; if (l && /^paid .* of it \(/.test(l.t)) h.pop();
      changed(); billsRedraw();
    });
    return true;
  }
  function partModal(b) {
    const pi = partInfo(b);
    if (!pi) { toast(b && b.shared ? "A shared bill is marked paid in full, or split." : "There's nothing to pay on it right now."); return; }
    const nm = b.name || "the bill";
    openModal(`Paid part of ${esc(nm)}`, `<div class="pp-sheet"><p class="muted">${pi.undated ? "Due this month" : `Due ${esc(fmtD(pi.dueDn))}`} · <b>${esc(MB(pi.full))}</b>${pi.part ? `<br>Paid so far <b>${esc(MB(pi.part))}</b> · <b>${esc(MB(pi.left))}</b> left` : ""}</p>
      <label class="field big-field"><span>How much did you pay?</span><input id="ppAmt" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="${esc(T.money(Math.min(50, pi.left)))}" /></label>
      <p class="wiz-err hidden" id="ppErr"></p>
      ${pi.part ? `<button type="button" class="link-btn" id="ppClear">Start over: nothing paid on it yet</button>` : ""}</div>`,
      [{ label: "Save", act: () => {
        const v = Math.round(+$("ppAmt").value * 100) / 100;
        if (!(v > 0)) { $("ppErr").textContent = "Type how much you paid, like 50."; $("ppErr").classList.remove("hidden"); $("ppAmt").focus(); return; }
        closeModal(); partPay(b, v);
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    setTimeout(() => { const i = $("ppAmt"); if (i) i.focus(); }, 60);
    const cl = $("ppClear");
    if (cl) cl.addEventListener("click", () => {
      closeModal(); setBillPart(pi.key, pi.k, 0); changed(); billsRedraw();
      undoBar(`${nm}: nothing paid on it yet.`, () => { setBillPart(pi.key, pi.k, pi.part); changed(); billsRedraw(); });
    });
    const inp = $("ppAmt");
    if (inp) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const s = [...document.querySelectorAll("#modalWrap .btn")].find((x) => x.textContent.trim() === "Save"); if (s) s.click(); } });
  }
  /* ---------- Bill history ----------
     Every bill keeps what changed on it and who did it, for 12 months: paid / unpaid, the amount due, the due date,
     the balance left. Your own bills keep it here (b.hist); shared bills keep theirs on the server, so everyone sees the same. */
  const HIST_KEEP = 365 * 864e5, HIST_MAX = 120;
  let histShadow = null;
  const dueWordsC = (b) => {
    const f = b.freq || "month";
    if (T.billNoDate(b)) return f === "once" ? "once, no set date" : "monthly, no set date";
    if (f === "month") return `the ${ordN(+b.due || 1)}`;
    if (f === "twice") return `the ${ordN(+b.due || 1)} & ${ordN(+b.due2 || 15)}`;
    if (f === "check") return "every paycheck";
    return `${f === "custom" ? T.everyWords(b) : FREQ_LABEL[f] ? FREQ_LABEL[f].toLowerCase() : f}${b.start ? ` from ${fmtD(T.dnum(b.start))}` : ""}`;
  };
  const histFields = (b) => ({ name: String(b.name || "").trim(), amount: b.amount === "" || b.amount == null ? null : Math.round(+b.amount * 100) / 100, due: dueWordsC(b),
    balance: T.hasBalance(b) ? Math.round(+b.balance * 100) / 100 : null, autopay: !!b.autopay, link: T.billLink(b.link) || "",
    months: T.billMonths(b) ? T.monthWords(T.billMonths(b)) : "", pauses: JSON.stringify(T.billPauses(b)), expires: T.billExpires(b) != null ? b.expires : "", notes: JSON.stringify(T.cleanNoteDoc(b.notes, b.notesFmt)),
    plan: b.balType === "plan" && T.hasBalance(b) ? Math.round(+b.planN) || 0 : 0, trial: T.billTrial(b) != null ? b.trial : "", kept: !!b.trialKept });
  function histAdd(b, t) {
    const now = Date.now();
    b.hist = (b.hist || []).filter((x) => now - x.at < HIST_KEEP).concat([{ at: now, t }]).slice(-HIST_MAX);
  }
  // "Dec 1": the bill a paid tick is for.
  function paidLabel(b, key, pk) {
    let dn = null;
    if (pk.indexOf("@") > 0) dn = T.dnum(pk.slice(pk.indexOf("@") + 1));
    else if (T.billNoDate(b)) return T.MONTHS_LONG[+key.slice(5, 7) - 1];
    else { const [y, m] = key.split("-").map(Number); const ds = T.billDates(b, y, m); dn = ds && ds.length ? ds[0] : null; }
    return dn != null ? T.fmtDate(dn, { noWeekday: true }) : key;
  }
  // Compares the bills with how they were last time and writes down what changed. quiet: just remember them
  // (after your data was loaded from the server or a backup, which aren't changes you made just now).
  function histTrack(quiet) {
    const bills = {}, paid = new Set(), old = histShadow;
    (S.bills || []).forEach((b) => { bills[b.id] = b.id === billOpen && old && old.bills[b.id] ? old.bills[b.id] : histFields(b); });
    Object.keys(S.billsPaid || {}).forEach((k) => (S.billsPaid[k] || []).forEach((pk) => paid.add(k + "|" + pk)));
    histShadow = { bills, paid };
    if (!old || quiet || U.adminAs) return;
    (S.bills || []).forEach((b) => {
      if (b.id === billOpen || b.shared) return; // still being edited; shared bills are logged by the server
      const a = old.bills[b.id], n = bills[b.id];
      if (!a) { if (n.name) histAdd(b, `added the bill${n.amount != null ? ` (${M(n.amount)}, due ${n.due})` : ""}`); return; }
      if (a.name !== n.name && n.name) histAdd(b, `renamed it “${n.name}”`);
      if (a.amount !== n.amount) histAdd(b, `changed the amount due ${a.amount == null ? "—" : M(a.amount)} → ${n.amount == null ? "—" : M(n.amount)}`);
      if (a.due !== n.due) histAdd(b, `changed the due date: ${a.due} → ${n.due}`);
      if (a.balance !== n.balance) histAdd(b, n.balance == null ? "removed the balance left" : a.balance == null ? `set the balance left to ${M(n.balance)}` : `changed the balance left ${M(a.balance)} → ${M(n.balance)}`);
      if ((a.plan || 0) !== n.plan) histAdd(b, !n.plan ? "ended the payment plan" : a.plan ? `changed the payment plan to ${n.plan} payments` : `set up a payment plan: ${n.plan} payments`);
      if ((a.trial || "") !== n.trial) histAdd(b, n.trial ? `${a.trial ? "changed the free trial's end to" : "added a free trial: it starts charging"} ${dayShort(T.dnum(n.trial))}` : "took off the free trial");
      else if (n.trial && !!a.kept !== n.kept) histAdd(b, n.kept ? "decided to keep it after the free trial" : "undid keeping it after the free trial");
      if (a.autopay !== n.autopay) histAdd(b, n.autopay ? "turned on autopay" : "turned off autopay");
      if (a.link !== n.link) histAdd(b, n.link ? (a.link ? "changed the pay link" : "added a pay link") : "removed the pay link");
      if (a.months !== n.months) histAdd(b, n.months ? `set it to be paid only in ${n.months}` : "set it to be paid every month");
      if (a.pauses !== n.pauses) { const pz = T.billPause(b, today()); histAdd(b, pz ? `paused it ${pz.to != null ? `${dayShort(pz.from)} to ${dayShort(pz.to)}` : `from ${dayShort(pz.from)}`}` : "turned it back on"); }
      if ((a.expires || "") !== (n.expires || "")) histAdd(b, n.expires ? `${a.expires ? "changed the day it expires to" : "cancelled it: it expires"} ${dayShort(T.dnum(n.expires))}` : "took off its expiration date");
      if (a.notes != null && a.notes !== n.notes) { const was = JSON.parse(a.notes).text, is = JSON.parse(n.notes).text; histAdd(b, !is ? "removed the notes" : !was ? "added notes" : "changed the notes"); }
    });
    const tick = (x, on) => {
      const i = x.indexOf("|"), key = x.slice(0, i), pk = x.slice(i + 1), b = (S.bills || []).find((y) => y.id === pk.split("@")[0]);
      if (!b) return;
      const label = paidLabel(b, key, pk);
      // A shared bill: paid for everyone. The server keeps it, writes it in the bill's history and tells the others.
      // 12.13: a split month is your own part (unless you're the one who pays the bill itself).
      if (b.shared) { if (sbOk()) { const sp = T.billSplit(b), t = key + "|" + tickOf(b, pk); sbPaidSend(b, key, pk, label, on, !!(sp && T.splitOn(sp, t) && sp.payer !== (U.msgMe || {}).id)); } }
      else histAdd(b, `marked the ${label} bill ${on ? "paid" : "unpaid"}`);
    };
    paid.forEach((x) => { if (!old.paid.has(x)) tick(x, true); });
    old.paid.forEach((x) => { if (!paid.has(x)) tick(x, false); });
  }
  async function billHistory(b) {
    const mine = (U.msgMe || {}).id;
    const local = (b.hist || []).filter((x) => Date.now() - x.at < HIST_KEEP).map((x) => ({ at: x.at, text: x.t, who: "You" }));
    openModal(`History: ${b.name || "bill"}`, `<div id="histBody"><p class="muted">${b.shared ? "Loading…" : ""}</p></div>`, [{ label: "Close", cls: "ghost", act: closeModal }]);
    let list = local;
    if (b.shared && sbOk()) {
      const r = await mapi("bhistory", { id: b.shared.id });
      if (r && r.ok) list = list.concat(r.history.map((x) => ({ at: x.at, text: x.text, who: x.by.id === mine ? "You" : msgName(x.by) })));
      else if (r && r.error && $("histBody")) toast(r.error);
    }
    if (!$("histBody")) return;
    list.sort((a, c) => c.at - a.at);
    const when = (ms) => new Date(ms).toLocaleString([], { month: "short", day: "numeric", year: new Date(ms).getFullYear() !== new Date().getFullYear() ? "numeric" : undefined, hour: "numeric", minute: "2-digit" });
    // 12.11: its price changes, newest first: "Jun 3: $10.99 → $11.99 (up $1.00)".
    const was = T.billWas(b), cur = +b.amount || 0;
    const prices = was.length && cur > 0 ? `<div class="hist-price"><h3>${ico("trend", "mi-ic")} Price changes</h3><ul>${was.map((x, i) => {
      const to = i + 1 < was.length ? was[i + 1].amt : cur, d = Math.round((to - x.amt) * 100) / 100;
      return `<li><span>${esc(dayShort(T.dnum(x.until)))}</span> ${M(x.amt)} → <b>${M(to)}</b> <span class="${d > 0 ? "late" : "good"}">(${d > 0 ? "up" : "down"} ${M(Math.abs(d))})</span></li>`;
    }).reverse().join("")}</ul></div>` : "";
    $("histBody").innerHTML = prices + (list.length ? `<ul class="hist-list">${list.map((x) => `<li><b>${esc(x.who)}</b> ${esc(x.text)}<small>${esc(when(x.at))}</small></li>`).join("")}</ul>
      <p class="muted small">Changes from the last 12 months${b.shared ? ", by everyone it's shared with" : ""}.</p>` : `<p class="muted">No changes yet. Marking it paid or changing the amount, due date or balance shows up here.</p>`);
  }

  /* ---------- Notifications (Timely → Notifications) ----------
     From the server: shared-bill changes by others, messages, chat reminders. From this phone: bills due soon
     (7, 3 and 1 days before, and the day it's due) and your own reminders. */
  const KEY_NOTES = "timebank-notes";
  const NB = Object.assign({ srv: [], top: 0, read: 0, loc: [], done: {} }, read(KEY_NOTES) || {});
  const notesSave = () => { NB.srv = NB.srv.slice(0, 200); NB.loc = NB.loc.filter((x) => Date.now() - x.at < 60 * 864e5).slice(0, 200); write(KEY_NOTES, NB); };
  let notesBusy = false;
  async function notesFetch() {
    if (notesBusy || !sbOk()) return; notesBusy = true;
    try {
      const r = await mapi("notes", { after: NB.top || 0 });
      if (!r || !r.ok) return;
      const have = new Set(NB.srv.map((x) => x.id)), gone = new Set(NB.del || []);
      NB.srv = r.notes.filter((x) => !have.has(x.id) && !gone.has(x.id)).concat(NB.srv).sort((a, c) => c.id - a.id);
      NB.top = Math.max(NB.top || 0, ...NB.srv.map((x) => x.id));
      // Ones the server doesn't have anymore: an edit recap replaced by a newer one, or ones cleared on your other device.
      if (Array.isArray(r.live)) { const live = new Set(r.live); NB.srv = NB.srv.filter((x) => live.has(x.id)); NB.n = r.live.length; if (NB.del) NB.del = NB.del.filter((x) => live.has(x)); }
      NB.read = Math.max(NB.read || 0, r.read || 0);
      notesSave(); notesPaint();
    } catch (_) { /* offline */ } finally { notesBusy = false; }
    if (NB.del && NB.del.length) notesDelSync();
  }
  function noteLocal(id, kind, text, ref) {
    if (NB.done[id]) return;
    NB.done[id] = Date.now();
    Object.keys(NB.done).forEach((k) => { if (Date.now() - NB.done[k] > 60 * 864e5) delete NB.done[k]; });
    NB.loc.unshift({ id, kind, text, ref, at: Date.now(), read: false });
    notesSave(); notesPaint();
  }
  // Bills due in 7, 3 or 1 days, or today (not ones already marked paid).
  const dueBucket = (d) => (d === 0 ? 0 : d === 1 ? 1 : d >= 2 && d <= 3 ? 3 : d >= 4 && d <= 7 ? 7 : null);
  const dueWhen = (d) => (d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);
  // 12.11: a free trial ending, 2 days before (in place of the first charge's due heads-ups while it's a trial).
  const trialText = (b, d) => `Your ${b.name} free trial ends ${dueWhen(d)}, ${fmtD(T.billTrial(b))}. ${+b.amount > 0 ? `Cancel by then to skip the ${M(+b.amount)} charge.` : "Cancel by then if you don't want it."}`;
  // Paid off: nothing more to remind you about.
  const paidOff = (b, t) => { const x = T.hasBalance(b) ? T.billBalance(b, S, t) : null; return !!(x && x.done); };
  function notesDue() {
    if (U.adminAs) return;
    const t = today();
    (S.bills || []).forEach((b) => {
      if (!b.name) return;
      if (T.trialOn(b, t)) { const d = T.billTrial(b) - t; if (d <= 2) noteLocal(`trial:${b.id}:${b.trial}`, "due", trialText(b, d), "bill:" + b.id); return; }
      if (paidOff(b, t)) return;
      const st = T.billStatus(b, S, t);
      if (st.next == null || !st.nextRef || st.overdueRef) return;
      const d = st.next - t, k = dueBucket(d);
      if (k == null) return;
      noteLocal(`due:${st.nextRef.key}|${st.nextRef.payKey}:${k}`, "due", `${b.name} (${M(+b.amount || 0)}) is due ${dueWhen(d)}, ${fmtD(st.next)}${b.autopay ? " (autopay)" : ""}.`, "bill:" + b.id);
    });
  }
  // The same heads-ups as phone notifications, at noon on those days (sent by the server, so the app can be closed).
  function billPushList() {
    const out = [], t = today(), now = Date.now();
    const noon = (dn) => { const d = new Date(T.dstr(dn) + "T00:00:00"); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).getTime(); };
    (S.bills || []).forEach((b) => {
      if (!b.name) return;
      if (T.trialOn(b, t)) {
        const tr = T.billTrial(b), at = noon(tr - 2);
        const id = ("tr" + b.id + T.dstr(tr).replace(/-/g, "")).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
        if (at >= now - 60e3) out.push({ id: id.length >= 8 ? id : (id + "________").slice(0, 8), at, title: "🎁 Free trial ending", text: `🎁 ${trialText(b, 2)}` });
        return;
      }
      if (paidOff(b, t)) return;
      const st = T.billStatus(b, S, t);
      if (st.next == null || !st.nextRef || st.next - t > 7) return;
      [7, 3, 1, 0].forEach((k) => {
        const dn = st.next - k;
        if (dn < t) return;
        const d = new Date(T.dstr(dn) + "T00:00:00");
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).getTime();
        if (at < now - 60e3) return;
        const id = ("bd" + b.id + T.dstr(st.next).replace(/-/g, "") + k).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
        out.push({ id: id.length >= 8 ? id : (id + "________").slice(0, 8), at, text: `🧾 ${b.name} (${M(+b.amount || 0)}) is due ${dueWhen(k)}, ${fmtD(st.next)}.` });
      });
    });
    return out;
  }
  // Open what a notification is about. at: when it came; a message's opens its chat at that message.
  function noteOpen(ref, at) {
    if (!ref) return;
    const rm = /^(#[A-Za-z0-9]+|g:[A-Za-z0-9]+)\/m(\d+)$/.exec(ref);
    if (rm) { msgFocus = { id: +rm[2], t: Date.now() }; openMessages(rm[1]); return; }
    if (/^[#]|^g:/.test(ref)) { msgFocus = at ? { at, t: Date.now() } : null; openMessages(ref); return; }
    if (ref.startsWith("pcal:")) { closeChat(); pcalJump(T.dnum(ref.slice(5)), "top"); return; }
    if (ref.startsWith("e:")) { closeChat(); sevOpen(ref.slice(2).replace(/[^A-Za-z0-9_-]/g, "")); return; }
    if (ref.startsWith("admin:")) {
      closeChat(); showTab("more", "admin"); window.scrollTo(0, 0);
      if (ref === "admin:problems") { admGoProb = true; setTimeout(admScrollProb, 400); }
      return;
    }
    // 12.13: a shared jar: open it (get the newest jars first if it isn't here yet, like one just shared with you).
    if (ref.startsWith("j:")) {
      closeChat(); showTab("bills", null, "goals");
      const id = ref.slice(2).replace(/[^A-Za-z0-9]/g, ""), find = () => goalsAll().find((g) => g.shared && g.shared.id === id);
      const go = () => { const g = find(); if (g) goalSheet(g.id); else toast("That jar isn't shared with you anymore."); };
      if (find() || !sbOk()) setTimeout(go, 60);
      else Promise.race([jarSync().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]).then(go);
      return;
    }
    // Borrowed Funds: show the entry (get the newest list first if it isn't here yet, like one just shared with you).
    if (ref.startsWith("i:")) {
      closeChat(); showTab("bills", null, "list");
      const id = ref.slice(2).replace(/[^A-Za-z0-9]/g, ""), find = () => document.querySelector(`#iouBody [data-iou="${id}"]`);
      const go = () => {
        const el = find();
        if (el) { const d = el.closest("details"); if (d) d.open = true; }
        const to = el || $("iouCard");
        if (to && to.offsetParent) to.scrollIntoView({ block: "center", behavior: "smooth" });
        if (el) { el.classList.add("iou-flash"); setTimeout(() => el.classList.remove("iou-flash"), 1800); } else toast("That entry isn't in your Borrowed Funds anymore.");
      };
      if (find() || !sbOk()) setTimeout(go, 60);
      else Promise.race([iouSync().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]).then(go);
      return;
    }
    let b = null;
    if (ref.startsWith("b:")) b = (S.bills || []).find((x) => x.shared && x.shared.id === ref.slice(2));
    else if (ref.startsWith("bill:")) b = (S.bills || []).find((x) => x.id === ref.slice(5));
    closeChat();
    showTab("bills", null, "list");
    // After this tap finishes (a tap outside a bill closes the open one).
    if (b) setTimeout(() => { billExp.clear(); billExp.add(b.id); renderBillsList(); setTimeout(() => { const el = document.querySelector(`#billsList [data-id="${b.id}"]`); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); }, 50); }, 0);
    else toast("That bill isn't in your bills anymore.");
  }
  // Each kind of notification: its drawing and color (bill ones show the bill's own icon while it's in your bills).
  const NOTE_ICON = { bill: ["receipt", "#334155"], bedit: ["pencil", "#475569"], msg: ["chat", "#2563eb"], react: ["react", "#e11d48"], rem: ["alarm", "#d97706"], later: ["alarm", "#d97706"], ev: ["calstar", "#0891b2"], evedit: ["calstar", "#0e7490"], due: ["calendar", "#4f46e5"], admin: ["mega", "#db2777"], iou: ["coins", "#15803d"], jar: ["jar", "#0d9488"], jmove: ["jar", "#0f766e"], jedit: ["pencil", "#0f766e"] };
  // A notification's text without the emoji it starts with (its drawn icon is beside it).
  function noteText(t) { return String(t).replace(/^(?:[\p{Extended_Pictographic}\u2190-\u21FF](?:\uFE0F|\u200D\p{Extended_Pictographic})*\s*)+/u, ""); }
  const noteIcon = (kind) => { const x = NOTE_ICON[kind] || ["bell", "#64748b"]; return drawnTile(x[0], x[1], "nt"); };
  // What was new when you opened the list stays under "New" until you open it again.
  let notesWas = null;
  function notesRender() {
    const el = $("notesBody"); if (!el) return;
    const w = notesWas || { read: NB.read, loc: new Set(NB.loc.filter((x) => !x.read).map((x) => x.id)) };
    const all = NB.srv.map((x) => ({ key: "s" + x.id, kind: x.kind, text: x.text, ref: x.ref, at: x.at, unread: x.id > w.read }))
      .concat(NB.loc.map((x) => ({ key: "l" + x.id, kind: x.kind, text: x.text, ref: x.ref, at: x.at, unread: !x.read || w.loc.has(x.id) }))).sort((a, c) => c.at - a.at).slice(0, 150);
    // Bill notifications show the bill's own icon (when it's still in your bills).
    const billOf = (ref) => !ref ? null : ref.startsWith("b:") ? (S.bills || []).find((y) => y.shared && y.shared.id === ref.slice(2)) : ref.startsWith("bill:") ? (S.bills || []).find((y) => y.id === ref.slice(5)) : null;
    const icon = (x) => { const b = (x.kind === "bill" || x.kind === "bedit" || x.kind === "due") && billOf(x.ref); return b ? billIconHtml(b, "nt") : noteIcon(x.kind); };
    // Swipe left opens what it's about; swipe right deletes it (after you say so). Not while the Admin is looking at your account.
    const own = !U.adminAs;
    const row = (x) => {
      const b = `<button type="button" class="note-row${x.ref || own ? " sw-fg" : ""}${x.unread ? " new" : ""}" data-note="${esc(x.ref || "")}" data-nat="${x.at}">${icon(x)}<span class="note-tx">${esc(noteText(x.text))}<small>${esc(ago(x.at))}</small></span></button>`;
      if (!x.ref && !own) return b;
      return `<div class="sw-row note-sw"${own ? ` data-sw-r="${esc(x.key)}"` : ""}${x.ref ? ` data-sw-l="${esc(x.ref)}"` : ""}><div class="sw-bg" aria-hidden="true"><span class="sw-del">${own ? ico("trash") + "Delete" : ""}</span><span class="sw-open">${x.ref ? "Open" + ico("arrow") : ""}</span></div>${b}</div>`;
    };
    const tip = all.length && own && !(+U.noteSwipe >= 2) ? '<p class="muted small note-tip">Swipe a notification left to open it, or right to delete it.</p>' : "";
    const fresh = all.filter((x) => x.unread), rest = all.filter((x) => !x.unread);
    // The first heading has Clear all on its right.
    const head = (t, first) => `<div class="note-h${first ? " note-h1" : ""}"><span>${t}</span>${first && !U.adminAs ? '<button type="button" class="link-btn note-clear" id="notesClear">Clear all</button>' : ""}</div>`;
    el.innerHTML = all.length ? (fresh.length ? `${head("New", true)}${fresh.map(row).join("")}` : "") + (rest.length ? `${head(fresh.length ? "Earlier" : "Recent", !fresh.length)}${rest.map(row).join("")}` : "") + tip
      : `<p class="muted">No notifications right now. You'll get one when someone pays, adds or removes a bill you share, messages you, when a reminder goes off, and 7, 3 and 1 days before a bill is due (and on the day). Changes to a bill you share show up here too, as one recap, without buzzing your phone.</p>`;
  }
  // Swipe right on a notification: ask, then delete it. Your account's ones go for your other device too; the bill,
  // chat or entry it's about stays as it is.
  function noteDelAsk(key, row) {
    const x = key[0] === "s" ? NB.srv.find((n) => "s" + n.id === key) : NB.loc.find((n) => "l" + n.id === key);
    if (!x) return;
    openModal("Delete this notification?", `<p class="note-quote">${esc(noteText(x.text))}</p><p class="muted small">Only the notification goes. The bill, chat or entry it's about stays as it is.</p>`,
      [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Delete", cls: "danger", act: () => { closeModal(); noteDel(key, row); } }]);
  }
  function noteDel(key, row) {
    const go = () => {
      if (key[0] === "s") {
        const id = +key.slice(1);
        NB.srv = NB.srv.filter((x) => x.id !== id);
        NB.del = (NB.del || []).filter((x) => x !== id).concat(id).slice(-200);
      } else NB.loc = NB.loc.filter((x) => "l" + x.id !== key);
      notesSave(); notesPaint(true); notesRender(); notesDelSync();
      toast("Notification deleted.");
    };
    // It slides away first (folding up the space it took).
    if (row && row.isConnected && !noFx()) { row.style.height = row.offsetHeight + "px"; void row.offsetWidth; row.classList.add("sw-gone"); setTimeout(go, 300); } else go();
  }
  let notesDelBusy = false;
  async function notesDelSync() {
    const ids = (NB.del || []).slice(0, 50);
    if (!ids.length || notesDelBusy || !sbOk()) return;
    notesDelBusy = true;
    try {
      const r = await mapi("notesdel", { ids });
      if (r && r.ok) { NB.del = (NB.del || []).filter((x) => ids.indexOf(x) < 0); notesSave(); }
    } catch (_) { /* offline: tried again with the next check */ } finally { notesDelBusy = false; }
  }
  // Everything in the list counts as seen once you've opened it.
  function notesSeen() {
    const top = NB.top || 0;
    if (top > (NB.read || 0)) { NB.read = top; if (sbOk()) mapi("notesread", { upto: top }); }
    NB.loc.forEach((x) => { x.read = true; });
    notesSave(); notesPaint(true);
  }
  // Clear all empties the list: your account's notifications (so your other device's list too) and this phone's own,
  // like bills due soon. Bills, messages and reminders stay; cleared ones don't come back.
  function notesClearAsk() {
    const n = NB.srv.length + NB.loc.length;
    if (!n) return;
    openModal("Clear all notifications?", `<p>This empties your notifications list (${n}). Your bills, messages and reminders stay as they are.</p>`,
      [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Clear all", cls: "danger", act: async () => { if (await notesClear()) closeModal(); } }]);
  }
  async function notesClear() {
    const upto = Math.max(NB.top || 0, ...NB.srv.map((x) => x.id));
    let left = 0;
    if (NB.srv.length && sbOk()) {
      try {
        const r = await mapi("notesclear", { upto });
        if (!r || !r.ok) throw new Error("not cleared");
        left = r.left || 0;
      } catch (_) { toast("Couldn't clear them. Check your connection and try again."); return false; }
    }
    NB.srv = []; NB.loc = []; NB.n = left; NB.read = Math.max(NB.read || 0, upto); notesWas = null;
    notesSave(); notesPaint();
    toast("Notifications cleared.");
    return true;
  }
  function notesPaint(keepList) {
    // 12.19: the same count as the Inbox button: a message is counted once, on the Messages tab.
    const n = inboxNotes(), tb = $("noteTabBadge");
    if (tb) { tb.textContent = n > 9 ? "9+" : String(n); tb.classList.toggle("hidden", !n); }
    if (!keepList && pane === "notes" && chatOpen()) notesRender();
    updateBadge();
  }


  /* ---------- shared bills ---------- */
  // A shared bill is a normal bill with b.shared = { id, version, updated, by, group, with, snap }. The server copy is
  // the truth: every phone it's shared with gets changes. Paid ticks and reminders stay on each phone.
  // snap is the shared part as of the last sync, so any change (the editor, Timely) is noticed and sent.
  const ago = (ms) => {
    const d = Date.now() - ms;
    if (d < 60e3) return "just now";
    if (d < 3600e3) return `${Math.floor(d / 60e3)}m ago`;
    if (d < 86400e3) return `${Math.floor(d / 3600e3)}h ago`;
    if (d < 7 * 86400e3) return `${Math.floor(d / 86400e3)}d ago`;
    return new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });
  };
  const sbBy = (b) => (b.shared.by && U.msgMe && b.shared.by.id === U.msgMe.id ? "you" : msgName(b.shared.by) || "someone");
  const sbWith = (b, full) => {
    const sh = b.shared, me = (U.msgMe || {}).id;
    if (sh.group) return sh.group.name;
    const others = (sh.with || []).filter((p) => p.id !== me).map(msgName);
    return full || others.length <= 2 ? others.join(", ") || "no one else" : `${others.slice(0, 2).join(", ")} +${others.length - 2}`;
  };
  const sbFields = (b) => {
    // Same fields, in the same order, as the server keeps them, so a copy can be compared as text.
    const o = { name: String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 40), amount: Math.round((+b.amount || 0) * 100) / 100, freq: b.freq || "month" };
    if (b.due) o.due = +b.due; if (b.due2) o.due2 = +b.due2; if (b.start) o.start = b.start;
    o.autopay = !!b.autopay;
    if (b.icon) o.icon = b.icon;
    if (T.billLink(b.link)) o.link = T.billLink(b.link);
    if (T.hasBalance(b)) {
      o.balance = Math.round(+b.balance * 100) / 100; if (b.balAsOf) o.balAsOf = b.balAsOf;
      if (b.balType === "end" || b.balType === "open" || b.balType === "rent") o.balType = b.balType;
      if (b.balType === "end" && b.balEnd) o.balEnd = b.balEnd;
      if (b.balType === "plan" && +b.planN >= 2) { o.balType = "plan"; o.planN = Math.round(+b.planN); }
      if (+b.limit > 0) o.limit = Math.round(+b.limit * 100) / 100;
    }
    if (T.billNoDate(b)) o.noDate = true;
    const ms = T.billMonths(b); if (ms) o.months = ms;
    const pz = T.billPauses(b); if (pz.length) o.pauses = pz.slice(-24);
    if (T.billExpires(b) != null) o.expires = b.expires;
    const tr = T.billTrial(b); if (tr != null) { o.trial = T.dstr(tr); if (b.trialKept) o.trialKept = true; }
    const was = T.billWas(b); if (was.length) o.was = was;
    const sp = T.billSplit(b); if (sp) o.split = sp;
    const ev = T.billEvery(b); if (ev) { o.every = ev.n; o.unit = ev.unit; }
    const nd = T.cleanNoteDoc(b.notes, b.notesFmt); if (nd.text) { o.notes = nd.text; if (nd.fmt.length) o.notesFmt = nd.fmt; }
    return o;
  };
  // When the notes were written and changed, by who, and the versions before: the server keeps those for shared bills.
  const NOTE_META = ["notesMade", "notesAt", "notesBy", "notesHist"];
  const noteMetaFrom = (b, bill) => { NOTE_META.forEach((k) => { if (bill && bill[k] !== undefined) b[k] = bill[k]; else delete b[k]; }); if (U.noteBase) delete U.noteBase[b.id]; };
  const SB_OPTIONAL = ["due", "due2", "start", "balance", "balAsOf", "balType", "apr", "balEnd", "limit", "noDate", "months", "pauses", "expires", "every", "unit", "notes", "notesFmt", "planN", "trial", "trialKept", "was", "split"].concat(NOTE_META);
  const noteKeep = new Set(); // shared bills whose older notes were just put back: the server keeps the version before too
  const sbSig = (b) => JSON.stringify(sbFields(b));
  const sbMeta = (r) => ({ id: r.id, version: r.version, updated: r.updated, by: r.by, group: r.group, with: r.with, look: Array.isArray(r.look) ? r.look : [], snap: sbSig(r.bill) });
  const sbOk = () => !!(SERVER && U.msgMe && !U.adminAs);
  T.splitAs(() => (U.adminAs ? null : (U.msgMe || {}).id || null));
  const sbPeople = (b) => (b && b.shared && Array.isArray(b.shared.with) ? b.shared.with : []).filter((p) => p && p.id);
  // 12.18: look-only people on a shared bill (b.shared.look: their IDs). They see it and its notes and mark it paid
  // (their own part of a split one), but can't change it, delete it or stop sharing it. The server checks it too.
  const lookOnly = (b, uid) => !!(b && b.shared && Array.isArray(b.shared.look) && b.shared.look.indexOf(uid || (U.msgMe || {}).id) >= 0);
  const andList = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
  const lookWords = (b) => {
    const w = sbPeople(b).filter((p) => p.id !== (U.msgMe || {}).id && !lookOnly(b, p.id)).map(msgName);
    return `You can look at “${b.name || "this bill"}” and mark it paid, but only ${w.length ? andList(w) : "the others on it"} can change it.`;
  };
  // Put the server's copy of a shared bill back: a change made here by someone who can only look at it.
  function sbReset(b, r) { ["icon", "link"].concat(SB_OPTIONAL).forEach((k) => delete b[k]); Object.assign(b, r.bill, { shared: sbMeta(r) }); if (U.noteBase) delete U.noteBase[b.id]; }
  // The editor's line about who it's shared with (and who's look-only).
  function sbShareHtml(b) {
    const lk = sbPeople(b).filter((p) => lookOnly(b, p.id)).map(msgName), set = sbPeople(b).length > 1 && !lookOnly(b);
    return `${ico("users", "mi-ic")} Shared with <b>${esc(sbWith(b, true))}</b><br><span class="muted small">Updated ${esc(ago(b.shared.updated))} by ${esc(sbBy(b))}. Anyone it's shared with can change, delete or unshare it${lk.length ? `, except ${esc(andList(lk))} (look only)` : ""}. They see your changes once you tap Done.</span>${set ? `<br><button type="button" class="link-btn be-lookset" data-lookset="${esc(b.id)}">🔒 Look only…</button>` : ""}`;
  }
  // 12.18: a reminder to the others on a split bill to pay their part: one a day for each person on each bill.
  const NUDGE_MS = 20 * 3600e3;
  function nudgeInfo(b, x, ref) {
    if (!x || !ref || !b.shared || !sbOk()) return null;
    const owe = x.ids.filter((id) => id !== x.me && id !== x.payer && id !== x.whole && !x.paid[id] && (x.shares[id] || 0) > 0);
    if (!owe.length) return null;
    const s = (U.nudged || {})[b.shared.id];
    return { t: x.t, label: paidLabel(b, ref.key, ref.payKey), names: owe.map((id) => msgName(x.ppl.find((p) => p.id === id) || { id })), sent: s && Date.now() - s.at < NUDGE_MS ? s : null };
  }
  function nudgeNow(b) {
    const st = T.billStatus(b, S, today()), ref = st.state === "paid" ? st.lastRef : st.overdueRef || st.nextRef || st.lastRef;
    return ref ? nudgeInfo(b, splitAtRef(b, ref), ref) : null;
  }
  const nudgeHtml = (b, n, cls) => (n.sent ? `<span class="muted be-nudged">💸 Reminder sent ${esc(ago(n.sent.at))}</span>`
    : `<button type="button" class="${cls || "link-btn be-nudge"}" data-nudge="${esc(b.id)}">💸 Remind ${esc(andList(n.names))} to pay</button>`);
  async function nudgeSend(b, btn) {
    const n = nudgeNow(b);
    if (!n) { toast("Everyone else has paid their part."); return; }
    if (btn) btn.disabled = true;
    const r = await mapi("bnudge", { id: b.shared.id, tick: n.t, label: n.label });
    const keep = {};
    Object.keys(U.nudged || {}).forEach((k) => { if (Date.now() - U.nudged[k].at < 2 * NUDGE_MS) keep[k] = U.nudged[k]; });
    U.nudged = keep;
    if (r.ok || r.next) { U.nudged[b.shared.id] = { at: r.ok ? Date.now() : r.next - NUDGE_MS }; write(KEY_U, U); }
    if (btn && btn.isConnected) { if (r.ok || r.next) btn.outerHTML = nudgeHtml(b, { sent: U.nudged[b.shared.id] }); else btn.disabled = false; }
    toast(r.ok ? `Sent ${andList((r.to || []).map(msgName))} a reminder to pay their part.` : r.error || "Couldn't send the reminder. Try again.");
  }
  let sbAt = 0, sbBusy = false, sbTimer = null;
  // Take the server's copy of each shared bill: new ones are added, changes copied in, deleted ones removed,
  // unshared ones (or ones you were taken off) become your own private bill.
  // partial: only these bills (the server's copy of one, after a clash), so the others aren't taken as gone.
  function sbApply(list, partial) {
    list = (list || []).filter(Boolean);
    const me = (U.msgMe || {}).id, notes = [];
    let ch = false;
    S.bills = S.bills || [];
    const seen = new Set();
    for (const r of list) {
      seen.add(r.id);
      if (r.status === "live" && mutualAdd(mutualsFrom(r))) ch = true;
      const i = S.bills.findIndex((b) => b.shared && b.shared.id === r.id), loc = S.bills[i];
      const byOther = r.by && r.by.id !== me;
      if (r.status === "live") {
        if (!loc) {
          S.bills.push(Object.assign({ id: "sb" + r.id.toLowerCase() }, r.bill, { shared: sbMeta(r) }));
          if (byOther && r.version === 1) notes.push(`${msgName(r.by)} shared “${r.bill.name}” with you.`);
          ch = true;
        } else if (r.version > loc.shared.version) {
          const dirty = sbSig(loc) !== loc.shared.snap;
          if (dirty && billOpen === loc.id) continue; // you're editing it: yours goes up when you're done, on top of theirs (sbMerge)
          ["icon", "link"].concat(SB_OPTIONAL).forEach((k) => delete loc[k]);
          Object.assign(loc, r.bill, { shared: sbMeta(r) });
          if (U.noteBase) delete U.noteBase[loc.id]; // their notes now, not the ones you started from
          if (byOther) notes.push(`${msgName(r.by)} updated “${r.bill.name}”.`);
          ch = true;
        } else if (JSON.stringify([loc.shared.with, loc.shared.group, loc.shared.look || []]) !== JSON.stringify([r.with, r.group, r.look || []])) {
          Object.assign(loc.shared, { with: r.with, group: r.group, look: r.look || [] }); ch = true;
        }
        const now = S.bills.find((b) => b.shared && b.shared.id === r.id);
        if (now && paidReconcile(now, r)) ch = true;
      } else if (loc) {
        if (r.status === "deleted") { T.billTrashAdd(S, loc, Date.now()); S.bills.splice(i, 1); if (billOpen === loc.id) billOpen = null; if (byOther) notes.push(`${msgName(r.by)} deleted the shared bill “${loc.name}”. Your copy is in Recently Deleted for 30 days.`); }
        else { delete loc.shared; delete loc.split; delete loc.paidAs; loc.updated = r.updated; if (byOther) notes.push(`${msgName(r.by)} stopped sharing “${loc.name}”. You still have your own copy.`); }
        ch = true;
      }
    }
    // Shared bills the server no longer lists for you (you left the group or were removed): keep a private copy.
    if (!partial) S.bills.forEach((b) => { if (b.shared && !seen.has(b.shared.id)) { delete b.shared; delete b.split; delete b.paidAs; b.updated = Date.now(); ch = true; notes.push(`“${b.name}” isn't shared with you anymore. You still have your own copy.`); } });
    if (ch) { S.updatedAt = Date.now(); save(); renderBillsList(); renderBills(); if (U.tab === "cal") renderActive(); }
    if (notes.length) toast(notes.slice(0, 2).join(" "));
  }
  /* Paid marks on shared bills are shared: marking one paid (or unpaid) does it for everyone on the bill.
     A tick is "2026-12|" (monthly) or "2026-12|@2026-12-04": this phone's own paid mark without its bill ID. */
  const sbPending = new Map(); // shared id | tick -> the latest send for it, waiting for the server
  const sbPaidQ = new Map(); // shared id -> its last paid send: a bill's paid marks go up one after another, in order
  const tickOf = (b, pk) => pk.slice(b.id.length);
  function paidTicks(b) {
    const out = new Map();
    Object.keys(S.billsPaid || {}).forEach((k) => (S.billsPaid[k] || []).forEach((pk) => { if (pk === b.id || pk.indexOf(b.id + "@") === 0) out.set(k + "|" + tickOf(b, pk), [k, pk]); }));
    return out;
  }
  // 12.13: a split bill's paid marks for its split months, as the server has them: the whole bill's (w: tick -> who
  // marked it) and each person's part (p: "tick|person" -> who marked it). Kept on this phone only (U.sbMarks), for
  // Borrowed Funds and the bill's status. true when they changed.
  function sbMarksKeep(b, r) {
    const sp = T.billSplit(b), id = r.id || (b.shared && b.shared.id);
    if (!id) return false;
    U.sbMarks = U.sbMarks || {};
    const was = JSON.stringify(U.sbMarks[id] || null), old = U.sbMarks[id];
    if (!sp) delete U.sbMarks[id];
    else {
      const w = {}, p = {};
      r.paid.forEach((x) => { if (T.splitOn(sp, x.t)) w[x.t] = (x.by && x.by.id) || ""; });
      if (Array.isArray(r.parts)) r.parts.forEach((x) => { if (T.splitOn(sp, x.t)) p[x.t + "|" + x.u] = (x.by && x.by.id) || ""; });
      U.sbMarks[id] = { w, p: Array.isArray(r.parts) ? p : (old && old.p) || {} };
    }
    return was !== JSON.stringify(U.sbMarks[id] || null);
  }
  let sbDrawT = null;
  const sbRedraw = () => { clearTimeout(sbDrawT); sbDrawT = setTimeout(() => { if (billOpen == null) renderBillsList(); renderIous(); if (U.tab === "today") renderActive(); }, 0); };
  // Make this phone's paid marks for a shared bill match the server's (r: { id, paid: [{ t, by, at }], parts, paidV }).
  // The first time, marks made here before are kept and sent up (merged), so nobody loses theirs.
  // 12.13: in a split bill's months, your paid mark is your own part: paid when your part is (or you paid the whole
  // bill, or you're the one who pays it and someone did). A change to the split, or to who you are, reads them again.
  function paidReconcile(b, r) {
    if (!Array.isArray(r.paid) || U.adminAs) return false; // an older server
    const me = (U.msgMe || {}).id, mine = paidTicks(b), sp = T.billSplit(b);
    if (sbMarksKeep(b, r)) { write(KEY_U, U); sbRedraw(); }
    const as = sp ? JSON.stringify([sp, me || ""]) : "";
    const first = b.paidV == null;
    if (!first && b.paidV === r.paidV && (b.paidAs || "") === as) return false;
    const srv = new Map();
    r.paid.forEach((x) => { if (!sp || !T.splitOn(sp, x.t) || sp.payer === me || (x.by && x.by.id === me)) srv.set(x.t, x); });
    if (sp) (r.parts || []).forEach((x) => { if (x.u === me && T.splitOn(sp, x.t) && !srv.has(x.t)) srv.set(x.t, Object.assign({}, x, { part: true })); });
    let ch = false;
    S.billsPaid = S.billsPaid || {}; S.billsPaidOn = S.billsPaidOn || {}; S.billsPaidBy = S.billsPaidBy || {};
    const o1 = r.paid.length >= 60 ? r.paid[r.paid.length - 1].t : "", parts = r.parts || [], o2 = parts.length >= 400 ? parts[parts.length - 1].t : "";
    const oldest = o1 > o2 ? o1 : o2;
    const shadow = (k, pk, on) => { if (histShadow) { if (on) histShadow.paid.add(k + "|" + pk); else histShadow.paid.delete(k + "|" + pk); } };
    srv.forEach((x, t) => {
      if (sbPending.has(r.id + "|" + t)) return;
      const k = t.slice(0, t.indexOf("|")), pk = b.id + t.slice(t.indexOf("|") + 1);
      const by = !x.part && x.by && x.by.id !== me ? msgName(x.by) : null;
      if (by) S.billsPaidBy[`${k}|${pk}`] = by; else delete S.billsPaidBy[`${k}|${pk}`];
      if (mine.has(t)) return;
      S.billsPaid[k] = (S.billsPaid[k] || []).concat([pk]);
      const d = new Date(x.at || Date.now());
      S.billsPaidOn[`${k}|${pk}`] = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      shadow(k, pk, true); ch = true;
    });
    const extra = [];
    mine.forEach(([k, pk], t) => {
      if (srv.has(t) || sbPending.has(r.id + "|" + t) || (oldest && t < oldest)) return;
      if (first && !(sp && T.splitOn(sp, t))) { extra.push(t); return; }
      S.billsPaid[k] = (S.billsPaid[k] || []).filter((x) => x !== pk);
      delete S.billsPaidOn[`${k}|${pk}`]; delete S.billsPaidBy[`${k}|${pk}`];
      shadow(k, pk, false); ch = true;
    });
    b.paidV = r.paidV;
    if (as) b.paidAs = as; else delete b.paidAs;
    if (first && extra.length) mapi("bpaidmerge", { id: r.id, ticks: extra }).then((x) => { if (x && x.ok) b.paidV = x.paidV; });
    return ch;
  }
  // Paid / unpaid on a shared bill. Marked and unmarked quickly (undo), the two go up in order, and the server's
  // answer to the first is skipped (the second one's answer settles it), so it can't put the old mark back.
  // part: just your own part of a split bill.
  function sbPaidSend(b, key, pk, label, on, part) {
    const t = key + "|" + tickOf(b, pk), id = b.shared.id, pend = id + "|" + t, mine = { on };
    sbPending.set(pend, mine);
    delete (S.billsPaidBy || {})[`${key}|${pk}`];
    const send = async () => {
      const r = await mapi(part ? "bpart" : "bpaid", { id, tick: t, label, paid: on });
      if (sbPending.get(pend) !== mine) return; // changed again since: the newer send's answer counts
      sbPending.delete(pend);
      const loc = (S.bills || []).find((x) => x.shared && x.shared.id === id);
      if (r && r.ok && Array.isArray(r.paid) && loc) { if (paidReconcile(loc, Object.assign({ id }, r))) { save(); renderBillsList(); renderBills(); } }
      else if (r && r.error) toast(/reach the server/.test(r.error) ? "You're offline, so the others won't see that it's paid yet. Try again when you're back online." : r.error);
    };
    const run = (sbPaidQ.get(id) || Promise.resolve()).then(send, send);
    sbPaidQ.set(id, run);
    run.then(() => { if (sbPaidQ.get(id) === run) sbPaidQ.delete(id); }, () => {});
    return run;
  }
  // 12.13: mark one person's part of a split bill paid or unpaid (yours too). Shown right away; put back if it can't go.
  async function sbPartMark(b, t, user, on) {
    const id = b.shared.id, m = (U.sbMarks || {})[id], me = (U.msgMe || {}).id, key = t + "|" + user;
    if (user === me) {
      // Your own part: the same as swiping the bill (your paid mark), so it goes up like one.
      const k = t.slice(0, 7), pk = b.id + t.slice(t.indexOf("|") + 1);
      S.billsPaid = S.billsPaid || {};
      const has = (S.billsPaid[k] || []).indexOf(pk) >= 0;
      if (has === on) return;
      S.billsPaid[k] = on ? (S.billsPaid[k] || []).concat([pk]) : (S.billsPaid[k] || []).filter((x) => x !== pk);
      if (on) S.billsPaidOn[`${k}|${pk}`] = T.dstr(today()); else delete (S.billsPaidOn || {})[`${k}|${pk}`];
      changed(); renderBillsList(); renderBills(); renderIous();
      return;
    }
    const was = m && (key in m.p) ? m.p[key] : undefined;
    if (m) { if (on) m.p[key] = me; else delete m.p[key]; write(KEY_U, U); renderBillsList(); renderIous(); if (U.tab === "today") renderActive(); }
    const r = await mapi("bpart", { id, tick: t, user, label: paidLabel(b, t.slice(0, 7), b.id + t.slice(t.indexOf("|") + 1)), paid: on });
    if (r && r.ok && Array.isArray(r.paid)) { if (paidReconcile(b, Object.assign({ id }, r))) { save(); renderBills(); } renderBillsList(); renderIous(); return; }
    if (m) { if (was === undefined) delete m.p[key]; else m.p[key] = was; write(KEY_U, U); renderBillsList(); renderIous(); }
    toast(r && r.error ? (/reach the server/.test(r.error) ? "You're offline, so that didn't go through. Try again when you're back online." : r.error) : "That didn't go through. Try again.");
  }
  async function sbSync(minGap) {
    if (!sbOk() || sbBusy || Date.now() - sbAt < (minGap == null ? 30e3 : minGap)) return;
    sbBusy = true; sbAt = Date.now();
    try {
      await sbPushAll();
      const r = await mapi("bills");
      if (r.ok && !U.adminAs) sbApply(r.bills);
      await iouSync();
      await jarSync();
    } finally { sbBusy = false; }
  }
  // Send any shared bill that changed here since the last sync. Not the one open in the editor: it goes once you're
  // done with it (closeBillEditor), as one change, so its history and everyone's 🔔 get one line, not one per pause
  // in typing (commit tells the server so).
  async function sbPushAll() {
    for (const b of (S.bills || []).slice()) {
      for (let tries = 0; tries < 3 && b.shared && billOpen !== b.id; tries++) {
        const f = sbFields(b);
        if (!f.name || JSON.stringify(f) === b.shared.snap) break;
        const keepN = noteKeep.has(b.id);
        const r = await mapi("bupdate", { id: b.shared.id, version: b.shared.version, bill: f, full: true, fields: 4, commit: true, noteKeep: keepN || undefined });
        if (r.ok && r.shared) { noteKeep.delete(b.id); b.shared = sbMeta(r.shared); noteMetaFrom(b, r.shared.bill); paidReconcile(b, r.shared); S.updatedAt = Date.now(); write(KEY_S, S); if (billOpen !== b.id) renderBillsList(); renderBills(); break; }
        if (r.look && r.shared) { sbReset(b, r.shared); paidReconcile(b, r.shared); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills(); toast(r.error || lookWords(b)); break; } // 12.18
        if (r.conflict && r.shared && r.shared.status === "live") { sbMerge(b, f, r.shared); save(); renderBillsList(); renderBills(); continue; }
        if (r.conflict && r.shared) { sbApply([r.shared], true); save(); renderBillsList(); renderBills(); } else if (r.error && !/reach the server/.test(r.error)) toast(r.error);
        break;
      }
    }
  }
  // Someone else changed the bill while yours was on its way: your changes go on top of theirs, then up again.
  // Where you both changed the same thing, yours is kept (theirs is still in the bill's history and the note history).
  const SB_TOGETHER = [["freq", "due", "due2", "start", "every", "unit", "noDate", "trial", "trialKept"], ["balance", "balAsOf", "balType", "balEnd", "limit", "planN"], ["notes", "notesFmt"], ["amount", "was"]];
  function sbMerge(b, f, r) {
    let base = {};
    try { base = JSON.parse(b.shared.snap || "{}") || {}; } catch (_) { /* nothing to compare with: all of yours is kept */ }
    const theirs = sbFields(r.bill), mine = new Set(), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    Object.keys(Object.assign({}, base, f)).forEach((k) => {
      if (!same(f[k], base[k])) (SB_TOGETHER.find((g) => g.indexOf(k) >= 0) || [k]).forEach((x) => mine.add(x));
    });
    const both = [...mine].some((k) => !same(theirs[k], base[k]) && !same(theirs[k], f[k]));
    const was = Object.assign({}, b);
    ["icon", "link"].concat(SB_OPTIONAL).forEach((k) => delete b[k]);
    Object.assign(b, r.bill, { shared: sbMeta(r) });
    mine.forEach((k) => { if (was[k] === undefined) delete b[k]; else b[k] = was[k]; });
    if (sbSig(b) !== b.shared.snap) toast(`${msgName(r.by)} changed “${r.bill.name}” too, just before you. ${both ? "You both changed the same thing, so yours was kept; theirs is in the bill's history." : "Both of your changes are kept."}`);
  }
  // Shared bill changes go up 0.7 s after the last one, so a quick undo sends nothing. The bill open in the editor
  // waits until you're done with it. Going to the background sends the rest right away.
  function sbQueue(ms) {
    if (!sbOk() || !(S.bills || []).some((b) => b.shared)) return;
    clearTimeout(sbTimer);
    sbTimer = setTimeout(sbFlush, ms != null ? ms : 700);
  }
  async function sbFlush() {
    clearTimeout(sbTimer); sbTimer = null;
    if (sbBusy) { sbQueue(); return; }
    sbBusy = true;
    try { await sbPushAll(); } finally { sbBusy = false; }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && sbTimer) sbFlush(); });
  // Mutuals: everyone you've shared a bill with one-on-one, or who shared one with you. Kept with your data (S.mutuals),
  // newest first, so they're ready to pick the next time you share. Usernames update when a shared bill syncs.
  function mutualAdd(people) {
    const me = (U.msgMe || {}).id;
    S.mutuals = Array.isArray(S.mutuals) ? S.mutuals : [];
    let ch = false;
    (people || []).forEach((p) => {
      if (!p || !p.id || p.id === me) return;
      const x = S.mutuals.find((m) => m.id === p.id);
      if (!x) { S.mutuals.unshift({ id: p.id, username: p.username || "", av: p.av || 0, at: Date.now() }); ch = true; }
      else if ((p.username && x.username !== p.username) || (p.av || 0) !== (x.av || 0)) { x.username = p.username || x.username; x.av = p.av || 0; ch = true; }
    });
    return ch;
  }
  const mutualTouch = (people) => { const ids = (people || []).map((p) => p && p.id); S.mutuals = (S.mutuals || []).map((m) => (ids.indexOf(m.id) >= 0 ? Object.assign({}, m, { at: Date.now() }) : m)).sort((a, b) => (b.at || 0) - (a.at || 0)); };
  const mutualsFrom = (sh) => (sh && !sh.group ? sh.with || [] : []);
  // Get the newest mutuals from the server (someone may have just shared a bill with you). Never waits more than 2.5s.
  let mutAt = 0;
  async function mutualsFresh() {
    if (!sbOk() || U.adminAs || Date.now() - mutAt < 3e3) return;
    mutAt = Date.now();
    const get = mapi("bills").then((r) => {
      if (!r || !r.ok) return;
      let ch = false;
      r.bills.forEach((x) => { if (x.status === "live" && mutualAdd(mutualsFrom(x))) ch = true; });
      if (ch) { S.updatedAt = Date.now(); save(); }
    }).catch(() => {});
    await Promise.race([get, new Promise((r) => setTimeout(r, 2500))]);
  }
  // Pick who to share something with: your mutuals, a group, people you message, or usernames and IDs.
  // send({ group } or { to: [...] }) shares it; true when it went.
  async function sharePickModal(title, note, send, opt) {
    const [c] = await Promise.all([mapi("chats"), mutualsFresh()]);
    if (c.error) { toast(c.error); return; }
    const groups = c.chats.filter((x) => x.group).map((x) => x.group), mutuals = (S.mutuals || []).filter((m) => m.id !== (U.msgMe || {}).id);
    const people = c.chats.filter((x) => x.with && !mutuals.some((m) => m.id === x.with.id)).map((x) => x.with);
    const pick = (list) => `<div class="g-pick">${list.map((p) => `<button type="button" data-sbp="#${esc(p.id)}" data-nm="${esc(msgName(p))}" aria-pressed="false">${avatarHtml(p, "xs")}${esc(msgName(p))}</button>`).join("")}</div>`;
    openModal(title, `<div class="group-form">
        ${mutuals.length ? `<div class="muted small">🤝 Your mutuals (you've shared bills before):</div>${pick(mutuals)}` : ""}
        ${groups.length ? `<div class="muted small">${mutuals.length ? "Or with a group:" : "With a group:"}</div><div class="g-pick">${groups.map((g) => `<button type="button" data-sbg="${esc(g.id)}" aria-pressed="false">👥 ${esc(g.name)}</button>`).join("")}</div>` : ""}
        ${people.length ? `<div class="muted small">${groups.length || mutuals.length ? "Or people you message:" : "With people:"}</div>${pick(people)}` : ""}
        <label>${people.length || groups.length || mutuals.length ? "Anyone else" : "People"} <span class="muted small">(usernames or IDs, separated by commas)</span><input id="sbMore" type="text" autocomplete="off" autocapitalize="off" placeholder="sam, K7Q2MX" /></label>
        <p class="muted small">${note}</p>
        ${opt && opt.look ? '<div class="sb-look hidden" id="sbLook"></div>' : ""}
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Share", act: async () => {
        const g = $("modalBody").querySelector("[data-sbg].on");
        const to = qsa("#modalBody [data-sbp].on").map((x) => x.dataset.sbp).concat(msgSplit($("sbMore").value));
        if (!g && !to.length) { toast("Pick a group or someone to share it with."); return; }
        const look = g ? [] : qsa("#sbLook [data-lk]:checked").map((x) => x.dataset.lk);
        await send(g ? { group: g.dataset.sbg } : Object.assign({ to }, look.length ? { look } : {}));
      } }]);
    $("modalBody").onclick = (e) => {
      const t = e.target.closest("[data-sbg],[data-sbp]"); if (!t) return;
      if (t.dataset.sbg) qsa("#modalBody [data-sbg], #modalBody [data-sbp]").forEach((x) => { if (x !== t) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); } });
      else qsa("#modalBody [data-sbg]").forEach((x) => { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
      t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on"));
      lookPaint();
    };
    // 12.18: a Look only switch for each person picked, off unless turned on. For a group it's set on the bill after.
    const lookPaint = () => {
      const box = $("sbLook"); if (!box) return;
      const g = $("modalBody").querySelector("[data-sbg].on"), was = new Set(qsa("#sbLook [data-lk]:checked").map((x) => x.dataset.lk));
      const ppl = g ? [] : qsa("#modalBody [data-sbp].on").map((x) => ({ k: x.dataset.sbp, n: x.dataset.nm || x.dataset.sbp })).concat(msgSplit($("sbMore").value).map((v) => ({ k: v, n: v })));
      box.classList.toggle("hidden", !g && !ppl.length);
      box.innerHTML = g ? `<p class="muted small">🔒 To make someone in the group look-only, open the bill once it's shared and tap <b>Look only…</b></p>`
        : `<div class="muted small">🔒 <b>Look only</b>: they see it and mark it paid, but can't change or delete it.</div>${ppl.map((p) => `<label class="notif-switch sb-lk"><span><b>${esc(p.n)}</b></span><input type="checkbox" role="switch" data-lk="${esc(p.k)}"${was.has(p.k) ? " checked" : ""} aria-label="Look only for ${esc(p.n)}" /><i aria-hidden="true"></i></label>`).join("")}`;
    };
    if (opt && opt.look) $("sbMore").addEventListener("input", lookPaint);
  }
  async function sbShareModal(b) {
    if (!sbOk()) { toast(U.adminAs ? "Exit the person you're logged in as first." : "To share bills you need an account. Open Messages to make one."); return; }
    if (!String(b.name || "").trim()) { toast("Give the bill a name first."); return; }
    await sharePickModal(`Share “${b.name}”`, `Everyone you share it with sees it in their Bills and can change, delete or stop sharing it. Marking it paid marks it paid for everyone; reminders stay on each person's phone. To split the cost, open it once it's shared and turn on <b>Split it</b>.${b.notes ? " Its notes are shared too (not their earlier versions)." : ""}`, async (who) => {
      const r = await mapi("bshare", Object.assign({ bill: sbShareFields(b) }, who));
      if (r.error) { toast(r.error); return; }
      b.shared = sbMeta(r.shared); noteMetaFrom(b, r.shared.bill); mutualAdd(mutualsFrom(r.shared)); mutualTouch(mutualsFrom(r.shared));
      S.updatedAt = Date.now(); save(); closeModal(); renderBillsList(); renderBills();
      const lk = sbPeople(b).filter((p) => lookOnly(b, p.id)).map(msgName);
      toast(`Shared “${b.name}” with ${sbWith(b, true)}.${lk.length ? ` ${andList(lk)} can only look at it and mark it paid.` : ""}`);
    }, { look: true });
  }
  // 12.18: who's look-only on a shared bill, changed from its editor (anyone who can change the bill can).
  function lookSetModal(b) {
    const me = (U.msgMe || {}).id, ppl = sbPeople(b).filter((p) => p.id !== me);
    const paint = () => ppl.map((p) => { const on = lookOnly(b, p.id); return `<label class="notif-switch sb-lk"><span><span class="sb-lkn">${avatarHtml(p, "xs")}<b>${esc(msgName(p))}</b></span><small class="muted">${on ? "Can look and mark it paid" : "Can change it"}</small></span><input type="checkbox" role="switch" data-lku="${esc(p.id)}"${on ? " checked" : ""} aria-label="Look only for ${esc(msgName(p))}" /><i aria-hidden="true"></i></label>`; }).join("");
    openModal(`Look only: “${b.name}”`, `<div class="group-form"><p class="muted small">Someone who's look-only sees the bill and its notes and can mark it paid (their own part, on a split bill). They can't change it, delete it or stop sharing it.</p><div id="lkList" class="sb-lookl">${paint()}</div></div>`, [{ label: "Done", act: () => closeModal() }]);
    $("lkList").addEventListener("change", async (e) => {
      const x = e.target.closest("[data-lku]"); if (!x) return;
      x.disabled = true;
      const r = await mapi("blook", { id: b.shared.id, user: "#" + x.dataset.lku, on: x.checked });
      if (r.ok && r.shared) { Object.assign(b.shared, { look: r.shared.look || [], updated: r.shared.updated, by: r.shared.by }); S.updatedAt = Date.now(); save(); }
      else toast(r.error || "Couldn't change it. Try again.");
      if ($("lkList")) $("lkList").innerHTML = paint();
      const sh = qs("#billsList .bill-edit.open .be-share"); if (sh && billOpen === b.id) sh.innerHTML = sbShareHtml(b);
    });
  }
  // 12.18: what Timely just changed on a bill you can only look at goes back. Paid marks aren't part of the bill, and
  // your own reminder days stay on your phone, so those still work.
  function lookKeep(list) {
    let words = "";
    list.forEach((was) => {
      const i = (S.bills || []).findIndex((x) => x.id === was.id), now = i >= 0 ? S.bills[i] : null;
      if (now && now.shared && sbSig(now) === sbSig(was)) return;
      if (now) { const rm = now.remind; S.bills[i] = was; if (rm == null || rm === "") delete was.remind; else was.remind = rm; }
      else { S.bills = (S.bills || []).concat([was]); S.billsTrash = (S.billsTrash || []).filter((y) => !(y && y.bill && y.bill.id === was.id)); }
      words = words || lookWords(was);
    });
    return words;
  }
  function sbRemoveModal(b) {
    const go = async (mode) => {
      await sbPushAll();
      const r = await mapi("bremove", { id: b.shared.id, version: b.shared.version, mode });
      if (r.conflict && r.shared) { closeModal(); toast(r.error || "Someone just changed this bill. Look it over, then try again."); sbApply([r.shared], true); return; }
      if (r.error) { toast(r.error); return; }
      if (mode === "delete") { T.billTrashAdd(S, b, Date.now()); S.bills = S.bills.filter((x) => x !== b); if (billOpen === b.id) billOpen = null; }
      else { delete b.shared; delete b.split; delete b.paidAs; b.updated = Date.now(); }
      S.updatedAt = Date.now(); save(); closeModal(); renderBillsList(); renderBills();
      toast(mode === "delete" ? `Deleted “${b.name}” for everyone. Your copy is in Recently Deleted for 30 days.` : `“${b.name}” isn't shared anymore. Everyone keeps their own copy.`);
    };
    openModal(`Remove “${b.name}”?`, `<p>This bill is shared with <b>${esc(sbWith(b, true))}</b>.</p><p class="muted small"><b>Delete for everyone</b> takes it out of everyone's Bills. <b>Stop sharing</b> keeps a private copy for each person, and changes stop syncing.</p>`,
      [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Stop sharing", cls: "ghost", act: () => go("unshare") }, { label: "Delete for everyone", cls: "danger", act: () => go("delete") }]);
  }

  /* ---------- 12.13: shared savings jars ---------- */
  // A shared jar is a goal with shared: { id, version, by, group, with, movesV, status, updated, snap }. The server keeps
  // how much is in it and each bit of money put in or taken out (with who did it), so everyone on it sees the same jar.
  // Anyone on it can add money, take some out, change it, delete it, or stop sharing it (everyone keeps their own copy).
  const okJarC = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const jarFields = (g) => {
    const o = { name: String(g.name || "").replace(/\s+/g, " ").trim().slice(0, 30), target: Math.round((+g.target || 0) * 100) / 100 };
    if (g.by && T.dnum(g.by) != null) o.by = g.by;
    if (okJarC(g.color)) o.color = g.color.toLowerCase();
    return o;
  };
  const jarMeta = (r) => ({ id: r.id, version: r.version, by: r.by, group: r.group, with: r.with, movesV: r.movesV, status: r.status, updated: r.updated, snap: JSON.stringify(jarFields(r.jar)) });
  const jarLog = (r) => (r.moves || []).slice().reverse().map((m) => ({ at: m.at, amt: m.amt, by: m.by }));
  const jarPend = new Map(); // shared id -> money moves on their way to the server (their copy waits for those)
  const jarWith = (g, full) => {
    const sh = g.shared, me = (U.msgMe || {}).id;
    if (!sh) return "";
    if (sh.group) return sh.group.name;
    const others = (sh.with || []).filter((p) => p.id !== me).map(msgName);
    return full || others.length <= 2 ? others.join(", ") || "no one else" : `${others.slice(0, 2).join(", ")} +${others.length - 2}`;
  };
  // The server's copy of a shared jar, into this phone's goal (not the amount while a move of yours is on its way).
  function jarTake(g, r) {
    g.name = r.jar.name; g.target = r.jar.target;
    if (r.jar.by) g.by = r.jar.by; else delete g.by;
    if (r.jar.color) g.color = r.jar.color;
    if (!jarPend.has(r.id)) { g.saved = r.saved; g.log = jarLog(r); }
    g.shared = jarMeta(r); g.updated = r.updated;
  }
  // partial: only these jars (one sent back after a clash), so the others aren't taken as gone.
  function jarApply(list, partial) {
    const me = (U.msgMe || {}).id, notes = [];
    let ch = false;
    S.goals = goalsAll();
    const seen = new Set();
    for (const r of (list || []).filter(Boolean)) {
      seen.add(r.id);
      const loc = S.goals.find((g) => g.shared && g.shared.id === r.id), byOther = r.by && r.by.id !== me;
      if (r.status === "live") {
        if (r.with && mutualAdd(r.group ? [] : r.with)) ch = true;
        if (!loc) {
          const g = { id: "gs" + r.id.toLowerCase(), made: Date.now(), color: JAR_COLORS[S.goals.length % JAR_COLORS.length] };
          jarTake(g, r); S.goals.push(g); ch = true;
          if (byOther && r.version === 1) notes.push(`${msgName(r.by)} shared the savings jar “${r.jar.name}” with you.`);
          continue;
        }
        const was = JSON.stringify([jarFields(loc), loc.saved, loc.shared]);
        if (r.version !== loc.shared.version || r.movesV !== loc.shared.movesV || JSON.stringify([r.with, r.group]) !== JSON.stringify([loc.shared.with, loc.shared.group])) jarTake(loc, r);
        if (was !== JSON.stringify([jarFields(loc), loc.saved, loc.shared])) ch = true;
      } else if (loc) {
        if (r.status === "deleted") { S.goals = S.goals.filter((g) => g !== loc); if (byOther) notes.push(`${msgName(r.by)} deleted the shared savings jar “${loc.name}”.`); }
        else { delete loc.shared; loc.saved = r.saved; loc.updated = Date.now(); if (byOther) notes.push(`${msgName(r.by)} stopped sharing the savings jar “${loc.name}”. You still have your own copy.`); }
        ch = true;
      }
    }
    // Shared jars the server no longer lists for you (you left the group or were taken off): your own copy now.
    if (!partial) S.goals.forEach((g) => { if (g.shared && !seen.has(g.shared.id)) { delete g.shared; g.updated = Date.now(); ch = true; notes.push(`The savings jar “${g.name}” isn't shared with you anymore. You still have your own copy.`); } });
    if (ch) { S.updatedAt = Date.now(); save(); renderGoals(); if (U.tab === "today") renderActive(); jarSheetRedraw(); }
    if (notes.length) toast(notes.slice(0, 2).join(" "));
  }
  async function jarSync() {
    if (!sbOk() || U.adminAs) return;
    const r = await mapi("jars");
    if (r && r.ok && Array.isArray(r.jars)) jarApply(r.jars);
  }
  // Money in (amt > 0) or out of a shared jar. The jar already shows it; if the server doesn't take it, it comes back out.
  async function jarMoveSend(g, amt, ck) {
    const id = g.shared.id;
    jarPend.set(id, (jarPend.get(id) || 0) + 1);
    let r = null;
    try { r = await mapi("jmove", { id, amount: amt, ck }); } catch (_) { r = null; }
    const left = (jarPend.get(id) || 1) - 1;
    if (left > 0) jarPend.set(id, left); else jarPend.delete(id);
    const loc = goalsAll().find((x) => x.shared && x.shared.id === id) || g;
    if (r && r.ok) {
      if (!jarPend.has(id)) { loc.saved = r.saved; loc.log = jarLog(r); }
      if (loc.shared) loc.shared.movesV = r.movesV;
      S.updatedAt = Date.now(); save(); jarSheetRedraw(); renderGoals();
      return true;
    }
    loc.log = (loc.log || []).filter((x) => x.ck !== ck);
    if (r && typeof r.saved === "number" && !jarPend.has(id)) { loc.saved = r.saved; if (r.moves) loc.log = jarLog(r); }
    else loc.saved = Math.max(0, Math.round(((+loc.saved || 0) - amt) * 100) / 100);
    S.updatedAt = Date.now(); save(); jarSheetRedraw(); renderGoals();
    if (r && r.gone) jarSync();
    toast(r && r.error ? (/reach the server/.test(r.error) ? "You're offline, so that didn't go in the jar. Try again when you're back online." : r.error) : "That didn't go through. Try again.");
    return false;
  }
  async function jarShareModal(g) {
    if (!sbOk()) { toast(U.adminAs ? "Exit the person you're logged in as first." : "To share a jar you need an account. Open Messages to make one."); return; }
    await sharePickModal(`Share “${g.name}”`, "Everyone you share it with sees it in their Goals and can add money, take some out, change it, delete it or stop sharing it. The money in it is only a note: Timely never moves any.", async (who) => {
      const r = await mapi("jshare", Object.assign({ jar: jarFields(g), saved: Math.round((+g.saved || 0) * 100) / 100 }, who));
      if (r.error) { toast(r.error); return; }
      g.shared = jarMeta(r.shared); g.saved = r.shared.saved; g.log = jarLog(r.shared);
      if (!r.shared.group) { mutualAdd(r.shared.with); mutualTouch(r.shared.with); }
      S.updatedAt = Date.now(); save(); renderGoals();
      toast(`Shared “${g.name}” with ${jarWith(g, true)}.`);
      goalSheet(g.id);
    });
  }
  function jarRemoveModal(g) {
    const go = async (mode) => {
      const r = await mapi("jremove", { id: g.shared.id, version: g.shared.version, mode });
      if (r.conflict && r.shared) { closeModal(); toast(r.error || "Someone just changed this jar. Look it over, then try again."); jarApply([r.shared], true); return; }
      if (r.error && !r.gone) { toast(r.error); return; }
      if (mode === "delete") S.goals = goalsAll().filter((x) => x !== g);
      else { delete g.shared; g.updated = Date.now(); }
      S.updatedAt = Date.now(); save(); closeModal(); renderGoals(); if (U.tab === "today") renderActive();
      toast(mode === "delete" ? `Deleted the jar “${g.name}” for everyone.` : `“${g.name}” isn't shared anymore. Everyone keeps their own copy.`);
    };
    openModal(`Remove “${g.name}”?`, `<p>This jar is shared with <b>${esc(jarWith(g, true))}</b>.</p><p class="muted small"><b>Delete for everyone</b> takes it out of everyone's Goals. <b>Stop sharing</b> keeps a copy for each person, with what's in it now, and it stops syncing.</p>`,
      [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Stop sharing", cls: "ghost", act: () => go("unshare") }, { label: "Delete for everyone", cls: "danger", act: () => go("delete") }]);
  }

  /* ---------- Borrowed Funds (it used to be called IOUs): who owes who ---------- */
  // The list lives on the server; U.ious is the last copy, so the card (and Timely) work offline too.
  // Entries someone shared with you come with dir "view": you can see them but not change them, and they're not in your totals.
  const iouMine = (id) => !!(id && U.msgMe && id === U.msgMe.id);
  const iouPeople = (x) => [x.with, x.from, x.to, x.sharedBy, x.by].concat(x.shared || [], x.people || []).filter(Boolean);
  const iouBy = (x, id) => (iouMine(id) ? "you" : msgName(iouPeople(x).find((p) => p.id === id) || { id }));
  // 12.13: what's owed for split bills. Someone paid the whole bill (the bill's paid mark is theirs) and someone else on
  // it hasn't paid their part: they owe them that part. Only the ones between you and someone else, newest first.
  // Worked out from the bills' paid marks, so it clears itself once that part is marked paid.
  function splitOwed() {
    const me = (U.msgMe || {}).id, out = [];
    if (!me || !SERVER || U.adminAs) return out;
    (S.bills || []).forEach((b) => {
      const sp = T.billSplit(b), m = b.shared && (U.sbMarks || {})[b.shared.id];
      if (!sp || !m) return;
      const ppl = sbPeople(b), ids = ppl.map((p) => p.id);
      Object.keys(m.w).forEach((t) => {
        const P = m.w[t];
        if (!P || ids.indexOf(P) < 0 || !T.splitOn(sp, t)) return;
        const shares = T.splitShares(sp, ids, T.billAmountAt(b, t));
        ids.forEach((X) => {
          if (X === P || !(shares[X] > 0) || (t + "|" + X) in m.p || (P !== me && X !== me)) return;
          const other = ppl.find((p) => p.id === (P === me ? X : P));
          out.push({ id: `sp:${b.shared.id}:${t}:${X}`, split: true, billId: b.id, tick: t, user: X, dir: P === me ? "owes_me" : "i_owe", with: other, amount: shares[X], original: shares[X],
            note: `${b.name} (${paidLabel(b, t.slice(0, 7), b.id + t.slice(t.indexOf("|") + 1))})`, status: "open", updated: (b.shared && b.shared.updated) || 0 });
        });
      });
    });
    return out.sort((a, c) => (a.tick < c.tick ? 1 : a.tick > c.tick ? -1 : 0));
  }
  const iouOwn = () => (U.ious || []).filter((x) => x.dir !== "view");
  const iouSeen = () => (U.ious || []).filter((x) => x.dir === "view" && x.status !== "deleted");
  const iouOpen = () => iouOwn().filter((x) => x.status === "open");
  const iouTotals = () => {
    let owed = 0, owe = 0;
    iouOpen().concat(splitOwed()).forEach((x) => { if (x.dir === "owes_me") owed += x.amount; else owe += x.amount; });
    return { owed: Math.round(owed * 100) / 100, owe: Math.round(owe * 100) / 100 };
  };
  const iouLine = (x) => {
    if (x.dir === "view") return `<b>${esc(msgName(x.from))}</b> owes <b>${esc(msgName(x.to))}</b>`;
    const who = esc(msgName(x.with));
    return x.dir === "owes_me" ? `<b>${who}</b> owes you` : `You owe <b>${who}</b>`;
  };
  const iouAmtNow = (x) => (x.status === "settled" ? x.original : x.amount);
  const iouSharedWith = (x) => (x.shared || []).map(msgName).join(", ");
  function iouKeep(x) {
    const list = (U.ious || []).filter((y) => y.id !== x.id);
    if (x.status !== "deleted") list.unshift(x);
    list.sort((a, b) => b.updated - a.updated);
    U.ious = list; write(KEY_U, U);
  }
  let iouAt = 0;
  async function iouSync() {
    if (!sbOk()) return;
    iouAt = Date.now();
    const r = await mapi("ious", { views: true });
    if (!r.ok) return;
    const old = new Map((U.ious || []).map((x) => [x.id, x.version])), me = (U.msgMe || {}).id, notes = [];
    r.ious.forEach((x) => {
      if (x.dir === "view") return; // shared with you: your Notifications say what changed
      if (old.has(x.id) ? old.get(x.id) >= x.version : x.status !== "open" || !U.ious) return;
      if (x.by && x.by.id !== me && U.ious) notes.push(x.status === "deleted" ? `${msgName(x.by)} deleted an entry in Borrowed Funds.` : `${msgName(x.by)} ${x.version === 1 ? "added" : "updated"} an entry with you in Borrowed Funds.`);
    });
    U.ious = r.ious.filter((x) => x.status !== "deleted");
    write(KEY_U, U);
    if (U.tab === "bills") renderIous();
    if (notes.length) toast(notes.slice(0, 2).join(" "));
  }
  let iouOpenId = null;
  function renderIous() {
    const M = MB, box = $("iouBody"); if (!box) return;
    if (!sbOk()) {
      box.innerHTML = `<p class="muted small">${U.adminAs ? "Exit the person you're logged in as to see your Borrowed Funds." : "Keep track of money you borrow from or lend to friends. You both see it and either of you can update it, and you can share an entry so others can see it. You need an account for this."}</p>
        ${U.adminAs ? "" : `<div class="btn-row"><button class="btn ghost" type="button" data-iou-acct>Create account or log in</button></div>`}`;
      return;
    }
    const own = iouOwn(), open = iouOpen(), done = own.filter((x) => x.status === "settled"), seen = iouSeen(), t = iouTotals();
    const paidPart = (x) => (x.status === "settled" ? "Settled · " : x.amount < x.original ? `${M(x.original - x.amount)} of ${M(x.original)} paid · ` : "");
    // 12.09: tap an entry to see what you can do with it (one entry open at a time).
    const opn = (x) => iouOpenId === x.id;
    const row = (x) => `<div class="iou-row tap${x.status === "settled" ? " settled" : ""}${opn(x) ? " open" : ""}" data-iou="${esc(x.id)}">
        <div class="iou-main" role="button" tabindex="0" aria-expanded="${opn(x)}">${avatarHtml(x.with, "sm")}<span>${iouLine(x)}${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ""}</span>
          <b class="iou-amt ${x.dir === "owes_me" ? "good" : "bad"}">${M(iouAmtNow(x))}</b></div>
        <span class="be-upd">${paidPart(x)}Updated ${ago(x.updated)} by ${esc(iouBy(x, x.by && x.by.id))}</span>
        ${(x.shared || []).length ? `<span class="iou-sh">${ico("users", "iou-sh-ic")}Shared with ${esc(iouSharedWith(x))}</span>` : ""}
        ${opn(x) ? `<div class="iou-btns">${x.status === "open"
          ? `<button type="button" class="btn small" data-iact="pay">Paid some</button><button type="button" class="btn small ghost" data-iact="settle">✓ Settled</button>`
          : `<button type="button" class="btn small ghost" data-iact="reopen">↩ Reopen</button>`}<button type="button" class="btn small ghost" data-iact="share">Share</button><button type="button" class="btn small ghost" data-iact="edit">Edit</button></div>` : ""}
      </div>`;
    const vrow = (x) => `<div class="iou-row view tap${x.status === "settled" ? " settled" : ""}${opn(x) ? " open" : ""}" data-iou="${esc(x.id)}">
        <div class="iou-main" role="button" tabindex="0" aria-expanded="${opn(x)}">${avatarHtml(x.from, "sm")}<span>${iouLine(x)}${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ""}</span>
          <b class="iou-amt">${M(iouAmtNow(x))}</b></div>
        <span class="be-upd">${paidPart(x)}Shared by ${esc(iouBy(x, x.sharedBy && x.sharedBy.id))} · updated ${ago(x.updated)}</span>
        ${opn(x) ? '<div class="iou-btns"><button type="button" class="btn small ghost" data-iact="view">Details</button><button type="button" class="btn small ghost" data-iact="leave">Stop seeing it</button></div>' : ""}
      </div>`;
    const sps = splitOwed();
    const srow = (x) => `<div class="iou-row split" data-spo="${esc(x.id)}">
        <div class="iou-main">${avatarHtml(x.with, "sm")}<span>${iouLine(x)} <span class="muted">· ${esc(x.note)}</span></span>
          <b class="iou-amt ${x.dir === "owes_me" ? "good" : "bad"}">${M(x.amount)}</b></div>
        <div class="iou-btns"><button type="button" class="btn small" data-spaid="${esc(x.id)}" aria-label="${x.dir === "owes_me" ? `Mark ${esc(msgName(x.with))}'s part paid` : "Mark your part paid"}: ${esc(x.note)}">${ico("check", "mi-ic")} ${x.dir === "owes_me" ? "They paid me" : "I paid it"}</button></div>
      </div>`;
    const spBox = sps.length ? `<div class="iou-split"><h3 class="iou-h">${ico("split", "h-ic")} From split bills</h3>${sps.slice(0, 30).map(srow).join("")}</div>` : "";
    box.innerHTML = `<div class="iou-tot"><div><span class="muted small">People owe you</span><b class="good">${M(t.owed)}</b></div><div><span class="muted small">You owe</span><b class="bad">${M(t.owe)}</b></div></div>
      ${spBox}
      ${open.length ? open.map(row).join("") : sps.length ? "" : `<p class="bill-empty">Nothing open. Add it here when someone spots you, or you spot them.</p>`}
      ${done.length ? `<details class="iou-done"><summary>Settled (${done.length})</summary>${done.slice(0, 30).map(row).join("")}</details>` : ""}
      <div class="btn-row"><button class="btn" type="button" data-iact="add">+ Add to Borrowed Funds</button></div>
      ${seen.length ? `<div class="iou-seen"><h3 class="iou-h">${ico("users", "h-ic")} Shared with you</h3>
        <p class="muted small">You can see these, but only the two people on each one can change them. They aren't in your totals.</p>
        ${seen.map(vrow).join("")}</div>` : ""}`;
  }
  async function iouSend(x, body, okMsg) {
    const r = await mapi("iupdate", Object.assign({ id: x.id, version: x.version }, body));
    if (r.conflict && r.iou) { iouKeep(r.iou); renderIous(); toast(`${msgName(r.iou.by)} just changed this, so you're seeing their version. Try again if you still need to.`); return null; }
    if (r.error) {
      const gone = r.gone || r.error === "That IOU is gone.";
      toast(gone ? "That entry was deleted." : r.error);
      if (gone) { iouKeep(Object.assign({}, x, { status: "deleted" })); renderIous(); }
      return null;
    }
    iouKeep(r.iou); renderIous(); if (okMsg) toast(okMsg(r.iou));
    return r.iou;
  }
  async function iouAddModal(pre) {
    if (!sbOk()) { toast(U.adminAs ? "Exit the person you're logged in as first." : "To use Borrowed Funds you need an account. Open Messages to make one."); return; }
    let dir = (pre && pre.dir) || "owes_me";
    const c = await mapi("chats");
    const people = c.error ? (U.msgPeople || []) : c.chats.filter((x) => x.with).map((x) => x.with);
    if (!c.error) msgCache(c.chats);
    openModal("Add to Borrowed Funds", `<div class="group-form">
        <div class="seg wide" id="iouDir"><button type="button" data-dir="owes_me">They owe me</button><button type="button" data-dir="i_owe">I owe them</button></div>
        ${people.length ? `<div class="muted small">Who:</div><div class="g-pick">${people.map((p) => `<button type="button" data-ip="#${esc(p.id)}" aria-pressed="false">${esc(msgName(p))}</button>`).join("")}</div>` : ""}
        <label>${people.length ? "Or someone else" : "Who"} <span class="muted small">(username or ID)</span><input id="iouWho" type="text" autocomplete="off" autocapitalize="off" placeholder="sam" /></label>
        <label>Amount<input id="iouAmt" type="text" inputmode="decimal" autocomplete="off" placeholder="$0.00" /></label>
        <label>What for <span class="muted small">(optional)</span><input id="iouNote" type="text" maxlength="80" autocomplete="off" placeholder="pizza, gas, tickets…" /></label>
        <p class="muted small">They see it too and get a note in your chat. Either of you can change it, log payments, settle it or share it so others can see it.</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Add", act: async () => {
        const pick = $("modalBody").querySelector("[data-ip].on"), who = ($("iouWho").value.trim() || (pick && pick.dataset.ip) || "");
        if (!who) { toast("Pick who it's with."); return; }
        const r = await mapi("iadd", { with: who, amount: $("iouAmt").value, note: $("iouNote").value, dir });
        if (r.error) { toast(r.error); return; }
        iouKeep(r.iou); closeModal(); renderIous();
        toast(r.iou.dir === "owes_me" ? `Added: ${msgName(r.iou.with)} owes you ${M(r.iou.amount)}.` : `Added: you owe ${msgName(r.iou.with)} ${M(r.iou.amount)}.`);
      } }]);
    const setDir = () => qsa("#iouDir button").forEach((b) => { const on = b.dataset.dir === dir; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
    setDir();
    $("modalBody").onclick = (e) => {
      const d = e.target.closest("[data-dir]"); if (d) { dir = d.dataset.dir; setDir(); return; }
      const t = e.target.closest("[data-ip]"); if (!t) return;
      qsa("#modalBody [data-ip]").forEach((x) => { if (x !== t) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); } });
      t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on"));
      if (t.classList.contains("on")) $("iouWho").value = "";
    };
    if (pre && pre.with) $("iouWho").value = pre.with;
    if (pre && pre.amount) $("iouAmt").value = pre.amount;
  }
  // Share an entry so others can see it: people you message, everyone in a group, or anyone by username or ID.
  // Who can see it now is listed with Remove. Either person on it can do this; the other one is told.
  async function iouShareModal(x, chats) {
    if (!sbOk()) return;
    if (!chats) {
      const c = await mapi("chats");
      if (c.error) { toast(c.error); return; }
      msgCache(c.chats); chats = c.chats;
    }
    const cur = x.shared || [], skip = (p) => !p || iouMine(p.id) || (x.with && p.id === x.with.id) || cur.some((y) => y.id === p.id);
    const groups = chats.filter((y) => y.group).map((y) => y.group), people = chats.filter((y) => y.with && !skip(y.with)).map((y) => y.with);
    openModal("Share with others", `<div class="group-form" id="iouShare">
        <p class="iou-sum">${iouLine(x)} <b>${M(iouAmtNow(x))}</b>${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ""}${x.status === "settled" ? ` <span class="muted small">(settled)</span>` : ""}</p>
        ${cur.length ? `<div class="muted small">Can see it now:</div><div class="iou-viewers">${cur.map((p) => `<span class="iou-vw">${avatarHtml(p, "xs")}<span>${esc(msgName(p))}</span><button type="button" class="link-btn" data-unshare="${esc(p.id)}" aria-label="Stop sharing with ${esc(msgName(p))}">Remove</button></span>`).join("")}</div>` : ""}
        ${groups.length ? `<div class="muted small">With a group:</div><div class="g-pick">${groups.map((g) => `<button type="button" data-isg="${esc(g.id)}" aria-pressed="false">👥 ${esc(g.name)}</button>`).join("")}</div>` : ""}
        ${people.length ? `<div class="muted small">${groups.length ? "Or people you message:" : "With people you message:"}</div><div class="g-pick">${people.map((p) => `<button type="button" data-isp="#${esc(p.id)}" aria-pressed="false">${avatarHtml(p, "xs")}${esc(msgName(p))}</button>`).join("")}</div>` : ""}
        <label>${people.length || groups.length ? "Anyone else" : "Who"} <span class="muted small">(usernames or IDs, separated by commas)</span><input id="iouShMore" type="text" autocomplete="off" autocapitalize="off" placeholder="sam, K7Q2MX" /></label>
        <p class="muted small">They'll see it under <b>Shared with you</b> in their Borrowed Funds, but can't change it. ${esc(msgName(x.with))} is told and can stop sharing it too.</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Share", act: async () => {
        const g = $("modalBody").querySelector("[data-isg].on");
        const add = qsa("#modalBody [data-isp].on").map((y) => y.dataset.isp).concat(msgSplit($("iouShMore").value));
        if (!g && !add.length) { toast("Pick a group or someone to share it with."); return; }
        const r = await mapi("ishare", Object.assign({ id: x.id, add }, g ? { group: g.dataset.isg } : {}));
        if (r.gone) { iouKeep(Object.assign({}, x, { status: "deleted" })); closeModal(); renderIous(); toast("That entry was deleted."); return; }
        if (r.error) { toast(r.error); return; }
        iouKeep(r.iou); closeModal(); renderIous();
        toast(r.added.length ? `Shared with ${r.added.join(", ")}. They can see it but can't change it.` : "Everyone you picked can already see it.");
      } }]);
    $("iouShare").onclick = async (e) => {
      const un = e.target.closest("[data-unshare]");
      if (un) {
        un.disabled = true;
        const r = await mapi("ishare", { id: x.id, remove: [un.dataset.unshare] });
        if (r.gone) { iouKeep(Object.assign({}, x, { status: "deleted" })); closeModal(); renderIous(); toast("That entry was deleted."); return; }
        if (r.error) { un.disabled = false; toast(r.error); return; }
        iouKeep(r.iou); renderIous();
        if (r.removed.length) toast(`Stopped sharing with ${r.removed.join(", ")}.`);
        iouShareModal(r.iou, chats);
        return;
      }
      const t = e.target.closest("[data-isg],[data-isp]"); if (!t) return;
      if (t.dataset.isg) qsa("#modalBody [data-isg]").forEach((y) => { if (y !== t) { y.classList.remove("on"); y.setAttribute("aria-pressed", "false"); } });
      t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on"));
    };
  }
  const iouHistHtml = (x) => (x.history || []).slice().reverse().map((h) => `<li><span class="muted small">${esc(ago(h.at))} · ${esc(iouBy(x, h.by))}</span><br>${esc(h.text)}</li>`).join("");
  // Shared with you: the details (read-only), and stop seeing it.
  function iouViewModal(x) {
    const hist = iouHistHtml(x);
    openModal("Shared with you", `<div class="group-form">
        <p class="iou-sum">${iouLine(x)} <b>${M(iouAmtNow(x))}</b>${x.status === "settled" ? ` <span class="muted small">(settled)</span>` : ""}</p>
        ${x.note ? `<p class="muted">For ${esc(x.note)}</p>` : ""}
        ${x.status === "open" && x.amount < x.original ? `<p class="muted small">${M(x.original - x.amount)} of ${M(x.original)} paid so far.</p>` : ""}
        <p class="muted small">${esc(msgName(x.sharedBy) || "Someone")} shared this with you. Only ${esc(msgName(x.from))} and ${esc(msgName(x.to))} can change it.</p>
        ${hist ? `<details class="iou-hist"><summary>History</summary><ul>${hist}</ul></details>` : ""}
      </div>`, [{ label: "Stop seeing it", cls: "ghost", act: () => iouLeaveModal(x) }, { label: "Close", act: () => closeModal() }]);
  }
  function iouLeaveModal(x) {
    openModal("Stop seeing this?", `<p class="iou-sum">${iouLine(x)} <b>${M(iouAmtNow(x))}</b>${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ""}</p>
      <p class="muted small">It comes off your Borrowed Funds. Nothing changes for ${esc(msgName(x.from))} or ${esc(msgName(x.to))}, and they can share it with you again.</p>`,
      [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Stop seeing it", cls: "danger", act: async () => {
        const r = await mapi("ishare", { id: x.id, leave: true });
        if (r.error && !r.gone) { toast(r.error); return; }
        iouKeep(Object.assign({}, x, { status: "deleted" })); closeModal(); renderIous();
        toast("It's off your list.");
      } }]);
  }
  function iouPayModal(x) {
    openModal(x.dir === "owes_me" ? `${msgName(x.with)} paid you` : `You paid ${msgName(x.with)}`, `<div class="group-form">
        <p class="muted small">${M(x.amount)} is still owed${x.note ? ` for ${esc(x.note)}` : ""}.</p>
        <label>How much was paid<input id="iouPay" type="text" inputmode="decimal" autocomplete="off" placeholder="$0.00" /></label>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Log payment", act: async () => {
        const y = await iouSend(x, { pay: $("iouPay").value }, (n) => n.status === "settled" ? "Paid off. 🎉" : `Logged. ${M(n.amount)} left.`);
        if (y) closeModal();
      } }]);
    setTimeout(() => $("iouPay") && $("iouPay").focus(), 50);
  }
  function iouEditModal(x) {
    const hist = iouHistHtml(x);
    openModal(`With ${msgName(x.with)}`, `<div class="group-form">
        <p>${iouLine(x)}${x.status === "settled" ? " <span class=\"muted small\">(settled)</span>" : ""}</p>
        ${(x.shared || []).length ? `<p class="iou-sh">${ico("users", "iou-sh-ic")}Shared with ${esc(iouSharedWith(x))}</p>` : ""}
        <label>Still owed<input id="iouEAmt" type="text" inputmode="decimal" autocomplete="off" value="${x.amount ? x.amount.toFixed(2) : ""}" /></label>
        <label>What for<input id="iouENote" type="text" maxlength="80" autocomplete="off" value="${esc(x.note)}" /></label>
        ${hist ? `<details class="iou-hist"><summary>History</summary><ul>${hist}</ul></details>` : ""}
      </div>`, [{ label: "Delete", cls: "danger", act: () => {
        openModal("Delete this entry?", `<p>It's removed for you and ${esc(msgName(x.with))}${(x.shared || []).length ? `, and for ${esc(iouSharedWith(x))}` : ""}. To keep a record, mark it settled instead.</p>`,
          [{ label: "Cancel", cls: "ghost", act: () => iouEditModal(x) }, { label: "Delete", cls: "danger", act: async () => { if (await iouSend(x, { remove: true }, () => "Deleted from Borrowed Funds.")) closeModal(); } }]);
      } }, { label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Save", act: async () => {
        const body = {}, a = $("iouEAmt").value.trim(), n = $("iouENote").value;
        if (a && Math.round(+a.replace(/[$,\s]/g, "") * 100) / 100 !== x.amount) body.amount = a;
        if (n.trim() !== x.note) body.note = n;
        if (!Object.keys(body).length) { closeModal(); return; }
        if (await iouSend(x, body, () => "Saved.")) closeModal();
      } }]);
  }

  function renderCalendar() {
    paintCalView();
    if (calView() === "personal") { renderPersonal(); return; }
    const t = today();
    if (U.calMonth == null) { const p = T.parts(t); U.calMonth = T.dstr(T.fromYMD(p.y, p.m, 1)); }
    const first = T.dnum(U.calMonth);
    const fp = T.parts(first);
    const last = first + T.daysInMonth(fp.y, fp.m) - 1;
    $("calTitle").textContent = `${T.MONTHS_LONG[fp.m - 1]} ${fp.y}`;
    let html = "";
    const start = T.weekStartOf(first, 0);
    const end = last + (6 - T.weekday(last));
    for (let dn = start; dn <= end; dn++) {
      const p = T.dayPlan(dn, S, DAYS);
      const cls = ["cal-cell"];
      if (dn < first || dn > last) cls.push("out");
      if (p.type === "regular") cls.push("sched");
      else if (p.type === "met") cls.push("met");
      else if (p.type === "vet" || p.type === "metot") cls.push("vet");
      else if (p.type === "pto") cls.push("pto");
      else if (p.type === "upt") cls.push("upt");
      if (p.working && (p.flex || p.std || p.upt)) cls.push("pto");
      if (dn < t) cls.push("past");
      if (dn === t) cls.push("today");
      const label = `${T.fmtDate(dn, { year: true })}: ${T.DAY_TYPES[p.type]}${p.holiday ? ", " + p.holiday : ""}`;
      html += `<button type="button" class="${cls.join(" ")}" data-dn="${dn}" aria-label="${esc(label)}">${T.parts(dn).d}
        ${p.holiday ? '<span class="star">★</span>' : ""}${T.weekday(dn) === +S.payroll.payday ? '<span class="pay"></span>' : ""}
        ${p.event ? '<span class="ev">⇄</span>' : ""}${p.custom && !p.event ? '<span class="edited">✎</span>' : ""}</button>`;
    }
    $("calGrid").innerHTML = html;
    const r = T.projectRange(first, last, S, DAYS, t);
    const pays = [];
    for (let dn = first; dn <= last; dn++) if (T.weekday(dn) === +S.payroll.payday) pays.push(dn);
    const counts = {};
    for (let dn = first; dn <= last; dn++) { const ty = T.dayPlan(dn, S, DAYS).type; counts[ty] = (counts[ty] || 0) + 1; }
    $("calMonthSum").innerHTML = `<h2>${T.MONTHS_LONG[fp.m - 1]} summary</h2>
      <dl class="kv">
        <div><dt>Work</dt><dd>${r.shifts} shift${r.shifts === 1 ? "" : "s"} · ${D(r.worked)}</dd></div>
        <div><dt>Time off earned</dt><dd class="good">UPT +${D(r.upt)} · Flexible +${D(r.flex)} · Standard +${D(r.std)}</dd></div>
        <div><dt>Paydays</dt><dd>${pays.length ? pays.map((d) => T.fmtDate(d, { noWeekday: true })).join(", ") : "None"}</dd></div>
      </dl>
      ${counts.vet || counts.metot || counts.met ? `<p class="note">VET: ${counts.vet || 0} · MET Overtime: ${counts.metot || 0} · MET: ${counts.met || 0}</p>` : ""}
      ${r.holidays.length ? `<p class="note">★ ${r.holidays.map((h) => `${esc(h.name)} (${fmtD(h.dn)})`).join(", ")}</p>` : ""}`;
  }


  /* ---------- Personal calendar (12.10) ----------
     Work is the calendar above: shifts, time off and paydays. Personal holds your own plans: events (one time or
     repeating, all day or at set times, with an alert if you like), birthdays, holidays and, when that's on, your
     bills. Events are saved with your settings (S.events), so they reach your other phone; what's shown is per phone. */
  const EV_COLORS = [["#3b82f6", "Blue"], ["#10b981", "Green"], ["#f59e0b", "Amber"], ["#ef4444", "Red"], ["#a78bfa", "Purple"], ["#f472b6", "Pink"], ["#14b8a6", "Teal"], ["#64748b", "Gray"]];
  const HOL_COLOR = "#eab308", BDAY_COLOR = "#ec4899", BILL_COLOR = "#f97316";
  // Built in: [key, name, icon, color]. Your own subjects (S.evSubjects: Doctor, Car, Hair...) come after them.
  const PCAL_LAYERS = [["bday", "Birthdays", "cake", BDAY_COLOR], ["hol", "Holidays", "flag", HOL_COLOR], ["bill", "Bills", "receipt", BILL_COLOR]];
  const SUBJ_ICONS = [["calstar", "Star"], ["steth", "Doctor"], ["tooth", "Dentist"], ["pill", "Medicine"], ["hair", "Hair"], ["scissors", "Haircut"], ["lashes", "Lashes"],
    ["nail", "Nails"], ["lipstick", "Makeup"], ["spa", "Spa"], ["car", "Car"], ["plane", "Travel"], ["hotel", "Hotel"], ["work", "Work"], ["cap", "School"], ["book", "Books"],
    ["gym", "Gym"], ["ball", "Sports"], ["golf", "Golf"], ["bowling", "Bowling"], ["bike", "Biking"], ["mountain", "Hiking"], ["tent", "Camping"], ["heart", "Love"],
    ["date", "Date night"], ["rings", "Anniversary"], ["gift", "Party"], ["users", "Family and friends"], ["bottle", "Baby"], ["paw", "Pets"], ["cat", "Cat"],
    ["catpaw", "Cat paw"], ["home", "Home"], ["cart", "Shopping"], ["dine", "Food"], ["coffee", "Coffee"], ["music", "Music"], ["ticket", "Tickets"], ["popcorn", "Movies"],
    ["gamepad", "Gaming"], ["pc", "Gaming PC"], ["wrench", "Repairs"], ["cash", "Money"]];
  const HOL_ICON = { newyear: "fireworks", valentine: "heart", presidents: "flag", dst: "timer", stpatrick: "clover", easter: "egg", cinco: "sparkle", mother: "flower",
    memorial: "flag", father: "tie", juneteenth: "flag", independence: "fireworks", labor: "work", columbus: "flag", halloween: "pumpkin", dstend: "timer", veterans: "medal",
    thanksgiving: "leaf", xmaseve: "tree", christmas: "tree", nye: "fireworks" };
  // A first guess at a new subject's icon, from its name (you can pick another).
  const SUBJ_GUESS = [[/haircut|barber|\btrim/, "scissors"], [/hair|salon|blowout/, "hair"], [/lash|brow|\bwax/, "lashes"], [/nail|\bmani|\bpedi/, "nail"],
    [/makeup/, "lipstick"], [/\bspa\b|massage|facial/, "spa"], [/dentist|dental|teeth|tooth|ortho/, "tooth"], [/pharm|\bmeds\b|medic|\bpills?\b|prescri/, "pill"],
    [/doct|\bdr\b|clinic|checkup|physical|hospital|therap|health/, "steth"], [/\bvets?\b|\bdogs?\b|pupp/, "paw"], [/\bcats?\b|kitten/, "cat"], [/golf/, "golf"],
    [/bowl/, "bowling"], [/\bbik|cycling/, "bike"], [/\bhik|trail/, "mountain"], [/\bcamp/, "tent"], [/gym|workout|yoga|fitness|\brun/, "gym"],
    [/gaming|game night|video ?games?|xbox|playstation|nintendo/, "gamepad"], [/\bpc\b|computer/, "pc"], [/sport|soccer|football|basketball|baseball|practice|\bteam/, "ball"],
    [/anniv|wedding/, "rings"], [/\bdate/, "date"], [/\blove|partner/, "heart"], [/hotel|airbnb|resort|\bstay/, "hotel"], [/flight|\btrip|travel|vacation|airport/, "plane"],
    [/\bcars?\b|\boil\b|\btires?\b|smog|\bdmv\b|mechanic/, "car"], [/baby|daycare|pediatric|nanny/, "bottle"], [/school|\bclass|\bexams?\b|college|homework/, "cap"],
    [/\bbook|\bread|library|study/, "book"], [/movie|cinema|\bfilm/, "popcorn"], [/concert|music|\bband\b|piano|guitar/, "music"], [/party|gift|shower|birthday/, "gift"],
    [/\bshows?\b|ticket|theat/, "ticket"], [/dinner|lunch|breakfast|brunch|restaurant|\bfood/, "dine"], [/coffee|cafe/, "coffee"], [/family|friend|\bkids?\b/, "users"],
    [/\bhome|house|clean|\brent\b/, "home"], [/shop|grocer|\bstore|errand/, "cart"], [/\bwork|meeting|office|\bjob|\bshift/, "work"], [/repair|\bfix|maint/, "wrench"],
    [/\bpay|\bbank|money|\btax(es)?\b/, "cash"]];
  const subjGuess = (name) => { const n = String(name || "").toLowerCase(), m = SUBJ_GUESS.find((x) => x[0].test(n)); return m ? m[1] : "calstar"; };
  const calColor = (k) => { const c = S.calColors && S.calColors[k]; return TB.okHex(c) ? c.toLowerCase() : (PCAL_LAYERS.find((l) => l[0] === k) || [0, 0, 0, EV_COLORS[0][0]])[3]; };
  let subjSrc = null, subjList = [];
  const subjAll = () => { if (subjSrc !== S.evSubjects) { subjSrc = S.evSubjects; subjList = T.cleanSubjects(S.evSubjects); } return subjList; };
  const subjOf = (id) => (id ? subjAll().find((x) => x.id === id) || null : null);
  const subjIcon = (x) => (x && ICONS[x.icon] ? x.icon : "calstar");
  const EV_REPEAT_LABEL = { none: "Never", day: "Every day", week: "Every week", "2week": "Every 2 weeks", month: "Every month", year: "Every year" };
  const EV_ALERTS = {
    timed: [["", "None"], [0, "When it starts"], [5, "5 minutes before"], [15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"], [120, "2 hours before"], [1440, "1 day before"], [2880, "2 days before"], [10080, "1 week before"]],
    day: [["", "None"], [0, "On the day (9 AM)"], [1440, "1 day before (9 AM)"], [2880, "2 days before (9 AM)"], [10080, "1 week before (9 AM)"]],
  };
  const calView = () => (U.calView === "personal" ? "personal" : "work");
  const pcalOn = (k) => k === "ev" || (Array.isArray(U.pcalHide) ? U.pcalHide : []).indexOf(k) < 0;
  const evAll = () => (Array.isArray(S.events) ? S.events : []).filter((e) => e && e.id && T.dnum(e.date) != null);
  // Events people shared with you (U.sev, from the server) as calendar events. What you set for one (its subject on
  // your calendar, an alert, a countdown) is yours, in S.evSeen, so it reaches your other phone.
  const sevSeen = () => (U.sev && Array.isArray(U.sev.seen) ? U.sev.seen : []).filter((x) => x && x.id && x.event && T.dnum(x.event.date) != null);
  const sevMine = (src) => (U.sev && Array.isArray(U.sev.mine) ? U.sev.mine : []).find((x) => x && x.src === src) || null;
  const sevShared = (src) => { const m = sevMine(src); return m && Array.isArray(m.shared) && m.shared.length ? m.shared : null; };
  const sevPref = (id) => (S.evSeen && typeof S.evSeen === "object" && S.evSeen[id]) || {};
  function sevEvents() {
    return sevSeen().map((x) => {
      const p = sevPref(x.id), e = x.event;
      return Object.assign({}, e, { id: "x" + x.id, sid: x.id, from: x.owner || {}, osubj: e.subj || null, subj: subjOf(p.subj) ? p.subj : "",
        alert: p.alert != null ? p.alert : null, countdown: !!p.countdown, updated: p.set || x.since || 0 });
    });
  }
  const evCal = () => evAll().concat(sevEvents());
  // The filter chip an event is under: "bday", one of your subjects, "shared" (shared with you, not under one of yours) or "ev".
  const evLayer = (ev) => (ev.kind === "bday" ? "bday" : subjOf(ev.subj) ? ev.subj : ev.sid ? "shared" : "ev");
  function evColor(ev) {
    if (ev.kind === "bday") return calColor("bday");
    const sj = subjOf(ev.subj);
    return sj ? sj.color : TB.okHex(ev.color) ? ev.color : ev.osubj && TB.okHex(ev.osubj.color) ? ev.osubj.color : EV_COLORS[0][0];
  }
  function evIcon(ev) {
    if (ev.kind === "bday") return "cake";
    const sj = subjOf(ev.subj);
    return sj ? subjIcon(sj) : ev.osubj && ICONS[ev.osubj.icon] ? ev.osubj.icon : "calstar";
  }
  const SHARED_COLOR = "#0891b2";
  function pcalLayers() {
    const out = PCAL_LAYERS.map((l) => ({ k: l[0], name: l[1], icon: l[2], color: calColor(l[0]) }));
    subjAll().forEach((x) => out.push({ k: x.id, name: x.name, icon: subjIcon(x), color: x.color }));
    if (sevEvents().some((e) => evLayer(e) === "shared")) out.push({ k: "shared", name: "Shared with you", icon: "users", color: SHARED_COLOR });
    return out;
  }
  const sharedWord = (list) => { const n = list.map((p) => msgName(p)); return n.length <= 2 ? n.join(" and ") : `${n[0]} and ${n.length - 1} others`; };
  const daysWord = (n) => (n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);
  let pcalSel = null;
  // "Sam's birthday", or "Sam turns 30" when the year they were born is known.
  function evTitle(ev, s) {
    if (ev.kind !== "bday") return ev.title || "Event";
    const nm = ev.title || "Someone", age = T.parts(s).y - T.parts(T.dnum(ev.date)).y;
    return ev.age && age > 0 ? `${nm} turns ${age}` : `${nm}'s birthday`;
  }
  // "6:00 PM – 8:00 PM", "6:00 PM", "All day", or "Dec 30 – Jan 2" for days in a row.
  function evWhen(ev, s) {
    if (!T.evAllDay(ev)) { const a = T.parseTime(ev.start), b = T.parseTime(ev.endTime); return b == null ? C(a) : `${C(a)} – ${C(b)}`; }
    const len = T.evLength(ev);
    return len ? `${T.fmtDate(s, { noWeekday: true })} – ${T.fmtDate(s + len, { noWeekday: true })}` : "All day";
  }
  // What the Personal calendar shows from day a to day b: { dn, s (the day it started), kind, title, color, time
  // (minutes, or null for all day), ev | hol | bill }. Bills come from the month starting on `first`.
  function pcalItems(a, b, first) {
    const out = [];
    evCal().forEach((ev) => {
      if (!pcalOn(evLayer(ev))) return;
      const k = ev.kind === "bday" ? "bday" : "ev", len = T.evLength(ev), time = T.evAllDay(ev) ? null : T.parseTime(ev.start), color = evColor(ev), icon = evIcon(ev);
      T.evStarts(ev, a, b).forEach((s) => {
        for (let dn = Math.max(s, a); dn <= Math.min(s + len, b); dn++) out.push({ dn, s, kind: k, ev, title: evTitle(ev, s), color, icon, time });
      });
    });
    if (pcalOn("hol")) for (let y = T.parts(a).y; y <= T.parts(b).y; y++) T.personalHolidays(y).forEach((h) => { if (h.dn >= a && h.dn <= b) out.push({ dn: h.dn, s: h.dn, kind: "hol", hol: h, title: h.name, color: calColor("hol"), icon: HOL_ICON[h.id] || "calstar", time: null }); });
    if (pcalOn("bill") && first != null) {
      const p = T.parts(first);
      let r = null;
      try { r = T.billsMonth(p.y, p.m, S, DAYS, today(), U.anytime); } catch (_) { r = null; }
      ((r && r.bills) || []).forEach((bl) => { if (!bl.perCheck && !bl.undated && bl.dueDn >= a && bl.dueDn <= b) out.push({ dn: bl.dueDn, s: bl.dueDn, kind: "bill", bill: bl, title: bl.name, color: calColor("bill"), icon: "receipt", time: null }); });
    }
    const ord = { hol: 0, bday: 1, ev: 2, bill: 3 }, tm = (x) => (x.time == null ? -1 : x.time);
    return out.sort((x, y) => x.dn - y.dn || tm(x) - tm(y) || ord[x.kind] - ord[y.kind]);
  }
  function paintCalView() {
    const v = calView();
    qsa("#tab-cal [data-cv]").forEach((el) => el.classList.toggle("hidden", el.dataset.cv !== v));
    qsa(".cal-seg button").forEach((x) => { const on = x.dataset.cview === v; x.classList.toggle("active", on); x.setAttribute("aria-selected", on); });
  }
  function pcalMonthDn() {
    let first = T.dnum(U.pcalMonth);
    if (first == null) { const p = T.parts(today()); first = T.fromYMD(p.y, p.m, 1); U.pcalMonth = T.dstr(first); }
    return first;
  }
  function renderPersonal() {
    const t = today(), first = pcalMonthDn(), fp = T.parts(first), last = first + T.daysInMonth(fp.y, fp.m) - 1;
    let sel = T.dnum(U.pcalDay);
    if (sel == null || sel < first || sel > last) sel = t >= first && t <= last ? t : first;
    pcalSel = sel;
    $("pcalTitle").textContent = `${T.MONTHS_LONG[fp.m - 1]} ${fp.y}`;
    // Subjects comes first, so it shows even when the chips run past the edge.
    $("pcalFilt").innerHTML = `<button type="button" class="pf-edit" data-subjects="1">${ico("pencil", "pf-ic")}Subjects</button>` +
      pcalLayers().map((l) => `<button type="button" data-layer="${esc(l.k)}" aria-pressed="${pcalOn(l.k)}" style="--c:${l.color}">${ico(l.icon, "pf-ic mono")}${esc(l.name)}</button>`).join("");
    const start = T.weekStartOf(first, 0), end = last + (6 - T.weekday(last)), byDay = {};
    pcalItems(start, end, first).forEach((x) => { (byDay[x.dn] = byDay[x.dn] || []).push(x); });
    let h = "";
    for (let dn = start; dn <= end; dn++) {
      const list = byDay[dn] || [], out = dn < first || dn > last;
      const cls = ["pc-cell", out ? "out" : "", dn === t ? "today" : "", dn === sel ? "sel" : "", dn < t ? "past" : ""].filter(Boolean).join(" ");
      const dots = list.slice(0, 3).map((x) => `<i class="pc-dot k-${x.kind}" style="--c:${x.color}"></i>`).join("") + (list.length > 3 ? `<i class="pc-more">+${list.length - 3}</i>` : "");
      const label = `${T.fmtDate(dn, { year: true })}${dn === t ? ", today" : ""}${list.length ? `: ${list.map((x) => x.title).join(", ")}` : ""}`;
      h += `<button type="button" class="${cls}" data-pday="${dn}" aria-label="${esc(label)}" aria-pressed="${dn === sel}"><span class="pc-n">${T.parts(dn).d}</span><span class="pc-dots">${dots}</span></button>`;
    }
    $("pcalGrid").innerHTML = h;
    renderPcalDay(sel, byDay[sel] || []);
    renderPcalSoon(t);
    cdTick();
  }
  function pcalRow(x) {
    const t = today(), ic = (n, say) => `<span class="pd-flag">${ico(n, "pd-ic")}<span class="sr-only">${say}</span></span>`;
    let sub = "", attr = "";
    if (x.ev) {
      const ev = x.ev, rep = T.evRepeat(ev), sj = subjOf(ev.subj), sh = !ev.sid && sevShared(ev.id);
      sub = (x.kind === "bday" ? "Birthday" : esc(evWhen(ev, x.s))) + (sj ? ` · ${esc(sj.name)}` : "") +
        (x.kind === "ev" && rep !== "none" ? ` · ${ico("repeat", "pd-ic")}${esc(EV_REPEAT_LABEL[rep].toLowerCase())}` : "") +
        (ev.sid ? ` · ${ico("users", "pd-ic")}From ${esc(msgName(ev.from))}` : sh ? ` · ${ico("users", "pd-ic")}With ${esc(sharedWord(sh))}` : "") +
        (ev.notes ? ` · ${esc(String(ev.notes).split("\n")[0].slice(0, 40))}` : "") +
        (ev.alert != null ? ic("alarm", ", alert on") : "") + (ev.countdown ? ic("hourglass", ", counting down on Today") : "");
      attr = ev.sid ? `data-psev="${esc(ev.sid)}" data-pon="${x.s}"` : `data-pev="${esc(ev.id)}" data-pon="${x.s}"`;
    } else if (x.hol) {
      sub = `Holiday${(S.countHol || []).indexOf(x.hol.id) >= 0 ? ic("hourglass", ", counting down on Today") : ""}`;
      attr = `data-phol="${esc(x.hol.id)}" data-pon="${x.dn}"`;
    } else if (x.bill) {
      const b = x.bill;
      sub = `Bill · ${b.noAmt ? "no amount" : M(b.amount)} · ${b.paid ? '<span class="good">paid</span>' : b.dueDn < t ? '<span class="late">past due</span>' : "due"}${b.autopay ? " · autopay" : ""}`;
      attr = `data-pbill="${esc(b.id)}"`;
    }
    return `<button type="button" class="pd-row k-${x.kind}" style="--c:${x.color}" ${attr}><span class="pd-tile" aria-hidden="true">${ico(x.icon || "calstar", "mono")}</span><span class="pd-main"><b>${esc(x.title)}</b><small>${sub}</small></span></button>`;
  }
  function renderPcalDay(dn, list) {
    const t = today();
    $("pcalDay").innerHTML = `<div class="pd-h"><b>${esc(T.fmtDate(dn, { year: T.parts(dn).y !== T.parts(t).y }))}</b>${dn === t ? '<span class="pd-today">Today</span>' : '<button type="button" class="td-link" data-pgo="today">Back to today</button>'}</div>` +
      (list.length ? list.map(pcalRow).join("") : `<p class="muted small pd-empty">Nothing planned${dn < t ? "" : " yet"}.</p>`) +
      `<div class="pd-add"><button type="button" class="btn small" data-padd="event">${ico("plus")} Event</button><button type="button" class="btn ghost small" data-padd="bday">${ico("cake")} Birthday</button></div>`;
  }
  // When one starting on day s starts and ends (ms). All-day ones run from midnight to the end of their last day;
  // one with no end time counts as an hour.
  function evSpan(ev, s) {
    if (T.evAllDay(ev)) return [T.localMs(s, 0), T.localMs(s + T.evLength(ev) + 1, 0)];
    const st = T.parseTime(ev.start), en = T.parseTime(ev.endTime), a = T.localMs(s, st);
    return [a, en == null ? a + 36e5 : en > st ? T.localMs(s, en) : T.localMs(s + 1, en)];
  }
  // The next one that isn't over yet: { s (its day), at, end }, or null.
  function evUpNext(ev, t) {
    let s = T.evNext(ev, t);
    if (s != null && evSpan(ev, s)[1] <= Date.now()) s = T.evNext(ev, s + 1);
    if (s == null) return null;
    const sp = evSpan(ev, s);
    return { s, at: sp[0], end: sp[1] };
  }
  // The next few things coming up (no bills: Today and the Bills tab show those).
  function pcalSoonList(t, n) {
    const out = [];
    evCal().forEach((ev) => {
      if (!pcalOn(evLayer(ev))) return;
      const nx = evUpNext(ev, t);
      if (nx && nx.s <= t + 120) out.push({ dn: Math.max(nx.s, t), kind: ev.kind === "bday" ? "bday" : "ev", title: evTitle(ev, nx.s), color: evColor(ev), icon: evIcon(ev),
        at: nx.at, end: nx.end, day: T.evAllDay(ev), time: T.evAllDay(ev) || nx.s < t ? null : T.parseTime(ev.start) });
    });
    if (pcalOn("hol")) { const y = T.parts(t).y; T.personalHolidays(y).concat(T.personalHolidays(y + 1)).forEach((h) => { if (h.dn >= t && h.dn <= t + 60) out.push({ dn: h.dn, kind: "hol", title: h.name, color: calColor("hol"), icon: HOL_ICON[h.id] || "calstar", at: T.localMs(h.dn, 0), end: T.localMs(h.dn + 1, 0), day: true, time: null }); }); }
    return out.sort((a, b) => a.at - b.at).slice(0, n);
  }
  function renderPcalSoon(t) {
    const list = pcalSoonList(t, 6);
    $("pcalSoon").innerHTML = `<h2>${ico("hourglass", "h-ic")} Coming up</h2>` + (list.length
      ? list.map((x) => `<button type="button" class="ps-row" data-pjump="${x.dn}" data-pscroll="1" style="--c:${x.color}"><span class="ps-ic" aria-hidden="true">${ico(x.icon, "mono")}</span><span class="ps-main"><b>${esc(x.title)}</b><small>${esc(T.fmtDate(x.dn))}${x.time != null ? ` · ${esc(C(x.time))}` : ""}</small></span><span class="ps-when" ${cdAttrs(x, true)}>${cdHtml(x.at, x.end, x.dn, x.day, true)}</span></button>`).join("")
      : `<p class="muted small">Nothing in the next few weeks. Pick a day above, then tap <b>Event</b>.</p>`);
  }
  // Show the Personal calendar at day dn (today when null). scroll: "top" from another tab, "day" to the day's list.
  function pcalJump(dn, scroll) {
    if (dn == null || !isFinite(dn)) dn = today();
    const p = T.parts(dn);
    U.calView = "personal"; U.pcalMonth = T.dstr(T.fromYMD(p.y, p.m, 1)); U.pcalDay = T.dstr(dn); save();
    if (U.tab !== "cal") { showTab("cal"); window.scrollTo(0, 0); return; }
    renderCalendar();
    if (scroll === "top") window.scrollTo(0, 0);
    else if (scroll === "day") setTimeout(() => { const el = qs(".pcal-card"); if (el) el.scrollIntoView({ block: "start", behavior: noFx() ? "auto" : "smooth" }); }, 30);
  }
  // Add or change an event (kind "event") or a birthday ("bday"). dn: the day picked; on: the day of the one tapped
  // (for deleting just that one of a repeating event).
  function evEdit(id, dn, kind, on, pre) {
    const e0 = id ? evAll().find((x) => x.id === id) : null;
    if (id && !e0) { toast("That one isn't on your calendar anymore."); return; }
    const bd = (e0 ? e0.kind : kind) === "bday", t = today(), day = dn != null && isFinite(dn) ? dn : t;
    const nextH = new Date().getHours() + 1, st0 = day === t && nextH <= 22 ? nextH * 60 : 9 * 60;
    const e = Object.assign({ title: "", date: T.dstr(day), allDay: bd, start: T.timeStr(st0), endTime: T.timeStr(st0 + 60), repeat: bd ? "year" : "none",
      color: EV_COLORS[evAll().filter((x) => x.kind !== "bday").length % EV_COLORS.length][0], alert: bd ? 0 : null }, !e0 && pre ? { title: pre.title || "", date: pre.date || T.dstr(day), allDay: !!pre.allDay, start: pre.start || T.timeStr(st0), endTime: pre.start ? pre.endTime || "" : T.timeStr(st0 + 60) } : {}, e0 || {});
    if (e0) { e.alert = e0.alert != null ? e0.alert : null; if (!T.evAllDay(e0) && !e0.endTime) e.endTime = ""; }
    let color = evColor(e), allDay = bd || T.evAllDay(e), subj = !bd && subjOf(e.subj) ? e.subj : "";
    const opts = (list, v) => list.map((o) => `<option value="${o[0]}"${String(o[0]) === String(v == null ? "" : v) ? " selected" : ""}>${o[1]}</option>`).join("");
    const html = `<div class="ev-form">
      <label class="field"><span>${bd ? "Whose birthday?" : "What's happening?"}</span><input id="evTitle" type="text" maxlength="${T.MAX_EV_TITLE}" autocomplete="off" placeholder="${bd ? "Their name" : "Like: Dinner with Sam, dentist, trip"}" value="${esc(e.title)}" /></label>
      ${bd ? "" : `<label class="chip-check ev-check"><input type="checkbox" id="evAllDay"${allDay ? " checked" : ""} /> All day</label>`}
      <div class="grid2"><label class="field"><span id="evDateLbl">${bd ? "Birthday" : allDay ? "Starts" : "Date"}</span><input id="evDate" type="date" value="${esc(e.date)}" /></label>
        ${bd ? "" : `<label class="field" id="evEndWrap"><span>Ends</span><input id="evEnd" type="date" value="${esc(e.end || e.date)}" /></label>`}</div>
      ${bd ? `<label class="chip-check ev-check"><input type="checkbox" id="evAge"${e.age ? " checked" : ""} /> Show the age they turn (from the year above)</label>` : `
      <div class="grid2" id="evTimes"><label class="field"><span>Starts at</span><input id="evStart" type="time" value="${esc(e.start || "")}" /></label><label class="field"><span>Ends at <span class="muted small">(optional)</span></span><input id="evEndT" type="time" value="${esc(e.endTime || "")}" /></label></div>
      <div class="grid2"><label class="field"><span>Repeat</span><select id="evRepeat">${opts(T.EV_REPEATS.map((r) => [r, EV_REPEAT_LABEL[r]]), T.evRepeat(e))}</select></label>
        <label class="field" id="evUntilWrap"><span>Until <span class="muted small">(optional)</span></span><input id="evUntil" type="date" value="${esc(e.until || "")}" /></label></div>`}
      <label class="field"><span>Alert</span><select id="evAlert">${opts(EV_ALERTS[allDay ? "day" : "timed"], e.alert)}</select></label>
      <p class="muted small hidden" id="evAlertNote"></p>
      <label class="chip-check ev-check"><input type="checkbox" id="evCount"${e.countdown ? " checked" : ""} /> Count down to it on Today</label>
      ${bd ? "" : `<p class="q">Subject</p><div class="pcal-filt ev-subjs" id="evSubjs" role="group" aria-label="Subject">${subjChips(subj)}</div>
      <div class="ev-newsubj hidden" id="evNewSubj"><input id="evNewSubjName" type="text" maxlength="${T.MAX_SUBJ_NAME}" autocomplete="off" placeholder="Like: Doctor, Car, Hair" aria-label="The new subject's name" /><button type="button" class="btn small" id="evNewSubjAdd">Add</button></div>
      <div id="evColorWrap"${subj ? ' class="hidden"' : ""}><p class="q">Color</p><div class="swatches" id="evColors">${EV_COLORS.map((c) => `<button type="button" class="sw${c[0] === color ? " on" : ""}" data-ecolor="${c[0]}" style="--c:${c[0]}" aria-label="${c[1]}" aria-pressed="${c[0] === color}"></button>`).join("")}</div></div>`}
      <label class="field"><span>Notes <span class="muted small">(optional)</span></span><textarea id="evNotes" rows="2" maxlength="${T.MAX_EV_NOTES}">${esc(e.notes || "")}</textarea></label>
      ${sbOk() && !U.adminAs ? `<div class="ev-share"><span class="muted small">${e0 && sevShared(e0.id) ? `${ico("users", "pd-ic")} Shared with ${esc(sharedWord(sevShared(e0.id)))}` : "Only you can see it."}</span><button type="button" class="btn ghost small" id="evShareBtn">${ico("users")} Share</button></div>` : ""}
      <p class="wiz-err hidden" id="evErr"></p></div>`;
    const keep = (share) => {
      const err = (m) => { $("evErr").textContent = m; $("evErr").classList.remove("hidden"); };
      const title = $("evTitle").value.trim(), date = $("evDate").value, d0 = T.dnum(date);
      if (!title) return err(bd ? "Enter their name." : "Give it a name, like “Dinner with Sam”.");
      if (d0 == null) return err("Pick a date.");
      const ev = { id: e0 ? e0.id : "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: bd ? "bday" : "event", title, date, allDay,
        color: bd ? "" : subj && subjOf(subj) ? subjOf(subj).color : color, notes: $("evNotes").value.trim(), countdown: $("evCount").checked, made: e0 && e0.made ? e0.made : Date.now(), updated: Date.now() };
      if (!bd && subjOf(subj)) ev.subj = subj;
      if (!bd) {
        ev.repeat = $("evRepeat").value;
        if (allDay) {
          const en = T.dnum($("evEnd").value);
          if (en != null && en < d0) return err("It ends before it starts. Check the dates.");
          if (en != null && en > d0) ev.end = T.dstr(en);
        } else {
          if (T.parseTime($("evStart").value) == null) return err("Pick when it starts, or tick All day.");
          ev.start = $("evStart").value;
          if ($("evEndT").value) ev.endTime = $("evEndT").value;
        }
        const un = T.dnum($("evUntil").value);
        if (ev.repeat !== "none" && un != null) { if (un < d0) return err("“Until” is before it starts."); ev.until = T.dstr(un); }
        if (e0 && e0.skip && e0.date === date && T.evRepeat(e0) === ev.repeat) ev.skip = e0.skip;
      } else if ($("evAge").checked) ev.age = true;
      if ($("evAlert").value !== "") ev.alert = +$("evAlert").value;
      const clean = T.cleanEvent(ev), rest = evAll().filter((x) => x.id !== clean.id);
      if (!e0 && rest.length >= T.MAX_EVENTS) return err(`You have ${T.MAX_EVENTS} events and birthdays, the most Timely keeps. Delete a few old ones first.`);
      S.events = rest.concat([clean]);
      if (sevMine(clean.id)) evQueue(clean.id);
      const show = bd ? T.evNext(clean, t) : d0, p = T.parts(show);
      U.calView = "personal"; U.pcalMonth = T.dstr(T.fromYMD(p.y, p.m, 1)); U.pcalDay = T.dstr(show);
      closeModal(); changed();
      if (share === true) { evShareModal(clean); return; }
      toast(e0 ? "Saved." : bd ? `${title}'s birthday is on your calendar. 🎂` : `${title} is on your calendar.`);
      if (clean.alert != null) setTimeout(notifPrompt, 900);
    };
    const drop = (msg) => { S.events = evAll().filter((x) => x.id !== e0.id); if (sevMine(e0.id)) evQueue(e0.id); closeModal(); changed(); toast(msg); };
    const del = () => {
      if (!bd && T.evRepeat(e0) !== "none" && on != null && isFinite(on)) {
        openModal("Delete this event?", `<p>“${esc(e0.title)}” repeats. Delete only the one on ${esc(T.fmtDate(on))}, or all of them?</p>`, [
          { label: "Only this one", act: () => { e0.skip = (Array.isArray(e0.skip) ? e0.skip : []).concat([T.dstr(on)]).slice(-60); e0.updated = Date.now(); if (sevMine(e0.id)) evQueue(e0.id); closeModal(); changed(); toast(`Deleted the one on ${T.fmtDate(on)}.`); } },
          { label: "All of them", cls: "danger", act: () => drop("Event deleted.") },
          { label: "Cancel", cls: "ghost", act: () => evEdit(id, dn, kind, on) }]);
        return;
      }
      openModal(bd ? "Delete this birthday?" : "Delete this event?", `<p>${esc(bd ? `${e0.title}'s birthday` : `“${e0.title}”`)} comes off your calendar${e0.countdown ? " and Today" : ""}.${sevShared(e0.id) ? ` It comes off ${esc(sharedWord(sevShared(e0.id)))}'s calendar${sevShared(e0.id).length > 1 ? "s" : ""} too.` : ""}</p>`,
        [{ label: "Cancel", cls: "ghost", act: () => evEdit(id, dn, kind, on) }, { label: "Delete", cls: "danger", act: () => drop(bd ? "Birthday deleted." : "Event deleted.") }]);
    };
    openModal(e0 ? (bd ? "Edit birthday" : "Edit event") : bd ? "New birthday" : "New event", html,
      [{ label: e0 ? "Save" : bd ? "Add birthday" : "Add event", act: () => keep() }].concat(e0 ? [{ label: "Delete", cls: "ghost danger", act: del }] : [], [{ label: "Cancel", cls: "ghost", act: closeModal }]));
    const alertNote = () => {
      const on2 = $("evAlert").value !== "", ok = S.notify && canNotify() && Notification.permission === "granted" && U.push;
      $("evAlertNote").textContent = "Turn on notifications in More → Settings to get this alert when Timely is closed. It always shows in the 🔔 list.";
      $("evAlertNote").classList.toggle("hidden", !on2 || ok);
    };
    const paint = () => {
      allDay = $("evAllDay").checked;
      $("evTimes").classList.toggle("hidden", allDay);
      $("evEndWrap").classList.toggle("hidden", !allDay);
      $("evDateLbl").textContent = allDay ? "Starts" : "Date";
      $("evUntilWrap").classList.toggle("hidden", $("evRepeat").value === "none");
      const cur = $("evAlert").value, list = EV_ALERTS[allDay ? "day" : "timed"];
      $("evAlert").innerHTML = opts(list, list.some((o) => String(o[0]) === cur) ? cur : cur === "" ? "" : 0);
    };
    if (!bd) {
      $("evAllDay").addEventListener("change", () => { paint(); alertNote(); });
      $("evRepeat").addEventListener("change", paint);
      $("evDate").addEventListener("change", () => { const a = T.dnum($("evDate").value), b = T.dnum($("evEnd").value); if (a != null && (b == null || b < a)) $("evEnd").value = $("evDate").value; });
      $("evColors").addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-ecolor]"); if (!b) return;
        color = b.dataset.ecolor;
        qsa("#evColors .sw").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      });
      paint();
    }
    $("evAlert").addEventListener("change", alertNote); alertNote();
    if (!bd) {
      const paintSubj = () => {
        qsa('#evSubjs [data-esubj]:not([data-esubj="+"])').forEach((x) => x.setAttribute("aria-pressed", x.dataset.esubj === subj));
        $("evColorWrap").classList.toggle("hidden", !!subj);
      };
      const addSubj = () => {
        const nm = $("evNewSubjName").value.trim();
        if (!nm) { $("evNewSubjName").focus(); return; }
        const x = subjAdd(nm);
        if (!x) return;
        subj = x.id; $("evSubjs").innerHTML = subjChips(subj); $("evNewSubj").classList.add("hidden"); $("evNewSubjName").value = ""; paintSubj();
      };
      $("evSubjs").addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-esubj]"); if (!b) return;
        if (b.dataset.esubj === "+") { $("evNewSubj").classList.toggle("hidden"); if (!$("evNewSubj").classList.contains("hidden")) $("evNewSubjName").focus(); return; }
        subj = b.dataset.esubj; paintSubj();
      });
      $("evNewSubjAdd").addEventListener("click", addSubj);
      $("evNewSubjName").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); addSubj(); } });
    }
    if ($("evShareBtn")) $("evShareBtn").addEventListener("click", () => keep(true));
    if (!e0) setTimeout(() => { if ($("evTitle")) $("evTitle").focus(); }, 60);
  }
  /* ---------- 12.12: calendar subjects, and events shared with people ---------- */
  const subjChips = (cur) => `<button type="button" data-esubj="" aria-pressed="${!cur}" style="--c:var(--muted)">None</button>` +
    subjAll().map((x) => `<button type="button" data-esubj="${esc(x.id)}" aria-pressed="${x.id === cur}" style="--c:${x.color}">${ico(subjIcon(x), "pf-ic mono")}${esc(x.name)}</button>`).join("") +
    `<button type="button" class="pf-edit" data-esubj="+">${ico("plus", "pf-ic")}New</button>`;
  const newSubjId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // A new subject named `name` (or the one you already have by that name), in a color no other subject has yet.
  function subjAdd(name) {
    const list = subjAll(), have = list.find((x) => x.name.toLowerCase() === String(name).trim().toLowerCase());
    if (have) return have;
    if (list.length >= T.MAX_SUBJECTS) { toast(`You can have up to ${T.MAX_SUBJECTS} subjects. Delete one you don't use first.`); return null; }
    const used = list.map((x) => x.color), pick = EV_COLORS.find((c) => used.indexOf(c[0]) < 0) || EV_COLORS[list.length % EV_COLORS.length];
    const x = T.cleanSubject({ id: newSubjId(), name, color: pick[0], icon: subjGuess(name) });
    if (!x) return null;
    S.evSubjects = list.concat([x]);
    changed();
    return x;
  }
  // Subjects: yours (Doctor, Car, Hair...) and the built-in ones, with how many events are under each and how many
  // are shared, then the events people shared with you.
  function subjModal() {
    const evs = evCal(), under = (k) => evs.filter((e) => evLayer(e) === k);
    const row = (k, name, icon, color, sub) => `<button type="button" class="sj-row" data-sj="${esc(k)}" style="--c:${color}"><span class="pd-tile" aria-hidden="true">${ico(icon, "mono")}</span><span class="pd-main"><b>${esc(name)}</b><small>${sub}</small></span>${ico("pencil", "sj-go")}</button>`;
    const say = (k, one, many) => {
      const l = under(k), sh = l.filter((e) => !e.sid && sevShared(e.id)).length, fr = l.filter((e) => e.sid).length;
      return [l.length ? `${l.length} ${l.length === 1 ? one : many}` : `No ${many} yet`, sh ? `${sh} you shared` : "", fr ? `${fr} shared with you` : ""].filter(Boolean).join(" · ");
    };
    const seen = evs.filter((e) => e.sid);
    openModal("Subjects", `<div class="sj-list" id="sjList">
        <p class="muted small">Give your events a subject, like Doctor or Car. Its color and icon show on your calendar, and you can show or hide each one above it.</p>
        ${subjAll().map((x) => row(x.id, x.name, subjIcon(x), x.color, say(x.id, "event", "events"))).join("")}
        <button type="button" class="btn small sj-new" data-sj="+">${ico("plus")} New subject</button>
        <h3 class="sj-h">Built in</h3>
        ${row("bday", "Birthdays", "cake", calColor("bday"), say("bday", "birthday", "birthdays"))}
        ${row("hol", "Holidays", "flag", calColor("hol"), "US holidays, each with its own icon")}
        ${row("bill", "Bills", "receipt", calColor("bill"), "When your bills are due")}
        ${seen.length ? `<h3 class="sj-h">Shared with you</h3>${seen.map(sjEvRow).join("")}` : ""}
      </div>`, [{ label: "Done", act: closeModal }]);
    $("sjList").addEventListener("click", (e) => { const r = e.target.closest("[data-sj]"); if (r) subjEdit(r.dataset.sj); else sjEvClick(e); });
  }
  // One event in the Subjects lists: when it's next, and who can see it (or who shared it with you).
  function sjEvRow(e) {
    const t = today(), nx = evUpNext(e, t), s = nx ? nx.s : T.dnum(e.date), sh = !e.sid && sevShared(e.id);
    const who = e.sid ? `From ${esc(msgName(e.from))}` : sh ? `Shared with ${esc(sharedWord(sh))}` : "Only you";
    return `<button type="button" class="sj-ev" ${e.sid ? `data-sjsev="${esc(e.sid)}"` : `data-sjev="${esc(e.id)}"`} style="--c:${evColor(e)}"><span class="pd-tile" aria-hidden="true">${ico(evIcon(e), "mono")}</span>` +
      `<span class="pd-main"><b>${esc(evTitle(e, s))}</b><small>${esc(nx ? T.fmtDate(nx.s, { year: T.parts(nx.s).y !== T.parts(t).y }) : "Over")} · ${e.sid || sh ? ico("users", "pd-ic") : ""}${who}</small></span></button>`;
  }
  function sjEvClick(e) {
    const a = e.target.closest("[data-sjev]"); if (a) { evEdit(a.dataset.sjev); return; }
    const b = e.target.closest("[data-sjsev]"); if (b) sevView(b.dataset.sjsev);
  }
  // Add or change a subject (k: its id, or "+" for a new one). For Birthdays, Holidays and Bills only the color changes.
  function subjEdit(k) {
    const built = PCAL_LAYERS.find((l) => l[0] === k) || null, x0 = built || k === "+" ? null : subjOf(k);
    if (!built && k !== "+" && !x0) { subjModal(); return; }
    const list = subjAll(), used = list.map((x) => x.color);
    let color = built ? calColor(k) : x0 ? x0.color : (EV_COLORS.find((c) => used.indexOf(c[0]) < 0) || EV_COLORS[0])[0], icon = x0 ? subjIcon(x0) : "calstar", iconSet = !!x0;
    const evs = built ? (k === "bday" ? evCal().filter((e) => e.kind === "bday") : []) : x0 ? evCal().filter((e) => evLayer(e) === k) : [];
    const html = `<div class="ev-form sj-form" id="sjForm">
      ${built ? `<p class="sj-built"><span class="pd-tile" id="sjPrev" style="--c:${color}">${ico(built[2], "mono")}</span><b>${esc(built[1])}</b></p>`
        : `<div class="sj-name"><span class="pd-tile" id="sjPrev" style="--c:${color}" aria-hidden="true">${ico(icon, "mono")}</span><label class="field"><span>Name</span><input id="sjName" type="text" maxlength="${T.MAX_SUBJ_NAME}" autocomplete="off" placeholder="Like: Doctor, Car, Hair" value="${esc(x0 ? x0.name : "")}" /></label></div>`}
      <p class="q">Color</p><div class="swatches" id="sjColors">${EV_COLORS.map((c) => `<button type="button" class="sw${c[0] === color ? " on" : ""}" data-sjcolor="${c[0]}" style="--c:${c[0]}" aria-label="${c[1]}" aria-pressed="${c[0] === color}"></button>`).join("")}<label class="sw custom${EV_COLORS.some((c) => c[0] === color) ? "" : " on"}" title="Pick any color" style="--c:${color}"><input type="color" id="sjOwn" value="${color}" aria-label="Pick any color" /></label></div>
      ${built ? "" : `<p class="q">Icon</p><div class="sj-icons" id="sjIcons" role="group" aria-label="Icon">${SUBJ_ICONS.map((n) => `<button type="button" data-sjic="${n[0]}" aria-pressed="${n[0] === icon}" aria-label="${n[1]}" title="${n[1]}">${ico(n[0], "mono")}</button>`).join("")}</div>`}
      ${evs.length ? `<p class="q">On your calendar <span class="muted small">(${evs.length})</span></p><div class="sj-evs" id="sjEvs">${evs.slice(0, 40).map(sjEvRow).join("")}</div>` : x0 ? `<p class="muted small">No events yet. Pick ${esc(x0.name)} when you add one.</p>` : ""}
      <p class="wiz-err hidden" id="sjErr"></p></div>`;
    const keep = () => {
      const err = (m) => { $("sjErr").textContent = m; $("sjErr").classList.remove("hidden"); };
      if (built) { S.calColors = Object.assign({}, S.calColors, { [k]: color }); changed(); subjModal(); toast(`${built[1]} color saved.`); return; }
      const name = $("sjName").value.replace(/\s+/g, " ").trim();
      if (!name) return err("Give it a name, like “Doctor”.");
      if (list.some((x) => (!x0 || x.id !== x0.id) && x.name.toLowerCase() === name.toLowerCase())) return err(`You already have “${name}”.`);
      if (!x0 && list.length >= T.MAX_SUBJECTS) return err(`You can have up to ${T.MAX_SUBJECTS} subjects. Delete one you don't use first.`);
      const x = T.cleanSubject({ id: x0 ? x0.id : newSubjId(), name, color, icon: iconSet ? icon : subjGuess(name) });
      S.evSubjects = x0 ? list.map((y) => (y.id === x.id ? x : y)) : list.concat([x]);
      // The people you shared its events with see the new name, color and icon too.
      if (x0) evAll().forEach((e) => { if (e.subj === x.id && sevMine(e.id)) evQueue(e.id); });
      changed(); subjModal();
      toast(x0 ? "Saved." : `${x.name} added. Pick it when you add an event.`);
    };
    const del = () => openModal(`Delete “${x0.name}”?`, `<p>${evs.length ? `Its ${evs.length} event${evs.length === 1 ? "" : "s"} stay${evs.length === 1 ? "s" : ""} on your calendar, in its color, with no subject.` : "It has no events."}</p>`, [
      { label: "Cancel", cls: "ghost", act: () => subjEdit(k) },
      { label: "Delete", cls: "danger", act: () => {
        const mine = evAll().filter((e) => e.subj === x0.id && sevMine(e.id)).map((e) => e.id);
        S.evSubjects = subjAll().filter((y) => y.id !== x0.id);
        S.events = evAll().map((e) => { if (e.subj !== x0.id) return e; const c = Object.assign({}, e, { color: x0.color }); delete c.subj; return c; });
        const seen = Object.assign({}, S.evSeen);
        Object.keys(seen).forEach((id) => { if (seen[id] && seen[id].subj === x0.id) { seen[id] = Object.assign({}, seen[id]); delete seen[id].subj; } });
        S.evSeen = seen;
        U.pcalHide = (Array.isArray(U.pcalHide) ? U.pcalHide : []).filter((h) => h !== x0.id);
        mine.forEach(evQueue);
        changed(); subjModal(); toast(`${x0.name} deleted.`);
      } }]);
    openModal(built ? `${built[1]} color` : x0 ? `Edit ${x0.name}` : "New subject", html,
      [{ label: x0 || built ? "Save" : "Add subject", act: keep }].concat(x0 ? [{ label: "Delete", cls: "ghost danger", act: del }] : [], [{ label: "Back", cls: "ghost", act: subjModal }]));
    const paint = () => {
      $("sjPrev").style.setProperty("--c", color);
      $("sjPrev").innerHTML = ico(built ? built[2] : icon, "mono");
      qsa("#sjColors [data-sjcolor]").forEach((b) => { const on = b.dataset.sjcolor === color; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      const own = qs("#sjColors .sw.custom");
      if (own) { own.classList.toggle("on", !EV_COLORS.some((c) => c[0] === color)); own.style.setProperty("--c", color); }
      qsa("#sjIcons [data-sjic]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sjic === icon));
    };
    $("sjColors").addEventListener("click", (e) => { const b = e.target.closest("[data-sjcolor]"); if (b) { color = b.dataset.sjcolor; paint(); } });
    $("sjOwn").addEventListener("input", () => { if (TB.okHex($("sjOwn").value)) { color = $("sjOwn").value.toLowerCase(); paint(); } });
    if (!built) {
      $("sjIcons").addEventListener("click", (e) => { const b = e.target.closest("[data-sjic]"); if (b) { icon = b.dataset.sjic; iconSet = true; paint(); } });
      $("sjName").addEventListener("input", () => { if (!iconSet) { icon = subjGuess($("sjName").value); paint(); } });
      if (k === "+") setTimeout(() => { if ($("sjName")) $("sjName").focus(); }, 60);
    }
    if ($("sjEvs")) $("sjEvs").addEventListener("click", sjEvClick);
  }
  // What the people you share an event with get: no id, alert or countdown (those stay yours), its color, and its
  // subject's name, color and icon.
  function evForShare(ev) {
    const sj = subjOf(ev.subj), out = Object.assign({}, ev, { color: evColor(ev) });
    ["id", "alert", "countdown", "made", "updated", "subj"].forEach((k) => { delete out[k]; });
    if (sj) out.subj = { name: sj.name, color: sj.color, icon: subjIcon(sj) };
    return out;
  }
  function sevMineSet(src, x) {
    const mine = (U.sev && Array.isArray(U.sev.mine) ? U.sev.mine : []).filter((y) => y && y.src !== src);
    if (x && x.id) mine.push({ id: x.id, src, shared: Array.isArray(x.shared) ? x.shared : [] });
    U.sev = Object.assign({ seen: [] }, U.sev, { mine });
    save();
  }
  // Changes to events you shared go to the server (and so to everyone you shared them with) as soon as you save.
  // Offline, they wait here (U.sevQ) and go with the next check-in.
  function evQueue(src) { U.sevQ = Object.assign({}, U.sevQ, { [src]: Date.now() + "." + Math.random() }); save(); evFlush(); }
  let evFlushing = false, evSyncing = false;
  async function evFlush() {
    if (evFlushing || !sbOk() || U.adminAs) return;
    evFlushing = true;
    try {
      for (let pass = 0; pass < 3; pass++) {
        const keys = Object.keys(U.sevQ || {});
        if (!keys.length) break;
        for (const src of keys) {
          const mark = U.sevQ[src], ev = evAll().find((x) => x.id === src);
          const r = ev ? await mapi("eshare", { src, event: evForShare(ev) }) : await mapi("eremove", { src });
          if (r && r.error && /reach the server/.test(r.error)) return;
          if (U.sevQ && U.sevQ[src] === mark) { const q = Object.assign({}, U.sevQ); delete q[src]; U.sevQ = q; }
          if (r && r.ok) sevMineSet(src, ev && r.event ? r.event : null); else save();
        }
      }
    } finally { evFlushing = false; }
  }
  // Events shared with you, and who can see the ones you shared (when the check-in says something changed).
  async function evSync() {
    if (evSyncing || !sbOk() || U.adminAs) return;
    evSyncing = true;
    try {
      await evFlush();
      const r = await mapi("events");
      if (!r || !r.ok) return;
      const sev = { mine: (r.mine || []).map((x) => ({ id: x.id, src: x.src, shared: x.shared || [] })), seen: (r.seen || []).map((x) => ({ id: x.id, since: x.since, owner: x.owner, event: x.event })) };
      const same = JSON.stringify(sev) === JSON.stringify({ mine: (U.sev && U.sev.mine) || [], seen: (U.sev && U.sev.seen) || [] });
      U.sev = Object.assign(sev, { at: Date.now() });
      save();
      if (!same) { if (U.tab === "cal") renderCalendar(); else if (U.tab === "today") renderToday(); }
    } finally { evSyncing = false; }
  }
  // Share one of your events with people you message, a group, or anyone by username or ID.
  async function evShareModal(ev, chats) {
    if (!sbOk()) { toast("Sign in to share events."); return; }
    if (!chats) {
      const c = await mapi("chats");
      if (c.error) { toast(c.error); return; }
      msgCache(c.chats); chats = c.chats;
    }
    const cur = sevShared(ev.id) || [], skip = (p) => !p || iouMine(p.id) || cur.some((y) => y.id === p.id);
    const groups = chats.filter((y) => y.group).map((y) => y.group), people = chats.filter((y) => y.with && !skip(y.with)).map((y) => y.with);
    const nx = evUpNext(ev, today()), s = nx ? nx.s : T.dnum(ev.date);
    openModal(ev.kind === "bday" ? "Share birthday" : "Share event", `<div class="group-form" id="evShare">
        <p class="iou-sum"><b>${esc(evTitle(ev, s))}</b> <span class="muted">· ${esc(T.fmtDate(s))}${ev.kind === "bday" ? "" : ` · ${esc(evWhen(ev, s))}`}</span></p>
        ${cur.length ? `<div class="muted small">Can see it now:</div><div class="iou-viewers">${cur.map((p) => `<span class="iou-vw">${avatarHtml(p, "xs")}<span>${esc(msgName(p))}</span><button type="button" class="link-btn" data-evunshare="${esc(p.id)}">Stop</button></span>`).join("")}</div>` : ""}
        ${groups.length ? `<div class="muted small">With a group:</div><div class="g-pick">${groups.map((g) => `<button type="button" data-esg="${esc(g.id)}" aria-pressed="false">👥 ${esc(g.name)}</button>`).join("")}</div>` : ""}
        ${people.length ? `<div class="muted small">${groups.length ? "Or people you message:" : "With people you message:"}</div><div class="g-pick">${people.map((p) => `<button type="button" data-esp="#${esc(p.id)}" aria-pressed="false">${avatarHtml(p, "xs")}${esc(msgName(p))}</button>`).join("")}</div>` : ""}
        <label>${people.length || groups.length ? "Anyone else" : "Who"} <span class="muted small">(usernames or IDs, separated by commas)</span><input id="evShMore" type="text" autocomplete="off" autocapitalize="off" placeholder="sam, K7Q2MX" /></label>
        <p class="muted small">They'll see it on their Personal calendar but can't change it. When you change or delete it, it changes for them too. Alerts and countdowns stay each person's own.</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Share", act: async () => {
        const g = $("modalBody").querySelector("[data-esg].on");
        const add = qsa("#modalBody [data-esp].on").map((y) => y.dataset.esp).concat(msgSplit($("evShMore").value));
        if (!g && !add.length) { toast("Pick a group or someone to share it with."); return; }
        const r = await mapi("eshare", Object.assign({ src: ev.id, event: evForShare(ev), add }, g ? { group: g.dataset.esg } : {}));
        if (r.error) { toast(r.error); return; }
        sevMineSet(ev.id, r.event); closeModal(); renderCalendar();
        toast(r.added && r.added.length ? `Shared with ${r.added.join(", ")}. They can see it but can't change it.` : "Everyone you picked can already see it.");
      } }]);
    $("evShare").addEventListener("click", async (e) => {
      const un = e.target.closest("[data-evunshare]");
      if (un) {
        un.disabled = true;
        const r = await mapi("eshare", { src: ev.id, remove: [un.dataset.evunshare] });
        if (r.error) { un.disabled = false; toast(r.error); return; }
        sevMineSet(ev.id, r.gone ? null : r.event); renderCalendar();
        if (r.removed && r.removed.length) toast(`Stopped sharing with ${r.removed.join(", ")}.`);
        evShareModal(ev, chats);
        return;
      }
      const t = e.target.closest("[data-esg],[data-esp]"); if (!t) return;
      if (t.dataset.esg) qsa("#modalBody [data-esg]").forEach((y) => { if (y !== t) { y.classList.remove("on"); y.setAttribute("aria-pressed", "false"); } });
      t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on"));
    });
  }
  // An event someone shared with you: what it is and who shared it, what's yours to set (its subject on your
  // calendar, an alert, a countdown), or take it off your calendar.
  function sevView(id) {
    const x = sevSeen().find((y) => y.id === id);
    if (!x) { toast("That event isn't shared with you anymore."); return; }
    const e = x.event, p = sevPref(id), t = today(), bd = e.kind === "bday", nx = evUpNext(e, t), s = nx ? nx.s : T.dnum(e.date), allDay = bd || T.evAllDay(e);
    const me = sevEvents().find((y) => y.sid === id) || e, rep = T.evRepeat(e), who = msgName(x.owner || {});
    const opts = (list, v) => list.map((o) => `<option value="${o[0]}"${String(o[0]) === String(v == null ? "" : v) ? " selected" : ""}>${o[1]}</option>`).join("");
    openModal(bd ? "Shared birthday" : "Shared event", `<div class="ev-form sev-view">
        <div class="sev-head" style="--c:${evColor(me)}"><span class="pd-tile" aria-hidden="true">${ico(evIcon(me), "mono")}</span><span class="pd-main"><b>${esc(evTitle(e, s))}</b><small>${esc(nx ? T.fmtDate(nx.s, { year: T.parts(nx.s).y !== T.parts(t).y }) : T.fmtDate(T.dnum(e.date), { year: true }))}${bd ? "" : ` · ${esc(evWhen(e, s))}`}${!bd && rep !== "none" ? ` · ${esc(EV_REPEAT_LABEL[rep].toLowerCase())}` : ""}</small></span></div>
        <p class="sev-from">${avatarHtml(x.owner || {}, "xs")}<span>Shared by <b>${esc(who)}</b>${e.subj && e.subj.name ? ` · ${esc(e.subj.name)}` : ""}. Only they can change it.</span></p>
        ${e.notes ? `<p class="sev-notes">${esc(e.notes)}</p>` : ""}
        ${bd ? "" : `<label class="field"><span>Subject on your calendar</span><select id="sevSubj"><option value="">Shared with you</option>${subjAll().map((y) => `<option value="${esc(y.id)}"${y.id === p.subj ? " selected" : ""}>${esc(y.name)}</option>`).join("")}</select></label>`}
        <label class="field"><span>Alert</span><select id="sevAlert">${opts(EV_ALERTS[allDay ? "day" : "timed"], p.alert)}</select></label>
        <label class="chip-check ev-check"><input type="checkbox" id="sevCount"${p.countdown ? " checked" : ""} /> Count down to it on Today</label>
      </div>`, [
      { label: "Save", act: () => {
        const np = { set: Date.now() };
        if ($("sevSubj") && $("sevSubj").value) np.subj = $("sevSubj").value;
        if ($("sevAlert").value !== "") np.alert = +$("sevAlert").value;
        if ($("sevCount").checked) np.countdown = true;
        S.evSeen = Object.assign({}, S.evSeen, { [id]: np });
        closeModal(); changed(); toast("Saved.");
        if (np.alert != null) setTimeout(notifPrompt, 900);
      } },
      { label: "Take off my calendar", cls: "ghost danger", act: () => openModal("Take it off your calendar?", `<p>“${esc(e.title)}” won't show on your calendar anymore. ${esc(who)} can share it with you again.</p>`, [
        { label: "Cancel", cls: "ghost", act: () => sevView(id) },
        { label: "Take it off", cls: "danger", act: async () => {
          const r = await mapi("eremove", { id });
          if (r.error) { toast(r.error); return; }
          U.sev = Object.assign({ mine: [] }, U.sev, { seen: sevSeen().filter((y) => y.id !== id) });
          const sp = Object.assign({}, S.evSeen); delete sp[id]; S.evSeen = sp;
          closeModal(); changed(); toast("Taken off your calendar.");
        } }]) },
      { label: "Close", cls: "ghost", act: closeModal }]);
  }
  // From a notification about a shared event: show it (getting the newest list first if it isn't here yet).
  async function sevOpen(id) {
    const find = () => sevSeen().find((y) => y.id === id) || (U.sev && Array.isArray(U.sev.mine) ? U.sev.mine : []).find((y) => y && y.id === id);
    if (!find()) await evSync();
    const x = find(), ev = x && x.src ? evAll().find((e) => e.id === x.src) : null;
    if (!x || (x.src && !ev)) { pcalJump(null, "top"); toast("That event isn't on your calendar anymore."); return; }
    const nx = evUpNext(ev || x.event, today());
    pcalJump(nx ? nx.s : T.dnum((ev || x.event).date), "top");
    if (ev) evEdit(ev.id); else sevView(id);
  }
  // A holiday: when it is, and a countdown on Today if you want one.
  function holModal(id, dn) {
    const t = today(), h = T.personalHolidays(T.parts(dn).y).find((x) => x.id === id);
    if (!h) return;
    const pinned = (Array.isArray(S.countHol) ? S.countHol : []).indexOf(id) >= 0, n = h.dn - t;
    openModal(h.name, `<p class="center"><b>${esc(T.fmtDate(h.dn, { year: true }))}</b><br><span class="muted">${n < 0 ? `${-n} day${n === -1 ? "" : "s"} ago` : esc(daysWord(n))}</span></p>`, [
      { label: pinned ? "Stop the countdown" : "Count down on Today", act: () => {
        const list = (Array.isArray(S.countHol) ? S.countHol : []).filter((x) => x !== id);
        S.countHol = pinned ? list : list.concat([id]);
        closeModal(); changed(); toast(pinned ? "Countdown taken off Today." : `Counting down to ${h.name} on Today.`);
      } },
      { label: "Close", cls: "ghost", act: closeModal }]);
  }
  // Countdowns on Today: events and birthdays marked "Count down", and holidays picked for it, soonest first.
  function countList(t) {
    const out = [];
    evCal().forEach((ev) => {
      if (!ev.countdown) return;
      const nx = evUpNext(ev, t);
      if (nx) out.push({ dn: nx.s, title: evTitle(ev, nx.s), color: evColor(ev), icon: evIcon(ev), at: nx.at, end: nx.end, day: T.evAllDay(ev), time: T.evAllDay(ev) ? null : T.parseTime(ev.start) });
    });
    const y = T.parts(t).y, hol = T.personalHolidays(y).concat(T.personalHolidays(y + 1));
    (Array.isArray(S.countHol) ? S.countHol : []).forEach((id) => { const h = hol.find((x) => x.id === id && x.dn >= t); if (h) out.push({ dn: h.dn, title: h.name, color: calColor("hol"), icon: HOL_ICON[h.id] || "calstar", at: T.localMs(h.dn, 0), end: T.localMs(h.dn + 1, 0), day: true, time: null }); });
    return out.sort((a, b) => a.at - b.at);
  }
  const cdAttrs = (x, short) => `data-cdat="${x.at}" data-cdend="${x.end}" data-cddn="${x.dn}"${x.day ? ' data-cdday="1"' : ""}${short ? ' data-cdshort="1"' : ""}`;
  function countCard(t) {
    const list = countList(t).slice(0, 4);
    if (!list.length) return "";
    return `<div class="card td-card td-count" data-td="count"><div class="td-h"><h2>${ico("hourglass", "h-ic")} Countdowns</h2><button type="button" class="td-link" data-go="pcal">Calendar →</button></div>` +
      list.map((x) => `<button type="button" class="cd-row" data-pjump="${Math.max(x.dn, t)}" style="--c:${x.color}"><span class="cd-ic" aria-hidden="true">${ico(x.icon, "mono")}</span>` +
        `<span class="cd-main"><b>${esc(x.title)}</b><small>${esc(T.fmtDate(x.dn, { year: T.parts(x.dn).y !== T.parts(t).y }))}${x.time != null ? ` · ${esc(C(x.time))}` : ""}</small></span>` +
        `<span class="cd-n" ${cdAttrs(x)}>${cdHtml(x.at, x.end, x.dn, x.day)}</span></button>`).join("") + "</div>";
  }
  // A countdown: whole days while it's 3 days away or more, then days, hours and minutes, ticking every minute
  // (cdTick). short: one line, for lists ("In 5 days", "In 2d 13h", "In 13h 05m", "In 45m").
  function cdHtml(at, end, dn, day, short) {
    const now = Date.now(), ms = at - now;
    if (ms <= 0) { const w = day ? "Today" : now < end ? "Now" : "Done"; return short ? w : `<b class="cd-now">${w}</b>`; }
    if (ms >= 72 * 36e5) { const n = Math.max(3, dn - today()); return short ? `In ${n} days` : `<b>${n}</b><small>days</small>`; }
    const m = Math.ceil(ms / 60e3), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60, two = (v) => (v < 10 ? "0" : "") + v;
    if (short) return "In " + (d ? `${d}d ${h}h` : h ? `${h}h ${two(mm)}m` : `${mm}m`);
    const cell = (v, w) => `<span><b>${v}</b><small>${w}</small></span>`;
    return `<span class="cd-live">${d ? cell(d, d === 1 ? "day" : "days") : ""}${d || h ? cell(d ? two(h) : h, h === 1 ? "hr" : "hrs") : ""}${cell(d || h ? two(mm) : mm, "min")}</span>`;
  }
  // Keep the countdowns on screen ticking: on the minute, while Timely is open. When one is over, the screen is
  // drawn again (at most once a minute) so the next one moves up.
  let cdTimer = null, cdRedrawn = 0;
  function cdTick(fromTimer) {
    clearTimeout(cdTimer); cdTimer = null;
    const els = qsa("[data-cdat]");
    if (!els.length || document.hidden) return;
    let over = false;
    els.forEach((el) => {
      const at = +el.dataset.cdat, end = +el.dataset.cdend || at;
      if (Date.now() >= end) over = true;
      el.innerHTML = cdHtml(at, end, +el.dataset.cddn, el.dataset.cdday === "1", el.dataset.cdshort === "1");
    });
    if (fromTimer && over && Date.now() - cdRedrawn > 55e3) {
      cdRedrawn = Date.now();
      if (U.tab === "today") { renderToday(); return; }
      if (U.tab === "cal" && calView() === "personal") { renderPersonal(); return; }
    }
    cdTimer = setTimeout(() => cdTick(true), 60e3 - (Date.now() % 60e3) + 50);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) cdTick(); });
  // Event and birthday alerts going off after fromMs, up to toMs, soonest first: { id, at, dn, ev, title, text }.
  // One set before the event was last saved doesn't count (it was already past).
  function evAlerts(fromMs, toMs) {
    const out = [], a = T.todayNum(new Date(fromMs)), b = T.todayNum(new Date(toMs)) + 15;
    evCal().forEach((ev) => {
      if (ev.alert == null) return;
      T.evStarts(ev, a, b).forEach((s) => {
        const at = T.evAlertAt(ev, s);
        if (at == null || at <= fromMs || at > toMs || (+ev.updated && at < +ev.updated)) return;
        const id = ("ev" + ev.id + T.dstr(s).replace(/-/g, "") + "a" + ev.alert).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
        out.push({ id: id.length >= 8 ? id : (id + "________").slice(0, 8), at, dn: s, ev, title: (ev.kind === "bday" ? "🎂 " : "📅 ") + evTitle(ev, s), text: evAlertText(ev, s, at) });
      });
    });
    return out.sort((x, y) => x.at - y.at);
  }
  function evAlertText(ev, s, at) {
    const n = s - T.todayNum(new Date(at)), day = n === 0 ? "Today" : n === 1 ? "Tomorrow" : T.fmtDate(s);
    if (T.evAllDay(ev)) return ev.kind === "bday" ? day : `${day}${T.evLength(ev) ? `, until ${T.fmtDate(s + T.evLength(ev))}` : ", all day"}`;
    return `${day} at ${evWhen(ev, s)}`;
  }
  // Sent to the server with your reminders, so they come even when Timely is closed (the next 30 days, 40 at most).
  function evPushList() {
    const now = Date.now();
    return evAlerts(now - 60e3, now + 30 * 864e5).slice(0, 40).map((r) => ({ id: r.id, at: r.at, text: r.text, kind: "rem", title: r.title.slice(0, 60) }));
  }
  // While Timely is open: alerts go in the 🔔 list (once each), and pop up when the server isn't sending them.
  let evChkAt = 0;
  function checkEvAlerts() {
    const now = Date.now();
    if (now - evChkAt < 15e3 || U.adminAs) return;
    evChkAt = now;
    if (!evCal().length) return;
    let fresh = null;
    evAlerts(now - 12 * 36e5, now).forEach((r) => {
      const nid = "ev:" + r.id;
      if (NB.done[nid]) return;
      noteLocal(nid, "ev", `${r.title.replace(/^\S+ /, "")}: ${r.text}`, "pcal:" + T.dstr(r.dn));
      if (now - r.at < 10 * 60e3) { fresh = r; if (!U.push) notify(r.title, r.text, "rem"); }
    });
    if (fresh) { showBubble(`${fresh.title.replace(/^\S+ /, "")}: ${fresh.text}`, 9000); updateBadge(); }
  }

  /* ---------- day sheet ---------- */
  let sheet = null;
  function openSheet(dn) {
    if (window.TBFun) window.TBFun.stop();
    const ov = Object.assign({}, DAYS[T.dstr(dn)] || {});
    const p = T.dayPlan(dn, S, DAYS);
    sheet = { dn, type: p.type, ov };
    $("sheetTitle").textContent = T.fmtDate(dn, { year: true });
    $("sheetHoliday").textContent = p.holiday ? `★ ${p.holiday}: ${S.pay.holidayHours} hours Holiday Pay, and hours worked on this date pay ${S.pay.holidayPremMult}×.` : "";
    $("sheetHoliday").classList.toggle("hidden", !p.holiday);
    $("typePick").innerHTML = Object.keys(T.DAY_TYPES).map((k) => `<button type="button" data-type="${k}">${T.DAY_TYPES[k]}</button>`).join("");
    $("dKind").innerHTML = $("kindSelect").innerHTML;
    $("dKind").value = ov.kind || S.schedule.kind;
    $("dMeal").checked = !!ov.meal;
    $("dEvent").value = ov.event || "";
    $("dNote").value = ov.note || "";
    makeDur($("dFlex"), () => sheet.ov.flex || 0, (v) => { sheet.ov.flex = v; sheetSummary(); });
    makeDur($("dStd"), () => sheet.ov.std || 0, (v) => { sheet.ov.std = v; sheetSummary(); });
    makeDur($("dUpt"), () => sheet.ov.upt || 0, (v) => { sheet.ov.upt = v; sheetSummary(); });
    $("dOffWrap").open = !!(+ov.flex || +ov.std || +ov.upt || p.type === "pto" || p.type === "upt");
    setSheetType(p.type, true);
    $("sheetWrap").classList.remove("hidden");
  }
  function setSheetType(type, keepTimes) {
    sheet.type = type;
    if (!keepTimes && (type === "pto" || type === "upt")) $("dOffWrap").open = true;
    qsa("#typePick button").forEach((b) => b.classList.toggle("active", b.dataset.type === type));
    const working = T.WORK_TYPES.indexOf(type) >= 0;
    $("sheetShift").classList.toggle("hidden", !working);
    if (!keepTimes) { sheet.ov.start = ""; sheet.ov.end = ""; }
    const sh = T.shiftTimes(S, { start: sheet.ov.start, end: sheet.ov.end, met: type === "met" || type === "metot" });
    $("dStart").value = T.timeStr(sh.start);
    $("dEnd").value = T.timeStr(sh.end);
    sheetSummary();
  }
  function sheetEntry() {
    const sc = S.schedule;
    const e = {};
    const p0 = T.dayPlan(sheet.dn, S, {});
    if (sheet.type !== p0.type) e.type = sheet.type;
    if (T.WORK_TYPES.indexOf(sheet.type) >= 0) {
      const met = sheet.type === "met" || sheet.type === "metot";
      const def = T.shiftTimes(S, { met });
      if ($("dStart").value && $("dStart").value !== sc.start) e.start = $("dStart").value;
      if ($("dEnd").value && $("dEnd").value !== T.timeStr(def.end)) e.end = $("dEnd").value;
      if ($("dKind").value !== sc.kind) e.kind = $("dKind").value;
      if ($("dMeal").checked) e.meal = true;
    }
    ["flex", "std", "upt"].forEach((k) => { if (+sheet.ov[k] > 0) e[k] = +sheet.ov[k]; });
    if ($("dEvent").value) e.event = $("dEvent").value;
    if ($("dNote").value.trim()) e.note = $("dNote").value.trim();
    return e;
  }
  function sheetSummary() {
    const e = sheetEntry();
    const tmp = Object.assign({}, DAYS);
    tmp[T.dstr(sheet.dn)] = e;
    const p = T.dayPlan(sheet.dn, S, tmp);
    const c = T.classifyDay(p, S);
    const rate = +S.pay.base || 0, diff = diffRate(p.kind), P = S.pay;
    let gross = (c.reg / 60) * (rate + diff) + (c.ot / 60) * P.otMult * (rate + diff) + (c.dt / 60) * P.dtMult * (rate + diff) + (c.hp / 60) * P.holidayPremMult * (rate + diff);
    gross += ((p.flex + p.std) / 60) * (rate + (P.diffOnPto ? diff : 0));
    if (p.holiday && P.holidayEligible) gross += P.holidayHours * (rate + (P.diffOnHoliday ? diff : 0));
    if (p.meal) gross += rate;
    const parts = [];
    if (c.reg) parts.push(`${D(c.reg)} regular`);
    if (c.hp) parts.push(`${D(c.hp)} holiday 1.5×`);
    if (c.ot) parts.push(`${D(c.ot)} overtime`);
    if (c.dt) parts.push(`${D(c.dt)} double time`);
    const help = T.WORK_TYPES.indexOf(sheet.type) >= 0 ? "Left early? Change End and add the PTO/UPT you used." : sheet.type === "pto" ? "Defaults to a full shift of Flexible PTO. Enter amounts above to change it." : "";
    $("sheetSummary").innerHTML = `<div class="stats three">${stat("Worked", D(p.worked.total))}${stat("UPT earned", D(p.working ? T.uptEarned(p.worked.total, S) : 0), "gain")}${rate ? stat("Est. gross", M(gross)) : stat("Time off", D(p.flex + p.std + p.upt))}</div>
      ${parts.length ? `<p class="note">${parts.join(" · ")}${sheet.type === "regular" || sheet.type === "met" ? ". Daily overtime only; weekly overtime is added on the Pay tab." : ""}</p>` : ""}
      ${help ? `<p class="muted small">${help}</p>` : ""}`;
  }
  function saveSheet() {
    const e = sheetEntry();
    const key = T.dstr(sheet.dn);
    const tmp = Object.assign({}, DAYS);
    if (Object.keys(e).length) tmp[key] = e; else delete tmp[key];
    const working = T.WORK_TYPES.indexOf(sheet.type) >= 0;
    if (working) {
      const run = T.consecutiveRun(sheet.dn, S, tmp, true);
      if (run > S.schedule.maxConsecutive) { toast(`That would be ${run} days in a row. The limit is ${S.schedule.maxConsecutive}.`); return; }
    }
    DAYS = tmp;
    closeSheet();
    changed();
    toast("Saved");
  }
  function closeSheet() { $("sheetWrap").classList.add("hidden"); sheet = null; }
  // Pull a popup down by its top to close it.
  function pullToClose(panel, handle, close, can) {
    if (!panel) return;
    if (!panel.querySelector(":scope > .sheet-grab")) panel.insertAdjacentHTML("afterbegin", '<div class="sheet-grab" aria-hidden="true"></div>');
    let st = null;
    panel.addEventListener("pointerdown", (e) => {
      if ((e.pointerType === "mouse" && e.button) || !e.target.closest(handle) || e.target.closest("button, input, select, textarea, a, summary, [role='menu']")) return;
      if (can && !can()) return;
      st = { y: e.clientY, id: e.pointerId, dy: 0, t: Date.now(), on: false };
    });
    panel.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      st.dy = Math.max(0, e.clientY - st.y);
      if (!st.on && st.dy > 6) { st.on = true; try { panel.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ } panel.classList.add("pulling"); }
      if (st.on) panel.style.transform = `translateY(${st.dy}px)`;
    });
    const end = (e) => {
      if (!st || (e && e.pointerId !== st.id)) return;
      const s0 = st; st = null;
      panel.classList.remove("pulling");
      if (!s0.on) return;
      const fast = s0.dy > 40 && s0.dy / Math.max(1, Date.now() - s0.t) > 0.55;
      if (s0.dy > 110 || fast) {
        panel.classList.add("pull-out"); panel.style.transform = "translateY(105%)"; buzz(8);
        setTimeout(() => { panel.classList.remove("pull-out"); panel.style.transform = ""; close(); }, noFx() ? 0 : 200);
      } else panel.style.transform = "";
    };
    panel.addEventListener("pointerup", end); panel.addEventListener("pointercancel", end);
  }

  /* ---------- rules ---------- */
  function nextShiftDate() {
    for (let dn = today(); dn < today() + 30; dn++) if (T.dayPlan(dn, S, DAYS).working) return dn;
    return today() + 1;
  }
  function fmtMs(ms) {
    const d = new Date(ms);
    const dn = T.fromYMD(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return `${T.fmtDate(dn)} at ${C(d.getHours() * 60 + d.getMinutes())}`;
  }
  function rel(ms) {
    const diff = ms - Date.now();
    const m = Math.round(Math.abs(diff) / 6e4);
    const dd = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    const s = dd ? `${dd} day${dd === 1 ? "" : "s"} ${h} hour${h === 1 ? "" : "s"}` : h ? `${h} hour${h === 1 ? "" : "s"} ${mm} min` : `${mm} min`;
    return diff >= 0 ? `in ${s}` : `${s} ago`;
  }
  function renderRules() {
    if (!U.rDate) U.rDate = T.dstr(nextShiftDate());
    if (!U.rStart) U.rStart = S.schedule.start;
    $("rDate").value = U.rDate; $("rStart").value = U.rStart;
    qsa("#rKind button").forEach((b) => b.classList.toggle("active", b.dataset.kind === U.rKind));
    const dn = T.dnum(U.rDate), st = T.parseTime(U.rStart);
    if (dn == null || st == null) return;
    const r = T.changeCheck(U.rKind, dn, st, Date.now(), S, DAYS);
    const tags = [r.hve ? "High Volume Event rules" : "", r.weekend ? "Weekend shift" : ""].filter(Boolean).join(" · ");
    $("rResult").innerHTML = `<div class="hero-result ${r.ok ? "" : "bad"}"><div class="kicker">${U.rKind === "swap" ? "Shift swap" : "Post for cover"} · ${T.fmtDate(dn)} ${C(st)}</div>
      <div class="big">${r.ok ? "Allowed now" : "Not right now"}</div>
      <p>${r.ok ? `Deadline: <b>${fmtMs(r.deadline)}</b> (${rel(r.deadline)}).` : Date.now() > r.deadline ? `The deadline passed: ${fmtMs(r.deadline)}.` : Date.now() < r.opens ? `Opens ${fmtMs(r.opens)} (${rel(r.opens)}).` : (() => { const f = r.checks.find((c) => !c.ok && !c.info); return f && f.swapWith ? "There's no day this week you can swap with." : f ? esc(f.label) + "." : "See the rules below."; })()}</p>
      ${tags ? `<p>${tags}</p>` : ""}</div>
      ${(() => { const bad = r.checks.filter((c) => !c.ok && !c.info); return bad.length ? `<ul class="check-list">${bad.map((c) => `<li class="no"><span class="ic">✕</span><div>${esc(c.label)}${c.detail ? `<small>${esc(c.detail)}</small>` : ""}</div></li>`).join("")}</ul>` : ""; })()}
      <details class="why"><summary>All ${r.checks.length} checks</summary><div><ul class="check-list">${r.checks.map((c) => `<li class="${c.info ? "info" : c.ok ? "ok" : "no"}"><span class="ic">${c.info ? "i" : c.ok ? "✓" : "✕"}</span><div>${esc(c.label)}
      ${c.deadline ? `<small>Deadline ${fmtMs(c.deadline)} (${rel(c.deadline)})</small>` : ""}${c.opens ? `<small>Opens ${fmtMs(c.opens)} (${rel(c.opens)})</small>` : ""}${c.detail ? `<small>${esc(c.detail)}</small>` : ""}</div></li>`).join("")}</ul></div></details>
      <p class="muted small">Got one approved? Tap the date on the calendar and set "Schedule change".</p>`;
  }

  /* ---------- ask ---------- */
  function chips() {
    const p = T.parts(today());
    const out = [];
    [...favQs(),
      ...((S.bills || []).length ? ["What bills are unpaid?", "Do I need to pick up a shift?"] : ["Add rent $900 due the 1st"]),
      "I want a 6 day weekend", "What day is it?", "Am I working this week?", "If I leave at 1 AM?", `UPT by ${T.fmtDate(T.fromYMD(p.y, 12, 31), { noWeekday: true })}?`,
      "Pay for a VET shift?", "If I work 60 hours a week this month?", "Can I post Saturday for cover?", "Next paycheck?", "Days until payday?", "Best day to take off?", "Next holiday?", "Clocked in at 6:22?", "What can you change?",
    ].forEach((c) => { if (out.every((x) => x.toLowerCase() !== c.toLowerCase())) out.push(c); });
    // 12.17: Simple mode suggests only what it answers (no paychecks, swaps, covers or calendar), and only for its tabs.
    if (simpleOn()) {
      const off = /\b(paycheck|payday|pick up a shift|vet|60 hours|post|cover|swap|weekend|working this week|calendar|message|jar)\b/i;
      const s = out.filter((c) => !off.test(c) && !(/\bbills?\b|\brent\b/i.test(c) && !simpleBillsOn()) && !(/\b(upt|leave|clocked|take off|holiday)\b/i.test(c) && !simpleTimeOn()));
      return s.concat(simpleBillsOn() ? ["What's due this week?"] : [], simpleTimeOn() ? ["How much UPT do I have?"] : []).filter((c, i, a) => a.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i);
    }
    return out;
  }
  // Timely types his newest chat answer: letters appear a couple at a time, then the buttons.
  // Long answers speed up so none takes much over 2 seconds; the "More details" part appears at once.
  let chatTyping = null;
  function finishChatTyping() {
    if (!chatTyping) return false;
    const c = chatTyping; chatTyping = null;
    clearInterval(c.id);
    if (c.av) c.av.classList.remove("talking");
    c.body.innerHTML = c.html;
    if (c.acts) c.acts.classList.remove("hidden");
    $("chat").scrollTop = $("chat").scrollHeight;
    return true;
  }
  function typeChatAnswer() {
    const rows = $("chat").querySelectorAll(".bot-row");
    const row = rows[rows.length - 1];
    const body = row && row.querySelector(".msg-body");
    if (!body || noFx()) return;
    const html = body.innerHTML;
    const cut = html.search(/<details/i);
    const head = cut >= 0 ? html.slice(0, cut) : html, tail = cut >= 0 ? html.slice(cut) : "";
    const parts = head.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/gi) || [];
    const letters = parts.filter((t) => t[0] !== "<").length;
    const per = Math.max(2, Math.ceil(letters / 70)); // 70 ticks × 30 ms ≈ 2.1 s at most
    const acts = row.querySelector(".msg > .acts");
    if (acts) acts.classList.add("hidden");
    body.innerHTML = '<span class="caret"></span>';
    let i = 0, out = "";
    const id = setInterval(() => {
      for (let n = 0; n < per && i < parts.length; ) { const t = parts[i++]; out += t; if (t[0] !== "<") n++; }
      if (i >= parts.length) { out += tail; finishChatTyping(); return; }
      body.innerHTML = out + '<span class="caret"></span>';
      const ch = $("chat");
      if (ch.scrollHeight - ch.scrollTop - ch.clientHeight < 120) ch.scrollTop = ch.scrollHeight;
    }, 30);
    const av = row.querySelector(".timely");
    if (av) av.classList.add("talking");
    chatTyping = { id, html, body, acts, av };
  }
  // Once you've asked something, the heads-ups fold into one line so the answers get the room (tap to open them).
  let huOpen = false;
  function renderChat(typing) {
    finishChatTyping();
    let al = [];
    try { al = window.TBAsk.alerts({ S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now() }); } catch (_) { al = []; }
    const up = (S.reminders || []).filter((r) => !r.fired).sort((a, b) => a.at - b.at);
    const when = (ms) => new Date(ms).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
    const nHu = al.length + up.length, talked = (U.chat || []).some((m) => m.who === "me"), huFold = talked && nHu > 0 && !huOpen;
    $("headsUp").classList.toggle("folded", huFold);
    $("headsUp").innerHTML = huFold ? `<button type="button" class="hu-fold" data-hu="open" aria-expanded="false"><b>Heads up</b><span class="hu-n">${nHu} thing${nHu === 1 ? "" : "s"} to know</span><span class="hu-chev" aria-hidden="true">▾</span></button>`
      : (talked && nHu ? `<button type="button" class="hu-x" data-hu="fold" aria-expanded="true" aria-label="Fold the heads-ups">▴</button>` : "") + (al.length ? `<b>Heads up</b>${al.map((x) => huLine(x)).join("")}` : "") +
      (up.length ? `<b class="${al.length ? "rem-h" : ""}">Reminders</b>${up.map((r) => `<div class="rem-row">${ico("alarm", "hu-ic")}<span class="rem-tx">${esc(r.text)} · <span class="muted">${esc(when(r.at))}</span></span><button type="button" class="rem-x" data-rmrem="${esc(r.id)}" aria-label="Delete reminder">✕</button></div>`).join("")}` : "");
    $("headsUp").classList.toggle("hidden", !al.length && !up.length);
    $("askChips").innerHTML = chips().map((c) => `<button type="button" data-ask="${esc(c)}">${esc(c)}</button>`).join("");
    const chat = U.chat && U.chat.length ? U.chat : [{ who: "bot", html: window.TBAsk.help(callName(), S.bot) }];
    const last = chat.length - 1;
    $("chat").innerHTML = chat.map((m, i) => {
      if (m.who === "me") return m.to ? `<div class="msg me sendto"><small>💬 Message to ${esc(m.to)}</small>${esc(m.text)}</div>` : `<div class="msg me">${esc(m.text)}</div>`;
      const btns = [];
      (m.actions || []).forEach((a, j) => btns.push(`<button type="button" class="go" data-go="${i}:${j}">${esc(a.label)}${a.ics ? "" : " →"}</button>`));
      if (m.undoId && undoStack[m.undoId] && !m.undone) btns.push(`<button type="button" class="undo" data-undo="${m.undoId}">↶ Undo</button>`);
      if (m.undone) btns.push(`<span class="muted small">Undone</span>`);
      if (i === last) (m.chips || []).filter((c) => c !== "Undo").slice(0, m.chipsMax || 2).forEach((c) => btns.push(`<button type="button" data-ask="${esc(c)}">${esc(c)}</button>`));
      const banks = m.banks && i === last ? `<div class="use-row quick bank-row">${[["useUpt", "upt", "UPT"], ["useFlex", "flex", "Flexible"], ["useStd", "std", "Standard"]].map(([f, c, n]) => `<label class="chip-check"><input type="checkbox" data-bank="${f}"${U.plan[f] ? " checked" : ""} /> <span class="dot ${c}"></span>${n}</label>`).join("")}</div>` : "";
      return `<div class="bot-row">${timely(i === last ? "t-av t-pop" : "t-av")}<div class="msg bot${m.simple ? " s-clip" : ""}"><div class="msg-body">${m.html}</div>${banks}${btns.length ? `<div class="acts">${btns.join("")}</div>` : ""}</div></div>`;
    }).join("");
    // 12.17: Simple mode keeps answers short: a long one shows its start and a More button.
    if (simpleOn()) qsa("#chat .msg.s-clip").forEach((bx) => { const bd = bx.querySelector(".msg-body"); if (bd && bd.scrollHeight > bd.clientHeight + 6) bx.insertAdjacentHTML("beforeend", '<button type="button" class="s-more" data-smore="1">More</button>'); else bx.classList.add("s-open"); });
    if (typing) $("chat").insertAdjacentHTML("beforeend", `<div class="bot-row typing">${timely("t-av", { mood: "thinking" })}<div class="msg bot dots" aria-label="${esc(botName())} is typing"><i></i><i></i><i></i></div></div>`);
    $("chat").scrollTop = $("chat").scrollHeight;
  }
  /* ---------- Add to Home Screen tip ---------- */
  function isInstalled() {
    return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  }
  function homeScreenTip() {
    if (modal) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const steps = ios
      ? `<ol><li>Tap the <b>Share</b> button <span class="kbd">⬆︎</span> at the bottom of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol>`
      : `<ol><li>Tap the browser menu <span class="kbd">⋮</span>.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Tap <b>Add</b>.</li></ol>`;
    openModal("Keep me on your Home Screen", `<div class="tip-head">${timely("t-float")}<p>Add me to your Home Screen so I open like an app. It also keeps your saved info safe: ${ios ? "Safari" : "some browsers"} can clear data from websites you don't open for a while.</p></div>${steps}
      <p class="muted small">The Home Screen app keeps its own saved info. To bring this setup over, go to More → Settings → <b>Backup &amp; data</b> → Other ways, tap <b>Copy my data</b>, then paste the code when the Home Screen app opens.</p>`,
    [{ label: "Got it", act: () => { S.homeTip = true; save(); closeModal(); } }], () => { S.homeTip = true; save(); });
  }

  /* ---------- pop-up chat ---------- */
  function chatOpen() { return !$("chatPop").classList.contains("hidden"); }
  function openChat() {
    if (window.TBFun) window.TBFun.stop();
    hideBubble();
    showPane("timely");
    setTimeout(markSeen, 0);
    $("chatPop").classList.remove("hidden");
    document.body.classList.add("chat-open");
    const day = T.dstr(today());
    if (U.billAsk !== day && S.setupDone) {
      let p = null;
      try { p = window.TBAsk.billPrompt({ S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now() }); } catch (_) { p = null; }
      if (p) {
        U.billAsk = day;
        U.memo = p.memo;
        U.chat = (U.chat || []).concat([{ who: "bot", html: p.html, actions: [], chips: p.chips, chipsMax: 3 }]);
        save();
        renderChat();
        typeChatAnswer();
        if (window.matchMedia("(hover: hover)").matches) setTimeout(() => $("askInput").focus(), 60);
        return;
      }
    }
    renderChat();
    if (window.matchMedia("(hover: hover)").matches) setTimeout(() => $("askInput").focus(), 60);
  }
  function closeChat() {
    finishChatTyping();
    if (!$("chatPop") || !chatOpen()) return;
    $("chatPop").classList.add("hidden");
    document.body.classList.remove("chat-open");
    markSeen();
    fabTuckSoon();
  }

  /* ---------- 12.09: Timely's button tucks halfway off the nearest side when you're not using it ----------
     so it doesn't cover the amounts at the edge of a row. Touching it (or Timely saying something) brings it out.
     It moves with its margins, since the iOS fix (fixPinnedBars) uses its translate. Off in Studio → the button. */
  let fabTuckT = 0;
  function fabTuck(on) {
    const f = $("askFab"); if (!f) return;
    clearTimeout(fabTuckT);
    if (on && (simpleOn() || L.fab.tuck === false || f.classList.contains("dragging") || !$("tBubble").classList.contains("hidden") || ($("tour") && !$("tour").classList.contains("hidden")))) on = false;
    if (!on) { if (f.classList.contains("tucked")) { f.classList.remove("tucked"); f.style.marginLeft = f.style.marginRight = ""; } return; }
    if (f.classList.contains("tucked")) return;
    const r = f.getBoundingClientRect(); if (!r.width) return;
    const mid = r.left + r.width / 2, dx = Math.round(mid > window.innerWidth / 2 ? window.innerWidth - mid : -mid);
    f.classList.add("tucked");
    f.style.marginLeft = dx + "px"; f.style.marginRight = -dx + "px";
  }
  const fabTuckSoon = (ms) => { clearTimeout(fabTuckT); if (L.fab.tuck !== false) fabTuckT = setTimeout(() => fabTuck(true), ms || 2500); };

  /* ---------- Timely's button: drag him anywhere on screen ---------- */
  let fabDragged = false;
  function fabBounds(dy) {
    const f = $("askFab"), w = f.offsetWidth || 68, h = f.offsetHeight || 68, s = dy || 0;
    const bar = qs(".tabbar") ? qs(".tabbar").offsetHeight : 0;
    return { minX: 8, minY: 8 + s, maxX: window.innerWidth - w - 8, maxY: window.innerHeight - h - bar - 8 + s };
  }
  function placeFab() {
    const f = $("askFab");
    if (!U.fab) { f.style.left = f.style.top = ""; f.style.right = f.style.bottom = ""; return; } // its side (left or right) comes from the look
    const b = fabBounds();
    const x = Math.min(b.maxX, Math.max(b.minX, U.fab.x * window.innerWidth));
    const y = Math.min(b.maxY, Math.max(b.minY, U.fab.y * window.innerHeight));
    Object.assign(f.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
  }
  function wireFab() {
    const f = $("askFab");
    let start = null;
    f.addEventListener("pointerdown", (e) => {
      // Out it comes, at once: a drag then starts from where he really is, with no slide or jump under the finger.
      if (f.classList.contains("tucked")) { f.classList.add("no-slide"); fabTuck(false); void f.offsetWidth; f.classList.remove("no-slide"); } else fabTuck(false);
      if (window.TBFun) window.TBFun.stop(); // a tap ends a silly moment
      if (simpleOn()) return; // 12.17: it stays put in Simple mode (a tap still opens the chat)
      const r = f.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false };
      try { f.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
    });
    f.addEventListener("pointermove", (e) => {
      if (!start) return;
      if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
      start.moved = true;
      hideBubble();
      f.classList.add("dragging");
      if (f.style.translate) f.style.translate = ""; // he follows the finger itself (see fixPinnedBars)
      const b = fabBounds(pinShift);
      const x = Math.min(b.maxX, Math.max(b.minX, e.clientX - start.ox));
      const y = Math.min(b.maxY, Math.max(b.minY, e.clientY - start.oy));
      Object.assign(f.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
    });
    const end = () => {
      if (!start) return;
      if (start.moved) {
        fabDragged = true;
        setTimeout(() => { fabDragged = false; }, 400);
        // The spot the drag set (his box is a bit bigger while held). While iOS has the screen offset (see
        // fixPinnedBars), save it as it looks on the screen.
        const r = f.getBoundingClientRect(), x = parseFloat(f.style.left), y = parseFloat(f.style.top);
        U.fab = { x: (isNaN(x) ? r.left : x) / window.innerWidth, y: ((isNaN(y) ? r.top : y) - pinShift) / window.innerHeight };
        save();
        if (pinShift) { placeFab(); f.style.translate = `0px ${pinShift}px`; }
      }
      f.classList.remove("dragging");
      start = null;
      fabTuckSoon(4000);
    };
    f.addEventListener("pointerup", end);
    f.addEventListener("pointercancel", end);
    window.addEventListener("resize", () => { fabTuck(false); placeFab(); fabTuckSoon(); });
    placeFab();
    fabTuckSoon(3000);
  }
  /* ---------- the tab bar's highlight slides to the tab you pick ---------- */
  let pillTab = null;
  function placeTabPill(jump) {
    const bar = qs(".tabbar"), pill = $("tabPill"), ic = qs(".tabbar button.active .ic");
    if (!bar || !pill) return;
    if (!ic) { pill.classList.add("off"); return; }
    const br = bar.getBoundingClientRect(), r = ic.getBoundingClientRect();
    if (!r.width) return;
    // The icon's own size around its center, so the highlight fits it even while it bounces (a scale) as the app opens.
    const cs = getComputedStyle(ic), px = (v) => parseFloat(v) || 0;
    const w = px(cs.width) + px(cs.paddingLeft) + px(cs.paddingRight) || r.width, h = px(cs.height) + px(cs.paddingTop) + px(cs.paddingBottom) || r.height;
    const first = pill.classList.contains("off") || jump || noFx();
    if (first) pill.classList.add("jump");
    pill.classList.remove("off");
    pill.style.width = w + "px"; pill.style.height = h + "px";
    pill.style.transform = `translate(${r.left + r.width / 2 - br.left - w / 2}px, ${r.top + r.height / 2 - br.top - h / 2}px)`;
    if (first) { void pill.offsetWidth; pill.classList.remove("jump"); }
  }
  function tabBounce() {
    const b = qs(".tabbar button.active");
    if (!b || b === pillTab) return;
    pillTab = b;
    if (noFx()) return;
    b.classList.remove("bounce"); void b.offsetWidth; b.classList.add("bounce");
  }
  /* ---------- 12.15: search ----------
     One box for everything on this phone: bills, jars, Borrowed Funds, events, birthdays and holidays, people and
     groups, messages (asked from the server without marking anything read), notifications, settings and screens.
     calc.js ranks them (best first, typos forgiven); tap one to go right to it. */
  const SRCH_CHIPS = [["all", "All"], ["bill", "Bills"], ["msg", "Messages"], ["cal", "Calendar"], ["jar", "Jars"], ["iou", "Borrowed Funds"], ["set", "Settings"]];
  // In All, a few of each kind (the chip shows the rest).
  const SRCH_CAP = { msg: 5, note: 3, hol: 3, set: 5, go: 4 };
  // Words a Settings card answers to besides its title and the labels in it.
  const SRCH_SET = {
    acctCard: "account username sign in sign out devices passkey profile picture",
    lookCard: "appearance look theme dark light mode accent color background text size font compact motion animations",
    tabsCard: "tabs tab bar order hide show reorder",
    botCard: "studio character helper mood personality accessories",
    notifCard: "notifications alerts push reminders quiet hours",
    billSetCard: "bills yearly cost savings jars goals turn off savings whole dollars cents round",
    setSchedule: "schedule shifts work days hours start end lunch",
    setBalances: "balances upt pto flex vacation sick hours left",
    setSafeguard: "safeguards minimum keep warn low balance",
    setAccrual: "accrual earn time off rate",
    setPay: "pay rate hourly wage overtime double time differential holiday premium",
    setDeductions: "deductions loans 401k insurance benefits dues",
    setTaxes: "taxes withholding federal state w4 de4 filing status allowances",
    setPayroll: "payroll paydays payday holidays events",
    setBackup: "backup export import restore data transfer code move phone",
    advCard: "advanced pay stub scan paystub photo picture screenshot camera read",
  };
  // The screens a card can be on (for "go to" results), and what to call them.
  const SRCH_SCREENS = [["plan", "Time · Plan"], ["earn", "Time · Earn"], ["pay", "Pay"], ["cal", "Calendar"], ["bills", "Bills"]];
  let srch = null, srchMsgs = null;
  const srchOne = (x) => String(x == null ? "" : x).replace(/\s+/g, " ").trim();
  // Everything search can find, built once each time the sheet opens (and again when messages come in).
  function srchItems() {
    const t = today(), out = [], add = (o) => { out.push(o); return o; };
    const when = (dn) => (dn == null ? "" : dn === t ? "Today" : dn === t + 1 ? "Tomorrow" : T.fmtDate(dn, { year: T.parts(dn).y !== T.parts(t).y }));
    const nameOf = (u) => { try { return msgName(u) || "someone"; } catch (_) { return "someone"; } };
    // Bills: name, amount and when it's due, category, notes, who it's shared with.
    (S.bills || []).forEach((b) => {
      if (!b || !b.id) return;
      let nx = null;
      try { nx = T.billNext(b, t, S); } catch (_) { nx = null; }
      const cat = (T.SPEND_CATS.find((c) => c.k === T.spendCat(b)) || {}).l || "";
      const line = ["Bill", +b.amount ? T.money(+b.amount) : "", nx != null ? "due " + when(nx) : ""].filter(Boolean).join(" · ");
      add({ kind: "bill", chip: "bill", icon: billIconHtml(b, "nt"), boost: nx != null && nx - t <= 7 ? 4 : 0,
        fields: [{ t: b.name || "Bill", w: 1 }, { t: line, w: 0.55 }, { t: cat, w: 0.4 }, { t: b.notes || "", w: 0.45, snip: true, pre: "Notes:" }, { t: b.shared ? srchOne(sbWith(b)) : "", w: 0.4 }],
        open: () => noteOpen("bill:" + b.id) });
    });
    // Savings jars (none while Savings is off).
    goalsShown().forEach((g) => {
      const line = ["Jar", T.money(+g.saved || 0) + (+g.target ? " of " + T.money(+g.target) : "")].join(" · ");
      add({ kind: "jar", chip: "jar", icon: drawnTile("jar", goalColor(g), "nt"),
        fields: [{ t: g.name || "Jar", w: 1 }, { t: line, w: 0.55 }, { t: g.shared ? "shared" : "", w: 0.3 }],
        open: () => { showTab("bills", null, "goals"); window.scrollTo(0, 0); setTimeout(() => goalSheet(g.id), 60); } });
    });
    // Borrowed Funds.
    (Array.isArray(U.ious) ? U.ious : []).forEach((x) => {
      if (!x || !x.id) return;
      const who = x.dir === "view" ? `${nameOf(x.from)} owes ${nameOf(x.to)}` : x.dir === "owes_me" ? `${nameOf(x.with)} owes you` : `You owe ${nameOf(x.with)}`;
      const line = ["Borrowed Funds", T.money(+iouAmtNow(x) || 0), x.status === "settled" ? "settled" : ""].filter(Boolean).join(" · ");
      add({ kind: "iou", chip: "iou", icon: drawnTile("coins", "#15803d", "nt"), boost: x.status === "settled" ? -4 : 0,
        fields: [{ t: who, w: 1 }, { t: line, w: 0.55 }, { t: x.note || "", w: 0.9, snip: true, pre: "Note:" }],
        open: () => noteOpen("i:" + x.id) });
    });
    // Events and birthdays (yours), then ones shared with you.
    evAll().forEach((ev) => {
      if (ev.sid) return;
      const nx = evUpNext(ev, t), dn = nx ? nx.s : T.dnum(ev.date), sj = subjOf(ev.subj), bd = ev.kind === "bday";
      const line = [bd ? "Birthday" : sj ? sj.name : "Event", dn != null ? when(dn) : ""].filter(Boolean).join(" · ");
      add({ kind: "ev", chip: "cal", icon: drawnTile(bd ? "cake" : "calstar", TB.okHex(ev.color) ? ev.color : "#0891b2", "nt"), boost: !nx ? -6 : nx.s - t <= 30 ? 4 : 0,
        fields: [{ t: evTitle(ev, dn != null ? dn : t), w: 1 }, { t: line, w: 0.5 }, { t: ev.notes || "", w: 0.45, snip: true, pre: "Notes:" }],
        open: () => { const d = dn != null ? dn : t; pcalJump(d, "top"); evEdit(ev.id, d, null, d); } });
    });
    sevSeen().forEach((x) => {
      const ev = x.event, nx = evUpNext(ev, t), dn = nx ? nx.s : T.dnum(ev.date);
      add({ kind: "ev", chip: "cal", icon: drawnTile(ev.kind === "bday" ? "cake" : "calstar", "#0e7490", "nt"), boost: !nx ? -6 : nx.s - t <= 30 ? 4 : 0,
        fields: [{ t: evTitle(ev, dn != null ? dn : t), w: 1 }, { t: ["Shared event", dn != null ? when(dn) : ""].filter(Boolean).join(" · "), w: 0.5 }, { t: ev.notes || "", w: 0.45, snip: true, pre: "Notes:" }],
        open: () => sevOpen(x.id) });
    });
    // Holidays: the next time each one comes.
    const y = T.parts(t).y, hols = {};
    T.personalHolidays(y).concat(T.personalHolidays(y + 1)).forEach((h) => { if (h.dn >= t && !hols[h.id]) hols[h.id] = h; });
    Object.keys(hols).forEach((id) => {
      const h = hols[id];
      add({ kind: "hol", chip: "cal", icon: drawnTile("flag", "#4f46e5", "nt"), boost: h.dn - t <= 30 ? 3 : -3,
        fields: [{ t: h.name, w: 1 }, { t: "Holiday · " + when(h.dn), w: 0.5 }],
        open: () => { pcalJump(h.dn, "top"); holModal(h.id, h.dn); } });
    });
    // People and groups you message, then the messages themselves.
    if (sbOk()) {
      (U.msgPeople || []).forEach((p) => { if (p && p.id) add({ kind: "person", chip: "msg", icon: avatarHtml(p, "sm"), boost: 6, fields: [{ t: p.username || "", w: 1 }, { t: "Person · Messages", w: 0.4 }], open: () => openMessages("#" + p.id) }); });
      (U.msgGroups || []).forEach((g) => { if (g && g.id) add({ kind: "group", chip: "msg", icon: groupAv(g, "sm"), boost: 6, fields: [{ t: g.name || "Group", w: 1 }, { t: `Group · ${+g.size || 0} people`, w: 0.4 }], open: () => openMessages("g:" + g.id) }); });
      if (srchMsgs) srchMsgs.list.forEach((m) => {
        const grp = m.chat.startsWith("g:"), gi = grp ? (U.msgGroups || []).find((g) => "g:" + g.id === m.chat) : null;
        const peer = !grp ? srchMsgs.people[m.chat.slice(1)] || { id: m.chat.slice(1), username: m.name || "" } : null;
        const from = !m.from ? "You:" : grp ? ((srchMsgs.people[m.from] || {}).username || "Someone") + ":" : "";
        add({ kind: "msg", chip: "msg", icon: grp ? (gi ? groupAv(gi, "sm") : drawnTile("users", "#2563eb", "nt")) : avatarHtml(peer, "sm"), side: ago(m.at), boost: Date.now() - m.at < 7 * 864e5 ? 2 : 0,
          fields: [{ t: m.name || (peer && peer.username) || "Chat", w: 0.5 }, { t: m.text || "", w: 0.85, snip: true, pre: from }],
          open: () => noteOpen(m.chat + "/m" + m.id) });
      });
    }
    // Notifications (the newest 150), under the chip of what they're about. A new-message one is left out when the
    // message itself is there.
    const NCHIP = { bill: "bill", bedit: "bill", due: "bill", msg: "msg", react: "msg", later: "msg", ev: "cal", evedit: "cal", iou: "iou", jar: "jar", jmove: "jar", jedit: "jar" };
    // (Those say "Name: what they wrote" and open the chat.)
    const mkey = (chat, text) => chat + "|" + String(text || "").replace(/…$/, "").trim().slice(0, 30);
    const have = new Set(srchMsgs && sbOk() ? srchMsgs.list.map((m) => mkey(m.chat, m.text)) : []);
    NB.srv.map((x) => ({ x, l: false })).concat(NB.loc.map((x) => ({ x, l: true }))).sort((a, c) => c.x.at - a.x.at).slice(0, 150).forEach(({ x }) => {
      if (x.kind === "msg" && have.size) { const t = noteText(x.text), i = t.indexOf(": "); if (i > 0 && have.has(mkey(String(x.ref || "").replace(/\/m\d+$/, ""), t.slice(i + 2)))) return; }
      add({ kind: "note", chip: NCHIP[x.kind] || null, icon: noteIcon(x.kind), side: ago(x.at), boost: Date.now() - x.at < 3 * 864e5 ? 1 : -2,
        fields: [{ t: noteText(x.text), w: 0.8 }, { t: "Notification", w: 0.3 }],
        open: () => { if (x.ref) noteOpen(x.ref, x.at); else openInbox("notes"); } });
    });
    // Settings: each card, by its title, the words above and the labels in it.
    qsa("#sub-setup details.card.setup").forEach((c) => {
      if (c.classList.contains("hidden") || c.hidden) return;
      const h = qs("summary h2", c); if (!h) return;
      const ic = qs("summary .sec-ic", c), sub = qs("summary .set-sub", c), seen = new Set();
      const labels = qsa("label.field > span, label.check, label.switch, .q, h3", c).map((el) => srchOne(el.textContent)).filter((x) => x && x.length < 90 && !seen.has(x) && seen.add(x)).slice(0, 40);
      add({ kind: "set", chip: "set", icon: drawnTile((ic && ic.dataset.ic) || "wrench", "#475569", "nt"), sok: simpleCard(c.id),
        fields: [{ t: srchOne(h.textContent), w: 1 }, { t: "Settings" + (sub && srchOne(sub.textContent) ? " · " + srchOne(sub.textContent) : ""), w: 0.4 }, { t: SRCH_SET[c.id] || "", w: 0.5 }].concat(labels.map((l) => ({ t: l, w: 0.6, snip: true }))),
        open: () => srchCard("more", "setup", c) });
    });
    // Rules: each section by its title and what it says.
    qsa("#sub-rules details.rule-sec").forEach((c) => {
      const h = qs("summary", c); if (!h) return;
      const body = srchOne(Array.from(c.childNodes).filter((n) => n !== h).map((n) => n.textContent).join(" "));
      add({ kind: "set", chip: "set", icon: drawnTile("book", "#7c3aed", "nt"),
        fields: [{ t: srchOne(h.textContent), w: 1 }, { t: "Rules", w: 0.5 }, { t: body, w: 0.35, snip: true }],
        open: () => srchCard("more", "rules", c) });
    });
    // Screens and the cards on them.
    const goes = [["today", null, null, "Today", "home start"], ["time", null, null, "Time", "plan earn leave"], ["cal:work", null, null, "Work calendar", "calendar schedule shifts"],
      ["cal:personal", null, null, "Personal calendar", "calendar events birthdays plans"], ["pay", null, null, "Pay", "paycheck take home"], ["bills", null, "list", "Bills", ""],
      ["bills", null, "insights", "Insights", "bills spending charts categories"], ["bills", null, "goals", "Goals", "savings jars streak badges"], ["more", "rules", null, "Rules", "policy swap cover"],
      ["more", "setup", null, "Settings", "setup preferences"]].concat(U.isAdmin ? [["more", "admin", null, "Admin", "panel users backups"]] : []);
    goes.forEach(([tab, sub, bsub, name, kw]) => {
      const top = tab.split(":")[0], tid = top === "plan" || top === "earn" ? "time" : top;
      if (tabHidden(tid)) return;
      add({ kind: "go", chip: null, icon: drawnTile(TAB_IC[tid] || "list", "#334155", "nt"), sok: tab === "time" || (tab === "bills" && bsub === "list") || (tab === "more" && sub === "setup"),
        fields: [{ t: name, w: 1 }, { t: "Go to", w: 0.2 }, { t: kw, w: 0.4 }],
        open: () => srchScreen(tab, sub, bsub) });
    });
    SRCH_SCREENS.forEach(([tab, label]) => {
      const tid = tab === "plan" || tab === "earn" ? "time" : tab;
      if (tabHidden(tid)) return;
      qsa(`#tab-${tab} .card > .card-head h2, #tab-${tab} .card > summary h2, #tab-${tab} details.card > summary h2`).forEach((h) => {
        const c = h.closest(".card"), name = srchOne(h.textContent);
        if (!c || !name || /^(Month|Your bills)$/.test(name) || h.id) return;
        add({ kind: "go", chip: c.id === "changeCard" ? "set" : null, icon: drawnTile(TAB_IC[tid] || "list", "#334155", "nt"), sok: tab === "plan" && !c.classList.contains("s-hide"),
          fields: [{ t: name, w: 1 }, { t: label, w: 0.3 }, { t: c.id === "changeCard" ? "swap cover trade change shift" : "", w: 0.5 }],
          open: () => srchCard(tab, null, c) });
      });
    });
    // 12.17: Simple mode finds bills, time off and the settings it has.
    if (simpleOn()) return out.filter((x) => (x.kind === "bill" && simpleBillsOn()) || (x.kind === "hol" && simpleTimeOn()) || ((x.kind === "set" || x.kind === "go") && x.sok));
    return out;
  }
  // Open a screen from search.
  function srchScreen(tab, sub, bsub) {
    if (tab === "cal:work" || tab === "cal:personal") {
      if (tab === "cal:personal") { pcalJump(null, "top"); return; }
      U.calView = "work"; save();
      if (U.tab === "cal") renderCalendar(); else showTab("cal");
      window.scrollTo(0, 0); return;
    }
    showTab(tab, sub, bsub); window.scrollTo(0, 0);
  }
  // Open a card (a Settings section, a rule, a card on a screen): go there, unfold it, scroll to it, flash it.
  function srchCard(tab, sub, c) {
    if (tab === "cal") { U.calView = "work"; save(); }
    showTab(tab, sub, tab === "bills" ? c.dataset.bp || "list" : null);
    if (tab === "cal") renderCalendar();
    if (c.tagName === "DETAILS") c.open = true;
    setTimeout(() => {
      c.scrollIntoView({ block: "start", behavior: noFx() ? "auto" : "smooth" });
      c.classList.remove("srch-flash"); void c.offsetWidth; c.classList.add("srch-flash");
      setTimeout(() => c.classList.remove("srch-flash"), 1800);
    }, 60);
  }
  // The messages in your chats, asked for once a minute at most (only once you type, and never marking anything read).
  let srchMsgAsk = 0;
  async function srchMsgsLoad() {
    if (!sbOk() || simpleOn() || (srchMsgs && Date.now() - srchMsgs.at < 60e3) || Date.now() - srchMsgAsk < 5e3) return;
    srchMsgAsk = Date.now();
    const r = await mapi("msearch");
    if (!r || r.error || !Array.isArray(r.msgs)) return;
    srchMsgs = { at: Date.now(), list: r.msgs, people: r.people || {} };
    if (srch) { srch.items = null; srchRun(); }
  }
  // Text with <mark> around the matched parts.
  function srchMark(text, marks) {
    const s0 = String(text || "");
    let out = "", at = 0;
    (marks || []).slice().sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a < at) return; out += esc(s0.slice(at, a)) + "<mark>" + esc(s0.slice(a, b)) + "</mark>"; at = b; });
    return out + esc(s0.slice(at));
  }
  function srchRow(r, i) {
    const it = r.it, f = it.fields;
    const show = (k) => {
      const x = f[k]; if (!x || !x.t) return "";
      if (!x.snip) return srchMark(x.t, r.marks[k]);
      const sn = T.searchSnippet(x.t, r.marks[k], 90);
      return (x.pre ? `<em>${esc(x.pre)}</em> ` : "") + srchMark(sn.text, sn.marks);
    };
    // A match in longer text (notes, a label inside a card, what a rule says) shows that part on its own line.
    const k = f.findIndex((x, j) => j >= 2 && x.snip && r.marks[j].length);
    const line = show(1), more = k > 0 ? show(k) : "";
    return `<button type="button" class="srch-row${i === srch.sel ? " on" : ""}" data-sr="${i}" data-k="${it.kind}" id="srchO${i}" role="option" aria-selected="${i === srch.sel}">${it.icon || ""}<span class="srch-tx"><b>${srchMark(f[0].t, r.marks[0])}</b>${line ? `<small>${line}</small>` : ""}${more ? `<small class="srch-snip">${more}</small>` : ""}</span>${it.side ? `<span class="srch-side">${esc(it.side)}</span>` : ""}</button>`;
  }
  function srchRecentHtml() {
    const r = (Array.isArray(U.searchRecent) ? U.searchRecent : []).filter((x) => typeof x === "string" && x);
    if (!r.length) return '<p class="muted small srch-hint">Find bills, messages, events, jars, Borrowed Funds and settings. Try a name, a person, or an amount like $80.</p>';
    return `<div class="srch-h"><span>Recent</span><button type="button" class="link-btn" data-sclear="1">Clear</button></div>${r.map((q) => `<button type="button" class="srch-recent" data-sq="${esc(q)}">${ico("history", "mi-ic")}<span>${esc(q)}</span></button>`).join("")}`;
  }
  function srchRun() {
    const st = srch, list = $("srchList"); if (!st || !list) return;
    const q = st.q.trim();
    $("srchX").classList.toggle("hidden", !st.q);
    qsa("[data-schip]", $("srchChips")).forEach((b) => { const on = b.dataset.schip === st.kind; b.classList.toggle("active", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    if (!q) { st.res = []; st.sel = -1; list.innerHTML = srchRecentHtml(); $("srchIn").removeAttribute("aria-activedescendant"); return; }
    if (q.length >= 2 && sbOk() && (!srchMsgs || Date.now() - srchMsgs.at > 60e3)) srchMsgsLoad();
    const items = st.items || (st.items = srchItems());
    const pool = st.kind === "all" ? items : items.filter((x) => x.chip === st.kind);
    // A message shows when its words match (not just the chat's name: that's the person's own result).
    let res = T.searchRank(q, pool, 400).filter((r) => r.it.kind !== "msg" || r.marks[1].length);
    const more = {};
    if (st.kind === "all") {
      const n = {};
      res = res.filter((r) => {
        const k = r.it.kind; n[k] = (n[k] || 0) + 1;
        if (n[k] <= (SRCH_CAP[k] || 8)) return true;
        if (r.it.chip) more[r.it.chip] = (more[r.it.chip] || 0) + 1;
        return false;
      });
    }
    st.res = res.slice(0, 50);
    st.sel = st.res.length ? 0 : -1;
    const chipName = (k) => (SRCH_CHIPS.find((c) => c[0] === k) || ["", ""])[1];
    const moreHtml = Object.keys(more).map((k) => `<button type="button" class="link-btn srch-more" data-schip="${k}">${more[k]} more in ${esc(chipName(k))}</button>`).join("");
    const empty = st.res.length ? "" : `<p class="muted srch-none">Nothing matches “${esc(q)}”${st.kind !== "all" ? ` in ${esc(chipName(st.kind))}. <button type="button" class="link-btn" data-schip="all">Search everything</button>` : "."}</p>`;
    const askRow = `<button type="button" class="srch-row srch-ask" data-sask="1">${drawnTile("bot", "#7c3aed", "nt")}<span class="srch-tx"><b>Ask ${esc(botName())}</b><small>“${esc(q)}”</small></span></button>`;
    list.innerHTML = empty + st.res.map(srchRow).join("") + (moreHtml ? `<div class="srch-mores">${moreHtml}</div>` : "") + askRow;
    if (st.sel >= 0) $("srchIn").setAttribute("aria-activedescendant", "srchO" + st.sel); else $("srchIn").removeAttribute("aria-activedescendant");
  }
  function srchRemember(q) {
    q = String(q || "").trim().slice(0, 60);
    if (q.length < 2) return;
    U.searchRecent = [q].concat((Array.isArray(U.searchRecent) ? U.searchRecent : []).filter((x) => typeof x === "string" && x.toLowerCase() !== q.toLowerCase())).slice(0, 8);
    save();
  }
  function srchGo(r) {
    if (!srch || !r) return;
    srchRemember(srch.q);
    const fn = r.it.open;
    closeModal();
    try { fn(); } catch (_) { toast("That isn't there anymore."); }
  }
  function srchAsk() {
    const q = srch ? srch.q.trim() : "";
    if (!q) return;
    srchRemember(q);
    closeModal(); openChat(); ask(q);
  }
  function openSearch() {
    if (modal) { if (srch) { const i = $("srchIn"); if (i) i.focus(); } return; }
    if (sheet) return;
    if (msgOpen()) closeMessages();
    if (chatOpen()) closeChat();
    srch = { q: "", kind: "all", items: null, res: [], sel: -1, timer: 0 };
    openModal("Search", `<div class="srch">
      <div class="srch-box">${ico("search", "srch-ic")}<input id="srchIn" type="search" placeholder="Search bills, messages, events…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="80" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="srchList" aria-autocomplete="list" /><button type="button" class="srch-x hidden" id="srchX" aria-label="Clear the search">×</button></div>
      <div class="srch-chips" id="srchChips" role="tablist" aria-label="What to search">${SRCH_CHIPS.filter((c) => c[0] !== "jar" || savingsOn()).map(([k, l]) => `<button type="button" role="tab" data-schip="${k}" aria-selected="${k === "all"}"${k === "all" ? ' class="active"' : ""}>${esc(l)}</button>`).join("")}</div>
      <div class="srch-list" id="srchList" role="listbox" aria-label="Results"></div>
    </div>`, [], () => { srch = null; $("modalWrap").classList.remove("srch-mode"); });
    $("modalWrap").classList.add("srch-mode");
    const inp = $("srchIn"), list = $("srchList");
    inp.addEventListener("input", () => {
      if (!srch) return;
      srch.q = inp.value;
      clearTimeout(srch.timer);
      srch.timer = setTimeout(srchRun, 70);
    });
    inp.addEventListener("keydown", (e) => {
      if (!srch) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!srch.res.length) return;
        e.preventDefault();
        srch.sel = (srch.sel + (e.key === "ArrowDown" ? 1 : -1) + srch.res.length) % srch.res.length;
        qsa(".srch-row[data-sr]", list).forEach((b) => { const on = +b.dataset.sr === srch.sel; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); if (on) b.scrollIntoView({ block: "nearest" }); });
        inp.setAttribute("aria-activedescendant", "srchO" + srch.sel);
      } else if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(srch.timer);
        if (srch.q.trim() && !srch.res.length) srchRun();
        if (srch.res[srch.sel]) srchGo(srch.res[srch.sel]); else if (srch.q.trim()) srchAsk();
      }
    });
    $("srchX").addEventListener("click", () => { if (!srch) return; inp.value = ""; srch.q = ""; srchRun(); inp.focus(); });
    $("srchChips").addEventListener("click", (e) => {
      const b = e.target.closest("[data-schip]"); if (!b || !srch) return;
      srch.kind = b.dataset.schip; srchRun();
    });
    list.addEventListener("click", (e) => {
      if (!srch) return;
      const r = e.target.closest("[data-sr]"); if (r) { srchGo(srch.res[+r.dataset.sr]); return; }
      const q = e.target.closest("[data-sq]"); if (q) { inp.value = q.dataset.sq; srch.q = inp.value; srchRun(); inp.focus(); return; }
      if (e.target.closest("[data-sclear]")) { U.searchRecent = []; save(); srchRun(); inp.focus(); return; }
      const c = e.target.closest("[data-schip]"); if (c) { srch.kind = c.dataset.schip; srchRun(); return; }
      if (e.target.closest("[data-sask]")) srchAsk();
    });
    srchRun();
    inp.focus();
    setTimeout(() => { if (srch && document.activeElement !== inp) inp.focus(); }, 30);
  }

  /* ---------- scrolling: a small header shows once the big one is gone, and the helper's button steps aside ---------- */
  function wireScroll() {
    const bar = document.createElement("div");
    bar.className = "mini-bar"; bar.id = "miniBar"; bar.setAttribute("aria-hidden", "true");
    const ic = (id) => { const svg = qs(".top-ic", $(id)); return svg ? svg.outerHTML : ""; };
    bar.innerHTML = `<button type="button" class="mini-title" data-mini="top" tabindex="-1" aria-label="Back to the top"><span id="miniTitle">${esc($("hdrTitle").textContent)}</span></button>
      <div class="mini-acts"><button type="button" class="icon-btn" data-mini="searchBtn" tabindex="-1">${ic("searchBtn")}</button><button type="button" class="icon-btn msg-btn" data-mini="inboxBtn" tabindex="-1">${ic("inboxBtn")}<span class="msg-badge hidden"></span></button></div>`;
    document.body.appendChild(bar);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-mini]"); if (!b) return;
      if (b.dataset.mini === "top") { window.scrollTo({ top: 0, behavior: noFx() ? "auto" : "smooth" }); return; }
      const src = $(b.dataset.mini); if (src) src.click();
    });
    // The Inbox button copies its number from the big header.
    const sync = () => qsa("[data-mini]", bar).forEach((b) => {
      const src = $(b.dataset.mini); if (!src) return;
      b.classList.toggle("hidden", src.classList.contains("hidden"));
      b.setAttribute("aria-label", src.getAttribute("aria-label") || "");
      const sb = qs(".msg-badge", src), mb = qs(".msg-badge", b);
      if (sb && mb) { mb.textContent = sb.textContent; mb.classList.toggle("hidden", sb.classList.contains("hidden")); }
    });
    ["inboxBtn"].forEach((id) => { if ($(id) && window.MutationObserver) new MutationObserver(sync).observe($(id), { subtree: true, childList: true, characterData: true, attributes: true }); });
    sync();
    let shown = false, lastY = window.scrollY, ticking = false, hdrK = "";
    const hdr = qs(".topbar");
    const onScroll = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY), body = document.body, k = Math.min(1, y / 110).toFixed(3);
      // Only the header uses it: set on the body, it restyled the whole page on every frame of a scroll.
      if (hdr && k !== hdrK) { hdrK = k; hdr.style.setProperty("--hdr-k", k); }
      const on = y > 76 && !body.classList.contains("gate-mode");
      if (on !== shown) {
        shown = on; bar.classList.toggle("on", on); bar.setAttribute("aria-hidden", String(!on));
        qsa("button", bar).forEach((b) => { b.tabIndex = on ? 0 : -1; });
      }
      // "Hide while scrolling": away while you scroll down, back when you scroll up, at the top or at the bottom.
      if (L.fab.show === "scroll" && !simpleOn()) {
        const dy = y - lastY, end = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
        if (y < 80 || end || dy < -6) body.classList.remove("fab-away");
        else if (dy > 6 && !$("askFab").classList.contains("dragging")) { body.classList.add("fab-away"); }
      }
      if (Math.abs(y - lastY) > 6 || y < 80) lastY = y;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener("resize", () => placeTabPill(true));
    onScroll();
  }
  // iOS 26 can leave the screen offset from the page after the keyboard closes (visualViewport.offsetTop stays
  // above 0, and Apple hasn't fixed it yet), which draws the tab bar, Timely's button and the small header
  // partway up the screen. When no text box is in use, move what's pinned to the screen's edges back by that
  // offset. Normally the offset is 0 and this changes nothing; while typing, the phone's own handling stays.
  let pinShift = 0;
  function fixPinnedBars() {
    const vv = window.visualViewport;
    if (!vv) return;
    const SEL = ".tabbar, #askFab, .t-bubble, .toast, .mini-bar, .admin-bar, .admin-frame, .sheet-wrap, .chat-pop, .pin-wrap, .gate";
    const typing = () => {
      const a = document.activeElement;
      return !!a && (a.isContentEditable || a.tagName === "TEXTAREA" || a.tagName === "SELECT" || (a.tagName === "INPUT" && !/^(checkbox|radio|range|button|submit|reset|color|file|image)$/i.test(a.type)));
    };
    let raf = 0, holdTo = 0;
    const apply = () => {
      raf = 0;
      if (Date.now() < holdTo) return;
      // Only a screen pushed down is the bug (the bounce at the top of a page can read below 0).
      const y = typing() || Math.abs(vv.scale - 1) > 0.01 ? 0 : Math.round(vv.offsetTop), v = y >= 2 ? y : 0;
      if (!v && !pinShift) return;
      pinShift = v;
      qsa(SEL).forEach((el) => {
        // Timely's button while it's dragged follows the finger, so it's left alone until he's dropped.
        const want = v && !el.classList.contains("dragging") ? `0px ${v}px` : "";
        if (el.style.translate !== want) el.style.translate = want;
      });
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(apply); };
    vv.addEventListener("resize", soon);
    vv.addEventListener("scroll", soon);
    window.addEventListener("scroll", soon, { passive: true });
    document.addEventListener("click", soon, true); // a tap can open a window that needs lining up too
    document.addEventListener("focusin", () => { holdTo = 0; soon(); });
    document.addEventListener("focusout", () => { holdTo = Date.now() + 450; setTimeout(soon, 500); }); // let the keyboard finish closing
    document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(soon, 250); });
    window.addEventListener("pageshow", () => setTimeout(soon, 250));
    soon();
  }
  // Put the speech bubble next to Timely, wherever he is.
  // Timely's heads-up sits in the page under the balances, so it never covers anything.
  function placeBubble() {
    const ic = $("tBubbleIc"); if (ic && !ic.firstChild) ic.innerHTML = timely("");
  }


  /* ---------- messages between people (through Timely's server) ---------- */
  // Each person has a permanent ID like #K7Q2MX and an optional username (not case sensitive).
  // Each chat keeps its last 12 messages plus up to 3 pinned ones.
  let msgPeople = [], msgView = "list", msgWith = null, msgSel = null, msgSig = "", msgTimer = null, msgBusy = false, msgBill = null, msgPick = null;
  const msgName = (u) => (u ? (u.username ? u.username : u.id === "gone" ? "Someone who left" : "#" + u.id) : "");
  // A chat is "#ID" (one person) or "g:ID" (a group). msgWith is the person, or the group with g: true.
  const msgKey = (w) => (w ? (w.g ? "g:" + w.id : "#" + w.id) : "");
  const msgQuery = (key) => (String(key).startsWith("g:") ? { group: String(key).slice(2) } : { with: key });
  let pane = "timely";
  function msgOpen() { return chatOpen() && pane === "msgs"; }
  // Timely's window has three tabs: Ask Timely, Messages and Notifications.
  // The window's title follows its tab: "Ask Timely", "Messages" or "Notifications".
  function paneHead(nm) {
    const on = (id) => !!$(id) && $(id).classList.contains("on");
    return on("tabMsgs") ? "Messages" : on("tabNotes") ? "Notifications" : `Ask ${nm || botName()}`;
  }
  function showPane(p) {
    if (simpleOn() && p !== "timely") p = "timely";
    pane = p;
    if ((p === "msgs" || p === "notes") && U.inboxLast !== p) { U.inboxLast = p; write(KEY_U, U); } // the Inbox button opens on it next time
    $("tabTimely").classList.toggle("on", p === "timely"); $("tabTimely").setAttribute("aria-selected", String(p === "timely"));
    $("tabMsgs").classList.toggle("on", p === "msgs"); $("tabMsgs").setAttribute("aria-selected", String(p === "msgs"));
    $("tabNotes").classList.toggle("on", p === "notes"); $("tabNotes").setAttribute("aria-selected", String(p === "notes"));
    $("paneTimely").classList.toggle("hidden", p !== "timely");
    $("paneMsgs").classList.toggle("hidden", p !== "msgs");
    $("paneNotes").classList.toggle("hidden", p !== "notes");
    $("timelyLinks").classList.toggle("hidden", p !== "timely");
    if ($("askTitleText")) $("askTitleText").textContent = paneHead();
    if (p === "timely") renderChat();
    if (p === "notes") { notesDue(); notesWas = { read: NB.read || 0, loc: new Set(NB.loc.filter((x) => !x.read).map((x) => x.id)) }; notesRender(); notesSeen(); notesFetch().then(() => { if (pane === "notes") { notesRender(); notesSeen(); } }); }
  }
  async function mapi(path, extra) {
    if (!SERVER) return { error: "Messaging isn't set up." };
    const d = deviceKey();
    try {
      const r = await fetch(`${SERVER}/m/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ device: d.id, secret: d.secret, dv: devHint() }, extra || {})) });
      return await r.json();
    } catch (_) { return { error: "Can't reach the server. Check your connection." }; }
  }
  // What the sign-in history shows about this phone: the model (Android Chrome tells it) and if it's the home-screen app.
  let modelAsked = false;
  function devHint() {
    if (!modelAsked && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues && !U.devModel) {
      modelAsked = true;
      navigator.userAgentData.getHighEntropyValues(["model"]).then((v) => { if (v && v.model) { U.devModel = String(v.model).slice(0, 40); write(KEY_U, U); } }).catch(() => {});
    }
    return Object.assign({ app: isInstalled() }, U.devModel ? { model: U.devModel } : {});
  }
  // Admin calls. Every one needs the panel unlocked with the 4-digit PIN; when it isn't, the PIN pad opens and the call runs again.
  const PIN_WINDOW = 15 * 60e3;
  let admUntil = 0;
  async function aapi(path, extra, again) {
    const d = deviceKey();
    let r;
    try {
      const res = await fetch(`${SERVER}/a/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ device: d.id, secret: d.secret, dv: devHint() }, extra || {})) });
      r = await res.json();
    } catch (_) { return { error: "Can't reach the server. Check your connection." }; }
    if (r && r.needPin) {
      admUntil = 0; admLockPaint();
      if (again) return r;
      const okPin = await pinPad(r.needPin === "setup" ? "setup" : "unlock");
      return okPin ? aapi(path, extra, true) : { error: "The admin panel is locked.", locked: true };
    }
    if (r && !r.error) { admUntil = Date.now() + PIN_WINDOW; }
    return r;
  }
  async function pinApi(extra) {
    const d = deviceKey();
    try {
      const res = await fetch(`${SERVER}/a/pin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ device: d.id, secret: d.secret, dv: devHint() }, extra)) });
      return await res.json();
    } catch (_) { return { error: "Can't reach the server. Check your connection." }; }
  }
  // The PIN pad: 4 dots and big number keys. It sits above any open window, so a form you were filling in stays put.
  // mode: "unlock", "setup" (first time; can't be skipped) or "change".
  let pinBusy = null;
  function pinPad(mode, required) {
    if (pinBusy) return pinBusy;
    pinBusy = new Promise((done) => {
      const el = document.createElement("div");
      el.className = "pin-wrap"; el.id = "pinPad";
      el.innerHTML = `<div class="pin-box" role="dialog" aria-modal="true" aria-labelledby="pinTitle">
        <div class="pin-top">${timely("t-float")}<div><b id="pinTitle"></b><p class="muted small" id="pinSub"></p></div></div>
        <div class="pin-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <p class="pin-err" id="pinErr" role="alert"></p>
        <div class="pin-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join("")}
          <button type="button" class="pin-cancel" data-k="x">${required ? "" : "Cancel"}</button><button type="button" data-k="0">0</button><button type="button" data-k="b" aria-label="Delete">⌫</button></div></div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add("on"));
      const steps = mode === "change" ? ["old", "new", "again"] : mode === "setup" ? ["new", "again"] : ["unlock"];
      const SAY = {
        unlock: ["Enter your admin PIN", "It unlocks the admin panel for 15 minutes."],
        old: ["Enter your current PIN", "Then pick a new one."],
        new: [mode === "setup" ? "Create your admin PIN" : "Pick a new PIN", "4 digits that only you know. Every admin action needs it. Not 1111 or 1234."],
        again: ["Enter it again", "To make sure it's right."],
      };
      let step = 0, val = "", old = "", first = "", wait = false;
      const paint = () => {
        $("pinTitle").textContent = SAY[steps[step]][0]; $("pinSub").textContent = SAY[steps[step]][1];
        el.querySelectorAll(".pin-dots i").forEach((d, i) => d.classList.toggle("on", i < val.length));
      };
      const fail = (msg) => {
        $("pinErr").textContent = msg; val = "";
        const box = el.querySelector(".pin-dots"); box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        buzz(120);
        paint();
      };
      const finish = (ok) => {
        document.removeEventListener("keydown", onKey, true);
        el.classList.remove("on"); setTimeout(() => el.remove(), 200);
        pinBusy = null; done(ok);
      };
      const submit = async () => {
        const st = steps[step];
        if (st === "old") { old = val; val = ""; step++; $("pinErr").textContent = ""; paint(); return; }
        if (st === "new") { first = val; val = ""; step++; $("pinErr").textContent = ""; paint(); return; }
        wait = true;
        const r = st === "again"
          ? (val !== first ? { error: "Those didn't match. Try again." } : await pinApi({ op: "set", pin: val, old }))
          : await pinApi({ op: "unlock", pin: val });
        wait = false;
        if (r.error) {
          if (st === "again") { step = mode === "change" && /PIN isn't right|wrong/i.test(r.error) ? 0 : steps.indexOf("new"); first = ""; }
          if (mode === "change" && /isn't right/.test(r.error)) { step = 0; old = ""; }
          fail(r.error); return;
        }
        admUntil = r.until || Date.now() + PIN_WINDOW; U.pinSet = true; write(KEY_U, U);
        el.querySelector(".pin-dots").classList.add("good");
        buzz(30);
        setTimeout(() => finish(true), 260);
        if (st === "again") toast(mode === "change" ? "PIN changed. 🔐" : "PIN saved. Every admin action needs it now. 🔐");
        admLockPaint();
      };
      const press = (k) => {
        if (wait) return;
        if (k === "x") { if (!required) finish(false); return; }
        if (k === "b") { val = val.slice(0, -1); paint(); return; }
        if (val.length >= 4) return;
        val += k; $("pinErr").textContent = ""; paint();
        if (val.length === 4) setTimeout(submit, 120);
      };
      const onKey = (e) => {
        if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); e.stopPropagation(); }
        else if (e.key === "Backspace") { press("b"); e.preventDefault(); e.stopPropagation(); }
        else if (e.key === "Escape") { press("x"); e.preventDefault(); e.stopPropagation(); }
      };
      document.addEventListener("keydown", onKey, true);
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) press(b.dataset.k); });
      paint();
    });
    return pinBusy;
  }

  /* ---------- your ID and your data on the server ---------- */
  // Every phone gets an ID the first time it opens the site. Settings, days and bills are saved under it, and each
  // time the page loads it checks the server's copy and matches it (another phone or the Admin may have changed it).
  const hashStr = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ":" + str.length; };
  const dataPack = () => ({ S, DAYS });
  let dataTimer = null, dataBusy = false, dataReady = false;
  const GONE_MSG = "You're signed out on this device: it was signed out from your other device, replaced by a new sign-in, or the account was removed.";
  // Checks this phone's account (never makes one: that's "Create account" on the Welcome screen).
  async function ensureId() {
    if (!SERVER) return null;
    const r = await mapi("me", { create: false });
    if (r.error) {
      if (r.status === 404 && U.msgMe) { delete U.msgMe; U.msgPeek = null; syncForget(); U.isAdmin = false; U.pkHere = false; acctDevs = null; write(KEY_U, U); return { gone: true }; }
      return null;
    }
    const moved = U.msgMe && r.me.id !== U.msgMe.id;
    U.msgMe = r.me; U.isAdmin = !!r.admin; U.pinSet = r.pinSet !== false; delete U.idFull;
    if (r.simple !== undefined && !!r.simple !== !!U.simple) simpleApply(!!r.simple);
    U.msgPk = r.passkeys || 0; U.hasCode = r.hasCode !== false; if (!U.msgPk) U.pkHere = false;
    moreAdminPaint();
    syncName();
    if (U.tab === "more" && U.sub === "setup") renderAcctCard();
    if (U.tab === "more" && U.sub === "admin") renderAdminPanel();
    if (moved) { syncForget(); toast(`Your old ID was signed in on another phone, so this phone is #${r.me.id} now.`); }
    write(KEY_U, U);
    return r;
  }
  // What the server had the last time this device matched it: used to combine changes made on two devices.
  const KEY_BASE = "timebank-sync-base";
  function syncForget() { U.dataSync = null; try { localStorage.removeItem(KEY_BASE); } catch (_) { /* storage blocked */ } }
  function applyData(d, updated) {
    S = T.withDefaults(d.S || {}); DAYS = d.DAYS || {}; histShadow = null;
    U.dataSync = { updated, sig: hashStr(JSON.stringify(dataPack())) };
    const base = T.syncBase(dataPack(), updated), kept = keepShownOnce(d.S); // kept: sent back to the server below
    write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U); write(KEY_BASE, base);
    refreshAll();
    if (kept) queueData();
    if (msgOpen() && msgView === "list") msgShowList();
  }
  function keepLocal() { write("timebank-backup-local", { at: Date.now(), S, DAYS }); }
  // Both this device and the server copy changed: keep both sides' changes, then save the result.
  // false when there's nothing to combine from (the first sync on this version), so the server copy is loaded instead.
  async function dataMerge(remote, updated, depth) {
    const base = read(KEY_BASE);
    if (!base || !base.s || depth > 1) return false;
    const mine = dataPack(), m = T.mergePack(mine, { S: T.withDefaults((remote && remote.S) || {}), DAYS: (remote && remote.DAYS) || {} }, base);
    keepLocal();
    applyData(remote, updated); // the server copy is the new starting point...
    if (T.hashOf({ S: T.withDefaults(m.S), DAYS: m.DAYS }) === T.hashOf(dataPack())) return true;
    S = T.withDefaults(m.S); DAYS = m.DAYS; histShadow = null; // ...with this device's changes on top
    write(KEY_S, S); write(KEY_D, DAYS);
    refreshAll();
    await dataPush(depth + 1);
    return true;
  }
  async function dataPush(depth) {
    depth = depth || 0;
    const pack = dataPack(), text = JSON.stringify(pack);
    const r = await mapi("push", { data: pack, base: (U.dataSync || {}).updated || 0 });
    if (r.ok) { U.dataSync = { updated: r.updated, sig: hashStr(text) }; write(KEY_U, U); write(KEY_BASE, T.syncBase(pack, r.updated)); return; }
    if (r.conflict && r.data) {
      const admin = r.by && U.msgMe && r.by !== U.msgMe.id;
      if (await dataMerge(r.data, r.updated, depth)) { if (!depth) toast(admin ? "The Admin changed your data too, so I combined their changes with yours." : "Your other device changed your data too, so I combined both."); return; }
      keepLocal();
      applyData(r.data, r.updated);
      toast(admin ? "The Admin changed your data, so I loaded their version." : "Your data changed on another device, so I loaded the newest copy.");
    }
  }
  async function dataPull() {
    if (!U.msgMe || dataBusy || U.adminAs) return;
    dataBusy = true;
    try {
      const r = await mapi("pull");
      if (r.error) { if (r.status === 404) { const m = await ensureId(); if (m && m.gone) { dataBusy = false; toast(GONE_MSG); welcome(() => {}); } else if (m) { dataBusy = false; return dataPull(); } } return; }
      const ds = U.dataSync, local = hashStr(JSON.stringify(dataPack()));
      dataReady = true;
      if (!r.data) { await dataPush(); return; }
      if (ds && r.updated === ds.updated) {
        if (local !== ds.sig) await dataPush();
        else if (!read(KEY_BASE)) write(KEY_BASE, T.syncBase(dataPack(), ds.updated));
        return;
      }
      // The server's copy is newer: it was changed on another device or by the Admin.
      if (ds && local !== ds.sig) {
        if (await dataMerge(r.data, r.updated, 0)) { toast(r.by && r.by !== U.msgMe.id ? "The Admin updated your data, so I combined it with your changes here." : "Combined your changes here with the ones from your other device."); return; }
        keepLocal();
      }
      applyData(r.data, r.updated);
      if (ds) toast(r.by && r.by !== U.msgMe.id ? "The Admin updated your data." : "Loaded your newest data.");
    } finally { dataBusy = false; }
  }
  function queueData() {
    if (U.adminAs) { clearTimeout(admTimer); admTimer = setTimeout(adminSave, 800); return; }
    if (!SERVER || !U.msgMe || !dataReady) return;
    clearTimeout(dataTimer);
    dataTimer = setTimeout(async () => {
      if (dataBusy) { queueData(); return; }
      if (U.dataSync && hashStr(JSON.stringify(dataPack())) === U.dataSync.sig) return;
      dataBusy = true;
      try { await dataPush(); } finally { dataBusy = false; }
    }, 500);
  }
  // After the access code: people with an account carry on; everyone else picks Create account or Log in.
  let acctWired = false;
  async function startAccount(then) {
    if (!SERVER) { then(); return; }
    if (!U.msgMe) { welcome(then); return; }
    then();
    const r = await ensureId();
    if (r && r.gone) { closeModal(); toast(GONE_MSG); welcome(() => {}); return; }
    if (r) await accountReady();
  }
  async function accountReady() {
    await dataPull();
    msgLoadList(); msgSchedule(); sbSync(0); beat = null; beatSchedule(1500);
    if (canPush() && canNotify() && Notification.permission === "granted" && S.notify && !U.push) pushOn();
    if (!acctWired) {
      acctWired = true;
      document.addEventListener("visibilitychange", () => { if (document.hidden && admTimer) adminSave(); if (document.hidden) { if (dataTimer) { clearTimeout(dataTimer); dataTimer = null; if (!dataBusy) dataPush(); } } else { dataPull(); queueSync(); } });
    }
    probFlush();
    queueSync(); // heads-ups for the next 2 weeks and the notification settings, once per open
    if (U.isAdmin && U.pinSet === false) setTimeout(adminPinSetup, 900);
    else if (!simpleOn()) { setTimeout(notifPrompt, 1500); setTimeout(() => offerPasskey(), 9000); }
  }
  // Admins have to make a PIN: it opens the first time they come back, and can't be skipped.
  async function adminPinSetup() {
    if (!U.isAdmin || U.pinSet !== false || pinBusy) return;
    if (modal) { setTimeout(adminPinSetup, 1500); return; }
    await pinPad("setup", true);
  }
  const welcomeBot = (say) => `<div class="wiz-bot">${timely("t-float t-wave")}<div class="msg bot">${say}</div></div>`;
  function welcome(then) {
    openModal("Welcome to Timely", welcomeBot("Hi! I'm <b>Timely</b>. 👋 Got an <b>invite code</b> from the Admin? Enter it to make your account. Already have one? Log in.") +
      `<p class="muted small">Your account backs up your data on the site's server, so you can open it on other phones and message people. The Admin can see it.</p>`,
      [{ label: "Enter invite code", act: () => welcomeCreate(then) }, { label: "Log in", cls: "ghost", act: () => welcomeLogin(then) }], null, true);
  }
  function welcomeFail(then, msg, retry) {
    openModal("Welcome to Timely", welcomeBot(esc(msg)) + `<p class="muted small">You can still use Timely without an account: your data stays on this device until you have one.</p>`,
      [{ label: "Try again", act: retry }, { label: "Continue without an account", cls: "ghost", act: () => { closeModal(); then(); } }], null, true);
  }
  // 12.17: the invite code comes first. An invite in Simple mode then asks only for a name (that can be skipped) and
  // signs you in: no username, setup, tips or prompts. The usual invite asks for your name (your username) as before.
  function welcomeCreate(then, inv0) {
    if (!inv0) {
      openModal("Create account", welcomeBot("Enter the invite code the Admin gave you.") +
        `<label class="field"><span>Invite code</span><input id="wcInv" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" /></label>
        <p class="wiz-err hidden" id="wcErr"></p>`,
        [{ label: "Next", act: async () => {
          const inv = $("wcInv").value.trim();
          if (!inv) { $("wcErr").textContent = "Enter your invite code. Ask the Admin for one."; $("wcErr").classList.remove("hidden"); $("wcInv").focus(); return; }
          const r = await mapi("me", { create: true, invite: inv, peek: true });
          if (r.error) {
            if (r.status === 503 || !r.status) { welcomeFail(then, r.error, () => welcomeCreate(then)); return; }
            $("wcErr").textContent = r.error; $("wcErr").classList.remove("hidden"); return;
          }
          if (r.me) { welcomeMade(then, r); return; } // a server from before this step made the account already
          if (r.invite && r.invite.mode === "simple") welcomeSimple(then, inv); else welcomeCreate(then, inv);
        } }, { label: "Back", cls: "ghost", act: () => welcome(then) }], null, true);
      setTimeout(() => { const i = $("wcInv"); if (i) i.focus(); }, 60);
      return;
    }
    openModal("Create account", welcomeBot("Now, what should I call you? That's your username too: people can message you by it.") +
      `<input id="wcInv" type="hidden" value="${esc(inv0)}" />
      <label class="field"><span>Your name (your username)</span><input id="wcUser" type="text" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="like sam_22" /></label>
      <p class="muted small">3–20 letters, numbers, _ . or -. Not case sensitive. You can change it later.</p><p class="wiz-err hidden" id="wcErr"></p>`,
      [{ label: "Create account", act: async () => {
        const v = $("wcUser").value.trim().replace(/^@/, ""), inv = $("wcInv").value.trim();
        if (!inv) { $("wcErr").textContent = "Enter your invite code. Ask the Admin for one."; $("wcErr").classList.remove("hidden"); $("wcInv").focus(); return; }
        if (!v) { $("wcErr").textContent = "Enter your name. It's your username too, so 3–20 letters or numbers, no spaces."; $("wcErr").classList.remove("hidden"); $("wcUser").focus(); return; }
        const r = await mapi("me", Object.assign({ create: true, invite: inv }, v ? { username: v } : {}));
        if (r.error) {
          if (r.status === 503 || !r.status) { welcomeFail(then, r.error, () => welcomeCreate(then, inv)); return; }
          $("wcErr").textContent = r.error; $("wcErr").classList.remove("hidden"); return;
        }
        welcomeMade(then, r);
      } }, { label: "Back", cls: "ghost", act: () => welcomeCreate(then) }], null, true);
  }
  async function welcomeMade(then, r) {
    U.msgMe = r.me; U.isAdmin = !!r.admin; syncForget(); write(KEY_U, U); syncName();
    const c = await mapi("code");
    openModal("Your account is ready", welcomeBot(`🎉 You're <b>#${esc(r.me.id)}</b>${r.me.username ? ` (@${esc(r.me.username)})` : ""}.`) +
      `<div class="signin-box"><div><span class="muted">User ID</span><b>#${esc(r.me.id)}</b></div>${c.code ? `<div><span class="muted">Sign-in code</span><b>${esc(c.code)}</b></div>` : ""}</div>
      <p class="muted small">Save these! To log in on another device you'll need your ${r.me.username ? "username" : "User ID"} and this sign-in code. Keep the code private. You can make a new one anytime in Settings → Account.</p>`,
      [{ label: "Copy", cls: "ghost", act: () => copyText(`Timely\\nUser ID #${r.me.id}${c.code ? `\\nSign-in code ${c.code}` : ""}`, "Copied. Keep it somewhere safe.") },
        { label: "Continue", act: () => { closeModal(); dataReady = false; U.hasCode = !!c.code; write(KEY_U, U); accountReady(); then(); setTimeout(() => offerPasskey(), 2500); } }], null, true);
  }
  // A Simple mode invite: a name if they want, then straight in.
  function welcomeSimple(then, inv) {
    openModal("Welcome", welcomeBot("What should I call you? You can skip this.") +
      `<label class="field big-field"><span>Your name</span><input id="wsName" type="text" maxlength="30" autocomplete="given-name" /></label><p class="wiz-err hidden" id="wsErr"></p>`,
      [{ label: "Done", act: async () => {
        const nm = $("wsName").value.trim();
        const r = await mapi("me", { create: true, invite: inv });
        if (r.error) {
          if (r.status === 503 || !r.status) { welcomeFail(then, r.error, () => welcomeSimple(then, inv)); return; }
          $("wsErr").textContent = r.error; $("wsErr").classList.remove("hidden"); return;
        }
        U.msgMe = r.me; U.isAdmin = !!r.admin; U.simple = r.simple !== false; U.hasCode = false; syncForget();
        dataReady = false; write(KEY_U, U);
        closeModal();
        await accountReady(); // their data first (none yet), then what they picked here goes on top
        S.simple = Object.assign({}, S.simple, { text: TEXT_SIZES[r.tsize] ? r.tsize : (S.simple || {}).text || "", tabs: ["time", "bills"].indexOf(r.stabs) >= 0 ? r.stabs : "both", askedName: true });
        applyTabs();
        if (nm) S.name = nm;
        changed(); applyLook(); syncName();
        if (r.simple === false) { then(); return; }
        showTab(simpleHome()); toast(nm ? `Welcome, ${nm}!` : "Welcome!");
      } }], null, true);
    setTimeout(() => { const i = $("wsName"); if (i) i.focus(); }, 60);
  }
  function welcomeLogin(then) { loginModal({ then, back: () => welcome(then), req: true }); }

  /* ---------- signing in: username (or ID), then Face ID / fingerprint (a passkey) or the sign-in code ---------- */
  // An account can be signed in on 2 devices. Signing in on a third asks which one to sign out.
  const pkOk = () => !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create && window.isSecureContext);
  const bioName = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "Face ID" : /android/i.test(navigator.userAgent) ? "fingerprint" : "a passkey";
  function bufB64u(buf) { const b = new Uint8Array(buf); let s2 = ""; for (let i = 0; i < b.length; i++) s2 += String.fromCharCode(b[i]); return btoa(s2).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  const bioLabel = () => { const b = bioName(); return b === "a passkey" ? "Passkey" : b.charAt(0).toUpperCase() + b.slice(1); };
  const bioTurnOn = () => (bioName() === "a passkey" ? "Add a passkey" : `Turn on ${bioName()}`);
  const devIcon = (name) => (/Windows|Mac\b|Linux|Chromebook/.test(String(name)) ? "💻" : "📱");
  async function papi(step, extra) {
    const d = deviceKey();
    try {
      const r = await fetch(`${SERVER}/pk/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ device: d.id, secret: d.secret, dv: devHint() }, extra || {})) });
      return await r.json();
    } catch (_) { return { error: "Can't reach the server. Check your connection." }; }
  }
  // What to say when the phone's passkey prompt is canceled or fails.
  function pkErr(e) {
    const n = e && e.name;
    if (n === "NotAllowedError" || n === "AbortError") return `${bioName() === "a passkey" ? "The passkey" : bioLabel()} was canceled or timed out.`;
    if (n === "InvalidStateError") return "This device already has a passkey for your account.";
    if (n === "SecurityError") return "Passkeys don't work on this page.";
    if (n === "NotSupportedError") return "This device can't make a passkey.";
    return "That didn't work. Try again, or use your sign-in code.";
  }
  async function pkSignIn(who) {
    const b = await papi("begin", who ? { id: who } : {});
    if (b.error) return b;
    let cred;
    try {
      cred = await navigator.credentials.get({ publicKey: { challenge: keyBytes(b.challenge), rpId: location.hostname, userVerification: "required", timeout: 90000,
        allowCredentials: (b.allow || []).map((id) => ({ type: "public-key", id: keyBytes(id) })) } });
    } catch (e) { return { error: pkErr(e), canceled: true }; }
    if (!cred) return { error: "No passkey was picked." };
    const rs = cred.response;
    return papi("finish", { cred: { id: bufB64u(cred.rawId), clientDataJSON: bufB64u(rs.clientDataJSON), authenticatorData: bufB64u(rs.authenticatorData), signature: bufB64u(rs.signature), userHandle: rs.userHandle ? bufB64u(rs.userHandle) : undefined } });
  }
  // Make a passkey for this account on this device (Face ID / fingerprint sign-in).
  async function pkAdd() {
    const b = await mapi("pkbegin");
    if (b.error) return b;
    let cred;
    try {
      cred = await navigator.credentials.create({ publicKey: { challenge: keyBytes(b.challenge), rp: { id: location.hostname, name: "Timely" },
        user: { id: keyBytes(b.user.id), name: b.user.name, displayName: b.user.displayName },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
        excludeCredentials: (b.exclude || []).map((id) => ({ type: "public-key", id: keyBytes(id) })), attestation: "none", timeout: 90000 } });
    } catch (e) { return { error: pkErr(e), canceled: !!e && e.name === "NotAllowedError" }; }
    if (!cred) return { error: "No passkey was made." };
    const r = await mapi("pkadd", { cred: { id: bufB64u(cred.rawId), clientDataJSON: bufB64u(cred.response.clientDataJSON), attestationObject: bufB64u(cred.response.attestationObject) } });
    if (r.ok) { U.msgPk = (r.passkeys || []).length; U.pkHere = true; write(KEY_U, U); acctDevs = null; }
    return r;
  }
  // o: then (after the Welcome screen) or done (from Settings), back, req (can't be closed), title, who, code.
  function loginModal(o) {
    o = o || {};
    const pk = pkOk(), bio = bioName(), withCode = !pk || !!o.code;
    const say = pk ? `Enter your <b>username</b> (or User ID), then sign in with <b>${bio}</b>${withCode ? " or your <b>sign-in code</b>" : ""}.` : "Enter your <b>username</b> (or User ID) and your <b>sign-in code</b>.";
    openModal(o.title || "Log in", welcomeBot(say) +
      `<label class="field"><span>Username or User ID</span><input id="clId" type="text" autocapitalize="off" autocomplete="username" spellcheck="false" placeholder="like sam_22 or #ABC123" maxlength="24" value="${esc(o.who || "")}" /></label>
      ${withCode ? `<label class="field"><span>Sign-in code</span><input id="clCode" type="text" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="16" /></label>` : ""}
      <p class="muted small">${withCode ? "Your code is on your other device in <b>Settings → Account → 🔑 Sign-in code</b>. Lost it? Ask the Admin for a new one." : `No ${bio} sign-in yet, or on a new phone without it? Use your sign-in code.`}${S.setupDone ? " Logging in replaces what's on this device with your account's data." : ""}</p>
      <p class="wiz-err hidden" id="clErr"></p>`,
      [...(pk ? [{ label: `🔐 Sign in with ${bio}`, cls: withCode ? "ghost" : "", act: () => go("pk") }] : []),
        withCode ? { label: "Log in with code", act: () => go("code") } : { label: "Use a sign-in code", cls: "ghost", act: () => loginModal(Object.assign({}, o, { code: true, who: $("clId").value.trim() })) },
        { label: o.backLabel || "Back", cls: "ghost", act: () => (o.back ? o.back() : closeModal()) }], null, !!o.req);
    const err = (m) => { const e = $("clErr"); if (e) { e.textContent = m; e.classList.remove("hidden"); } };
    let busy = false;
    const go = async (how) => {
      if (busy) return;
      const who = $("clId").value.trim(), code = $("clCode") ? $("clCode").value.trim() : "";
      if (how === "code" && (!who || !code)) { err("Enter your username (or User ID) and your sign-in code."); return; }
      busy = true;
      try {
        const r = how === "code" ? await mapi("claim", { id: who, code }) : await pkSignIn(who);
        if (r.full) { devicePicker(r, (h) => (how === "code" ? mapi("claim", { id: who, code, replace: h }) : papi("finish", { ticket: r.ticket, replace: h })), o, how); return; }
        if (r.error) { if (!r.canceled || how !== "pk") err(r.error); else err(r.error + " You can use your sign-in code instead."); if (r.noPasskey && !withCode) setTimeout(() => loginModal(Object.assign({}, o, { code: true, who })), 1600); return; }
        await signedIn(r, o, how);
      } finally { busy = false; }
    };
    setTimeout(() => { const f = $("clId"); if (f && !f.value) f.focus(); else if ($("clCode")) $("clCode").focus(); }, 60);
  }
  // The account is on 2 devices already: pick one to sign out (the one used least recently is picked to start).
  function devicePicker(r, again, o, how) {
    const list = r.devices || [];
    openModal("Sign out a device?", welcomeBot(`This account is signed in on <b>${list.length} devices</b> already. Pick one to sign out, and this device takes its place.`) +
      `<div class="dev-pick">${list.map((d, i) => `<label class="dev-opt"><input type="radio" name="devPick" value="${esc(d.h)}"${i === list.length - 1 ? " checked" : ""} />
        <span class="dev-ic">${devIcon(d.name)}</span><span class="dev-main"><b>${esc(d.name)}</b><small>Last used ${esc(msgWhen(d.seen))}${d.place ? ` · near ${esc(d.place)}` : ""}</small></span></label>`).join("")}</div>
      <p class="muted small">The device you sign out goes back to a fresh start the next time it's opened. Your data stays in your account.</p><p class="wiz-err hidden" id="dpErr"></p>`,
      [{ label: "Sign it out and continue", act: async () => {
        const pick = qs('input[name="devPick"]:checked');
        if (!pick) return;
        const r2 = await again(pick.value);
        if (r2.error) { $("dpErr").textContent = r2.error; $("dpErr").classList.remove("hidden"); return; }
        await signedIn(r2, o, how);
      } }, { label: "Cancel", cls: "ghost", act: () => (o.back ? o.back() : closeModal()) }], null, !!o.req);
  }
  // Signed in: this device now uses the account's data.
  async function signedIn(r, o, how) {
    U.msgMe = r.me; syncForget(); U.isAdmin = false; U.msgUnread = 0; U.msgPeek = null; U.pkHere = how === "pk"; write(KEY_U, U);
    clearTimeout(dataTimer);
    while (dataBusy) await new Promise((ok) => setTimeout(ok, 100));
    await ensureId();
    dataReady = false;
    closeModal();
    const hi = `Logged in as ${r.me.username || "#" + r.me.id}.`;
    if (o.then) { await accountReady(); toast(hi); o.then(); }
    else {
      await dataPull(); toast(hi);
      if (o.done) o.done(); else if (msgOpen()) msgShowList();
      if (S.setupDone || simpleOn()) setTimeout(checkRequired, 250);
    }
    if (how !== "pk") setTimeout(() => offerPasskey(), 2200);
  }
  // After signing in with a code (or making an account): offer Face ID / fingerprint sign-in. Asked again after 2 weeks.
  async function offerPasskey(force) {
    if (!pkOk() || !U.msgMe || U.adminAs || (U.pkHere && !force) || (simpleOn() && !force)) return;
    if (!force && ((U.msgPk || 0) > 0 || (U.pkAskedAt && Date.now() - U.pkAskedAt < 14 * 864e5))) return;
    let can = false;
    try { can = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (_) { can = false; }
    if (!can) return;
    if (modal || pinBusy || document.body.classList.contains("gate-mode") || document.body.classList.contains("wizard-mode")) { setTimeout(() => offerPasskey(force), 4000); return; }
    U.pkAskedAt = Date.now(); write(KEY_U, U);
    const bio = bioName();
    openModal(`Sign in with ${bio}?`, welcomeBot(`Next time, sign in with <b>${bio}</b> instead of typing a code. Your face or fingerprint never leaves this device; the site only gets a key that proves it's you.`) +
      `<p class="muted small">If your phone syncs passwords (iCloud Keychain or Google), it works on your other devices too. Turn it off anytime in Settings → Account.</p><p class="wiz-err hidden" id="pkErr"></p>`,
      [{ label: bioTurnOn(), act: async () => {
        const r = await pkAdd();
        if (r.error) { if (!r.canceled) { $("pkErr").textContent = r.error; $("pkErr").classList.remove("hidden"); } return; }
        closeModal(); toast(`${bioLabel()} sign-in is on. 🔐`);
        if (U.tab === "more" && U.sub === "setup") renderAcctCard();
      } }, { label: "Not now", cls: "ghost", act: closeModal }]);
  }
  // Ask the phone for notification access: reminders and messages from others. Asked again after a week if skipped.
  function notifPrompt() {
    if (modal || !U.msgMe || U.adminAs || !S.setupDone || !canNotify() || Notification.permission !== "default") return;
    if (U.notifAskedAt && Date.now() - U.notifAskedAt < 7 * 864e5) return;
    U.notifAskedAt = Date.now(); write(KEY_U, U);
    openModal("Turn on notifications?", welcomeBot("Want me to let you know about things, even when the site is closed?") +
      `<ul class="small notif-list"><li>⏰ Your <b>reminders</b></li><li>💬 <b>Messages</b> from others</li></ul><p class="muted small">Your phone will ask you to allow it. You can turn them off anytime: just tell me “notifications off”.</p>`,
      [{ label: "Allow notifications", act: () => { closeModal(); S.notify = true; save(); const m = askNotify(); if (m) toast(m.replace(/<[^>]+>/g, "")); } }, { label: "Not now", cls: "ghost", act: closeModal }]);
  }
  /* ---------- Account (in Settings): User ID, username = your name ---------- */
  const uname = () => (U.msgMe && U.msgMe.username) || "";
  // Your username is your name in the app.
  function syncName() {
    if (U.adminAs || !uname() || S.name === uname()) return;
    S.name = uname(); changed();
  }
  async function saveUsername(v) {
    v = String(v || "").trim().replace(/^@/, "");
    if (!v) { toast("Pick a username: it's also your name in the app."); return; }
    const r = await mapi("me", { username: v });
    if (r.error) { toast(r.error); return; }
    U.msgMe = r.me; write(KEY_U, U);
    syncName();
    toast(`You're ${r.me.username} now.`);
    renderAcctCard();
    if ($("unameIn")) $("unameIn").value = r.me.username;
  }
  /* ---------- Settings: Appearance (this phone) ---------- */
  const presetOf = () => PRESETS.find((p) => p.theme === L.theme && p.accent === L.accent && p.bg === L.bg && p.cards === L.cards);
  // The colors a theme's little preview card is drawn in.
  function presetStyle(p) {
    const t = TONE[p.theme === "auto" ? "dark" : p.theme], a = p.accent === "mono" ? (p.theme === "light" ? "#1f2937" : "#e5e7eb") : ACCENTS[p.accent];
    return `style="--pbg:${t.bg};--pcard:${t.card};--pacc:${a};--ptext:${t.text}"`;
  }
  function lookSubText() {
    if (simpleOn()) return `${{ s: "Small", m: "Normal", l: "Big", xl: "Bigger" }[simpleText()] || "Big"} text · ${L.theme === "light" ? "Light" : "Dark"}`;
    const p = presetOf();
    const acc = L.accent === "custom" ? "Custom color" : ACCENT_NAMES[L.accent] || "Blue";
    return p ? `${p.name} · ${THEMES[L.theme]}` : `${THEMES[L.theme] || "Dark"} · ${acc} · ${BGS[L.bg] || "Plain"}`;
  }
  function renderLookCard() {
    const el = $("lookBody"); if (!el) return;
    if ($("lookSub")) $("lookSub").textContent = lookSubText();
    const card = $("lookCard"); if (!card || !card.open) return;
    if (simpleOn()) {
      const sz = simpleText(), dark = L.theme !== "light";
      const tb = (k, n) => `<button type="button" class="s-size${sz === k ? " on" : ""}" data-stext="${k}" aria-pressed="${sz === k}"><span style="font-size:${{ s: 15, m: 18, l: 21, xl: 25 }[k]}px">Aa</span>${n}</button>`;
      el.innerHTML = `<p class="q">Text size</p><div class="s-sizes">${tb("m", "Normal")}${tb("l", "Big")}${tb("xl", "Bigger")}</div>
        <p class="q">Light or dark</p><div class="s-sizes"><button type="button" class="s-size${dark ? "" : " on"}" data-stheme="light" aria-pressed="${!dark}">☀️ Light</button><button type="button" class="s-size${dark ? " on" : ""}" data-stheme="dark" aria-pressed="${dark}">🌙 Dark</button></div>
        <p class="muted small">You can also ask ${esc(botName())} for "bigger text" or "smaller text".</p>`;
      return;
    }
    const on = (k, v) => (L[k] === v ? ' aria-pressed="true" class="on"' : ' aria-pressed="false"');
    const pv = presetStyle;
    const pre = presetOf();
    const tones = { auto: ["#0b1220", "#f3f5f9"], dark: ["#0b1220"], dim: ["#15202b"], black: ["#000000"], light: ["#f3f5f9"] };
    el.innerHTML = `<p class="muted small look-note">${ico("phone")} Saved on this phone, so each of your devices can have its own look.</p>
      <h3 class="look-h">Ready-made themes</h3>
      <div class="preset-row">${PRESETS.map((p) => `<button type="button" class="preset${pre && pre.id === p.id ? " on" : ""}" data-preset="${p.id}" aria-pressed="${!!(pre && pre.id === p.id)}" ${pv(p)}>
        <span class="pv bg-${p.bg} cards-${p.cards}" aria-hidden="true"><i></i><i></i><b></b></span><span>${esc(p.name)}</span></button>`).join("")}</div>
      <h3 class="look-h">Theme</h3>
      <div class="opt-row">${Object.keys(THEMES).map((k) => `<button type="button" data-look="theme" data-v="${k}"${on("theme", k)}><span class="tone-dot" aria-hidden="true" style="background:${tones[k].length > 1 ? `linear-gradient(135deg, ${tones[k][0]} 50%, ${tones[k][1]} 50%)` : tones[k][0]}"></span>${THEMES[k]}</button>`).join("")}</div>
      <p class="muted small look-hint">${esc(THEME_HINT[L.theme] || "")}</p>
      <h3 class="look-h">Accent color</h3>
      <div class="swatches">${Object.keys(ACCENTS).map((k) => { const c = k === "mono" ? (toneNow() === "light" ? "#1f2937" : "#e5e7eb") : ACCENTS[k];
        return `<button type="button" class="sw${L.accent === k ? " on" : ""}" data-look="accent" data-v="${k}" aria-pressed="${L.accent === k}" aria-label="${ACCENT_NAMES[k]}" title="${ACCENT_NAMES[k]}" style="--c:${c}"></button>`; }).join("")}
        <label class="sw custom${L.accent === "custom" ? " on" : ""}" title="Pick any color" style="--c:${TB.okHex(L.custom) ? L.custom : "#888888"}"><input type="color" id="lookCustom" value="${TB.okHex(L.custom) ? L.custom : ACC}" aria-label="Pick any accent color" /></label></div>
      <h3 class="look-h">Background</h3>
      <div class="opt-row tiles">${Object.keys(BGS).map((k) => `<button type="button" data-look="bg" data-v="${k}"${on("bg", k)}><span class="bg-tile bg-${k}" aria-hidden="true"></span>${BGS[k]}</button>`).join("")}</div>
      <h3 class="look-h">Cards</h3>
      <div class="opt-row tiles">${Object.keys(CARD_STYLES).map((k) => `<button type="button" data-look="cards" data-v="${k}"${on("cards", k)}><span class="card-tile cards-${k}" aria-hidden="true"><i></i></span>${CARD_STYLES[k]}</button>`).join("")}</div>
      <h3 class="look-h">Text size</h3>
      <div class="seg wide look-seg">${Object.keys(TEXT_SIZES).map((k, i) => `<button type="button" data-look="text" data-v="${k}" class="${L.text === k ? "active" : ""}" aria-pressed="${L.text === k}" aria-label="${TEXT_SIZES[k]}"><span style="font-size:${[12, 14, 16.5, 19][i]}px">Aa</span></button>`).join("")}</div>
      <label class="notif-switch"><span><b>Compact</b><small class="muted">Less space between things, so more fits on the screen</small></span><input type="checkbox" id="lookCompact" role="switch"${L.compact ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <h3 class="look-h">Animations</h3>
      <div class="seg wide look-seg">${Object.keys(MOTIONS).map((k) => `<button type="button" data-look="motion" data-v="${k}" class="${L.motion === k ? "active" : ""}" aria-pressed="${L.motion === k}">${MOTIONS[k]}</button>`).join("")}</div>
      <p class="muted small">${osCalm.matches ? "Reduce Motion is on in your phone's settings, so animations stay off." : "Less keeps the small touches and skips the big ones (confetti, falling coins)."}</p>
      <h3 class="look-h">Font</h3>
      <div class="seg wide look-seg font-seg"><button type="button" data-look="font" data-v="system" class="${L.font !== "rounded" ? "active" : ""}" aria-pressed="${L.font !== "rounded"}">Standard</button><button type="button" data-look="font" data-v="rounded" class="f-round${L.font === "rounded" ? " active" : ""}" aria-pressed="${L.font === "rounded"}">Rounded</button></div>
      <h3 class="look-h">Your colors</h3>
      <p class="muted small look-hint">Balances</p>
      <div class="clr-grid">${Object.keys(BAL_COLORS).map((k) => clrPick(k, BAL_COLORS[k][0], (L.colors || {})[k] || BAL_COLORS[k][1])).join("")}</div>
      <p class="muted small look-hint">Bill groups (Bills → Insights)</p>
      <div class="clr-grid">${T.SPEND_CATS.map((c) => clrPick("cat:" + c.k, c.l, catColor(c.k))).join("")}</div>
      ${L.colors ? '<div class="btn-row"><button type="button" class="btn small ghost" id="colorsReset">Reset colors</button></div>' : ""}
      <h3 class="look-h">Tab bar</h3>
      <p class="muted small">Show, hide and reorder your tabs in <button type="button" class="link-btn" data-gotabs>Settings → Tabs</button>.</p>
      <h3 class="look-h">Greeting</h3>
      <div class="seg wide look-seg"><button type="button" data-look="greet" data-v="hi" class="${L.greet !== "time" ? "active" : ""}" aria-pressed="${L.greet !== "time"}">Hi, ${esc(callName() || "you")}</button><button type="button" data-look="greet" data-v="time" class="${L.greet === "time" ? "active" : ""}" aria-pressed="${L.greet === "time"}">${esc(greetWord())}, ${esc(callName() || "you")}</button></div>
      <label class="field look-nick"><span>What should ${esc(botName())} call you? <small class="muted">(a nickname, optional)</small></span><input id="lookNick" type="text" maxlength="20" autocomplete="off" placeholder="${esc(String(S.name || "").trim() || "Your name")}" value="${esc(S.nick || "")}" /></label>
      ${U.msgMe ? `<label class="notif-switch"><span><b>Your picture in the header</b><small class="muted">Shows your profile picture where the light/dark button is. Tap it to come back here.</small></span><input type="checkbox" id="lookHeadPic" role="switch"${L.headPic ? " checked" : ""} /><i aria-hidden="true"></i></label>` : ""}
      <h3 class="look-h">Sounds and vibration</h3>
      <label class="notif-switch"><span><b>Sounds</b><small class="muted">A cha-ching when you mark a bill paid, a ding for new messages, and a few others. Off until you turn it on.</small></span><input type="checkbox" id="lookSound" role="switch"${L.sound ? " checked" : ""} /><i aria-hidden="true"></i></label>
      ${L.sound ? '<div class="btn-row"><button type="button" class="btn small ghost" id="soundTest">' + ico("speaker") + " Play a sound</button></div>" : ""}
      ${canBuzz() ? `<p class="muted small look-hint">Vibration</p><div class="seg wide look-seg">${[["off", "Off"], ["moments", "Big moments"], ["taps", "Every tap"]].map(([k, n]) => `<button type="button" data-look="haptic" data-v="${k}" class="${(L.haptic || "moments") === k ? "active" : ""}" aria-pressed="${(L.haptic || "moments") === k}">${n}</button>`).join("")}</div>
        <p class="muted small">Big moments: marking a bill paid, swipes, badges. Every tap: a light tap on every button too.</p>` : '<p class="muted small">Vibration works on Android phones. iPhones don\'t let websites vibrate.</p>'}
      <div class="btn-row"><button type="button" class="btn small ghost" id="lookReset">Reset to the original look</button></div>`;
  }
  // A color you can change (a dot that opens the phone's color picker).
  function clrPick(key, name, val) {
    const v = TB.okHex(val) ? val : "#888888";
    return `<label class="clr"><span class="clr-sw" style="--c:${v}"><input type="color" data-color="${esc(key)}" value="${v}" aria-label="Color for ${esc(name)}" /></span><span class="clr-nm">${esc(name)}</span></label>`;
  }
  // The tab bar: your order, what's hidden, labels on or off.
  // Your tabs: which show and in what order. Saved to your account (S.tabs), so your other phone matches and the
  // Admin can set them for you. The names under the icons are per phone (L.tabs.labels). More always shows: Settings is there.
  const TAB_IC = { today: "sun", time: "timer", cal: "calendar", pay: "cash", bills: "receipt", more: "list" };
  /* ---------- 12.17: Simple mode ---------- */
  // Just Time and Bills, with bigger text and buttons. It's on for the account (an invite in Simple mode, Settings →
  // Advanced, the Admin panel, or asking Timely), or for 5 minutes when the Admin tries it on their own phone. Nothing
  // is deleted either way, and the safeguards and math are the same as always.
  const SIMPLE_TRY_MS = 5 * 60e3;
  function plural(n, w) { return `${n} ${w}${n === 1 ? "" : "s"}`; }
  // The Settings sections Simple mode shows.
  const SIMPLE_CARDS = ["acctCard", "lookCard", "notifCard", "setBalances", "setSafeguard", "setPay", "advCard"];
  // A Settings card Simple mode shows (Bills only has no balances or safeguards). A function: it's used before this line runs.
  function simpleCard(id) { return SIMPLE_CARDS.indexOf(id) >= 0 && !(!simpleTimeOn() && (id === "setBalances" || id === "setSafeguard")); }
  let simpleTryTimer = null;
  function simpleOn() { return !!(U && (U.simple || (U.simpleTry && U.simpleTry > Date.now()))); }
  // 12.17: Simple mode shows Time and Bills, Time only or Bills only (the Admin picks, or ask Timely). It opens on Time,
  // or on Bills when that's the only tab.
  function simpleBillsOn() { return T.simpleTabs(S) !== "time"; }
  function simpleTimeOn() { return T.simpleTabs(S) !== "bills"; }
  function simpleHome() { return simpleTimeOn() ? "plan" : "bills"; }
  function simpleText() { const t = S && S.simple && S.simple.text; return TEXT_SIZES[t] ? t : "l"; }
  // The account was switched (here, on another phone, or by the Admin): draw the app the new way.
  function simpleApply(on) {
    const was = simpleOn();
    U.simple = !!on; write(KEY_U, U);
    if (simpleOn() !== was) simpleRedo(was);
  }
  function simpleRedo(was) {
    if (chatOpen()) closeChat();
    if (modal && !modal.required) closeModal();
    applyLook(); paintHeadPic();
    if (simpleOn()) { fabTuck(false); showTab(simpleHome()); }
    else {
      showTab("today");
      if (U.msgMe) { msgLoadList(); notesFetch(); }
      // The first time out of Simple mode: the usual setup (schedule, pay, taxes), once.
      if (was && !S.setupDone && !(S.simple && S.simple.setupShown)) { S.simple = Object.assign({}, S.simple, { setupShown: true }); save(); setTimeout(() => wizard(0), 500); }
    }
    renderHeader(); updateBadge(); notesPaint();
  }
  // Turn Simple mode on or off for your account. by: "timely" or "settings" (for the Admin log).
  async function simpleSet(on, by) {
    if (sbOk()) {
      const r = await mapi("mode", { simple: !!on, by: by || "settings" });
      if (!r || !r.ok) { toast(r && r.error ? r.error : "Couldn't switch it. Check your connection and try again."); return false; }
      on = !!r.simple;
    }
    if (U.simpleTry) simpleTryEnd(true);
    simpleApply(on);
    return true;
  }
  // The Admin tries Simple mode on their own phone for 5 minutes. Only this phone changes: messages stay on.
  function simpleTryStart() {
    U.simpleTry = Date.now() + SIMPLE_TRY_MS; write(KEY_U, U);
    simpleRedo(false); simpleTryTick();
    toast("Trying Simple mode for 5 minutes. Only this phone changes.");
  }
  function simpleTryEnd(quiet) {
    clearTimeout(simpleTryTimer); simpleTryTimer = null;
    if (!U.simpleTry) return;
    const was = simpleOn();
    delete U.simpleTry; write(KEY_U, U);
    const bar = $("simpleTryBar"); if (bar) bar.remove();
    document.body.classList.remove("s-trying");
    if (was !== simpleOn()) { simpleRedo(false); if (!quiet) toast("Back to the usual mode."); }
  }
  function simpleTryTick() {
    clearTimeout(simpleTryTimer);
    if (!U.simpleTry) return;
    const left = U.simpleTry - Date.now();
    if (left <= 0) { simpleTryEnd(); return; }
    let bar = $("simpleTryBar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "simpleTryBar"; bar.className = "simple-try";
      bar.innerHTML = '<span></span><button type="button" class="btn small">End</button>';
      bar.querySelector("button").addEventListener("click", () => simpleTryEnd());
      document.body.appendChild(bar);
    }
    document.body.classList.add("s-trying");
    const m = Math.floor(left / 60e3), s2 = Math.floor((left % 60e3) / 1e3);
    bar.querySelector("span").textContent = `Trying Simple mode · ${m}:${String(s2).padStart(2, "0")} left`;
    simpleTryTimer = setTimeout(simpleTryTick, 1000);
  }
  // 12.17: how a time left looks (both modes): orange under that balance's warning line (Settings → Safeguards), red
  // under 15 minutes when its line is on, and red with a warning sign below zero, always.
  function leftTone(kind, min) {
    if (min < 0) return "neg";
    const w = (S.warn || {})[kind === "std" ? "standard" : kind];
    if (!w || !w.on) return "";
    if (min < 15) return "low";
    return min < (+w.at || 0) ? "warn" : "";
  }
  function leftHtml(kind, min, text) {
    const t = leftTone(kind, min);
    return t ? `<span class="tl-${t}">${t === "neg" ? ico("alert", "tl-ic") : ""}${text}</span>` : text;
  }

  function tabPrefs(s0) {
    const t = (s0 || S).tabs;
    if (t && typeof t === "object") return { order: Array.isArray(t.order) ? t.order.slice() : [], hide: Array.isArray(t.hide) ? t.hide.slice() : [] };
    const l = s0 ? {} : L.tabs || {}; // before 12.12 these were kept per phone
    return { order: Array.isArray(l.order) ? l.order.slice() : [], hide: Array.isArray(l.hide) ? l.hide.filter((x) => x !== "today") : [] };
  }
  function tabOrder(p) {
    const ids = TAB_LIST.map((x) => x[0]), o = (p || tabPrefs()).order.filter((x, i, a) => ids.indexOf(x) >= 0 && a.indexOf(x) === i);
    ids.forEach((id, i) => { if (o.indexOf(id) >= 0) return; const prev = ids.slice(0, i).reverse().find((x) => o.indexOf(x) >= 0); o.splice(prev ? o.indexOf(prev) + 1 : 0, 0, id); });
    return o;
  }
  function tabHidden(id, p) {
    if (simpleOn()) return !((id === "time" && simpleTimeOn()) || (id === "bills" && simpleBillsOn()));
    return id !== "more" && (p || tabPrefs()).hide.indexOf(id) >= 0;
  }
  function applyTabs() {
    const bar = qs(".tabbar"); if (!bar) return;
    const p = tabPrefs();
    tabOrder(p).forEach((id) => { const b = bar.querySelector(`button[data-tab="${id}"]`); if (!b) return;
      // The name under the icon gets its own tag, so it can be hidden.
      Array.from(b.childNodes).forEach((n) => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement("span"); sp.className = "tb-l"; sp.textContent = n.textContent.trim(); b.replaceChild(sp, n); } });
      b.classList.toggle("hidden", tabHidden(id, p)); bar.appendChild(b); });
    document.body.classList.toggle("tab-nolabels", (L.tabs || {}).labels === false);
    document.body.classList.toggle("one-tab", simpleOn() && T.simpleTabs(S) !== "both");
    document.body.classList.toggle("s-billsonly", simpleOn() && !simpleTimeOn());
    // On a tab that's hidden now (Today too): go to the first one that shows. Simple mode's Settings live in More.
    const on = U.tab === "plan" || U.tab === "earn" ? "time" : U.tab;
    if (on && tabHidden(on, p) && !(simpleOn() && on === "more")) { const first = tabOrder(p).find((id) => !tabHidden(id, p)); if (first) setTimeout(() => showTab(first), 0); }
    if (typeof placeTabPill === "function") requestAnimationFrame(() => placeTabPill(true));
  }
  // A tab list to reorder (drag by the handle, or the arrows) and show or hide (the eye). p: { order, hide }.
  function tabListHtml(p) {
    const all = tabOrder(p);
    return `<ul class="et-list tb-list">${all.map((id, i) => {
      const nm = (TAB_LIST.find((x) => x[0] === id) || [id, id])[1], off = tabHidden(id, p), lock = id === "more";
      return `<li class="et-row${off ? " off" : ""}" data-tb="${id}"><span class="et-grip" data-tbgrip aria-hidden="true">${ico("grip")}</span>${ico(TAB_IC[id], "et-ic")}<span class="et-nm">${esc(nm)}${off ? "<small>Hidden</small>" : lock ? "<small>Always shown: Settings is here</small>" : ""}</span>` +
        `<button type="button" class="et-btn" data-tbmv="-1" aria-label="Move ${esc(nm)} left"${i === 0 ? " disabled" : ""}>${ico("up")}</button><button type="button" class="et-btn" data-tbmv="1" aria-label="Move ${esc(nm)} right"${i === all.length - 1 ? " disabled" : ""}>${ico("down")}</button>` +
        (lock ? `<span class="et-btn et-lock" aria-hidden="true">${ico("lock")}</span>` : `<button type="button" class="et-btn et-eye" data-tbeye aria-pressed="${!off}" aria-label="${off ? "Show" : "Hide"} ${esc(nm)}">${ico(off ? "eyeoff" : "eye")}</button>`) + "</li>";
    }).join("")}</ul>`;
  }
  // Taps and drags on a tab list inside box. get() gives the { order, hide } shown; change(p, id, sel) keeps a change
  // (sel: the button to focus again once it's drawn).
  function wireTabList(box, get, change) {
    box.addEventListener("click", (e) => {
      const tr = e.target.closest("[data-tb]"); if (!tr || !box.contains(tr)) return;
      const p = get(), id = tr.dataset.tb, order = tabOrder(p), hide = p.hide.filter((x) => x !== "more");
      const mv = e.target.closest("[data-tbmv]");
      if (mv) { const i = order.indexOf(id), j = i + +mv.dataset.tbmv; if (j < 0 || j >= order.length) return; order.splice(i, 1); order.splice(j, 0, id); }
      else if (e.target.closest("[data-tbeye]")) {
        const k = hide.indexOf(id);
        if (k >= 0) hide.splice(k, 1);
        else if (!order.some((x) => x !== "more" && x !== id && hide.indexOf(x) < 0)) { toast("Keep at least one tab besides More."); return; }
        else hide.push(id);
      } else return;
      change({ order, hide }, id, mv ? `[data-tbmv="${mv.dataset.tbmv}"]` : "[data-tbeye]");
    });
    // Dragging by the handle: the row follows your finger, the others make room, and the order is kept when you let go.
    let drag = null;
    box.addEventListener("pointerdown", (e) => {
      const g = e.target.closest("[data-tbgrip]"); if (!g || drag || !box.contains(g)) return;
      const li = g.closest(".et-row"), ul = li.parentNode; e.preventDefault();
      const rows = qsa(".et-row", ul), r0 = li.getBoundingClientRect();
      drag = { li, ul, id: li.dataset.tb, y0: e.clientY, h: r0.height + 6, from: rows.indexOf(li), to: rows.indexOf(li), rows, pid: e.pointerId };
      try { g.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ }
      li.classList.add("dragging"); ul.classList.add("sorting"); buzz(10);
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dy = e.clientY - drag.y0, to = Math.max(0, Math.min(drag.rows.length - 1, drag.from + Math.round(dy / drag.h)));
      drag.li.style.transform = `translateY(${dy}px)`;
      if (to !== drag.to) { drag.to = to; buzz(5); }
      drag.rows.forEach((r, i) => { if (r === drag.li) return; let off = 0; if (drag.from < to && i > drag.from && i <= to) off = -drag.h; if (drag.from > to && i < drag.from && i >= to) off = drag.h; r.style.transform = off ? `translateY(${off}px)` : ""; });
    });
    const drop = (e) => {
      if (!drag || (e && e.pointerId !== drag.pid)) return;
      const d = drag; drag = null;
      d.rows.forEach((r) => { r.style.transform = ""; }); d.li.classList.remove("dragging"); d.ul.classList.remove("sorting");
      if (d.to !== d.from) { const p = get(), order = tabOrder(p); order.splice(order.indexOf(d.id), 1); order.splice(d.to, 0, d.id); change({ order, hide: p.hide.slice() }, d.id, null); }
    };
    box.addEventListener("pointerup", drop); box.addEventListener("pointercancel", drop);
  }
  // Settings → Tabs.
  function renderTabsCard() {
    const p = tabPrefs(), shown = tabOrder(p).filter((id) => !tabHidden(id, p)).length, n = TAB_LIST.length;
    if ($("tabsSub")) $("tabsSub").textContent = shown === n ? `All ${n} shown` : `${shown} shown · ${n - shown} hidden`;
    const card = $("tabsCard"); if (!card || !card.open) return;
    const usual = tabOrder(p).join() === TAB_LIST.map((x) => x[0]).join() && !p.hide.length;
    $("tabsBody").innerHTML = `<p class="muted small">Drag a tab by ${ico("grip", "pd-ic")} or use the arrows to move it, and tap the eye to show or hide it. Saved to your account, so your other phone matches.</p>
      ${tabListHtml(p)}
      <label class="notif-switch"><span><b>Labels</b><small class="muted">Names under the tab icons, on this phone</small></span><input type="checkbox" id="tabLabels" role="switch"${(L.tabs || {}).labels === false ? "" : " checked"} /><i aria-hidden="true"></i></label>
      ${usual ? "" : '<div class="btn-row"><button type="button" class="btn small ghost" id="tabsReset">Back to the usual tabs</button></div>'}`;
  }
  function wireTabsCard() {
    const card = $("tabsCard"); if (!card) return;
    card.addEventListener("toggle", () => { if (card.open) renderTabsCard(); });
    const box = $("tabsBody");
    wireTabList(box, () => tabPrefs(), (p, id, sel) => {
      S.tabs = p; changed(); applyTabs(); renderTabsCard();
      if (sel) { const f = qs(`#tabsBody [data-tb="${id}"] ${sel}`); if (f && !f.disabled) f.focus(); }
    });
    box.addEventListener("change", (e) => { if (e.target.id === "tabLabels") { L.tabs = Object.assign({}, L.tabs || {}, { labels: e.target.checked }); saveLook(); applyTabs(); } });
    box.addEventListener("click", (e) => {
      if (!e.target.closest("#tabsReset")) return;
      S.tabs = { order: [], hide: [] }; L.tabs = { labels: (L.tabs || {}).labels }; saveLook(); changed(); applyTabs(); renderTabsCard(); toast("Your tabs are back to the usual ones.");
    });
    renderTabsCard();
  }
  // The Admin sets which tabs someone sees, and their order. It's saved to their account: their phone shows it the
  // next time it checks in, and they can change it in Settings → Tabs.
  function adminTabs(u, data) {
    if (!data || !data.S) { toast("They haven't saved any data yet."); return; }
    let p = tabPrefs(data.S);
    const who = u.username || "#" + u.id;
    openModal(`${who}'s tabs`, `<div id="admTabs"><p class="muted small">Drag a tab by ${ico("grip", "pd-ic")} or use the arrows to move it, and tap the eye to show or hide it. ${esc(who)} can change these later in Settings → Tabs.</p><div id="admTabList">${tabListHtml(p)}</div><p class="wiz-err hidden" id="admTabErr"></p></div>`,
      [{ label: "Save", act: async () => {
        // Their newest copy, so a change they made since this opened isn't lost.
        const g = await aapi("get", { id: u.id });
        if (g.error || !g.data || !g.data.S) { $("admTabErr").textContent = g.error || "Couldn't load their data. Try again."; $("admTabErr").classList.remove("hidden"); return; }
        const out = { S: Object.assign({}, g.data.S, { tabs: p }), DAYS: g.data.DAYS || {} };
        const w = await aapi("set", { id: u.id, data: out });
        if (w.error) { $("admTabErr").textContent = w.error; $("admTabErr").classList.remove("hidden"); return; }
        closeModal();
        if (u.id === (U.msgMe || {}).id && !U.adminAs) applyData(out, w.updated);
        toast(`Saved ${who}'s tabs. Their phone shows them the next time it checks in.`);
        admCache = null;
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    wireTabList($("admTabs"), () => p, (np) => { p = np; $("admTabList").innerHTML = tabListHtml(p); });
  }
  // What the header calls you: your nickname, or your name.
  function callName() { return String(S.nick || S.name || "").trim(); }
  function greetWord() {
    const h = new Date().getHours();
    return h < 4 ? "Hey night owl" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  }
  // Your picture in the header (in place of the light/dark button), when you turn it on.
  function paintHeadPic() {
    const THEME_IC = '<svg class="top-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" class="half"/></svg>';
    const b = $("themeBtn"); if (!b) return;
    const on = !!L.headPic && !!(U && U.msgMe && U.msgMe.id) && !simpleOn();
    const h = on ? avatarHtml(U.msgMe, "hd") : THEME_IC;
    if (b.dataset.sig !== h) { b.dataset.sig = h; b.innerHTML = h; }
    b.classList.toggle("pic-btn", on);
    b.setAttribute("aria-label", on ? "Your look and settings" : "Switch light or dark theme");
  }
  let soundTry = 0;
  // After a color change: the screens that draw with your colors.
  function rerenderColors() { if (U.tab === "bills" && U.billsSub === "insights") renderInsights(); }
  function wireLookCard() {
    const card = $("lookCard"); if (!card) return;
    card.addEventListener("toggle", () => { if (card.open) renderLookCard(); });
    $("lookBody").addEventListener("click", (e) => {
      const st = e.target.closest("[data-stext]");
      if (st) { S.simple = Object.assign({}, S.simple, { text: st.dataset.stext }); changed(); applyLook(); renderLookCard(); return; }
      const sth = e.target.closest("[data-stheme]");
      if (sth) { setLook({ theme: sth.dataset.stheme }); renderLookCard(); return; }
      const pr = e.target.closest("[data-preset]");
      if (pr) { const p = PRESETS.find((x) => x.id === pr.dataset.preset); if (p) { setLook({ theme: p.theme, accent: p.accent, bg: p.bg, cards: p.cards }); renderLookCard(); toast(`${p.name} theme on.`); } return; }
      const b = e.target.closest("[data-look]");
      if (b) { setLook({ [b.dataset.look]: b.dataset.v }); renderLookCard(); if (b.dataset.look === "greet") renderHeader(); if (b.dataset.look === "haptic" && b.dataset.v !== "off") buzz(15); return; }
      if (e.target.closest("#colorsReset")) { delete L.colors; saveLook(); applyLook(); renderLookCard(); rerenderColors(); toast("Colors are back to the originals."); return; }
      if (e.target.closest("#soundTest")) { const k = ["paid", "coin", "ding", "badge", "party"]; sfx(k[(soundTry++) % k.length]); return; }
      if (e.target.closest("[data-gotabs]")) {
        const c = $("tabsCard"); if (!c) return;
        c.open = true; renderTabsCard();
        setTimeout(() => c.scrollIntoView({ block: "start", behavior: noFx() ? "auto" : "smooth" }), 30);
        return;
      }
      if (e.target.closest("#lookReset")) {
        const keep = { theme: L.theme === "light" ? "light" : "dark", sound: L.sound, haptic: L.haptic };
        if (L.today) keep.today = L.today;
        L = Object.assign({}, LOOK_DEFAULTS, { fab: Object.assign({}, L.fab) }, keep);
        setLook({}); renderLookCard(); toast("Back to the original look.");
      }
    });
    $("lookBody").addEventListener("input", (e) => {
      const ck = e.target.dataset && e.target.dataset.color;
      if (ck && TB.okHex(e.target.value)) {
        const v = e.target.value.toLowerCase(), c = Object.assign({}, L.colors || {});
        if (ck.indexOf("cat:") === 0) c.cat = Object.assign({}, c.cat || {}, { [ck.slice(4)]: v }); else c[ck] = v;
        L.colors = c; saveLook(); applyLook();
        const sw = e.target.closest(".clr-sw"); if (sw) sw.style.setProperty("--c", v);
        return;
      }
      if (e.target.id === "lookCustom" && TB.okHex(e.target.value)) {
        setLook({ accent: "custom", custom: e.target.value.toLowerCase() });
        const sw = e.target.closest(".sw"); if (sw) sw.style.setProperty("--c", e.target.value);
        qsa("#lookBody .swatches .sw").forEach((x) => x.classList.toggle("on", x === sw));
      }
    });
    $("lookBody").addEventListener("change", (e) => {
      if (e.target.id === "lookCustom") renderLookCard();
      if (e.target.id === "lookCompact") { setLook({ compact: e.target.checked }); }

      if (e.target.id === "lookSound") { setLook({ sound: e.target.checked }); if (L.sound) sfx("pop"); renderLookCard(); }
      if (e.target.id === "lookHeadPic") { setLook({ headPic: e.target.checked }); paintHeadPic(); }
      if (e.target.id === "lookNick") { const v = e.target.value.replace(/\s+/g, " ").trim().slice(0, 20); if (v) S.nick = v; else delete S.nick; changed(); renderLookCard(); }
      if (e.target.dataset && e.target.dataset.color) rerenderColors();
    });
  }

  /* ---------- Settings: the Timely studio (follows your account) ---------- */
  let stageMood = null, stageTimer = null;
  function setBot(ch, quiet) {
    if (window.TBFun) window.TBFun.reset();
    S.bot = Object.assign({}, botCfg(), ch);
    if (quiet) save(); else changed();
    timelyMood(); paintBot(true);
    if (!quiet) renderBotCard();
  }
  // The big preview at the top of the studio. Tap it and it shows some love.
  function botStage() {
    const st = $("botStage"); if (!st) return;
    const b = botCfg(), v = b.voice, nm = botName();
    st.innerHTML = `<button type="button" class="stage-bot" id="stageBot" aria-label="Give ${esc(nm)} a tap">${timely("t-big", stageMood ? { mood: stageMood } : {})}</button>
      <div class="stage-txt"><b>${esc(nm)}</b><small>${esc(TB.CHARS[b.char].what)} · ${esc(TB.VOICES[v].label)}${b.mood === "auto" ? "" : ` · ${esc(TB.MOODS[b.mood])} mood`}</small>
      <p class="stage-line">“${esc(TB.line(v, "paid", { bill: "Rent", bot: nm }))}”</p></div>`;
    if ($("botCardTitle")) $("botCardTitle").textContent = `${nm} studio`;
  }
  // Phrases you taught the helper ("when I say payday money I mean next paycheck"). They follow your account.
  function learnList(nm) {
    const list = (Array.isArray(S.learn) ? S.learn : []).filter((x) => x && x.p && x.q);
    if (!list.length) return `<p class="muted small">Nothing yet. When ${esc(nm)} doesn't get something, tap <b>Teach me</b> in the chat, or say “when I say payday money I mean next paycheck”.</p>`;
    return `<ul class="learn-list">${list.map((x, i) => `<li><span>“${esc(x.p)}” → “${esc(x.q)}”</span><button type="button" class="link-btn" data-unlearn="${i}" aria-label="Forget “${esc(x.p)}”">Forget</button></li>`).join("")}</ul>
      <p class="muted small">${list.length} of 60 saved. ${list.length > 1 ? `<button type="button" class="link-btn" data-unlearn="all">Forget all</button>` : ""}</p>`;
  }
  function renderBotCard() {
    const el = $("botBody"); if (!el) return;
    const b = botCfg(), ch = TB.CHARS[b.char], nm = botName();
    if ($("botSub")) $("botSub").textContent = `${nm}${String(b.name || "").trim() && b.name.trim() !== ch.name ? ` (${ch.name})` : ""} · ${TB.VOICES[b.voice].label}`;
    if ($("botCardTitle")) $("botCardTitle").textContent = `${nm} studio`;
    const card = $("botCard"); if (!card || !card.open) return;
    const mini = (o, mood) => TB.svg(Object.assign({}, b, o, { mood: mood || "happy", accent: ACC, noHoliday: true, cls: "t-mini" }));
    const pressed = (k, v) => `${b[k] === v ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}`;
    const swatches = (key, def) => {
      const cur = b[key] || "";
      const list = [["", def, "Original"]].concat(TB.SWATCHES.filter((c) => c.toLowerCase() !== def.toLowerCase()).map((c) => [c, c, c]));
      return `<div class="swatches">${list.map(([v, c, label]) => `<button type="button" class="sw${cur.toLowerCase() === v.toLowerCase() ? " on" : ""}${v ? "" : " orig"}" data-bot="${key}" data-v="${v}" aria-pressed="${cur.toLowerCase() === v.toLowerCase()}" aria-label="${label}" title="${label}" style="--c:${c}"></button>`).join("")}
        <button type="button" class="sw acc${cur === "accent" ? " on" : ""}" data-bot="${key}" data-v="accent" aria-pressed="${cur === "accent"}" aria-label="Match my accent color" title="Match my accent color" style="--c:${ACC}"></button>
        <label class="sw custom${TB.okHex(cur) && TB.SWATCHES.indexOf(cur) < 0 && cur.toLowerCase() !== def.toLowerCase() ? " on" : ""}" title="Pick any color" style="--c:${TB.okHex(cur) ? cur : "#888888"}"><input type="color" data-botcolor="${key}" value="${TB.okHex(cur) ? cur : def}" aria-label="Pick any color" /></label></div>`;
    };
    const opts = (key, map, extra) => `<div class="opt-row outfit">${Object.keys(map).map((k) => `<button type="button" data-bot="${key}" data-v="${k}"${pressed(key, k)}>${mini(Object.assign({ head: "", face: "", extra: "" }, extra || {}, { [key]: k }))}<span>${esc(map[k])}</span></button>`).join("")}</div>`;
    const [bm, bd] = /^\d\d-\d\d$/.test(b.bday) ? b.bday.split("-").map(Number) : [0, 0];
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    el.innerHTML = `<div class="studio-stage" id="botStage"></div>
      <h3 class="look-h">Character</h3>
      <div class="char-row">${TB.CHAR_ORDER.map((k) => `<button type="button" data-bot="char" data-v="${k}"${pressed("char", k)}>${TB.svg({ char: k, mood: "happy", noHoliday: true, cls: "t-mini" })}<b>${esc(TB.CHARS[k].name)}</b><small>${esc(TB.CHARS[k].what)}</small></button>`).join("")}</div>
      <label class="field"><span>Name</span><input type="text" id="botNameIn" maxlength="16" autocomplete="off" placeholder="${esc(ch.name)}" value="${esc(b.name || "")}" /></label>
      <h3 class="look-h">Body color</h3>${swatches("color", ch.color)}
      <h3 class="look-h">${esc(ch.trimName)}</h3>${swatches("trim", ch.trim)}
      <h3 class="look-h">Eyes</h3>${opts("eyes", TB.EYES)}
      <h3 class="look-h">Cheeks</h3>${opts("cheeks", TB.CHEEKS)}
      <h3 class="look-h">Hat</h3>${opts("head", TB.HEADS)}
      <h3 class="look-h">Face</h3>${opts("face", TB.FACES)}
      <h3 class="look-h">Extra</h3>${opts("extra", TB.EXTRAS)}
      <label class="notif-switch"><span><b>Holiday outfits</b><small class="muted">A Santa hat in December, a pumpkin in October, fireworks at New Year and a party hat on your birthday (a hat or extra you picked stays on)</small></span><input type="checkbox" id="botHoliday" role="switch"${b.holiday !== false ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <div class="grid2 bday-row${b.holiday !== false ? "" : " hidden"}"><label class="field"><span>Your birthday (optional)</span><select id="botBdayM"><option value="0">Month</option>${months.map((m, i) => `<option value="${i + 1}"${bm === i + 1 ? " selected" : ""}>${m}</option>`).join("")}</select></label>
        <label class="field"><span>Day</span><select id="botBdayD"><option value="0">Day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${bd === i + 1 ? " selected" : ""}>${i + 1}</option>`).join("")}</select></label></div>
      <h3 class="look-h">Mood</h3>
      <label class="notif-switch"><span><b>Changes with your day</b><small class="muted">Mostly happy, with a new face at a random time every 1 to 5 minutes. Your day adds its own: worried at times while a bill is late, cool on payday, dizzy in a long week, sleepy late at night and proud when every bill is paid</small></span><input type="checkbox" id="botMoodAuto" role="switch"${b.mood === "auto" ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <div class="opt-row moods${b.mood === "auto" ? " dim" : ""}">${TB.MOOD_ORDER.map((k) => `<button type="button" data-bot="mood" data-v="${k}"${pressed("mood", k)}>${mini({}, k)}<span>${esc(TB.MOODS[k])}</span></button>`).join("")}</div>
      <p class="muted small">${b.mood === "auto" ? "Or pick one to keep it that way." : "Tap the switch to let the mood change with your day again."}</p>
      <h3 class="look-h">Fun</h3>
      <label class="notif-switch"><span><b>Plays with its accessories</b><small class="muted">Now and then it takes its glasses or hat off for a few seconds, or tries on another one for a while</small></span><input type="checkbox" id="botFidget" role="switch"${b.fidget !== false ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <label class="notif-switch"><span><b>Silly moments</b><small class="muted">Every so often ${esc(nm)} spins, bounces, sips a drink (and spills the coffee now and then), sneezes, gets the hiccups, blows a bubble, has a friend over, gets bumped by a little car or rolls away along the tabs</small></span><input type="checkbox" id="botFun" role="switch"${b.silly ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <div class="fun-often${b.silly ? "" : " hidden"}"><span class="muted small">How often</span><div class="seg wide look-seg">${Object.keys(TB.FUN_OFTEN).map((k) => `<button type="button" data-bot="funOften" data-v="${k}" class="${b.funOften === k ? "active" : ""}" aria-pressed="${b.funOften === k}">${esc(TB.FUN_OFTEN[k])}</button>`).join("")}</div></div>
      ${window.TBFun ? `<span class="muted small">Try one</span>
      <div class="chips fun-try">${window.TBFun.MOMENTS.map((x) => `<button type="button" data-fun="${x.id}">${esc(x.label)}</button>`).join("")}<button type="button" data-fun="">Surprise me</button></div>` : ""}
      <p class="muted small">${motion() === "off" ? (osCalm.matches ? "Reduce Motion is on in your phone's settings, so these stay still." : "Animations are off (More → Look), so these stay still.") : `${motion() === "less" ? "With Animations on Less, the big ones (a friend, the car, rolling away) are skipped. " : ""}A tap on ${esc(nm)} ends one. Nothing plays while the chat or a window is open, or while you type.`}</p>
      <h3 class="look-h">Personality</h3>
      <div class="voice-row">${TB.VOICE_ORDER.map((k) => `<button type="button" data-bot="voice" data-v="${k}"${pressed("voice", k)}><b>${esc(TB.VOICES[k].label)}</b><small>${esc(TB.VOICES[k].hint)}</small></button>`).join("")}</div>
      <p class="muted small">Changes how ${esc(nm)} talks: greetings, small talk, answers, heads-ups and celebrations. The facts and numbers stay the same.</p>
      <h3 class="look-h">What ${esc(nm)} learned</h3>${learnList(nm)}
      <h3 class="look-h">The button</h3>
      <div class="btn-opts">
        <div><span class="muted small">Side</span><div class="seg wide look-seg">${[["left", "Left"], ["right", "Right"]].map(([k, l]) => `<button type="button" data-fabopt="side" data-v="${k}" class="${L.fab.side === k ? "active" : ""}" aria-pressed="${L.fab.side === k}">${l}</button>`).join("")}</div></div>
        <div><span class="muted small">Size</span><div class="seg wide look-seg">${[["s", "Small"], ["m", "Medium"], ["l", "Large"]].map(([k, l]) => `<button type="button" data-fabopt="size" data-v="${k}" class="${L.fab.size === k ? "active" : ""}" aria-pressed="${L.fab.size === k}">${l}</button>`).join("")}</div></div>
        <div><span class="muted small">Show it</span><div class="seg wide look-seg">${[["always", "Always"], ["scroll", "Hide when scrolling"], ["hidden", "Hidden"]].map(([k, l]) => `<button type="button" data-fabopt="show" data-v="${k}" class="${L.fab.show === k ? "active" : ""}" aria-pressed="${L.fab.show === k}">${l}</button>`).join("")}</div></div>
      </div>
      <label class="notif-switch"><span><b>Circle behind ${esc(nm)}</b><small class="muted">Turn it off to show just ${esc(nm)}, with no colored circle</small></span><input type="checkbox" id="fabRing" role="switch"${L.fab.ring !== false ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <label class="notif-switch"><span><b>Tuck ${esc(nm)} in at the edge</b><small class="muted">When you're not using the button, half of it hides past the side of the screen so it doesn't cover anything. Tap it to bring it out.</small></span><input type="checkbox" id="fabTuckOn" role="switch"${L.fab.tuck !== false ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <p class="muted small">${L.fab.show === "hidden" ? `With the button hidden, open ${esc(nm)} from the Inbox button at the top or “Ask ${esc(nm)}” on Today. ` : "Drag the button to move it anywhere. "}The button settings are saved on this phone; the rest follows your account.</p>
      <div class="btn-row"><button type="button" class="btn small ghost" id="botReset">Reset to Timely</button></div>`;
    botStage();
  }
  function wireBotCard() {
    const card = $("botCard"); if (!card) return;
    card.addEventListener("toggle", () => { if (card.open) renderBotCard(); });
    const box = $("botBody");
    box.addEventListener("click", (e) => {
      if (e.target.closest("#stageBot")) {
        stageMood = "love"; botStage();
        const s = qs("#stageBot .timely"); if (s && !noFx()) { s.classList.remove("t-hop"); void s.offsetWidth; s.classList.add("t-hop"); }
        buzz(10);
        clearTimeout(stageTimer); stageTimer = setTimeout(() => { stageMood = null; botStage(); }, 1800);
        return;
      }
      const f = e.target.closest("[data-fabopt]");
      if (f) {
        const fab = Object.assign({}, L.fab, { [f.dataset.fabopt]: f.dataset.v });
        if (f.dataset.fabopt === "side") { U.fab = null; save(); }
        fabTuck(false); setLook({ fab }); placeFab(); renderBotCard(); fabTuckSoon();
        return;
      }
      const t = e.target.closest("[data-fun]");
      if (t) { tryFun(t.dataset.fun); return; }
      const b = e.target.closest("[data-bot]"); if (!b) return;
      const k = b.dataset.bot, v = b.dataset.v;
      if (k === "char") { if (v !== botCfg().char) setBot({ char: v, color: "", trim: "" }); return; }
      setBot({ [k]: v });
      if (k === "voice") flashMood("excited", 1500);
    });
    box.addEventListener("input", (e) => {
      if (e.target.id === "botNameIn") {
        const v = e.target.value.replace(/[<>\u0000-\u001f]/g, "").slice(0, 16);
        S.bot = Object.assign({}, botCfg(), { name: v.trim() ? v : "" });
        save(); paintBot(true);
        return;
      }
      const c = e.target.dataset && e.target.dataset.botcolor;
      if (c && TB.okHex(e.target.value)) {
        S.bot = Object.assign({}, botCfg(), { [c]: e.target.value.toLowerCase() });
        save(); paintBot(true); botStage();
        const sw = e.target.closest(".sw"); if (sw) { sw.style.setProperty("--c", e.target.value); qsa(".sw", sw.parentNode).forEach((x) => x.classList.toggle("on", x === sw)); }
      }
    });
    box.addEventListener("change", (e) => {
      const id = e.target.id;
      if (id === "botNameIn") { S.bot = Object.assign({}, botCfg(), { name: e.target.value.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 16) }); setBot({}); return; }
      if (e.target.dataset && e.target.dataset.botcolor) { setBot({}); return; }
      if (id === "botHoliday") { setBot({ holiday: e.target.checked }); return; }
      if (id === "botFun") { setBot({ silly: e.target.checked }); if (e.target.checked) toast(`Silly moments on. Tap “Try one” to see them now.`); return; }
      if (id === "botFidget") { setBot({ fidget: e.target.checked }); return; }
      if (id === "fabRing") { setLook({ fab: Object.assign({}, L.fab, { ring: e.target.checked }) }); renderBotCard(); return; }
      if (id === "fabTuckOn") { setLook({ fab: Object.assign({}, L.fab, { tuck: e.target.checked }) }); if (e.target.checked) fabTuckSoon(); else fabTuck(false); return; }
      if (id === "botBdayM" || id === "botBdayD") {
        const m = +$("botBdayM").value, d = +$("botBdayD").value;
        setBot({ bday: m && d ? `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "" }, true);
        botStage();
        return;
      }
      if (id === "botMoodAuto") { setBot({ mood: e.target.checked ? "auto" : botMood() }); return; }
    });
    box.addEventListener("click", (e) => {
      if (e.target.id === "botReset") { S.bot = {}; setBot({}); toast(`Back to Timely.`); return; }
      const u = e.target.closest("[data-unlearn]"); if (!u) return;
      const list = (Array.isArray(S.learn) ? S.learn : []).filter((x) => x && x.p && x.q);
      if (u.dataset.unlearn === "all") {
        openModal("Forget everything?", `<p>${esc(botName())} will forget all ${list.length} phrases you taught it.</p>`,
          [{ label: "Forget all", cls: "danger", act: () => { S.learn = []; changed(); closeModal(); renderBotCard(); toast("Forgot them all."); } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
        return;
      }
      const hit = list[+u.dataset.unlearn]; if (!hit) return;
      S.learn = list.filter((x) => x !== hit); changed(); renderBotCard();
      toast(`Forgot “${hit.p}”.`);
    });
  }
  function renderAcctCard() {
    const el = $("acctBody");
    if (!el) return;
    const me = U.msgMe;
    const named = !!uname() && !U.adminAs;
    $("nameField").readOnly = named;
    $("nameHint").classList.toggle("hidden", !named);
    if (U.adminAs) { el.innerHTML = '<p class="muted small">You\'re logged in as someone else. Exit Admin mode to see your own account.</p>'; return; }
    if (!me) {
      el.innerHTML = `<p class="small">You don't have an account yet. Create one to get your <b>User ID</b>, back up your data and message people.</p><button type="button" class="btn" id="acctCreate">Create account or log in</button>`;
      return;
    }
    el.innerHTML = `<div class="me-card acct-card">
        <div class="row"><span class="muted">User ID</span><span class="tag">#${esc(me.id)}</span><button type="button" class="link-btn" id="acctCopy">Copy</button></div>
        <p class="muted small">Made when you created your account. It never changes.</p>
        <div class="row"><span class="muted">Username</span><input id="acctUname" type="text" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Pick one" value="${esc(me.username || "")}" /><button type="button" class="btn small" id="acctUnameSave">Save</button></div>
        <p class="muted small">This is also your name in the app (“Hi, ${esc(me.username || "…")}”). 3–20 letters, numbers, _ . or -, not case sensitive.</p>
        <div class="acct"><div class="small">${dataLine()}</div></div>
      </div>
      <div class="acct-sec"><div class="acct-h">🔐 Sign-in &amp; devices</div><div id="acctDevs">${acctDevs ? acctDevsHtml(acctDevs) : '<p class="muted small">Loading…</p>'}</div>
        <div class="acct-btns"><button type="button" class="btn small ghost" id="acctCode">🔑 Sign-in code</button><button type="button" class="btn small ghost" id="acctUseId">🔄 Switch account</button><button type="button" class="btn small ghost bad-text" id="acctSignOut">🚪 Sign out of this device</button></div></div>`;
    if (!acctDevs || Date.now() - acctDevs.at > 60e3) acctDevsLoad();
  }
  // Which devices the account is signed in on (2 at most) and its passkeys. Kept for a minute so the card doesn't flicker.
  let acctDevs = null;
  async function acctDevsLoad() {
    const r = await mapi("devices");
    if (r.error) { const el = $("acctDevs"); if (el && !acctDevs) el.innerHTML = `<p class="muted small">${esc(r.error)}</p>`; return; }
    acctDevs = Object.assign({ at: Date.now() }, r);
    U.msgPk = (r.passkeys || []).length; U.hasCode = !!r.hasCode; write(KEY_U, U);
    const el = $("acctDevs"); if (el) el.innerHTML = acctDevsHtml(acctDevs);
  }
  function acctDevsHtml(d) {
    const devs = d.devices || [], pks = d.passkeys || [], bio = bioName(), max = d.max || 2;
    const row = (x) => `<div class="dev-row${x.here ? " here" : ""}"><span class="dev-ic" aria-hidden="true">${devIcon(x.name)}</span><div class="dev-main"><b>${esc(x.name)}${x.here ? ' <span class="chip good">This device</span>' : ""}</b>
      <small>${x.here ? "Using it now" : `Last used ${esc(msgWhen(x.seen))}`}${x.place ? ` · near ${esc(x.place)}` : ""} · signed in ${esc(admWhen(x.added))}</small></div>${x.here ? "" : `<button type="button" class="link-btn bad-text" data-devoff="${esc(x.h)}">Sign out</button>`}</div>`;
    const pkRow = (p) => `<div class="dev-row"><span class="dev-ic" aria-hidden="true">🔑</span><div class="dev-main"><b>${esc(p.name)}</b><small>Added ${esc(admWhen(p.created))} · ${p.used ? `last used ${esc(msgWhen(p.used))}` : "not used yet"}</small></div><button type="button" class="link-btn bad-text" data-pkdel="${esc(p.id)}">Remove</button></div>`;
    return `<p class="muted small">Your account can be signed in on <b>${max} devices</b> at once. Signing in on another one asks which to sign out.</p>
      <div class="dev-list">${devs.map(row).join("")}${devs.length < max ? `<div class="dev-row open"><span class="dev-ic" aria-hidden="true">＋</span><div class="dev-main"><b>${max - devs.length} open spot</b><small>Log in on another device with your username and ${pks.length ? `${esc(bio)} or ` : ""}sign-in code.</small></div></div>` : ""}</div>
      <div class="acct-h2">${esc(bioLabel())} sign-in</div>
      ${pks.length ? `<div class="dev-list">${pks.map(pkRow).join("")}</div>` : `<p class="muted small">Off. Turn it on to sign in without typing a code. Your face or fingerprint stays on your phone.</p>`}
      ${pkOk() && pks.length < (d.maxPasskeys || 5) ? `<button type="button" class="btn small" id="acctPkAdd">🔐 ${pks.length ? (bio === "a passkey" ? "Add a passkey on this device" : `Add ${esc(bio)} on this device`) : esc(bioTurnOn())}</button>` : ""}
      ${!d.hasCode && !pks.length ? '<p class="small bad-text">You have no sign-in code or passkey yet, so you can only use this account here. Make a sign-in code to be safe.</p>' : ""}`;
  }
  async function acctDevOff(h) {
    const d = (acctDevs && acctDevs.devices || []).find((x) => x.h === h);
    openModal("Sign out that device?", `<p><b>${esc(d ? d.name : "That device")}</b> will be signed out of your account. It goes back to a fresh start the next time it's opened.</p><p class="muted small">Your data stays in your account. Sign back in there with your username and ${(U.msgPk || 0) ? "Face ID or " : ""}sign-in code.</p>`,
      [{ label: "Sign it out", cls: "danger", act: async () => {
        const r = await mapi("devoff", { h });
        if (r.error) { toast(r.error); return; }
        closeModal(); acctDevs = null; renderAcctCard(); toast("Signed out. 👋");
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
  }
  async function acctPkDel(id) {
    const p = (acctDevs && acctDevs.passkeys || []).find((x) => x.id === id);
    const last = acctDevs && (acctDevs.passkeys || []).length === 1;
    openModal("Remove this passkey?", `<p><b>${esc(p ? p.name : "This passkey")}</b> won't sign you in anymore.${last ? " You'll sign in with your sign-in code instead." : ""}</p><p class="muted small">It may still be saved on the phone (Settings → Passwords). You can delete it there too.</p>`,
      [{ label: "Remove", cls: "danger", act: async () => {
        const r = await mapi("pkdel", { id });
        if (r.error) { toast(r.error); return; }
        U.msgPk = (r.passkeys || []).length; if (!U.msgPk) U.pkHere = false; write(KEY_U, U);
        closeModal(); acctDevs = null; renderAcctCard(); toast("Passkey removed.");
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
  }
  // Sign this device out: save the latest data, leave the account, and start fresh (the look and site code stay).
  // all: "Erase everything on this device" (Settings → Backup & data), which also clears this device's look and the access code.
  function signOutHere(all) {
    const wayBack = (U.msgPk || 0) > 0 || U.hasCode !== false, who = U.msgMe ? ` (<b>${esc(uname() || "#" + U.msgMe.id)}</b>)` : "";
    openModal(all ? "Erase this device?" : "Sign out of this device?", welcomeBot(all ? `This device signs out of your account${who} and erases everything on it, including the access code. Your data stays safe in your account.` : `Your data stays in your account${who}. This device goes back to a fresh start.`) +
      `<p class="muted small">${wayBack ? `Sign back in anytime with your username and ${(U.msgPk || 0) ? "Face ID or " : ""}sign-in code.` : `Make a sign-in code first (Settings → Account → 🔑 Sign-in code), so you can sign back in.`}</p><p class="wiz-err hidden" id="soErr"></p>`,
      [{ label: all ? "Erase" : "Sign out", cls: "danger", act: async () => {
        const err = (m) => { $("soErr").textContent = m; $("soErr").classList.remove("hidden"); };
        clearTimeout(dataTimer); dataTimer = null;
        while (dataBusy) await new Promise((ok) => setTimeout(ok, 100));
        if (dataReady && (!U.dataSync || hashStr(JSON.stringify(dataPack())) !== U.dataSync.sig)) { dataBusy = true; try { await dataPush(); } finally { dataBusy = false; } }
        const r = await mapi("devoff", { h: "here" });
        if (r.error && r.status !== 404) { err(r.error); return; }
        try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); const sub = reg && reg.pushManager && (await reg.pushManager.getSubscription()); if (sub) await sub.unsubscribe(); } catch (_) { /* nothing to undo */ }
        wipeDevice(all);
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
  }
  // Everything the site saved on this device (the look and access code stay unless all), then a fresh start.
  // The reset marker stays so the one-time wipe doesn't run again.
  function wipeDevice(all) {
    try { Object.keys(localStorage).filter((k) => /^(timebank-|time-calculator-|timecalc-)/.test(k) && k !== "timebank-reset" && (all || (k !== KEY_L && !/^timecalc-/.test(k)))).forEach((k) => localStorage.removeItem(k)); } catch (_) { /* storage blocked */ }
    const go = () => location.reload();
    // Erasing everything also takes off the pay stub reader, if it was downloaded (waits at most a moment for it).
    if (all) Promise.race([dropStubReader(), new Promise((ok) => setTimeout(ok, 800))]).then(go, go);
    else go();
  }
  const dataLine = () => {
    const me = U.msgMe || {};
    if (!me.id) return "";
    return `☁️ Your data is saved to the server under #${esc(me.id)}${U.dataSync ? ` (last matched ${esc(msgWhen(U.dataSync.updated))})` : ""}. ${U.isAdmin ? "You're the <b>Admin</b>: the Admin panel is in <b>More → 🛠 Admin</b>." : "The Admin can see and change it."}`;
  };
  async function showCode() {
    const me = U.msgMe || {};
    const r = await mapi("code");
    if (r.error) { toast(r.error); return; }
    U.hasCode = true; write(KEY_U, U); if (acctDevs) acctDevs.hasCode = true;
    openModal("Your sign-in code", `<p>To open your account on another device, tap <b>Log in</b> there and enter your ${me.username ? "username" : "ID"} and this code.</p>
      <div class="signin-box">${me.username ? `<div><span class="muted">Username</span><b>${esc(me.username)}</b></div>` : ""}<div><span class="muted">ID</span><b>#${esc(me.id)}</b></div><div><span class="muted">Code</span><b>${esc(r.code)}</b></div></div>
      <p class="muted small">Keep the code private: anyone with your username and code can open your account. Making a new code stops the old one from working. Your account can be on 2 devices at once.</p>`,
      [{ label: "Copy", act: () => copyText(`Timely${me.username ? `\nUsername ${me.username}` : ""}\nUser ID #${me.id}\nSign-in code ${r.code}`, "Copied.") }, { label: "Done", cls: "ghost", act: closeModal }]);
  }
  function useIdModal(done) {
    const req = !S.setupDone && document.body.classList.contains("wizard-mode");
    loginModal({ title: U.msgMe ? "Log in to another account" : "Log in", done, req, backLabel: "Cancel", back: () => { closeModal(); if (done && !S.setupDone) wizard(0); } });
  }
  /* ---------- Admin panel (More → 🛠 Admin) ---------- */
  const KEY_HOME = "timebank-admin-home"; // the Admin's own data while logged in as someone else
  let admTimer = null, admSig = null;
  // The Admin tab in More: only admins see it. It's locked until the PIN is entered, and every change needs it.
  // Numbers count up to their value (skipped when the phone asks for less motion).
  function countUp(root) {
    if (noFx()) return;
    root.querySelectorAll("[data-count]").forEach((el) => {
      const to = +el.dataset.count, fmt = el.dataset.fmt, t0 = performance.now(), dur = 650;
      if (!to) return;
      const show = (v) => { el.textContent = fmt === "money" ? T.money(v) : String(Math.round(v)); };
      const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); show(to * e); if (k < 1) requestAnimationFrame(step); else show(to); };
      show(0); requestAnimationFrame(step);
    });
  }
  function moreAdminPaint() {
    const b = $("moreAdminBtn"); if (b) b.classList.toggle("hidden", !U.isAdmin);
    if (!U.isAdmin && U.sub === "admin") { U.sub = "setup"; if (U.tab === "more") showTab("more", "setup"); }
  }
  let admTick = null, admCache = null, admShow = { logins: 15, log: 15, probs: 8 }, admQ = "";
  const admOpen = () => U.tab === "more" && U.sub === "admin" && !document.hidden;
  function admLockPaint() {
    const t = $("admLockTxt"); if (!t) return;
    const left = admUntil - Date.now();
    if (left <= 0) { t.textContent = "🔒 Locked"; return; }
    const m = Math.floor(left / 60e3), sec = Math.floor(left / 1000) % 60;
    t.textContent = `🔓 Unlocked · locks in ${m}:${String(sec).padStart(2, "0")}`;
  }
  const ADM_KIND = { "opened the app": "🟢", "created account": "🆕", "signed in on a new phone": "🔑", "wrong sign-in code": "⚠️", locked: "🔒", "signed out": "🚪", "turned on Face ID / fingerprint sign-in": "🔐", "removed a passkey": "🔐" };
  const admKindIc = (k) => ADM_KIND[k] || (/^signed in/.test(k) ? (/passkey|Face ID/.test(k) ? "🔐" : "🔑") : /^signed out/.test(k) ? "🚪" : "•");
  const admName = (p) => p ? (p.username || "#" + p.id) : "?";
  const admWhen = (ms) => new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  function admLoginRow(x, withName) {
    return `<div class="adm-line"><span class="adm-ic" aria-hidden="true">${admKindIc(x.kind)}</span><div class="adm-lm"><b>${withName ? `${esc(admName(x.user))} ` : ""}${esc(x.kind)}</b><small>${esc([x.device, x.place].filter(Boolean).join(" · ") || "Unknown device")}</small></div><span class="adm-when">${esc(admWhen(x.at))}</span></div>`;
  }
  function admLogRow(x) {
    return `<div class="adm-line"><span class="adm-ic" aria-hidden="true">📝</span><div class="adm-lm"><b>${esc(admName(x.admin))} ${esc(x.action)}${x.target ? ` → ${esc(admName(x.target))}` : ""}</b>${x.detail ? `<small>${esc(x.detail)}</small>` : ""}</div><span class="adm-when">${esc(admWhen(x.at))}</span></div>`;
  }
  function admInviteRow(x) {
    const st = x.status === "open" ? `<span class="chip good">Open · ${esc(x.expires - Date.now() < 864e5 ? "expires today" : `${Math.ceil((x.expires - Date.now()) / 864e5)} days left`)}</span>`
      : x.status === "used" ? `<span class="chip">Used by ${esc(admName(x.usedBy))}${x.usedAt ? ` · ${esc(admWhen(x.usedAt))}` : ""}</span>`
      : `<span class="chip muted">${x.status === "expired" ? "Expired" : "Canceled"}</span>`;
    return `<div class="adm-line"><span class="adm-ic" aria-hidden="true">🎟️</span><div class="adm-lm"><b>${esc(x.label || "Invite")}</b><small>Made ${esc(admWhen(x.created))}</small>${st}</div>${x.status === "open" ? `<button type="button" class="link-btn" data-inv-cancel="${esc(x.id)}">Cancel</button>` : ""}</div>`;
  }
  // A person's devices: which ones (2 at most) they're signed in on, where, and when each was last used.
  const admDevLine = (d) => `<small class="adm-dev">${devIcon(d.name)} <b>${esc(d.name)}</b>${d.place ? ` · ${esc(d.place)}` : ""} · ${esc(msgWhen(d.seen))}</small>`;
  function admPersonRow(u, me) {
    const devs = u.devices || [], max = (admCache && admCache.us && admCache.us.maxDevices) || 2;
    const badges = [u.locked ? '<span class="chip bad">🔒 Sign-in locked</span>' : "", !u.updated ? '<span class="chip muted">No data yet</span>' : "", u.admin ? '<span class="chip">Admin</span>' : "", u.simple ? '<span class="chip simple-chip">Simple mode</span>' : "",
      `<span class="chip${devs.length >= max ? "" : " muted"}">${devs.length} of ${max} devices</span>`, u.passkeys ? `<span class="chip">🔐 ${u.passkeys === 1 ? "Face ID on" : `${u.passkeys} passkeys`}</span>` : ""].join("");
    return `<button type="button" class="adm-person-row" data-admin="${esc(u.id)}" data-q="${esc((admName(u) + " " + u.id + " " + devs.map((d) => d.name + " " + (d.place || "")).join(" ")).toLowerCase())}">
      ${avatarHtml(u, "sm")}<span class="adm-pm"><b>${esc(u.username || "No username")}${u.id === me ? " (you)" : ""} <span class="muted">#${esc(u.id)}</span></b>
      ${devs.length ? devs.map(admDevLine).join("") : `<small>${u.device ? "Not signed in on any device" : "No sign-ins recorded yet"}</small>`}${badges ? `<span class="adm-badges">${badges}</span>` : ""}</span>
      <span class="adm-when">${u.seen ? esc(msgWhen(u.seen)) : ""}</span></button>`;
  }
  /* Admin: problems from everyone's phones (errors the app caught and reports people sent). */
  let admGoProb = false;
  function admScrollProb() { const c = $("admProblems"); if (c && c.offsetParent) { admGoProb = false; c.scrollIntoView({ block: "start", behavior: noFx() ? "auto" : "smooth" }); c.classList.add("adm-flash"); setTimeout(() => c.classList.remove("adm-flash"), 1600); } }
  const admProbWho = (x) => (x.kind === "server" ? "the server" : (x.users || []).map((p) => (p.gone ? "a removed account" : p.username || "#" + p.id)).join(", ") || "someone");
  function admProbRow(x) {
    return `<button type="button" class="adm-line adm-prob${x.status === "fixed" ? " fixed" : ""}" data-prob="${x.id}"><span class="adm-ic" aria-hidden="true">${x.status === "fixed" ? "✅" : x.kind === "report" ? "💬" : x.kind === "server" ? "🖥️" : "🐞"}</span>
      <span class="adm-lm"><b>${esc(x.msg)}</b><small>${x.n > 1 ? `<b>×${x.n}</b> · ` : ""}${esc(admProbWho(x))}${x.ver ? ` · v${esc(x.ver)}` : ""}${x.detail && x.detail.screen ? ` · ${esc(x.detail.screen)}` : ""}</small></span>
      <span class="adm-when">${esc(x.status === "fixed" ? "fixed" : admWhen(x.last))}</span></button>`;
  }
  function admProblem(id) {
    const list = (admCache && admCache.pr && admCache.pr.problems) || [], x = list.find((p) => p.id === id);
    if (!x) { toast("That problem is already gone."); return; }
    const d = x.detail || {};
    const row = (k, v) => (v ? `<div class="adm-kv"><span class="muted">${k}</span><span>${v}</span></div>` : "");
    openModal(x.kind === "report" ? "💬 Problem report" : x.kind === "server" ? "🖥️ Server problem" : "🐞 Error", `<p><b>${esc(x.msg)}</b></p>
      ${d.note ? `<p class="adm-note">${esc(d.note)}</p>` : ""}
      <div class="adm-kvs">${row("Who", esc(admProbWho(x)))}${row("How often", x.n > 1 ? `${x.n} times` : "Once")}${row("First", esc(admWhen(x.first)))}${row("Last", esc(admWhen(x.last)))}${row("Version", x.ver ? esc(x.ver) : "")}${row("Device", esc(d.device || ""))}${row("Screen", esc(d.screen || ""))}${row("Where", d.where ? `<code>${esc(d.where)}</code>` : "")}${row("Status", x.status === "fixed" ? `Fixed ${esc(admWhen(x.fixedAt))}` : "Open")}</div>
      ${(d.crumbs || []).length ? `<p class="muted small">Last taps before it happened:</p><ol class="adm-crumbs">${d.crumbs.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>` : ""}
      ${d.stack ? `<details class="adm-stack"><summary>Technical details</summary><pre>${esc(d.stack)}</pre></details>` : ""}`,
      [x.status === "fixed" ? { label: "Open it again", cls: "ghost", act: () => admProbOp("reopen", id) } : { label: "✅ Mark fixed", act: () => admProbOp("fix", id) },
        { label: "Copy", cls: "ghost", act: () => copyText(`${x.msg}\n${d.note ? d.note + "\n" : ""}v${x.ver || "?"} · ${d.device || ""} · ${d.screen || ""}\n${d.where || ""}\n${(d.crumbs || []).join(" > ")}\n${d.stack || ""}`, "Copied.") },
        { label: "Delete", cls: "danger", act: () => admProbOp("delete", id) }, { label: "Close", cls: "ghost", act: closeModal }]);
  }
  async function admProbOp(op, pid) {
    const r = await aapi("problems", { op, pid });
    if (r.error) { toast(r.error); return; }
    if (admCache) { admCache.pr = r; if (admCache.ov && admCache.ov.stats) admCache.ov.stats.problems = (r.problems || []).filter((p) => p.status === "open").length; }
    closeModal(); renderAdminPanel();
    toast({ fix: "Marked fixed. ✅", reopen: "Open again.", delete: "Deleted.", clear: "Cleared the fixed ones." }[op]);
  }
  /* Admin: backups of everyone's data (made by the server once a week, or by hand), and putting one person's data back. */
  const BK_KIND = { weekly: ["🗓️", "Weekly"], manual: ["💾", "Made by hand"], before: ["🛟", "Before a restore"] };
  const admBkKind = (b) => BK_KIND[b.kind] || BK_KIND.manual;
  const admBkSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((+n || 0) / 1024))} KB`);
  const admBkWhen = (ms) => new Date(ms).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  // When the newest weekly backup is over 8 days old: its time (else 0).
  function admBkLate(bk) {
    const w = (bk.backups || []).filter((b) => b.kind === "weekly");
    return w.length && w[0].at < Date.now() - 8 * 864e5 ? w[0].at : 0;
  }
  // How long ago, in calendar days: today, yesterday, 3 days ago, 2 weeks ago.
  function admBkAge(ms) {
    const a = new Date(ms), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
    const d = Math.round((b - a) / 864e5);
    return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 14 ? `${d} days ago` : `${Math.round(d / 7)} weeks ago`;
  }
  function admBkRow(b, pick) {
    const [ic, kind] = admBkKind(b), tag = pick ? "button" : "div";
    return `<${tag}${pick ? ` type="button" data-bkey="${esc(b.key)}"` : ""} class="adm-line adm-bk"><span class="adm-ic" aria-hidden="true">${ic}</span>
      <span class="adm-lm"><b>${esc(admBkWhen(b.at))}</b><small>${esc(kind)} · ${b.people} ${b.people === 1 ? "person" : "people"} · ${esc(admBkSize(b.bytes))}</small></span>
      <span class="adm-when">${esc(admBkAge(b.at))}${pick ? ' <span aria-hidden="true">›</span>' : ""}</span></${tag}>`;
  }
  function admBackupsCard(bk) {
    const list = bk.backups || [], k = bk.keep || { weekly: 8, manual: 4, before: 4 };
    const next = bk.next ? new Date(bk.next) : null;
    const when = next ? `every ${next.toLocaleDateString([], { weekday: "long" })} around ${next.toLocaleTimeString([], { hour: "numeric" })}` : "once a week";
    const body = bk.error ? `<p class="muted small">${esc(bk.error)}</p>`
      : `<p class="muted small">The server saves a copy of everyone's data ${esc(when)}, kept apart from the database. It keeps the newest ${k.weekly} weekly copies (about ${Math.round(k.weekly / 4.3)} months), your last ${k.manual} made by hand, and ${k.before} made just before a restore. To put someone's data back, tap them in People, then <b>Restore from a backup</b>.</p>
        <div>${list.map((b) => admBkRow(b)).join("") || '<p class="muted small">No backups yet. The server makes the first one at its next hourly check, or tap Back up now.</p>'}</div>
        ${next ? `<p class="muted small">Next weekly backup: ${esc(admBkWhen(+next).replace(/:00(?=\s?[AP]M)/i, ""))}.</p>` : ""}`;
    return `<div class="card adm-card" id="admBackups"><div class="adm-card-h"><h2>💾 Backups</h2>${bk.error && bk.status === 503 ? "" : '<button type="button" class="btn small" id="admBkNow">Back up now</button>'}</div>${body}</div>`;
  }
  async function admBackupNow(btn) {
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = "Backing up…";
    const r = await aapi("backups", { op: "now" });
    btn.disabled = false; btn.textContent = "Back up now";
    if (r.error) { toast(r.error); return; }
    if (admCache) admCache.bk = r;
    renderAdminPanel();
    toast(`Backed up. 💾 ${r.made.people} ${r.made.people === 1 ? "person" : "people"}, ${admBkSize(r.made.bytes)}.`);
  }
  // Pick a backup, see what's different, then put this person's saved data back the way it was.
  async function adminRestore(u) {
    let bk = admCache && admCache.bk;
    if (!bk || bk.error) bk = await aapi("backups");
    if (bk.error) { toast(bk.error); return; }
    if (admCache) admCache.bk = bk;
    const list = bk.backups || [], who = admName(u);
    if (!list.length) { toast("There are no backups yet. Tap Back up now in the Backups card to make one."); return; }
    openModal(`Restore ${who}`, `<p class="small">Pick a backup. You'll see what's in it before anything changes.</p>
      <div class="adm-bk-pick">${list.map((b) => admBkRow(b, true)).join("")}</div><p class="wiz-err hidden" id="bkErr"></p>`,
      [{ label: "Cancel", cls: "ghost", act: closeModal }]);
    const box = $("modalBody");
    box.querySelectorAll("[data-bkey]").forEach((b) => b.addEventListener("click", () => adminRestorePeek(u, list.find((x) => x.key === b.dataset.bkey))));
  }
  async function adminRestorePeek(u, b) {
    if (!b) return;
    const err = (m) => { const e = $("bkErr"); if (e) { e.textContent = m; e.classList.remove("hidden"); } else toast(m); };
    const p = await aapi("restore", { id: u.id, key: b.key });
    if (p.error) { err(p.error); return; }
    const who = admName(u), then = p.then || {}, now = p.now;
    const rows = [["bills", "Bills"], ["days", "Calendar days changed"], ["stubs", "Pay stubs"], ["goals", "Savings goals"], ["reminders", "Reminders"]];
    const cell = (v, o) => `<td${now && v !== o ? ' class="diff"' : ""}>${esc(String(v))}</td>`;
    const table = `<table class="adm-cmp"><thead><tr><th></th><th>In the backup</th><th>Now</th></tr></thead><tbody>
      <tr><th>Name</th>${cell(then.name || "—", now ? now.name || "—" : "")}<td>${now ? esc(now.name || "—") : "—"}</td></tr>
      ${rows.map(([k, l]) => `<tr><th>${l}</th>${cell(then[k] || 0, now ? now[k] || 0 : 0)}<td>${now ? now[k] || 0 : "—"}</td></tr>`).join("")}
      <tr><th>Last saved</th><td>${then.updated ? esc(admWhen(then.updated)) : "—"}</td><td>${now && now.updated ? esc(admWhen(now.updated)) : "—"}</td></tr></tbody></table>`;
    const [, kind] = admBkKind(b);
    const intro = `<p class="small">Backup from <b>${esc(admBkWhen(p.at || b.at))}</b> (${esc(kind.toLowerCase())}).</p>`;
    if (p.same) {
      openModal(`Restore ${who}`, `${intro}${table}<p class="small adm-note">${esc(who)}'s data is the same as in this backup, so there's nothing to put back.</p>`,
        [{ label: "Pick another", cls: "ghost", act: () => adminRestore(u) }, { label: "Close", cls: "ghost", act: closeModal }]);
      return;
    }
    openModal(`Restore ${who}`, `${intro}${table}
      <p class="small">${esc(who)}'s settings, balances, bills, calendar, pay stubs, goals and reminders go back to how they were in this backup. Anything changed since then is replaced${u.id === (U.msgMe || {}).id ? "" : ". Their phone loads it the next time the site opens"}.</p>
      <p class="muted small">A backup of everyone's data as it is now is made first, so you can undo this by restoring that one (it shows as “Before a restore”).</p><p class="wiz-err hidden" id="bkErr"></p>`,
      [{ label: "♻️ Restore this backup", act: async (btn) => {
        if (U.adminAs && U.adminAs.id === u.id) await adminExit(true); // save what's open first, so the restore isn't overwritten
        const w = await aapi("restore", { id: u.id, key: b.key, op: "go" });
        if (w.error) { err(w.error); return; }
        closeModal();
        toast(`Restored ${who}'s data from ${new Date(p.at || b.at).toLocaleDateString([], { month: "short", day: "numeric" })}. ♻️`);
        if (u.id === (U.msgMe || {}).id) dataPull();
        admCache = null; renderAdminPanel(true);
      } }, { label: "Pick another", cls: "ghost", act: () => adminRestore(u) }, { label: "Cancel", cls: "ghost", act: closeModal }]);
  }
  async function renderAdminPanel(force) {
    const el = $("adminPanel"); if (!el) return;
    moreAdminPaint();
    if (!U.isAdmin) { el.innerHTML = ""; return; }
    clearInterval(admTick);
    if (admUntil <= Date.now()) {
      el.innerHTML = `<div class="card adm-locked">${timely("t-float")}<h2>Admin panel is locked</h2>
        <p class="muted">${U.pinSet === false ? "Create your 4-digit admin PIN first. Every admin action needs it." : "Enter your 4-digit PIN. It stays unlocked for 15 minutes while you use it."}</p>
        <button type="button" class="btn" id="admUnlock">${U.pinSet === false ? "Create PIN" : "🔓 Unlock"}</button></div>`;
      return;
    }
    if (!admCache || force) {
      if (!admCache) el.innerHTML = `<div class="card"><div class="skel"></div><div class="skel"></div><div class="skel short"></div></div>`;
      const [ov, us, iv, lg, lo, pr, bk] = await Promise.all([aapi("overview"), aapi("users"), aapi("invite", {}), aapi("logins", {}), aapi("log"), aapi("problems"), aapi("backups")]);
      if (ov.error || us.error) { el.innerHTML = `<div class="card"><p class="muted">${esc(ov.error || us.error)}</p><button type="button" class="btn small" id="admRetry">Try again</button></div>`; return; }
      admCache = { ov, us, iv, lg, lo, pr, bk, at: Date.now() };
    }
    const { ov, us, iv, lg, lo } = admCache, pr = admCache.pr || {}, bk = admCache.bk || {}, st = ov.stats || {}, me = (U.msgMe || {}).id;
    const probs = pr.problems || [], openProbs = probs.filter((p) => p.status === "open"), fixedProbs = probs.length - openProbs.length;
    const tile = (n, label, cls) => `<div class="adm-stat ${cls || ""}"><b data-count="${+n || 0}">${+n || 0}</b><span>${label}</span></div>`;
    const locked = (us.users || []).filter((u) => u.locked);
    const alerts = [
      ...locked.map((u) => `<div class="adm-alert bad">🔒 <span><b>${esc(admName(u))}</b> is locked after 5 wrong sign-in codes.</span><button type="button" class="btn small" data-approve="${esc(u.id)}">Approve</button></div>`),
      st.users >= ov.maxUsers ? `<div class="adm-alert">👥 <span>The site is full (${st.users} of ${ov.maxUsers}). New invite codes can't be used until you remove someone.</span></div>` : "",
      st.bad ? `<div class="adm-alert">⚠️ <span>${st.bad} wrong sign-in ${st.bad === 1 ? "try" : "tries"} in the last 24 hours. See Sign-in history.</span></div>` : "",
      openProbs.length ? `<div class="adm-alert">🐞 <span>${openProbs.length} open problem${openProbs.length === 1 ? "" : "s"}${openProbs.some((p) => p.kind === "server") ? "" : " from people's phones"}.</span><button type="button" class="btn small" id="admProbGo">See</button></div>` : "",
      admBkLate(bk) ? `<div class="adm-alert">💾 <span>The weekly backup is late. The last one was ${esc(admWhen(admBkLate(bk)))}.</span><button type="button" class="btn small" id="admBkGo">See</button></div>` : "",
    ].join("");
    el.innerHTML = `
      <div class="card adm-head"><div><h2>${ico("shield")} Admin panel</h2><span class="small" id="admLockTxt"></span></div>
        <div class="adm-head-btns"><button type="button" class="icon-btn" id="admRefresh" aria-label="Refresh">↻</button><button type="button" class="btn small ghost" id="admPinChange">Change PIN</button><button type="button" class="btn small" id="admLock">Lock</button></div></div>
      <div class="adm-stats">${tile(st.users, `People (of ${ov.maxUsers})`)}${tile(st.active, "Active today")}${tile(st.visits, "Visits (24h)")}${tile(st.msgs, "Messages (24h)")}${tile(st.sbills, "Shared bills")}${tile(st.ious, "Borrowed Funds (open)")}${tile(st.invites, "Open invites")}${tile(st.bad, "Failed sign-ins", st.bad ? "bad" : "")}${tile(openProbs.length, "Open problems", openProbs.length ? "bad" : "")}</div>
      ${alerts ? `<div class="adm-alerts">${alerts}</div>` : ""}
      <div class="card adm-card"><div class="adm-card-h"><h2>${ico("user")} People</h2><button type="button" class="btn small ghost" id="admTrySimple" title="See Simple mode on this phone for 5 minutes. Nothing is saved to your account.">Try Simple mode</button></div>
        <input type="search" class="adm-bq" id="admQ" placeholder="Search a name or ID" value="${esc(admQ)}" autocomplete="off" />
        <div id="admPeople">${(us.users || []).map((u) => admPersonRow(u, me)).join("")}</div>
        <p class="muted small">Each person can be signed in on ${(us.maxDevices || 2)} devices: both are listed, with roughly where and when each was last used. Tap someone to sign a device out, log in as them, edit their data, see their bills and sign-ins, or give them a new sign-in code.</p></div>
      <div class="card adm-card" id="admProblems"><div class="adm-card-h"><h2>🐞 Problems</h2>${fixedProbs ? '<button type="button" class="link-btn" id="admProbClear">Clear fixed</button>' : ""}</div>
        <p class="muted small">Errors the app caught on people's phones, problems they reported (Settings → App), and the server's own (like a backup that didn't work). The same error shows once, with how many times it happened.</p>
        <div>${probs.slice(0, admShow.probs).map(admProbRow).join("") || '<p class="muted small">No problems. 🎉</p>'}</div>
        ${probs.length > admShow.probs ? '<button type="button" class="link-btn" data-more="probs">Show more</button>' : ""}</div>
      <div class="card adm-card"><div class="adm-card-h"><h2>${ico("ticket")} Invite codes</h2><button type="button" class="btn small" id="admInvNew">+ New invite</button></div>
        <p class="muted small">New people need one to make an account. Each code works once.</p>
        <div>${(iv.invites || []).slice(0, 12).map(admInviteRow).join("") || '<p class="muted small">No invites yet.</p>'}</div></div>
      <div class="card adm-card"><div class="adm-card-h"><h2>${ico("wrench")} Tools</h2></div>
        <div class="adm-tools"><button type="button" class="adm-tool" data-tool="bills"><span>🧾</span>All bills</button><button type="button" class="adm-tool" data-tool="icons"><span>🎨</span>Bill icons</button><button type="button" class="adm-tool" data-tool="broadcast"><span>📣</span>Message everyone</button></div></div>
      ${admBackupsCard(bk)}
      <div class="card adm-card"><div class="adm-card-h"><h2>${ico("timer")} Sign-in history</h2></div>
        <p class="muted small">When people open the app or sign in, from what device, and roughly where. Kept 4 months.</p>
        <div>${(lg.logins || []).slice(0, admShow.logins).map((x) => admLoginRow(x, true)).join("") || '<p class="muted small">Nothing yet.</p>'}</div>
        ${(lg.logins || []).length > admShow.logins ? '<button type="button" class="link-btn" data-more="logins">Show more</button>' : ""}</div>
      <div class="card adm-card"><div class="adm-card-h"><h2>${ico("list")} Admin log</h2></div>
        <p class="muted small">Everything done in the admin panel or while logged in as someone. Kept 12 months.</p>
        <div>${(lo.log || []).slice(0, admShow.log).map(admLogRow).join("") || '<p class="muted small">Nothing yet.</p>'}</div>
        ${(lo.log || []).length > admShow.log ? '<button type="button" class="link-btn" data-more="log">Show more</button>' : ""}</div>`;
    admFilter();
    countUp(el);
    admLockPaint();
    if (admGoProb) setTimeout(admScrollProb, 80);
    admTick = setInterval(() => {
      if (!admOpen()) { clearInterval(admTick); return; }
      admLockPaint();
      if (admUntil <= Date.now()) { admCache = null; renderAdminPanel(); }
    }, 1000);
  }
  function admFilter() {
    const v = admQ.trim().toLowerCase();
    qsa("#admPeople [data-q]").forEach((r) => r.classList.toggle("hidden", !!v && !r.dataset.q.includes(v)));
  }
  function adminInviteNew() {
    openModal("New invite code", `<label class="field"><span>Who is it for? (optional)</span><input id="invLabel" type="text" maxlength="40" placeholder="Like: Alex from work" /></label>
      <label class="field"><span>Works for</span><select id="invDays"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>7 days</option><option value="30">30 days</option></select></label>
      <p class="q">Starts in</p>
      <div class="seg wide" id="invMode" role="radiogroup"><button type="button" class="active" data-imode="default" role="radio" aria-checked="true">Default mode</button><button type="button" data-imode="simple" role="radio" aria-checked="false">Simple mode</button></div>
      <div id="invSimple" class="hidden"><p class="muted small">Simple mode: just Time and Bills, bigger text and buttons, no messages. They only type the code (and a name if they like). They or you can turn it off later.</p>
        <label class="field"><span>Text size</span><select id="invSize"><option value="m">Normal</option><option value="l" selected>Big</option><option value="xl">Bigger</option></select></label>
        <p class="q">Tabs</p>${simpleTabsSeg("invTabs", "both")}</div>
      <p class="muted small">The code works once. Send it privately.</p><p class="wiz-err hidden" id="invErr"></p>`,
    [{ label: "Make code", act: async () => {
      const simple = !!qs('#invMode [data-imode="simple"].active');
      const stabs = (qs("#invTabs [data-stabs].active") || {}).dataset ? qs("#invTabs [data-stabs].active").dataset.stabs : "both";
      const r = await aapi("invite", Object.assign({ op: "create", label: $("invLabel").value.trim(), days: +$("invDays").value }, simple ? { mode: "simple", tsize: $("invSize").value, stabs } : {}));
      if (r.error) { $("invErr").textContent = r.error; $("invErr").classList.remove("hidden"); return; }
      const until = new Date(r.expires).toLocaleDateString([], { month: "short", day: "numeric" });
      const msg = `You're invited to Timely!\n1. Open ${location.origin + location.pathname}\n2. Enter the site's access code\n3. Tap "Enter invite code" and type ${r.code}\nIt works once, until ${until}.`;
      admCache = null;
      openModal("Invite code ready", `<div class="signin-box invite-code"><div><span class="muted">Invite code</span><b>${esc(r.code)}</b></div><div><span class="muted">Works until</span><b>${esc(until)}</b></div>${r.mode === "simple" ? `<div><span class="muted">Starts in</span><b>Simple mode${r.stabs === "time" ? " · Time only" : r.stabs === "bills" ? " · Bills only" : ""}</b></div>` : ""}</div>
        <p class="muted small">This is the only time the code is shown. Copy it now. You can cancel it later in the list.</p>`,
        [{ label: "Copy invite", act: () => copyText(msg, "Copied. Send it privately.") }, ...(navigator.share ? [{ label: "Share", cls: "ghost", act: () => navigator.share({ text: msg }).catch(() => {}) }] : []), { label: "Done", cls: "ghost", act: () => { closeModal(); renderAdminPanel(true); } }]);
    } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    $("invMode").addEventListener("click", (e) => {
      const b = e.target.closest("[data-imode]"); if (!b) return;
      qsa("#invMode [data-imode]").forEach((x) => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", String(on)); });
      $("invSimple").classList.toggle("hidden", b.dataset.imode !== "simple");
    });
    wireSimpleTabsSeg("invTabs", () => {});
    setTimeout(() => $("invLabel") && $("invLabel").focus(), 50);
  }
  function adminBroadcast() {
    openModal("Message everyone", `<label class="field"><span>Message</span><input id="bcText" type="text" maxlength="200" placeholder="Like: The site is updating tonight" /></label>
      <p class="muted small">It goes in everyone's Notifications, and pops up on phones with notifications turned on.</p><p class="wiz-err hidden" id="bcErr"></p>`,
    [{ label: "Send to everyone", act: async () => {
      const text = $("bcText").value.trim();
      if (!text) { $("bcErr").textContent = "Write something to send."; $("bcErr").classList.remove("hidden"); return; }
      const r = await aapi("broadcast", { text });
      if (r.error) { $("bcErr").textContent = r.error; $("bcErr").classList.remove("hidden"); return; }
      closeModal(); toast(`Sent to ${r.sent} ${r.sent === 1 ? "person" : "people"}. ${r.delivered} got a phone notification.`); admCache = null; renderAdminPanel(true);
    } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    setTimeout(() => $("bcText") && $("bcText").focus(), 50);
  }
  async function adminApprove(id) {
    const c = await aapi("code", { id });
    if (c.error) { toast(c.error); return; }
    admCache = null; renderAdminPanel(true);
    openModal(`#${id} is unlocked`, `<div class="signin-box"><div><span class="muted">User ID</span><b>#${esc(id)}</b></div><div><span class="muted">New sign-in code</span><b>${esc(c.code)}</b></div></div><p class="muted small">Give these to them privately. Their old code doesn't work anymore.</p>`,
      [{ label: "Copy", act: () => copyText(`Timely\nUser ID #${id}\nSign-in code ${c.code}`, "Copied.") }, { label: "Done", cls: "ghost", act: closeModal }]);
  }
  async function adminLogins(u) {
    const r = await aapi("logins", { id: u.id });
    if (r.error) { toast(r.error); return; }
    openModal(`${admName(u)}'s sign-ins`, `<div class="adm-hist">${(r.logins || []).map((x) => admLoginRow(x, false)).join("") || '<p class="muted small">Nothing recorded yet.</p>'}</div>`,
      [{ label: "Back", cls: "ghost", act: () => adminUserMenu(u.id) }, { label: "Close", cls: "ghost", act: closeModal }]);
  }
  function wireAdminPanel() {
    const el = $("adminPanel"); if (!el) return;
    el.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.id === "admUnlock") { if (await pinPad(U.pinSet === false ? "setup" : "unlock")) renderAdminPanel(true); return; }
      if (t.id === "admRetry" || t.id === "admRefresh") { t.classList.add("spin"); await renderAdminPanel(true); return; }
      if (t.id === "admLock") { await pinApi({ op: "lock" }); admUntil = 0; admCache = null; renderAdminPanel(); toast("Admin panel locked. 🔒"); return; }
      if (t.id === "admPinChange") { await pinPad("change"); admLockPaint(); return; }
      if (t.id === "admInvNew") { adminInviteNew(); return; }
      if (t.id === "admTrySimple") { simpleTryStart(); return; }
      if (t.dataset.invCancel) { if (!confirm("Cancel this invite code? It stops working.")) return; const r = await aapi("invite", { op: "revoke", id: t.dataset.invCancel }); if (r.error) toast(r.error); admCache = null; renderAdminPanel(true); return; }
      if (t.dataset.approve) { adminApprove(t.dataset.approve); return; }
      if (t.dataset.prob) { admProblem(+t.dataset.prob); return; }
      if (t.id === "admProbGo") { admScrollProb(); return; }
      if (t.id === "admBkGo") { const c = $("admBackups"); if (c) c.scrollIntoView({ block: "start", behavior: noFx() ? "auto" : "smooth" }); return; }
      if (t.id === "admBkNow") { admBackupNow(t); return; }
      if (t.id === "admProbClear") { if (!confirm("Clear every problem marked fixed?")) return; admProbOp("clear", 0); return; }
      if (t.dataset.admin) { adminUserMenu(t.dataset.admin); return; }
      if (t.dataset.more) { admShow[t.dataset.more] += 40; renderAdminPanel(); return; }
      if (t.dataset.tool === "bills") adminBills(null);
      else if (t.dataset.tool === "icons") billIconModal(null);
      else if (t.dataset.tool === "broadcast") adminBroadcast();
    });
    el.addEventListener("input", (e) => { if (e.target.id === "admQ") { admQ = e.target.value; admFilter(); } });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && U.isAdmin && admOpen()) renderAdminPanel(true); });
  }
  function dataSummary(d) {
    if (!d || !d.S || !Object.keys(d.S).length) return "<b>No data saved yet.</b> This person hasn't opened the new version, so the server has nothing for them. Their data uploads the next time they open the site.";
    const s = d.S || {}, b = s.balances || {}, days = d.DAYS || {};
    const dur = (m) => T.fmtDur(+m || 0);
    return `<b>${esc(s.name || "No name")}</b>${s.setupDone ? "" : " · setup not finished"}<br>
      UPT ${dur(b.upt)} · Flexible PTO ${dur(b.flex)} · Standard PTO ${dur(b.standard)}<br>
      ${(s.bills || []).length} bills · ${Object.keys(days).length} calendar days · ${(s.reminders || []).length} reminders${s.pay && +s.pay.base ? ` · ${T.money(+s.pay.base)}/hr` : ""}`;
  }
  /* Admin: everyone's bills, and who each shared bill is shared with (read only). */
  async function adminBills(id) {
    const r = await aapi("bills", id ? { id } : {});
    if (r.error) { toast(r.error); return; }
    const me = (U.msgMe || {}).id;
    const SH = {}; (r.shared || []).forEach((x) => { SH[x.id] = x; });
    const nameOf = (p) => p ? (p.username || "#" + p.id) : "?";
    const ppl = {}; (r.users || []).forEach((u) => { ppl[u.id] = u; }); (r.shared || []).forEach((x) => (x.with || []).forEach((p) => { ppl[p.id] = ppl[p.id] || p; }));
    const who = (pid) => nameOf(ppl[pid] || { id: pid });
    const freqTxt = (b) => { try { return dueWordsC(b); } catch (_) { return ""; } };
    const facts = (b) => [M(+b.amount || 0), b.freq === "check" ? "every paycheck" : `due ${freqTxt(b)}`, b.autopay ? "autopay" : "", b.balance != null ? `${M(b.balance)} left` : ""].filter(Boolean).join(" · ");
    const link = (b) => b.link ? ` <a class="adm-blink" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">🔗 pay link</a>` : "";
    const withTxt = (x, owner) => {
      const others = (x.with || []).filter((p) => p.id !== owner);
      const names = others.map((p) => `<span class="adm-who">${avatarHtml(p, "xs")}${esc(nameOf(p))}</span>`).join("");
      return (x.group ? `Group <b>${esc(x.group.name || "")}</b>: ` : "") + (names || '<span class="muted">nobody else yet</span>');
    };
    const billRow = (b, owner) => {
      const x = b.shared ? SH[b.shared] : null;
      return `<div class="adm-bill">${billIconHtml(b, "xs")}<div class="adm-bm"><b>${esc(b.name || "Bill")}</b><small>${esc(facts(b))}${link(b)}</small>${b.shared ? `<small class="adm-sh">👥 ${x ? `Shared with ${withTxt(x, owner)}` : "Shared (no longer live)"}</small>` : ""}</div></div>`;
    };
    const sharedRow = (x) => `<div class="adm-bill">${billIconHtml(x.bill, "xs")}<div class="adm-bm"><b>${esc(x.bill.name || "Bill")}</b><small>${esc(facts(x.bill))}${link(x.bill)}</small>
      <small class="adm-sh">👥 ${x.group ? `Group <b>${esc(x.group.name || "")}</b>: ` : ""}${(x.with || []).map((p) => `<span class="adm-who">${avatarHtml(p, "xs")}${esc(nameOf(p))}</span>`).join("") || '<span class="muted">nobody</span>'}</small>
      <small class="muted">Started by ${esc(who(x.createdBy))} · updated ${esc(msgWhen(x.updated))} by ${esc(who(x.by))}</small></div></div>`;
    const person = (u) => {
      const n = u.bills.length, sh = u.bills.filter((b) => b.shared).length;
      return `<details class="adm-sec adm-person" data-q="${esc((nameOf(u) + " " + u.id + " " + u.bills.map((b) => b.name).join(" ")).toLowerCase())}"${id ? " open" : ""}>
        <summary><span class="who">${avatarHtml(u, "sm")}${esc(nameOf(u))}${u.id === me ? " (you)" : ""}</span><span class="muted small">${n} bill${n === 1 ? "" : "s"}${sh ? ` · ${sh} shared` : ""}</span></summary>
        ${u.bills.map((b) => `<div data-q="${esc(String(b.name || "").toLowerCase())}">${billRow(b, u.id)}</div>`).join("") || '<p class="muted small">No bills.</p>'}</details>`;
    };
    const users = (r.users || []).slice().sort((a, b) => b.bills.length - a.bills.length);
    const shared = r.shared || [];
    const total = users.reduce((t, u) => t + u.bills.length, 0);
    const title = id ? `${nameOf(users[0] || { id })}'s bills` : "All bills";
    openModal(title, `<div class="seg wide sub adm-bt"><button type="button" data-abt="ppl" class="active">${id ? "Their bills" : `People (${total})`}</button><button type="button" data-abt="sh">Shared (${shared.length})</button></div>
      ${id ? "" : '<input type="search" id="admBillQ" class="adm-bq" placeholder="Search a name or bill" autocomplete="off" />'}
      <div id="admBillPpl">${users.map(person).join("") || '<p class="muted small">No one yet.</p>'}</div>
      <div id="admBillSh" class="hidden">${shared.map((x) => `<div class="adm-shrow" data-q="${esc(((x.bill.name || "") + " " + (x.with || []).map(nameOf).join(" ") + " " + (x.group ? x.group.name : "")).toLowerCase())}">${sharedRow(x)}</div>`).join("") || '<p class="muted small">No shared bills.</p>'}</div>
      <p class="muted small">Read only. To change someone's bills, use <b>Log in as them</b> or <b>Edit data</b>. A bill shows the last data their phone saved.</p>`,
      [...(id ? [{ label: "Back", cls: "ghost", act: () => adminUserMenu(id) }] : []), { label: "Close", cls: "ghost", act: closeModal }]);
    const body = $("modalBody");
    body.querySelectorAll("[data-abt]").forEach((bt) => bt.addEventListener("click", () => {
      body.querySelectorAll("[data-abt]").forEach((x) => x.classList.toggle("active", x === bt));
      $("admBillPpl").classList.toggle("hidden", bt.dataset.abt !== "ppl");
      $("admBillSh").classList.toggle("hidden", bt.dataset.abt !== "sh");
    }));
    const q = $("admBillQ");
    if (q) q.addEventListener("input", () => {
      const v = q.value.trim().toLowerCase();
      body.querySelectorAll(".adm-person").forEach((d) => {
        const hit = !v || d.dataset.q.includes(v);
        d.classList.toggle("hidden", !hit);
        if (v && hit) d.open = true;
      });
      body.querySelectorAll(".adm-shrow").forEach((d) => d.classList.toggle("hidden", !!v && !d.dataset.q.includes(v)));
    });
  }
  // 12.17: Simple mode for one person: on or off, their text size, the Bills tab, and their pay and balances
  // (so Timely can answer without them setting anything up).
  // 12.17: Simple mode's tabs: Time and Bills, Time only or Bills only. Used by the Admin's Simple sheet and invites.
  function simpleTabsSeg(id, cur) {
    return `<div class="seg wide s-tabs-seg" id="${id}" role="radiogroup" aria-label="Tabs in Simple mode">${[["both", "Both"], ["time", "Time only"], ["bills", "Bills only"]].map(([k, n]) =>
      `<button type="button" data-stabs="${k}" role="radio" aria-checked="${cur === k}"${cur === k ? ' class="active"' : ""}>${n}</button>`).join("")}</div>`;
  }
  function wireSimpleTabsSeg(id, set) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("[data-stabs]"); if (!b) return;
      qsa(`#${id} [data-stabs]`).forEach((x) => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", String(on)); });
      set(b.dataset.stabs);
    });
  }
  function adminSimple(u, data, on0) {
    const who = u.username || "#" + u.id, S0 = data && data.S ? T.withDefaults(data.S) : T.withDefaults(null);
    const sp = Object.assign({ text: "" }, S0.simple || {}), kind = (S0.schedule && S0.schedule.kind) || "night";
    let text = ["s", "m", "l", "xl"].indexOf(sp.text) >= 0 ? sp.text : "l", tabs = T.simpleTabs(S0);
    const hrs = (v) => (v == null || v === "" ? "" : String(Math.round(((+v || 0) / 60) * 100) / 100));
    const b0 = S0.balances || {};
    const savHide = (s) => (s && s.billCards && Array.isArray(s.billCards.hide) ? s.billCards.hide : []), sav0 = savHide(S0).indexOf("savings") < 0;
    const sizes = () => [["m", "Normal"], ["l", "Big"], ["xl", "Bigger"]].map(([k, n]) => `<button type="button" class="s-size${text === k ? " on" : ""}" data-astext="${k}" aria-pressed="${text === k}"><span style="font-size:${{ m: 18, l: 21, xl: 25 }[k]}px">Aa</span>${n}</button>`).join("");
    openModal(`Simple mode · ${who}`, `<div class="adm-simple">
      <label class="notif-switch"><span><b>Simple mode</b><small class="muted">Just Time and Bills, with bigger text and buttons. Messages are off for them while it's on. Nothing is deleted.</small></span><input type="checkbox" id="asOn" role="switch"${on0 ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <p class="q">Text size in Simple mode</p><div class="s-sizes" id="asSizes">${sizes()}</div>
      <p class="q">Tabs in Simple mode</p>${simpleTabsSeg("asTabs", tabs)}
      <p class="muted small">Hiding a tab only hides it: Timely still answers about it, and bill alerts still come.</p>
      <label class="notif-switch"><span><b>Savings</b><small class="muted">Their savings jars on Bills, Today and Search, in either mode. Off hides them, and the jars are kept.</small></span><input type="checkbox" id="asSav" role="switch"${sav0 ? " checked" : ""} /><i aria-hidden="true"></i></label>
      <p class="q">Pay and balances</p>
      <div class="grid2"><label class="field"><span>Pay per hour ($)</span><input id="asBase" type="number" min="0" step="0.01" inputmode="decimal" value="${+S0.pay.base > 0 ? esc(String(S0.pay.base)) : ""}" /></label>
        <label class="field"><span>Shift differential ($ an hour)</span><input id="asDiff" type="number" min="0" step="0.01" inputmode="decimal" value="${+((S0.pay.diffs || {})[kind] || 0) > 0 ? esc(String(S0.pay.diffs[kind])) : ""}" /></label></div>
      <div class="grid3"><label class="field"><span>UPT (hours)</span><input id="asUpt" type="number" min="0" step="any" inputmode="decimal" value="${hrs(b0.upt)}" /></label>
        <label class="field"><span>Flexible (hours)</span><input id="asFlex" type="number" min="0" step="any" inputmode="decimal" value="${hrs(b0.flex)}" /></label>
        <label class="field"><span>Standard (hours)</span><input id="asStd" type="number" min="0" step="any" inputmode="decimal" value="${hrs(b0.standard)}" /></label></div>
      <p class="muted small">Hours like 10.5 for 10 hours 30 minutes. Saving sets their balances as of today.${data && data.S ? "" : " They haven't saved anything yet, so this starts their data."}</p>
      <p class="wiz-err hidden" id="asErr"></p></div>`,
      [{ label: "Save", act: async () => {
        const err = (m) => { $("asErr").textContent = m; $("asErr").classList.remove("hidden"); };
        const num = (id) => { const v = $(id).value.trim(); return v === "" ? null : +v; };
        const base = num("asBase"), diff = num("asDiff"), up = num("asUpt"), fx = num("asFlex"), st = num("asStd");
        if ([base, diff, up, fx, st].some((v) => v != null && !(v >= 0 && v < 100000))) { err("Use numbers of 0 or more."); return; }
        const on = $("asOn").checked;
        if (on !== on0) {
          const w = await aapi("mode", { id: u.id, simple: on });
          if (w.error) { err(w.error); return; }
        }
        // Their newest copy, so a change they made since this opened isn't lost.
        const g = await aapi("get", { id: u.id });
        if (g.error) { err(g.error); return; }
        const cur = g.data && g.data.S ? g.data.S : T.withDefaults(null);
        const nS = Object.assign({}, cur, { simple: Object.assign({}, cur.simple || {}, { text, tabs }) });
        delete nS.simple.bills;
        // 12.18: Savings for them, only when it changed (the rest of their Edit Bills choices stay).
        const sav = $("asSav").checked, h0 = savHide(cur);
        if (sav !== (h0.indexOf("savings") < 0)) nS.billCards = Object.assign({}, cur.billCards || {}, { hide: h0.filter((x) => x !== "savings").concat(sav ? [] : ["savings"]) });
        if (base != null || diff != null) {
          nS.pay = Object.assign({}, cur.pay || {});
          if (base != null) nS.pay.base = Math.round(base * 100) / 100;
          if (diff != null) nS.pay.diffs = Object.assign({}, nS.pay.diffs || {}, { [kind]: Math.round(diff * 100) / 100 });
        }
        const ob = cur.balances || {}, toMin = (v) => Math.round(v * 60);
        if ([up, fx, st].some((v, i) => v != null && toMin(v) !== Math.round(+[ob.upt, ob.flex, ob.standard][i] || 0))) {
          nS.balances = Object.assign({}, ob, up != null ? { upt: toMin(up) } : {}, fx != null ? { flex: toMin(fx) } : {}, st != null ? { standard: toMin(st) } : {}, { asOf: T.dstr(today()) });
        }
        const out = { S: nS, DAYS: (g.data && g.data.DAYS) || {} };
        const w2 = await aapi("set", { id: u.id, data: out });
        if (w2.error) { err(w2.error); return; }
        closeModal();
        if (u.id === (U.msgMe || {}).id && !U.adminAs) { applyData(out, w2.updated); if (on !== on0) simpleApply(on); }
        toast(`Saved for ${who}. Their phone picks it up the next time it checks in.`);
        admCache = null; renderAdminPanel(true);
      } }, { label: "🔑 New sign-in code", cls: "ghost", act: () => adminNewCode(u) }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    $("asSizes").addEventListener("click", (e) => { const b = e.target.closest("[data-astext]"); if (!b) return; text = b.dataset.astext; $("asSizes").innerHTML = sizes(); });
    wireSimpleTabsSeg("asTabs", (v) => { tabs = v; });
  }
  // A new sign-in code for someone (their old code stops working).
  async function adminNewCode(u) {
    if (!confirm(`Make a new sign-in code for #${u.id}? Their old code stops working.`)) return;
    const c = await aapi("code", { id: u.id });
    if (c.error) { toast(c.error); return; }
    openModal(`Sign-in code for #${u.id}`, `<div class="signin-box"><div><span class="muted">User ID</span><b>#${esc(u.id)}</b></div><div><span class="muted">Sign-in code</span><b>${esc(c.code)}</b></div></div><p class="muted small">Give these to them privately so they can log in.</p>`,
      [{ label: "Copy", act: () => copyText(`Timely\nUser ID #${u.id}\nSign-in code ${c.code}`, "Copied.") }, { label: "Done", cls: "ghost", act: closeModal }]);
  }
  async function adminUserMenu(id) {
    const r = await aapi("get", { id });
    if (r.error) { toast(r.error); return; }
    const u = r.user || { id };
    const isMe = u.id === (U.msgMe || {}).id;
    const btns = [];
    if (!isMe) btns.push({ label: "👤 Log in as them", act: async () => { const g = await aapi("get", { id: u.id, as: true }); if (g.error) { toast(g.error); return; } adminLogin(u, g.data); } });
    btns.push({ label: "✏️ Edit data", cls: isMe ? "" : "ghost", act: () => adminEdit(u, r.data, r.updated, r.by) });
    btns.push({ label: "🧾 Their bills", cls: "ghost", act: () => adminBills(u.id) });
    btns.push({ label: "🗂 Their tabs", cls: "ghost", act: () => adminTabs(u, r.data) });
    { const inf = admCache && (admCache.us.users || []).find((x) => x.id === u.id); btns.push({ label: `🔆 Simple mode${(inf ? inf.simple : u.moff) ? " (on)" : ""}`, cls: "ghost", act: () => adminSimple(u, r.data, !!(inf ? inf.simple : u.moff)) }); }
    btns.push({ label: "🕘 Sign-in history", cls: "ghost", act: () => adminLogins(u) });
    btns.push({ label: "♻️ Restore from a backup", cls: "ghost", act: () => adminRestore(u) });
    if (!isMe) btns.push({ label: "🔔 Send notification", cls: "ghost", act: () => {
      openModal(`Notify ${u.username || "#" + u.id}`, `<label class="field"><span>Message</span><input id="admNote" type="text" maxlength="200" placeholder="Like: Your schedule changed" /></label>
        <p class="muted small">It pops up on their phone from <b>${esc((U.msgMe || {}).username || "Admin")}</b>, if they turned notifications on.</p><p class="wiz-err hidden" id="admNoteErr"></p>`,
        [{ label: "Send", act: async () => {
          const text = $("admNote").value.trim();
          if (!text) { $("admNoteErr").textContent = "Write something to send."; $("admNoteErr").classList.remove("hidden"); return; }
          const w = await aapi("notify", { id: u.id, text });
          if (w.error) { $("admNoteErr").textContent = w.error; $("admNoteErr").classList.remove("hidden"); return; }
          closeModal();
          toast(w.delivered ? "Sent! It should pop up on their phone." : "Their phone doesn't have notifications turned on, so it couldn't be delivered.");
        } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
      setTimeout(() => $("admNote") && $("admNote").focus(), 50);
    } });
    if (!isMe) btns.push({ label: u.av ? "🖼 Change their picture" : "🖼 Add a picture for them", cls: "ghost", act: async () => {
      // Get their current picture first, so the editor starts from it.
      if (u.av && (!AV[u.id] || AV[u.id].av !== u.av)) {
        const p = await mapi("avatars", { ids: [u.id] });
        const c = p && p.ok && p.avatars[u.id];
        if (c && c.av) { AV[u.id] = c; write(KEY_AV, AV); }
      }
      closeModal();
      avatarModal(null, { id: u.id, username: u.username, av: u.av || 0 });
    } });
    const info = admCache && (admCache.us.users || []).find((x) => x.id === u.id);
    if (!isMe && info && info.locked) btns.unshift({ label: "✅ Approve sign-in (new code)", act: () => { closeModal(); adminApprove(u.id); } });
    if (info && info.passkeys) btns.push({ label: `🔐 Remove passkeys (${info.passkeys})`, cls: "ghost", act: async () => {
      if (!confirm(`Remove ${admName(u)}'s Face ID / fingerprint sign-in? Use this for a lost phone. They sign in with a sign-in code and can turn it on again.`)) return;
      const w = await aapi("pkreset", { id: u.id });
      if (w.error) { toast(w.error); return; }
      toast(`Removed ${w.removed} passkey${w.removed === 1 ? "" : "s"}.`); admCache = null; await renderAdminPanel(true); adminUserMenu(u.id);
    } });
    if (!isMe) btns.push({ label: "🔑 New sign-in code", cls: "ghost", act: () => adminNewCode(u) });
    if (!isMe) btns.push({ label: "🗑 Delete user", cls: "danger", act: async () => {
      if (!confirm(`Delete #${u.id}${u.username ? ` (${u.username})` : ""}? This removes their ID, saved data and messages. It can't be undone.`)) return;
      const w = await aapi("delete", { id: u.id });
      if (w.error) { toast(w.error); return; }
      if (U.adminAs && U.adminAs.id === u.id) await adminExit(true);
      closeModal(); toast(`Deleted #${u.id}.`); renderAdminPanel(true);
    } });
    btns.push({ label: "Close", cls: "ghost", act: closeModal });
    openModal(`#${u.id}${u.username ? ` ${u.username}` : ""}`, `<div class="adm-who-card">${avatarHtml(u, "")}<div><b>${esc(u.username || "No username")}</b><small class="muted">#${esc(u.id)}${info && info.seen ? ` · seen ${esc(msgWhen(info.seen))}` : ""}</small>${info && info.locked ? '<span class="chip bad">🔒 Sign-in locked after 5 wrong codes</span>' : ""}</div></div>
      ${info ? `<div class="adm-devs"><div class="acct-h2">Signed in on ${(info.devices || []).length} of ${(admCache.us.maxDevices || 2)} devices${info.passkeys ? ` · 🔐 ${info.passkeys} passkey${info.passkeys === 1 ? "" : "s"}` : ""}${info.hasCode ? "" : " · no sign-in code"}</div>
        ${(info.devices || []).map((d) => `<div class="dev-row"><span class="dev-ic" aria-hidden="true">${devIcon(d.name)}</span><div class="dev-main"><b>${esc(d.name)}</b><small>${d.place ? `Near ${esc(d.place)} · ` : ""}last used ${esc(msgWhen(d.seen))} · signed in ${esc(admWhen(d.added))}</small></div><button type="button" class="link-btn bad-text" data-adevoff="${esc(d.h)}">Sign out</button></div>`).join("") || '<p class="muted small">Not signed in anywhere right now. They can log in with their username and sign-in code.</p>'}</div>` : ""}
      <p class="small">${dataSummary(r.data)}</p>
      <p class="muted small">${r.updated ? `Last saved ${esc(msgWhen(r.updated))}${r.by && r.by !== u.id ? " by Admin" : ""}. ` : ""}<b>Log in as them</b> opens the whole app with their data (a red border shows you're in Admin mode); changes save to them. <b>Edit data</b> shows every setting with its name.</p>`, btns);
    const box = $("modalBody");
    if (box) box.querySelectorAll("[data-adevoff]").forEach((b) => b.addEventListener("click", async () => {
      const d = ((info && info.devices) || []).find((x) => x.h === b.dataset.adevoff);
      if (!confirm(`Sign ${admName(u)} out of ${d ? d.name : "that device"}? It goes back to a fresh start next time it's opened. Their data stays in their account.`)) return;
      const w = await aapi("devoff", { id: u.id, h: b.dataset.adevoff });
      if (w.error) { toast(w.error); return; }
      toast("Signed out. 👋"); admCache = null; await renderAdminPanel(true); adminUserMenu(u.id);
    }));
  }

  // Every setting, with the name people know it by. Types: text, num, hrs (minutes), hnum (hours), time, date, bool, days, weekday,
  // or a list of choices. hrs and hnum are typed as hours + minutes. An optional 4th item is the unit shown with the box.
  const ADM_FORM = [
    ["👤 Profile", [["name", "Name", "text"], ["setupDone", "Setup finished", "bool"]]],
    ["⏱️ Time balances", [["balances.upt", "UPT", "hrs"], ["balances.flex", "Flexible PTO", "hrs"], ["balances.standard", "Standard PTO", "hrs"], ["balances.asOf", "Balances as of", "date"], ["accrual.autoAdd", "Add what they earn on its own", "bool"]]],
    ["🛡️ Safeguards", [["safeguard.upt", "Always keep UPT", "hrs"], ["safeguard.flex", "Always keep Flexible PTO", "hrs"], ["safeguard.standard", "Always keep Standard PTO", "hrs"]]],
    ["📅 Work schedule", [["schedule.days", "Work days", "days"], ["schedule.start", "Shift starts", "time"], ["schedule.end", "Shift ends", "time"], ["schedule.lunchStart", "Lunch starts", "time"], ["schedule.lunchMin", "Lunch length", "num", "min"], ["schedule.kind", "Shift type", ["night", "day"]], ["schedule.maxConsecutive", "Max days in a row", "num", "days"], ["schedule.grace", "Grace periods on", "bool"], ["schedule.sosGrace", "Start grace (±)", "num", "min"], ["schedule.lunchGrace", "Lunch grace (±)", "num", "min"], ["schedule.eosGrace", "End grace (±)", "num", "min"]]],
    ["💵 Pay details", [["pay.base", "Pay rate", "num", "$/hr"], ["pay.diffs.night", "Night shift differential", "num", "$/hr"], ["pay.diffs.day", "Day shift differential", "num", "$/hr"], ["pay.otMult", "Overtime multiplier", "num", "×"], ["pay.dtMult", "Double time multiplier", "num", "×"], ["pay.dailyOtAfterMin", "Daily overtime after", "hrs"], ["pay.dailyDtAfterMin", "Double time after", "hrs"], ["pay.weeklyOtAfterMin", "Weekly overtime after", "hrs"], ["pay.holidayEligible", "Gets Holiday Pay", "bool"], ["pay.holidayHours", "Holiday Pay time", "hnum"], ["pay.holidayPremMult", "Holiday premium multiplier", "num", "×"], ["pay.raiseRate", "New pay rate after a raise", "num", "$/hr"], ["pay.raiseFrom", "Raise starts", "date"], ["payroll.payday", "Payday", "weekday"]]],
    ["🧾 Deductions & taxes", [["deductions.k401Pct", "401(k)", "num", "%"], ["deductions.benefits", "Benefits per paycheck", "num", "$"], ["taxes.fedPct", "Federal tax", "num", "%"], ["taxes.statePct", "State tax", "num", "%"], ["taxes.ssPct", "Social Security", "num", "%"], ["taxes.medicarePct", "Medicare", "num", "%"], ["taxes.sdiPct", "State disability", "num", "%"]]],
    ["📈 Time off earning", [["accrual.uptPerHour", "UPT earned per hour worked", "num", "min"], ["accrual.uptCapMin", "UPT cap", "hrs"], ["accrual.flexWeekly", "Flexible PTO each week", "hrs"], ["accrual.standardWeekly", "Standard PTO each week", "hrs"], ["accrual.flexYearGrant", "Flexible PTO grant on Jan 1", "hrs"], ["accrual.flexCapMin", "Flexible PTO cap (0 = none)", "hrs"], ["accrual.standardCapMin", "Standard PTO cap (0 = none)", "hrs"]]],
  ];
  const FREQ_NAMES = { month: "Every month", twice: "Twice a month", check: "Every paycheck", biweekly: "Every 2 weeks", bimonth: "Every 2 months", quarter: "Every 3 months", half: "Every 6 months", year: "Every year", once: "One time", custom: "Custom" };
  function setPath(o, path, v) { const k = path.split("."); let x = o; for (let i = 0; i < k.length - 1; i++) { if (!x[k[i]] || typeof x[k[i]] !== "object") x[k[i]] = {}; x = x[k[i]]; } x[k[k.length - 1]] = v; }
  function admField([path, label, type, unit], S0) {
    const v = getPath(S0, path), a = `data-ak="${path}" data-at="${Array.isArray(type) ? "pick" : type}"`;
    if (type === "bool") return `<label class="adm-check"><input type="checkbox" ${a}${v ? " checked" : ""} /> ${esc(label)}</label>`;
    if (type === "days") return `<div class="field adm-wide"><span>${esc(label)}</span><div class="daypick" ${a}>${T.WEEKDAYS.map((w, i) => `<button type="button" data-i="${i}" class="${(v || [])[i] ? "on" : ""}">${w}</button>`).join("")}</div></div>`;
    if (type === "weekday") return `<label class="field"><span>${esc(label)}</span><select ${a}>${T.WEEKDAYS_LONG.map((w, i) => `<option value="${i}"${i === +v ? " selected" : ""}>${w}</option>`).join("")}</select></label>`;
    if (Array.isArray(type)) return `<label class="field"><span>${esc(label)}</span><select ${a}>${type.map((o) => `<option${o === v ? " selected" : ""}>${o}</option>`).join("")}</select></label>`;
    // Amounts of time get hours + minutes boxes (filled in by adminEdit), like Settings: no decimal hours to work out.
    if (type === "hrs" || type === "hnum") return `<div class="field"><span>${esc(label)}</span><div class="dur adm-dur" ${a}></div></div>`;
    if (type === "num") {
      const box = `<input type="number" step="any" inputmode="decimal" ${a} value="${v === "" || v == null || !isFinite(+v) ? "" : Math.round(+v * 1e4) / 1e4}" />`;
      if (!unit) return `<label class="field"><span>${esc(label)}</span>${box}</label>`;
      const pre = unit[0] === "$" ? "$" : "", post = pre ? unit.slice(1) : unit;
      return `<label class="field"><span>${esc(label)}</span><span class="unit-in">${pre ? `<small>${pre}</small>` : ""}${box}${post ? `<small>${esc(post)}</small>` : ""}</span></label>`;
    }
    return `<label class="field"><span>${esc(label)}</span><input type="${type}" ${a} value="${esc(v == null ? "" : v)}" /></label>`;
  }
  function admRows(S0, D0) {
    const bill = (b, i) => `<div class="adm-row" data-bill="${i}"><input type="text" data-bk="name" value="${esc(b.name || "")}" placeholder="Name" /><input type="number" step="0.01" data-bk="amount" value="${esc(b.amount == null ? "" : b.amount)}" placeholder="$" /><input type="number" min="1" max="31" data-bk="due" value="${esc(b.due || "")}" placeholder="Due day" /><select data-bk="freq">${T.BILL_FREQS.map((f) => `<option value="${f}"${f === (b.freq || "month") ? " selected" : ""}>${FREQ_NAMES[f] || f}</option>`).join("")}</select><label class="adm-check"><input type="checkbox" data-bk="autopay"${b.autopay ? " checked" : ""} /> Autopay</label><button type="button" class="link-btn" data-rm="1">Remove</button></div>`;
    const loan = (l, i) => `<div class="adm-row" data-loan="${i}"><input type="text" data-lk="name" value="${esc(l.name || "")}" placeholder="Name" /><input type="number" step="0.01" data-lk="amount" value="${esc(l.amount == null ? "" : l.amount)}" placeholder="$ per paycheck" /><input type="date" data-lk="endDate" value="${esc(l.endDate || "")}" /><button type="button" class="link-btn" data-rm="1">Remove</button></div>`;
    const rem = (r, i) => `<div class="adm-row" data-rem="${i}"><input type="text" data-rk="text" value="${esc(r.text || "")}" /><span class="muted small">${esc(new Date(r.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}${r.fired ? " (done)" : ""}</span><button type="button" class="link-btn" data-rm="1">Remove</button></div>`;
    const dkeys = Object.keys(D0 || {}).sort();
    const day = (k) => { const d = D0[k] || {}; return `<div class="adm-row" data-day="${esc(k)}"><b class="small">${esc(T.fmtDate(T.dnum(k)) || k)}</b><input type="text" data-dk="kind" value="${esc(d.kind || "")}" placeholder="Kind" /><span class="muted small">${esc([d.start, d.end].filter(Boolean).join("–"))}</span><button type="button" class="link-btn" data-rm="1">Remove</button></div>`; };
    return `<details class="adm-sec" open><summary>🧾 Bills (${(S0.bills || []).length})</summary><div id="admBills">${(S0.bills || []).map(bill).join("")}</div><button type="button" class="link-btn" id="admAddBill">+ Add a bill</button></details>
      <details class="adm-sec"><summary>🏦 Loans taken from pay (${(S0.deductions.loans || []).length})</summary><div id="admLoans">${(S0.deductions.loans || []).map(loan).join("")}</div></details>
      <details class="adm-sec"><summary>⏰ Reminders (${(S0.reminders || []).length})</summary>${(S0.reminders || []).map(rem).join("") || '<p class="muted small">None.</p>'}</details>
      <details class="adm-sec"><summary>🗓️ Calendar days changed (${dkeys.length})</summary>${dkeys.map(day).join("") || '<p class="muted small">None.</p>'}</details>`;
  }
  function adminEdit(u, data, updated, by) {
    const S0 = T.withDefaults((data || {}).S || {}), D0 = JSON.parse(JSON.stringify((data || {}).DAYS || {}));
    const empty = !data || !data.S || !Object.keys(data.S).length;
    const isMe = u.id === (U.msgMe || {}).id;
    openModal(`Edit #${u.id}${u.username ? ` ${u.username}` : ""}`, `<div class="adm-form">
      ${empty ? '<p class="small adm-note">No data saved for them yet, so these are the starting values. Saving gives them these.</p>' : ""}
      <p class="muted small">Times are hours and minutes. Percents are plain numbers (6 means 6%). Only what you change gets saved.</p>
      ${ADM_FORM.map(([title, fields], i) => `<details class="adm-sec"${i < 2 ? " open" : ""}><summary>${title}</summary><div class="grid2">${fields.map((f) => admField(f, S0)).join("")}</div></details>`).join("")}
      ${admRows(S0, D0)}
      <details class="adm-sec"><summary>🔧 Advanced: raw data</summary><p class="muted small">S is their settings, balances, pay and bills. DAYS is each calendar day they changed. Edits here replace everything above.</p><textarea id="admJson" class="adm-json" spellcheck="false" autocapitalize="off" autocomplete="off">${esc(JSON.stringify({ S: (data || {}).S || {}, DAYS: (data || {}).DAYS || {} }, null, 1))}</textarea></details>
      <p class="wiz-err hidden" id="admErr"></p></div>`, [{ label: "Save changes", act: async () => {
        const err = (m) => { $("admErr").textContent = m; $("admErr").classList.remove("hidden"); };
        let out;
        if ($("admJson").dataset.dirty) {
          try { out = JSON.parse($("admJson").value); } catch (e) { err("The raw data isn't valid JSON: " + e.message); return; }
          if (!out || typeof out !== "object" || Array.isArray(out)) { err("The raw data has to look like {\"S\": {…}, \"DAYS\": {…}}."); return; }
        } else out = admCollect(S0, D0);
        const w = await aapi("set", { id: u.id, data: out });
        if (w.error) { err(w.error); return; }
        closeModal();
        if (isMe && !U.adminAs) applyData(out, w.updated);
        toast(`Saved #${u.id}'s data. ${isMe ? "" : "Their phone loads it next time the site opens."}`);
        admCache = null; renderAdminPanel(true);
      } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    const box = $("modalBody");
    qsa(".adm-dur", box).forEach((el) => {
      const inHours = el.dataset.at === "hnum", raw = +getPath(S0, el.dataset.ak) || 0;
      makeDur(el, () => (inHours ? raw * 60 : raw), (m) => { el.__v = inHours ? Math.round(m / 60 * 1e4) / 1e4 : m; }, true);
    });
    if (box.__adm) return;
    box.__adm = true; // wired once: the popup is reused
    box.addEventListener("input", (e) => { if (e.target.id === "admJson") e.target.dataset.dirty = "1"; });
    // Only boxes you change are saved, so everything else stays exactly as it was (nothing gets rounded).
    const mark = (e) => { const f = e.target.closest && e.target.closest("[data-ak]"); if (f) f.dataset.dirty = "1"; };
    box.addEventListener("input", mark);
    box.addEventListener("change", mark);
    box.addEventListener("click", (e) => {
      const t = e.target;
      if (!t.closest(".adm-form")) return;
      if (t.closest(".daypick") && t.dataset.i != null) { t.classList.toggle("on"); t.closest(".daypick").dataset.dirty = "1"; return; }
      if (t.dataset.rm) { const row = t.closest(".adm-row"); row.classList.toggle("removed"); t.textContent = row.classList.contains("removed") ? "Undo" : "Remove"; return; }
      if (t.id === "admAddBill") { const d = document.createElement("div"); d.innerHTML = admRows({ bills: [{ name: "", freq: "month" }], deductions: { loans: [] }, reminders: [] }, {}).match(/<div class="adm-row"[\s\S]*?Remove<\/button><\/div>/)[0]; const row = d.firstChild; row.dataset.bill = "new"; $("admBills").appendChild(row); row.querySelector("input").focus(); }
    });
  }
  // Read the form back into their data.
  function admCollect(S0, D0) {
    const S1 = JSON.parse(JSON.stringify(S0)), D1 = JSON.parse(JSON.stringify(D0));
    const box = $("modalBody");
    qsa("[data-ak]", box).forEach((el) => {
      if (!el.dataset.dirty) return; // untouched: keep exactly what they had
      const path = el.dataset.ak, type = el.dataset.at, old = getPath(S0, path);
      let v;
      if (type === "bool") v = el.checked;
      else if (type === "days") v = qsa("button", el).map((b) => b.classList.contains("on"));
      else if (type === "weekday") v = +el.value;
      else if (type === "hrs" || type === "hnum") { if (el.__v == null) return; v = el.__v; }
      else if (type === "num") v = el.value === "" ? (typeof old === "string" ? "" : 0) : +el.value;
      else if (type === "date") v = el.value || (old === null ? null : "");
      else v = el.value;
      setPath(S1, path, v);
    });
    const rows = (sel) => qsa(sel, box).filter((r) => !r.classList.contains("removed"));
    S1.bills = rows("[data-bill]").map((r) => {
      const b = r.dataset.bill === "new" ? { id: "b" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36) } : Object.assign({}, (S0.bills || [])[+r.dataset.bill]);
      const g = (k) => r.querySelector(`[data-bk="${k}"]`);
      b.name = g("name").value.trim(); b.amount = +g("amount").value || 0; b.due = Math.min(31, Math.max(1, +g("due").value || 1)); b.freq = g("freq").value;
      if (g("autopay").checked) b.autopay = true; else delete b.autopay;
      return b;
    }).filter((b) => b.name);
    S1.deductions.loans = rows("[data-loan]").map((r) => Object.assign({}, S0.deductions.loans[+r.dataset.loan], { name: r.querySelector('[data-lk="name"]').value, amount: r.querySelector('[data-lk="amount"]').value === "" ? "" : +r.querySelector('[data-lk="amount"]').value, endDate: r.querySelector('[data-lk="endDate"]').value }));
    S1.reminders = rows("[data-rem]").map((r) => Object.assign({}, S0.reminders[+r.dataset.rem], { text: r.querySelector('[data-rk="text"]').value }));
    qsa("[data-day]", box).forEach((r) => {
      const k = r.dataset.day;
      if (r.classList.contains("removed")) delete D1[k];
      else D1[k] = Object.assign({}, D1[k], { kind: r.querySelector('[data-dk="kind"]').value });
    });
    return { S: S1, DAYS: D1 };
  }
  // Log in as someone: the whole app shows their data and changes save to them. The Admin's own data waits on this phone.
  function adminLogin(u, data) {
    if (U.adminAs) { toast("Exit the person you're logged in as first."); return; }
    clearTimeout(dataTimer);
    write(KEY_HOME, { S, DAYS, at: Date.now() });
    U.adminAs = { id: u.id, username: u.username || null };
    S = T.withDefaults((data || {}).S || {}); DAYS = JSON.parse(JSON.stringify((data || {}).DAYS || {})); histShadow = null;
    admSig = hashStr(JSON.stringify(dataPack()));
    write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U);
    adminFrame();
    closeModal(); closeChat();
    refreshAll(); showTab("cal");
    toast(`Logged in as #${u.id}. Changes save to them. Tap Exit when you're done.`);
  }
  function adminFrame() {
    const on = !!U.adminAs;
    document.body.classList.toggle("admin-mode", on);
    $("adminFrame").classList.toggle("hidden", !on);
    $("adminBar").classList.toggle("hidden", !on);
    if (on) $("adminBarText").textContent = `🛠 Admin mode · #${U.adminAs.id}${U.adminAs.username ? ` ${U.adminAs.username}` : ""}`;
  }
  async function adminSave() {
    clearTimeout(admTimer); admTimer = null;
    if (!U.adminAs) return;
    const pack = dataPack(), sig = hashStr(JSON.stringify(pack));
    if (sig === admSig) return;
    const w = await aapi("set", { id: U.adminAs.id, data: pack, as: true });
    if (w.error) { toast(`Couldn't save to #${U.adminAs.id}: ${w.error}`); return; }
    admSig = sig;
  }
  async function adminExit(quiet) {
    if (!U.adminAs) return;
    const who = U.adminAs.id;
    await adminSave();
    const home = read(KEY_HOME);
    if (home) { S = T.withDefaults(home.S || {}); DAYS = home.DAYS || {}; }
    try { localStorage.removeItem(KEY_HOME); } catch (_) { /* storage blocked */ }
    delete U.adminAs;
    write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U);
    adminFrame(); refreshAll();
    if (!quiet) { showTab("more", "admin"); window.scrollTo(0, 0); toast(`Saved #${who}'s changes. You're back to your own data.`); }
    admCache = null; renderAdminPanel(true);
  }

  function msgWhen(ms) {
    const d = new Date(ms), now = new Date();
    const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return d.toDateString() === now.toDateString() ? t : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${t}`;
  }
  function setMsgBadge(n) {
    U.msgUnread = n || 0;
    const tb = $("msgTabBadge");
    tb.textContent = n > 9 ? "9+" : String(n || 0);
    tb.classList.toggle("hidden", !n);
    updateBadge();
  }
  // 12.19: one Inbox button for messages and notifications. It opens on Messages when there's an unread message, on
  // Notifications when only those are new, or else on whichever of the two you used last.
  function openInbox(which) {
    const p = which || (U.msgUnread ? "msgs" : inboxNotes() ? "notes" : U.inboxLast === "notes" ? "notes" : "msgs");
    if (p === "notes") { openChat(); showPane("notes"); } else openMessages();
  }
  async function openMessages(withWho, draft, bill) {
    msgBill = bill || null;
    hideBubble();
    $("chatPop").classList.remove("hidden");
    document.body.classList.add("chat-open");
    showPane("msgs");
    if (!U.msgMe) {
      $("msgBody").innerHTML = '<p class="muted">Setting up your ID…</p>';
      $("msgBack").classList.add("hidden"); $("msgForm").classList.add("hidden"); $("msgHelp").classList.add("hidden"); $("msgChips").classList.add("hidden");
      $("msgBody").innerHTML = '<div class="me-card"><p>To message people you need an account. Creating one gives you your <b>User ID</b>.</p><button type="button" class="btn" id="msgAcct">Create account or log in</button></div>';
      return;
    }
    if (withWho) { await msgShowChat(withWho); if (draft && msgWith) { $("msgInput").value = draft; $("msgInput").focus(); } }
    else if (msgView === "chat" && msgWith) msgShowChat(msgKey(msgWith));
    else msgShowList();
    msgSchedule();
  }
  function closeMessages() { closeChat(); }
  // Your groups and the people you've talked to, kept for Timely ("message Roommates…").
  function msgCache(chats) {
    U.msgGroups = chats.filter((c) => c.group).map((c) => ({ id: c.group.id, name: c.group.name, size: c.group.size }));
    U.msgPeople = chats.filter((c) => c.with).map((c) => c.with).slice(0, 20);
    // The newest message, for the Messages tile on Today (and a ding when one comes in, if sounds are on).
    const top = chats.filter((c) => c.last && c.last.at).sort((a, b) => b.last.at - a.last.at)[0];
    const was = U.msgPeek;
    U.msgPeek = top ? { at: top.last.at, who: top.group ? top.group.name : msgName(top.with), mine: top.last.from === (U.msgMe || {}).id, text: String(top.last.text || "").slice(0, 100), unread: top.unread || 0 } : null;
    if (was && U.msgPeek && U.msgPeek.at > was.at && !U.msgPeek.mine && U.msgPeek.unread) sfx("ding");
    if (JSON.stringify(was || null) !== JSON.stringify(U.msgPeek)) write(KEY_U, U);
    todayCounts();
  }
  const socialCtx = () => ({ me: SERVER && U.msgMe && !U.adminAs ? U.msgMe : null, groups: U.msgGroups || [], people: U.msgPeople || [], mutuals: SERVER && U.msgMe && !U.adminAs ? (S.mutuals || []) : [], ious: SERVER && U.msgMe && !U.adminAs ? iouOwn() : null, splitIous: SERVER && U.msgMe && !U.adminAs ? splitOwed() : [] });
  async function msgShowList() {
    // The list is redrawn as "Loading…" below, so forget the last list: the next load must fill it in.
    msgView = "list"; msgWith = null; msgSel = null; msgSig = ""; msgEditStop(true); msgReplyStop(); msgSeenOpen = false;
    $("msgMute").classList.add("hidden"); $("msgAt").classList.add("hidden");
    $("msgBack").classList.add("hidden");
    $("msgForm").classList.add("hidden");
    $("msgHelp").classList.add("hidden");
    $("msgChips").classList.add("hidden");
    $("msgTitle").textContent = "Messages";
    $("msgInfo").classList.add("hidden");
    const me = U.msgMe || {};
    {
      $("msgBody").innerHTML = `<details class="me-card"${me.username ? "" : " open"}>
        <summary class="me-sum">${avatarHtml(me, "sm")}<span class="me-nm"><b>${esc(me.username || "You")}</b> <span class="muted small">#${esc(me.id || "")}</span></span><span class="link-btn me-ed">Your profile <span class="me-chev" aria-hidden="true">▾</span></span></summary>
        <div class="row me-pic">${avatarHtml(me, "lg")}<div><b>${esc(me.username || "#" + (me.id || ""))}</b><br><button type="button" class="link-btn" id="avChange">${me.av ? "Change picture" : "📷 Add a picture"}</button></div></div>
        <div class="row"><span class="muted">Your ID</span><span class="tag" id="myTag">#${esc(me.id || "")}</span><button type="button" class="link-btn" id="copyId">Copy</button></div>
        <div class="row"><span class="muted">Username</span><input id="unameIn" type="text" maxlength="20" autocomplete="off" autocapitalize="off" placeholder="Pick one (optional)" value="${esc(me.username || "")}" /><button type="button" class="btn small" id="unameSave">Save</button></div>
        <div class="muted small">Share your username or ID so people can message you. Your username is also your name in the app. More account options are in <b>More → Settings</b>.</div>
      </details>
      <form class="new-chat" id="newChat"><input id="newChatIn" type="text" autocomplete="off" autocapitalize="off" placeholder="Username or ID to message" /><button class="btn" type="submit">Start</button></form>
      <button type="button" class="btn ghost small new-group" id="newGroup">${ico("users", "mi-ic")} New group chat</button>
      <div class="chat-list" id="chatList"><p class="muted loading">Loading…</p></div>`;
    }
    await msgLoadList();
  }
  async function msgLoadList() {
    if (simpleOn()) return;
    const r = await mapi("chats");
    if (!r.error) msgCache(r.chats);
    if (msgView !== "list" || !msgOpen()) { if (!r.error) setMsgBadge(r.unread); return; }
    const el = $("chatList");
    if (!el) return;
    if (r.error) { el.innerHTML = `<p class="muted">${esc(r.error)}</p>`; return; }
    if (r.me) { U.msgMe = r.me; }
    setMsgBadge(r.unread);
    const sig = JSON.stringify(r.chats);
    if (sig === msgSig && el.children.length && !el.querySelector(".loading")) return;
    msgSig = sig;
    msgPeople = r.chats.filter((c) => c.with).map((c) => c.with);
    el.innerHTML = r.chats.length ? r.chats.map((c) => `<button type="button" class="chat-row" data-with="${c.group ? `g:${esc(c.group.id)}` : `#${esc(c.with.id)}`}">
        <span class="who">${c.group ? `${groupAv(c.group, "sm")}${esc(c.group.name)} <span class="muted small g-size">· ${c.group.size} ${c.group.size === 1 ? "person" : "people"}</span>` : `${avatarHtml(c.with, "sm")}${esc(msgName(c.with))}`}${c.mention ? '<span class="dot at" title="You were mentioned" aria-label="You were mentioned">@</span>' : ""}${c.unread ? `<span class="dot${c.muted && !c.mention ? " muted" : ""}">${c.unread}</span>` : ""}${c.muted ? '<span class="mute-ic" title="Muted" aria-label="Muted">🔕</span>' : ""}</span><span class="when">${esc(msgWhen(c.last.at))}</span>
        <span class="last">${c.last.from === (U.msgMe || {}).id && !/^@|^#/.test(c.last.text) ? "You: " : ""}${esc(c.last.text || "No messages yet")}</span></button>`).join("")
      : '<p class="muted">No messages yet. Enter someone\'s username or ID above to start.</p>';
  }
  async function msgShowChat(who) {
    msgView = "chat"; msgSel = null; msgSig = ""; msgEditStop(true); msgReplyStop(); msgSeenOpen = false; msgLatOpen = false;
    $("msgAt").classList.add("hidden");
    $("msgBack").classList.remove("hidden");
    $("msgForm").classList.remove("hidden");
    $("msgHelp").classList.add("hidden");
    $("msgChips").classList.add("hidden");
    const grp = String(who).startsWith("g:");
    $("msgTitle").textContent = grp ? "Group" : String(who).replace(/^@/, "");
    $("msgInfo").classList.toggle("hidden", !grp);
    $("msgBody").innerHTML = '<p class="muted">Loading…</p>';
    const r = await mapi("messages", msgQuery(who));
    if (r.error) { $("msgBody").innerHTML = `<p class="muted">${esc(r.error)}</p>`; $("msgForm").classList.add("hidden"); $("msgInfo").classList.add("hidden"); $("msgMute").classList.add("hidden"); msgWith = null; return; }
    msgWith = r.group ? Object.assign({ g: true }, r.group) : r.with;
    msgMuted = !!r.muted; msgMutePaint(); $("msgMute").classList.remove("hidden");
    if (r.group) $("msgTitle").innerHTML = groupAv(r.group, "xs") + esc(r.group.name); else $("msgTitle").innerHTML = avatarHtml(r.with, "xs") + esc(msgName(r.with)) + (r.with && r.with.moff ? ' <span class="chip muted moff-chip">Messages off</span>' : "");
    msgRender(r, true);
    // 12.17: someone in Simple mode can't get messages: say so, and don't offer to send one.
    { const off = !r.group && !!(r.with && r.with.moff), inp = $("msgInput");
      if (inp) { inp.disabled = off; inp.placeholder = off ? "This user has messages disabled." : inp.dataset.ph || "Message"; }
      qsa("#msgForm button").forEach((b) => { b.disabled = off; });
      if (off) $("msgBody").insertAdjacentHTML("beforeend", '<p class="muted small moff-note">This user has messages disabled. They\'re using Simple mode.</p>'); }
    mapi("chats").then((c) => { if (!c.error) setMsgBadge(c.unread); }); // opening a chat marks it read
    if (window.matchMedia("(hover: hover)").matches) $("msgInput").focus();
  }
  const REPEAT_LABEL = { day: "every day", week: "every week", month: "every month" };
  let msgRemOpen = false;
  // Set a reminder in this chat: at that time it's posted here and everyone in the chat gets a notification.
  function msgRemindModal(pre) {
    if (!msgWith) return;
    const t = new Date(Date.now() + 864e5), d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const p = pre || {};
    openModal(`⏰ Reminder in ${msgWith.g ? msgWith.name : msgName(msgWith)}`, `<div class="group-form">
        <label>Remind everyone to…<input id="remText" type="text" maxlength="200" autocomplete="off" placeholder="Pay rent, trash night, Venmo me…" value="${esc(p.text || "")}" /></label>
        <div class="rem-when"><label>Day<input id="remDate" type="date" value="${esc(p.date || d)}" /></label><label>Time<input id="remTime" type="time" value="${esc(p.time || "09:00")}" /></label></div>
        <label>Repeat<select id="remRepeat"><option value="none">Just once</option><option value="day">Every day</option><option value="week">Every week</option><option value="month">Every month</option></select></label>
        <p class="muted small">At that time it's posted in this chat and ${msgWith.g ? "everyone in the group gets" : "you both get"} a notification, even with the app closed. Anyone in the chat can cancel it.</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Set reminder", act: async () => {
        const text = $("remText").value.trim(), date = $("remDate").value, time = $("remTime").value || "09:00";
        if (!text) { toast("What's the reminder for?"); return; }
        if (!date) { toast("Pick a day."); return; }
        const at = new Date(`${date}T${time}`).getTime();
        if (!(at > Date.now())) { toast("Pick a time that hasn't passed yet."); return; }
        const r = await mapi("rset", Object.assign(msgWith.g ? { group: msgWith.id } : { with: "#" + msgWith.id }, { text, at, repeat: $("remRepeat").value, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }));
        if (r.error) { toast(r.error); return; }
        closeModal(); toast(`Reminder set for ${r.reminder.when}. ⏰`);
        await msgRefreshChat(); $("msgBody").scrollTop = $("msgBody").scrollHeight;
      } }]);
    if (p.repeat) $("remRepeat").value = p.repeat;
    setTimeout(() => { if (!p.text && $("remText")) $("remText").focus(); }, 50);
  }
  let msgFocus = null, msgEditing = 0, msgHeld = false;
  // 12.19: the message you're replying to ({ id, from, text }), whether this chat is muted, and the Seen names open.
  let msgReply = null, msgMuted = false, msgSeenOpen = false, msgLatOpen = false;
  const MSG_REACTS = ["❤️", "😂", "👍", "😮", "😢", "🙏"];
  const msgNotBub = (m) => !!(m.meta && (m.meta.type === "event" || m.meta.type === "reminder" || m.meta.type === "pollres"));
  // A name in a chat: "You", Timely for its own messages, or the person.
  function msgNameIn(id) {
    const me = (U.msgMe || {}).id, people = (msgWith && msgWith.people) || {};
    if (id === me) return "You";
    if (id === "timely") return botName();
    return msgName(people[id] || (msgWith && !msgWith.g && msgWith.id === id ? msgWith : (msgWith && msgWith.members || []).find((x) => x.id === id) || { id }));
  }
  // 12.19: @name in a group: the person's name stands out (yours more). A dot or dash after it ends the sentence.
  function msgAtHtml(text) {
    const me = (U.msgMe || {}).id, list = msgWith && msgWith.g ? (msgWith.members || []).filter((x) => x.username) : [];
    if (!list.length) return esc(text);
    const find = (lc) => list.find((x) => x.username.toLowerCase() === lc);
    return esc(text).replace(/(^|[^A-Za-z0-9_.@-])@([A-Za-z0-9_.-]{3,20})/g, (all, pre, n) => {
      let x = find(n.toLowerCase()), name = n;
      if (!x) { name = n.replace(/[.-]+$/, ""); x = find(name.toLowerCase()); }
      return x ? `${pre}<b class="at${x.id === me ? " me" : ""}">@${name}</b>${n.slice(name.length)}` : all;
    });
  }
  function msgMutePaint() {
    const b = $("msgMute"); if (!b) return;
    b.textContent = msgMuted ? "🔕" : "🔔";
    b.setAttribute("aria-pressed", String(msgMuted));
    b.setAttribute("aria-label", msgMuted ? "Muted. Tap to unmute this chat" : "Mute this chat");
    b.title = msgMuted ? "Muted: tap to unmute" : "Mute this chat";
    b.classList.toggle("on", msgMuted);
  }
  // Reply: a short quote of the message shows over the box, and goes with what you send.
  function msgReplyStart(id) {
    const m = ($("msgBody")._msgs || []).find((x) => x.id === id);
    if (!m) return;
    if (msgEditing) msgEditStop(true);
    msgReply = { id: m.id, from: m.from, text: m.meta && m.meta.type === "sticker" ? "🙂 Sticker" : m.text };
    msgSel = null; msgSig = "";
    msgRender(Object.assign({ messages: $("msgBody")._msgs }, $("msgBody")._r));
    const t = msgReply.text.length > 70 ? msgReply.text.slice(0, 69).trimEnd() + "…" : msgReply.text;
    $("msgReplyTxt").innerHTML = `↩️ Replying to <b>${esc(msgNameIn(m.from) === "You" ? "yourself" : msgNameIn(m.from))}</b>: ${esc(t)}`;
    $("msgReplyBar").classList.remove("hidden");
    $("msgInput").focus();
  }
  function msgReplyStop() {
    msgReply = null;
    if ($("msgReplyBar")) $("msgReplyBar").classList.add("hidden");
  }
  // @ in a group: the people you can mention (not someone in Simple mode, who has messages off).
  function msgAtPaint() {
    const box = $("msgAt"), inp = $("msgInput");
    if (!box || !inp) return;
    const me = (U.msgMe || {}).id, m = msgWith && msgWith.g && msgView === "chat" && !msgEditing ? /(^|\s)@([A-Za-z0-9_.-]{0,20})$/.exec(inp.value.slice(0, inp.selectionStart == null ? inp.value.length : inp.selectionStart)) : null;
    const typed = m ? m[2].toLowerCase() : "", list = m ? (msgWith.members || []).filter((x) => x.id !== me && x.username && !x.moff && x.username.toLowerCase().startsWith(typed)).slice(0, 6) : [];
    box.innerHTML = list.map((x) => `<button type="button" data-at="${esc(x.username)}">${avatarHtml(x, "xs")}@${esc(x.username)}</button>`).join("");
    box.classList.toggle("hidden", !list.length);
  }
  function msgAtPick(name) {
    const inp = $("msgInput"), end = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
    const head = inp.value.slice(0, end).replace(/@([A-Za-z0-9_.-]{0,20})$/, "@" + name + " ");
    inp.value = head + inp.value.slice(end).replace(/^\s+/, "");
    inp.focus();
    try { inp.setSelectionRange(head.length, head.length); } catch (_) { /* some inputs can't */ }
    msgAtPaint();
  }
  function msgRender(r, scroll) {
    const sig = JSON.stringify(r.messages) + "|" + JSON.stringify(r.reminders || []) + "|" + JSON.stringify(r.seen || {}) + "|" + JSON.stringify(r.later || []) + "|" + msgSel + "|" + msgSeenOpen + "|" + msgLatOpen;
    if (sig === msgSig) return;
    msgSig = sig;
    const me = (U.msgMe || {}).id;
    const pins = r.messages.filter((m) => m.pinned);
    if (r.people) msgWith && (msgWith.people = r.people);
    const people = (msgWith && msgWith.people) || {};
    // 12.14: names for reactions and Seen ("You" for you).
    const nameOf = (id) => msgNameIn(id);
    const reacts = (r.reacts || MSG_REACTS).slice(0, 6), editMs = (r.editMin || 15) * 60e3 - 5e3;
    // Seen: under your last message (when nothing came after it), once the others have opened the chat.
    const real = r.messages.filter((m) => !msgNotBub(m)), lastReal = real[real.length - 1];
    // 12.19: in a group, "Seen by Avery", then "Seen by 2 users" and so on (tap it for the names). People in Simple mode
    // can't see messages, so they don't count.
    let seenAt = null, seenText = "", seenWho = [];
    if (lastReal && lastReal.from === me && !(lastReal.meta && lastReal.meta.type === "unsent") && r.seen) {
      const who = Object.keys(r.seen).filter((id) => r.seen[id] >= lastReal.id);
      const others = msgWith && msgWith.g ? (msgWith.members || []).filter((x) => x.id !== me && !x.moff).length : 1;
      if (who.length) {
        seenAt = lastReal; seenWho = who;
        seenText = !msgWith || !msgWith.g ? "Seen" : who.length === 1 ? "Seen by " + nameOf(who[0]) : who.length >= others ? "Seen by everyone" : `Seen by ${who.length} users`;
      }
    }
    const bub = (m) => {
      const mine = m.from === me, ty = (m.meta && m.meta.type) || "";
      if (ty === "pollres") return `<div class="msg-rem msg-pollres" data-mid="${m.id}"><span class="rem-tag">📊 Poll result</span>${esc(m.text.replace(/^📊\s*/, ""))}<small>${esc(msgWhen(m.at))}</small></div>`;
      if (m.meta && m.meta.type === "event") return `<div class="msg-event" data-mid="${m.id}">${esc(m.text)} <small>${esc(msgWhen(m.at))}</small></div>`;
      if (m.meta && m.meta.type === "reminder") return `<div class="msg-rem" data-mid="${m.id}"><span class="rem-tag">⏰ Reminder${m.meta.repeat && m.meta.repeat !== "none" ? ` · ${esc(REPEAT_LABEL[m.meta.repeat] || "")}` : ""}</span>${esc(m.text.replace(/^⏰\s*/, ""))}<small>Set by ${esc(m.meta.by === me ? "you" : msgName(people[m.meta.by] || (msgWith && !msgWith.g && msgWith.id === m.meta.by ? msgWith : { id: m.meta.by })))} · ${esc(msgWhen(m.at))}</small></div>`;
      if (m.meta && m.meta.type === "unsent") return `<div class="msg-unsent${mine ? "" : " theirs"}" data-mid="${m.id}">${esc(nameOf(m.from))} unsent a message <small>${esc(msgWhen(m.at))}</small></div>`;
      const from = msgWith && msgWith.g && !mine ? `<span class="bub-from">${esc(msgName(people[m.from] || { id: m.from }))}</span>` : "";
      const bill = m.meta && m.meta.bill, rq = m.meta && m.meta.reply;
      // 12.19: a reply shows a short quote of the message it answers; tap it to see that message.
      const quote = rq ? `<button type="button" class="bub-quote" data-jump="${+rq.id || 0}"><b>${esc(nameOf(rq.from))}</b><span>${rq.gone ? "<i>Message unsent</i>" : esc(rq.text || "")}</span></button>` : "";
      const stk = ty === "sticker" ? msgStickerHtml(m.meta.s) : "";
      let inner = ty === "poll" ? msgPollHtml(m, me, nameOf) : stk || msgAtHtml(m.text);
      if (bill) {
        const a = window.TBAsk.billActions(bill, tctx());
        inner = `<span class="bill-tag">${billIconHtml(msgBillLook(bill), "xs")}${({ remind: "Bill reminder", suggest: "💡 Bill idea", share: "Shared bill" })[bill.note] || "Bill"}</span>${esc(m.text.replace(/^🧾\s*/, ""))}` +
          (mine ? "" : `<span class="bill-acts">${a.have ? '<button type="button" disabled>✅ In your bills</button>' : `<button type="button" data-askq="${esc(a.add)}">➕ Add to my bills</button>`}<button type="button" data-askq="${esc(a.remind)}">⏰ Remind me</button></span>`);
      }
      let h = `<div class="bub${mine ? " mine" : ""}${bill ? " bill" : ""}${ty === "poll" ? " poll" : ""}${stk ? " sticker" : ""}" data-mid="${m.id}">${from}${quote}${m.pinned ? "📌 " : ""}${inner}<small>${esc(msgWhen(m.at))}${m.edited ? " · Edited" : ""}</small></div>`;
      if (!mine) {
        // Their picture sits by the last message in a row from them; earlier ones keep the space.
        const nx = r.messages[r.messages.indexOf(m) + 1], last = !nx || nx.from !== m.from || msgNotBub(nx) || (nx.meta && nx.meta.type === "unsent");
        const who = people[m.from] || (msgWith && !msgWith.g && msgWith.id === m.from ? msgWith : { id: m.from });
        h = `<div class="bub-line">${last ? avatarHtml(who, "xs") : '<span class="av-gap"></span>'}${h}</div>`;
      }
      // Reactions under it: each one once, with how many; yours is outlined. Tapping one gives you that one too.
      const re = m.re ? Object.keys(m.re) : [], side = mine ? "" : " theirs";
      if (re.length) {
        const by = {};
        re.forEach((id) => { (by[m.re[id]] || (by[m.re[id]] = [])).push(id); });
        h += `<div class="bub-re${side}">${Object.keys(by).map((e) => `<button type="button" data-react="${esc(e)}" data-rmid="${m.id}" aria-pressed="${by[e].indexOf(me) >= 0}"${by[e].indexOf(me) >= 0 ? ' class="on"' : ""} title="${esc(by[e].map(nameOf).join(", "))}">${esc(e)}${by[e].length > 1 ? `<b>${by[e].length}</b>` : ""}</button>`).join("")}</div>`;
      }
      if (seenAt === m) {
        h += seenWho.length > 1 && msgWith && msgWith.g ? `<button type="button" class="bub-seen" data-seen="1" aria-expanded="${msgSeenOpen}">${esc(seenText)}</button>` : `<div class="bub-seen">${esc(seenText)}</div>`;
        if (msgSeenOpen && seenWho.length > 1) h += `<div class="bub-seen-who">${esc(seenWho.map(nameOf).join(", "))}</div>`;
      }
      if (msgSel === m.id) {
        // Pressed and held (or tapped): quick reactions, who reacted, then pin, copy and, for your own, edit and unsend
        // for 15 minutes (delete after that).
        const myRe = (m.re || {})[me] || "", fresh = mine && Date.now() - m.at < editMs;
        h += `<div class="bub-react${side}" role="group" aria-label="React to this message">${reacts.map((e) => `<button type="button" data-react="${esc(e)}" data-rmid="${m.id}" aria-pressed="${myRe === e}"${myRe === e ? ' class="on"' : ""}>${esc(e)}</button>`).join("")}</div>`;
        if (re.length) h += `<div class="bub-who${side}">${re.map((id) => `${esc(m.re[id])} ${esc(nameOf(id))}`).join(" · ")}</div>`;
        h += `<div class="bub-acts${side}"><button type="button" data-reply="${m.id}">↩️ Reply</button><button type="button" data-pin="${m.id}" data-on="${m.pinned ? 0 : 1}">${m.pinned ? "Unpin" : "📌 Pin"}</button>${ty ? "" : `<button type="button" data-copy="${m.id}">Copy</button><button type="button" data-mkev="${m.id}">📅 Add to calendar</button>`}${mine ? (fresh ? `${ty ? "" : `<button type="button" data-edit="${m.id}">Edit</button>`}<button type="button" data-unsend="${m.id}">Unsend</button>` : `<button type="button" data-del="${m.id}">Delete</button>`) : ""}</div>`;
      }
      return h;
    };
    const body = $("msgBody");
    const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 60;
    const rems = r.reminders || [];
    const remBox = rems.length ? `<details class="rems"${msgRemOpen ? " open" : ""}><summary>⏰ ${rems.length} reminder${rems.length === 1 ? "" : "s"} set · next ${esc(rems[0].when)}</summary>${rems.map((x) => `<div class="rem-row"><span><b>${esc(x.text)}</b><small>${esc(x.when)}${x.repeat !== "none" ? ` · ${esc(REPEAT_LABEL[x.repeat])}` : ""} · set by ${esc(x.by === me ? "you" : msgName(people[x.by] || (msgWith && !msgWith.g && msgWith.id === x.by ? msgWith : { id: x.by })))}</small></span><button type="button" class="link-btn" data-rcancel="${esc(x.id)}">Cancel</button></div>`).join("")}</details>` : "";
    // 12.19: your messages waiting to be sent later (only you see them): send one now or cancel it.
    const lats = r.later || [];
    const latBox = lats.length ? `<details class="rems laters"${msgLatOpen ? " open" : ""}><summary>📨 ${lats.length === 1 ? "1 message waiting to send" : `${lats.length} messages waiting · next ${esc(msgWhen(lats[0].at))}`}</summary>${lats.map((x) => `<div class="rem-row"><span class="rem-tx"><b>${esc(x.text)}</b><small>${esc(msgWhen(x.at))}${x.meta && x.meta.reply ? " · a reply" : ""} · only you can see this</small></span><span class="lat-acts"><button type="button" class="link-btn" data-lsend="${esc(x.id)}">Send now</button><button type="button" class="link-btn danger" data-lcancel="${esc(x.id)}">Cancel</button></span></div>`).join("")}</details>` : "";
    body.innerHTML = remBox + latBox + (pins.length ? `<div class="pins"><b>📌 Pinned (${pins.length}/${r.pins || 10})</b>${pins.map((m) => `<div>${esc(m.text)}</div>`).join("")}</div>` : "") +
      `<div class="bubbles">${r.messages.length ? r.messages.map(bub).join("") : '<p class="muted">Say hi! 👋</p>'}</div>
      <div class="keep-note">Each chat keeps the last ${r.keep || 100} messages plus ${r.pins || 10} pinned. Press and hold a message to reply, react, pin or copy it, or add it to your calendar. Your own can be edited or unsent for ${r.editMin || 15} minutes.</div>`;
    body._msgs = r.messages; body._r = { keep: r.keep, pins: r.pins, reminders: r.reminders, seen: r.seen, editMin: r.editMin, reacts: r.reacts, later: r.later, muted: r.muted }; body._rems = rems;
    // New messages pop in (not the ones already there when the chat opened); one from them dings, if sounds are on.
    const ck = msgWith ? msgKey(msgWith) : "", seen = body._ids;
    if (seen && body._ck === ck) {
      let theirs = false;
      r.messages.forEach((m) => { if (seen.has(m.id)) return; const el = body.querySelector(`.bub[data-mid="${m.id}"]`); if (el && !noFx()) el.classList.add("pop-in"); if (m.from !== me) theirs = true; });
      if (theirs) sfx("ding");
    }
    body._ck = ck; body._ids = new Set(r.messages.map((m) => m.id));
    if (scroll || atBottom) body.scrollTop = body.scrollHeight;
    // Opened from a notification: show that message (it was sent the moment the notification was made).
    const f = scroll ? msgFocus : null;
    if (scroll) msgFocus = null;
    if (f && Date.now() - f.t < 15e3) {
      const m = f.id ? r.messages.find((x) => x.id === f.id) : r.messages.find((x) => x.at === f.at) || r.messages.filter((x) => x.at <= f.at + 2e3 && x.at >= f.at - 6e4).pop();
      const el = m && body.querySelector(`[data-mid="${m.id}"]`);
      if (el) {
        // Scroll the chat only: scrollIntoView could also move the page (or the screen on iOS) under the open window.
        const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
        body.scrollTop = Math.max(0, top - (body.clientHeight - el.offsetHeight) / 2);
        el.classList.add("bub-flash"); setTimeout(() => el.classList.remove("bub-flash"), 1800);
      }
    }
    msgHelpRender(r.messages);
  }
  // 12.19: a poll: its question, the choices with how many picked each (and who), and when it closes.
  function msgPollHtml(m, me, nameOf) {
    const x = m.meta, p = m.poll || { closed: false, votes: {} }, votes = p.votes || {}, ids = Object.keys(votes), mine = votes[me];
    const by = (x.opts || []).map((_, i) => ids.filter((u) => votes[u] === i)), top = Math.max(0, ...by.map((l) => l.length));
    const rows = (x.opts || []).map((o, i) => {
      const l = by[i], pct = ids.length ? Math.round((l.length * 100) / ids.length) : 0, win = p.closed && top > 0 && l.length === top;
      return `<button type="button" class="poll-opt${mine === i ? " on" : ""}${win ? " win" : ""}" data-vote="${i}" data-vmid="${m.id}" aria-pressed="${mine === i}"${p.closed ? " disabled" : ""} style="--p:${pct}%"><span class="po-row"><span class="po-txt">${mine === i ? "✓ " : ""}${esc(o)}</span><b>${l.length}</b></span>${l.length ? `<span class="po-who">${esc(l.map(nameOf).join(", "))}</span>` : ""}</button>`;
    }).join("");
    const when = p.closed ? "Closed" : p.ends ? `Closes ${msgWhen(p.ends)}` : "Open";
    return `<span class="poll-q">📊 ${esc(x.q || "")}</span><span class="poll-opts">${rows}</span><span class="poll-foot">${ids.length} vote${ids.length === 1 ? "" : "s"} · ${esc(when)}${!p.closed && m.from === me ? ` <button type="button" class="link-btn" data-pclose="${m.id}">Close poll</button>` : ""}</span>`;
  }
  // 12.19: a Timely sticker: a character with a face ("bao:love"), drawn here.
  function ownKey(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function msgStickerHtml(code) {
    const p = String(code || "").split(":");
    if (!ownKey(TB.CHARS, p[0]) || !ownKey(TB.MOODS, p[1])) return "";
    return `<span class="stk" role="img" aria-label="${esc(TB.CHARS[p[0]].name)} sticker, ${esc(TB.MOODS[p[1]].toLowerCase())}">${TB.svg({ char: p[0], mood: p[1], noHoliday: true, cls: "stk-svg" })}</span>`;
  }
  const msgDest = (w) => (w.g ? { group: w.id } : { to: "#" + w.id });
  const msgTomorrow = () => { const t = new Date(Date.now() + 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
  let stkChar = "";
  function msgStickerModal() {
    if (!msgWith) return;
    if (!stkChar || !ownKey(TB.CHARS, stkChar)) stkChar = botCfg().char || "timely";
    const paint = () => {
      $("stkChars").innerHTML = TB.CHAR_ORDER.map((c) => `<button type="button" class="stk-ch${c === stkChar ? " on" : ""}" data-stkc="${c}" aria-pressed="${c === stkChar}" aria-label="${esc(TB.CHARS[c].name)}" title="${esc(TB.CHARS[c].name)}">${TB.svg({ char: c, mood: "happy", noHoliday: true, cls: "stk-mini" })}</button>`).join("");
      $("stkFaces").innerHTML = TB.MOOD_ORDER.map((md) => `<button type="button" class="stk-face" data-stk="${stkChar}:${md}" aria-label="Send ${esc(TB.CHARS[stkChar].name)}, ${esc(TB.MOODS[md].toLowerCase())}">${TB.svg({ char: stkChar, mood: md, noHoliday: true, cls: "stk-pick" })}<small>${esc(TB.MOODS[md])}</small></button>`).join("");
    };
    openModal("🙂 Send a sticker", `<div class="stk-sheet"><div class="stk-chars" id="stkChars" role="group" aria-label="Character"></div><div class="stk-faces" id="stkFaces"></div><p class="muted small">Tap a face to send it.</p></div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }]);
    paint();
    $("stkChars").onclick = (e) => { const b = e.target.closest("[data-stkc]"); if (b) { stkChar = b.dataset.stkc; paint(); } };
    $("stkFaces").onclick = async (e) => {
      const b = e.target.closest("[data-stk]"), w = msgWith;
      if (!b || !w) return;
      closeModal();
      const rp = msgReply;
      const r = await mapi("send", Object.assign(msgDest(w), { sticker: b.dataset.stk }, rp ? { reply: rp.id } : {}));
      if (r.error) { toast(r.error); return; }
      if (msgReply === rp) msgReplyStop();
      sfx("send");
      if (msgWith === w) { await msgRefreshChat(); $("msgBody").scrollTop = $("msgBody").scrollHeight; }
    };
  }
  // 12.19: a poll: a question and 2 to 6 choices. It can close at a set time; then Timely posts the result.
  function msgPollModal() {
    if (!msgWith) return;
    const w = msgWith, inp = (i) => `<input class="poll-in" type="text" maxlength="60" autocomplete="off" placeholder="Choice ${i}" aria-label="Choice ${i}" />`;
    openModal("📊 New poll", `<div class="group-form poll-form">
        <label>Question<input id="pollQ" type="text" maxlength="140" autocomplete="off" placeholder="Pizza or tacos?" /></label>
        <div class="poll-ins" id="pollOpts">${inp(1)}${inp(2)}</div>
        <button type="button" class="link-btn" id="pollAdd">➕ Add a choice</button>
        <label>Closes<select id="pollEnds"><option value="">When I close it</option><option value="60">In 1 hour</option><option value="180">In 3 hours</option><option value="1440">In 1 day</option><option value="4320">In 3 days</option><option value="10080">In 1 week</option><option value="pick">Pick a day and time…</option></select></label>
        <div class="rem-when hidden" id="pollPick"><label>Day<input id="pollDate" type="date" value="${msgTomorrow()}" /></label><label>Time<input id="pollTime" type="time" value="18:00" /></label></div>
        <p class="muted small">Everyone in the chat picks one choice and can change it, and everyone sees who picked what. When it closes, ${esc(botName())} posts the result here.</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Send poll", act: async () => {
        const q = $("pollQ").value.trim(), opts = qsa("#pollOpts .poll-in").map((x) => x.value.trim()).filter(Boolean);
        if (!q) { toast("Type the question first."); $("pollQ").focus(); return; }
        if (opts.length < 2) { toast("Add at least two choices."); return; }
        const v = $("pollEnds").value;
        let ends = null;
        if (v === "pick") {
          ends = new Date(`${$("pollDate").value}T${$("pollTime").value || "18:00"}`).getTime();
          if (!(ends > Date.now() + 5 * 60e3 - 30e3)) { toast("Pick an end time at least 5 minutes from now."); return; }
        } else if (v) ends = Date.now() + +v * 60e3;
        const r = await mapi("poll", Object.assign(msgDest(w), { q, opts }, ends ? { ends } : {}));
        if (r.error) { toast(r.error); return; }
        closeModal(); sfx("send");
        if (msgWith === w) { msgSig = ""; await msgRefreshChat(); $("msgBody").scrollTop = $("msgBody").scrollHeight; }
      } }]);
    $("pollAdd").onclick = () => {
      const n = qsa("#pollOpts .poll-in").length;
      if (n >= 6) return;
      $("pollOpts").insertAdjacentHTML("beforeend", inp(n + 1));
      const all = qsa("#pollOpts .poll-in"); all[all.length - 1].focus();
      if (n + 1 >= 6) $("pollAdd").classList.add("hidden");
    };
    $("pollEnds").onchange = () => $("pollPick").classList.toggle("hidden", $("pollEnds").value !== "pick");
    setTimeout(() => { if ($("pollQ")) $("pollQ").focus(); }, 50);
  }
  // 12.19: send what you typed later: it waits in the chat (only you see it) and goes out at the time you pick.
  function msgLaterModal() {
    if (!msgWith) return;
    const text = $("msgInput").value.trim();
    if (msgEditing) { toast("Save or cancel your edit first."); return; }
    if (!text) { toast("Type your message first, then tap Send later."); $("msgInput").focus(); return; }
    const w = msgWith, rp = msgReply;
    openModal("📨 Send later", `<div class="group-form">
        <div class="later-prev">${esc(text)}</div>
        <label>Send it<select id="latWhen"><option value="60">In 1 hour</option><option value="180">In 3 hours</option><option value="tom9" selected>Tomorrow at 9 AM</option><option value="pick">Pick a day and time…</option></select></label>
        <div class="rem-when hidden" id="latPick"><label>Day<input id="latDate" type="date" value="${msgTomorrow()}" /></label><label>Time<input id="latTime" type="time" value="09:00" /></label></div>
        <p class="muted small">Only you can see it waiting in this chat, where you can send it early or cancel it.${rp ? " It goes out as a reply." : ""}</p>
      </div>`, [{ label: "Cancel", cls: "ghost", act: () => closeModal() }, { label: "Schedule", act: async () => {
        const v = $("latWhen").value;
        let at;
        if (v === "pick") at = new Date(`${$("latDate").value}T${$("latTime").value || "09:00"}`).getTime();
        else if (v === "tom9") { const x = new Date(); x.setDate(x.getDate() + 1); x.setHours(9, 0, 0, 0); at = x.getTime(); }
        else at = Date.now() + +v * 60e3;
        if (!(at > Date.now() + 55e3)) { toast("Pick a time at least a minute from now."); return; }
        const r = await mapi("later", Object.assign(msgDest(w), { text, at }, rp ? { reply: rp.id } : {}));
        if (r.error) { toast(r.error); return; }
        closeModal();
        if ($("msgInput").value.trim() === text) $("msgInput").value = "";
        if (msgReply === rp) msgReplyStop();
        toast(`Scheduled for ${msgWhen(r.later.at)}. 📨`);
        if (msgWith === w) { msgLatOpen = true; msgSig = ""; await msgRefreshChat(); }
      } }]);
    $("latWhen").onchange = () => $("latPick").classList.toggle("hidden", $("latWhen").value !== "pick");
  }
  // Timely reads the last message they sent you and helps: is it a swap, a cover, your schedule?
  const tctx = () => ({ S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now() });
  function msgHelpRender(msgs) {
    const me = (U.msgMe || {}).id, real = msgs.filter((m) => !msgNotBub(m) && !(m.meta && m.meta.type === "unsent")), last = real[real.length - 1];
    let h = { note: "", q: "", replies: [] };
    if (last && last.from !== me) { try { h = window.TBAsk.msgHelp(last.text, tctx(), last.meta); } catch (_) {} }
    const help = $("msgHelp");
    const billBtns = h.bill && !(last.meta && last.meta.bill) ? `${h.add ? ` <button type="button" data-askq="${esc(h.add)}">➕ Add it</button>` : ""} <button type="button" data-askq="${esc(h.remind)}">⏰ Remind me</button>` : "";
    help.innerHTML = h.note ? `${timely("")}<div>${esc(h.note)}${h.q ? ` <button type="button" data-askq="${esc(h.q)}">Ask Timely →</button>` : ""}${billBtns}</div>` : "";
    help.classList.toggle("hidden", !h.note);
    const chips = (last && last.from !== me ? h.replies : []).map((x) => ({ label: x, fill: x }))
      .concat([{ label: "⏰ Reminder", share: "remind" }, { label: "📨 Send later", share: "later" }, { label: "📊 Poll", share: "poll" }, { label: "🙂 Sticker", share: "sticker" }, { label: "🧾 Bill", share: "bill" }, { label: "📅 Share my week", share: "week" }, { label: "🏖️ Next day off", share: "off" }, { label: "🕓 When I get off", share: "getoff" }]);
    $("msgChips").innerHTML = chips.map((c) => `<button type="button" ${c.share ? `data-share="${c.share}"` : `data-fill="${esc(c.fill)}"`}>${esc(c.label)}</button>`).join("");
    $("msgChips").classList.remove("hidden");
  }
  // 12.14: your reaction shows at once; the same one again takes it back. Then the server's copy.
  async function msgReact(id, emoji) {
    const body = $("msgBody"), msgs = body._msgs || [], m = msgs.find((x) => x.id === id), me = (U.msgMe || {}).id;
    if (!m || !me) return;
    const re = Object.assign({}, m.re || {}), off = re[me] === emoji;
    if (off) delete re[me]; else re[me] = emoji;
    if (Object.keys(re).length) m.re = re; else delete m.re;
    msgSel = null; msgSig = "";
    msgRender(Object.assign({ messages: msgs }, body._r));
    const chip = !off && !noFx() && body.querySelector(`.bub-re [data-rmid="${id}"].on`);
    if (chip) chip.classList.add("re-pop");
    const r = await mapi("react", { id, emoji: off ? "" : emoji });
    if (r.error) toast(r.error);
    msgSig = ""; await msgRefreshChat();
  }
  // Edit: the text goes back in the box, and Send saves it instead.
  function msgEditStart(id) {
    const m = ($("msgBody")._msgs || []).find((x) => x.id === id);
    if (!m) return;
    msgReplyStop();
    msgEditing = id; msgSel = null; msgSig = "";
    msgRender(Object.assign({ messages: $("msgBody")._msgs }, $("msgBody")._r));
    $("msgInput").value = m.text;
    $("msgEditBar").classList.remove("hidden");
    $("msgSendBtn").textContent = "Save";
    $("msgInput").focus();
  }
  function msgEditStop(clear) {
    if (msgEditing && clear) $("msgInput").value = "";
    msgEditing = 0;
    $("msgEditBar").classList.add("hidden");
    $("msgSendBtn").textContent = "Send";
  }
  async function msgRefreshChat() {
    if (msgView !== "chat" || !msgWith) return;
    const key = msgKey(msgWith);
    const r = await mapi("messages", msgQuery(key));
    if (r.error && msgWith && msgWith.g && /group is gone|not in that group/.test(r.error)) { toast(r.error); msgShowList(); return; }
    if (!r.error && msgView === "chat" && msgKey(msgWith) === key) {
      if (r.group) { const keepPeople = msgWith.people; msgWith = Object.assign({ g: true }, r.group, { people: r.people || keepPeople }); $("msgTitle").innerHTML = groupAv(r.group, "xs") + esc(r.group.name); }
      if (r.muted !== undefined && !!r.muted !== msgMuted) { msgMuted = !!r.muted; msgMutePaint(); }
      msgRender(r);
    }
  }
  // Check for new messages: often while a chat is open, every minute otherwise.
  function msgSchedule() {
    clearTimeout(msgTimer);
    if (!SERVER || !U.msgMe) return;
    const ms = msgOpen() ? (msgView === "chat" ? 4000 : 10000) : U.tab === "bills" ? 20000 : 60000;
    msgTimer = setTimeout(async () => {
      if (!document.hidden && !msgBusy) {
        msgBusy = true;
        // With an account, the 5-second check-in (beatRun) catches new messages and shared bills; this keeps an open chat fresh.
        try { if (msgOpen() && msgView === "chat") await msgRefreshChat(); else if (msgOpen() || !sbOk()) await msgLoadList(); } finally { msgBusy = false; }
        if (!sbOk()) sbSync(U.tab === "bills" ? 10e3 : 30e3);
      }
      msgSchedule();
    }, ms);
  }
  // The check-in: every 5 seconds while the app is on screen, ask the server what changed (a tiny request),
  // then download only that: your data from another phone, messages, shared bills (and mutuals), Borrowed Funds.
  // Your own changes are sent about a second after you make them (queueData, sbQueue).
  const BEAT_MS = 5000;
  let beat = null, beatTimer = null, beatBusy = false;
  function beatSchedule(ms) { clearTimeout(beatTimer); if (sbOk()) beatTimer = setTimeout(beatRun, ms == null ? BEAT_MS : ms); }
  async function beatRun() {
    if (document.hidden || beatBusy || !sbOk()) { beatSchedule(); return; }
    beatBusy = true;
    try {
      const r = await mapi("stamp");
      if (!r || !r.ok) return;
      if (r.simple !== undefined && !!r.simple !== !!U.simple) simpleApply(!!r.simple); // switched on another phone or by the Admin
      if (r.icons !== undefined && r.icons !== (T.iconLib().v || 0)) await libFetch();
      if (r.notes !== undefined && (r.notes > (NB.top || 0) || (r.notesN !== undefined && r.notesN !== (NB.n || 0)))) await notesFetch();
      notesDue();
      if (U.sevQ && Object.keys(U.sevQ).length) evFlush();
      if (!beat) { beat = r; if (r.events !== undefined) evSync(); return; } // just signed in: everything else was loaded a moment ago
      const next = Object.assign({}, beat);
      if (r.data !== beat.data) {
        if (!(U.dataSync && r.data === U.dataSync.updated) && !dataBusy) await dataPull();
        if (!dataBusy) next.data = r.data;
      }
      if (r.msg !== beat.msg && !msgBusy) {
        msgBusy = true;
        try { if (msgOpen() && msgView === "chat") await msgRefreshChat(); else await msgLoadList(); } finally { msgBusy = false; }
        next.msg = r.msg;
      }
      let jarsDone = false;
      if ((r.bills !== beat.bills || r.ious !== beat.ious) && !sbBusy) {
        if (r.bills !== beat.bills) { sbAt = 0; await sbSync(0); jarsDone = true; } else await iouSync();
        next.bills = r.bills; next.ious = r.ious;
      }
      // 12.14: a shared jar someone else changed (money in or out, a new goal) shows on a phone that's already open.
      if (r.jars !== undefined && r.jars !== beat.jars && !sbBusy) {
        if (!jarsDone) await jarSync();
        next.jars = r.jars;
      }
      if (r.events !== undefined && r.events !== beat.events && !evSyncing) { await evSync(); next.events = r.events; }
      beat = next;
    } catch (_) { /* offline: try again next time */ } finally { beatBusy = false; beatSchedule(); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) beatSchedule(300); });
  // Clicking back into the window (two windows side by side never hide): check right away.
  window.addEventListener("focus", () => { if (sbOk()) { beatSchedule(300); mutualsFresh(); } });
  function wireMessages() {
    $("inboxBtn").addEventListener("click", () => openInbox());
    $("tabMsgs").addEventListener("click", () => openMessages());
    $("tabTimely").addEventListener("click", () => { showPane("timely"); msgSchedule(); });
    $("tabNotes").addEventListener("click", () => showPane("notes"));
    $("notesBody").addEventListener("click", (e) => { if (e.target.closest("#notesClear")) { notesClearAsk(); return; } const r = e.target.closest("[data-note]"); if (r) noteOpen(r.dataset.note, +r.dataset.nat); });
    // Swipe a notification: right deletes it (asks first), left opens what it's about.
    swipeRows($("notesBody"), (key, row) => noteDelAsk(key, row), (ref, row) => { const b = qs(".note-row", row); noteOpen(ref, b ? +b.dataset.nat : 0); }, { tip: "noteSwipe" });
    // Quick replies and "share my week" fill the box; you still tap Send.
    $("msgChips").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const back = '<button type="button" data-billback="1">← Back</button>';
      if (b.dataset.share === "remind") { msgRemindModal(); return; }
      if (b.dataset.share === "later") { msgLaterModal(); return; }
      if (b.dataset.share === "poll") { msgPollModal(); return; }
      if (b.dataset.share === "sticker") { msgStickerModal(); return; }
      if (b.dataset.share === "bill") {
        const list = (S.bills || []).filter((x) => x.name).slice(0, 10);
        $("msgChips").innerHTML = list.map((x) => `<button type="button" data-pickbill="${esc(x.id)}">${billIconHtml(x, "xs")}${esc(x.name)}</button>`).join("") + '<button type="button" data-billtype="1">✏️ Type one</button>' + back;
        return;
      }
      if (b.dataset.billback) { msgHelpRender($("msgBody")._msgs || []); return; }
      if (b.dataset.billtype) { msgBill = null; $("msgInput").value = "🧾 Reminder: "; $("msgInput").placeholder = "Like “Rent $900 due Nov 27”"; $("msgInput").focus(); msgHelpRender($("msgBody")._msgs || []); return; }
      if (b.dataset.pickbill) {
        msgPick = (S.bills || []).find((x) => x.id === b.dataset.pickbill);
        if (!msgPick) return;
        $("msgChips").innerHTML = `<button type="button" data-billnote="remind">⏰ Remind them</button><button type="button" data-billnote="suggest">💡 Suggest it</button><button type="button" data-billnote="share">📤 Just share it</button>${back}`;
        return;
      }
      if (b.dataset.billnote && msgPick) {
        const x = msgPick, nx = T.billNext(x, today(), S);
        const bill = { name: x.name, amount: +x.amount || 0, note: b.dataset.billnote };
        if (nx != null) bill.date = T.dstr(nx); else if (x.due && !T.billNoDate(x)) bill.due = +x.due;
        if (x.freq) bill.freq = x.freq;
        if (x.freq === "custom") { const ev = T.billEvery(x); bill.every = ev.n; bill.unit = ev.unit; }
        msgBill = bill;
        $("msgInput").value = window.TBAsk.billMsg(bill, bill.note); $("msgInput").focus();
        msgHelpRender($("msgBody")._msgs || []);
        return;
      }
      const txt = b.dataset.share ? window.TBAsk.shareText(b.dataset.share, tctx()) : b.dataset.fill;
      $("msgInput").value = txt; $("msgInput").focus();
    });
    $("msgHelp").addEventListener("click", (e) => {
      const b = e.target.closest("[data-askq]");
      if (!b) return;
      showPane("timely");
      ask(b.dataset.askq);
    });
    $("msgBack").addEventListener("click", () => {
      if (msgView === "ginfo" && msgWith) { msgShowChat(msgKey(msgWith)); msgSchedule(); return; }
      $("msgBody").innerHTML = ""; msgShowList(); msgSchedule();
    });
    $("msgInfo").addEventListener("click", () => { if (msgWith && msgWith.g) msgGroupInfo(); });
    $("msgForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = $("msgInput").value.trim();
      if (!text || !msgWith) return;
      if (msgEditing) {
        const r = await mapi("edit", { id: msgEditing, text });
        if (r.error) { toast(r.error); msgEditStop(); return; } // the text stays in the box: Send sends it as a new message
        msgEditStop(true); msgSig = ""; await msgRefreshChat();
        return;
      }
      $("msgInput").value = ""; $("msgInput").placeholder = "Message";
      let bill = null;
      if (/^🧾/.test(text)) {
        if (msgBill && text.toLowerCase().indexOf(String(msgBill.name).toLowerCase()) >= 0) bill = msgBill;
        else {
          const b = window.TBAsk.billFromText(text, tctx());
          if (b) bill = Object.assign(b, { note: /\bremind|don'?t forget/i.test(text) ? "remind" : /\bidea\b|suggest|should|want to add/i.test(text) ? "suggest" : "share" });
        }
      }
      msgBill = null;
      if (bill && !bill.icon) { const own = msgBillLook(bill), ic = T.billIcon(own); if (ic.key && !/^data:/.test(own.icon || "")) bill = Object.assign({}, bill, { icon: ic.key }); }
      const rp = msgReply;
      $("msgAt").classList.add("hidden");
      const r = await mapi("send", Object.assign(msgWith.g ? { group: msgWith.id } : { to: "#" + msgWith.id }, { text }, bill ? { bill } : {}, rp ? { reply: rp.id } : {}));
      if (r.error) { toast(r.error); $("msgInput").value = text; return; }
      if (msgReply === rp) msgReplyStop();
      sfx("send");
      await msgRefreshChat();
      $("msgBody").scrollTop = $("msgBody").scrollHeight;
    });
    $("msgBody").addEventListener("submit", async (e) => {
      if (e.target.id === "gNewForm") { e.preventDefault(); msgGroupCreate(); return; }
      if (e.target.id === "gRename") { e.preventDefault(); msgGroupUpdate({ name: $("gNameIn").value }); return; }
      if (e.target.id === "gAddForm") { e.preventDefault(); const add = msgSplit($("gAddIn").value); if (add.length) msgGroupUpdate({ add }); return; }
      if (e.target.id !== "newChat") return;
      e.preventDefault();
      const q = $("newChatIn").value.trim();
      if (!q) return;
      const r = await mapi("find", { q });
      if (r.error) { toast(r.error); return; }
      msgShowChat("#" + r.user.id); msgSchedule();
    });
    $("msgBody").addEventListener("click", async (e) => {
      const t = e.target;
      if (t.id === "showCode") { showCode(); return; }
      if (t.id === "msgAcct") { closeChat(); welcome(() => { if (!S.setupDone) wizard(0); }); return; }
      if (t.id === "useId") { useIdModal(); return; }
      const aq = t.closest("[data-askq]");
      if (aq) { showPane("timely"); ask(aq.dataset.askq); return; }
      if (t.closest(".laters summary")) { msgLatOpen = !t.closest(".laters").open; return; }
      if (t.closest(".rems summary")) { msgRemOpen = !t.closest(".rems").open; return; }
      const ls = t.closest("[data-lsend], [data-lcancel]");
      if (ls) {
        const send = !!ls.dataset.lsend, id = ls.dataset.lsend || ls.dataset.lcancel;
        if (!send && !window.confirm("Cancel this message? It won't be sent.")) return;
        const r = await mapi(send ? "lsend" : "lcancel", { id });
        const was = { sent: "It already went out.", cancelled: "It was already cancelled.", failed: "It couldn't be sent." };
        if (r.error) toast(r.error); else if (r.already) toast(was[r.already] || "It's not waiting anymore."); else { toast(send ? "Sent." : "Cancelled. It won't be sent."); if (send) sfx("send"); }
        msgSig = ""; await msgRefreshChat();
        if (send) $("msgBody").scrollTop = $("msgBody").scrollHeight;
        return;
      }
      const rc = t.closest("[data-rcancel]");
      if (rc) {
        const x = (($("msgBody")._rems) || []).find((y) => y.id === rc.dataset.rcancel);
        if (!window.confirm(`Cancel the reminder “${x ? x.text : "this"}” for everyone in this chat?`)) return;
        const r = await mapi("rcancel", { id: rc.dataset.rcancel });
        if (r.error) toast(r.error); else toast("Reminder cancelled.");
        await msgRefreshChat();
        return;
      }
      if (t.id === "avChange") { avatarModal(); return; }
      if (t.dataset.gpic && msgWith && msgWith.g) { avatarModal(msgWith); return; }
      if (t.id === "copyId") { copyText(`My Timely ID: #${(U.msgMe || {}).id}${(U.msgMe || {}).username ? ` (${U.msgMe.username})` : ""}`, "ID copied."); return; }
      if (t.id === "unameSave") { saveUsername($("unameIn").value); return; }
      if (t.id === "newGroup") { msgGroupNew(); return; }
      if (t.dataset.gpick) { t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on")); return; }
      if (t.dataset.gremove) {
        const leaving = t.dataset.gremove === (U.msgMe || {}).id;
        if (!window.confirm(leaving ? `Leave “${msgWith.name}”? You'll stop getting its messages.` : `Remove ${t.dataset.gname} from “${msgWith.name}”?`)) return;
        msgGroupUpdate({ remove: t.dataset.gremove });
        return;
      }
      const row = t.closest(".chat-row");
      if (row) { msgShowChat(row.dataset.with); msgSchedule(); return; }
      const msgs = $("msgBody")._msgs || [];
      if (t.dataset.pin) {
        const r = await mapi("pin", { id: +t.dataset.pin, pin: t.dataset.on === "1" });
        if (r.error) toast(r.error);
        msgSel = null; await msgRefreshChat(); return;
      }
      if (t.dataset.copy) { const m = msgs.find((x) => x.id === +t.dataset.copy); if (m) copyText(m.text, "Message copied."); msgSel = null; msgSig = ""; msgRefreshChat(); return; }
      if (t.dataset.del) { const r = await mapi("delete", { id: +t.dataset.del }); if (r.error) toast(r.error); msgSel = null; await msgRefreshChat(); return; }
      const rb = t.closest("[data-react]");
      if (rb) { msgReact(+rb.dataset.rmid, rb.dataset.react); return; }
      if (t.dataset.edit) { msgEditStart(+t.dataset.edit); return; }
      if (t.dataset.reply) { msgReplyStart(+t.dataset.reply); return; }
      // 12.19: a vote shows at once; the same choice again takes it back.
      const vb = t.closest("[data-vote]");
      if (vb) {
        const id = +vb.dataset.vmid, m = msgs.find((x) => x.id === id), me = (U.msgMe || {}).id;
        if (!m || !m.poll || m.poll.closed || !me) return;
        const i = +vb.dataset.vote, votes = Object.assign({}, m.poll.votes || {}), opt = votes[me] === i ? -1 : i;
        if (opt < 0) delete votes[me]; else votes[me] = opt;
        m.poll = Object.assign({}, m.poll, { votes }); msgSig = "";
        msgRender(Object.assign({ messages: msgs }, $("msgBody")._r));
        buzz(6);
        const r = await mapi("vote", { id, opt });
        if (r.error) toast(r.error);
        msgSig = ""; await msgRefreshChat();
        return;
      }
      const pc = t.closest("[data-pclose]");
      if (pc) {
        if (!window.confirm(`Close the poll now? ${botName()} will post the result in the chat.`)) return;
        const r = await mapi("pclose", { id: +pc.dataset.pclose });
        if (r.error) toast(r.error); else toast("Poll closed.");
        msgSig = ""; await msgRefreshChat(); $("msgBody").scrollTop = $("msgBody").scrollHeight;
        return;
      }
      // 12.19: make it an event: the Personal calendar's editor opens with the name, day and time from the message.
      if (t.dataset.mkev) {
        const m = msgs.find((x) => x.id === +t.dataset.mkev);
        msgSel = null; msgSig = ""; msgRender(Object.assign({ messages: msgs }, $("msgBody")._r));
        if (!m) return;
        const ev = T.eventFromText(m.text, today(), Date.now());
        evEdit(null, T.dnum(ev.date), "event", null, ev);
        if (!ev.found) toast("Check the day and time: the message didn't say.");
        return;
      }
      if (t.closest("[data-seen]")) { msgSeenOpen = !msgSeenOpen; msgSig = ""; msgRender(Object.assign({ messages: msgs }, $("msgBody")._r)); return; }
      const jq = t.closest("[data-jump]");
      if (jq) {
        const body = $("msgBody"), el = body.querySelector(`[data-mid="${+jq.dataset.jump}"]`);
        if (!el) { toast("That message isn't in this chat anymore."); return; }
        const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
        body.scrollTop = Math.max(0, top - (body.clientHeight - el.offsetHeight) / 2);
        el.classList.remove("bub-flash"); void el.offsetWidth; el.classList.add("bub-flash"); setTimeout(() => el.classList.remove("bub-flash"), 1800);
        return;
      }
      if (t.dataset.unsend) {
        const r = await mapi("unsend", { id: +t.dataset.unsend });
        if (r.error) toast(r.error);
        if (msgEditing === +t.dataset.unsend) msgEditStop(true);
        msgSel = null; msgSig = ""; await msgRefreshChat(); return;
      }
      const b = t.closest(".bub");
      if (b) { msgSel = msgSel === +b.dataset.mid ? null : +b.dataset.mid; msgSig = ""; msgRender(Object.assign({ messages: msgs }, $("msgBody")._r)); }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) msgSchedule(); });
    // 12.14: press and hold a message for its reactions and choices. The tap that ends the hold does nothing more.
    const mb = $("msgBody");
    let holdT = 0, holdAt = null;
    // Letting go after a hold: the click that may follow right away is ignored, a real tap after that works.
    const holdStop = () => { clearTimeout(holdT); holdT = 0; if (msgHeld) setTimeout(() => { msgHeld = false; }, 400); };
    mb.addEventListener("pointerdown", (e) => {
      msgHeld = false;
      const b = e.target.closest(".bub");
      if (!b || e.button > 0 || e.target.closest("button")) return;
      holdAt = [e.clientX, e.clientY]; holdStop();
      holdT = setTimeout(() => {
        holdT = 0; msgHeld = true;
        msgSel = +b.dataset.mid; msgSig = "";
        buzz(10);
        msgRender(Object.assign({ messages: mb._msgs || [] }, mb._r));
      }, 420);
    });
    mb.addEventListener("pointermove", (e) => { if (holdT && holdAt && Math.hypot(e.clientX - holdAt[0], e.clientY - holdAt[1]) > 10) holdStop(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((k) => mb.addEventListener(k, holdStop));
    // The tap a phone fires as the finger lifts lands on the message (a hold never starts on a button): ignore only that one.
    mb.addEventListener("click", (e) => { if (msgHeld && !e.target.closest("button")) { msgHeld = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    mb.addEventListener("contextmenu", (e) => { if (e.target.closest(".bub")) e.preventDefault(); });
    $("msgEditX").addEventListener("click", () => { msgEditStop(true); $("msgInput").focus(); });
    $("msgReplyX").addEventListener("click", () => { msgReplyStop(); $("msgInput").focus(); });
    $("msgInput").addEventListener("keydown", (e) => { if (e.key === "Escape" && msgEditing) msgEditStop(true); else if (e.key === "Escape" && msgReply) msgReplyStop(); });
    // 12.19: typing @ in a group suggests the people in it.
    ["input", "click", "keyup"].forEach((k) => $("msgInput").addEventListener(k, () => msgAtPaint()));
    $("msgAt").addEventListener("pointerdown", (e) => { if (e.target.closest("[data-at]")) e.preventDefault(); }); // keep the keyboard up
    $("msgAt").addEventListener("click", (e) => { const b = e.target.closest("[data-at]"); if (b) msgAtPick(b.dataset.at); });
    // 12.19: mute a chat: no alerts from it until you unmute it (in a group, an @mention still comes through).
    $("msgMute").addEventListener("click", async () => {
      if (!msgWith || msgView !== "chat") return;
      const on = !msgMuted, w = msgWith;
      const r = await mapi("mute", Object.assign(w.g ? { group: w.id } : { with: "#" + w.id }, { on }));
      if (r.error) { toast(r.error); return; }
      if (msgWith !== w) return;
      msgMuted = on; msgMutePaint();
      toast(on ? (w.g ? "Muted. No alerts from this group until you unmute it, except when someone @mentions you." : "Muted. No alerts from this chat until you unmute it.") : "Unmuted. You'll get alerts from this chat again.");
      mapi("chats").then((c) => { if (!c.error) setMsgBadge(c.unread); });
    });
  }
  /* ---------- group chats ---------- */
  const msgSplit = (v) => String(v || "").split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
  function msgGroupNew() {
    msgView = "gnew"; msgSig = ""; msgReplyStop();
    $("msgMute").classList.add("hidden"); $("msgAt").classList.add("hidden");
    $("msgBack").classList.remove("hidden"); $("msgForm").classList.add("hidden"); $("msgHelp").classList.add("hidden"); $("msgChips").classList.add("hidden"); $("msgInfo").classList.add("hidden");
    $("msgTitle").textContent = "New group chat";
    $("msgBody").innerHTML = `<form class="group-form" id="gNewForm">
        <label>Group name<input id="gNameNew" type="text" maxlength="30" autocomplete="off" placeholder="Like “Roommates”" /></label>
        ${msgPeople.length ? `<div class="muted small">Tap people to add:</div><div class="g-pick">${msgPeople.map((p) => `<button type="button" data-gpick="#${esc(p.id)}" aria-pressed="false">${esc(msgName(p))}</button>`).join("")}</div>` : ""}
        <label>${msgPeople.length ? "Anyone else" : "People"} <span class="muted small">(usernames or IDs, separated by commas)</span><input id="gMoreIn" type="text" autocomplete="off" autocapitalize="off" placeholder="sam, K7Q2MX" /></label>
        <button class="btn" type="submit">Make group</button>
        <p class="muted small">Everyone in a group can rename it and add people. The person who makes it can remove people, and anyone can leave.</p>
      </form>`;
    $("gNameNew").focus();
  }
  async function msgGroupCreate() {
    const name = $("gNameNew").value.trim();
    const members = qsa("#msgBody [data-gpick].on").map((b) => b.dataset.gpick).concat(msgSplit($("gMoreIn").value));
    if (!name) { toast("Give the group a name."); $("gNameNew").focus(); return; }
    if (!members.length) { toast("Add at least one person."); return; }
    const r = await mapi("gcreate", { name, members });
    if (r.error) { toast(r.error); return; }
    toast(`Made “${r.group.name}”.`);
    msgShowChat("g:" + r.group.id); msgSchedule();
  }
  function msgGroupInfo() {
    const g = msgWith, me = (U.msgMe || {}).id, owner = g.owner === me;
    msgView = "ginfo"; msgSig = ""; msgReplyStop();
    $("msgForm").classList.add("hidden"); $("msgHelp").classList.add("hidden"); $("msgChips").classList.add("hidden"); $("msgInfo").classList.add("hidden"); $("msgMute").classList.add("hidden"); $("msgAt").classList.add("hidden");
    $("msgTitle").innerHTML = groupAv(g, "xs") + esc(g.name);
    $("msgBody").innerHTML = `<div class="group-form">
      <div class="row me-pic g-pic">${groupAv(g, "lg")}<button type="button" class="link-btn" data-gpic="1">${g.av ? "Change group picture" : "📷 Add a group picture"}</button></div>
      <form id="gRename" class="new-chat"><input id="gNameIn" type="text" maxlength="30" autocomplete="off" value="${esc(g.name)}" aria-label="Group name" /><button class="btn small" type="submit">Rename</button></form>
      <div class="muted small">${g.members.length} ${g.members.length === 1 ? "person" : "people"}</div>
      <div class="g-members">${g.members.map((p) => `<div class="g-member"><span>${avatarHtml(p, "xs")}${esc(msgName(p))}${p.id === me ? " (you)" : ""}${p.id === g.owner ? ' <span class="muted small">· made the group</span>' : ""}${p.moff ? ' <span class="chip muted moff-chip">Messages off</span>' : ""}</span>${p.id === me ? `<button type="button" class="link-btn danger" data-gremove="${esc(p.id)}">Leave</button>` : owner ? `<button type="button" class="link-btn danger" data-gremove="${esc(p.id)}" data-gname="${esc(msgName(p))}">Remove</button>` : ""}</div>`).join("")}</div>
      <form id="gAddForm" class="new-chat"><input id="gAddIn" type="text" autocomplete="off" autocapitalize="off" placeholder="Add: username or ID" /><button class="btn small" type="submit">Add</button></form>
    </div>`;
  }
  async function msgGroupUpdate(change) {
    const r = await mapi("gupdate", Object.assign({ group: msgWith.id }, change));
    if (r.error) { toast(r.error); return; }
    if (r.left || r.gone) { toast(`You left “${msgWith.name}”.`); msgShowList(); msgSchedule(); return; }
    msgWith = Object.assign({ g: true }, r.group, { people: msgWith.people });
    if (change.add) toast("Added."); else if (change.remove) toast("Removed."); else if (change.name) toast("Renamed.");
    msgGroupInfo();
  }
  async function copyText(txt, ok) {
    try { await navigator.clipboard.writeText(txt); toast(ok); } catch (_) {
      const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast(ok); } catch (__) { toast("Couldn't copy."); }
      ta.remove();
    }
  }

  /* ---------- reminders, notifications and Timely's red badge ---------- */
  // Heads-up lines start with an emoji (ask.js alerts): show the matching drawn icon in its place.
  const HU_IC = { "🕕": "work", "💵": "cash", "🧾": "receipt", "🔄": "repeat", "🔔": "bell", "⏳": "hourglass", "➕": "plus", "⚠": "alert", "★": "calstar", "🔁": "swap", "⏰": "alarm" };
  // Something to fix (past due, more than your pay, a cap, a last chance) gets the warning drawing, in orange.
  function huLine(s, tag) {
    const t = tag || "div", m = /^(🕕|💵|🧾|🔄|🔔|⏳|➕|⚠|★|🔁|⏰)\uFE0F?\s*/u.exec(String(s));
    const warn = /marked paid|more than your|\bcap\b|last chance|past due|overdue/i.test(s), name = m ? (warn && m[1] === "🧾" ? "alert" : HU_IC[m[1]]) : "";
    return `<${t} class="hu-ln${warn ? " hu-warn" : ""}">${m ? ico(name, "hu-ic") : '<span class="hu-ic"></span>'}<span>${esc(m ? s.slice(m[0].length) : s)}</span></${t}>`;
  }
  function alertsNow() {
    try { return window.TBAsk.alerts({ S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now() }); } catch (_) { return []; }
  }
  // The badge counts heads-ups you haven't opened the chat to see today, plus reminders that went off.
  function updateBadge() {
    const f = $("askFab");
    if (!f) return;
    const day = T.dstr(today());
    const seen = U.alertSeen && U.alertSeen.day === day ? U.alertSeen.list : [];
    const fresh = alertsNow().filter((a) => seen.indexOf(a) < 0).length;
    const unread = (S.reminders || []).filter((r) => r.fired && r.unread).length;
    const n = chatOpen() ? 0 : fresh + unread;
    let b = $("fabBadge");
    if (!b) { b = document.createElement("span"); b.id = "fabBadge"; b.className = "fab-badge hidden"; f.appendChild(b); }
    const was = b.textContent;
    b.textContent = n > 9 ? "9+" : String(n);
    b.classList.toggle("hidden", !n);
    if (n && was !== b.textContent) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
    f.setAttribute("aria-label", n ? `Ask ${botName()} (${n} new)` : `Ask ${botName()}`);
    inboxPaint(); todayCounts(); appBadge();
  }
  // The Inbox number: unread messages (not in chats you muted, unless one mentions you) plus new notifications that
  // aren't about a message (a message is counted once, as a message).
  function inboxNotes() { return NB.srv.filter((x) => x.id > NB.read && x.kind !== "msg").length + NB.loc.filter((x) => !x.read && x.kind !== "msg").length; }
  function inboxPaint() {
    const b = $("inboxBadge"); if (!b) return;
    const m = U.msgUnread || 0, n = inboxNotes(), all = m + n, was = b.textContent;
    b.textContent = all > 9 ? "9+" : String(all);
    b.classList.toggle("hidden", !all);
    if (all && was !== b.textContent) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
    const say = [m ? `${m} unread message${m === 1 ? "" : "s"}` : "", n ? `${n} new notification${n === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");
    $("inboxBtn").setAttribute("aria-label", say ? `Inbox (${say})` : "Inbox: messages and notifications");
  }
  // The number on the home-screen app icon: unread messages and notifications, plus bills due today or past due.
  let badgeWas = -1;
  function appBadge() {
    if (U.adminAs) return;
    const t = today();
    let bills = 0;
    (S.bills || []).forEach((b) => { if (!b.name || b.autopay) return; try { const st = T.billStatus(b, S, t); if (st.overdue != null || st.next === t) bills++; } catch (_) { /* skip */ } });
    const n = (simpleOn() ? 0 : (U.msgUnread || 0) + inboxNotes()) + bills;
    if (n === badgeWas) return;
    badgeWas = n;
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {}); } } catch (_) { /* not supported */ }
    try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({ badge: n }); } catch (_) { /* no worker */ }
  }
  function markSeen() {
    U.alertSeen = { day: T.dstr(today()), list: alertsNow() };
    (S.reminders || []).forEach((r) => { if (r.unread) r.unread = false; });
    save();
    updateBadge();
  }
  function canNotify() { return "Notification" in window; }
  /* Push through the server, so reminders arrive even when the site is closed. */
  function canPush() { return !!SERVER && "serviceWorker" in navigator && "PushManager" in window; }
  function rand(n) { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a, (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join(""); }
  function deviceKey() { if (!U.dev) { U.dev = { id: rand(20), secret: rand(32) }; write(KEY_U, U); } return U.dev; }
  function keyBytes(b64) { const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)); }
  /* ---------- notification settings: which kinds come to the phone, and quiet hours ---------- */
  // Saved with your data, so both your devices use the same settings. Turned-off kinds still show in the 🔔 list.
  const NOTIF_KINDS = [
    ["msg", "💬", "Messages", "When someone messages you"],
    ["group", "👥", "Group chats", "New messages in your groups"],
    ["sbill", "🧾", "Shared bills", "When a bill you share is paid, added or removed. Changes only show in 🔔"],
    ["sevent", "📅", "Shared events", "When someone shares an event with you, or deletes one. Changes only show in 🔔"],
    ["sjar", "🫙", "Shared savings jars", "When someone shares a jar with you, fills one or deletes one. Money in and out only shows in 🔔"],
    ["iou", "🤝", "Borrowed Funds", "When an entry shared with you changes"],
    ["due", "📅", "Bill due dates", "7, 3 and 1 days before, and on the day, at noon"],
    ["rem", "⏰", "Reminders", "The ones you set with Timely"],
    ["shift", "🕒", "Shift starting soon", "Before each shift, with a warning when your UPT is low"],
    ["pay", "💵", "Payday", "At 9 AM on payday"],
    ["admin", "📣", "From the Admin", "Notes and messages to everyone"],
    ["sec", "🔐", "Sign-in alerts", "When your account signs in on another device"],
    ["prob", "🐞", "Problem reports", "Errors and reports from people's devices and the server (Admin only)"],
  ];
  const hmMin = (v) => { const m = /^(\d\d):(\d\d)$/.exec(v || ""); return m ? +m[1] * 60 + +m[2] : null; };
  function np() {
    const p = S.notifPrefs && typeof S.notifPrefs === "object" ? S.notifPrefs : {}, q = p.quiet || {};
    const night = (S.schedule || {}).kind === "night";
    return { off: Array.isArray(p.off) ? p.off.filter((k) => NOTIF_KINDS.some((x) => x[0] === k)) : [], lead: [15, 30, 60, 120].includes(+p.lead) ? +p.lead : 60,
      lowUpt: [0, 120, 240, 480, 600].includes(+p.lowUpt) ? +p.lowUpt : 240, payAmt: !!p.payAmt,
      quiet: { on: !!q.on, from: hmMin(q.from) != null ? q.from : night ? "07:00" : "22:00", to: hmMin(q.to) != null ? q.to : night ? "15:00" : "07:00", rem: q.rem !== false } };
  }
  // Only what changed is saved, so a change here combines cleanly with one made on your other device.
  function npSet(change) { S.notifPrefs = Object.assign({}, S.notifPrefs && typeof S.notifPrefs === "object" ? S.notifPrefs : {}, change); save(); queueSync(true); }
  const notifWants = (kind) => !np().off.includes(kind);
  // Quiet right now (on this phone's clock)? Reminders can come through anyway.
  function quietNow(kind) {
    const q = np().quiet;
    if (!q.on || (kind === "rem" && q.rem)) return false;
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), a = hmMin(q.from), b = hmMin(q.to);
    return a < b ? m >= a && m < b : m >= a || m < b;
  }
  function prefsForServer() {
    const p = np();
    let tz = "America/Los_Angeles";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (_) { /* old browser */ }
    return { off: p.off, quiet: p.quiet.on && p.quiet.from !== p.quiet.to ? { from: p.quiet.from, to: p.quiet.to, rem: p.quiet.rem } : null, tz };
  }
  // Heads-ups sent by the server at the right time, even with the app closed: before each shift (the next 2 weeks)
  // and on the next paydays. Turned-off kinds aren't sent at all.
  function headsUpList() { return S.setupDone ? T.headsUps(S, DAYS, today(), Date.now(), np()) : []; }
  // Everything the server sends at a set time: reminders, bill due dates and heads-ups, soonest first (100 at most).
  function pushList() {
    const p = np();
    return (S.reminders || []).map((r) => ({ id: r.id, at: r.at, text: r.text, kind: "rem", title: "⏰ Reminder" }))
      .concat(p.off.includes("due") ? [] : billPushList().map((r) => Object.assign({ kind: "due", title: "🧾 Bill due" }, r)), headsUpList(), evPushList())
      .sort((a, b) => a.at - b.at).slice(0, 100);
  }
  let syncTimer = null, syncSig = null;
  function queueSync(force) {
    if (!canPush() || !U.push || U.adminAs) return;
    const sig = JSON.stringify([pushList().map((r) => [r.id, r.at, r.text, r.title]), prefsForServer()]);
    if (!force && sig === syncSig) return;
    syncSig = sig;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncServer(), 600);
  }
  async function syncServer(sub) {
    const d = deviceKey();
    const body = { device: d.id, secret: d.secret, reminders: pushList(), prefs: prefsForServer() };
    if (sub !== undefined) body.sub = sub;
    try {
      const res = await fetch(SERVER + "/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return res.ok ? await res.json() : null;
    } catch (_) { return null; }
  }
  async function pushOn() {
    if (!canPush() || !canNotify() || Notification.permission !== "granted") return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const k = await fetch(SERVER + "/vapid").then((r) => r.json());
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(k.key) });
      }
      const r = await syncServer(sub.toJSON());
      if (!r || !r.ok) return false;
      U.push = true; write(KEY_U, U);
      syncSig = JSON.stringify([pushList().map((x) => [x.id, x.at, x.text]), prefsForServer()]);
      return true;
    } catch (_) { return false; }
  }
  async function pushOff() {
    if (!canPush()) return;
    try {
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
    } catch (_) {}
    await syncServer(null);
    U.push = false; write(KEY_U, U);
  }
  // A test notification sent from the server, so you can check it works with the app closed.
  async function pushTest() {
    const d = deviceKey();
    try { const r = await fetch(SERVER + "/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device: d.id, secret: d.secret }) }); return r.ok; } catch (_) { return false; }
  }
  function notify(title, body, kind) {
    if (!S.notify || !canNotify() || Notification.permission !== "granted") return;
    if (kind && (!notifWants(kind) || quietNow(kind))) return;
    const opt = { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "timely-" + Date.now() };
    const plain = () => { try { new Notification(title, opt); } catch (_) {} };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then((reg) => (reg ? reg.showNotification(title, opt) : plain())).catch(plain);
    } else plain();
  }
  // Called when you ask Timely to turn notifications on: the phone asks for permission.
  function askNotify() {
    if (!canNotify()) {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      return ios && !window.navigator.standalone
        ? "<br>📱 On iPhone, notifications only work from the Home Screen app: tap <b>Share → Add to Home Screen</b>, open it from there, then say “notifications on” again. Until then you'll still get my red badge and pop-ups."
        : "<br>This browser can't show notifications, but you'll still get my red badge and pop-ups.";
    }
    if (Notification.permission === "denied") return "<br>⚠️ Notifications are blocked for this site. Turn them on in your browser or phone settings, then say “notifications on” again.";
    if (Notification.permission === "default") {
      try {
        let done = false;
        const go = (x) => { if (done) return; done = true; if (x === "granted") afterAllow(); else if (x === "denied") toast("Notifications were blocked."); };
        const p = Notification.requestPermission(go);
        if (p && p.then) p.then(go);
      } catch (_) {}
    } else afterAllow();
    return "";
  }
  // The Notifications switch in Settings: shows what the phone allows and turns them on or off.
  function renderNotifCard() {
    const t = $("notifToggle");
    if (!t) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const home = window.navigator.standalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    let msg, can = true, on = false;
    if (!canNotify()) {
      can = false;
      msg = ios && !home ? "📱 On iPhone, phone notifications only work from the Home Screen app. In Safari tap <b>Share → Add to Home Screen</b>, open the site from that new icon, log in, then turn this on there."
        : "This browser can't show notifications. Try Chrome or Safari, or add the site to your Home Screen.";
    } else if (Notification.permission === "denied") {
      can = false;
      msg = ios ? "⚠️ Notifications are blocked. On iPhone go to <b>Settings → Notifications → Timely</b> and turn on <b>Allow Notifications</b>, then come back here." : "⚠️ Notifications are blocked for this site. Allow them in your browser's site settings (tap the icon next to the web address), then come back here.";
    } else {
      on = !!S.notify && Notification.permission === "granted";
      msg = on ? (U.push ? "✅ On. Reminders and messages will show up on this phone, even when the site is closed." : "✅ On while the site is open. If they don't come when the site is closed, turn this off and on again.") : "Off. Turn it on and your phone will ask you to allow notifications.";
    }
    t.checked = on; t.disabled = !can;
    $("notifStatus").innerHTML = msg;
    $("notifTest").classList.toggle("hidden", !on);
    renderNotifPrefs();
  }
  function renderNotifPrefs() {
    const el = $("notifPrefs"); if (!el) return;
    const p = np(), on = !!S.notify && canNotify() && Notification.permission === "granted";
    // 12.09: while phone notifications are off, just say what turning them on gives you (no greyed switches).
    if (!on) { el.innerHTML = '<p class="muted small np-offnote">Once they\'re on, you pick what you get (bills, your shift, paydays, messages and more) and can set quiet hours.</p>'; return; }
    const opt = (v, label, cur) => `<option value="${v}"${+cur === v ? " selected" : ""}>${label}</option>`;
    const row = ([k, ic, name, sub]) => {
      if (k === "prob" && !U.isAdmin) return "";
      const want = !p.off.includes(k);
      const extra = k === "shift" && want ? `<div class="np-extra"><label>Heads-up <select data-np="lead">${[[15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"]].map(([v, l]) => opt(v, l, p.lead)).join("")}</select> before</label>
          <label>Warn when UPT is under <select data-np="lowUpt">${[[0, "never"], [120, "2 hours"], [240, "4 hours"], [480, "8 hours"], [600, "10 hours"]].map(([v, l]) => opt(v, l, p.lowUpt)).join("")}</select></label></div>`
        : k === "pay" && want ? `<div class="np-extra"><label class="np-check"><input type="checkbox" data-np="payAmt"${p.payAmt ? " checked" : ""} /> Show my estimated take-home in it</label></div>` : "";
      return `<div class="np-row${want ? "" : " off"}"><label class="np-main"><span class="np-ic" aria-hidden="true">${ic}</span><span class="np-txt"><b>${name}</b><small>${sub}</small></span>
        <input type="checkbox" role="switch" data-kind="${k}"${want ? " checked" : ""} /><i aria-hidden="true"></i></label>${extra}</div>`;
    };
    const q = p.quiet;
    el.innerHTML = `<div class="acct-h2">Notify me about</div>
      <div class="np-list">${NOTIF_KINDS.map(row).join("")}</div>
      <div class="acct-h2">Quiet hours</div>
      <div class="np-row${q.on ? "" : " off"}"><label class="np-main"><span class="np-ic" aria-hidden="true">🌙</span><span class="np-txt"><b>Quiet hours</b><small>Notifications wait, then come as one summary when quiet hours end</small></span>
        <input type="checkbox" role="switch" data-np="quietOn"${q.on ? " checked" : ""} /><i aria-hidden="true"></i></label>
        ${q.on ? `<div class="np-extra np-times"><label>From <input type="time" data-np="from" value="${esc(q.from)}" /></label><label>to <input type="time" data-np="to" value="${esc(q.to)}" /></label>
          <label class="np-check"><input type="checkbox" data-np="rem"${q.rem ? " checked" : ""} /> Let my reminders through</label>
          ${(S.schedule || {}).kind === "night" ? '<small class="muted">Night shift: set it to when you sleep, like 7:00 AM to 3:00 PM.</small>' : ""}</div>` : ""}</div>
      <p class="muted small">These are saved with your account, so your other device uses them too. Everything still shows in the 🔔 list in the app.</p>`;
  }
  function wireNotifPrefs() {
    const el = $("notifPrefs"); if (!el) return;
    el.addEventListener("change", (e) => {
      const x = e.target, k = x.dataset.kind, f = x.dataset.np, p = np();
      if (k) { const off = p.off.filter((y) => y !== k); if (!x.checked) off.push(k); npSet({ off }); }
      else if (f === "lead" || f === "lowUpt") npSet({ [f]: +x.value });
      else if (f === "payAmt") npSet({ payAmt: x.checked });
      else if (f === "quietOn") npSet({ quiet: Object.assign({}, p.quiet, { on: x.checked }) });
      else if (f === "rem") npSet({ quiet: Object.assign({}, p.quiet, { rem: x.checked }) });
      else if ((f === "from" || f === "to") && hmMin(x.value) != null) npSet({ quiet: Object.assign({}, p.quiet, { [f]: x.value }) });
      else return;
      renderNotifPrefs();
    });
  }
  async function afterAllow() {
    if (canPush() && (await pushOn())) {
      const ok = await pushTest();
      toast(ok ? "Notifications on. Sent you a test one!" : "Notifications on.");
    } else notify("Timely", "🔔 Notifications are on!");
  }
  // Reminders go off here, about once a second.
  function checkReminders() {
    checkEvAlerts();
    if (U.adminAs) return; // their reminders aren't for the Admin's phone
    const now = Date.now();
    const due = (S.reminders || []).filter((r) => !r.fired && r.at <= now);
    if (!due.length) return;
    const open = chatOpen();
    due.forEach((r) => {
      r.fired = true;
      r.unread = !open;
      noteLocal(`rem:${r.id}:${r.at}`, "rem", `⏰ ${r.text}`, null);
      const late = now - r.at > 5 * 60e3 ? ` <span class="muted small">(was set for ${esc(new Date(r.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }))})</span>` : "";
      U.chat = (U.chat || []).concat([{ who: "bot", html: `⏰ <b>Reminder:</b> ${esc(r.text)}${late}`, actions: [], chips: ["What are my reminders?", "Remind me in 10 minutes"], chipsMax: 2 }]);
      if (!U.push) notify("⏰ Reminder", r.text, "rem"); // the server sends it otherwise
    });
    // Keep fired reminders a day, so they still show in the chat history.
    S.reminders = (S.reminders || []).filter((r) => !r.fired || now - r.at < 864e5);
    save();
    if (open) { renderChat(); typeChatAnswer(); }
    else showBubble(`⏰ ${due[due.length - 1].text}`, 9000);
    updateBadge();
  }

  /* ---------- Timely's speech bubble ---------- */
  // Now and then Timely pops up one short heads-up from the corner. Each message shows at most once a day.
  let bubbleTimer = null;
  function maybeBubble() {
    if (!S.setupDone || !S.toured || modal || chatOpen() || U.tab === "today" || ($("tour") && !$("tour").classList.contains("hidden"))) return;
    let al = [];
    try { al = window.TBAsk.alerts({ S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now() }); } catch (_) { al = []; }
    const day = T.dstr(today());
    U.bubbles = U.bubbles && U.bubbles.day === day ? U.bubbles : { day, seen: [] };
    const msg = al.find((x) => U.bubbles.seen.indexOf(x) < 0);
    if (!msg) return;
    U.bubbles.seen.push(msg); save();
    showBubble(TB.flavor(voice(), msg));
  }
  // Returns false when it can't show right now (a window or the chat is open).
  function showBubble(msg, ms) {
    if (modal || chatOpen() || ($("tour") && !$("tour").classList.contains("hidden"))) return false;
    $("tBubbleText").textContent = msg;
    const b = $("tBubble"); fabTuck(false); b.classList.remove("hidden", "out");
    placeBubble();
    const f = $("askFab"); f.classList.remove("t-wave"); void f.offsetWidth; f.classList.add("t-wave");
    const ms2 = 1400 + Math.min(2200, msg.length * 25);
    talk(f, ms2); talk($("tBubbleIc"), ms2);
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(hideBubble, ms || 8000);
    return true;
  }
  // Timely's mouth moves while he "says" something.
  function talk(el, ms) {
    if (!el) return;
    const cur = () => (el.classList.contains("timely") ? el : el.querySelector(".timely"));
    const svg = cur(); if (!svg) return;
    svg.classList.add("talking");
    clearTimeout(el._talk);
    el._talk = setTimeout(() => { const x = cur(); if (x) x.classList.remove("talking"); }, ms);
  }
  function hideBubble() {
    const fs = document.querySelector("#askFab .timely"); if (fs) fs.classList.remove("talking");
    clearTimeout(bubbleTimer);
    const b = $("tBubble");
    if (!b || b.classList.contains("hidden")) return;
    b.classList.add("out");
    setTimeout(() => { b.classList.add("hidden"); fabTuckSoon(); }, 250);
  }

  // The chat as plain text, to paste into a message or note.
  function chatText() {
    const tmp = document.createElement("div");
    const plain = (html) => {
      tmp.innerHTML = String(html || "").replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|li|ul|div)>/gi, "\n").replace(/<li[^>]*>/gi, "• ");
      return tmp.textContent.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    };
    const lines = (U.chat || []).map((m) => (m.who === "me" ? `You: ${m.text}` : `Timely: ${plain(m.html)}`));
    return `Timely chat (${T.fmtDate(today(), { year: true })})\n\n${lines.join("\n\n")}`;
  }
  async function copyChat() {
    if (!(U.chat || []).length) { toast("Nothing to copy yet."); return; }
    const txt = chatText();
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (_) {
      const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (__) { ok = false; }
      ta.remove();
    }
    if (ok) toast("Chat copied. Paste it anywhere.");
    else if (navigator.share) { try { await navigator.share({ title: "Timely chat", text: txt }); } catch (_) {} }
    else toast("Couldn't copy on this browser.");
  }
  function snapshot() { return JSON.stringify({ S, DAYS, plan: U.plan }); }
  function restore(snap) {
    const o = JSON.parse(snap);
    S = T.withDefaults(o.S); histShadow = null;
    DAYS = o.DAYS || {};
    U.plan = o.plan || planDefaults();
  }
  function refreshAll() {
    setTimeout(updateBadge, 0);
    changed();
    renderSetupValues();
    renderLists();
    applyTabs(); renderTabsCard(); // whose tabs can change too (new data, or the Admin logging in as someone)
  }
  function undo(id) {
    const chat = U.chat || [];
    if (!id) {
      const m = chat.slice().reverse().find((x) => x.undoId && undoStack[x.undoId] && !x.undone);
      if (!m) return false;
      id = m.undoId;
    }
    if (!undoStack[id]) return false;
    restore(undoStack[id]);
    delete undoStack[id];
    chat.forEach((x) => { if (x.undoId === id) x.undone = true; });
    refreshAll();
    return true;
  }
  // The questions you ask most (ones Timely understood), counted on this phone, so it can offer them first.
  function favQs() {
    const f = U.askFreq || {};
    return Object.keys(f).filter((k) => f[k] && f[k].n >= 2).sort((a, c) => f[c].n - f[a].n || f[c].at - f[a].at).slice(0, 4)
      .map((k) => k.charAt(0).toUpperCase() + k.slice(1));
  }
  function noteAsk(q) {
    const k = String(q).replace(/\s+/g, " ").trim();
    if (k.length < 4 || k.length > 60 || /…$/.test(k)) return;
    const f = U.askFreq = U.askFreq && typeof U.askFreq === "object" ? U.askFreq : {};
    const key = Object.keys(f).find((x) => x.toLowerCase() === k.toLowerCase()) || k;
    f[key] = { n: ((f[key] && f[key].n) || 0) + 1, at: Date.now() };
    const keys = Object.keys(f);
    if (keys.length > 40) keys.sort((a, c) => f[a].n - f[c].n || f[a].at - f[c].at).slice(0, keys.length - 40).forEach((x) => { delete f[x]; });
  }
  function ask(q, fresh) {
    q = String(q || "").trim();
    if (!q) return;
    // About Borrowed Funds (IOUs)? Get the newest list first (the other person may have just changed one), but don't wait long.
    if (!fresh && sbOk() && Date.now() - iouAt > 5e3 && /\b(owes?|owed|owing|i\.?o\.?u|lent|loaned|borrowed|spotted|fronted|paid|venmo|zelle|settle|square|even)/i.test(q)) {
      Promise.race([iouSync().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]).then(() => ask(q, true));
      return;
    }
    // About mutuals? Get the newest list first.
    if (!fresh && sbOk() && /\bmutuals?\b/i.test(q)) { mutualsFresh().then(() => ask(q, true)); return; }
    // A suggestion ending in "…" is a template: put it in the box to finish typing.
    if (/…$/.test(q)) {
      $("askInput").value = q.replace(/…$/, "");
      $("askInput").focus();
      return;
    }
    if (U.pendingAsk && pendingAnswer(q)) return;
    let r;
    const b = botCfg();
    try { r = window.TBAsk.answer(q, Object.assign(socialCtx(), { S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now(), memo: U.memo || {}, voice: b.voice, mood: b.mood !== "auto" ? b.mood : moodAuto, moodAuto: b.mood === "auto", favs: favQs(), simple: simpleOn() })); }
    catch (err) { r = { html: "Sorry, I couldn't work that one out. Try rephrasing, or use the tabs below.", fallback: true }; }
    if (!r.fallback && !r.small && !r.apply && !r.undo && !r.net && !r.sendMsg && !r.notify) noteAsk(q);
    const msg = { who: "bot", html: r.html, actions: r.actions || [], chips: r.chips || [], chipsMax: r.chipsMax || 2 };
    // "When can I leave?" answers get UPT / Flexible / Standard switches that redo the answer.
    if (r.banks) msg.banks = { q, memo: JSON.parse(JSON.stringify(U.memo || {})) };
    if (r.undo) {
      msg.html = undo() ? "Undid the last change." : "There's nothing to undo right now.";
      msg.chips = [];
    }
    if (r.apply) {
      const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      undoStack[id] = snapshot();
      try {
        const st = { S, DAYS, plan: U.plan }, th0 = S.theme;
        const lk0 = (S.bills || []).filter((x) => lookOnly(x)).map((x) => JSON.parse(JSON.stringify(x))), s0 = lk0.length ? JSON.stringify(S) : ""; // 12.18
        r.apply(st);
        S = st.S; DAYS = st.DAYS; U.plan = st.plan;
        const stuck = lookKeep(lk0);
        if (stuck) {
          msg.html = `🔒 ${esc(stuck)}`; msg.chips = [];
          if (JSON.stringify(S) === s0) delete undoStack[id]; // nothing else changed: nothing to undo
        }
        if (S.theme !== th0 && THEMES[S.theme]) setLook({ theme: S.theme });
        if (undoStack[id]) msg.undoId = id;
      } catch (err) {
        restore(undoStack[id]);
        delete undoStack[id];
        msg.html = "Sorry, I couldn't make that change. You can do it in More → Settings.";
      }
    }
    if (simpleOn()) simpleAnswer(r, msg);
    if (r.simple) setTimeout(() => simpleSet(r.simple === "on", "timely"), 900);
    if (r.textSize) textStep(r.textSize);
    if (r.simpleTabs) { S.simple = Object.assign({}, S.simple, { tabs: r.simpleTabs }); delete S.simple.bills; save(); applyTabs(); }
    if (r.savingsOn != null) setSavings(!!r.savingsOn);
    if (r.restoreBill) { const x = T.billTrashList(S, Date.now()).find((y) => y.bill.id === r.restoreBill); if (x) trashRestore(x); else msg.html = "That bill isn't in Recently Deleted anymore."; }
    if (r.pending) { U.pendingAsk = r.pending; U.pendingQ = q; }
    if (r.notify === "on" && simpleOn() && iosSafari()) msg.html += homeSteps();
    else if (r.notify === "on") msg.html += askNotify();
    if (r.notify === "off") pushOff();
    if (r.notify) setTimeout(renderNotifCard, 1500);
    if (r.memo) U.memo = r.memo;
    huOpen = false; // a new question folds the heads-ups again
    U.chat = (U.chat || []).concat([r.sendMsg ? { who: "me", text: r.sendMsg.text, to: r.sendMsg.name } : { who: "me", text: q }]);
    if (r.net) msg.html = "…";
    renderChat(true);
    askInputMode();
    const wait = Math.min(800, 400 + String(msg.html).length / 6);
    setTimeout(async () => {
      if (r.sendMsg) Object.assign(msg, await timelySend(r.sendMsg));
      if (r.net) Object.assign(msg, await timelyNet(r.net));
      U.chat.push(msg);
      if (r.apply) refreshAll(); else save();
      renderChat();
      if (chatOpen()) typeChatAnswer();
      // The face fits the answer: proud when a change is made, worried about a late bill, thinking when it's not sure…
      if (r.mood && TB.MOODS[r.mood]) flashMood(r.mood, 2600);
      // "Open my calendar", "show me Dec 24": Timely goes there himself once he's said so.
      if (r.auto && msg.actions[0]) setTimeout(() => { finishChatTyping(); goTo(msg.actions[0]); }, 1300);
    }, wait);
  }
  // 12.17: in Simple mode, only buttons for what's there (Time, Bills, Settings), and no messages.
  function simpleAnswer(r, msg) {
    const ok = (a) => a && ["plan", "bills", "setup"].indexOf(a.go) >= 0 && !(a.go === "bills" && !simpleBillsOn()) && !(a.go === "plan" && !simpleTimeOn());
    msg.actions = (msg.actions || []).filter(ok);
    if (r.auto && !msg.actions.length) r.auto = false;
    if (r.sendMsg || r.net) { r.sendMsg = null; r.net = null; msg.html = "Messages are off in Simple mode."; msg.actions = []; msg.chips = []; }
    msg.chips = (msg.chips || []).filter((c) => !/\b(paycheck|payday|message|calendar|swap|cover|event|jar)\b/i.test(c));
    msg.simple = true;
  }
  // Bigger or smaller text: Simple mode's own size (for the account), or this phone's in the usual mode.
  function textStep(d) {
    const order = ["s", "m", "l", "xl"];
    if (simpleOn()) {
      const i = Math.max(0, Math.min(3, order.indexOf(simpleText()) + d));
      S.simple = Object.assign({}, S.simple, { text: order[i] }); save(); applyLook();
    } else setLook({ text: order[Math.max(0, Math.min(3, order.indexOf(TEXT_SIZES[L.text] ? L.text : "m") + d))] });
    if (typeof placeTabPill === "function") placeTabPill(true);
  }
  // iPhone Safari (not the Home Screen app) can't get notifications: the steps to add it, and the sign-in code first.
  const iosSafari = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !isInstalled();
  function homeSteps() {
    return `<div class="s-steps"><b>On iPhone, alerts work from the Home Screen app:</b><ol><li>Tap <b>Share</b> at the bottom of Safari.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
      <li>Open <b>Timely</b> from your Home Screen and log in with your ${uname() ? "username" : "User ID"} and sign-in code.</li><li>Ask me “turn on alerts” there.</li></ol>
      <p>Get your sign-in code first, in Settings → Account.</p><button type="button" class="btn small" data-scode="1">Show my sign-in code</button></div>`;
  }
  // Timely asked you something: your name, or your pay (and shift differential) for an earnings question.
  function pendingAnswer(q) {
    const kind = U.pendingAsk, s0 = String(q).trim(), skip = /^(skip|no|nope|nah|later|not now|cancel|never ?mind|nvm|none|0)\W*$/i.test(s0);
    const reply = (html, chips) => {
      U.chat = (U.chat || []).concat([{ who: "me", text: s0 }]);
      renderChat(true);
      setTimeout(() => { U.chat.push({ who: "bot", html, actions: [], chips: chips || [] }); save(); renderChat(); if (chatOpen()) typeChatAnswer(); }, 450);
    };
    const num = (() => { const m = /\$?\s*(\d+(?:\.\d{1,2})?)/.exec(s0.replace(/,/g, "")); return m ? +m[1] : null; })();
    if (kind === "name") {
      delete U.pendingAsk;
      if (skip) { reply("No problem."); return true; }
      if (/\?|\b(how|what|when|can|will|do|does|is|are)\b/i.test(s0) && s0.split(/\s+/).length > 3) return false; // a question instead: answer that
      const nm = s0.replace(/^(?:my name is|my name's|i'?m|i am|call me|it'?s|its)\s+/i, "").replace(/[.!]+$/, "").slice(0, 30).trim();
      if (!nm) { reply("No problem."); return true; }
      S.name = nm.charAt(0).toUpperCase() + nm.slice(1); changed(); syncName();
      reply(`Nice to meet you, ${esc(S.name)}!`);
      return true;
    }
    if (kind === "pay") {
      if (skip || num == null) { delete U.pendingAsk; delete U.pendingQ; if (skip) { reply("Okay. Ask me again anytime."); return true; } return false; }
      if (!(num > 0 && num < 1000)) { reply("That doesn't look like pay per hour. Type it like 18.50."); return true; }
      S.pay.base = num; changed();
      U.pendingAsk = "diff";
      reply(`Got it: ${M(num)} an hour. Do you get a shift differential (extra pay per hour for your shift)? Type the amount, or No.`, ["No"]);
      return true;
    }
    if (kind === "diff") {
      delete U.pendingAsk;
      if (!skip && num == null) { delete U.pendingQ; return false; }
      S.pay.diffs = Object.assign({}, S.pay.diffs, { [S.schedule.kind]: skip ? 0 : num }); changed();
      const again = U.pendingQ; delete U.pendingQ;
      U.chat = (U.chat || []).concat([{ who: "me", text: s0 }]);
      if (again) { U.chat.push({ who: "bot", html: skip ? "Okay, no differential." : `Saved: ${M(num)} an hour differential.`, actions: [], chips: [] }); save(); renderChat(true); setTimeout(() => ask(again), 300); }
      else reply(skip ? "Okay, no differential." : `Saved: ${M(num)} an hour differential.`);
      return true;
    }
    delete U.pendingAsk;
    return false;
  }
  // Put a bill back from Recently Deleted (the list there, or asking Timely).
  function trashRestore(x) {
    S.billsTrash = T.billTrashList(S, Date.now()).filter((y) => y !== x);
    const b = JSON.parse(JSON.stringify(x.bill));
    if ((S.bills || []).some((y) => y.id === b.id)) b.id = "b" + Date.now().toString(36);
    b.updated = Date.now();
    S.bills = (S.bills || []).concat([b]);
    histAdd(b, "put it back from Recently Deleted");
    if (histShadow) histShadow.bills[b.id] = histFields(b);
    S.updatedAt = Date.now(); save(); renderBillsList(); renderBills(); if (simpleOn()) renderSimpleBills();
    toast(`Put back “${b.name || "the bill"}”.${x.shared ? " It's your own bill now (not shared)." : ""}`);
    return b;
  }
  // Timely sends a message you asked it to (you typed the words; it goes as is).
  async function timelySend(m) {
    if (!SERVER || !U.msgMe) return { html: "You need an account to send messages. Open <b>More → Settings → Account</b> to create one or log in.", actions: [], chips: [] };
    if (String(m.to).startsWith("g:")) {
      const r = await mapi("send", { group: m.to.slice(2), text: m.text });
      if (r.error) return { html: `I couldn't send it to <b>${esc(m.name)}</b>: ${esc(r.error)}`, actions: [], chips: [] };
      if (msgOpen() && msgWith && msgWith.g && msgWith.id === m.to.slice(2)) msgRefreshChat();
      return { html: `✅ Sent to the group <b>${esc(r.group ? r.group.name : m.name)}</b>!`, actions: [{ label: "Open chat", go: "messages", with: m.to }], chips: [`Send another message to ${m.name}`] };
    }
    const f = await mapi("find", { q: m.to });
    if (f.error || !f.user) return { html: `I couldn't find <b>${esc(m.name)}</b>. Check their username or User ID and try again.`, actions: [], chips: [`Send a message to ${m.name}`] };
    const name = f.user.username || "#" + f.user.id;
    if (f.user.id === U.msgMe.id) return { html: "That's you! 😄 Who should I send it to?", actions: [], chips: [] };
    const r = await mapi("send", { to: "#" + f.user.id, text: m.text });
    if (r.error) return { html: `I couldn't send it to <b>${esc(name)}</b>: ${esc(r.error)}`, actions: [], chips: [] };
    const last = U.chat[U.chat.length - 1];
    if (last && last.who === "me" && last.to) last.to = name;
    if (msgOpen() && msgWith && !msgWith.g && msgWith.id === f.user.id) msgRefreshChat();
    return { html: `✅ Message sent to <b>${esc(name)}</b>!`, actions: [{ label: "Open chat", go: "messages", with: "#" + f.user.id }], chips: [`Send another message to ${name}`] };
  }
  // Timely does what you asked with groups and shared bills, then says how it went.
  async function timelyNet(n) {
    const out = (html, actions, chips) => ({ html, actions: actions || [], chips: chips || [] });
    if (!SERVER || !U.msgMe || U.adminAs) return out(U.adminAs ? "Exit the person you're logged in as first." : "To do that you need an account. Open <b>Messages</b> to create one or log in.", [{ label: "Open messages", go: "messages" }]);
    const openG = (id) => ({ label: "Open chat", go: "messages", with: "g:" + id });
    const refresh = async () => { const c = await mapi("chats"); if (!c.error) msgCache(c.chats); if (msgOpen() && msgView === "list") msgLoadList(); };
    const names = (list) => list.map((p) => esc(msgName(p))).join(", ");
    if (n.type === "gcreate") {
      const r = await mapi("gcreate", { name: n.name, members: n.members });
      if (r.error) return out(`I couldn't make the group: ${esc(r.error)}`);
      await refresh();
      const others = r.group.members.filter((p) => p.id !== U.msgMe.id);
      return out(`✅ Made the group <b>${esc(r.group.name)}</b> with ${names(others)}. They'll get a notification.`, [openG(r.group.id)], [`Message ${r.group.name}`, `Share a bill with ${r.group.name}`]);
    }
    if (n.type === "gadd" || n.type === "grename" || n.type === "gleave" || n.type === "gremove") {
      let body;
      if (n.type === "gadd") body = { add: n.add };
      else if (n.type === "grename") body = { name: n.to };
      else if (n.type === "gleave") body = { remove: U.msgMe.id };
      else {
        const f = await mapi("find", { q: n.who });
        if (f.error && f.error !== "That's you!") return out(`I couldn't find <b>${esc(n.who)}</b>. Check their username or ID.`);
        body = { remove: f.user ? f.user.id : U.msgMe.id };
      }
      const r = await mapi("gupdate", Object.assign({ group: n.group }, body));
      if (r.error) return out(`I couldn't change <b>${esc(n.name)}</b>: ${esc(r.error)}`);
      await refresh();
      if (msgOpen() && msgWith && msgWith.g && msgWith.id === n.group) { if (r.left || r.gone) msgShowList(); else msgRefreshChat(); }
      if (r.left || r.gone) { sbSync(0); return out(`👋 You left <b>${esc(n.name)}</b>.`); }
      if ((S.bills || []).some((x) => x.shared && x.shared.group && x.shared.group.id === n.group)) { sbAt = 0; await sbSync(0); }
      if (n.type === "gadd") return out(`✅ Added ${n.add.map(esc).join(", ")} to <b>${esc(r.group.name)}</b>. It has ${r.group.members.length} people now.`, [openG(n.group)]);
      if (n.type === "grename") return out(`✅ Renamed <b>${esc(n.name)}</b> to <b>${esc(r.group.name)}</b>.`, [openG(n.group)]);
      return out(`✅ Removed ${esc(n.who)} from <b>${esc(r.group.name)}</b>.`, [openG(n.group)]);
    }
    if (n.type === "ginfo") {
      const r = await mapi("ginfo", { group: n.group });
      if (r.error) return out(esc(r.error));
      const me = U.msgMe.id;
      return out(`👥 <b>${esc(r.group.name)}</b> has ${r.group.members.length} people: ${r.group.members.map((p) => `${esc(msgName(p))}${p.id === me ? " (you)" : ""}${p.id === r.group.owner ? " (made the group)" : ""}`).join(", ")}.`, [openG(n.group)], [`Message ${r.group.name}`]);
    }
    if (n.type === "rset") {
      const r = await mapi("rset", Object.assign(n.group ? { group: n.group } : { with: n.with }, { text: n.text, at: n.at, repeat: n.repeat, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }));
      const chat = n.group ? "g:" + n.group : n.with;
      if (r.error) return out(`I couldn't set it: ${esc(r.error)}`, [{ label: "Open chat", go: "messages", with: chat }]);
      if (msgOpen() && msgView === "chat") msgRefreshChat();
      const rep = { day: " Then every day at that time.", week: " Then every week.", month: " Then every month." }[n.repeat] || "";
      return out(`⏰ Set! On <b>${esc(r.reminder.when)}</b> I'll post “${esc(r.reminder.text)}” in ${n.group ? `<b>${esc(n.name)}</b>, and everyone in the group gets` : `your chat with <b>${esc(n.name)}</b>, and you both get`} a notification.${rep} Anyone in the chat can cancel it.`,
        [{ label: "Open chat", go: "messages", with: chat }]);
    }
    if (n.type === "iadd") {
      const r = await mapi("iadd", { with: n.with, amount: n.amount, note: n.note, dir: n.dir });
      if (r.error) return out(`I couldn't add it: ${esc(r.error)}`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
      iouKeep(r.iou); if (U.tab === "bills") renderIous();
      const w = esc(msgName(r.iou.with));
      return out(`✅ Added: ${r.iou.dir === "owes_me" ? `<b>${w}</b> owes you` : `you owe <b>${w}</b>`} <b>${M(r.iou.amount)}</b>${r.iou.note ? ` for ${esc(r.iou.note)}` : ""}. ${w} can see it too and got a note in your chat.`,
        [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }], [r.iou.dir === "owes_me" ? `${msgName(r.iou.with)} paid me back` : `I paid ${msgName(r.iou.with)} back`, "Who owes me?"]);
    }
    if (n.type === "iupdate") {
      const done = [];
      for (const it of n.items) {
        const r = await mapi("iupdate", Object.assign({ id: it.id, version: it.version }, n.body));
        if (r.conflict && r.iou && r.iou.status !== "open" && (n.what === "settle" || n.what === "remove")) { iouKeep(r.iou); done.push(r.iou); continue; } // already closed by them
        if ((r.gone || r.error === "That IOU is gone.") && n.what !== "pay") { const y = (U.ious || []).find((z) => z.id === it.id); if (y) { iouKeep(Object.assign({}, y, { status: "deleted" })); done.push(y); } continue; }
        if (r.conflict && r.iou) { iouKeep(r.iou); if (U.tab === "bills") renderIous(); return out(`${esc(msgName(r.iou.by))} just changed that entry. Here it is now: ${r.iou.dir === "owes_me" ? `${esc(msgName(r.iou.with))} owes you` : `you owe ${esc(msgName(r.iou.with))}`} ${M(r.iou.amount)}. Ask me again if you still need to.`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]); }
        if (r.error) return out(`I couldn't do that: ${esc(r.error)}`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
        iouKeep(r.iou); done.push(r.iou);
      }
      if (U.tab === "bills") renderIous();
      if (!done.length) return out("That entry is already gone.", [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
      const x = done[0], w = esc(msgName(x.with));
      if (n.what === "remove") return out(`🗑️ Deleted the entry with <b>${w}</b> from Borrowed Funds. It's gone for them too.`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
      if (n.what === "settle") return out(`🤝 Settled ${done.length === 1 ? "the entry" : `all ${done.length} entries`} with <b>${w}</b>. You're square!`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
      if (n.what === "amount") return out(`✅ Changed it: ${x.dir === "owes_me" ? `<b>${w}</b> owes you` : `you owe <b>${w}</b>`} <b>${M(x.amount)}</b> now.`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
      return out(x.status === "settled" ? `🎉 Paid off! The entry with <b>${w}</b>${x.note ? ` for ${esc(x.note)}` : ""} is settled.` : `✅ Logged a ${M(n.body.pay)} payment. ${x.dir === "owes_me" ? `<b>${w}</b> still owes you` : `You still owe <b>${w}</b>`} <b>${M(x.amount)}</b>.`, [{ label: "Open Borrowed Funds", go: "bills", sel: "iouCard" }]);
    }
    const b = (S.bills || []).find((x) => x.id === n.billId);
    if (!b) return out("I couldn't find that bill anymore.", [{ label: "Open bills", go: "bills" }]);
    if (n.type === "bshare") {
      if (!String(b.name || "").trim()) return out("Give the bill a name first.");
      const r = await mapi("bshare", Object.assign({ bill: sbShareFields(b) }, n.group ? { group: n.group } : { to: n.to }));
      if (r.error) return out(`I couldn't share <b>${esc(b.name)}</b>: ${esc(r.error)}`);
      b.shared = sbMeta(r.shared); noteMetaFrom(b, r.shared.bill); mutualAdd(mutualsFrom(r.shared)); mutualTouch(mutualsFrom(r.shared)); S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
      return out(`✅ Shared <b>${esc(b.name)}</b> (${M(+b.amount || 0)}) with <b>${esc(sbWith(b, true))}</b>. It's in their Bills now, and anyone it's shared with can change, delete or stop sharing it. Marking it paid marks it paid for everyone; reminders stay on each person's phone.`, [{ label: "Open bills", go: "bills" }], ["Which bills are shared?"]);
    }
    if (n.type === "badd") {
      await sbPushAll();
      const r = await mapi("bupdate", { id: b.shared.id, version: b.shared.version, bill: sbFields(b), add: n.add, full: true, fields: 4, commit: true });
      if (r.error && !r.conflict) return out(`I couldn't share it: ${esc(r.error)}`);
      if (r.conflict) { sbApply([r.shared], true); return out(`Someone just changed <b>${esc(b.name)}</b>. Try again in a moment.`); }
      b.shared = sbMeta(r.shared); noteMetaFrom(b, r.shared.bill); mutualAdd(mutualsFrom(r.shared)); save(); renderBillsList(); renderBills();
      return out(`✅ <b>${esc(b.name)}</b> is now shared with ${esc(sbWith(b, true))}.`, [{ label: "Open bills", go: "bills" }]);
    }
    if (n.type === "bremove") {
      if (!b.shared) return out(`<b>${esc(b.name)}</b> isn't shared anymore.`);
      await sbPushAll();
      const r = await mapi("bremove", { id: b.shared.id, version: b.shared.version, mode: n.mode });
      if (r.conflict && r.shared) { sbApply([r.shared], true); return out(esc(r.error || `Someone just changed ${b.name}. Look it over, then ask again.`), [{ label: "Open bills", go: "bills" }]); }
      if (r.error) return out(`I couldn't do that: ${esc(r.error)}`);
      const with_ = sbWith(b, true);
      if (n.mode === "delete") { T.billTrashAdd(S, b, Date.now()); S.bills = S.bills.filter((x) => x !== b); if (billOpen === b.id) billOpen = null; }
      else { delete b.shared; b.updated = Date.now(); }
      S.updatedAt = Date.now(); save(); renderBillsList(); renderBills();
      return out(n.mode === "delete" ? `🗑️ Deleted <b>${esc(b.name)}</b> for everyone (${esc(with_)} too).` : `✅ Stopped sharing <b>${esc(b.name)}</b>. You and ${esc(with_)} each keep your own copy, and changes don't sync anymore.`, [{ label: "Open bills", go: "bills" }]);
    }
    return out("Sorry, I couldn't do that one.");
  }
  // While Timely is waiting for the words of a message, the box glows blue and says who it's for.
  const ASK_PH = () => `Ask ${botName()}, or say “set UPT to 12h”`;
  function askInputMode() {
    const m = U.memo || {}, on = m.topic === "msgto";
    $("askForm").classList.toggle("sendto", on);
    $("askInput").placeholder = on ? `Message to ${m.name}…` : ASK_PH();
  }
  // Buttons in answers that open part of the site.
  // Save a deadline as a calendar file the phone can add (with a reminder 2 hours before).
  function downloadIcs(ev) {
    const z = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Timely//EN", "BEGIN:VEVENT",
      `UID:${ev.ms}-${Math.random().toString(36).slice(2)}@timebank`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(ev.ms - 30 * 6e4)}`, `DTEND:${z(ev.ms)}`,
      `SUMMARY:${String(ev.title).replace(/[,;\n]/g, " ")}`, "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Timely deadline", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar" }));
    a.download = "timebank-deadline.ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function goTo(a) {
    if (!a) return;
    if (a.ics) { downloadIcs(a.ics); return; }
    if (a.go === "messages") { openMessages(a.with ? (/^[@#]/.test(a.with) ? a.with : "@" + a.with) : null, a.draft || "", a.bill || null); return; }
    closeChat();
    if (a.go === "plan") {
      if (a.time) { U.mode = "desired"; U.plan.desired = a.time; }
      if (a.day) { U.plan.dayOn = true; U.plan.day = a.day; } else if (a.day === null) U.plan.dayOn = false;
      save(); renderPlanInputs(); renderPlan();
      showTab("plan");
    } else if (a.go === "earn") {
      if (a.from != null && a.to != null) { U.earnRange = "custom"; U.eFrom = T.dstr(a.from); U.eTo = T.dstr(a.to); }
      showTab("earn");
    } else if (a.go === "pay") {
      showTab("pay");
      if (a.stub) { setTimeout(() => openStub(null), 150); return; }
      if (a.sel) { setTimeout(() => { const el = $(a.sel); if (el && el.offsetParent) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 80); return; }
    } else if (a.go === "cal") {
      U.calView = "work";
      if (a.date != null) { const p = T.parts(a.date); U.calMonth = T.dstr(T.fromYMD(p.y, p.m, 1)); }
      showTab("cal");
      if (a.date != null) openSheet(a.date);
    } else if (a.go === "rules") {
      if (a.date != null) { U.rDate = T.dstr(a.date); U.rStart = null; }
      if (a.kind) U.rKind = a.kind;
      U.calView = "work";
      showTab("cal");
      $("changeCard").open = true; setTimeout(() => $("changeCard").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      return;
    } else if (a.go === "tour") { startTour(); return; } else if (a.go === "morerules") { showTab("more", "rules"); window.scrollTo(0, 0); return; } else if (a.go === "bills") { showTab("bills", null, a.sub || "list"); window.scrollTo(0, 0); if (a.sel) setTimeout(() => { const el = $(a.sel); if (el && el.offsetParent) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 80); return; } else if (a.go === "backup") {
      openBackup(true);
      return;
    } else if (a.go === "admin") { showTab("more", U.isAdmin ? "admin" : "setup"); window.scrollTo(0, 0); return;
    } else if (a.go === "setup") {
      showTab("more", "setup");
      if (a.open) { const d = $(a.open); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth" }); } }
      return;
    }
    window.scrollTo(0, 0);
  }

  /* ---------- modal (balances editor and first-run setup) ---------- */
  let modal = null;
  function openModal(title, body, buttons, onClose, required) {
    if (window.TBFun) window.TBFun.stop();
    modal = { onClose, required: !!required };
    $("modalWrap").classList.remove("srch-mode");
    document.body.classList.toggle("wizard-mode", !!required);
    $("modalClose").classList.toggle("hidden", !!required);
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = body;
    $("modalBtns").innerHTML = buttons.map((b, i) => `<button type="button" class="btn ${b.cls || ""}" data-mb="${i}">${esc(b.label)}</button>`).join("");
    modal.buttons = buttons;
    $("modalWrap").classList.remove("hidden");
  }
  function closeModal() {
    if (!modal) return;
    const m = modal;
    modal = null;
    $("modalWrap").classList.add("hidden");
    document.body.classList.remove("wizard-mode");
    if (m.onClose) m.onClose();
  }
  function editBalances(focus) {
    const b = balNow();
    const v = { upt: b.upt, flex: b.flex, standard: b.standard };
    openModal("Your balances", `
      <p class="muted small">Enter what your work app shows right now. Update them whenever you check it; Timely takes off time you use on your calendar.</p>
      <div class="bal-row"><span><span class="dot upt"></span>UPT</span><span class="dur" id="mbUpt"></span></div>
      <div class="bal-row"><span><span class="dot flex"></span>Flexible PTO</span><span class="dur" id="mbFlex"></span></div>
      <div class="bal-row"><span><span class="dot std"></span>Standard PTO</span><span class="dur" id="mbStd"></span></div>`,
    [{ label: "Save", act: () => { setBalances(v); closeModal(); refreshAll(); toast("Balances saved"); } }, { label: "Cancel", cls: "ghost", act: closeModal }]);
    makeDur($("mbUpt"), () => v.upt, (x) => { v.upt = x; });
    makeDur($("mbFlex"), () => v.flex, (x) => { v.flex = x; });
    makeDur($("mbStd"), () => v.standard, (x) => { v.standard = x; });
    const el = $({ upt: "mbUpt", flex: "mbFlex", standard: "mbStd" }[focus] || "mbUpt");
    setTimeout(() => { const h = el && el.querySelector(".h"); if (h) h.focus(); }, 60);
  }

  // Required answers for people who finished setup before these were required.
  function checkRequired() {
    if (simpleOn()) { simpleStart(); return; }
    if (!String(S.name || "").trim()) askName();
    else if (S.schedule.days.filter(Boolean).length > MAX_WORK_DAYS) fixWorkDays();
    else if (!(+S.pay.base > 0)) askPayRate();
    else if (!S.toured) startTour();
    else if (!S.homeTip && !isInstalled()) homeScreenTip();
    else setTimeout(maybeBubble, 2500);
  }
  // 12.17: Simple mode opens straight to Time: no setup, tour or tips. Timely asks once what to call you if you
  // skipped your name when you signed up.
  function simpleStart() {
    if (U.adminAs || modal) return;
    const s0 = S.simple || {};
    if (String(S.name || "").trim() || uname() || s0.askedName) return;
    S.simple = Object.assign({}, s0, { askedName: true }); save();
    setTimeout(() => {
      if (modal || chatOpen()) return;
      U.pendingAsk = "name";
      U.chat = (U.chat || []).concat([{ who: "bot", html: "Hi! I'm here if you need me. What should I call you?", actions: [], chips: ["Skip"] }]);
      save(); openChat(); typeChatAnswer();
    }, 1500);
  }
  function askPayRate() {
    openModal("What's your pay per hr?", `<p>Your pay per hour is needed for paycheck estimates.</p>
      <label class="field"><span>Pay per hr ($) (required)</span><input id="wBase" type="number" inputmode="decimal" min="0" step="0.01" /></label>
      <p class="wiz-err hidden" id="wBaseErr">Please enter your pay per hr to continue.</p>`,
    [{ label: "Save", act: () => {
      const v = +$("wBase").value;
      if (!(v > 0)) { $("wBaseErr").classList.remove("hidden"); $("wBase").focus(); return; }
      S.pay.base = v; closeModal(); refreshAll(); toast("Pay rate saved"); checkRequired();
    } }], null, true);
  }
  // A regular schedule has at most 4 days; fix a saved schedule that has more.
  function fixWorkDays() {
    openModal("Pick your 4 work days", `<p>Your regular schedule can have up to 4 work days. Tap to turn days off until 4 or fewer are left. Add overtime or extra days on the Calendar.</p>
      <div class="daypick" id="wDays">${T.WEEKDAYS.map((w, i) => `<button type="button" data-i="${i}" class="${S.schedule.days[i] ? "on" : ""}">${w}</button>`).join("")}</div>
      <p class="wiz-err hidden" id="wDaysErr">${MAX_DAYS_MSG}</p>`,
    [{ label: "Save", act: () => {
      const on = qsa("#wDays button.on").map((b) => +b.dataset.i);
      if (on.length > MAX_WORK_DAYS || !on.length) { $("wDaysErr").textContent = on.length ? MAX_DAYS_MSG : "Pick at least 1 day."; $("wDaysErr").classList.remove("hidden"); return; }
      S.schedule.days = [0, 1, 2, 3, 4, 5, 6].map((i) => on.indexOf(i) >= 0);
      closeModal(); refreshAll(); toast("Work days saved"); checkRequired();
    } }], null, true);
    $("wDays").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (!b.classList.contains("on") && qsa("#wDays button.on").length >= MAX_WORK_DAYS) { $("wDaysErr").textContent = MAX_DAYS_MSG; $("wDaysErr").classList.remove("hidden"); return; }
      b.classList.toggle("on");
    });
  }
  // Name is required: ask for it on its own if setup was finished without one.
  function askName() {
    openModal("What's your name?", `<label class="field"><span>Your name (required)</span><input id="wName" type="text" maxlength="30" autocomplete="given-name" /></label>
      <p class="wiz-err hidden" id="wNameErr">Please enter your name to continue.</p>`,
    [{ label: "Save", act: () => {
      const nm = $("wName").value.trim();
      if (!nm) { $("wNameErr").classList.remove("hidden"); $("wName").focus(); return; }
      S.name = nm; closeModal(); changed(); checkRequired();
    } }], null, true);
  }
  /* ---------- first-run setup questions ---------- */
  const WIZ = ["Welcome", "Your schedule", "Your balances", "Your pay", "Deductions & loan", "Paydays & taxes", "Your look", "All set"];
  /* ---------- copy & paste data (a text code that carries everything to another device) ---------- */
  // Code = "TC1-" + base64url(deflate(JSON of only what differs from the defaults)).
  // "TC0-" is the same without compression, for browsers that can't compress.
  function diffDefaults(v, d) {
    if (Array.isArray(v) || !v || typeof v !== "object" || !d || typeof d !== "object" || Array.isArray(d)) return JSON.stringify(v) === JSON.stringify(d) ? undefined : v;
    const out = {};
    Object.keys(v).forEach((k) => { const x = diffDefaults(v[k], d[k]); if (x !== undefined) out[k] = x; });
    return Object.keys(out).length ? out : undefined;
  }
  const b64u = (bytes) => { let s = ""; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64u = (str) => { const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  async function pipeBytes(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
  async function makeCode() {
    const payload = { v: 1, s: diffDefaults(S, T.withDefaults({})) || {}, d: DAYS };
    const raw = new TextEncoder().encode(JSON.stringify(payload));
    if (window.CompressionStream) { try { return "TC1-" + b64u(await pipeBytes(raw, new CompressionStream("deflate-raw"))); } catch (_) { /* fall through */ } }
    return "TC0-" + b64u(raw);
  }
  async function readCode(code) {
    const m = String(code || "").replace(/\s+/g, "").match(/^TC([01])-([A-Za-z0-9_-]+)$/i);
    if (!m) throw new Error("That doesn't look like a Timely data code. It should start with TC1-.");
    let bytes;
    try { bytes = unb64u(m[2]); } catch (_) { throw new Error("That code looks cut off. Copy the whole thing and try again."); }
    if (m[1] === "1") {
      if (!window.DecompressionStream) throw new Error("This browser can't open that code. Update your phone, or copy the code from the other device again.");
      try { bytes = await pipeBytes(bytes, new DecompressionStream("deflate-raw")); } catch (_) { throw new Error("That code looks cut off. Copy the whole thing and try again."); }
    }
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch (_) { throw new Error("That code looks cut off. Copy the whole thing and try again."); }
    if (!data || data.v !== 1 || typeof data.s !== "object") throw new Error("That doesn't look like a Timely data code.");
    return data;
  }
  function applyCode(data) {
    S = T.withDefaults(data.s); histShadow = null;
    DAYS = data.d && typeof data.d === "object" ? data.d : {};
    U.plan = planDefaults();
    U.chat = []; U.memo = {};
    if (!S.setupDone && S.name && +S.pay.base > 0) S.setupDone = true;
    changed(null, true);
  }
  let codeCache = null;
  async function refreshCode() {
    try { const snap = JSON.stringify([S, DAYS]); codeCache = { snap, code: await makeCode() }; } catch (_) { codeCache = null; }
  }
  async function copyCode() {
    const snap = JSON.stringify([S, DAYS]);
    // Use a code made ahead of time when possible: iPhone only allows copying right after the tap.
    const code = codeCache && codeCache.snap === snap ? codeCache.code : await makeCode();
    const out = $("codeOut");
    out.value = code; out.classList.remove("hidden");
    try { await navigator.clipboard.writeText(code); toast("Data code copied. Paste it on your other device."); }
    catch (_) { out.focus(); out.select(); toast("Select the code and tap Copy"); }
  }
  // Where loaded data goes: this device, or (signed in) the account, so every device signed in to it.
  const acctWide = () => (U.msgMe && U.msgMe.id ? " in your account (on every device you're signed in on)" : " on this device");
  // The Backup screen's notes, which depend on having an account.
  function backupNote() {
    const acct = !!(U.msgMe && U.msgMe.id);
    if ($("bkNote")) $("bkNote").textContent = acct ? "☁️ Your data is saved with your account, so it's there whenever you sign in, on any device, and the server keeps a backup every week. Export a backup file if you'd like your own copy too."
      : "Your data is stored only on this device until you have an account. iPhone Safari can clear saved data for sites you haven't opened in a while, so export a backup now and then.";
    if ($("xferNote")) $("xferNote").textContent = acct ? "To use your account on another device, just sign in there. A data code copies your settings, balances and calendar to a device that isn't signed in. Loading a code or a backup file here replaces your data on every device you're signed in on."
      : "Move everything to the Home Screen app or another device. Copy your data code here, then paste it on the other one. The code holds your settings, balances and calendar, so only share it with yourself.";
  }
  async function pasteCode(text, onDone) {
    const data = await readCode(text);
    const nm = data.s && data.s.name ? ` for ${data.s.name}` : "";
    if (S.setupDone && !window.confirm(`Replace everything${acctWide()} with the data${nm}?`)) return false;
    applyCode(data);
    toast(`Data loaded${nm}`);
    if (onDone) onDone();
    return true;
  }

  /* ---------- access code (asked once per device, before anything else) ---------- */
  // Only a light gate: the code is stored as a short hash, and once entered the device remembers it.
  // Changing ACCESS_HASH asks every device for the new code. Data resets do not ask again.
  const ACCESS_HASH = "1lq32k3";
  const ACCESS_KEY = "timecalc-access";
  function hashCode(s) { let x = 0x811c9dc5; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(36); }
  function hasAccess() { try { return localStorage.getItem(ACCESS_KEY) === ACCESS_HASH; } catch (_) { return true; } }
  function accessGate(then) {
    if (hasAccess()) { then(); return; }
    document.body.classList.add("gate-mode");
    const g = document.createElement("div");
    g.id = "gate"; g.className = "gate";
    g.innerHTML = `<form class="gate-box" autocomplete="off">
      ${timely("t-float")}
      <h1>Timely</h1>
      <p class="muted">Enter the access code to get started.</p>
      <input id="gateInput" type="password" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Access code" aria-label="Access code" />
      <p class="wiz-err hidden" id="gateErr">That's not the code. Try again.</p>
      <button type="submit" class="btn primary">Unlock</button>
    </form>`;
    document.body.appendChild(g);
    const inp = $("gateInput");
    setTimeout(() => inp.focus(), 60);
    g.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (hashCode(inp.value.trim().toLowerCase()) === ACCESS_HASH) {
        try { localStorage.setItem(ACCESS_KEY, ACCESS_HASH); } catch (_) { /* storage blocked */ }
        g.remove(); document.body.classList.remove("gate-mode");
        then();
      } else {
        $("gateErr").classList.remove("hidden");
        const box = g.querySelector(".gate-box"); box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        inp.select();
      }
    });
  }

  // 12.09: someone new answers only what Timely needs to start: their name (when there's no username to use), work days
  // and shift, balances, and pay rate. Deductions, Paydays & taxes and the look are on Today's "Finish setting up"
  // card, each on its own (wizard(4 | 5 | 6, true)).
  const WIZ_MORE = [[4, "Deductions & loan", "401(k), benefits or a loan", "receipt"], [5, "Paydays & taxes", "Payday and how you file", "cash"], [6, "Your look", "Colors and your helper", "palette"]];
  const wizFlow = () => (uname() ? [1, 2, 3, 7] : [0, 1, 2, 3, 7]);
  function wizard(step, only) {
    const flow = only ? [step] : wizFlow();
    if (step == null || flow.indexOf(step) < 0) step = flow[0];
    if (step === 1 && !only && !String(S.name || "").trim() && uname()) { S.name = uname(); save(); }
    const pos = flow.indexOf(step), next = flow[pos + 1], prev = flow[pos - 1];
    const sc = S.schedule, P = S.pay, Dd = S.deductions, X = S.taxes;
    const loan = (Dd.loans || [])[0] || {};
    const num = (id, label, val, attrs) => `<label class="field"><span>${label}</span><input id="${id}" type="number" inputmode="decimal" ${attrs || 'min="0" step="0.01"'} value="${val === "" || val == null ? "" : esc(val)}" /></label>`;
    const time = (id, label, val) => `<label class="field"><span>${label}</span><input id="${id}" type="time" value="${esc(val)}" /></label>`;
    const wdOpts = (sel) => T.WEEKDAYS_LONG.map((w, i) => `<option value="${i}"${i === +sel ? " selected" : ""}>${w}</option>`).join("");
    const bodies = [
      () => `<label class="field"><span>Your name (required)</span><input id="wName" type="text" maxlength="30" autocomplete="given-name" value="${esc(uname() || S.name || "")}"${uname() ? " readonly" : ""} /></label>${uname() ? '<p class="muted small">Your name is your username. You can change it later in More → Settings → Account.</p>' : ""}
        <p class="wiz-err hidden" id="wNameErr">Please enter your name to continue.</p>
        <p class="muted small">We'll go over:</p>
        <ul class="muted small"><li>Your work days and shift</li><li>Your balances right now</li><li>Your pay rate</li></ul>
        <p class="muted small">Answers are saved on this device and backed up to the site's server under your ID (the Admin can see them). You can change anything later in More → Settings, or just ask Timely.</p>`,
      () => `<p class="q">Which days do you work?</p><div class="daypick" id="wDays">${T.WEEKDAYS.map((w, i) => `<button type="button" data-i="${i}" class="${sc.days[i] ? "on" : ""}">${w}</button>`).join("")}</div>
        <p class="muted small">Pick up to 4 days. Add overtime or extra days on the Calendar later.</p>
        <p class="wiz-err hidden" id="wDaysErr">${MAX_DAYS_MSG}</p>
        <div class="grid2">${time("wStart", "Shift starts", sc.start)}${time("wEnd", "Shift ends", sc.end)}${time("wLunch", "Lunch starts", sc.lunchStart)}
        <label class="field"><span>Shift type</span><select id="wKind">${Object.keys(P.diffs).map((k) => `<option value="${esc(k)}"${k === sc.kind ? " selected" : ""}>${esc(k[0].toUpperCase() + k.slice(1))}</option>`).join("")}</select></label></div>
        <label class="check"><input id="wGrace" type="checkbox"${sc.grace ? " checked" : ""} /> I get grace windows (±${sc.sosGrace} min at start and end)</label>`,
      () => `<p class="muted small">Enter what your work app shows today.</p>
        <div class="bal-row"><span><span class="dot upt"></span>UPT</span><span class="dur" id="wUpt"></span></div>
        <div class="bal-row"><span><span class="dot flex"></span>Flexible PTO</span><span class="dur" id="wFlex"></span></div>
        <div class="bal-row"><span><span class="dot std"></span>Standard PTO</span><span class="dur" id="wStd"></span></div>`,
      () => `<p class="muted small">Used for your paycheck estimates. Enter your pay per hr; the shift pay is optional.</p>
        <div class="grid2">${num("wBase", "Pay per hr ($) (required)", P.base || "")}${num("wDiff", `${esc(sc.kind[0].toUpperCase() + sc.kind.slice(1))} shift pay per hr ($)`, P.diffs[sc.kind] || "")}</div>
        <p class="wiz-err hidden" id="wBaseErr">Please enter your pay per hr to continue.</p>
        <p class="muted small">Overtime is ${P.otMult}× after ${D(P.dailyOtAfterMin)} a day or ${D(P.weeklyOtAfterMin)} a week; VET days are overtime for the first ${D(P.vetOtMin)}, then double time. Change these in Settings if yours differ.</p>`,
      () => `<div class="grid2">${num("w401", "401(k) % of gross", Dd.k401Pct || "", 'min="0" step="0.5"')}${num("wBen", "Benefits per paycheck ($)", Dd.benefits || "")}</div>
        <p class="q">401(k) loan or other fixed deduction?</p>
        <div class="grid2">${num("wLoanAmt", "Amount per paycheck ($)", loan.amount || "")}<label class="field"><span>Ends on</span><input id="wLoanEnd" type="date" value="${esc(loan.endDate || "")}" /></label>
        ${num("wLoanBal", "…or balance left ($)", loan.balance || "")}</div>
        <label class="check"><input id="wAny" type="checkbox"${Dd.anytime ? " checked" : ""} /> I sometimes cash out early (Anytime Pay)</label>`,
      () => `<p class="muted small">Your pay period runs <b>Sunday through Saturday</b> every week. You get paid for it on your payday the next week.</p>
        <div class="grid2"><label class="field"><span>Payday (day of the week)</span><select id="wPayday">${wdOpts(S.payroll.payday)}</select></label>
        <label class="field"><span>How do you file taxes?</span><select id="wFile">${[["single", "Single"], ["mfj1", "Married, one income"], ["mfj2", "Married, we both work"], ["hoh", "Head of household"]].map(([v, l]) => `<option value="${v}"${wizFile() === v ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <p class="muted small">Timely works out federal and California income tax from the tax brackets, the way payroll does. After payday, add your pay stub in the Pay tab and Timely learns your exact numbers.</p>
        <label class="check toggle-row"><input id="wOwn" type="checkbox"${X.mode === "flat" && !X.guess ? " checked" : ""} /> I know my tax percentages</label>
        <div class="grid2${X.mode === "flat" && !X.guess ? "" : " hidden"}" id="wOwnBox">${num("wFed", "Federal tax %", X.fedPct, 'min="0" step="0.1" placeholder="blank"')}${num("wState", "State tax %", X.statePct, 'min="0" step="0.1" placeholder="blank"')}</div>`,
      () => {
        const pre = presetOf(), me = botCfg().char;
        return `<div class="wiz-look"><p class="q">Pick a look</p>
          <div class="preset-row">${PRESETS.map((p) => { const on = !!(pre && pre.id === p.id);
            return `<button type="button" class="preset${on ? " on" : ""}" data-wpreset="${p.id}" aria-pressed="${on}" ${presetStyle(p)}><span class="pv bg-${p.bg} cards-${p.cards}" aria-hidden="true"><i></i><i></i><b></b></span><span>${esc(p.name)}</span></button>`; }).join("")}</div>
          <p class="q">Pick your helper</p>
          <div class="char-row">${TB.CHAR_ORDER.map((k) => `<button type="button" data-wchar="${k}" aria-pressed="${me === k}" class="${me === k ? "on" : ""}">${TB.svg({ char: k, mood: "happy", noHoliday: true, cls: "t-mini" })}<b>${esc(TB.CHARS[k].name)}</b><small>${esc(TB.CHARS[k].what)}</small></button>`).join("")}</div>
          <p class="muted small">Change these any time: More → Settings → Appearance, and the Timely studio (colors, hats, moods and how it talks).</p></div>`;
      },
      () => {
        const n = sc.days.filter(Boolean).length, b = balNow();
        return `<p>${n} shift${n === 1 ? "" : "s"} a week, ${C(T.parseTime(sc.start))}–${C(T.parseTime(sc.end))}.</p>
          <p>UPT <b>${D(b.upt)}</b> · Flexible <b>${D(b.flex)}</b> · Standard <b>${D(b.standard)}</b></p>
          <p class="muted small">Tap a balance at the top any time to correct it. Tap me in the corner to ask a question or change a setting, like “mark Dec 27 as VET” or “set UPT to 12 hours”.</p>`;
      },
    ];
    const last = WIZ.length - 1;
    const buttons = [];
    const required = !S.setupDone;
    const check = () => {
      if (step === 1 && qsa("#wDays button.on").length > MAX_WORK_DAYS) { $("wDaysErr").classList.remove("hidden"); return false; }
      if (step === 3 && !(+$("wBase").value > 0)) { $("wBaseErr").classList.remove("hidden"); $("wBase").focus(); return false; }
      return true;
    };
    const back = prev == null ? null : { label: "Back", cls: "ghost", act: () => { if (step !== 0) readWizard(step); wizard(prev); } };
    if (only) buttons.push({ label: "Save", act: () => { if (!check()) return; readWizard(step); setupMoreDone(step); closeModal(); toast("Saved"); } }, { label: "Cancel", cls: "ghost", act: closeModal });
    else if (step === 0) { buttons.push({ label: "Let's go", act: () => {
      const nm = $("wName").value.trim();
      if (!nm) { $("wNameErr").classList.remove("hidden"); $("wName").focus(); return; }
      S.name = nm; save(); wizard(next);
    } }); if (!required) buttons.push({ label: "Skip for now", cls: "ghost", act: closeModal }); }
    else if (step === last) {
      buttons.push({ label: "Start planning", act: () => {
        if (required && !S.setupMore) S.setupMore = { done: [] }; // only after the first setup
        S.setupDone = true; changed(); closeModal(); toast("Setup saved"); setTimeout(checkRequired, 250); setTimeout(notifPrompt, 2500);
      } });
      if (back) buttons.push(back);
    } else {
      buttons.push({ label: "Next", act: () => { if (!check()) return; readWizard(step); wizard(next); } });
      if (back) buttons.push(back); else if (!required) buttons.push({ label: "Skip for now", cls: "ghost", act: closeModal });
    }
    const nm = esc(String(S.name || "").trim());
    const says = [
      "Hi! I'm <b>Timely</b> 👋 Let's get started with a few quick questions so every number matches <b>your</b> job. It takes about a minute. First, what's your name?",
      `Nice to meet you${nm ? ", " + nm : ""}! Which days do you work, and what are your shift times?`,
      "Got it! How much time do you have right now? Check your work app and enter your UPT and PTO.",
      "Now your pay. What's your pay per hour? Shift pay is optional.",
      "Any deductions? Add your 401(k), benefits or a loan. Skip anything you don't have.",
      "Almost done! What day is payday, and how do you file taxes? I'll work out the rest from the tax brackets.",
      "Last thing, the fun part: pick how the app looks and who helps you. Tap to try them on!",
      `You're all set${nm ? ", " + nm : ""}! 🎉 Here's what I saved:`,
    ];
    // The first question says hello when there's no name step; one piece from Today's card skips the "almost done" talk.
    let say = says[step];
    if (!only && pos === 0 && step === 1) say = `Hi${nm ? ", " + nm : ""}! I'm <b>Timely</b> 👋 Three quick questions so every number matches <b>your</b> job. First, which days do you work, and what are your shift times?`;
    if (only) { say = say.replace(/^(Almost done! |Last thing, the fun part: )/, ""); say = say.charAt(0).toUpperCase() + say.slice(1); }
    const dots = flow.length > 1 ? `<div class="wiz-dots">${flow.map((_, i) => `<span class="${i <= pos ? "on" : ""}"></span>`).join("")}</div>` : "";
    openModal(step === 0 || (!only && pos === 0) ? "Welcome to Timely" : WIZ[step], `${dots}<div class="wiz-bot">${timely(step === 0 || step === last || (!only && pos === 0) ? "t-float t-wave" : "t-float")}<div class="msg bot" id="wizSay"></div></div>${bodies[step]()}${!only && step > 0 && step < last && step !== 6 ? `<p class="skip-note">${step === 3 ? "Pay per hr is required. You can add the rest later" : "You can skip this and add it later"}</p>` : ""}`, buttons, refreshAll, required && !only);
    typeWizard(say);
    if (step === 1) {
      $("wDays").addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (!b.classList.contains("on") && qsa("#wDays button.on").length >= MAX_WORK_DAYS) { $("wDaysErr").classList.remove("hidden"); return; }
        $("wDaysErr").classList.add("hidden");
        b.classList.toggle("on");
      });
    }
    if (step === 6) {
      qs("#modalBody .wiz-look").addEventListener("click", (e) => {
        const pr = e.target.closest("[data-wpreset]"), ch = e.target.closest("[data-wchar]");
        if (pr) {
          const p = PRESETS.find((x) => x.id === pr.dataset.wpreset); if (!p) return;
          setLook({ theme: p.theme, accent: p.accent, bg: p.bg, cards: p.cards }); buzz(8);
          qsa("#modalBody [data-wpreset]").forEach((b) => { const on = b === pr; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
        }
        if (ch) {
          if (ch.dataset.wchar !== botCfg().char) setBot({ char: ch.dataset.wchar, color: "", trim: "" }, true);
          qsa("#modalBody [data-wchar]").forEach((b) => { const on = b === ch; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
          const wb = qs("#modalBody .wiz-bot .timely"); if (wb) { wb.outerHTML = timely("t-float t-wave"); }
          buzz(8);
        }
      });
    }
    if (step === 5) {
      $("wOwn").addEventListener("change", () => { $("wOwnBox").classList.toggle("hidden", !$("wOwn").checked); });
    }
    if (step === 2) {
      const v = balNow();
      wizBal = v;
      makeDur($("wUpt"), () => v.upt, (x) => { v.upt = x; });
      makeDur($("wFlex"), () => v.flex, (x) => { v.flex = x; });
      makeDur($("wStd"), () => v.standard, (x) => { v.standard = x; });
    }
  }
  // Timely types each setup question in his speech bubble. Tap the bubble to show it all at once.
  let wizTyping = null;
  function typeWizard(html) {
    if (wizTyping) { clearInterval(wizTyping); wizTyping = null; }
    const el = $("wizSay");
    if (!el) return;
    el.style.minHeight = "";
    el.innerHTML = html;
    if (noFx()) return;
    el.style.minHeight = el.offsetHeight + "px"; // the questions below don't jump while he types
    const parts = html.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/gi) || [];
    let i = 0, out = "";
    const done = () => { clearInterval(wizTyping); wizTyping = null; el.innerHTML = html; };
    el.innerHTML = '<span class="caret"></span>';
    el.onclick = () => { if (wizTyping) done(); };
    wizTyping = setInterval(() => {
      if (!document.body.contains(el)) { clearInterval(wizTyping); wizTyping = null; return; }
      for (let n = 0; n < 2 && i < parts.length; ) { const t = parts[i++]; out += t; if (t[0] !== "<") n++; }
      if (i >= parts.length) done(); else el.innerHTML = out + '<span class="caret"></span>';
    }, 30);
  }
  let wizBal = null;
  // The wizard's one tax question, from the W-4 settings.
  function wizFile() {
    const w = S.taxes.w4 || {};
    return w.status === "mfj" ? (w.step2 ? "mfj2" : "mfj1") : w.status === "hoh" ? "hoh" : "single";
  }
  function readWizard(step) {
    const val = (id) => ($(id) ? $(id).value : "");
    const n = (id) => (val(id) === "" ? 0 : +val(id) || 0);
    if (step === 1) {
      S.schedule.days = qsa("#wDays button").map((b) => b.classList.contains("on"));
      if (val("wStart")) S.schedule.start = val("wStart");
      if (val("wEnd")) S.schedule.end = val("wEnd");
      if (val("wLunch")) S.schedule.lunchStart = val("wLunch");
      S.schedule.kind = val("wKind") || S.schedule.kind;
      S.schedule.grace = $("wGrace").checked;
      U.plan = Object.assign(U.plan, { start: S.schedule.start, end: S.schedule.end, lunch: S.schedule.lunchStart, grace: S.schedule.grace });
    } else if (step === 2 && wizBal) {
      setBalances(wizBal);
    } else if (step === 3) {
      S.pay.base = n("wBase");
      S.pay.diffs[S.schedule.kind] = n("wDiff");
    } else if (step === 4) {
      S.deductions.k401Pct = n("w401");
      S.deductions.benefits = n("wBen");
      S.deductions.anytime = $("wAny").checked;
      const amt = val("wLoanAmt"), end = val("wLoanEnd"), bal = val("wLoanBal");
      if (amt || end || bal) {
        if (!S.deductions.loans.length) S.deductions.loans.push({ name: "401(k) loan", amount: "", endDate: "", balance: "" });
        const l = S.deductions.loans[0];
        l.amount = amt === "" ? "" : +amt;
        l.endDate = end;
        if (String(l.balance) !== bal) { l.balance = bal === "" ? "" : +bal; l.balanceAsOf = T.dstr(today()); }
      }
    } else if (step === 5) {
      S.payroll.weekStart = 0;
      S.payroll.payday = n("wPayday");
      const f = val("wFile") || "single";
      if (f !== wizFile()) {
        S.taxes.w4 = Object.assign({}, S.taxes.w4, { status: f === "mfj1" || f === "mfj2" ? "mfj" : f, step2: f === "mfj2" });
        S.taxes.de4 = Object.assign({}, S.taxes.de4, { status: f === "mfj1" ? "mfj" : f === "hoh" ? "hoh" : "single", allow: f === "mfj1" || f === "hoh" ? 2 : 1 });
      }
      S.taxes.guess = false;
      if ($("wOwn").checked) {
        S.taxes.mode = "flat";
        S.taxes.fedPct = val("wFed") === "" ? "" : n("wFed");
        S.taxes.statePct = val("wState") === "" ? "" : n("wState");
      } else if (S.taxes.mode === "flat") S.taxes.mode = "brackets";
    }
    save();
    renderHeader();
  }

  /* ---------- navigation ---------- */
  // 12.09: Calendar, Pay, Bills and More get a slim title bar; the greeting and balances stay on Today and Time.
  const SLIM_TITLE = { pay: "Pay", cal: "Calendar", bills: "Bills", more: "More" };
  function slimHdr() {
    const t = U.tab === "more" && simpleOn() ? "Settings" : SLIM_TITLE[U.tab] || "";
    document.body.classList.toggle("slim-hdr", !!t);
    if ($("hdrSlim")) $("hdrSlim").textContent = t;
    if ($("miniTitle")) $("miniTitle").textContent = t || $("hdrTitle").textContent;
  }
  // 12.09: Backup is a section of Settings now. Open it (and "Other ways" for a data code) and scroll to it.
  function openBackup(xfer) {
    showTab("more", "setup");
    const d = $("setBackup"); if (!d) return;
    d.open = true; if (xfer && $("xferFold")) $("xferFold").open = true;
    refreshCode(); backupNote();
    setTimeout(() => (xfer ? $("xferFold") : d).scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  function showTab(tab, sub, bsub) {
    if (sub === "backup") sub = "setup"; // the old Backup page
    if (tab !== "bills" || (bsub && bsub !== "list")) { billHold.ids.clear(); if (billOpen) closeBillEditor(); selEnd(); } // leaving the bills: done editing
    // Plan and Earn live together under the Time tab; "time" opens whichever you used last.
    if (tab === "time") tab = U.timeSub === "earn" ? "earn" : "plan";
    if (simpleOn()) {
      if (tab === "earn" || (tab !== "plan" && tab !== "bills" && tab !== "more")) tab = simpleHome();
      if (tab === "bills" && !simpleBillsOn()) tab = "plan";
      if (tab === "plan" && !simpleTimeOn()) tab = "bills";
      if (tab === "more") sub = "setup";
      if (tab === "bills") bsub = "list";
    }
    // Bills has three parts (bills, insights, goals); the tab bar opens the one you used last.
    if (bsub) U.billsSub = bsub;
    if (tab === "plan" || tab === "earn") U.timeSub = tab;
    U.tab = tab;
    if (sub) U.sub = sub;
    if ((U.sub === "admin" && !U.isAdmin) || U.sub === "backup") U.sub = "setup";
    const was = U.lastShown, dir = tabDir(was, tab);
    qsa(".tab").forEach((s) => { const on = s.id === "tab-" + tab; s.classList.toggle("active", on); if (on && was !== tab) { s.classList.remove("tab-in", "from-r", "from-l"); void s.offsetWidth; s.classList.add("tab-in"); if (dir) s.classList.add("from-" + dir); } });
    if (was !== tab && tab === "today") todayAnim = true;
    U.lastShown = tab;
    slimHdr();
    qsa(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab || (b.dataset.tab === "time" && (tab === "plan" || tab === "earn"))));
    placeTabPill(); tabBounce();
    qsa(".time-seg button").forEach((b) => { const on = b.dataset.tsub === tab; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    qsa("#moreNav button").forEach((b) => b.classList.toggle("active", b.dataset.sub === U.sub));
    qsa(".sub-panel").forEach((p) => p.classList.toggle("hidden", p.id !== "sub-" + U.sub));
    renderActive();
    save();
    if (U.tab === "bills") sbSync(5e3);
  }
  // Swipe a month grid left or right to go to the next or previous month (step(+1) or step(-1)).
  function swipeMonths(el, step) {
    if (!el) return;
    let st = null;
    el.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button) return; st = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false }; });
    el.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.on) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) { st.on = true; try { el.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ } el.classList.add("swiping-m"); }
        else { if (Math.abs(dy) > 12) st = null; return; }
      }
      st.dx = dx;
      if (!noFx()) { el.style.transform = `translateX(${dx * 0.55}px)`; el.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 420)); }
    });
    const end = (e) => {
      if (!st || (e && e.pointerId !== st.id)) return;
      const s0 = st; st = null;
      el.classList.remove("swiping-m"); el.style.transform = ""; el.style.opacity = "";
      if (!s0.on) return;
      el._noClick = Date.now(); // the tap that ends a swipe doesn't open a day
      if (Math.abs(s0.dx) > 56) { const d = s0.dx < 0 ? 1 : -1; step(d); monthIn(el, d); buzz(8); }
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  }
  function monthIn(el, d) { if (!el || noFx()) return; el.classList.remove("m-in-r", "m-in-l"); void el.offsetWidth; el.classList.add(d > 0 ? "m-in-r" : "m-in-l"); }
  // Which way a new tab comes in: from the right when it's to the right of the one you were on (in your tab bar's order).
  function tabDir(a, b) {
    const bar = (t) => (t === "plan" || t === "earn" ? "time" : t);
    if (!a || a === b) return "";
    if (bar(a) === bar(b)) return a === "plan" ? "r" : "l";
    const o = tabOrder(), i = o.indexOf(bar(a)), j = o.indexOf(bar(b));
    return i < 0 || j < 0 ? "" : j > i ? "r" : "l";
  }
  // 12.18: hiding Insights, or all of Goals, with Edit Bills takes its button away (with both gone, the whole bar).
  function billsSubOn(b) { return b === "insights" ? !blHidden("insights") : b === "goals" ? ["savings", "streak", "badges"].some((x) => !blHidden(x)) : true; }
  function paintBillsSub() {
    let b = ["list", "insights", "goals"].indexOf(U.billsSub) >= 0 ? U.billsSub : "list";
    if (!billsSubOn(b)) { b = "list"; U.billsSub = "list"; }
    qsa("#tab-bills [data-bp]").forEach((el) => el.classList.toggle("hidden", el.dataset.bp !== b));
    qsa(".bills-seg button").forEach((x) => { const on = x.dataset.bsub === b; x.classList.toggle("active", on); x.setAttribute("aria-selected", on); x.classList.toggle("hidden", !billsSubOn(x.dataset.bsub)); });
    const seg = qs("#tab-bills .bills-seg"); if (seg) seg.classList.toggle("hidden", !billsSubOn("insights") && !billsSubOn("goals"));
    // The Bills part: Your bills and Borrowed Funds in your order, and Borrowed Funds can be hidden.
    const a = $("billsEditCard"), c = $("iouCard");
    if (a && c) {
      c.classList.toggle("bl-off", blHidden("iou"));
      const o = blOrder(), iouFirst = o.indexOf("iou") < o.indexOf("bills"), nowFirst = !!(c.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (iouFirst !== nowFirst) { if (iouFirst) a.parentNode.insertBefore(c, a); else c.parentNode.insertBefore(a, c); }
    }
  }
  function renderActive() {
    if (U.tab !== "pay") U.lastCounted = null;
    if (U.tab === "today") renderToday();
    else if (U.tab === "earn") renderEarn();
    else if (U.tab === "pay") { renderPay(); if (U.lastCounted !== "pay") { U.lastCounted = "pay"; countUp($("payOne")); } }
    else if (U.tab === "cal") { renderCalendar(); renderRules(); }
    else if (U.tab === "bills" && simpleOn()) { U.billsSub = "list"; paintBillsSub(); renderSimpleBills(); }
    else if (U.tab === "bills") {
      paintBillsSub();
      if (U.billsSub === "insights") renderInsights();
      else if (U.billsSub === "goals") renderGoals();
      else { renderBills(); renderBillsList(); renderIous(); }
    }
    else if (U.tab === "more") {
      if (U.sub === "rules") renderRules();
      if (U.sub === "setup") { renderSetupValues(); renderLists(); renderNotifCard(); renderAcctCard(); }
      if (U.sub === "admin") renderAdminPanel(true);
    }
  }
  function changed(except, noStamp) {
    if (!booting && !noStamp) S.updatedAt = Date.now();
    save();
    if (!booting) badgeCheckSoon();
    redraw(except);
  }
  function redraw(except) {
    renderHeader();
    renderPlanInputs();
    renderPlan();
    renderAttendance();
    if (U.tab === "more" && U.sub === "setup") renderSetupValues(except);
    else renderActive();
  }

  /* ---------- wiring ---------- */
  function wire() {
    qsa(".tabbar button").forEach((b) => b.addEventListener("click", () => { showTab(b.dataset.tab); window.scrollTo(0, 0); }));
    qsa(".time-seg button").forEach((b) => b.addEventListener("click", () => { showTab(b.dataset.tsub); window.scrollTo(0, 0); }));
    qsa(".bills-seg button").forEach((b) => b.addEventListener("click", () => {
      if (U.billsSub === b.dataset.bsub) return;
      billHold.ids.clear();
      const subs = ["list", "insights", "goals"], dir = subs.indexOf(b.dataset.bsub) > subs.indexOf(U.billsSub || "list") ? "r" : "l";
      U.billsSub = b.dataset.bsub; save(); renderActive();
      const sec = $("tab-bills"); sec.classList.remove("tab-in", "from-r", "from-l"); void sec.offsetWidth; sec.classList.add("tab-in", "from-" + dir);
    }));
    $("moreNav").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showTab("more", b.dataset.sub); });
    document.addEventListener("click", (e) => {
      const g = e.target.closest("[data-goto]");
      if (!g) return;
      showTab("more", g.dataset.goto);
      if (g.dataset.open) { const d = $(g.dataset.open); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth" }); } }
    });
    $("askFab").innerHTML = '<span id="fabBot" class="fab-bot"></span>';
    updateBadge();
    setInterval(checkReminders, 1000);
    if (U.push && S.notify && canNotify() && Notification.permission === "granted") setTimeout(pushOn, 3000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkReminders(); updateBadge(); } });
    paintBot(true);
    $("tourBtn").addEventListener("click", startTour);
    $("askFab").addEventListener("click", () => { if (fabDragged) { fabDragged = false; return; } openChat(); });
    $("chatClose").addEventListener("click", closeChat);
    $("chatPop").addEventListener("click", (e) => { if (e.target.id === "chatPop") closeChat(); });
    $("tBubbleX").addEventListener("click", (e) => { e.stopPropagation(); hideBubble(); });
    $("tBubble").addEventListener("click", () => { hideBubble(); openChat(); });

    // plan inputs
    const planMap = { pStart: "start", pEnd: "end", pLunch: "lunch", pDesired: "desired", pProtect: "protect" };
    Object.keys(planMap).forEach((id) => $(id).addEventListener("input", () => { U.plan[planMap[id]] = $(id).value; save(); renderPlan(); renderAttendance(); }));
    // Order: whether UPT or paid time goes first after you leave, and which paid time comes first.
    $("pOrder").addEventListener("input", () => { const [a, b] = $("pOrder").value.split("|"); U.plan.uptFirst = a === "upt"; U.plan.order = b; save(); renderPlan(); renderAttendance(); });
    const planChecks = { pUseUpt: "useUpt", pUseFlex: "useFlex", pUseStd: "useStd", pSameUpt: "sameUpt", pMet: "met", pGrace: "grace", pAll: "useAll" };
    Object.keys(planChecks).forEach((id) => $(id).addEventListener("change", () => {
      U.plan[planChecks[id]] = $(id).checked;
      if (id === "pUseUpt") { $("pSameUpt").disabled = !$(id).checked; $("pSameUptChip").classList.toggle("off", !$(id).checked); }
      save(); renderPlanUse(); renderPlan(); renderAttendance();
    }));
    $("pUseBox").addEventListener("toggle", () => { $("pUseBox").querySelector("summary em").textContent = $("pUseBox").open ? "Done" : "Edit"; renderPlanUse(); });
    $("pDay").addEventListener("change", () => {
      if (!$("pDay").value) return;
      dayPicking = false; U.plan.day = $("pDay").value; U.plan.dayOn = T.dnum(U.plan.day) > today();
      save(); renderPlanInputs(); renderPlan();
    });
    $("pDayQuick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-pday]"); if (!b) return;
      const k = b.dataset.pday;
      if (k === "other") { dayPicking = true; renderPlanInputs(); const d = $("pDay"); d.focus(); if (d.showPicker) { try { d.showPicker(); } catch (_) {} } return; }
      dayPicking = false;
      if (k === "today") U.plan.dayOn = false; else { U.plan.dayOn = true; U.plan.day = k; }
      save(); renderPlanInputs(); renderPlan();
    });
    qsa("[data-mode]").forEach((b) => b.addEventListener("click", () => { U.mode = b.dataset.mode; save(); renderPlanInputs(); renderPlan(); }));
    $("pResetShift").addEventListener("click", () => { U.plan = Object.assign(U.plan, { start: S.schedule.start, end: S.schedule.end, lunch: S.schedule.lunchStart, met: false, grace: S.schedule.grace }); changed(); });
    const attMap = { aIn: "in", aOut: "out", aLunchOut: "lo", aLunchIn: "li" };
    Object.keys(attMap).forEach((id) => $(id).addEventListener("input", () => { U.att[attMap[id]] = $(id).value; save(); renderAttendance(); }));
    $("aTookLunch").addEventListener("change", () => { U.att.took = $("aTookLunch").checked; $("aLunchFields").classList.toggle("hidden", !U.att.took); save(); renderAttendance(); });

    // ranges
    qsa("[data-range-for]").forEach((seg) => seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const which = seg.dataset.rangeFor;
      if (which === "earn") { U.earnRange = b.dataset.range; if (b.dataset.range !== "custom") U.eFrom = U.eTo = null; renderEarn(); }
      else { U.payRange = b.dataset.range; if (b.dataset.range !== "custom") U.rFrom = U.rTo = null; renderPayRange(); }
      save();
    }));
    [["eFrom", "eFrom", "earnRange", renderEarn], ["eTo", "eTo", "earnRange", renderEarn], ["rFrom", "rFrom", "payRange", renderPayRange], ["rTo", "rTo", "payRange", renderPayRange]].forEach(([id, key, rk, fn]) => {
      $(id).addEventListener("change", () => { if (!$(id).value) return; U[key] = $(id).value; U[rk] = "custom"; save(); fn(); });
    });
    $("gHours").addEventListener("input", renderGoal);
    $("gKind").addEventListener("change", renderGoal);

    // pay
    $("payPrev").addEventListener("click", () => { U.payOffset = (U.payOffset || 0) - 1; save(); withOdo($("payOne"), renderPay); });
    $("payNext").addEventListener("click", () => { U.payOffset = (U.payOffset || 0) + 1; save(); withOdo($("payOne"), renderPay); });
    $("payAnytime").addEventListener("focus", () => { $("payAnytime").dataset.prev = $("payAnytime").value; });
    $("payAnytime").addEventListener("input", () => { U.anytime[$("payAnytime").dataset.key] = Math.max(0, +$("payAnytime").value || 0); save(); renderPay(); });
    $("payAnytime").addEventListener("change", () => {
      const el = $("payAnytime"), v = +el.value || 0, net = +el.dataset.net || 0;
      if (v > net && !window.confirm(`${M(v)} is more than this paycheck's take-home of ${M(net)}, so your deposit would go below $0.00. Is this correct?`)) {
        el.value = el.dataset.prev || "";
        U.anytime[el.dataset.key] = +el.value || 0;
        save(); renderPay();
      }
      el.dataset.prev = el.value;
    });

    // calendar
    const calStep = (d) => { U.calMonth = T.dstr(T.addMonths(T.dnum(U.calMonth), d)); save(); renderCalendar(); };
    $("calPrev").addEventListener("click", () => { calStep(-1); monthIn($("calGrid"), -1); });
    $("calNext").addEventListener("click", () => { calStep(1); monthIn($("calGrid"), 1); });
    $("calGrid").addEventListener("click", (e) => { if (Date.now() - ($("calGrid")._noClick || 0) < 450) return; const c = e.target.closest("[data-dn]"); if (c) openSheet(+c.dataset.dn); });
    swipeMonths($("calGrid"), calStep);
    // Work | Personal, and the Personal calendar
    qsa(".cal-seg button").forEach((b) => b.addEventListener("click", () => { if (calView() === b.dataset.cview) return; U.calView = b.dataset.cview; save(); renderCalendar(); }));
    const pcalStep = (d) => { U.pcalMonth = T.dstr(T.addMonths(pcalMonthDn(), d)); U.pcalDay = null; save(); renderPersonal(); };
    $("pcalPrev").addEventListener("click", () => { pcalStep(-1); monthIn($("pcalGrid"), -1); });
    $("pcalNext").addEventListener("click", () => { pcalStep(1); monthIn($("pcalGrid"), 1); });
    swipeMonths($("pcalGrid"), pcalStep);
    $("pcalGrid").addEventListener("click", (e) => {
      if (Date.now() - ($("pcalGrid")._noClick || 0) < 450) return;
      const c = e.target.closest("[data-pday]"); if (!c) return;
      const dn = +c.dataset.pday, first = pcalMonthDn(), fp = T.parts(first), last = first + T.daysInMonth(fp.y, fp.m) - 1;
      U.pcalDay = T.dstr(dn);
      if (dn < first || dn > last) { const p = T.parts(dn); U.pcalMonth = T.dstr(T.fromYMD(p.y, p.m, 1)); save(); renderPersonal(); monthIn($("pcalGrid"), dn > last ? 1 : -1); return; }
      save(); renderPersonal();
    });
    $("pcalFilt").addEventListener("click", (e) => {
      if (e.target.closest("[data-subjects]")) { subjModal(); return; }
      const b = e.target.closest("[data-layer]"); if (!b) return;
      const k = b.dataset.layer, hide = (Array.isArray(U.pcalHide) ? U.pcalHide : []).filter((x) => x !== k);
      if (pcalOn(k)) hide.push(k);
      U.pcalHide = hide; save(); renderPersonal();
    });
    $("calPersonal").addEventListener("click", (e) => {
      const j = e.target.closest("[data-pjump]"); if (j) { pcalJump(+j.dataset.pjump, j.dataset.pscroll ? "day" : null); return; }
      if (e.target.closest("[data-pgo]")) { pcalJump(null); return; }
      const ad = e.target.closest("[data-padd]"); if (ad) { evEdit(null, pcalSel, ad.dataset.padd === "bday" ? "bday" : "event"); return; }
      const sv = e.target.closest("[data-psev]"); if (sv) { sevView(sv.dataset.psev); return; }
      const ev = e.target.closest("[data-pev]"); if (ev) { evEdit(ev.dataset.pev, +ev.dataset.pon, null, +ev.dataset.pon); return; }
      const ho = e.target.closest("[data-phol]"); if (ho) { holModal(ho.dataset.phol, +ho.dataset.pon); return; }
      const bl = e.target.closest("[data-pbill]"); if (bl) noteOpen("bill:" + bl.dataset.pbill);
    });
    $("typePick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setSheetType(b.dataset.type, false); });
    ["dStart", "dEnd", "dKind", "dMeal", "dEvent", "dNote"].forEach((id) => $(id).addEventListener("input", sheetSummary));
    $("dSave").addEventListener("click", saveSheet);
    $("dReset").addEventListener("click", () => { delete DAYS[T.dstr(sheet.dn)]; closeSheet(); changed(); toast("Reset to your schedule"); });
    $("sheetClose").addEventListener("click", closeSheet);
    $("sheetWrap").addEventListener("click", (e) => { if (e.target.id === "sheetWrap") closeSheet(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (msgOpen()) closeMessages(); else if (chatOpen()) closeChat(); else if (modal) { if (!modal.required) closeModal(); } else if (sheet) closeSheet(); } });
    // 12.15: search: the magnifier up top, or / (when you aren't typing) or Ctrl/⌘+K.
    $("searchBtn").addEventListener("click", () => openSearch());
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) { if (!modal || srch) { e.preventDefault(); openSearch(); } return; }
      if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !modal) { e.preventDefault(); openSearch(); }
    });

    // rules
    $("dChange").addEventListener("click", () => {
      U.rDate = T.dstr(sheet.dn); U.rStart = $("dStart").value || S.schedule.start;
      closeSheet(); save(); renderRules();
      $("changeCard").open = true; setTimeout(() => $("changeCard").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    });
    $("rDate").addEventListener("change", () => { U.rDate = $("rDate").value; save(); renderRules(); });
    $("rStart").addEventListener("change", () => { U.rStart = $("rStart").value; save(); renderRules(); });
    $("rKind").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { U.rKind = b.dataset.kind; save(); renderRules(); } });

    // ask
    $("askChips").addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) ask(b.dataset.ask); });
    // Turning UPT / Flexible / Standard on or off redoes Timely's last leave answer (and sets the leave planner too).
    $("chat").addEventListener("change", (e) => {
      const el = e.target.closest("[data-bank]");
      if (!el) return;
      const m = (U.chat || [])[U.chat.length - 1];
      if (!m || !m.banks) return;
      U.plan[el.dataset.bank] = el.checked;
      let r;
      try { r = window.TBAsk.answer(m.banks.q, { ...socialCtx(), S, DAYS, plan: U.plan, anytime: U.anytime || {}, today: today(), now: Date.now(), memo: JSON.parse(JSON.stringify(m.banks.memo)), simple: simpleOn() }); } catch (_) { r = null; }
      if (r && r.banks) { Object.assign(m, { html: r.html, actions: r.actions || [], chips: r.chips || [] }); if (r.memo) U.memo = r.memo; }
      const open = qs("#chat .msg.bot:last-of-type details.more, #chat .bot-row:last-child details.more");
      const wasOpen = open && open.open;
      save(); renderPlanInputs(); renderPlan(); renderChat();
      if (wasOpen) { const d = qs("#chat .bot-row:last-child details.more"); if (d) d.open = true; }
    });
    $("askForm").addEventListener("submit", (e) => { e.preventDefault(); const q = $("askInput").value; $("askInput").value = ""; ask(q); });
    $("clearChat").addEventListener("click", () => { U.chat = []; U.memo = {}; save(); renderChat(); askInputMode(); });
    // ⚙️ holds Tour, Copy chat and Clear chat.
    const gear = (open) => { $("gearMenu").classList.toggle("hidden", !open); $("timelyGear").setAttribute("aria-expanded", String(open)); };
    $("timelyGear").addEventListener("click", (e) => { e.stopPropagation(); gear($("gearMenu").classList.contains("hidden")); });
    $("gearMenu").addEventListener("click", () => gear(false));
    document.addEventListener("click", (e) => { if (!e.target.closest("#timelyLinks")) gear(false); });
    askInputMode();
    $("copyChat").addEventListener("click", copyChat);
    wireMessages();
    $("adminExit").addEventListener("click", () => adminExit());
    $("acctBody").addEventListener("click", (e) => {
      const id = e.target.id;
      if (id === "acctCopy") copyText(`My Timely ID: #${U.msgMe.id}${uname() ? ` (${uname()})` : ""}`, "ID copied.");
      else if (id === "acctUnameSave") saveUsername($("acctUname").value);
      else if (id === "acctCode") showCode();
      else if (id === "acctUseId") useIdModal(() => { acctDevs = null; renderAcctCard(); });
      else if (id === "acctSignOut") signOutHere();
      else if (id === "acctPkAdd") pkAdd().then((r) => { if (r.error) { if (!r.canceled) toast(r.error); return; } toast(`${bioLabel()} sign-in is on. 🔐`); renderAcctCard(); });
      else if (e.target.dataset && e.target.dataset.devoff) acctDevOff(e.target.dataset.devoff);
      else if (e.target.dataset && e.target.dataset.pkdel) acctPkDel(e.target.dataset.pkdel);
      else if (id === "acctCreate") welcome(() => { renderAcctCard(); if (!S.setupDone) wizard(0); });
    });
    $("acctBody").addEventListener("keydown", (e) => { if (e.target.id === "acctUname" && e.key === "Enter") { e.preventDefault(); saveUsername(e.target.value); } });
    wireAdminPanel();
    $("yearlyToggle").addEventListener("change", (e) => {
      S.yearlyCost = e.target.checked;
      changed(); renderBillsList();
      toast(S.yearlyCost ? "Your bills now show what they cost in a year." : "Yearly cost is off.");
    });
    // 12.18: Savings on or off, and Edit Bills at the bottom of the Bills tab.
    $("savingsToggle").addEventListener("change", (e) => { setSavings(e.target.checked); toast(e.target.checked ? "Savings is back on." : "Savings is off. Your jars are kept."); });
    $("billsEdit").addEventListener("click", editBillsModal);
    $("wholeToggle").addEventListener("change", (e) => { S.wholeDollars = e.target.checked; changed(); billsRedraw(); toast(S.wholeDollars ? "Bills now show whole dollars, like $120." : "Bills show the cents again."); });
    // 12.16: pay stub scan, off until it's turned on here.
    $("simpleToggle").addEventListener("change", async (e) => {
      const on = e.target.checked;
      e.target.disabled = true;
      if (!on && U.simpleTry && !U.simple) simpleTryEnd();
      else if (!(await simpleSet(on, "settings"))) e.target.checked = !on;
      e.target.disabled = false;
      setupSubs();
    });
    $("simpleDone").addEventListener("click", () => { showTab(simpleHome()); window.scrollTo(0, 0); });
    $("gearSettings").addEventListener("click", () => { closeChat(); goTo({ go: "setup" }); });
    $("stubScanToggle").addEventListener("change", (e) => {
      S.stubScan = e.target.checked;
      changed();
      toast(S.stubScan ? "Pay stub scan is on: tap Scan when you add a pay stub." : "Pay stub scan is off.");
      if (!S.stubScan) dropStubReader();
    });
    // Turned off on another device: free the space here too.
    setTimeout(() => { if (!S.stubScan && window.caches) caches.keys().then((ks) => { if (!S.stubScan && ks.some((k) => /^timely-ocr-/.test(k))) dropStubReader(); }).catch(() => null); }, 8000);
    $("notifToggle").addEventListener("change", async (e) => {
      if (e.target.checked) {
        S.notify = true; U.notifAskedAt = Date.now(); save();
        const m = askNotify(); // asks the phone right away (it has to happen during the tap)
        if (m) toast(m.replace(/<[^>]+>/g, "").replace(/ and say “notifications on” again\./, "."));
        [800, 2500, 6000].forEach((ms) => setTimeout(renderNotifCard, ms));
      } else {
        S.notify = false; save();
        await pushOff();
        toast("Notifications off.");
      }
      renderNotifCard();
    });
    wireNotifPrefs();
    $("notifTest").addEventListener("click", async () => {
      if (U.push && (await pushTest())) toast("Sent! It should pop up in a few seconds.");
      else { notify("Timely", "🔔 This is what a notification looks like."); toast("Sent a test notification."); }
    });
    $("headsUp").addEventListener("click", (e) => {
      const hu = e.target.closest("[data-hu]");
      if (hu) { huOpen = hu.dataset.hu === "open"; renderChat(); return; }
      const x = e.target.closest("[data-rmrem]");
      if (!x) return;
      S.reminders = (S.reminders || []).filter((r) => r.id !== x.dataset.rmrem);
      save(); renderChat(); toast("Reminder deleted.");
    });
    // Voice questions use the phone's built-in speech recognition, when the browser has it.
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      $("micBtn").classList.remove("hidden");
      let rec = null;
      $("micBtn").addEventListener("click", () => {
        if (rec) { rec.stop(); return; }
        rec = new SR();
        rec.lang = "en-US";
        rec.interimResults = false;
        rec.onresult = (ev) => { const said = ev.results[0][0].transcript; ask(said); };
        rec.onerror = () => toast("Couldn't hear that. Try again or type it.");
        rec.onend = () => { rec = null; $("micBtn").classList.remove("on"); };
        $("micBtn").classList.add("on");
        rec.start();
      });
    }
    $("chat").addEventListener("click", (e) => {
      if (chatTyping && e.target.closest(".msg-body") === chatTyping.body) { finishChatTyping(); return; }
      const a = e.target.closest("[data-ask]");
      if (a) { ask(a.dataset.ask); return; }
      // 12.17: Paid on a bill in Timely's answer. Tapped twice by accident, it's still paid once.
      const tp = e.target.closest("[data-tpaid]");
      if (tp) { if (tp.disabled) return; tp.disabled = true; tp.textContent = "Paid ✓"; tp.classList.add("done"); chatPaid(tp.dataset.tpaid, tp); return; }
      if (e.target.closest("[data-scode]")) { closeChat(); goTo({ go: "setup", open: "acctCard" }); setTimeout(showCode, 400); return; }
      const mr = e.target.closest("[data-smore]");
      if (mr) { const bx = mr.closest(".msg"); if (bx) bx.classList.add("s-open"); mr.remove(); return; }
      const u = e.target.closest("[data-undo]");
      if (u) { if (undo(u.dataset.undo)) toast("Change undone"); save(); renderChat(); return; }
      const g = e.target.closest("[data-go]");
      if (g) {
        const [i, j] = g.dataset.go.split(":").map(Number);
        const m = (U.chat || [])[i];
        goTo(m && m.actions && m.actions[j]);
      }
    });

    // balances at the top and the modal
    qsa("[data-bal]").forEach((b) => b.addEventListener("click", () => editBalances(b.dataset.bal)));
    $("modalBtns").addEventListener("click", (e) => {
      const b = e.target.closest("[data-mb]");
      if (!b || !modal || !modal.buttons[+b.dataset.mb]) return;
      // A button that talks to the server (returns a promise) can't be tapped again until it's done,
      // so a double tap doesn't share a bill (or send anything) twice.
      if (modal.busy) return;
      const m = modal, btns = qsa("#modalBtns button"), out = m.buttons[+b.dataset.mb].act();
      if (out && typeof out.then === "function") {
        m.busy = true;
        // Only this window's buttons (the action may already have opened another window).
        if (modal === m) btns.forEach((x) => { x.disabled = true; });
        const done = () => { m.busy = false; if (modal === m) btns.forEach((x) => { x.disabled = false; }); };
        out.then(done, done);
      }
    });
    $("modalClose").addEventListener("click", () => { if (modal && !modal.required) closeModal(); });
    $("modalWrap").addEventListener("click", (e) => { if (e.target.id === "modalWrap" && modal && !modal.required) closeModal(); });
    $("startSetup").addEventListener("click", () => wizard(0));

    // setup
    $("finishSetup").addEventListener("click", () => { S.setupDone = true; changed(); showTab("plan"); toast("Setup saved"); });

    // backup
    $("exportBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ app: "Timely", version: 7, exported: new Date().toISOString(), settings: S, days: DAYS }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `timely-backup-${T.dstr(today())}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });
    $("importFile").addEventListener("change", () => {
      const f = $("importFile").files[0];
      if (!f) return;
      f.text().then((txt) => {
        const data = JSON.parse(txt);
        if (!data || !data.settings || typeof data.settings !== "object") throw new Error("not a backup");
        const at = new Date(data.exported || ""), when = isNaN(at) ? "" : ` from ${T.fmtDate(T.todayNum(at), { year: true })}`;
        if (S.setupDone && !window.confirm(`Replace everything${acctWide()} with this backup${when}?`)) return;
        S = T.withDefaults(data.settings); histShadow = null;
        DAYS = data.days || {};
        U.plan = planDefaults();
        changed();
        toast("Backup restored");
      }).catch(() => toast("That file isn't a Timely backup"));
      $("importFile").value = "";
    });
    $("copyCode").addEventListener("click", () => { copyCode(); });
    // 12.09: Backup lives in Settings; make the data code ahead of time when the section opens (iPhone copies only right after a tap).
    $("setBackup").addEventListener("toggle", () => { if ($("setBackup").open) { refreshCode(); backupNote(); } });
    $("pasteCode").addEventListener("click", async () => {
      $("codeErr").classList.add("hidden");
      try { if (await pasteCode($("codeIn").value)) { $("codeIn").value = ""; $("codeOut").classList.add("hidden"); refreshAll(); refreshCode(); } }
      catch (err) { $("codeErr").textContent = err.message; $("codeErr").classList.remove("hidden"); }
    });
    $("resetBtn").addEventListener("click", () => {
      // Signed in: the device signs out first, so it doesn't keep one of the account's 2 device spots.
      if (U.msgMe && U.msgMe.id) { signOutHere(true); return; }
      if (!window.confirm("Erase everything on this device, including the access code? You'll start fresh. Export a backup first if you want to keep your data.")) return;
      wipeDevice(true);
    });

    $("themeBtn").addEventListener("click", () => {
      if ($("themeBtn").classList.contains("pic-btn")) { showTab("more", "setup"); const c = $("lookCard"); if (c) { c.open = true; renderLookCard(); setTimeout(() => c.scrollIntoView({ behavior: noFx() ? "auto" : "smooth", block: "start" }), 60); } return; }
      setLook({ theme: toneNow() === "light" ? L.darkAs || "dark" : "light" }); if ($("lookCard") && $("lookCard").open) renderLookCard();
    });
  }

  /* ---------- start ---------- */
  // One-time wipe: when RESET_ID changes, every device erases its saved TimeBank data on its next visit.
  const RESET_ID = "2026-12-15b";
  try {
    if (localStorage.getItem("timebank-reset") !== RESET_ID) {
      Object.keys(localStorage).filter((k) => /^(timebank-|time-calculator-)/.test(k)).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem("timebank-reset", RESET_ID);
    }
  } catch (_) { /* storage blocked */ }
  load();
  lookStart();
  fillIcons();
  // Notes still being edited when the app last closed: that editing is over.
  if (U.noteBase) {
    Object.keys(U.noteBase).forEach((id) => { const b = (S.bills || []).find((x) => x.id === id); if (b) T.noteCommit(b, U.noteBase[id], Date.now()); });
    delete U.noteBase; write(KEY_S, S); write(KEY_U, U);
  }
  histTrack(true); // what the bills look like now; changes from here on are written in their history
  bindSettings();
  wireLists();
  wire();
  wireBills();
  wireFab();
  wireScroll();
  fixPinnedBars();
  wireToday();
  wireInsights();
  wireGoals();
  wirePayChart();
  wireLookCard();
  wireTabsCard();
  wireIdle();
  wireFun();
  pullToClose(qs("#sheetWrap .sheet"), ".sheet-head, .sheet-grab", () => closeSheet());
  pullToClose(qs("#modalWrap .sheet"), ".sheet-head, .sheet-grab", () => closeModal(), () => !!modal && !modal.required);
  pullToClose(qs("#chatPop .chat-panel"), ".chat-top, .sheet-grab", () => closeChat());
  // Vibration on every tap (Appearance → Vibration → Every tap; Android only).
  document.addEventListener("click", (e) => { if (L.haptic === "taps" && e.target.closest && e.target.closest("button, [role='button'], a, summary, label, select")) buzz(6); }, true);
  wireBotCard();
  pullRefresh();
  renderSetupValues();
  renderLists();
  changed();
  if (U.sub === "ask") U.sub = "rules";
  showTab(simpleOn() ? simpleHome() : "today"); // the site always opens on Today (Simple mode: on Time, or Bills if that's its only tab)
  if (U.simpleTry) simpleTryTick();
  if (U.migrated) { toast("Brought over your balances and shift from the previous version"); delete U.migrated; save(); }
  booting = false;
  notesDue(); notesPaint();
  setTimeout(badgeCheck, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { notesDue(); notesPaint(); } });
  /* A number box showing 0 empties when tapped, so typing replaces the 0. Left empty, it shows 0 again. */
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    const ne = el && el.closest && el.closest(".be-notes");
    if (ne) ne.classList.add("ed-on");
    if (el instanceof HTMLInputElement && el.type === "number" && el.value !== "" && +el.value === 0) { el.value = ""; el.__zeroed = true; }
  });
  document.addEventListener("focusout", (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.__zeroed) { el.__zeroed = false; if (el.value === "") el.value = "0"; }
  });

  accessGate(() => startAccount(() => { if (simpleOn()) simpleStart(); else if (!S.setupDone) wizard(0); else checkRequired(); }));

  // Updates. A Home Screen app comes back where it was instead of starting over, so it checks for a new version
  // each time you come back to it, and every half hour while it's open. When one is ready it reloads by itself
  // the next time you come back (unless you're in the middle of something), or you can tap Refresh right away.
  // Everything is already saved on the phone, and anything not sent to the server yet goes up after the reload.
  const appVersion = (() => { const el = document.querySelector('script[src*="app.js"]'); const m = el && el.src.match(/v=([\d.]+)/); return m ? m[1] : ""; })();
  if ($("appVer")) $("appVer").textContent = appVersion ? `Version ${appVersion}` : "";
  let swReg = null, updateReady = false, leftAt = 0;
  const busy = () => !$("modalWrap").classList.contains("hidden") || billOpen != null || document.body.classList.contains("wizard-mode") ||
    (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
  function reloadApp() { try { write(KEY_S, S); write(KEY_D, DAYS); write(KEY_U, U); } catch (_) { /* already saved */ } location.reload(); }
  function showUpdate() {
    if (updateReady) return;
    updateReady = true;
    $("updateBar").classList.remove("hidden");
  }
  async function checkUpdate() {
    if (!swReg) return false;
    try { await swReg.update(); } catch (_) { return false; }
    return !!(swReg.installing || swReg.waiting) || updateReady;
  }
  $("updateNow").addEventListener("click", reloadApp);
  $("updateLater").addEventListener("click", () => $("updateBar").classList.add("hidden"));
  if ($("reportBtn")) $("reportBtn").addEventListener("click", reportProblem);
  if ($("reloadApp")) $("reloadApp").addEventListener("click", async () => {
    $("reloadApp").disabled = true; $("reloadApp").textContent = "Checking…";
    await Promise.race([checkUpdate(), new Promise((r) => setTimeout(r, 4000))]);
    reloadApp();
  });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then((reg) => {
        swReg = reg;
        reg.addEventListener("updatefound", () => {
          const w = reg.installing;
          if (w) w.addEventListener("statechange", () => { if ((w.state === "installed" || w.state === "activated") && navigator.serviceWorker.controller) showUpdate(); });
        });
        setInterval(() => { if (!document.hidden) checkUpdate(); }, 30 * 60 * 1000);
      }).catch(() => { /* offline support unavailable */ });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { leftAt = Date.now(); return; }
      // Back in the app: reload now if a new version was already waiting, otherwise look for one.
      if (updateReady && !busy() && Date.now() - leftAt > 5000) { reloadApp(); return; }
      checkUpdate();
    });
  }
})();
