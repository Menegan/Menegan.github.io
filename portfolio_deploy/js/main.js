(function () {
  // Click-to-reveal and scroll-to-reveal behavior. Once a panel is revealed it stays open.
  const tocItems = Array.from(document.querySelectorAll("#toc .toc-item"));

  // Helper: resolve a data-target to an element. If `panel-...` target doesn't exist,
  // fall back to the non-panel id in lowercase (e.g., panel-Contact -> #contact).
  const resolveTargetElement = (target) => {
    if (!target) return null;
    let el = document.getElementById(target);
    if (el) return el;
    // fallback: remove leading `panel-` and try lowercased id
    if (target.startsWith("panel-")) {
      const fallback = target.replace(/^panel-/, "").toLowerCase();
      el = document.getElementById(fallback);
      if (el) return el;
    }
    return null;
  };

  const panels = tocItems
    .map((it) => resolveTargetElement(it.dataset.target))
    .filter(Boolean);
  const tocByPanel = {};
  tocItems.forEach((it) => {
    if (it.dataset && it.dataset.target) tocByPanel[it.dataset.target] = it;
  });

  // Ensure panels start aria-hidden
  panels.forEach((p) => {
    if (p) p.setAttribute("aria-hidden", "true");
  });

  // Live region for announcements
  let live = document.getElementById("panel-live");
  if (!live) {
    live = document.createElement("div");
    live.id = "panel-live";
    live.setAttribute("aria-live", "polite");
    live.className = "sr-only";
    document.body.appendChild(live);
  }

  // Make TOC items keyboard-focusable and clickable
  tocItems.forEach((it) => {
    it.setAttribute("tabindex", "0");
    it.setAttribute("role", "button");
    if (it.dataset && it.dataset.target)
      it.setAttribute("aria-controls", it.dataset.target);
    it.setAttribute("aria-pressed", "false");
    it.addEventListener("click", () => {
      const panel = resolveTargetElement(it.dataset.target);
      if (!panel) return;

      // If this is a 'panel' element (has class 'panel'), we keep existing open behavior.
      if (panel.classList && panel.classList.contains("panel")) {
        panel.classList.add("open");
        panel.removeAttribute("aria-hidden");
        live.textContent =
          (panel.querySelector("h3")?.textContent || "") + " revealed";
        // move focus into the panel (to the close button) for keyboard users
        setTimeout(() => {
          const cb = panel.querySelector(".panel-close");
          if (cb) cb.focus();
        }, 260);
      } else {
        // Non-panel fallback (e.g., the #contact section) — just scroll into view.
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
        live.textContent =
          (panel.querySelector("h2, h3")?.textContent || "Contact") +
          " visible";
      }

      it.classList.add("revealed");
      it.setAttribute("aria-pressed", "true");
    });
    it.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        it.click();
      }
    });
  });

  // Reveal panels when they enter the viewport (left column). Keep them open after reveal.
  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const p = entry.target;
          p.classList.add("open");
          p.removeAttribute("aria-hidden");
          const toc = tocByPanel[p.id];
          if (toc) {
            toc.classList.add("revealed");
            toc.setAttribute("aria-pressed", "true");
          }
          // highlight ribbon node when panel becomes visible
          try {
            const node = document.querySelector(
              `#timeline-ribbon [data-target="${p.id}"]`
            );
            if (node) node.classList.add("ribbon-active");
          } catch (e) {}
          obs.unobserve(p);
        }
      });
    },
    { root: null, rootMargin: "0px", threshold: 0.4 }
  );

  panels.forEach((p) => {
    if (p) observer.observe(p);
  });
  // Wire ribbon nodes to reveal panels (click + keyboard)
  const ribbonNodes = Array.from(
    document.querySelectorAll("#timeline-ribbon .ribbon-node")
  );
  ribbonNodes.forEach((n) => {
    n.setAttribute("role", "button");
    n.setAttribute("tabindex", "0");
    n.addEventListener("click", () => {
      const target = n.dataset.target;
      if (!target) return;
      const toc = document.querySelector(
        `#toc .toc-item[data-target="${target}"]`
      );
      if (toc) toc.click();
    });
    n.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        n.click();
      }
    });
  });
  // Close controls and keyboard handling for panels
  function closePanel(panel) {
    if (!panel) return;
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
    const toc = tocByPanel[panel.id];
    if (toc) {
      toc.classList.remove("revealed");
      toc.setAttribute("aria-pressed", "false");
      toc.focus();
    }
    // un-highlight ribbon node when panel closed
    try {
      const node = document.querySelector(
        `#timeline-ribbon [data-target="${panel.id}"]`
      );
      if (node) node.classList.remove("ribbon-active");
    } catch (e) {}
  }
  document.querySelectorAll(".panel-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      const panel = btn.closest(".panel");
      closePanel(panel);
    });
  });
  // Escape closes panels when focused inside
  panels.forEach((p) => {
    if (!p) return;
    p.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closePanel(p);
      }
    });
  });

  // Auto-play control: cycle through TOC and reveal items sequentially (no loop)
  const playBtn = document.getElementById("toc-play");
  let autoplayRunning = false;
  let rafId = null;

  // Easing helper (easeInOutQuad)
  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function stopAutoplay() {
    if (!autoplayRunning) return;
    autoplayRunning = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    playBtn.textContent = "Auto-play";
    playBtn.classList.remove("bg-red-500");
    // remove transient interaction listeners
    ["wheel", "touchstart", "keydown", "mousedown"].forEach((evt) =>
      window.removeEventListener(evt, userInteractionHandler, { passive: true })
    );
  }

  function userInteractionHandler() {
    // any user interaction stops autoplay
    if (autoplayRunning) stopAutoplay();
  }

  function startAutoplay() {
    if (autoplayRunning) return;
    // prefer-reduced-motion respect
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    playBtn.textContent = "Stop";
    playBtn.classList.add("bg-red-500");
    autoplayRunning = true;

    // Scroll from top to bottom of the document
    const startY = 0;
    const endY = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      0
    );

    // If there's nothing to scroll, stop quickly
    if (endY <= 0) {
      setTimeout(stopAutoplay, 600);
      return;
    }

    // If reduced motion is requested, jump to bottom and stop
    if (reduced) {
      window.scrollTo({ top: endY, behavior: "auto" });
      setTimeout(stopAutoplay, 800);
      return;
    }

    // duration proportional to document height but clamped (ms)
    const totalPx = endY - startY;
    // Slower default: use ~12ms per px, minimum 12s, max 90s to handle very tall pages
    const duration = Math.min(90000, Math.max(12000, Math.floor(totalPx * 12))); // ~12ms per px
    const startedAt = performance.now();

    // attach interaction listeners to stop on user input
    ["wheel", "touchstart", "keydown", "mousedown"].forEach((evt) =>
      window.addEventListener(evt, userInteractionHandler, { passive: true })
    );

    function step(now) {
      if (!autoplayRunning) return;
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = easeInOut(t);
      const y = Math.round(startY + (endY - startY) * eased);
      window.scrollTo(0, y);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        // reached bottom
        stopAutoplay();
      }
    }

    // ensure we start from top
    window.scrollTo({ top: 0, behavior: "auto" });
    rafId = requestAnimationFrame(step);
  }

  playBtn.addEventListener("click", () => {
    if (autoplayRunning) stopAutoplay();
    else startAutoplay();
  });
})();

