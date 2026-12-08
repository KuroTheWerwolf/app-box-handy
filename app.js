// App-Box als Web-App (iPhone, Android, Browser) im Design-System der App-Box.
// Liest dieselbe Datenbank wie die App-Box am PC und prüft genauso: die Vertrauensliste mit dem Wurzelschlüssel,
// jede App und jedes Replay mit der Unterschrift des Hochladers. Hier wird nie ein Schlüssel gesetzt
// (kein setze_schluessel), sonst würde der Schlüssel des PCs ersetzt. Hochladen geht nur am PC.
"use strict";
(() => {
  const C = window.APPBOX;
  const STUFEN = ["Auto", "Easy", "Normal", "Hard", "Harder", "Insane", "Easy Demon", "Medium Demon", "Hard Demon", "Insane Demon", "Extreme Demon"];
  const BILDER = ["auto", "easy", "normal", "hard", "harder", "insane", "easy_demon", "medium_demon", "hard_demon", "insane_demon", "extreme_demon"];
  const DIFF = ["auto", "easy", "normal", "hard", "harder", "insane", "easy-demon", "medium-demon", "hard-demon", "insane-demon", "extreme-demon"];
  const EXTRAS = [["op", "ohne Practice"], ["240", "240 FPS"], ["360", "360 FPS"], ["coins", "mit Coins"]];
  const KATEGORIEN = [["spiele", "Spiele"], ["werkzeug", "Werkzeug"], ["gd", "Geometry Dash"], ["sonst", "Sonstiges"]];
  const ROLLEN = { owner: ["Besitzer", "owner"], admin: ["Admin", "admin"], member: ["Mitglied", ""] };
  const STATUS = { offen: ["Offen", "open"], arbeit: ["In Arbeit", "progress"], erledigt: ["Erfüllt", "done"] };

  const s = {
    ansicht: "start", route: ["start"], ich: null, profile: [], werte: new Map(), apps: [], appBox: null, replays: [], wuensche: [],
    favoriten: new Set(), codes: null, geladen: 0, laedt: false, sheet: null, installiert: false,
    rSuche: "", rFilter: new Set(), rSort: "neu", wStatus: "offen", wArt: "replay", pTab: "replays", frage: null
  };
  let access = null, refresh = speicher("ab_refresh"), erneuerung = null, installEreignis = null;

  // ---------- Kleinigkeiten ----------

  function speicher(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  function el(tag, attrs, ...kinder) {
    const e = document.createElement(tag);
    if (attrs) for (const [n, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (n === "class") e.className = v;
      else if (n.startsWith("on")) e.addEventListener(n.slice(2), v);
      else if (n === "style") Object.assign(e.style, v);
      else if (n === "value") e.value = v;
      else e.setAttribute(n, v === true ? "" : v);
    }
    for (const k of kinder.flat(Infinity)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
    return e;
  }

  const PFADE = {
    home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z",
    film: "M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4",
    star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
    up: "M12 19V6M6 12l6-6 6 6",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2 1-1 3-2.2-.2-1.3 1.3.2 2.2-3 1-1-2h-1.4l-1 2-3-1 .2-2.2-1.3-1.3L4 16l-1-3 2-1v-1.4l-2-1 1-3 2.2.2 1.3-1.3L7.3 3.3l3-1 1 2h1.4l1-2 3 1-.2 2.2 1.3 1.3L20 6.6l1 3-2 1z",
    download: "M12 4v11M7 10l5 5 5-5M5 20h14",
    upload: "M12 20V9M7 14l5-5 5 5M5 4h14",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
    check: "M5 12.5l4.5 4.5L19 7.5",
    shield: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4",
    plus: "M12 5v14M5 12h14",
    trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8M10 17h4",
    logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
    refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
    pc: "M3 5h18v11H3zM8 20h8M12 16v4",
    x: "M6 6l12 12M18 6L6 18",
    users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 20a6 6 0 0 0-4-5.6",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    alert: "M12 4l9 16H3zM12 10v4M12 17h.01",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    phone: "M7 3h10v18H7zM11 18h2"
  };
  function sym(n, gross) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
    if (gross) { svg.setAttribute("width", gross); svg.setAttribute("height", gross); }
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", PFADE[n] || "");
    svg.append(p);
    return svg;
  }

  class Meldung extends Error {}

  function toast(text, detail, fehler) {
    let ort = document.querySelector(".toast-ort");
    if (!ort) { ort = el("div", { class: "toast-ort", "aria-live": "polite" }); document.body.append(ort); }
    const t = el("div", { class: "ab-toast" + (fehler ? " fehler" : ""), role: "status" }, sym(fehler ? "alert" : "check"),
      el("div", null, el("b", null, text), detail ? el("div", { class: "ab-muted", style: { fontSize: "13px" } }, detail) : null));
    ort.replaceChildren(t);
    clearTimeout(toast.uhr);
    toast.uhr = setTimeout(() => t.remove(), 3500);
  }

  function wann(d) {
    if (!d || isNaN(d)) return "";
    const sek = (Date.now() - d.getTime()) / 1000;
    if (sek < 3600) return "vor " + Math.max(1, Math.round(sek / 60)) + " Min.";
    if (sek < 86400) return "vor " + Math.round(sek / 3600) + " Std.";
    if (sek < 172800) return "gestern";
    if (sek < 604800) return "vor " + Math.round(sek / 86400) + " Tagen";
    return d.toLocaleDateString("de-DE");
  }
  const zahl = n => Number(n || 0).toLocaleString("de-DE");
  const stamm = n => n.replace(/\.gdr2?$/i, "");
  const profil = id => s.profile.find(p => p.id === id);
  const nameVon = id => { const p = profil(id); return p ? (p.name || p.username) : "jemandem"; };

  function diff(stufe, klein) {
    if (!(stufe >= 0 && stufe < BILDER.length)) return el("div", { class: "ab-diff" + (klein ? " ab-diff--sm" : ""), style: { border: "1px solid var(--line)" }, "aria-hidden": "true" });
    const d = el("div", { class: "ab-diff" + (klein ? " ab-diff--sm" : "") }, el("img", { src: "stufen/" + BILDER[stufe] + ".png", alt: STUFEN[stufe] }));
    d.style.setProperty("--d", "var(--diff-" + DIFF[stufe] + ")");
    return d;
  }

  function avatar(p, gross) {
    const a = el("div", { class: "ab-avatar" + (gross ? " ab-avatar--lg" : "") });
    if (p && p.bild && /^[A-Za-z0-9+/=]+$/.test(p.bild)) a.append(el("img", { src: "data:image/png;base64," + p.bild, alt: "" }));
    else a.append(((p && (p.name || p.username)) || "?").slice(0, 1).toUpperCase());
    return a;
  }

  function badge(text, art, kind) { return el("span", { class: "ab-badge" + (art ? " ab-badge--" + art : "") }, kind || null, text); }

  // ---------- Server ----------

  function fehlerText(status, t) {
    let m = "";
    try { const d = JSON.parse(t); m = [d.msg, d.message, d.error_description, d.error_code, d.error].filter(Boolean).join(" "); } catch (e) { m = t || ""; }
    if (/Invalid login/i.test(m)) return "Benutzername oder Passwort stimmt nicht.";
    if (/already registered|user_already_exists/.test(m)) return "Der Benutzername ist schon vergeben.";
    if (/weak_password|Password should/.test(m)) return "Das Passwort ist zu schwach. Nimm mindestens 8 Zeichen.";
    if (/row-level security|RECHTE/.test(m) || status === 403) return "Dafür hast du keine Rechte.";
    if (/WUNSCH_ZUVIEL/.test(m)) return "Du hast schon 20 offene Wünsche. Warte, bis welche erfüllt sind, oder lösch einen.";
    if (/WUNSCH_GIBTS/.test(m)) return "Zu diesem Level gibt es schon einen offenen Wunsch.";
    if (/Database error saving new user/.test(m)) return "Der Einladungscode stimmt nicht oder der Name ist vergeben.";
    if (status === 429) return "Zu viele Versuche. Warte ein paar Minuten.";
    if (status === 401) return "Du bist nicht mehr angemeldet.";
    return "Der Server meldet einen Fehler (" + status + ")." + (m ? " " + m : "");
  }

  async function rest(method, pfad, body, auth = true, prefer) {
    for (let versuch = 0; ; versuch++) {
      const benutzt = access;
      const h = { apikey: C.key };
      if (auth) h.Authorization = "Bearer " + benutzt;
      if (body !== undefined) h["Content-Type"] = "application/json";
      if (prefer) h.Prefer = prefer;
      let r;
      try { r = await fetch(C.url + pfad, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); }
      catch (e) { throw new Meldung("Keine Verbindung. Prüf dein Internet und versuch es nochmal."); }
      const t = await r.text();
      if (r.ok) return t ? JSON.parse(t) : null;
      if (r.status !== 401 || !auth || versuch > 0) throw new Meldung(fehlerText(r.status, t));
      await erneuern(benutzt);
    }
  }

  function sitzung(d, merken) {
    if (!d || !d.access_token || !d.refresh_token) throw new Meldung("Die Anmeldung wurde nicht bestätigt.");
    access = d.access_token; refresh = d.refresh_token;
    if (merken !== false && speicher("ab_merken") !== "nein") speicher("ab_refresh", refresh);
    else speicher("ab_refresh", null); // „Angemeldet bleiben“ aus: nichts auf dem Gerät lassen
  }

  async function erneuern(alt) {
    if (erneuerung) return erneuerung;
    if (alt && access !== alt) return;
    erneuerung = (async () => {
      try { sitzung(await rest("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: refresh }, false)); }
      catch (e) { if (!(e instanceof Meldung) || !/Verbindung/.test(e.message)) { speicher("ab_refresh", null); refresh = null; } throw e; }
      finally { erneuerung = null; }
    })();
    return erneuerung;
  }

  function uid() {
    const b = access.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(b.padEnd(Math.ceil(b.length / 4) * 4, "="))))).sub;
  }
  const mail = n => n.trim().toLowerCase() + "@" + C.domain;
  const nameOk = n => /^[A-Za-z0-9_]{3,20}$/.test(n.trim());

  // ---------- Unterschriften (RSA-3072, SHA-256, PKCS#1 v1.5 – wie Schluessel.Pruefen in der App-Box) ----------

  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const b64url = u => { let x = ""; for (const c of u) x += String.fromCharCode(c); return btoa(x).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const schluessel = new Map();

  function rsaSchluessel(pub) {
    if (!schluessel.has(pub)) schluessel.set(pub, (async () => {
      const b = b64(pub), d = new DataView(b.buffer);
      if (b.length < 24 || d.getUint32(0, true) !== 0x31415352) return null; // „RSA1“: öffentlicher Schlüssel von Windows (BCRYPT_RSAKEY_BLOB)
      const bits = d.getUint32(4, true), ce = d.getUint32(8, true), cm = d.getUint32(12, true);
      if (bits < 3072 || b.length < 24 + ce + cm) return null;
      return crypto.subtle.importKey("jwk", { kty: "RSA", e: b64url(b.slice(24, 24 + ce)), n: b64url(b.slice(24 + ce, 24 + ce + cm)), alg: "RS256", ext: true },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    })().catch(() => null));
    return schluessel.get(pub);
  }

  async function pruefen(pub, text, sig) {
    try {
      const k = await rsaSchluessel(pub);
      return !!k && await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, b64(sig), new TextEncoder().encode(text));
    } catch (e) { return false; }
  }

  async function sha256(bytes) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return [...h].map(x => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  }

  // ---------- Laden ----------

  async function vertrauen(zeilen) {
    if (!zeilen.length) throw new Meldung("Der Server hat keine Vertrauensliste geliefert.");
    const { doc, sig } = zeilen[0];
    if (!await pruefen(C.wurzel, doc, sig)) throw new Meldung("Die Vertrauensliste ist nicht echt.");
    const d = JSON.parse(doc);
    if (d.art !== "vertrauen") throw new Meldung("Die Vertrauensliste ist ungültig.");
    const zuletzt = parseInt(speicher("ab_vertrauen") || "0", 10);
    if (d.version < zuletzt) throw new Meldung("Der Server hat eine veraltete Vertrauensliste geliefert.");
    speicher("ab_vertrauen", String(d.version));
    return d;
  }

  // Mods, deren Datei auch Android und iPhone enthält (am 05.12.2026 in den Release-Dateien nachgesehen).
  // Eine neue Handy-Mod hier eintragen, sonst bekommt sie am Handy keinen Download.
  const HANDY_MODS = ["kuro.appbox-gd", "kuro.werwolfs-replay"];

  // Mods für mehrere GD-Versionen (ab App-Box 1.19): jede Datei ist ein eigener, unterschriebener Eintrag („Name · GD 2.2081“),
  // hier eine Zeile. Am Handy sieht die Seite das GD nicht, darum wählt man die Geode-Version (die ist leichter zu finden).
  const GD_STANDARD = "2.2091";
  const GEODE = { "2.2091": 6, "2.2081": 5, "2.2074": 4 };
  const grundname = n => n.replace(/\s*·\s*GD\s*\d+\.\d+$/, "").trim();
  const gdNeuerZuerst = (x, y) => { const a = x.gd.split(".").map(Number), b = y.gd.split(".").map(Number); return (b[0] - a[0]) || (b[1] - a[1]); };
  const gdName = gd => GEODE[gd] ? "Geode " + GEODE[gd] : "GD " + gd;
  function zusammenfassen(apps) {
    const gruppen = new Map(), aus = [];
    for (const a of apps) {
      if (!a.mod) { aus.push(a); continue; }
      const k = a.owner + "|" + a.modId;
      let g = gruppen.get(k);
      if (!g) { g = []; gruppen.set(k, g); aus.push(g); }
      g.push(a);
    }
    return aus.map(x => {
      if (!Array.isArray(x)) return x;
      x.sort(gdNeuerZuerst);
      return { ...x[0], name: grundname(x[0].name), varianten: x };
    });
  }
  // Gewählte Variante: die zur gemerkten Geode-Version, sonst die neueste
  function gdWahl(a) {
    if (!a.varianten) return a;
    const g = Number(speicher("ab_geode")) || 0;
    return a.varianten.find(v => GEODE[v.gd] === g) || a.varianten[0];
  }

  async function appLesen(z, v) {
    let m;
    try { m = JSON.parse(z.manifest); } catch (e) { return null; }
    const e = (v.liste || []).find(x => x.id === z.owner);
    if (!e || !await pruefen(e.pub, z.manifest, z.sig)) return null;
    if (m.art !== "app" || m.id !== z.id || m.von !== z.owner || !z.id.startsWith(z.owner + "/")) return null;
    if (!m.name || m.name.length > 30 || !/^\d{1,6}(\.\d{1,6}){0,3}$/.test(m.version || "")) return null;
    if (!/^[0-9A-F]{64}$/.test(m.sha256 || "") || !(m.groesse > 0) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.(exe|msi|geode|apk)$/i.test(m.datei || "")) return null;
    const mod = /\.geode$/i.test(m.datei);
    if (mod !== !!m.mod) return null;
    const gd = m.gd === undefined ? GD_STANDARD : String(m.gd);
    if (m.gd !== undefined && (!mod || !/^\d{1,2}\.\d{1,6}$/.test(gd))) return null;
    // Android-Apps (APK, ab App-Box 1.18) gibt es nur hier am Handy
    const android = /\.apk$/i.test(m.datei);
    // Download-Adresse nur, wenn sie genau wie in der PC-App-Box aussieht (GitHub-Release)
    const url = /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/releases\/download\/[^\/?#]+\/[^\/?#]+$/.test(m.url || "") ? m.url : "";
    return { id: z.id, owner: z.owner, name: m.name, version: m.version, neu: m.neu || "", datum: m.datum || "", icon: m.icon || "", farbe: m.farbe | 0, mod, android, uploader: e.name,
      url, datei: m.datei, groesse: m.groesse, sha: m.sha256, handy: android || (mod && HANDY_MODS.includes(m.mod)), modId: mod ? m.mod : "", gd };
  }

  async function replayLesen(z, v) {
    const e = (v.liste || []).find(x => x.id === z.owner);
    if (!e || !/^[0-9A-F]{64}$/.test(z.sha || "") || !(z.groesse >= 1) || !/\.gdr2?$/i.test(z.name || "")) return null;
    if (!await pruefen(e.pub, "replay\n" + z.owner + "\n" + z.name + "\n" + z.sha + "\n" + z.groesse, z.sig)) return null;
    const st = z.stufe >= 0 && z.stufe < STUFEN.length ? z.stufe : 0;
    return { id: z.id, owner: z.owner, name: z.name, sha: z.sha, groesse: z.groesse, stufe: st, level: z.level_id || 0, datum: new Date(z.created_at),
      uploader: e.name, fps: z.fps || 0, creator: z.creator || "", downloads: z.downloads || 0 };
  }

  // Liest erst mit den neuen Spalten; fehlen sie (ältere Datenbank), ohne sie
  async function mitRueckfall(pfadNeu, pfadAlt) {
    try { return await rest("GET", pfadNeu); }
    catch (e) { if (!/does not exist|column|schema cache/.test(e.message)) throw e; return rest("GET", pfadAlt); }
  }

  async function laden() {
    const pj = await mitRueckfall("/rest/v1/profiles?select=id,username,name,role,farbe,bild,created_at&order=created_at", "/rest/v1/profiles?select=id,username,name,role&order=created_at");
    const [tj, aj] = await Promise.all([rest("GET", "/rest/v1/trust?select=version,doc,sig"), rest("GET", "/rest/v1/apps?select=id,owner,manifest,sig&order=updated_at.desc")]);
    if (!pj.find(p => p.id === uid())) throw new Meldung("Dein Konto wurde entfernt.");
    const v = await vertrauen(tj);

    const rz = [];
    for (let von = 0; ; von += 500) {
      const t = await mitRueckfall("/rest/v1/replays?select=id,owner,name,stufe,sha,groesse,sig,created_at,level_id,fps,creator,downloads&order=created_at.desc&limit=500&offset=" + von,
        "/rest/v1/replays?select=id,owner,name,stufe,sha,groesse,sig,created_at,level_id&order=created_at.desc&limit=500&offset=" + von);
      rz.push(...t);
      if (t.length < 500) break;
    }
    let wz = [], sz = [], fz = [], werte = [];
    const optional = async (f) => { try { return await f(); } catch (e) { if (!/does not exist|schema cache|function/.test(e.message)) throw e; return []; } };
    [wz, sz, fz, werte] = await Promise.all([
      optional(() => rest("GET", "/rest/v1/wuensche?select=id,owner,art,titel,notiz,level_id,stufe,extras,status,erfuellt_von,erledigt_at,created_at&order=created_at.desc&limit=2000")),
      optional(() => rest("GET", "/rest/v1/wunsch_stimmen?select=wunsch,wer&limit=50000")),
      optional(() => rest("GET", "/rest/v1/favoriten?select=replay")),
      optional(() => rest("POST", "/rest/v1/rpc/profil_werte", {}))]);

    const apps = (await Promise.all(aj.map(z => appLesen(z, v)))).filter(Boolean);
    const box = v.appbox && v.appbox.id;
    const wuensche = wz.filter(w => w.art === "replay" || w.art === "app").map(w => ({
      id: w.id, owner: w.owner, art: w.art, titel: w.titel, notiz: w.notiz || "", level: w.level_id || 0, stufe: w.stufe == null ? -1 : w.stufe,
      extras: w.extras || "", status: STATUS[w.status] ? w.status : "offen", erfuelltVon: w.erfuellt_von || "", datum: new Date(w.created_at),
      erledigt: w.erledigt_at ? new Date(w.erledigt_at) : null, stimmen: new Set()
    }));
    const nach = new Map(wuensche.map(w => [w.id, w]));
    for (const x of sz) { const w = nach.get(x.wunsch); if (w) w.stimmen.add(x.wer); }

    s.profile = pj.map(p => ({ id: p.id, username: p.username, name: p.name, role: p.role, farbe: p.farbe == null ? -1 : p.farbe, bild: p.bild || "", seit: p.created_at ? new Date(p.created_at) : null }));
    s.ich = s.profile.find(p => p.id === uid());
    s.appBox = box ? apps.find(a => a.id === box) || null : null;
    s.apps = zusammenfassen(apps.filter(a => a.id !== box));
    s.replays = (await Promise.all(rz.map(z => replayLesen(z, v)))).filter(Boolean);
    s.wuensche = wuensche;
    s.favoriten = new Set(fz.map(f => f.replay));
    s.werte = new Map(werte.map(w => [w.id, w]));
    s.geladen = Date.now();
  }

  // ---------- Ablauf ----------

  async function start() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    window.addEventListener("hashchange", () => { s.route = route(); s.sheet = null; window.scrollTo(0, 0); zeichnen(true); });
    window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEreignis = e; if (s.ansicht === "app") zeichnen(); });
    window.addEventListener("appinstalled", () => { installEreignis = null; s.installiert = true; s.sheet = null; zeichnen(); toast("App-Box ist jetzt auf deinem Startbildschirm."); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && s.ansicht === "app" && Date.now() - s.geladen > 120000) neuLaden(true);
    });
    s.route = route();
    if (refresh) {
      s.ansicht = "app"; s.laedt = true; zeichnen();
      try { await erneuern(null); await laden(); }
      catch (e) { s.ansicht = refresh ? "fehler" : "anmelden"; s.fehlerText = e.message; }
      s.laedt = false;
    } else s.ansicht = "anmelden";
    zeichnen(true);
  }

  function route() {
    const h = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    return ["start", "replays", "wuensche", "profil", "einstellungen"].includes(h[0]) ? h : ["start"];
  }
  const gehe = (...teile) => { location.hash = "#/" + teile.join("/"); };

  async function neuLaden(still) {
    if (s.laedt) return;
    s.laedt = true;
    if (!still) zeichnen();
    try { await laden(); if (s.route[0] === "einstellungen" && s.ich.role === "owner") await codesLaden(); }
    catch (e) { if (!still) toast(e.message, null, true); if (!refresh) s.ansicht = "anmelden"; }
    finally { s.laedt = false; zeichnen(); }
  }

  async function abmelden() {
    try { await rest("POST", "/auth/v1/logout?scope=local", {}, true); } catch (e) { /* offline: trotzdem hier abmelden */ }
    access = refresh = null;
    speicher("ab_refresh", null);
    Object.assign(s, { ansicht: "anmelden", ich: null, profile: [], apps: [], replays: [], wuensche: [], favoriten: new Set(), werte: new Map(), codes: null, sheet: null });
    location.hash = "";
    zeichnen(true);
  }

  // ---------- Zeichnen ----------

  function zeichnen(neueSeite) {
    const app = document.getElementById("app");
    const y = window.scrollY;
    // Ist dasselbe Blatt schon offen (z. B. Geode-Auswahl umgeschaltet), nicht neu hereinfahren und die Stelle behalten
    const altBlatt = app.querySelector(".ab-sheet"), blattY = altBlatt ? altBlatt.scrollTop : 0, gleich = altBlatt && s.sheet && s.sheet === s.altesBlatt;
    s.altesBlatt = s.sheet;
    const inhalt = s.ansicht === "app" ? shell() : s.ansicht === "fehler" ? fehleransicht() : anmeldeansicht();
    app.replaceChildren(inhalt);
    if (s.sheet) {
      app.append(...[].concat(sheetHuelle(s.sheet)));
      const h = app.querySelector(".sheet-hinter");
      if (gleich && h) { h.classList.add("still"); h.querySelector(".ab-sheet").scrollTop = blattY; }
    }
    if (neueSeite) { const m = app.querySelector(".inhalt"); if (m) m.classList.add("seite-rein"); }
    else window.scrollTo(0, y);
  }

  const NAV = [["start", "home", "Dashboard"], ["replays", "film", "Replays"], ["wuensche", "star", "Wünsche"], ["profil", "user", "Profil"], ["einstellungen", "gear", "Einstellungen"]];

  function shell() {
    const offen = s.wuensche.filter(w => w.status !== "erledigt").length;
    const aktiv = s.route[0];
    const seite = { start: seiteStart, replays: seiteReplays, wuensche: seiteWuensche, profil: seiteProfil, einstellungen: seiteEinstellungen }[aktiv] || seiteStart;
    const leiste = el("nav", { class: "ab-sidebar", "aria-label": "Bereiche" },
      el("div", { class: "ab-brand" }, el("img", { src: "icon-192.png", alt: "" }), "App-Box"),
      NAV.map(([k, i, t]) => el("a", { class: "ab-navitem" + (aktiv === k ? " is-on" : ""), href: "#/" + k, "aria-current": aktiv === k ? "page" : null },
        sym(i), t, k === "wuensche" && offen ? el("span", { class: "ab-count" }, offen) : null)),
      s.ich ? el("a", { class: "ab-navitem", href: "#/profil", style: { marginTop: "auto", height: "auto", padding: "10px 12px" } }, avatar(s.ich),
        el("div", null, el("b", null, s.ich.name || s.ich.username), el("div", { class: "ab-rep" }, sym("trophy", 12), zahl(wert(s.ich.id, "ruf")) + " Ruf"))) : null);
    const unten = el("div", { class: "unten" }, el("nav", { class: "ab-bottomnav", "aria-label": "Bereiche" },
      NAV.slice(0, 4).map(([k, i, t]) => el("a", { class: "ab-tab" + (aktiv === k ? " is-on" : ""), href: "#/" + k, "aria-current": aktiv === k ? "page" : null, style: { textDecoration: "none" } },
        sym(i), k === "start" ? "Start" : t))));
    return el("div", { class: "shell" }, leiste, el("main", { class: "inhalt" }, s.ich ? seite() : skelette()), unten);
  }

  const wert = (id, k) => { const w = s.werte.get(id); return w ? w[k] || 0 : 0; };

  function kopf(titel, ...rechts) {
    return el("div", { class: "kopf" }, el("h1", { class: "h1" }, titel), el("div", { class: "ab-row" }, ...rechts,
      el("button", { class: "ab-btn ab-btn--icon" + (s.laedt ? " is-loading" : ""), "aria-label": "Neu laden", onclick: () => neuLaden(false) }, s.laedt ? null : sym("refresh"))));
  }

  function skelette() {
    const karte = () => el("div", { class: "ab-card ab-replay" }, el("div", { class: "ab-row" }, el("div", { class: "ab-skel", style: { width: "52px", height: "52px", borderRadius: "12px" } }),
      el("div", { style: { flex: "1", display: "grid", gap: "8px" } }, el("div", { class: "ab-skel", style: { height: "16px", width: "70%" } }), el("div", { class: "ab-skel", style: { height: "12px", width: "45%" } }))),
      el("div", { class: "ab-skel", style: { height: "12px", width: "85%" } }), el("div", { class: "ab-skel", style: { height: "44px", borderRadius: "12px" } }));
    return [el("div", { class: "ab-skel", style: { height: "170px", borderRadius: "24px" } }), el("div", { class: "raster" }, karte(), karte(), karte())];
  }

  // ---------- Karten ----------

  function replayKarte(r) {
    const fav = s.favoriten.has(r.id);
    const laden = el("button", { class: "ab-btn ab-btn--primary" }, sym("download"), "Laden");
    laden.addEventListener("click", ev => { ev.stopPropagation(); replayLaden(r, laden); });
    const stern = el("button", { class: "ab-fav" + (fav ? " is-on" : ""), "aria-pressed": fav ? "true" : "false", "aria-label": (fav ? "Favorit entfernen: " : "Als Favorit merken: ") + stamm(r.name),
      onclick: ev => { ev.stopPropagation(); favorit(r); } }, sym("star"));
    const karte = el("article", { class: "ab-card ab-card--hover ab-replay" },
      el("div", { class: "ab-replay__top", onclick: () => { s.sheet = { art: "replay", r }; zeichnen(); } },
        diff(r.stufe),
        el("div", { style: { minWidth: "0", flex: "1" } }, el("h3", { class: "ab-replay__title" }, stamm(r.name)),
          el("div", { class: "ab-replay__sub" }, (r.creator ? "by " + r.creator + " · " : "") + STUFEN[r.stufe])),
        Date.now() - r.datum < 86400000 ? badge("Neu", "open") : null),
      el("div", { class: "ab-replay__meta" },
        el("span", null, sym("user", 14), " ", el("button", { class: "link-knopf", onclick: ev => { ev.stopPropagation(); gehe("profil", r.owner); } }, r.uploader)),
        r.fps ? el("span", { class: "ab-badge ab-badge--fps" }, r.fps + " FPS") : null,
        el("span", null, sym("download", 14), " ", zahl(r.downloads)),
        el("span", null, wann(r.datum))),
      el("div", { class: "ab-replay__foot" }, laden, stern));
    karte.style.setProperty("--d", "var(--diff-" + DIFF[r.stufe] + ")");
    // Auf dem Handy: nach links wischen = Favorit
    let x0 = null, y0 = null;
    karte.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    karte.addEventListener("touchend", e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (dx < -70 && Math.abs(dy) < 40) favorit(r);
    }, { passive: true });
    return karte;
  }

  async function favorit(r) {
    const an = !s.favoriten.has(r.id);
    if (an) s.favoriten.add(r.id); else s.favoriten.delete(r.id);
    zeichnen();
    try { await rest("POST", "/rest/v1/rpc/favorit", { p_replay: r.id, p_an: an }); toast(an ? "Als Favorit gemerkt" : "Favorit entfernt", stamm(r.name)); }
    catch (e) { if (an) s.favoriten.delete(r.id); else s.favoriten.add(r.id); zeichnen(); toast(e.message, null, true); }
  }

  async function replayLaden(r, knopf) {
    knopf.classList.add("is-loading");
    knopf.replaceChildren("Wird geprüft");
    try {
      const l = await rest("GET", "/rest/v1/replays?select=daten&id=eq." + encodeURIComponent(r.id));
      if (!l.length || !l[0].daten) throw new Meldung("Das Replay gibt es nicht mehr.");
      const b = b64(l[0].daten);
      if (b.length !== r.groesse || await sha256(b) !== r.sha) throw new Meldung("Die Datei wurde verändert. Sie wurde verworfen.");
      const url = URL.createObjectURL(new Blob([b], { type: "application/octet-stream" }));
      const a = el("a", { href: url, download: r.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      knopf.classList.remove("is-loading");
      knopf.replaceChildren(sym("check"), "Gespeichert");
      toast("Geprüft und gespeichert", r.name);
      rest("POST", "/rest/v1/rpc/replay_geladen", { p_replay: r.id })
        .then(() => rest("GET", "/rest/v1/replays?select=downloads&id=eq." + encodeURIComponent(r.id)))
        .then(x => { if (x && x[0] && x[0].downloads != null) { r.downloads = x[0].downloads; } })
        .catch(() => {});
    } catch (e) {
      knopf.classList.remove("is-loading");
      knopf.replaceChildren(sym("download"), "Laden");
      toast(e.message, null, true);
    }
  }

  const anzahl = w => w.stimmen.size + (w.stimmen.has(w.owner) ? 0 : 1);

  function wunschKarte(w) {
    const meins = w.owner === s.ich.id, offen = w.status !== "erledigt";
    const an = meins || w.stimmen.has(s.ich.id);
    const st = STATUS[w.status];
    const kat = KATEGORIEN.find(k => k[0] === w.extras);
    const sub = w.art === "replay"
      ? [w.stufe >= 0 ? STUFEN[w.stufe] : null, w.level ? el("span", { style: { fontFamily: "var(--font-mono)" } }, "ID " + w.level) : null, "von " + nameVon(w.owner)].filter(Boolean)
      : [kat ? kat[1] : "Sonstiges", "von " + nameVon(w.owner)];
    const stimme = el("button", { class: "ab-vote" + (an ? " is-on" : ""), "aria-pressed": an ? "true" : "false",
      "aria-label": (meins ? "Dein Wunsch, " : an ? "Stimme zurücknehmen, " : "Ich auch, ") + anzahl(w) + " Stimmen",
      onclick: ev => { ev.stopPropagation(); if (!meins && offen) abstimmen(w); } }, sym("up"), el("b", null, anzahl(w)));
    if (meins || !offen) stimme.style.cursor = "default";
    return el("article", { class: "ab-card ab-wish", onclick: () => { s.sheet = { art: "wunsch", w }; zeichnen(); } },
      stimme,
      w.art === "replay" ? diff(w.stufe, true) : el("div", { class: "ab-diff ab-diff--sm", style: { background: "var(--primary-soft)", color: "var(--primary-text)" } }, sym("star", 18)),
      el("div", { class: "ab-wish__body" }, el("div", { class: "ab-wish__row" }, el("span", { class: "ab-wish__title" }, w.titel)),
        el("div", { class: "ab-wish__sub" }, sub.map((x, i) => [i ? " · " : "", x]))),
      badge(st[0], st[1]));
  }

  async function abstimmen(w) {
    const an = !w.stimmen.has(s.ich.id);
    if (an) w.stimmen.add(s.ich.id); else w.stimmen.delete(s.ich.id);
    zeichnen();
    try { await rest("POST", "/rest/v1/rpc/wunsch_stimme", { p_id: w.id, p_an: an }); }
    catch (e) { if (an) w.stimmen.delete(s.ich.id); else w.stimmen.add(s.ich.id); zeichnen(); toast(e.message, null, true); }
  }

  function appZeile(a) {
    const ikon = el("div", { class: "ab-diff ab-diff--sm", style: { borderRadius: "10px", overflow: "hidden", background: "var(--card-hover)" } });
    if (a.icon && /^[A-Za-z0-9+/=]+$/.test(a.icon)) ikon.append(el("img", { src: "data:image/png;base64," + a.icon, alt: "", style: { width: "100%", height: "100%", objectFit: "cover", filter: "none" } }));
    else ikon.append(el("b", null, a.name.slice(0, 1)));
    // GD-Mods lassen sich auch am Handy laden (die Mods enthalten Android und iPhone), Android-Apps nur hier, Windows-Apps nur am PC
    const laden = a.handy && a.url;
    const oeffnen = () => { s.sheet = { art: "app", a }; s.geodeHilfe = false; zeichnen(); appPruefen(gdWahl(a)); };
    const geode = a.varianten ? " · " + a.varianten.map(v => gdName(v.gd)).join(", ").replace(/, Geode (\d)/g, "/$1") : "";
    return el("div", { class: "ab-card ab-wish", style: { cursor: laden ? "pointer" : "default" }, role: laden ? "button" : null, tabindex: laden ? "0" : null,
      onclick: laden ? oeffnen : null, onkeydown: laden ? (ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); oeffnen(); } }) : null }, ikon,
      el("div", { class: "ab-wish__body" }, el("span", { class: "ab-wish__title" }, a.name + " " + a.version),
        el("div", { class: "ab-wish__sub" }, (a.neu ? a.neu + " · " : "") + "von " + a.uploader),
        laden ? el("div", { class: "ab-wish__sub", style: { color: "var(--primary-text)" } }, sym("download", 12), a.android ? " Für Android" : " Auch fürs Handy" + geode) : null),
      badge(a.android ? "Android" : a.mod ? "GD-Mod" : "Windows", a.android ? "verified" : a.mod ? "progress" : ""));
  }

  // Der Browser darf die Datei selbst nicht lesen (GitHub erlaubt das nicht). Er fragt GitHub nach der Prüfsumme der Datei
  // und vergleicht sie mit der unterschriebenen. Erst wenn beides passt, gibt es den Download-Knopf.
  const appPruefung = new Map(); // id -> { stand: "laeuft" | "ok" | "falsch" | "fehler", text }
  async function appPruefen(a) {
    const alt = appPruefung.get(a.id);
    if (alt && alt.sha === a.sha && (alt.stand === "ok" || alt.stand === "laeuft")) return;
    appPruefung.set(a.id, { stand: "laeuft", sha: a.sha });
    let erg;
    try {
      const t = a.url.split("/"); // https: '' github.com owner repo releases download tag datei
      const r = await fetch("https://api.github.com/repos/" + t[3] + "/" + t[4] + "/releases/tags/" + t[7], { headers: { Accept: "application/vnd.github+json" } });
      if (r.status === 403 || r.status === 429) throw new Meldung("GitHub lässt gerade keine Abfrage zu. Versuch es in ein paar Minuten nochmal.");
      if (!r.ok) throw new Meldung("Die Datei ist auf GitHub nicht mehr da.");
      const rel = await r.json();
      const datei = (rel.assets || []).find(x => x.name === decodeURIComponent(t[8]));
      if (!datei) throw new Meldung("Die Datei ist auf GitHub nicht mehr da.");
      const dig = String(datei.digest || "").toLowerCase();
      if (dig === "sha256:" + a.sha.toLowerCase() && datei.size === a.groesse) erg = { stand: "ok" };
      else if (!dig) erg = { stand: "fehler", text: "GitHub nennt für diese Datei keine Prüfsumme. Lade sie lieber am PC." };
      else erg = { stand: "falsch", text: "Die Datei auf GitHub passt nicht zur Unterschrift. Nicht laden!" };
    } catch (e) {
      erg = { stand: "fehler", text: e instanceof Meldung ? e.message : "GitHub ist gerade nicht erreichbar." };
    }
    erg.sha = a.sha;
    appPruefung.set(a.id, erg);
    if (s.sheet && s.sheet.art === "app" && (s.sheet.a.varianten || [s.sheet.a]).some(x => x.id === a.id)) zeichnen();
  }

  // ---------- Seiten ----------

  function seiteStart() {
    const offen = s.wuensche.filter(w => w.status !== "erledigt");
    const neu = [...s.replays].sort((a, b) => b.datum - a.datum).slice(0, 6);
    const top = [...offen].sort((a, b) => anzahl(b) - anzahl(a) || b.datum - a.datum).slice(0, 4);
    const demons = [...s.replays].sort((a, b) => b.stufe - a.stufe).slice(0, 3).map(r => r.stufe);
    return [
      kopf("Dashboard"),
      installKarte(),
      el("section", { class: "hero" },
        el("div", null, el("div", { class: "ab-label", style: { color: "var(--primary-text)" } }, "Willkommen zurück, " + (s.ich.name || s.ich.username)),
          el("h1", null, zahl(s.replays.length) + " Replays. " + offen.length + (offen.length === 1 ? " Wunsch wartet." : " Wünsche warten.")),
          el("p", null, "Lade geprüfte Replays deiner Freunde oder wünsch dir ein Level."),
          el("div", { class: "ab-row" }, el("a", { class: "ab-btn ab-btn--primary", href: "#/replays", style: { textDecoration: "none" } }, sym("film"), "Replays ansehen"),
            el("a", { class: "ab-btn", href: "#/wuensche", style: { textDecoration: "none" } }, sym("star"), "Wünsche"))),
        el("div", { class: "hero__bilder", "aria-hidden": "true" }, demons.map(st => diff(st)))),
      el("section", { class: "abschnitt" }, el("div", { class: "kopf" }, el("h2", { class: "h2" }, "Neu hochgeladen"), el("a", { href: "#/replays" }, "Alle")),
        neu.length ? el("div", { class: "raster" }, neu.map(replayKarte)) : leer("Noch keine Replays", "Sobald jemand am PC hochlädt, erscheinen sie hier.")),
      el("section", { class: "abschnitt" }, el("div", { class: "kopf" }, el("h2", { class: "h2" }, "Meistgewünscht"), el("a", { href: "#/wuensche" }, "Alle")),
        top.length ? el("div", { class: "liste liste--2" }, top.map(wunschKarte)) : leer("Noch keine offenen Wünsche", null, el("a", { class: "ab-btn ab-btn--primary", href: "#/wuensche", style: { textDecoration: "none" } }, sym("plus"), "Wünschen"))),
      s.apps.length || s.appBox ? el("section", { class: "abschnitt" }, el("h2", { class: "h2", style: { margin: 0 } }, "Apps"),
        el("p", { class: "hinweis-zeile" }, sym("pc"), "Windows-Apps installierst du am PC in der App-Box. Android-Apps und Mods mit „Auch fürs Handy“ kannst du hier laden: einfach antippen."),
        el("div", { class: "liste liste--2" }, s.appBox ? appZeile(s.appBox) : null, s.apps.map(appZeile))) : null
    ];
  }

  function leer(titel, text, knopf) { return el("div", { class: "leer" }, el("b", null, titel), text ? el("span", null, text) : null, knopf || null); }

  function seiteReplays() {
    const q = s.rSuche.trim().toLowerCase();
    let liste = s.replays.filter(r => !q || r.name.toLowerCase().includes(q) || (r.creator || "").toLowerCase().includes(q) || String(r.level) === q);
    if (s.rFilter.has("demons")) liste = liste.filter(r => r.stufe >= 6);
    if (s.rFilter.has("fav")) liste = liste.filter(r => s.favoriten.has(r.id));
    if (s.rFilter.has("fps")) liste = liste.filter(r => r.fps >= 240);
    if (s.rFilter.has("mir")) liste = liste.filter(r => r.owner === s.ich.id);
    liste.sort(s.rSort === "dl" ? (a, b) => b.downloads - a.downloads || b.datum - a.datum : s.rSort === "schwer" ? (a, b) => b.stufe - a.stufe || b.datum - a.datum : (a, b) => b.datum - a.datum);
    const suche = el("input", { class: "ab-input", type: "search", placeholder: "Level, ID oder Creator suchen", value: s.rSuche, "aria-label": "Replays suchen" });
    suche.addEventListener("input", () => { s.rSuche = suche.value; const p = suche.selectionStart; zeichnen(); const n = document.querySelector('input[type="search"]'); if (n) { n.focus(); n.setSelectionRange(p, p); } });
    const chip = (k, t) => el("button", { class: "ab-chip" + (s.rFilter.has(k) ? " is-on" : ""), "aria-pressed": s.rFilter.has(k) ? "true" : "false",
      onclick: () => { if (s.rFilter.has(k)) s.rFilter.delete(k); else s.rFilter.add(k); zeichnen(); } }, t);
    const sort = (k, t) => el("button", { class: "ab-chip" + (s.rSort === k ? " is-on" : ""), "aria-pressed": s.rSort === k ? "true" : "false", onclick: () => { s.rSort = k; zeichnen(); } }, t);
    return [
      kopf("Replays"),
      el("div", { class: "ab-search" }, sym("search"), suche),
      el("div", { class: "abschnitt", style: { gap: "8px" } },
        el("div", { class: "ab-chips", role: "group", "aria-label": "Filter" }, chip("demons", "Demons"), chip("fav", "Favoriten"), chip("fps", "240 FPS+"), chip("mir", "Von mir")),
        el("div", { class: "ab-chips", role: "group", "aria-label": "Sortierung" }, sort("neu", "Neueste"), sort("dl", "Meiste Downloads"), sort("schwer", "Schwierigste"))),
      liste.length ? el("div", { class: "raster" }, liste.slice(0, 120).map(replayKarte))
        : leer(q || s.rFilter.size ? "Nichts gefunden" : "Noch keine Replays", q || s.rFilter.size ? "Probier einen anderen Suchbegriff oder Filter." : "Sobald jemand am PC hochlädt, erscheinen sie hier."),
      el("p", { class: "hinweis-zeile" }, sym("shield"), "Jedes Replay wird vor dem Speichern auf seine Unterschrift geprüft. Hochladen geht am PC in der App-Box.")
    ];
  }

  function seiteWuensche() {
    const alle = s.wuensche.filter(w => w.art === s.wArt);
    let liste = s.wStatus === "meine" ? alle.filter(w => w.owner === s.ich.id || w.stimmen.has(s.ich.id)) : alle.filter(w => w.status === s.wStatus);
    liste.sort((a, b) => s.wStatus === "erledigt" ? (b.erledigt || 0) - (a.erledigt || 0) : anzahl(b) - anzahl(a) || b.datum - a.datum);
    const chip = (k, t) => el("button", { class: "ab-chip" + (s.wStatus === k ? " is-on" : ""), "aria-pressed": s.wStatus === k ? "true" : "false", onclick: () => { s.wStatus = k; zeichnen(); } }, t,
      k !== "meine" ? el("span", { style: { marginLeft: "6px", opacity: ".7", fontFamily: "var(--font-mono)" } }, alle.filter(w => w.status === k).length) : null);
    const art = (k, t) => el("button", { class: "ab-chip" + (s.wArt === k ? " is-on" : ""), "aria-pressed": s.wArt === k ? "true" : "false", onclick: () => { s.wArt = k; zeichnen(); } }, t);
    return [
      kopf("Wünsche", el("button", { class: "ab-btn ab-btn--primary", onclick: () => { s.sheet = { art: "neu", wArt: s.wArt, extras: new Set(), kat: "sonst" }; zeichnen(); } }, sym("plus"), "Wünschen")),
      el("div", { class: "abschnitt", style: { gap: "8px" } },
        el("div", { class: "ab-chips", role: "group", "aria-label": "Art" }, art("replay", "Replays"), art("app", "Apps")),
        el("div", { class: "ab-chips", role: "group", "aria-label": "Status" }, chip("offen", "Offen"), chip("arbeit", "In Arbeit"), chip("erledigt", "Erfüllt"), chip("meine", "Meine"))),
      liste.length ? el("div", { class: "liste liste--2" }, liste.map(wunschKarte))
        : leer(s.wStatus === "offen" ? (s.wArt === "replay" ? "Wünsch dir dein erstes Replay" : "Wünsch dir eine App") : "Hier ist gerade nichts", s.wStatus === "offen" ? "Andere stimmen mit ab, und sobald jemand ein passendes Replay hochlädt, ist der Wunsch erfüllt." : null,
          s.wStatus === "offen" ? el("button", { class: "ab-btn ab-btn--primary", onclick: () => { s.sheet = { art: "neu", wArt: s.wArt, extras: new Set(), kat: "sonst" }; zeichnen(); } }, sym("plus"), "Wünschen") : null)
    ];
  }

  function seiteProfil() {
    const id = s.route[1] || s.ich.id;
    const p = profil(id);
    if (!p) return [kopf("Profil"), leer("Dieses Profil gibt es nicht mehr")];
    const eigen = id === s.ich.id;
    const rolle = ROLLEN[p.role] || ROLLEN.member;
    const meineR = s.replays.filter(r => r.owner === id).sort((a, b) => b.datum - a.datum);
    const favs = s.replays.filter(r => s.favoriten.has(r.id));
    const meineW = s.wuensche.filter(w => w.owner === id).sort((a, b) => b.datum - a.datum);
    const tabs = eigen ? [["replays", "Replays", meineR.length], ["fav", "Favoriten", favs.length], ["wuensche", "Wünsche", meineW.length]] : [["replays", "Replays", meineR.length], ["wuensche", "Wünsche", meineW.length]];
    const tab = tabs.find(t => t[0] === s.pTab) ? s.pTab : "replays";
    const karte = el("section", { class: "ab-card ab-profile" },
      el("div", { class: "ab-profile__banner" }),
      el("div", { class: "ab-profile__head" }, avatar(p, true),
        el("div", { style: { paddingBottom: "6px", flex: "1", minWidth: "160px" } },
          el("div", { class: "ab-row", style: { gap: "8px" } }, el("span", { class: "ab-profile__name" }, p.name || p.username), rolle[1] ? badge(rolle[0], rolle[1]) : badge(rolle[0])),
          el("div", { class: "ab-row", style: { gap: "12px", flexWrap: "wrap" } }, el("span", { class: "ab-muted", style: { fontSize: "13px" } }, "@" + p.username + (p.seit ? " · dabei seit " + p.seit.toLocaleDateString("de-DE", { month: "short", year: "numeric" }) : "")),
            el("span", { class: "ab-rep" }, sym("trophy", 14), zahl(wert(id, "ruf")) + " Ruf")))),
      el("div", { class: "ab-stats" },
        [["uploads", "Uploads"], ["erfuellt", "Erfüllt"], ["favoriten", "Favoriten"], ["downloads", "Downloads"]].map(([k, t]) => el("div", { class: "ab-stat" }, el("b", null, zahl(wert(id, k))), el("span", null, t)))));
    const inhalt = tab === "fav" ? favs : tab === "wuensche" ? meineW : meineR;
    return [
      eigen ? kopf("Dein Profil", el("a", { class: "ab-btn ab-btn--icon", href: "#/einstellungen", "aria-label": "Einstellungen", title: "Einstellungen" }, sym("gear"))) : kopf("Profil"),
      karte,
      el("div", { class: "ab-chips", role: "tablist" }, tabs.map(([k, t, n]) => el("button", { class: "ab-chip" + (tab === k ? " is-on" : ""), role: "tab", "aria-selected": tab === k ? "true" : "false",
        onclick: () => { s.pTab = k; zeichnen(); } }, t, el("span", { style: { marginLeft: "6px", opacity: ".7", fontFamily: "var(--font-mono)" } }, n)))),
      inhalt.length ? (tab === "wuensche" ? el("div", { class: "liste liste--2" }, inhalt.map(wunschKarte)) : el("div", { class: "raster" }, inhalt.map(replayKarte)))
        : leer(tab === "fav" ? "Noch keine Favoriten" : tab === "wuensche" ? "Noch keine Wünsche" : "Noch keine Uploads", tab === "fav" ? "Tipp auf den Stern einer Replay-Karte oder wisch sie nach links." : null),
      eigen ? el("p", { class: "hinweis-zeile" }, sym("pc"), "Profilbild und Farbe änderst du am PC in der App-Box.") : null
    ];
  }

  async function codesLaden() { s.codes = (await rest("GET", "/rest/v1/invites?select=code&used=eq.false&order=created_at")).map(x => x.code); }
  function neuerCode() {
    const z = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = crypto.getRandomValues(new Uint8Array(8));
    let c = "";
    for (let i = 0; i < 8; i++) { if (i === 4) c += "-"; c += z[b[i] % 32]; }
    return c;
  }

  function seiteEinstellungen() {
    const chef = s.ich.role === "owner";
    // s.codes: null = noch nicht geladen, undefined = lädt gerade, Liste = da
    if (chef && s.codes === null) { s.codes = undefined; codesLaden().then(() => zeichnen(), e => { s.codes = []; toast(e.message, null, true); zeichnen(); }); }
    return [
      kopf("Einstellungen"),
      el("section", { class: "abschnitt" }, el("div", { class: "ab-label" }, "Konto"),
        el("div", { class: "einst" },
          el("div", null, avatar(s.ich), el("div", { class: "mitte" }, el("b", null, s.ich.name || s.ich.username), el("div", { class: "ab-muted", style: { fontSize: "13px" } }, "@" + s.ich.username)),
            el("a", { class: "ab-btn ab-btn--sm", href: "#/profil", style: { textDecoration: "none" } }, "Profil")),
          installiert() ? null : el("div", null, sym("phone"), el("div", { class: "mitte" }, el("b", null, "Als App installieren"), el("div", { class: "ab-muted", style: { fontSize: "13px" } }, "Symbol auf den Startbildschirm")),
            el("button", { class: "ab-btn ab-btn--sm", onclick: installieren }, "Installieren")),
          el("div", null, sym("logout"), el("div", { class: "mitte" }, el("b", null, "Abmelden"), el("div", { class: "ab-muted", style: { fontSize: "13px" } }, "Auf diesem Gerät")),
            el("button", { class: "ab-btn ab-btn--sm ab-btn--danger", onclick: () => { s.sheet = { art: "abmelden" }; zeichnen(); } }, "Abmelden")))),
      chef ? el("section", { class: "abschnitt" }, el("div", { class: "ab-label" }, "Einladungscodes"),
        el("div", { class: "einst" },
          s.codes == null ? el("div", null, el("div", { class: "ab-skel", style: { height: "18px", width: "40%" } }))
            : s.codes.length ? s.codes.map(c => el("div", null, el("span", { class: "mitte code" }, c),
              el("button", { class: "ab-btn ab-btn--sm ab-btn--icon", "aria-label": "Code kopieren", onclick: async () => { try { await navigator.clipboard.writeText(c); toast("Code kopiert", c); } catch (e) { toast("Kopieren ging nicht. Halte den Code gedrückt.", null, true); } } }, sym("copy")),
              el("button", { class: "ab-btn ab-btn--sm ab-btn--icon", "aria-label": s.frage === c ? "Wirklich löschen" : "Code löschen", style: { color: s.frage === c ? "var(--danger-text)" : null },
                onclick: async () => {
                  if (s.frage !== c) { s.frage = c; zeichnen(); return; }
                  s.frage = null;
                  try { await rest("DELETE", "/rest/v1/invites?code=eq." + encodeURIComponent(c)); await codesLaden(); toast("Code gelöscht"); } catch (e) { toast(e.message, null, true); }
                  zeichnen();
                } }, sym("trash"))))
              : el("div", null, el("span", { class: "mitte ab-muted" }, "Keine offenen Codes.")),
          el("div", null, el("button", { class: "ab-btn ab-btn--primary", style: { width: "100%" }, onclick: async ev => {
            ev.currentTarget.classList.add("is-loading");
            try { await rest("POST", "/rest/v1/invites", { code: neuerCode() }, true, "return=minimal"); await codesLaden(); toast("Neuer Code erstellt"); } catch (e) { toast(e.message, null, true); }
            zeichnen();
          } }, sym("plus"), "Neuer Code")))) : null,
      chef ? el("section", { class: "abschnitt" }, el("div", { class: "ab-label" }, "Mitglieder (" + s.profile.length + ")"),
        el("div", { class: "einst" }, s.profile.map(p => el("a", { href: "#/profil/" + p.id, style: { textDecoration: "none", color: "inherit" } }, avatar(p),
          el("div", { class: "mitte" }, el("b", null, p.name || p.username), el("div", { class: "ab-muted", style: { fontSize: "13px" } }, "@" + p.username + " · " + zahl(wert(p.id, "ruf")) + " Ruf")),
          badge((ROLLEN[p.role] || ROLLEN.member)[0], (ROLLEN[p.role] || ROLLEN.member)[1])))),
        el("p", { class: "hinweis-zeile" }, sym("pc"), "Admins ernennen geht nur am PC, weil dort der Wurzelschlüssel liegt.")) : null,
      el("p", { class: "hinweis-zeile" }, sym("shield"), "Alle Apps und Replays werden auf deinem Gerät geprüft, bevor sie angezeigt oder gespeichert werden.")
    ];
  }

  // ---------- Sheets ----------

  function sheetHuelle(sh) {
    const zu = () => { s.sheet = null; zeichnen(); };
    const inhalt = sh.art === "replay" ? sheetReplay(sh.r) : sh.art === "wunsch" ? sheetWunsch(sh.w) : sh.art === "neu" ? sheetNeu(sh)
      : sh.art === "anleitung" ? sheetAnleitung(sh) : sh.art === "abmelden" ? sheetAbmelden() : sh.art === "app" ? sheetApp(sh.a) : null;
    const hinter = el("div", { class: "sheet-hinter", onclick: ev => { if (ev.target === ev.currentTarget) zu(); } },
      el("div", { class: "ab-sheet", role: "dialog", "aria-modal": "true" }, inhalt));
    // Nach unten wischen schließt
    let y0 = null;
    hinter.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true });
    hinter.addEventListener("touchend", e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 90 && hinter.querySelector(".ab-sheet").scrollTop === 0) zu(); y0 = null; }, { passive: true });
    document.onkeydown = e => { if (e.key === "Escape" && s.sheet) zu(); };
    if (sh.art === "anleitung") return [hinter, el("div", { class: "anleitung-pfeil " + (sh.iphone ? "unten" : "oben"), "aria-hidden": "true" }, sh.iphone ? "↓" : "↑")];
    return hinter;
  }

  function sheetKopf(links, titel, unter) {
    return el("div", { class: "sheet-titel" }, links, el("div", { style: { flex: "1", minWidth: "0" } }, el("h2", null, titel), unter ? el("div", { class: "ab-muted", style: { fontSize: "13px" } }, unter) : null),
      el("button", { class: "ab-btn ab-btn--ghost ab-btn--icon", "aria-label": "Schließen", onclick: () => { s.sheet = null; zeichnen(); } }, sym("x")));
  }

  function sheetReplay(r) {
    const laden = el("button", { class: "ab-btn ab-btn--primary", style: { flex: "1" } }, sym("download"), "Laden");
    laden.addEventListener("click", () => replayLaden(r, laden));
    const fav = s.favoriten.has(r.id);
    return [
      sheetKopf(diff(r.stufe), stamm(r.name), STUFEN[r.stufe] + (r.creator ? " · by " + r.creator : "")),
      el("dl", { class: "daten" },
        el("dt", null, "Hochgeladen von"), el("dd", null, el("button", { class: "link-knopf", onclick: () => { s.sheet = null; gehe("profil", r.owner); } }, r.uploader), " · " + wann(r.datum)),
        r.level ? [el("dt", null, "Level-ID"), el("dd", { class: "mono" }, r.level)] : null,
        el("dt", null, "FPS"), el("dd", { class: "mono" }, r.fps ? r.fps + " FPS" : "unbekannt"),
        el("dt", null, "Downloads"), el("dd", { class: "mono" }, zahl(r.downloads)),
        el("dt", null, "Datei"), el("dd", null, r.name + " · " + Math.max(1, Math.round(r.groesse / 1024)) + " KB"),
        el("dt", null, "Prüfung"), el("dd", null, badge("Unterschrift geprüft", "verified", sym("shield", 12)))),
      el("div", { class: "ab-row" }, laden,
        el("button", { class: "ab-fav" + (fav ? " is-on" : ""), "aria-pressed": fav ? "true" : "false", "aria-label": fav ? "Favorit entfernen" : "Als Favorit merken", onclick: () => favorit(r) }, sym("star")))
    ];
  }

  function geodeWahl(a, v) {
    if (!a.varianten) return null;
    const mehrere = a.varianten.length > 1;
    return el("div", { class: "geode-wahl" },
      el("b", null, mehrere ? "Welche Geode-Version hast du?" : "Nur für " + gdName(v.gd) + " (GD " + v.gd + ")"),
      mehrere ? el("div", { class: "seg", role: "radiogroup", "aria-label": "Geode-Version" }, a.varianten.map(x => el("button", {
        class: x === v ? "is-on" : null, role: "radio", "aria-checked": x === v ? "true" : "false",
        onclick: () => { speicher("ab_geode", String(GEODE[x.gd] || 0)); zeichnen(); appPruefen(x); }
      }, el("b", null, gdName(x.gd)), el("span", null, "GD " + x.gd)))) : null,
      el("button", { class: "linkknopf", "aria-expanded": s.geodeHilfe ? "true" : "false", onclick: () => { s.geodeHilfe = !s.geodeHilfe; zeichnen(); } },
        mehrere ? "Weiß ich nicht" : "Welche habe ich?", s.geodeHilfe ? " ⌄" : " ›"),
      s.geodeHilfe ? el("div", { class: "geode-hilfe" }, el("b", null, "So findest du es in 10 Sekunden"),
        el("ol", null, el("li", null, "GD öffnen, im Hauptmenü auf den Geode-Knopf tippen."),
          el("li", null, "Bei den installierten Mods steht ganz oben „Geode“ mit einer Nummer, z. B. ", el("b", null, "v5.11.2"), "."),
          el("li", null, "Die erste Zahl zählt: ", el("b", null, "5"), " → „Geode 5“ wählen."))) : null);
  }

  function sheetApp(a) {
    const gruppe = a;
    a = gdWahl(gruppe);
    const p = appPruefung.get(a.id) || { stand: "laeuft" };
    const mb = a.groesse >= 1048576 ? (a.groesse / 1048576).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(a.groesse / 1024)) + " KB";
    const pruefung = p.stand === "ok" ? badge("Geprüft", "verified", sym("shield", 12))
      : p.stand === "laeuft" ? el("span", { class: "ab-muted" }, "Wird geprüft …")
      : el("span", { style: { color: p.stand === "falsch" ? "var(--danger-text)" : "var(--warning-text, var(--danger-text))" } }, p.text);
    const ikon = el("div", { class: "ab-diff", style: { borderRadius: "12px", overflow: "hidden", background: "var(--card-hover)" } });
    if (a.icon && /^[A-Za-z0-9+/=]+$/.test(a.icon)) ikon.append(el("img", { src: "data:image/png;base64," + a.icon, alt: "", style: { width: "100%", height: "100%", objectFit: "cover", filter: "none" } }));
    else ikon.append(el("b", null, a.name.slice(0, 1)));
    const laden = gruppe.varianten && gruppe.varianten.length > 1 ? "Für " + gdName(a.gd) + " laden" : "Herunterladen";
    const knopf = p.stand === "ok"
      ? el("a", { class: "ab-btn ab-btn--primary", style: { flex: "1", textDecoration: "none" }, href: a.url, download: a.datei, rel: "noopener" }, sym("download"), laden)
      : el("button", { class: "ab-btn ab-btn--primary" + (p.stand === "laeuft" ? " is-loading" : ""), style: { flex: "1" }, disabled: true }, p.stand === "laeuft" ? null : sym("download"), p.stand === "laeuft" ? null : laden);
    const nochmal = p.stand === "fehler" ? el("button", { class: "ab-btn", onclick: () => { appPruefung.delete(a.id); zeichnen(); appPruefen(a); } }, sym("refresh"), "Nochmal") : null;
    return [
      sheetKopf(ikon, gruppe.name + " " + a.version, (a.android ? "Android-App" : "GD-Mod") + " · von " + a.uploader),
      geodeWahl(gruppe, a),
      el("dl", { class: "daten" },
        a.neu ? [el("dt", null, "Neu"), el("dd", null, a.neu)] : null,
        el("dt", null, "Datei"), el("dd", null, a.datei + " · " + mb),
        el("dt", null, "Prüfung"), el("dd", null, pruefung)),
      p.stand === "ok" ? el("p", { class: "hinweis-zeile" }, sym("shield"), "Die Datei auf GitHub passt zur Unterschrift von " + a.uploader + ".") : null,
      el("div", { class: "ab-row" }, knopf, nochmal),
      el("div", { class: "ab-label", style: { marginTop: "18px" } }, "So installierst du sie"),
      a.android ? el("dl", { class: "daten" },
        el("dt", null, "1."), el("dd", null, "Datei öffnen → „Installieren“. Beim ersten Mal fragt Android, ob dein Browser Apps installieren darf: „Unbekannte Apps erlauben“ einschalten."),
        el("dt", null, "2."), el("dd", null, "Warnt Play Protect: „Weitere Details“ → „Trotzdem installieren“."),
        el("dt", null, "3."), el("dd", null, "App öffnen und „Einmal einrichten“ folgen."),
        el("dt", null, "iPhone"), el("dd", { style: { color: "var(--warning-text)" } }, "Gibt es nicht – Apple erlaubt keiner App, in anderen Apps zu tippen.")) :
      el("dl", { class: "daten" },
        el("dt", null, "Android"), el("dd", { style: { overflowWrap: "anywhere", minWidth: "0" } }, "Lege die Datei in den Ordner ", el("span", { class: "mono" }, "Android/media/com.geode.launcher/game/geode/mods"), " und starte Geometry Dash neu."),
        el("dt", null, "iPhone"), a.gd !== GD_STANDARD ? el("dd", { style: { minWidth: "0", color: "var(--warning-text)" } }, "Fürs iPhone gibt es nur die Version für Geode 6.")
          : el("dd", { style: { minWidth: "0" } },"Im Geode-Launcher: Einstellungen → About → „iOS Launcher“ 3 Sekunden halten → Web Server. Dort die Datei hochladen."),
        el("dt", null, "PC"), el("dd", null, "Am einfachsten über die App-Box am PC, die installiert die Mod selbst."))
    ];
  }

  function sheetWunsch(w) {
    const meins = w.owner === s.ich.id, chef = s.ich.role === "owner", offen = w.status !== "erledigt";
    const st = STATUS[w.status];
    const extras = w.art === "replay" ? EXTRAS.filter(e => w.extras.split(",").includes(e[0])).map(e => e[1]).join(", ") : "";
    const kat = KATEGORIEN.find(k => k[0] === w.extras);
    const an = w.stimmen.has(s.ich.id);
    return [
      sheetKopf(w.art === "replay" ? diff(w.stufe, true) : null, w.titel, anzahl(w) + (anzahl(w) === 1 ? " wünscht sich das" : " wünschen sich das")),
      el("dl", { class: "daten" },
        el("dt", null, "Status"), el("dd", null, badge(st[0], st[1])),
        el("dt", null, "Gewünscht von"), el("dd", null, nameVon(w.owner) + " · " + wann(w.datum)),
        w.art === "replay" && w.level ? [el("dt", null, "Level-ID"), el("dd", { class: "mono" }, w.level)] : null,
        w.art === "replay" && w.stufe >= 0 ? [el("dt", null, "Schwierigkeit"), el("dd", null, STUFEN[w.stufe])] : null,
        extras ? [el("dt", null, "Extras"), el("dd", null, extras)] : null,
        w.art === "app" ? [el("dt", null, "Kategorie"), el("dd", null, kat ? kat[1] : "Sonstiges")] : null,
        w.notiz ? [el("dt", null, "Beschreibung"), el("dd", null, w.notiz)] : null,
        w.erledigt ? [el("dt", null, "Erfüllt"), el("dd", null, (w.erfuelltVon ? "von " + nameVon(w.erfuelltVon) + " · " : "") + wann(w.erledigt))] : null),
      el("div", { class: "ab-row", style: { flexWrap: "wrap" } },
        offen && !meins ? el("button", { class: "ab-btn" + (an ? "" : " ab-btn--primary"), style: { flex: "1" }, onclick: () => abstimmen(w) }, sym("up"), an ? "Stimme zurücknehmen" : "Ich auch") : null,
        !offen && w.art === "replay" ? el("button", { class: "ab-btn ab-btn--primary", style: { flex: "1" }, onclick: () => { s.sheet = null; s.rSuche = String(w.level || w.titel); gehe("replays"); } }, sym("download"), "Replay ansehen") : null,
        meins || chef ? el("button", { class: "ab-btn" + (s.frage === w.id ? " ab-btn--danger" : " ab-btn--ghost"), onclick: async () => {
          if (s.frage !== w.id) { s.frage = w.id; zeichnen(); return; }
          s.frage = null;
          try { await rest("POST", "/rest/v1/rpc/wunsch_loeschen", { p_id: w.id }); s.wuensche = s.wuensche.filter(x => x !== w); s.sheet = null; toast("Wunsch gelöscht", w.titel); }
          catch (e) { toast(e.message, null, true); }
          zeichnen();
        } }, sym("trash"), s.frage === w.id ? "Wirklich löschen?" : "Löschen") : null),
      w.art === "replay" && offen && s.ich.role !== "member" ? el("p", { class: "hinweis-zeile", style: { marginTop: "14px" } }, sym("pc"), "Erfüllen: Lade am PC ein Replay mit Level-ID " + (w.level || "?") + " hoch, dann ist der Wunsch automatisch erfüllt.") : null
    ];
  }

  function sheetNeu(sh) {
    const replay = sh.wArt === "replay";
    const fehler = el("div", { class: "fehlerzeile", role: "alert" });
    const titel = el("input", { class: "ab-input", type: "text", maxlength: replay ? 60 : 40, placeholder: replay ? "Bloodbath" : "Musik-Player" });
    const level = el("input", { class: "ab-input", type: "text", inputmode: "numeric", maxlength: 10, placeholder: "10565740" });
    const stufe = el("select", { class: "ab-input" }, el("option", { value: "" }, "Bitte wählen"), STUFEN.map((t, i) => el("option", { value: String(i) }, t)));
    const notiz = el("textarea", { class: "ab-input", maxlength: 300, placeholder: "Was soll die App können?" });
    [titel, level, notiz].forEach(f => f.addEventListener("input", () => { fehler.textContent = ""; f.classList.remove("is-error"); }));
    const los = el("button", { class: "ab-btn ab-btn--primary", type: "submit", style: { width: "100%" } }, sym("plus"), "Wunsch eintragen");
    const form = el("form", { class: "form", onsubmit: async ev => {
      ev.preventDefault();
      fehler.textContent = "";
      const falsch = (f, t) => { f.classList.add("is-error"); f.focus(); throw new Meldung(t); };
      try {
        let body;
        if (replay) {
          if (!/^[1-9][0-9]{0,9}$/.test(level.value.trim())) falsch(level, "Gib eine gültige Level-ID ein: nur Zahlen, höchstens 10 Stellen.");
          if (!titel.value.trim()) falsch(titel, "Gib den Namen des Levels ein.");
          if (stufe.value === "") falsch(stufe, "Wähl die Schwierigkeit.");
          body = { p_art: "replay", p_titel: titel.value.trim(), p_notiz: "", p_level: Number(level.value.trim()), p_stufe: Number(stufe.value), p_extras: [...sh.extras].join(",") };
        } else {
          if (!titel.value.trim()) falsch(titel, "Gib der Idee einen Namen.");
          body = { p_art: "app", p_titel: titel.value.trim(), p_notiz: notiz.value.trim(), p_level: null, p_stufe: null, p_extras: sh.kat };
        }
        if (/[\x00-\x1F\x7F]/.test(body.p_titel) || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(body.p_notiz)) throw new Meldung("Der Text enthält unerlaubte Steuerzeichen.");
        los.classList.add("is-loading");
        const id = await rest("POST", "/rest/v1/rpc/wunsch_neu", body);
        await laden();
        const w = s.wuensche.find(x => x.id === id);
        s.sheet = null; s.wArt = sh.wArt; s.wStatus = "offen";
        zeichnen();
        toast(w && w.owner !== s.ich.id ? "Den gab es schon" : "Wunsch eingetragen", w && w.owner !== s.ich.id ? "Du stimmst jetzt mit ab." : body.p_titel);
      } catch (e) { fehler.textContent = e.message; los.classList.remove("is-loading"); }
    } },
      replay ? [
        el("label", { class: "ab-field" }, el("span", null, "Level-ID"), level),
        el("label", { class: "ab-field" }, el("span", null, "Name des Levels"), titel),
        el("label", { class: "ab-field" }, el("span", null, "Schwierigkeit"), stufe),
        el("div", { class: "ab-field" }, el("span", null, "Extras"),
          el("div", { class: "ab-chips", style: { flexWrap: "wrap" } }, EXTRAS.map(([k, t]) => {
            const c = el("button", { type: "button", class: "ab-chip" + (sh.extras.has(k) ? " is-on" : ""), "aria-pressed": sh.extras.has(k) ? "true" : "false" }, t);
            c.addEventListener("click", () => { if (sh.extras.has(k)) sh.extras.delete(k); else sh.extras.add(k); c.classList.toggle("is-on"); c.setAttribute("aria-pressed", sh.extras.has(k)); });
            return c;
          }))),
        el("p", { class: "hinweis-zeile" }, "Die Level-ID steht in Geometry Dash auf der Level-Seite.")
      ] : [
        el("label", { class: "ab-field" }, el("span", null, "Name der Idee"), titel),
        el("div", { class: "ab-field" }, el("span", null, "Kategorie"),
          el("div", { class: "ab-chips", style: { flexWrap: "wrap" } }, KATEGORIEN.map(([k, t]) => {
            const c = el("button", { type: "button", class: "ab-chip" + (sh.kat === k ? " is-on" : "") }, t);
            c.addEventListener("click", () => { sh.kat = k; c.parentNode.querySelectorAll(".ab-chip").forEach(x => x.classList.toggle("is-on", x === c)); });
            return c;
          }))),
        el("label", { class: "ab-field" }, el("span", null, "Beschreibung"), notiz)
      ],
      fehler, los);
    setTimeout(() => (replay ? level : titel).focus(), 50);
    return [sheetKopf(null, replay ? "Replay wünschen" : "App wünschen", replay ? "Gibt es den Wunsch schon, stimmst du automatisch mit ab." : null), form];
  }

  function sheetAbmelden() {
    return [sheetKopf(null, "Abmelden?", "Auf diesem Gerät. Dein Konto und deine Favoriten bleiben."),
      el("div", { class: "ab-row" }, el("button", { class: "ab-btn ab-btn--danger", style: { flex: "1" }, onclick: abmelden }, sym("logout"), "Abmelden"),
        el("button", { class: "ab-btn ab-btn--ghost", onclick: () => { s.sheet = null; zeichnen(); } }, "Abbrechen"))];
  }

  // ---------- Als App installieren ----------
  // Android/Chrome meldet mit „beforeinstallprompt“, dass es installieren kann; das iPhone kennt das nicht.

  const istIPhone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const istAndroid = () => /Android/i.test(navigator.userAgent);
  const installiert = () => s.installiert || navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;

  async function installieren() {
    if (installEreignis) {
      const e = installEreignis;
      installEreignis = null;
      e.prompt();
      try { const w = await e.userChoice; if (w && w.outcome === "accepted") s.installiert = true; } catch (x) { /* abgebrochen */ }
      zeichnen();
      return;
    }
    s.sheet = { art: "anleitung", iphone: istIPhone() };
    zeichnen();
  }

  function installKarte() {
    if (installiert() || (!installEreignis && !istIPhone() && !istAndroid())) return null;
    return el("div", { class: "ab-card installieren" },
      el("div", { class: "ikon", "aria-hidden": "true" }, sym("download")),
      el("div", { style: { flex: "1", minWidth: "0" } }, el("b", null, "Als App installieren"), el("div", { class: "ab-muted", style: { fontSize: "13px" } }, "Symbol auf den Startbildschirm")),
      el("button", { class: "ab-btn ab-btn--primary ab-btn--sm", onclick: installieren }, "Installieren"));
  }

  function sheetAnleitung(sh) {
    const schritte = sh.iphone
      ? [["Unten auf ", el("b", null, "Teilen"), " tippen (Viereck mit Pfeil nach oben)"], [el("b", null, "Zum Home-Bildschirm"), " wählen (eventuell etwas nach unten wischen)"], ["Oben rechts auf ", el("b", null, "Hinzufügen"), " tippen"]]
      : [["Oben rechts auf ", el("b", null, "⋮"), " tippen"], [el("b", null, "App installieren"), " oder ", el("b", null, "Zum Startbildschirm hinzufügen"), " wählen"], [el("b", null, "Installieren"), " bestätigen"]];
    return [sheetKopf(null, sh.iphone ? "So kommt die App aufs iPhone" : "So kommt die App aufs Handy"),
      el("div", { class: "anleitung" }, el("ol", null, schritte.map(t => el("li", null, t))),
        sh.iphone ? el("p", { class: "hinweis-zeile" }, "Das geht nur in Safari. Öffne den Link sonst zuerst dort.") : null,
        el("button", { class: "ab-btn ab-btn--primary", style: { width: "100%" }, onclick: () => { s.sheet = null; zeichnen(); } }, "Verstanden"))];
  }

  // ---------- Anmelden ----------

  function fehleransicht() {
    return el("div", { class: "anmelden" }, el("div", { class: "anmelden__karte" },
      el("img", { class: "anmelden__logo", src: "icon-192.png", alt: "" }),
      el("h1", null, "Das hat nicht geklappt"),
      el("p", { class: "fehlerzeile" }, s.fehlerText || "Etwas hat nicht geklappt."),
      el("button", { class: "ab-btn ab-btn--primary", style: { width: "100%" }, onclick: async ev => {
        ev.currentTarget.classList.add("is-loading");
        try { if (!access) await erneuern(null); await laden(); s.ansicht = "app"; }
        catch (e) { s.fehlerText = e.message; s.ansicht = refresh ? "fehler" : "anmelden"; }
        zeichnen(true);
      } }, sym("refresh"), "Nochmal versuchen"),
      el("button", { class: "ab-btn ab-btn--ghost", style: { width: "100%" }, onclick: abmelden }, "Abmelden")));
  }

  function anmeldeansicht() {
    const reg = s.ansicht === "registrieren";
    const name = el("input", { class: "ab-input", type: "text", autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: 20, placeholder: "kuro" });
    const code = el("input", { class: "ab-input", type: "text", autocapitalize: "characters", spellcheck: "false", maxlength: 9, placeholder: "ABCD-2345" });
    const pw = el("input", { class: "ab-input", type: "password", autocomplete: reg ? "new-password" : "current-password" });
    const merken = el("input", { type: "checkbox", checked: speicher("ab_merken") !== "nein" });
    const fehler = el("div", { class: "fehlerzeile", role: "alert" });
    [name, code, pw].forEach(f => f.addEventListener("input", () => { fehler.textContent = ""; f.classList.remove("is-error"); }));
    const los = el("button", { class: "ab-btn ab-btn--primary", type: "submit", style: { width: "100%", height: "50px" } }, reg ? "Konto erstellen" : "Anmelden");
    const form = el("form", { onsubmit: async ev => {
      ev.preventDefault();
      fehler.textContent = "";
      const falsch = (f, t) => { f.classList.add("is-error"); f.focus(); throw new Meldung(t); };
      try {
        if (!nameOk(name.value)) falsch(name, "Der Benutzername braucht 3 bis 20 Zeichen: Buchstaben ohne Umlaute, Zahlen oder Unterstrich.");
        speicher("ab_merken", merken.checked ? null : "nein");
        los.classList.add("is-loading");
        if (reg) {
          const c = code.value.trim().toUpperCase();
          if (!/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)) falsch(code, "Der Einladungscode sieht so aus: ABCD-2345");
          if (pw.value.length < 8) falsch(pw, "Das Passwort braucht mindestens 8 Zeichen.");
          const p = JSON.stringify(await rest("POST", "/rest/v1/rpc/pruefe_anmeldung", { p_code: c, p_username: name.value.trim().toLowerCase() }, false));
          if (p.includes("code")) falsch(code, "Der Einladungscode stimmt nicht oder wurde schon benutzt.");
          if (p.includes("name")) falsch(name, "Der Benutzername ist schon vergeben.");
          sitzung(await rest("POST", "/auth/v1/signup", { email: mail(name.value), password: pw.value, data: { username: name.value.trim().toLowerCase(), name: name.value.trim(), invite: c } }, false), merken.checked);
        } else {
          if (!pw.value) falsch(pw, "Gib dein Passwort ein.");
          sitzung(await rest("POST", "/auth/v1/token?grant_type=password", { email: mail(name.value), password: pw.value }, false), merken.checked);
        }
        await laden();
        s.ansicht = "app";
        if (!location.hash) location.hash = "#/start";
        s.route = route();
        zeichnen(true);
      } catch (e) { fehler.textContent = e.message; los.classList.remove("is-loading"); }
    } },
      el("label", { class: "ab-field" }, el("span", null, "Benutzername"), name),
      reg ? el("label", { class: "ab-field" }, el("span", null, "Einladungscode"), code) : null,
      el("label", { class: "ab-field" }, el("span", null, reg ? "Passwort (mindestens 8 Zeichen)" : "Passwort"), pw),
      el("label", { class: "haken" }, merken, "Angemeldet bleiben"),
      fehler, los);
    return el("div", { class: "anmelden" }, el("div", { class: "anmelden__karte" },
      el("img", { class: "anmelden__logo", src: "icon-192.png", alt: "" }),
      el("div", null, el("h1", null, reg ? "Konto erstellen" : "Willkommen"),
        el("p", { class: "ab-muted", style: { margin: "4px 0 0" } }, reg ? "Mit dem Einladungscode von einem Freund." : "Melde dich mit deinem App-Box-Konto an.")),
      installKarte(),
      form,
      el("button", { class: "ab-btn ab-btn--ghost", style: { width: "100%" }, onclick: () => { s.ansicht = reg ? "anmelden" : "registrieren"; zeichnen(); } },
        reg ? "Ich habe schon ein Konto" : "Ich habe einen Einladungscode")));
  }

  start();
})();
