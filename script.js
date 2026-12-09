(function () {
  // The ceremony is listed at 11:00 AM Sri Lanka time (UTC+05:30).
  const target = new Date("2027-01-19T11:00:00+05:30").getTime();
  const fields = {
    days: document.getElementById("days"),
    hours: document.getElementById("hours"),
    minutes: document.getElementById("minutes"),
    seconds: document.getElementById("seconds")
  };
  const note = document.getElementById("countdown-note");

  function updateCountdown() {
    const now = Date.now();
    let remaining = target - now;
    if (remaining <= 0) {
      Object.values(fields).forEach((field) => { field.textContent = "0"; });
      note.textContent = "Today is the day — we look forward to celebrating with you!";
      return;
    }
    const day = 24 * 60 * 60 * 1000;
    const hour = 60 * 60 * 1000;
    const minute = 60 * 1000;
    fields.days.textContent = Math.floor(remaining / day);
    remaining %= day;
    fields.hours.textContent = Math.floor(remaining / hour);
    remaining %= hour;
    fields.minutes.textContent = Math.floor(remaining / minute);
    fields.seconds.textContent = Math.floor((remaining % minute) / 1000);
    note.textContent = "We can’t wait to celebrate with you.";
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);
})();

(function () {
  // Paste your Google Apps Script web app URL here (see README.md, "RSVP responses in Google Sheets").
  const RSVP_ENDPOINT = "https://script.google.com/macros/s/AKfycbwjhBerAojHqmmt5mtpa3AeXX97kRODmJPgIdAtGhBUR7uw_tuDHmW8sc14RW8tvt8h/exec";

  const form = document.getElementById("rsvp-form");
  if (!form) return;
  const status = document.getElementById("rsvp-status");
  const button = document.getElementById("rsvp-submit");
  const show = (msg, cls) => { status.textContent = msg; status.className = "rsvp-status " + cls; };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = (data.get("fullname") || "").toString().trim();
    if (!name) { show("Please enter your full name.", "err"); return; }
    if (!data.get("attendance")) { show("Please choose one of the options.", "err"); return; }
    if (data.get("website")) { return; } // spam trap
    if (RSVP_ENDPOINT.indexOf("PASTE_") === 0) {
      show("The RSVP form isn’t connected yet. Please contact us directly.", "err");
      return;
    }
    button.disabled = true;
    show("Sending…", "");
    try {
      await fetch(RSVP_ENDPOINT, {
        method: "POST",
        mode: "no-cors",
        body: new URLSearchParams({
          fullname: name,
          attendance: data.get("attendance").toString(),
          notes: (data.get("notes") || "").toString().trim()
        })
      });
      form.reset();
      show("Thank you! Your RSVP has been received.", "ok");
    } catch (err) {
      show("Sorry, something went wrong. Please try again or contact us directly.", "err");
    } finally {
      button.disabled = false;
    }
  });
})();