// Theme buttons (light/dark): session-only (no persistence)
(function () {
  const btnLight = document.getElementById("theme-light");
  const btnDark = document.getElementById("theme-dark");
  const root = document.documentElement;
  if (!btnLight || !btnDark) return;

  // default is dark
  let theme = "dark";

  const apply = (t) => {
    root.setAttribute("data-theme", t);
    // visual states
    btnLight.classList.toggle("bg-indigo-600", t === "light");
    btnLight.classList.toggle("text-white", t === "light");
    btnLight.classList.toggle("text-gray-300", t !== "light");
    btnLight.setAttribute("aria-pressed", String(t === "light"));
    btnLight.setAttribute("aria-selected", String(t === "light"));

    btnDark.classList.toggle("bg-indigo-600", t === "dark");
    btnDark.classList.toggle("text-white", t === "dark");
    btnDark.classList.toggle("text-gray-300", t !== "dark");
    btnDark.setAttribute("aria-pressed", String(t === "dark"));
    btnDark.setAttribute("aria-selected", String(t === "dark"));
  };

  apply(theme);

  btnLight.addEventListener("click", () => {
    theme = "light";
    apply(theme);
  });
  btnDark.addEventListener("click", () => {
    theme = "dark";
    apply(theme);
  });
})();

// Simple contact form handler: shows ephemeral status message
(function () {
  // --- Telegram Bot Configuration ---
  // NOTE: These are client-side values. For security, prefer a server-side proxy to keep the bot token secret.
  const TELEGRAM_BOT_TOKEN = "7656031386:AAFgWJZW6afsQmDITEW8eVF1c364lrHB9D4";
  const TELEGRAM_CHAT_ID = "-4872693455";

  const form = document.getElementById("contact-form");
  if (!form) return;
  const status = document.getElementById("cf-status");
  const spinner = document.getElementById("loading-spinner");
  const msgBox = document.getElementById("message-box");
  const msgTitle = document.getElementById("message-box-title");
  const msgText = document.getElementById("message-box-text");
  const msgClose = document.getElementById("message-box-close");
  const msgOk = document.getElementById("message-box-ok");

  function showCustomMessage(title, text, autoHide = true) {
    if (!msgBox) return alert(text);
    msgTitle.textContent = title;
    msgText.textContent = text;
    msgBox.classList.remove("hidden");
    if (autoHide) {
      setTimeout(() => {
        msgBox.classList.add("hidden");
      }, 4500);
    }
  }

  if (msgClose)
    msgClose.addEventListener("click", () => msgBox.classList.add("hidden"));
  if (msgOk)
    msgOk.addEventListener("click", () => msgBox.classList.add("hidden"));

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const name = document.getElementById("cf-name").value.trim();
    const email = document.getElementById("cf-email").value.trim();
    const message = document.getElementById("cf-message").value.trim();

    if (!name || !email || !message) {
      showCustomMessage(
        "Missing details",
        "Please fill in all fields before sending."
      );
      return;
    }

    // If placeholders are still present, inform the user and fallback to the in-page status
    if (
      TELEGRAM_BOT_TOKEN === "YOUR_BOT_TOKEN_HERE" ||
      TELEGRAM_CHAT_ID === "YOUR_CHAT_ID_HERE"
    ) {
      status.textContent = "Sending...";
      status.classList.remove("hidden");
      setTimeout(() => {
        status.textContent = "Message sent — thank you! (local demo)";
        setTimeout(() => {
          status.classList.add("hidden");
          status.textContent = "";
        }, 3500);
        form.reset();
      }, 900);
      showCustomMessage(
        "Configuration",
        "Telegram is not configured. Replace bot token and chat id in the script to enable live delivery.",
        true
      );
      return;
    }

    const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

    const text = `*New Portfolio Inquiry*\n----------------------------------------\n*Name:* ${name}\n*Email:* ${email}\n*Message:*\n${message}\n----------------------------------------\n_Time: ${new Date().toLocaleString()}_`;

    const payload = {
      chat_id: TELEGRAM_CHAT_ID,
      text: text,
      parse_mode: "Markdown",
    };

    if (spinner) spinner.classList.remove("hidden");

    try {
      const res = await fetch(telegramApiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showCustomMessage(
          "Success!",
          "Your message has been sent to Mene via Telegram. Thank you!"
        );
        form.reset();
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("Telegram API Error:", err);
        showCustomMessage(
          "Submission Failed",
          `There was an issue sending your message. ${
            err.description || res.statusText
          }`
        );
      }
    } catch (err) {
      console.error("Network Error:", err);
      showCustomMessage(
        "Network Error",
        "Could not connect to Telegram API. Please try again or email directly."
      );
    } finally {
      if (spinner) spinner.classList.add("hidden");
    }
  });
})();

// Typing/rotator for hero label — randomly cycles the given titles
(function () {
  const el = document.getElementById("typing-inline");
  if (!el) return;
  const items = [
    "Blockchain Enthusiast",
    "Solution Architect",
    "Full Stack Developer",
  ];

  const randNext = (cur) => {
    if (items.length <= 1) return 0;
    let i = Math.floor(Math.random() * items.length);
    if (i === cur) i = (i + 1) % items.length;
    return i;
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  (async function loop() {
    let cur = items.indexOf(el.textContent) || 2; // default to Full Stack if not found
    while (true) {
      const next = randNext(cur);
      const text = items[next];
      // type
      el.textContent = "";
      for (let i = 0; i < text.length; i++) {
        el.textContent += text[i];
        await sleep(80 + Math.random() * 80);
      }
      // pause at full
      await sleep(1000 + Math.random() * 800);
      // erase
      for (let i = text.length; i >= 0; i--) {
        el.textContent = text.slice(0, i);
        await sleep(24 + Math.random() * 40);
      }
      await sleep(220 + Math.random() * 400);
      cur = next;
    }
  })();
})();
