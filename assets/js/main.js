// Theme toggle (remembers choice), active nav link, back-to-top button,
// reading time, and auto-built table of contents for posts.

(function () {
  const root = document.documentElement;
  // Where this script lives, so data files can be found from any page depth.
  const scriptSrc = document.currentScript && document.currentScript.src;

  // --- Theme ---
  const toggle = document.getElementById("theme-toggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("pref-theme", next); } catch (e) {}
    });
  }

  // --- Highlight the current page in the menu ---
  // Each page sets <body data-page="...">; each menu link has a matching data-nav.
  const page = document.body.dataset.page;
  document.querySelectorAll(".menu a").forEach((a) => {
    if (a.dataset.nav === page) a.classList.add("active");
  });

  // --- Back to top ---
  const top = document.getElementById("top-link");
  if (top) {
    window.addEventListener("scroll", () => {
      top.classList.toggle("visible", window.scrollY > 600);
    });
  }

  // --- Reading time (posts only) ---
  const content = document.querySelector(".post-content");
  const rt = document.getElementById("reading-time");
  if (content && rt) {
    const words = content.innerText.trim().split(/\s+/).length;
    rt.textContent = Math.max(1, Math.round(words / 200)) + " min";
  }

  // --- Table of contents (posts only): built from h2/h3 headings ---
  const tocList = document.getElementById("toc-list");
  if (content && tocList) {
    const heads = content.querySelectorAll("h2, h3");
    if (heads.length === 0) {
      document.querySelector(".toc")?.remove();
    } else {
      let currentSub = null;
      heads.forEach((h) => {
        if (!h.id) {
          h.id = h.textContent.toLowerCase().trim().replace(/[^\w]+/g, "-").replace(/(^-|-$)/g, "");
        }
        const li = document.createElement("li");
        li.innerHTML = `<a href="#${h.id}">${h.textContent}</a>`;
        if (h.tagName === "H2") {
          tocList.appendChild(li);
          currentSub = null;
          tocList._lastH2 = li;
        } else {
          if (!currentSub) {
            currentSub = document.createElement("ul");
            (tocList._lastH2 || tocList).appendChild(currentSub);
          }
          currentSub.appendChild(li);
        }
      });
    }
  }

  // --- Projects sidebar: highlight the section currently on screen ---
  const sideLinks = document.querySelectorAll(".project-sidebar .side-section");
  if (sideLinks.length) {
    const groups = [...document.querySelectorAll(".project-group")];
    const update = () => {
      const shown = groups.filter((g) => !g.hidden); // skip sections emptied by a filter
      let current = shown[0] || groups[0];
      shown.forEach((g) => {
        if (g.getBoundingClientRect().top < window.innerHeight * 0.35) current = g;
      });
      sideLinks.forEach((a) => {
        a.classList.toggle("active", a.getAttribute("href") === "#" + current.id);
      });
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  // --- Hover previews for outside links ---
  // Data comes from assets/data/link-previews.json, built by
  // scripts/build_link_previews.py. Only on devices with a mouse.
  if (scriptSrc && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const siteRoot = new URL("../../", scriptSrc);
    let previews = null;
    let loading = null;
    const load = () =>
      (loading ||= fetch(new URL("assets/data/link-previews.json", siteRoot))
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
        .then((d) => (previews = d)));

    const card = document.createElement("div");
    card.className = "link-preview";
    card.setAttribute("role", "tooltip");
    document.body.appendChild(card);

    let showTimer = null;
    let activeLink = null;

    const hide = () => {
      clearTimeout(showTimer);
      activeLink = null;
      card.classList.remove("visible");
    };

    const place = (a) => {
      const r = a.getBoundingClientRect();
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      const below = r.bottom + 10;
      const top = below + h > window.innerHeight - 8 ? r.top - h - 10 : below;
      card.style.left = left + "px";
      card.style.top = Math.max(8, top) + "px";
    };

    const render = (p) => {
      card.replaceChildren();
      if (p.image) {
        const img = document.createElement("img");
        img.src = new URL(p.image, siteRoot).href;
        img.alt = "";
        img.addEventListener("error", () => img.remove());
        img.addEventListener("load", () => activeLink && place(activeLink));
        card.appendChild(img);
      }
      const body = document.createElement("div");
      body.className = "link-preview-body";
      for (const [cls, text] of [["site", p.site], ["title", p.title], ["desc", p.description]]) {
        if (!text) continue;
        const el = document.createElement("div");
        el.className = "link-preview-" + cls;
        el.textContent = text;
        body.appendChild(el);
      }
      card.appendChild(body);
    };

    const show = (a) => {
      clearTimeout(showTimer);
      showTimer = setTimeout(async () => {
        await load();
        const p = previews && previews[a.getAttribute("href")];
        if (!p) return;
        activeLink = a;
        render(p);
        place(a);
        card.classList.add("visible");
      }, 250);
    };

    document.querySelectorAll('main a[href^="http"]').forEach((a) => {
      a.addEventListener("mouseenter", () => show(a));
      a.addEventListener("mouseleave", hide);
      a.addEventListener("focus", () => show(a));
      a.addEventListener("blur", hide);
    });
    window.addEventListener("scroll", hide, { passive: true });
  }

  // --- Contact form (resume.html) ---
  // Sends through Formspree once a real form ID is in the form's action.
  // Until then, it opens the visitor's email app with the message filled in.
  const form = document.getElementById("contact-form");
  if (form) {
    const status = form.querySelector(".form-status");
    const button = form.querySelector('button[type="submit"]');
    const setStatus = (text, kind) => {
      status.textContent = text;
      status.dataset.kind = kind || "";
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      if (data.get("_gotcha")) return; // a bot filled the hidden field

      if (form.action.includes("YOUR_FORM_ID")) {
        const subject = data.get("subject") || "Message from your website";
        const body = `${data.get("message")}\n\n${data.get("name")} (${data.get("email")})`;
        window.location.href =
          `mailto:${form.dataset.fallbackEmail}` +
          `?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        setStatus("Your email app should open with the message ready to send.", "ok");
        return;
      }

      button.disabled = true;
      setStatus("Sending…");
      try {
        const res = await fetch(form.action, {
          method: "POST",
          body: data,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        setStatus("Thanks! Your message was sent. I'll get back to you soon.", "ok");
      } catch (err) {
        setStatus(`Sorry, that didn't go through. Please email me at ${form.dataset.fallbackEmail}.`, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  // --- Carousels (art on the about page) ---
  // Chrome/Edge 135+ draw the arrows and thumbnails themselves (CSS
  // ::scroll-button / ::scroll-marker), so we only add controls elsewhere.
  const nativeCarousel = CSS.supports("selector(::scroll-button(*))");
  document.querySelectorAll(".carousel").forEach((carousel) => {
    // Each slide's image doubles as its thumbnail button (full URL, so the
    // stylesheet in assets/css/ resolves it correctly).
    carousel.querySelectorAll(".carousel-slide").forEach((slide) => {
      const img = slide.querySelector("img");
      if (img) slide.style.setProperty("--thumb", `url("${img.src}")`);
    });
    if (nativeCarousel) {
      carousel.classList.add("native");
      return;
    }
    const track = carousel.querySelector(".carousel-track");
    const slides = [...track.querySelectorAll(".carousel-slide")];
    const dotsBox = carousel.querySelector(".carousel-dots");
    let index = 0;

    const dots = slides.map((slide, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.style.setProperty("--thumb", slide.style.getPropertyValue("--thumb"));
      dot.setAttribute("aria-label", `Show artwork ${i + 1}: ${slide.querySelector("figcaption").textContent}`);
      dot.addEventListener("click", () => goTo(i));
      dotsBox.appendChild(dot);
      return dot;
    });

    const centerOf = (slide) => slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;

    const goTo = (i) => {
      index = (i + slides.length) % slides.length; // wrap around at the ends
      track.scrollTo({ left: centerOf(slides[index]) });
    };

    const update = () => {
      let best = 0;
      slides.forEach((s, i) => {
        if (Math.abs(centerOf(s) - track.scrollLeft) < Math.abs(centerOf(slides[best]) - track.scrollLeft)) best = i;
      });
      index = best;
      dots.forEach((d, i) => d.setAttribute("aria-current", i === index ? "true" : "false"));
    };

    carousel.querySelector(".prev").addEventListener("click", () => goTo(index - 1));
    carousel.querySelector(".next").addEventListener("click", () => goTo(index + 1));
    track.addEventListener("scroll", update, { passive: true });
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
    });
    update();
  });
})();

/* ---------- Projects: "View here" buttons ----------
   Any .project with data-view-url gets a button under its description.
   Optional data-view-label changes the text (default "View here").
   Outside links open in a new tab; links within the site open in the same tab. */
(() => {
  document.querySelectorAll(".project[data-view-url]").forEach((project) => {
    const url = project.dataset.viewUrl;
    const external = new URL(url, location.href).origin !== location.origin;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "button view-btn";
    btn.textContent = (project.dataset.viewLabel || "View here") + (external ? " ↗" : " →");
    if (external) btn.setAttribute("aria-label", btn.textContent.slice(0, -2) + " (opens in a new tab)");
    btn.addEventListener("click", () => {
      if (external) window.open(url, "_blank", "noopener");
      else location.href = url;
    });
    const desc = project.querySelector("p");
    (desc || project.querySelector(".meta")).after(btn);
  });
})();

/* ---------- Projects: "Read more" for long descriptions ----------
   A project's first paragraph is cut to 4 lines; a button shows the rest.
   Short paragraphs that already fit get no button. */
(() => {
  const descs = [...document.querySelectorAll(".project > p:first-of-type, .project-text > p:first-of-type")];
  const fit = () => {
    descs.forEach((p) => {
      if (p.dataset.expanded === "true" || !p.offsetParent) return; // skip open or filtered-out cards
      p.classList.add("is-clamped");
      const overflowing = p.scrollHeight > p.clientHeight + 2;
      let btn = p.nextElementSibling?.classList.contains("read-more") ? p.nextElementSibling : null;
      if (!overflowing) {
        p.classList.remove("is-clamped");
        btn?.remove();
        return;
      }
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "read-more";
        btn.textContent = "Read more";
        btn.setAttribute("aria-expanded", "false");
        btn.addEventListener("click", () => {
          const open = p.dataset.expanded !== "true";
          p.dataset.expanded = String(open);
          p.classList.toggle("is-clamped", !open);
          btn.textContent = open ? "Show less" : "Read more";
          btn.setAttribute("aria-expanded", String(open));
        });
        p.after(btn);
      }
    });
  };
  if (descs.length) {
    fit();
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(fit, 150); });
  }
})();