/* ---- Save-the-date front page + music ---- */
(function () {
  const splash = document.getElementById("splash");
  const btn = document.getElementById("rings-btn");
  const toggle = document.getElementById("music-toggle");
  if (!splash || !btn) { document.body.classList.remove("locked"); return; }

  // Optional: put your own song at assets/music.mp3 and it will be used instead of the built-in tune.
  const MUSIC_FILE = "assets/music.mp3";
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Falling petals
  const petals = document.getElementById("petals");
  if (petals && !reduce) {
    const count = window.innerWidth < 600 ? 11 : 18;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      const size = 9 + Math.random() * 11;
      p.className = "petal";
      p.style.left = Math.random() * 100 + "%";
      p.style.width = size + "px";
      p.style.height = size * 1.25 + "px";
      p.style.animationDuration = 9 + Math.random() * 8 + "s";
      p.style.animationDelay = Math.random() * 10 + "s";
      p.style.setProperty("--dx", (Math.random() * 160 - 80) + "px");
      p.style.setProperty("--rot", (Math.random() * 540 - 270) + "deg");
      petals.appendChild(p);
    }
  }

  // ---------- Music ----------
  let ctx = null, master = null, timer = null, audioEl = null;
  let usingFile = false, muted = false, started = false;
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const chords = [
    { pad: [48, 55, 64, 71], arp: [72, 76, 79, 83, 79, 76, 72, 76] },  // C maj7
    { pad: [45, 52, 60, 67], arp: [69, 72, 76, 79, 76, 72, 69, 72] },  // A min7
    { pad: [41, 48, 57, 64], arp: [65, 69, 72, 76, 72, 69, 65, 69] },  // F maj7
    { pad: [43, 50, 59, 62], arp: [67, 71, 74, 79, 74, 71, 67, 71] }   // G
  ];
  const STEP = 0.5; // seconds per note
  let nextBar = 0, barIndex = 0;

  function tone(freq, t, dur, vol, type, attack) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.1);
  }
  function scheduleBar(t, chord) {
    chord.pad.forEach((m, i) => tone(midi(m), t, STEP * 8 + 0.8, 0.045, "sine", 1.1 + i * 0.1));
    chord.arp.forEach((m, i) => {
      const at = t + i * STEP;
      tone(midi(m), at, 2.2, 0.085, "sine", 0.015);
      tone(midi(m) * 2, at, 1.0, 0.02, "sine", 0.01);
    });
  }
  function pump() {
    if (!ctx || ctx.state !== "running") return;
    while (nextBar < ctx.currentTime + 2) {
      scheduleBar(nextBar, chords[barIndex % chords.length]);
      nextBar += STEP * 8; barIndex++;
    }
  }
  function startSynth() {
    if (!ctx || timer) return;
    master = ctx.createGain();
    master.gain.value = 0;
    const delay = ctx.createDelay(1.0); delay.delayTime.value = 0.38;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    master.connect(ctx.destination);
    master.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(ctx.destination);
    master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 1.2);
    nextBar = ctx.currentTime + 0.2;
    pump();
    timer = setInterval(pump, 400);
  }
  function startMusic() {
    if (started) return;
    started = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    try { if (AC) { ctx = new AC(); ctx.resume && ctx.resume(); } } catch (e) { ctx = null; }
    let fell = false;
    const fallback = () => { if (fell) return; fell = true; usingFile = false; startSynth(); };
    try {
      audioEl = new Audio();
      audioEl.loop = true; audioEl.volume = 0.6; audioEl.src = MUSIC_FILE;
      audioEl.addEventListener("error", fallback);
      const pr = audioEl.play();
      if (pr && pr.then) {
        pr.then(() => { usingFile = true; if (ctx && ctx.suspend) ctx.suspend(); }).catch(fallback);
      }
    } catch (e) { fallback(); }
  }
  function setMuted(m) {
    muted = m;
    if (usingFile && audioEl) audioEl.muted = m;
    if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.15);
    toggle.setAttribute("aria-pressed", m ? "true" : "false");
    toggle.setAttribute("aria-label", m ? "Unmute music" : "Mute music");
  }
  toggle.addEventListener("click", () => setMuted(!muted));
  document.addEventListener("visibilitychange", () => {
    if (!started || muted) return;
    if (document.hidden) { if (usingFile && audioEl) audioEl.pause(); else if (ctx) ctx.suspend(); }
    else { if (usingFile && audioEl) audioEl.play().catch(() => {}); else if (ctx) { ctx.resume(); } }
  });

  // ---------- Open the invitation ----------
  let opened = false;
  function openInvitation() {
    if (opened) return;
    opened = true;
    startMusic(); // must run inside the tap so phones allow sound
    splash.classList.add("opening");
    const wait1 = reduce ? 50 : 750, wait2 = reduce ? 100 : 950;
    setTimeout(() => splash.classList.add("leaving"), wait1);
    setTimeout(() => {
      splash.hidden = true;
      document.body.classList.remove("locked");
      window.scrollTo(0, 0);
      toggle.hidden = false;
      const h = document.querySelector("#home .hero-copy h1");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }, wait1 + wait2);
  }
  btn.addEventListener("click", openInvitation);
})();
