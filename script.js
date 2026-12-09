(function () {
  // The ceremony is listed at 10:29 AM Sri Lanka time (UTC+05:30).
  const target = new Date("2027-01-19T10:29:00+05:30").getTime();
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
  const RSVP_ENDPOINT = "https://script.google.com/macros/s/AKfycbx1jqNqLk_kM-pt9p1IENHS-Rj8EF3f4KSGcVioHLTbeYME4m48MAV9PYeLkUb-fcyeBw/exec";
  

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
  // A real audio file is used (rather than browser-generated sound) because phones can silence generated sound.
  let audioEl = null, muted = false, wasPlaying = false;
  function fadeIn() {
    if (!audioEl) return;
    audioEl.volume = 0;
    let v = 0;
    const iv = setInterval(() => {
      v = Math.min(0.7, v + 0.03);
      try { audioEl.volume = v; } catch (e) {}
      if (v >= 0.7) clearInterval(iv);
    }, 120);
  }
  function playMusic() {
    if (!audioEl) {
      audioEl = new Audio(MUSIC_FILE);
      audioEl.loop = true;
      audioEl.preload = "auto";
    }
    audioEl.muted = muted;
    const pr = audioEl.play();
    if (pr && pr.then) pr.then(fadeIn).catch(() => {});
  }
  function startMusic() { try { playMusic(); } catch (e) {} }
  function setMuted(m) {
    muted = m;
    if (audioEl) audioEl.muted = m;
    toggle.setAttribute("aria-pressed", m ? "true" : "false");
    toggle.setAttribute("aria-label", m ? "Unmute music" : "Mute music");
  }
  toggle.addEventListener("click", () => {
    if (!audioEl || audioEl.paused) { setMuted(false); try { playMusic(); } catch (e) {} return; }
    setMuted(!muted);
  });
  document.addEventListener("visibilitychange", () => {
    if (!audioEl) return;
    if (document.hidden) { wasPlaying = !audioEl.paused; audioEl.pause(); }
    else if (wasPlaying) { audioEl.play().catch(() => {}); }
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
    }, wait1 + wait2);
  }
  btn.addEventListener("click", openInvitation);
})();