/* ---------- Projects: filter buttons ----------
   Each button's data-filter matches a word in a project's data-tags
   ("all" shows everything). Sections with no matching projects are hidden,
   along with their sidebar links. The choice is kept in the URL (?filter=ai)
   so a filtered view can be shared. */
(() => {
  const bar = document.querySelector(".project-filters");
  if (!bar) return;
  const buttons = [...bar.querySelectorAll("button[data-filter]")];
  const projects = [...document.querySelectorAll(".project[data-tags]")];
  const groups = [...document.querySelectorAll(".project-group")];
  const status = document.querySelector(".filter-status");

  const apply = (filter) => {
    if (!buttons.some((b) => b.dataset.filter === filter)) filter = "all";
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));

    let count = 0;
    projects.forEach((p) => {
      const show = filter === "all" || p.dataset.tags.split(/\s+/).includes(filter);
      p.hidden = !show;
      if (show) count++;
      const link = document.querySelector(`.project-sidebar a[href="#${p.id}"]`);
      if (link) link.parentElement.hidden = !show;
    });

    groups.forEach((g) => {
      const empty = !g.querySelector(".project:not([hidden])");
      g.hidden = empty;
      const side = document.querySelector(`.project-sidebar .side-section[href="#${g.id}"]`);
      if (side) {
        side.hidden = empty;
        if (side.nextElementSibling?.tagName === "UL") side.nextElementSibling.hidden = empty;
      }
    });

    if (status) {
      const label = buttons.find((b) => b.dataset.filter === filter).textContent;
      status.textContent = filter === "all" ? "" : `Showing ${count} of ${projects.length} projects: ${label}`;
    }

    const url = new URL(location.href);
    if (filter === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", filter);
    history.replaceState(null, "", url);
    window.dispatchEvent(new Event("scroll")); // refresh the sidebar highlight
    window.dispatchEvent(new Event("resize")); // re-check "Read more" on cards just shown
  };

  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-filter]");
    if (b) apply(b.dataset.filter);
  });
  apply(new URLSearchParams(location.search).get("filter") || "all");
})();

