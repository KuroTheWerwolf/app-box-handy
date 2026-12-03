// App-Box fürs Handy (iPhone und Android) als Web-App.
// Liest dieselbe Datenbank wie die App-Box am PC und prüft genauso: die Vertrauensliste mit dem Wurzelschlüssel,
// jede App und jedes Replay mit der Unterschrift des Hochladers. Am Handy wird nie ein Schlüssel gesetzt
// (kein setze_schluessel), sonst würde der Schlüssel des PCs ersetzt.
"use strict";
(() => {
  const C = window.APPBOX;
  const STUFEN = ["Auto", "Easy", "Normal", "Hard", "Harder", "Insane", "Easy Demon", "Medium Demon", "Hard Demon", "Insane Demon", "Extreme Demon"];
  const AVATAR = ["#2F6BFF", "#8B5CF6", "#0F8F72", "#B4541A", "#B83280", "#2B7A9E"];
  const EXTRAS = [["op", "ohne Practice"], ["240", "240 FPS"], ["360", "360 FPS"], ["coins", "mit Coins"]];
  const KATEGORIEN = [["spiele", "Spiele"], ["werkzeug", "Werkzeug"], ["gd", "Geometry Dash"], ["sonst", "Sonstiges"]];

  const s = {
    ansicht: "anmelden", tab: "neu", ich: null, profile: [], apps: [], appBox: null, replays: [], wuensche: [], codes: null,
    wArt: "replay", wForm: false, wKat: "sonst", wExtras: new Set(), suche: "", frage: null, geladen: 0, laedt: false
  };
  let access = null, refresh = speicher("ab_refresh"), erneuerung = null;

  // ---- Als App installieren ----
  // Android/Chrome meldet mit „beforeinstallprompt“, dass es installieren kann; dann öffnet der Knopf direkt das Fenster.
  // Das iPhone kennt das nicht: Dort zeigt der Knopf, wie es über „Teilen“ → „Zum Home-Bildschirm“ geht.
  let installEreignis = null;
  // Nur in der App neu zeichnen: auf der Anmeldeseite würde das Neuzeichnen schon Getipptes löschen
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEreignis = e; if (s.ansicht === "app") zeichnen(); });
  window.addEventListener("appinstalled", () => { installEreignis = null; s.installiert = true; s.anleitung = null; zeichnen(); toast("App-Box ist jetzt auf deinem Startbildschirm."); });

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
    s.anleitung = istIPhone() ? "iphone" : "android";
    zeichnen();
  }

  function installKarte() {
    if (installiert() || (!installEreignis && !istIPhone() && !istAndroid())) return null;
    return el("div", { class: "karte zeile installieren" },
      el("div", { class: "ikon", "aria-hidden": "true" }, "⬇"),
      el("div", { class: "mitte" }, el("div", { class: "name" }, "Als App installieren"), el("div", { class: "klein" }, "Symbol auf den Startbildschirm")),
      el("button", { class: "knopf haupt klein", onclick: installieren }, "Installieren"));
  }

  function anleitung() {
    if (!s.anleitung) return null;
    const iphone = s.anleitung === "iphone";
    const schritte = iphone
      ? [["Unten auf ", el("b", null, "Teilen"), " tippen (Viereck mit Pfeil nach oben)"], [el("b", null, "Zum Home-Bildschirm"), " wählen (eventuell etwas nach unten wischen)"], ["Oben rechts auf ", el("b", null, "Hinzufügen"), " tippen"]]
      : [["Oben rechts auf ", el("b", null, "⋮"), " tippen"], [el("b", null, "App installieren"), " oder ", el("b", null, "Zum Startbildschirm hinzufügen"), " wählen"], [el("b", null, "Installieren"), " bestätigen"]];
    return el("div", { class: "anleitung-hinter", onclick: ev => { if (ev.target === ev.currentTarget) { s.anleitung = null; zeichnen(); } } },
      el("div", { class: "anleitung" + (iphone ? " unten" : " oben"), role: "dialog", "aria-label": "So kommt die App auf den Startbildschirm" },
        el("div", { class: "name" }, iphone ? "So kommt die App aufs iPhone" : "So kommt die App aufs Handy"),
        el("ol", null, schritte.map(t => el("li", null, t))),
        iphone ? el("p", { class: "klein" }, "Das geht nur in Safari. Öffne den Link sonst zuerst dort.") : null,
        el("button", { class: "knopf haupt breit", onclick: () => { s.anleitung = null; zeichnen(); } }, "Verstanden")),
      el("div", { class: "pfeil " + (iphone ? "unten" : "oben"), "aria-hidden": "true" }, iphone ? "↓" : "↑"));
  }

  // ---- Kleinigkeiten ----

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

  class Meldung extends Error {}

  function toast(text) {
    document.querySelectorAll(".toast").forEach(t => t.remove());
    const t = el("div", { class: "toast", role: "status" }, text);
    document.body.append(t);
    setTimeout(() => t.remove(), 3500);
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

  const stamm = n => n.replace(/\.gdr2?$/i, "");
  const profil = id => s.profile.find(p => p.id === id);
  const nameVon = id => { const p = profil(id); return p ? (p.name || p.username) : "jemandem"; };

  function avatar(p, groesse) {
    const i = p ? (p.farbe >= 0 ? p.farbe : [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0)) % AVATAR.length : 0;
    const a = el("div", { class: "avatar", style: { background: AVATAR[i] } }, ((p && (p.name || p.username)) || "?").slice(0, 1).toUpperCase());
    if (groesse) Object.assign(a.style, { width: groesse + "px", height: groesse + "px" });
    return a;
  }

  // Schwierigkeit als Bild wie in der App-Box am PC; ohne bekannte Stufe ein leerer Ring
  const BILDER = ["auto", "easy", "normal", "hard", "harder", "insane", "easy_demon", "medium_demon", "hard_demon", "insane_demon", "extreme_demon"];
  function ring(stufe) {
    if (stufe >= 0 && stufe < BILDER.length) return el("img", { class: "stufe", src: "stufen/" + BILDER[stufe] + ".png", alt: STUFEN[stufe], width: 40, height: 40 });
    return el("div", { class: "ring", "aria-hidden": "true" });
  }

  // ---- Server ----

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

  function sitzung(d) {
    if (!d || !d.access_token || !d.refresh_token) throw new Meldung("Die Anmeldung wurde nicht bestätigt.");
    access = d.access_token; refresh = d.refresh_token;
    speicher("ab_refresh", refresh);
  }

  async function erneuern(alt) {
    if (erneuerung) return erneuerung;
    if (alt && access !== alt) return; // hat inzwischen eine andere Anfrage erledigt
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

  // ---- Unterschriften (RSA-3072, SHA-256, PKCS#1 v1.5 – wie Schluessel.Pruefen in der App-Box) ----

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

  // ---- Laden ----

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

  async function appLesen(z, v) {
    let m;
    try { m = JSON.parse(z.manifest); } catch (e) { return null; }
    const e = (v.liste || []).find(x => x.id === z.owner);
    if (!e || !await pruefen(e.pub, z.manifest, z.sig)) return null;
    if (m.art !== "app" || m.id !== z.id || m.von !== z.owner || !z.id.startsWith(z.owner + "/")) return null;
    if (!m.name || m.name.length > 30 || !/^\d{1,6}(\.\d{1,6}){0,3}$/.test(m.version || "")) return null;
    if (!/^[0-9A-F]{64}$/.test(m.sha256 || "") || !(m.groesse > 0) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.(exe|msi|geode)$/i.test(m.datei || "")) return null;
    const mod = /\.geode$/i.test(m.datei);
    if (mod !== !!m.mod) return null;
    return { id: z.id, owner: z.owner, name: m.name, version: m.version, neu: m.neu || "", datum: m.datum || "", icon: m.icon || "", farbe: m.farbe | 0, mod, uploader: e.name };
  }

  async function replayLesen(z, v) {
    const e = (v.liste || []).find(x => x.id === z.owner);
    if (!e || !/^[0-9A-F]{64}$/.test(z.sha || "") || !(z.groesse >= 1) || !/\.gdr2?$/i.test(z.name || "")) return null;
    if (!await pruefen(e.pub, "replay\n" + z.owner + "\n" + z.name + "\n" + z.sha + "\n" + z.groesse, z.sig)) return null;
    const st = z.stufe >= 0 && z.stufe < STUFEN.length ? z.stufe : 0;
    return { id: z.id, owner: z.owner, name: z.name, sha: z.sha, groesse: z.groesse, stufe: st, level: z.level_id || 0, datum: new Date(z.created_at), uploader: e.name };
  }

  async function laden() {
    let pj;
    try { pj = await rest("GET", "/rest/v1/profiles?select=id,username,name,role,farbe&order=created_at"); }
    catch (e) { if (!/does not exist|farbe/.test(e.message)) throw e; pj = await rest("GET", "/rest/v1/profiles?select=id,username,name,role&order=created_at"); }
    const [tj, aj] = await Promise.all([rest("GET", "/rest/v1/trust?select=version,doc,sig"), rest("GET", "/rest/v1/apps?select=id,owner,manifest,sig&order=updated_at.desc")]);
    const ich = pj.find(p => p.id === uid());
    if (!ich) throw new Meldung("Dein Konto wurde entfernt.");
    const v = await vertrauen(tj);

    const rz = [];
    for (let von = 0; ; von += 500) {
      const t = await rest("GET", "/rest/v1/replays?select=id,owner,name,stufe,sha,groesse,sig,created_at,level_id&order=created_at.desc&limit=500&offset=" + von);
      rz.push(...t);
      if (t.length < 500) break;
    }
    let wz = [], sz = [];
    try {
      [wz, sz] = await Promise.all([
        rest("GET", "/rest/v1/wuensche?select=id,owner,art,titel,notiz,level_id,stufe,extras,status,erledigt_at,created_at&order=created_at.desc&limit=2000"),
        rest("GET", "/rest/v1/wunsch_stimmen?select=wunsch,wer&limit=50000")]);
    } catch (e) { if (!/does not exist|schema cache/.test(e.message)) throw e; }

    const apps = (await Promise.all(aj.map(z => appLesen(z, v)))).filter(Boolean);
    const box = v.appbox && v.appbox.id;
    const wuensche = wz.filter(w => w.art === "replay" || w.art === "app").map(w => ({
      id: w.id, owner: w.owner, art: w.art, titel: w.titel, notiz: w.notiz || "", level: w.level_id || 0, stufe: w.stufe == null ? -1 : w.stufe,
      extras: w.extras || "", status: w.status || "offen", datum: new Date(w.created_at), erledigt: w.erledigt_at ? new Date(w.erledigt_at) : null, stimmen: new Set()
    }));
    const nach = new Map(wuensche.map(w => [w.id, w]));
    for (const x of sz) { const w = nach.get(x.wunsch); if (w) w.stimmen.add(x.wer); }

    s.profile = pj.map(p => ({ id: p.id, username: p.username, name: p.name, role: p.role, farbe: p.farbe == null ? -1 : p.farbe }));
    s.ich = s.profile.find(p => p.id === ich.id);
    s.appBox = box ? apps.find(a => a.id === box) || null : null;
    s.apps = apps.filter(a => a.id !== box);
    s.replays = (await Promise.all(rz.map(z => replayLesen(z, v)))).filter(Boolean);
    s.wuensche = wuensche;
    s.geladen = Date.now();
  }

  // ---- Ablauf ----

  async function start() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    if (refresh) {
      try { await erneuern(null); await laden(); s.ansicht = "app"; }
      catch (e) { s.ansicht = refresh ? "fehler" : "anmelden"; s.fehlerText = e.message; }
    }
    zeichnen();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && s.ansicht === "app" && Date.now() - s.geladen > 120000) neuLaden(true);
    });
  }

  async function neuLaden(still) {
    if (s.laedt) return;
    s.laedt = true;
    if (!still) zeichnen();
    try { await laden(); if (s.tab === "mit" && s.ich.role === "owner") await codesLaden(); }
    catch (e) { if (!still) toast(e.message); if (!refresh) { s.ansicht = "anmelden"; } }
    finally { s.laedt = false; zeichnen(); }
  }

  async function abmelden() {
    try { await rest("POST", "/auth/v1/logout?scope=local", {}, true); } catch (e) { /* offline: trotzdem hier abmelden */ }
    access = refresh = null;
    speicher("ab_refresh", null);
    Object.assign(s, { ansicht: "anmelden", ich: null, profile: [], apps: [], replays: [], wuensche: [], codes: null, tab: "neu" });
    zeichnen();
  }

  // ---- Ansichten ----

  function zeichnen() {
    const app = document.getElementById("app");
    const scroll = window.scrollY;
    app.replaceChildren(s.ansicht === "app" ? hauptansicht() : s.ansicht === "fehler" ? fehleransicht() : anmeldeansicht());
    const a = anleitung();
    if (a) app.append(a);
    if (s.ansicht === "app") window.scrollTo(0, scroll);
  }

  function fehleransicht() {
    return el("div", { class: "anmelden" },
      el("img", { class: "logo", src: "icon-192.png", alt: "" }),
      el("h1", null, "App-Box"),
      el("p", { class: "fehler" }, s.fehlerText || "Etwas hat nicht geklappt."),
      el("button", { class: "knopf haupt breit", onclick: async ev => {
        ev.currentTarget.disabled = true;
        try { if (!access) await erneuern(null); await laden(); s.ansicht = "app"; }
        catch (e) { s.fehlerText = e.message; s.ansicht = refresh ? "fehler" : "anmelden"; }
        zeichnen();
      } }, "Nochmal versuchen"),
      el("button", { class: "link", onclick: abmelden }, "Abmelden"));
  }

  function anmeldeansicht() {
    const reg = s.ansicht === "registrieren";
    const name = el("input", { type: "text", autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: 20, placeholder: "z. B. kuro" });
    const code = el("input", { type: "text", autocapitalize: "characters", spellcheck: "false", maxlength: 9, placeholder: "ABCD-2345" });
    const pw = el("input", { type: "password", autocomplete: reg ? "new-password" : "current-password" });
    const fehler = el("div", { class: "fehler", role: "alert" });
    const los = el("button", { class: "knopf haupt breit", type: "submit" }, reg ? "Konto erstellen" : "Anmelden");
    const form = el("form", {
      onsubmit: async ev => {
        ev.preventDefault();
        fehler.textContent = "";
        if (!nameOk(name.value)) { fehler.textContent = "Der Benutzername braucht 3 bis 20 Zeichen: Buchstaben ohne Umlaute, Zahlen oder Unterstrich."; return; }
        los.disabled = true;
        try {
          if (reg) {
            const c = code.value.trim().toUpperCase();
            if (!/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)) throw new Meldung("Der Einladungscode sieht so aus: ABCD-2345");
            if (pw.value.length < 8) throw new Meldung("Das Passwort braucht mindestens 8 Zeichen.");
            const p = JSON.stringify(await rest("POST", "/rest/v1/rpc/pruefe_anmeldung", { p_code: c, p_username: name.value.trim().toLowerCase() }, false));
            if (p.includes("code")) throw new Meldung("Der Einladungscode stimmt nicht oder wurde schon benutzt.");
            if (p.includes("name")) throw new Meldung("Der Benutzername ist schon vergeben.");
            sitzung(await rest("POST", "/auth/v1/signup", { email: mail(name.value), password: pw.value,
              data: { username: name.value.trim().toLowerCase(), name: name.value.trim(), invite: c } }, false));
          } else {
            if (!pw.value) throw new Meldung("Gib dein Passwort ein.");
            sitzung(await rest("POST", "/auth/v1/token?grant_type=password", { email: mail(name.value), password: pw.value }, false));
          }
          await laden();
          s.ansicht = "app"; s.tab = "neu";
          zeichnen();
        } catch (e) { fehler.textContent = e.message; los.disabled = false; }
      }
    },
      el("label", { class: "feld" }, el("span", null, "Benutzername"), name),
      reg ? el("label", { class: "feld" }, el("span", null, "Einladungscode"), code) : null,
      el("label", { class: "feld" }, el("span", null, reg ? "Passwort (mindestens 8 Zeichen)" : "Passwort"), pw),
      fehler, los);
    return el("div", { class: "anmelden" },
      el("img", { class: "logo", src: "icon-192.png", alt: "" }),
      el("h1", null, "App-Box"),
      el("p", { class: "unter" }, "Apps von Freunden für Freunde"),
      installKarte(),
      form,
      el("button", { class: "link", onclick: () => { s.ansicht = reg ? "anmelden" : "registrieren"; zeichnen(); } },
        reg ? "Ich habe schon ein Konto" : "Ich habe einen Einladungscode"));
  }

  function hauptansicht() {
    const tabs = [["neu", "✦", "Neu"], ["apps", "▦", "Apps"], ["rep", "▶", "Replays"], ["wish", "♥", "Wünsche"]];
    if (s.ich.role === "owner") tabs.push(["mit", "☺", "Leute"]);
    const inhalt = { neu: seiteNeu, apps: seiteApps, rep: seiteReplays, wish: seiteWuensche, mit: seiteLeute }[s.tab] || seiteNeu;
    return el("div", null,
      el("main", { class: "seite" }, inhalt()),
      el("nav", { class: "leiste", "aria-label": "Bereiche" }, tabs.map(([k, sym, t]) =>
        el("button", { class: s.tab === k ? "an" : "", "aria-current": s.tab === k ? "page" : null,
          onclick: () => { s.tab = k; s.frage = null; window.scrollTo(0, 0); if (k === "mit" && !s.codes) codesLaden().then(zeichnen, e => toast(e.message)); zeichnen(); } },
          el("span", { class: "sym", "aria-hidden": "true" }, sym), t))));
  }

  function kopf(titel, ...rechts) {
    return el("div", { class: "kopf" }, el("h1", null, titel), el("div", { class: "zeile" },
      ...rechts, el("button", { class: "knopf klein", onclick: () => neuLaden(false), "aria-label": "Neu laden", disabled: s.laedt }, s.laedt ? "…" : "↻")));
  }

  // Neu
  function seiteNeu() {
    const offen = s.wuensche.filter(w => w.status !== "erledigt").length;
    const reps = [...s.replays].sort((a, b) => b.datum - a.datum).slice(0, 5);
    const erfuellt = s.wuensche.filter(w => w.erledigt).sort((a, b) => b.erledigt - a.erledigt).slice(0, 3);
    return el("div", null,
      kopf("Neu"),
      installKarte(),
      el("div", { class: "gruss" },
        el("div", { style: { fontSize: "19px", fontWeight: "650" } }, "Hallo " + (s.ich.name || s.ich.username)),
        el("div", { class: "klein" }, s.apps.length + " Apps · " + s.replays.length + " Replays · " + offen + " offene Wünsche")),
      s.appBox ? el("div", { class: "karte zeile" }, el("div", { class: "ikon" }, "⬇"),
        el("div", { class: "mitte" }, el("div", { class: "name" }, "App-Box " + s.appBox.version + " für den PC"),
          el("div", { class: "klein" }, s.appBox.neu || "Aktualisieren geht in der App-Box am PC."))) : null,
      el("h2", null, "Apps und Updates"),
      s.apps.length ? s.apps.slice(0, 4).map(appZeile) : el("div", { class: "leer" }, "Noch keine Apps."),
      el("h2", null, "Neue Replays"),
      reps.length ? reps.map(replayZeile) : el("div", { class: "leer" }, "Noch keine Replays."),
      erfuellt.length ? [el("h2", null, "Wünsche erfüllt"), erfuellt.map(w => el("div", { class: "karte zeile" },
        w.art === "replay" ? ring(w.stufe) : el("div", { class: "ikon" }, "★"),
        el("div", { class: "mitte" }, el("div", { class: "name" }, w.titel), el("div", { class: "klein" }, "erfüllt " + wann(w.erledigt))),
        el("span", { class: "marke erfuellt" }, "Erfüllt")))] : null,
      el("div", { style: { textAlign: "center", marginTop: "26px" } },
        el("div", { class: "klein" }, "Angemeldet als " + s.ich.username),
        el("button", { class: "link", onclick: abmelden }, "Abmelden")));
  }

  // Apps
  function appIkon(a) {
    const i = el("div", { class: "ikon" });
    if (a.icon && /^[A-Za-z0-9+/=]+$/.test(a.icon)) i.append(el("img", { src: "data:image/png;base64," + a.icon, alt: "" }));
    else { i.textContent = a.name.slice(0, 1).toUpperCase(); i.style.background = AVATAR[a.farbe % AVATAR.length]; }
    return i;
  }

  function appZeile(a) {
    return el("div", { class: "karte zeile" }, appIkon(a),
      el("div", { class: "mitte" },
        el("div", { class: "name" }, a.name + " " + a.version),
        el("div", { class: "klein" }, (a.neu ? a.neu + " · " : "") + "von " + a.uploader + (a.datum ? " · " + a.datum : ""))),
      el("span", { class: a.mod ? "marke mod" : "marke pc" }, a.mod ? "GD-Mod" : "Windows"));
  }

  function seiteApps() {
    return el("div", null,
      kopf("Apps"),
      el("p", { class: "klein" }, "Alle Apps laufen auf Windows. Installieren und aktualisieren geht am PC in der App-Box, Mods für Geometry Dash genauso."),
      s.apps.length ? s.apps.map(appZeile) : el("div", { class: "leer" }, "Noch keine Apps."));
  }

  // Replays
  function replayZeile(r) {
    const knopf = el("button", { class: "knopf klein", "aria-label": "Herunterladen: " + stamm(r.name) }, "⬇");
    knopf.addEventListener("click", () => replayLaden(r, knopf));
    return el("div", { class: "karte zeile" }, ring(r.stufe),
      el("div", { class: "mitte" },
        el("div", { class: "name" }, stamm(r.name)),
        el("div", { class: "klein" }, STUFEN[r.stufe] + (r.level ? " · ID " + r.level : "") + " · von " + r.uploader + " · " + wann(r.datum))),
      knopf);
  }

  async function replayLaden(r, knopf) {
    knopf.disabled = true; knopf.textContent = "…";
    try {
      const l = await rest("GET", "/rest/v1/replays?select=daten&id=eq." + encodeURIComponent(r.id));
      if (!l.length || !l[0].daten) throw new Meldung("Das Replay gibt es nicht mehr.");
      const b = b64(l[0].daten);
      if (b.length !== r.groesse || await sha256(b) !== r.sha) throw new Meldung("Die Datei wurde verändert. Sie wurde verworfen.");
      const url = URL.createObjectURL(new Blob([b], { type: "application/octet-stream" }));
      const a = el("a", { href: url, download: r.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast("Geprüft und gespeichert: " + r.name);
    } catch (e) { toast(e.message); }
    finally { knopf.disabled = false; knopf.textContent = "⬇"; }
  }

  function seiteReplays() {
    const q = s.suche.trim().toLowerCase();
    const liste = [...s.replays].filter(r => !q || r.name.toLowerCase().includes(q) || String(r.level) === q).sort((a, b) => b.datum - a.datum);
    const suche = el("input", { type: "search", placeholder: "Level oder ID suchen", value: s.suche, "aria-label": "Replays suchen" });
    const ziel = el("div", null, liste.slice(0, 200).map(replayZeile));
    suche.addEventListener("input", () => {
      s.suche = suche.value;
      const q2 = s.suche.trim().toLowerCase();
      ziel.replaceChildren(...[...s.replays].filter(r => !q2 || r.name.toLowerCase().includes(q2) || String(r.level) === q2)
        .sort((a, b) => b.datum - a.datum).slice(0, 200).map(replayZeile));
      if (!ziel.children.length) ziel.append(el("div", { class: "leer" }, "Nichts gefunden."));
    });
    if (!liste.length) ziel.append(el("div", { class: "leer" }, q ? "Nichts gefunden." : "Noch keine Replays."));
    return el("div", null, kopf("Replays"), suche, el("div", { style: { height: "10px" } }), ziel,
      el("p", { class: "klein" }, "Heruntergeladene Replays sind vorher auf ihre Unterschrift geprüft."));
  }

  // Wünsche
  const anzahl = w => w.stimmen.size + (w.stimmen.has(w.owner) ? 0 : 1);

  function seiteWuensche() {
    const alle = s.wuensche.filter(w => w.art === s.wArt);
    const offen = alle.filter(w => w.status !== "erledigt").sort((a, b) => anzahl(b) - anzahl(a) || b.datum - a.datum);
    const fertig = alle.filter(w => w.status === "erledigt").sort((a, b) => (b.erledigt || 0) - (a.erledigt || 0)).slice(0, 20);
    return el("div", null,
      kopf("Wünsche", el("button", { class: "knopf haupt klein", onclick: () => { s.wForm = !s.wForm; zeichnen(); } }, s.wForm ? "Schließen" : "+ Wünschen")),
      el("div", { class: "chips", role: "tablist" },
        [["replay", "Replays"], ["app", "Apps"]].map(([k, t]) => el("button", { class: "chip" + (s.wArt === k ? " an" : ""), role: "tab", "aria-selected": s.wArt === k ? "true" : "false",
          onclick: () => { s.wArt = k; s.frage = null; zeichnen(); } }, t))),
      s.wForm ? wunschForm() : null,
      offen.length ? offen.map(wunschZeile) : el("div", { class: "leer" }, s.wArt === "replay" ? "Noch keine Replay-Wünsche." : "Noch keine App-Wünsche."),
      fertig.length ? [el("h2", null, "Erfüllt"), fertig.map(wunschZeile)] : null);
  }

  function wunschZeile(w) {
    const meins = w.owner === s.ich.id, chef = s.ich.role === "owner", offen = w.status !== "erledigt";
    const kat = KATEGORIEN.find(k => k[0] === w.extras);
    const extras = w.art === "replay" ? EXTRAS.filter(e => w.extras.split(",").includes(e[0])).map(e => e[1]).join(", ") : "";
    const info = w.art === "replay"
      ? (w.stufe >= 0 ? STUFEN[w.stufe] : "") + (w.level ? " · ID " + w.level : "") + (extras ? " · " + extras : "") + " · von " + nameVon(w.owner)
      : (kat ? kat[1] : "Sonstiges") + " · von " + nameVon(w.owner) + (w.notiz ? " · " + w.notiz : "");
    const rechts = [];
    if (offen && !meins) {
      const an = w.stimmen.has(s.ich.id);
      rechts.push(el("button", { class: "herz" + (an ? " an" : ""), "aria-pressed": an ? "true" : "false", "aria-label": (an ? "Stimme zurücknehmen: " : "Ich auch: ") + w.titel,
        onclick: async ev => {
          ev.currentTarget.disabled = true;
          try { await rest("POST", "/rest/v1/rpc/wunsch_stimme", { p_id: w.id, p_an: !an }); if (an) w.stimmen.delete(s.ich.id); else w.stimmen.add(s.ich.id); }
          catch (e) { toast(e.message); }
          zeichnen();
        } }, el("b", null, an ? "♥" : "♡"), String(anzahl(w))));
    } else if (offen) rechts.push(el("div", { class: "herz an", "aria-label": anzahl(w) + " wünschen sich das" }, el("b", null, "♥"), String(anzahl(w))));
    else rechts.push(el("span", { class: "marke erfuellt" }, "Erfüllt"));
    const zeile = el("div", { class: "karte" }, el("div", { class: "zeile" },
      w.art === "replay" ? ring(w.stufe) : el("div", { class: "ikon" }, "★"),
      el("div", { class: "mitte" }, el("div", { class: "name" }, w.titel), el("div", { class: "klein" }, info)),
      rechts));
    if (meins || chef) {
      const sicher = s.frage === w.id;
      zeile.append(el("div", { style: { textAlign: "right" } },
        el("button", { class: "link", style: { color: "var(--rot)", fontSize: "13px" }, onclick: async () => {
          if (!sicher) { s.frage = w.id; zeichnen(); return; }
          s.frage = null;
          try { await rest("POST", "/rest/v1/rpc/wunsch_loeschen", { p_id: w.id }); s.wuensche = s.wuensche.filter(x => x !== w); toast("Wunsch gelöscht."); }
          catch (e) { toast(e.message); }
          zeichnen();
        } }, sicher ? "Wirklich löschen?" : "Löschen")));
    }
    return zeile;
  }

  function wunschForm() {
    const replay = s.wArt === "replay";
    const fehler = el("div", { class: "fehler", role: "alert" });
    const titel = el("input", { type: "text", maxlength: replay ? 60 : 40, placeholder: replay ? "z. B. Bloodbath" : "z. B. Musik-Player" });
    const level = el("input", { type: "text", inputmode: "numeric", maxlength: 10, placeholder: "z. B. 10565740" });
    const stufe = el("select", null, el("option", { value: "" }, "Bitte wählen"), STUFEN.map((t, i) => el("option", { value: String(i) }, t)));
    const notiz = el("textarea", { maxlength: 300, placeholder: "Was soll die App können?" });
    const los = el("button", { class: "knopf haupt breit", type: "submit" }, "Wunsch eintragen");
    const form = el("form", {
      class: "karte", onsubmit: async ev => {
        ev.preventDefault();
        fehler.textContent = "";
        try {
          const t = titel.value.trim();
          if (!t) throw new Meldung(replay ? "Gib den Namen des Levels ein." : "Gib der Idee einen Namen.");
          if (/[\x00-\x1F\x7F]/.test(t) || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(notiz.value)) throw new Meldung("Der Text enthält unerlaubte Steuerzeichen.");
          let body;
          if (replay) {
            if (!/^[1-9][0-9]{0,9}$/.test(level.value.trim())) throw new Meldung("Gib eine gültige Level-ID ein: nur Zahlen, höchstens 10 Stellen.");
            if (stufe.value === "") throw new Meldung("Wähl die Schwierigkeit.");
            body = { p_art: "replay", p_titel: t, p_notiz: "", p_level: Number(level.value.trim()), p_stufe: Number(stufe.value), p_extras: [...s.wExtras].join(",") };
          } else {
            if (notiz.value.trim().length > 300) throw new Meldung("Der Text ist zu lang (höchstens 300 Zeichen).");
            body = { p_art: "app", p_titel: t, p_notiz: notiz.value.trim(), p_level: null, p_stufe: null, p_extras: s.wKat };
          }
          los.disabled = true;
          const id = await rest("POST", "/rest/v1/rpc/wunsch_neu", body);
          await laden();
          const w = s.wuensche.find(x => x.id === id);
          s.wForm = false; s.wExtras = new Set();
          zeichnen();
          toast(w && w.owner !== s.ich.id ? "Den gab es schon. Du stimmst jetzt mit ab." : "Wunsch eingetragen.");
        } catch (e) { fehler.textContent = e.message; los.disabled = false; }
      }
    },
      el("div", { class: "name" }, replay ? "Replay wünschen" : "App wünschen"),
      replay ? [
        el("label", { class: "feld" }, el("span", null, "Level-ID"), level),
        el("label", { class: "feld" }, el("span", null, "Name des Levels"), titel),
        el("label", { class: "feld" }, el("span", null, "Schwierigkeit"), stufe),
        el("div", { class: "feld" }, el("span", { class: "klein" }, "Extras"),
          EXTRAS.map(([k, t]) => {
            const c = el("input", { type: "checkbox", checked: s.wExtras.has(k) });
            c.addEventListener("change", () => { if (c.checked) s.wExtras.add(k); else s.wExtras.delete(k); });
            return el("label", { class: "haken" }, c, t);
          })),
        el("p", { class: "klein" }, "Die Level-ID steht in Geometry Dash auf der Level-Seite.")
      ] : [
        el("label", { class: "feld" }, el("span", null, "Name der Idee"), titel),
        el("div", { class: "chips" }, KATEGORIEN.map(([k, t]) => el("button", { type: "button", class: "chip" + (s.wKat === k ? " an" : ""),
          onclick: ev => { s.wKat = k; ev.currentTarget.parentNode.querySelectorAll(".chip").forEach(x => x.classList.toggle("an", x === ev.currentTarget)); } }, t))),
        el("label", { class: "feld" }, el("span", null, "Beschreibung"), notiz)
      ],
      fehler, los);
    return form;
  }

  // Leute (nur Besitzer)
  async function codesLaden() {
    const l = await rest("GET", "/rest/v1/invites?select=code&used=eq.false&order=created_at");
    s.codes = l.map(x => x.code);
  }

  function neuerCode() {
    const z = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const b = crypto.getRandomValues(new Uint8Array(8));
    let c = "";
    for (let i = 0; i < 8; i++) { if (i === 4) c += "-"; c += z[b[i] % 32]; }
    return c;
  }

  function seiteLeute() {
    if (s.ich.role !== "owner") return el("div", { class: "leer" }, "Nur für den Besitzer.");
    const rollen = { owner: "Besitzer", admin: "Admin", member: "Mitglied" };
    return el("div", null,
      kopf("Leute"),
      el("div", { class: "karte" },
        el("div", { class: "name" }, "Einladungscodes"),
        s.codes == null ? el("div", { class: "klein" }, "Wird geladen…")
          : s.codes.length ? s.codes.map(c => el("div", { class: "zeile", style: { margin: "8px 0" } },
            el("div", { class: "mitte", style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "17px", letterSpacing: ".06em" } }, c),
            el("button", { class: "knopf klein", onclick: async () => {
              try { await navigator.clipboard.writeText(c); toast("Code kopiert."); } catch (e) { toast("Kopieren ging nicht. Halte den Code gedrückt."); }
            } }, "Kopieren"),
            el("button", { class: "knopf klein rot", onclick: async () => {
              if (s.frage !== c) { s.frage = c; zeichnen(); return; }
              s.frage = null;
              try { await rest("DELETE", "/rest/v1/invites?code=eq." + encodeURIComponent(c)); await codesLaden(); } catch (e) { toast(e.message); }
              zeichnen();
            } }, s.frage === c ? "Sicher?" : "Löschen")))
            : el("div", { class: "klein", style: { margin: "6px 0" } }, "Keine offenen Codes."),
        el("button", { class: "knopf haupt breit", style: { marginTop: "8px" }, onclick: async ev => {
          ev.currentTarget.disabled = true;
          try { await rest("POST", "/rest/v1/invites", { code: neuerCode() }, true, "return=minimal"); await codesLaden(); toast("Neuer Code erstellt."); }
          catch (e) { toast(e.message); }
          zeichnen();
        } }, "Neuer Code")),
      el("h2", null, "Mitglieder (" + s.profile.length + ")"),
      s.profile.map(p => el("div", { class: "karte zeile" }, avatar(p),
        el("div", { class: "mitte" }, el("div", { class: "name" }, p.name || p.username), el("div", { class: "klein" }, "@" + p.username)),
        el("span", { class: "marke " + (rollen[p.role] ? p.role : "member") }, rollen[p.role] || "Mitglied"))),
      el("p", { class: "klein" }, "Admins ernennen oder Rechte entziehen geht nur am PC, weil dort der Wurzelschlüssel liegt."));
  }

  start();
})();
