// OCT app page: finds the OCT laptop's current address, marks the visitor's own app, and shares this page.
(() => {
  "use strict";
  const PAGE = "https://atukr1402.github.io/oct/";
  // The OCT laptop writes its current public address into this note whenever it changes.
  const NOTE_ID = "6e69f9050c64ff6fc7018a1fe405d1da";
  const NOTE_RAW = `https://gist.githubusercontent.com/atukr1402/${NOTE_ID}/raw/oct-server.txt`;
  const NOTE_API = `https://api.github.com/gists/${NOTE_ID}`;
  const SHARE_TEXT = "Install the OCT app (egocentric workers: register, messages, payments).\n" +
    "OCT ऐप इंस्टॉल करें (रजिस्ट्रेशन, मैनेजर से बात, पेमेंट)।\n" + PAGE;
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;

  // dark / light
  $("#theme").addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("oct-theme", root.dataset.theme); } catch (e) { /* private mode */ }
  });

  // the visitor's own system
  const ua = navigator.userAgent;
  const device = /Android/i.test(ua) ? "android"
    : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios"
    : /Windows/.test(ua) ? "windows" : /Macintosh/.test(ua) ? "mac" : /Linux|X11|CrOS/.test(ua) ? "linux" : "";
  document.body.dataset.device = device;
  if (device === "android") $("#android").classList.add("mine");
  const mineKind = { windows: "windows", linux: "linux-deb", mac: "mac-arm" }[device];
  if (mineKind) {
    $("#computer").classList.add("mine");
    document.querySelector(`.dl-row[data-kind="${mineKind}"]`)?.classList.add("mine");
  }

  // version and sizes of what is uploaded; a computer app not uploaded yet says so
  const mb = (n) => (n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.round(n / 1024)} KB`);
  fetch("release.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((rel) => {
    if (!rel) return;
    $("#ver").textContent = `version ${rel.version}`;
    if (rel.android) $("#apk-info").textContent = `Version ${rel.version} · ${mb(rel.android.size)}`;
    document.querySelectorAll(".dl-row").forEach((row) => {
      const f = (rel.desktop || {})[row.dataset.kind];
      const label = row.querySelector("[data-size]");
      if (f) { label.textContent = `${f.file} · ${mb(f.size)}`; return; }
      row.classList.add("soon");
      label.classList.remove("mono");
      label.textContent = "Coming soon · जल्द आ रहा है";
      row.querySelector(".btn").setAttribute("aria-disabled", "true");
    });
  }).catch(() => {});

  // the OCT laptop: read its current address from the note, check that it answers, then enable "Open OCT"
  const live = $("#live");
  const clean = (u) => {
    const s = String(u || "").trim().split(/\s+/)[0].replace(/\/+$/, "");
    return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s) ? s : "";
  };
  const answers = (base) => new Promise((done) => {
    const img = new Image();
    const t = setTimeout(() => { img.src = ""; done(false); }, 10000);
    img.onload = () => { clearTimeout(t); done(true); };
    img.onerror = () => { clearTimeout(t); done(false); };
    img.src = `${base}/static/img/icon-192.png?t=${Date.now()}`;
  });
  const fromRaw = () => fetch(`${NOTE_RAW}?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.text() : ""));
  const fromApi = () => fetch(NOTE_API, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {}))
    .then((j) => ((j.files || {})["oct-server.txt"] || {}).content || "");
  function show(state, base) {
    live.dataset.state = state;
    document.querySelectorAll("[data-open]").forEach((a) => {
      if (base) { a.href = base + a.dataset.open; a.removeAttribute("aria-disabled"); }
      else { a.href = "#live"; a.setAttribute("aria-disabled", "true"); }
    });
  }
  async function find() {
    show("looking");
    const tried = new Set();
    for (const read of [fromRaw, fromApi]) {
      let base = "";
      try { base = clean(await read()); } catch (e) { /* try the next way */ }
      if (!base || tried.has(base)) continue;
      tried.add(base);
      if (await answers(base)) { show("online", base); return; }
    }
    show("offline");
  }
  $("#retry").addEventListener("click", find);
  find();

  // share this page
  $("#wa").href = "https://wa.me/?text=" + encodeURIComponent(SHARE_TEXT);
  const shareBtn = $("#share-btn");
  if (navigator.share) {
    shareBtn.hidden = false;
    shareBtn.addEventListener("click", () => navigator.share({ title: "OCT app", text: SHARE_TEXT.replace(PAGE, "").trim(), url: PAGE }).catch(() => {}));
  }
  const label = $("#copy-label");
  $("#copy").addEventListener("click", async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(PAGE); ok = true; } catch (e) {
      const input = $("#link"); input.select();
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    }
    label.textContent = ok ? "Copied · कॉपी हो गया" : "Select the link below and copy it";
    setTimeout(() => { label.textContent = "Copy link"; }, 2500);
  });
  $("#link").addEventListener("focus", (e) => e.target.select());
})();