/* ---------- Image lightbox ----------
   Any link that wraps an image and points to an image file opens that file
   enlarged on top of the page instead of leaving the site. Close it with
   the × button, the Esc key, or a click outside the picture.
   Ctrl/Cmd-click still opens the image in a new tab. */
(() => {
  const isImage = /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i;
  const links = [...document.querySelectorAll("a[href]")].filter(
    (a) => a.querySelector("img") && isImage.test(new URL(a.href, location.href).pathname)
  );
  if (!links.length || typeof HTMLDialogElement !== "function") return;

  const box = document.createElement("dialog");
  box.className = "lightbox";
  box.setAttribute("aria-label", "Enlarged image");
  box.innerHTML =
    '<button type="button" class="lightbox-close" aria-label="Close image">&times;</button>' +
    '<figure><img alt=""><figcaption></figcaption></figure>';
  document.body.appendChild(box);
  const big = box.querySelector("img");
  const cap = box.querySelector("figcaption");

  const close = () => box.close();
  box.querySelector(".lightbox-close").addEventListener("click", close);
  // A click on the dark backdrop (the dialog itself, not its picture) closes it
  box.addEventListener("click", (e) => { if (e.target === box || e.target.tagName === "FIGURE") close(); });
  box.addEventListener("close", () => { big.removeAttribute("src"); document.body.classList.remove("lightbox-open"); });

  links.forEach((a) => {
    a.classList.add("zoomable");
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      const thumb = a.querySelector("img");
      big.src = thumb.currentSrc || thumb.src; // show the loaded copy right away…
      const full = new Image();
      full.onload = () => { if (box.open) big.src = a.href; }; // …then swap in the full-size file
      full.src = a.href;
      big.alt = thumb.alt;
      const caption = a.closest("figure")?.querySelector("figcaption");
      cap.textContent = caption ? caption.textContent : "";
      cap.hidden = !caption;
      document.body.classList.add("lightbox-open");
      box.showModal();
    });
  });
})();
