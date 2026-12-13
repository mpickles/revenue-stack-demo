// Behaviour and motion for every page. Pages read fine with this script off, and
// with "reduce motion" on nothing is hidden or animated.
(function () {
  var root = document.documentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // Light and dark. Dark until the visitor picks light.
  var toggle = document.querySelector("[data-theme-toggle]");
  function isDark() { return root.dataset.theme ? root.dataset.theme === "dark" : true; }
  function paint() { toggle.textContent = isDark() ? "Light" : "Dark"; }
  paint();
  toggle.addEventListener("click", function () {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
    paint();
  });

  // A thin bar at the top shows how far down the page you are.
  var bar = document.querySelector(".progress");
  if (bar) window.addEventListener("scroll", function () {
    var max = root.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
  }, { passive: true });

  // Copy the email address, with a confirmation.
  $$("[data-copy]").forEach(function (button) {
    var label = button.textContent, note = document.getElementById("copied");
    button.addEventListener("click", function () {
      var done = function () { button.textContent = "Copied"; if (note) note.textContent = "Copied to your clipboard."; setTimeout(function () { button.textContent = label; }, 1600); };
      try { navigator.clipboard.writeText(button.dataset.copy).then(done, function () {}); } catch (e) {}
    });
  });

  // The routing scene: the sentence under the diagram.
  var steps = $$(".scene [data-step]"), says = document.querySelector(".says"), shown = -1;
  function say(i) { if (says && i !== shown) { shown = i; says.textContent = steps[i].dataset.step; } }
  // Every box is on screen from the start. Click or focus a box and the sentence under the diagram explains it.
  function pick(i) { say(i); steps.forEach(function (step, n) { step.classList.toggle("on", n === i); }); }
  steps.forEach(function (step, i) {
    step.setAttribute("tabindex", "0"); step.setAttribute("role", "button");
    step.addEventListener("click", function () { pick(i); });
    step.addEventListener("focus", function () { pick(i); });
    step.addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(i); } });
  });
  // Back, Play and Next walk the same boxes; Play goes through once and stops.
  var ctl = document.querySelector(".scene-ctl"), playing = false, timer = null;
  function plan() {
    clearTimeout(timer);
    if (playing && shown < steps.length - 1) timer = setTimeout(function () { step(shown + 1); }, 3800); else playing = false;
    if (ctl) { var pb = ctl.querySelector(".d-play"); pb.textContent = playing ? "Pause" : "Play"; pb.setAttribute("aria-pressed", String(playing)); }
  }
  function step(i) { pick(Math.max(0, Math.min(steps.length - 1, i))); if (ctl) ctl.querySelector(".d-n").textContent = "Step " + (shown + 1) + " of " + steps.length; plan(); }
  if (ctl && steps.length) {
    ctl.querySelector(".d-prev").addEventListener("click", function () { playing = false; step(shown - 1); });
    ctl.querySelector(".d-next").addEventListener("click", function () { playing = false; step(shown + 1); });
    ctl.querySelector(".d-play").addEventListener("click", function () { playing = !playing; if (playing && shown === steps.length - 1) shown = -1; if (playing) step(shown + 1); else plan(); });
    steps.forEach(function (st, i) { st.addEventListener("click", function () { playing = false; step(i); }); });
  }
  if (steps.length) { pick(0); if (ctl) ctl.querySelector(".d-n").textContent = "Step 1 of " + steps.length; }

  // A screenshot opens large over the page on a click. A click anywhere, or Escape, closes it.
  $$(".frame a, .shots a").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      var shade = document.createElement("div"), big = document.createElement("img"), small = link.querySelector("img");
      shade.className = "lightbox"; shade.setAttribute("role", "dialog"); shade.setAttribute("aria-label", "Picture, enlarged. Click or press Escape to close.");
      big.src = link.getAttribute("href"); big.alt = small ? small.alt : "";
      if (small && small.naturalHeight > small.naturalWidth * 1.3) big.className = "tall";  // a long page scrolls at a readable width
      var shut = document.createElement("button"); shut.type = "button"; shut.textContent = "Close";
      shade.appendChild(big); shade.appendChild(shut); document.body.appendChild(shade); shut.focus();
      function close() { shade.remove(); document.removeEventListener("keydown", onKey); link.focus(); }
      function onKey(e) { if (e.key === "Escape") close(); }
      shade.addEventListener("click", close); document.addEventListener("keydown", onKey);
    });
  });

  // Phone: each table cell carries its column name, so the table can stack with no sideways scroll.
  $$("table").forEach(function (table) {
    var heads = $$("tr:first-child th", table).map(function (th) { return th.textContent.trim(); });
    if (!heads.length) return;
    $$("tr", table).forEach(function (row) { $$("td", row).forEach(function (td, i) { td.setAttribute("data-label", heads[i] || ""); }); });
    table.classList.add("stack");
  });
  // Phone: a diagram is cropped to its drawing, so it fills the width and its labels stay readable.
  if (window.innerWidth <= 700) $$(".figure .dia").forEach(function (svg) {
    try { var b = svg.getBBox(); if (b.width > 0) svg.setAttribute("viewBox", [b.x - 8, b.y - 8, b.width + 16, b.height + 16].join(" ")); } catch (e) {}
    // A wide drawing is still too small to read on a phone, so what it shows is also said in words under it.
    var desc = svg.querySelector("desc");
    if (desc && svg.viewBox.baseVal.width > 500) { var say = document.createElement("p"); say.className = "dia-say"; say.textContent = desc.textContent; svg.parentNode.appendChild(say); }
  });
  // A long list shows its first rows and opens on request. Without this script every row shows.
  $$("[data-fold]").forEach(function (list) {
    var keep = Number(list.dataset.fold), more = list.children.length - keep;
    if (more < 1) return;
    list.classList.add("fold");
    var p = document.createElement("p"), b = document.createElement("button");
    p.className = "fold-more"; b.type = "button"; b.textContent = "Show " + more + " more"; b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", function () { list.classList.add("open"); p.remove(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
    p.appendChild(b); list.parentNode.insertBefore(p, list.nextSibling);
  });
  var lenis = null;  // set further down, when smooth scrolling starts
  // Screenshots: press one to see it large, press again for full size. Works with or without motion.
  (function () {
    var shots = $$(".rshot-frame img");
    if (!shots.length || !window.HTMLDialogElement) return;
    var box = document.createElement("dialog"); box.className = "zoom"; box.setAttribute("data-lenis-prevent", ""); box.setAttribute("aria-label", "Screenshot, enlarged");
    box.innerHTML = '<div class="zoom-bar"><button type="button" data-size>Full size</button><button type="button" data-close>Close</button></div><div class="zoom-box"></div>';
    document.body.appendChild(box);
    var big = document.createElement("img"), size = box.querySelector("[data-size]");
    big.alt = "";
    box.querySelector(".zoom-box").appendChild(big);
    function fit(full) { box.classList.toggle("full", full); size.textContent = full ? "Fit to screen" : "Full size"; if (!full) box.scrollTo(0, 0); }
    function open(img) {
      big.src = img.currentSrc || img.src; big.alt = img.alt; fit(false);
      big.style.filter = getComputedStyle(img).filter === "none" ? "" : getComputedStyle(img).filter;  // the diagram is flipped on a dark page
      box.showModal(); if (lenis) lenis.stop();
    }
    box.addEventListener("close", function () { if (lenis) lenis.start(); });
    box.querySelector("[data-close]").addEventListener("click", function () { box.close(); });
    size.addEventListener("click", function () { fit(!box.classList.contains("full")); });
    big.addEventListener("click", function () { fit(!box.classList.contains("full")); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("zoom-box")) box.close(); });
    shots.forEach(function (img) {
      img.classList.add("zoomable");
      img.addEventListener("click", function () { open(img); });
    });
    // One "Expand" button per frame, for touch and keyboard. It opens whichever screenshot is showing.
    $$(".rshot-frame").forEach(function (frame) {
      var b = document.createElement("button"); b.type = "button"; b.className = "zoom-open"; b.textContent = "Expand";
      b.addEventListener("click", function () {
        var showing = $$("img", frame).filter(function (img) { return getComputedStyle(img).display !== "none" && img.getClientRects().length > 0; })[0];
        if (showing) open(showing);
      });
      frame.appendChild(b);
    });
  })();

  var motion = window.gsap && window.ScrollTrigger && !still;
  if (motion) gsap.registerPlugin.apply(gsap, [ScrollTrigger].concat(window.SplitText ? [SplitText] : [], window.Flip ? [Flip] : []));

  // The build filter. Rows slide to their new places.
  var chips = $$(".chips button"), rows = $$(".rows li");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      var state = motion && window.Flip ? Flip.getState(rows) : null;
      rows.forEach(function (row) { row.hidden = !(chip.dataset.f === "all" || row.classList.contains(chip.dataset.f)); });
      if (state) Flip.from(state, { duration: 0.5, ease: "power3.out", absolute: true,
        onEnter: function (els) { return gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.3 }); },
        onLeave: function (els) { return gsap.to(els, { opacity: 0, duration: 0.2 }); } });
      if (motion) ScrollTrigger.refresh();
    });
  });

  // The lead's path on the project page. Click a part, or let one lead walk through all of them.
  (function () {
    var map = document.getElementById("map"), src = document.getElementById("journey");
    if (!map || !src) return;
    var steps = JSON.parse(src.textContent), at = 0, timer = null, play = document.getElementById("play");
    var lead = map.querySelector(".lead"), stops = map.querySelectorAll(".stop"), links = map.querySelectorAll(".link");
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function rest(i) { var m = map.getBoundingClientRect(), r = stops[i].getBoundingClientRect(); return "translate(" + (r.left - m.left + r.width / 2) + "px," + (r.top - m.top) + "px)"; }
    function text(id, value, quiet) { var el = document.getElementById(id); el.textContent = value; if (quiet) return; el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); }
    function show(i, quiet) {
      at = Math.max(0, Math.min(steps.length - 1, i)); var step = steps[at];
      lead.classList.toggle("still", !!quiet || calm); lead.style.transform = rest(at);
      stops.forEach(function (b, k) { b.classList.toggle("done", k <= at); b.classList.toggle("cur", k === at); if (k === at) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      links.forEach(function (l, k) { l.classList.toggle("on", k < at); });
      if (!quiet) { var art = stops[at].querySelector(".art"); art.classList.remove("play"); void art.getBoundingClientRect(); art.classList.add("play"); }
      var status = document.getElementById("s-status"); status.textContent = step.status; status.className = "status " + step.css;
      text("s-name", step.name, quiet); text("s-why", step.why, quiet); text("s-gets", step.gets, quiet); text("s-out", step.out, quiet);
      document.getElementById("s-go").href = "builds/" + step.slug + ".html";
    }
    function size() { map.style.setProperty("--mid", stops[0].querySelector(".art").getBoundingClientRect().height / 2 + "px"); lead.classList.add("still"); lead.style.transform = rest(at); }
    function stop() { if (timer) clearInterval(timer); timer = null; play.textContent = "Follow the lead"; }
    play.addEventListener("click", function () {
      if (timer) return stop();
      show(0); play.textContent = "Stop";
      timer = setInterval(function () { if (at >= steps.length - 1) return stop(); show(at + 1); }, 2200);
    });
    stops.forEach(function (b) { b.addEventListener("click", function () { stop(); show(Number(b.dataset.step)); }); });
    window.addEventListener("resize", size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    size(); show(0, true);
  })();

  // Two cards can open the same page. Whichever is clicked takes the shared names, so its picture grows into
  // the page's banner and its title becomes the page's title.
  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest("a");
    if (!link) return;
    Array.prototype.forEach.call(link.querySelectorAll("[data-vt-name]"), function (part) {
      var name = part.getAttribute("data-vt-name");
      Array.prototype.forEach.call(document.querySelectorAll('[style*="view-transition-name"]'), function (el) {
        if (el.style.viewTransitionName === name) el.style.viewTransitionName = "none";
      });
      part.style.viewTransitionName = name;
    });
  }, true);

  if (!motion) return;

  // One motion language for the whole site: one curve and three speeds. Nothing that moves takes longer than SLOW.
  var EASE = "power3.out", FAST = 0.2, MED = 0.35, SLOW = 0.5;
  // Arriving from another page of this site, the browser has just morphed that page into this one. Do not replay the title.
  var morphedIn = false;
  try { morphedIn = "onpagereveal" in window && !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) {}

  // Scrolling. The wheel and trackpad scroll natively (smoothing them felt floaty); Lenis only eases the
  // jumps to a part of the page, and one clock drives those and every animation tied to scroll.
  if (window.Lenis) {
    lenis = new Lenis({ anchors: true, allowNestedScroll: true, smoothWheel: false });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function start() {
    // The page title rises line by line, once.
    var title = document.querySelector("[data-rise]");
    if (title) {
      if (window.SplitText) {
        var split = SplitText.create(title, { type: "lines", mask: "lines", aria: "auto" });
        if (!morphedIn) gsap.from(split.lines, { yPercent: 105, duration: SLOW, stagger: 0.06, ease: EASE, delay: 0.05 });
      } else if (!morphedIn) {
        gsap.from(title, { opacity: 0, y: 24, duration: SLOW, ease: EASE, delay: 0.05 });
      }
      gsap.from(".under, .spec, .slot-box.portrait, .writeup-head .status, .headline", { opacity: 0, duration: MED, ease: EASE, delay: 0.35 });
    }

    // Home page entrance. Nothing waits behind a loader: the name is readable from the first frame and the
    // rest arrives around it inside a second. Half that on a return visit in the same tab.
    var name = document.querySelector(".hero.v2 h1.name");
    if (name) {
      var stop = name.querySelector("i"), firstVisit = true;
      try { firstVisit = !sessionStorage.getItem("entered"); sessionStorage.setItem("entered", "1"); } catch (err) {}
      var k = firstVisit ? 1 : 0.5;
      var intro = gsap.timeline({ delay: 0.05 });
      // The lead. One dot in the accent colour runs in from the left edge and lands as the full stop after my name.
      if (stop) {
        gsap.set(stop, { opacity: 0 });
        intro.call(function () {
          var box = stop.getBoundingClientRect(), style = getComputedStyle(stop);
          var runner = stop.cloneNode(true);
          runner.style.cssText = "position:fixed;margin:0;z-index:5;pointer-events:none;left:" + box.left + "px;top:" + box.top + "px;font:" + style.font + ";line-height:" + style.lineHeight + ";letter-spacing:0;color:" + style.color + ";transform-origin:100% 80%";
          document.body.appendChild(runner);
          gsap.fromTo(runner, { x: -(box.left + 60), scaleX: 3.2 }, { x: 0, scaleX: 1, duration: 0.42 * k, ease: "power3.inOut", onComplete: function () {
            gsap.set(stop, { opacity: 1 });
            runner.remove();
            gsap.fromTo(stop, { scale: 1.6 }, { scale: 1, duration: MED, ease: "back.out(3)", transformOrigin: "50% 80%", display: "inline-block", clearProps: "transform,display" });
          } });
        }, null, 0.4 * k);
        intro.call(function () { gsap.set(stop, { opacity: 1 }); }, null, 0.4 * k + 1.2);  // whatever happens, the dot ends up visible
      }
      intro.from(".role-line, .hero.v2 .pitch, .hero.v2 .pitch2, .hero-acts", { opacity: 0, y: 12, duration: MED * k, stagger: 0.05, ease: EASE, clearProps: "opacity,transform" }, 0.2 * k);
      // The real screen comes up with the text, a touch larger than it ends, and settles.
      if (document.querySelector(".hero-shot")) {
        intro.from(".hero-shot", { opacity: 0, y: 28, duration: SLOW * k, ease: EASE, clearProps: "opacity,transform" }, 0.12 * k);
        intro.from(".hero-shot .shot-frame img", { scale: 1.06, duration: SLOW * k, ease: EASE, transformOrigin: "50% 0%", clearProps: "transform" }, 0.12 * k);
      }
      intro.from(".hero-work > *", { opacity: 0, y: 24, duration: MED * k, stagger: 0.07, ease: EASE, clearProps: "opacity,transform" }, 0.3 * k);
    }

    // The screenshot grows to full width as it comes up the screen.
    $$("[data-grow]").forEach(function (frame) {
      gsap.fromTo(frame, { scale: 0.86, borderRadius: 22 }, { scale: 1, borderRadius: 10, ease: "none", scrollTrigger: { trigger: frame, start: "top 95%", end: "top 30%", scrub: true } });
    });

    // Write-up diagrams draw their arrows once, when they come into view.
    $$("svg.dia").forEach(function (svg) {
      var lines = $$(".dia-line:not(.dia-dash)", svg);
      lines.forEach(function (line) { var len = line.getTotalLength(); gsap.set(line, { strokeDasharray: len, strokeDashoffset: len }); });
      var tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: "top 78%" } });
      tl.from($$(".dia-box, .dia-text, .dia-sub", svg), { opacity: 0, duration: 0.5, stagger: 0.015 })
        .to(lines, { strokeDashoffset: 0, duration: 0.5, stagger: 0.09, ease: "power2.out" }, 0.3)
        .from($$(".dia-label, .dia-dash", svg), { opacity: 0, duration: 0.4 }, ">-0.2");
    });

    // The big email draws in at the end.
    if (document.querySelector(".mail")) gsap.from(".mail", { yPercent: 60, opacity: 0, duration: SLOW, ease: EASE, scrollTrigger: { trigger: ".mail", start: "top 94%" } });

    // Cursor: a lime dot trails the normal pointer and grows over anything clickable.
    if (window.matchMedia("(pointer: fine)").matches) {
      var dot = document.createElement("div"); dot.className = "cursor"; dot.setAttribute("aria-hidden", "true"); document.body.appendChild(dot);
      var x = gsap.quickTo(dot, "x", { duration: 0.45, ease: "power3" }), y = gsap.quickTo(dot, "y", { duration: 0.45, ease: "power3" });
      window.addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; gsap.to(dot, { opacity: 1, duration: 0.2, overwrite: "auto" }); x(e.clientX); y(e.clientY); });
      document.addEventListener("pointerleave", function () { gsap.to(dot, { opacity: 0, duration: 0.2 }); });
      document.addEventListener("pointerover", function (e) {
        var hot = !!e.target.closest("a, button");
        dot.classList.toggle("on-link", hot);
        gsap.to(dot, { scale: hot ? 3.4 : 1, duration: 0.3, ease: "power3.out", overwrite: "auto" });
      });
      window.addEventListener("pointerdown", function () { gsap.to(dot, { scale: 0.7, duration: 0.12 }); });
      window.addEventListener("pointerup", function (e) { gsap.to(dot, { scale: e.target.closest && e.target.closest("a, button") ? 3.4 : 1, duration: 0.25 }); });
    }
    // Motion pass, Dec 12. Below the first screen the page arrives as it is read, in the same curve and speeds.
    var fold = window.innerHeight;
    function below(el) { return el.getBoundingClientRect().top > fold * 0.92; }

    // Section titles rise out of a mask, once, as they come up the screen. The title is only split while it
    // moves and is put back as plain text after, so it is never left hidden and it wraps normally when the window changes.
    if (window.SplitText) $$("main h2").filter(function (h) { return below(h) && !h.closest("[hidden], details, dialog, .hub, svg"); }).forEach(function (h) {
      ScrollTrigger.create({ trigger: h, start: "top 92%", once: true, onEnter: function () {
        var sp = SplitText.create(h, { type: "lines", mask: "lines", aria: "auto" });
        gsap.from(sp.lines, { yPercent: 105, duration: SLOW, ease: EASE, stagger: 0.06, onComplete: function () { sp.revert(); } });
      } });
    });

    // Rows and cards come up one after another. Anything already on screen is left alone.
    var rows = $$("#now .notes-list > li, .xp > li, .skills > div, .case-cards > *, #about .about > div > p, .covers > a, .why > article, .pats > article, .kg.pair > article").filter(below);
    if (rows.length) {
      gsap.set(rows, { opacity: 0, y: 20 });
      ScrollTrigger.batch(rows, { start: "top 92%", once: true, onEnter: function (els) {
        gsap.to(els, { opacity: 1, y: 0, duration: SLOW, ease: EASE, stagger: 0.07, overwrite: true, clearProps: "opacity,transform" });
      } });
    }

    // Experience: a line runs down beside the roles as the page is read, and each role's mark lights when the line reaches it.
    var xp = document.querySelector("ol.xp");
    if (xp && window.matchMedia("(min-width: 860px)").matches) {
      xp.classList.add("xp-rail");
      var fill = document.createElement("i"); fill.className = "xp-fill"; fill.setAttribute("aria-hidden", "true"); xp.appendChild(fill);
      gsap.fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: xp, start: "top 72%", end: "bottom 72%", scrub: true } });
      $$("ol.xp > li").forEach(function (li) { ScrollTrigger.create({ trigger: li, start: "top 72%", onEnter: function () { li.classList.add("on"); }, onLeaveBack: function () { li.classList.remove("on"); } }); });
    }

    // The screen on the first page leans a few degrees toward the pointer, and a soft light follows it.
    var lean = document.querySelector(".hero-shot");
    if (lean && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      lean.classList.add("lean");
      gsap.set(lean, { transformPerspective: 1100 });
      var leanX = gsap.quickTo(lean, "rotationX", { duration: SLOW, ease: "power3" }), leanY = gsap.quickTo(lean, "rotationY", { duration: SLOW, ease: "power3" });
      lean.addEventListener("pointermove", function (e) {
        var r = lean.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        leanY((px - 0.5) * 5); leanX((0.5 - py) * 4);
        lean.style.setProperty("--mx", (px * 100).toFixed(1) + "%"); lean.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      });
      lean.addEventListener("pointerleave", function () { leanX(0); leanY(0); });
    }

    // A picture that loads late can move everything under it. Measure again when one does.
    var again = null;
    $$("img[loading=lazy]").forEach(function (img) {
      if (!img.complete) img.addEventListener("load", function () { clearTimeout(again); again = setTimeout(function () { ScrollTrigger.refresh(); }, 120); });
    });
    ScrollTrigger.refresh();
  }
  // Cover drawings play once when they first come into view, so phones see the motion too.
  // The class comes off afterwards so pointing at a card can play it again.
  if (!still && "IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var art = entry.target; seen.unobserve(art); art.classList.add("play");
        setTimeout(function () { art.classList.remove("play"); }, 5400);
      });
    }, { threshold: 0.6 });
    $$(".art").forEach(function (art) { seen.observe(art); });
  }

  // Scrolling boxes (wide tables, diagrams, code) fade out at whichever edge still has more to scroll to.
  (function () {
    var boxes = $$(".tw, .figure, .prose pre");
    function mark(el) {
      var more = el.scrollWidth - el.clientWidth, x = el.scrollLeft, edge = [];
      if (more > 1 && x > 1) edge.push("l");
      if (more > 1 && x < more - 1) edge.push("r");
      if (edge.length) el.setAttribute("data-fade", edge.join(" ")); else el.removeAttribute("data-fade");
    }
    boxes.forEach(function (el) { mark(el); el.addEventListener("scroll", function () { mark(el); }, { passive: true }); });
    window.addEventListener("resize", function () { boxes.forEach(mark); });
  })();

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();

// Animated diagrams: data riding the lanes that are live for the step or the request picked.
// One drawing routine for both figures. With "reduce motion" on, the dots sit still on their lanes.
(function () {
  var figs = Array.prototype.slice.call(document.querySelectorAll(".flowfig"));
  if (!figs.length) return;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, drawn = [];
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function rect(cls, x, y, w, h, inner) { return '<g class="n ' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10"/>' + inner + "</g>"; }
  function txt(cls, x, y, s, anchor) { return '<text class="' + cls + '" x="' + x + '" y="' + y + '" text-anchor="' + (anchor || "middle") + '" dominant-baseline="central">' + esc(s) + "</text>"; }
  function finish(state, svg, W, H, lanes, nodes) {
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.innerHTML = "<g>" + lanes.join("") + "</g><g>" + nodes.join("") + '</g><g class="tok"></g>';
    state.live = Array.prototype.slice.call(svg.querySelectorAll("path.live")).map(function (p) { return { p: p, len: p.getTotalLength() }; });
    state.tok = svg.querySelector(".tok");
    state.tok.innerHTML = state.live.map(function () { return '<circle r="4.5"/><circle r="4.5"/><circle r="4.5"/>'; }).join("");
    place(state, performance.now());
  }
  function place(state, t) {
    if (!state.tok) return;
    state.live.forEach(function (o, i) {
      for (var k = 0; k < 3; k++) {
        var c = state.tok.children[i * 3 + k]; if (!c) return;
        var f = still ? (k + 1) / 4 : ((t / 2400) + k / 3) % 1, pt = o.p.getPointAtLength(f * o.len);
        c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
      }
    });
  }

  // Figure one: a night of data, from the sources to the people who read it.
  var SRC = [["Ad platforms", "Ads"], ["CRM leads", "CRM"], ["Tasks and calls", "Tasks"], ["Tag containers", "Tags"]];
  var CON = [["Web app", "App"], ["The team's Claude", "Claude"], ["Report decks", "Decks"], ["Alerts", "Alerts"]];
  var BLK = { raw: ["Raw", ["As delivered", "Never edited"], "As delivered"], stg: ["Staging", ["Cleaned", "One shape", "5 am build"], "Cleaned, one shape"], mart: ["Marts", ["Daily facts", "Rollups", "Tested"], "Tested tables"] };
  var STEPS = [
    { t: "Every source lands overnight", on: ["src", "raw"], flow: ["s"], b: "Google Ads arrives through the platform's own free transfer and a daily script. Microsoft Ads posts from a script inside each account. Tasks, call summaries and tag containers load every night. Nothing is changed on the way in." },
    { t: "Raw is the untouched copy", on: ["raw"], flow: [], b: "Each source keeps its own dataset, exactly as delivered. When a number looks wrong later, it can be traced all the way back to here." },
    { t: "5 am: dbt cleans and joins", on: ["raw", "stg"], flow: ["rs"], b: "A scheduled job runs dbt. Staging models fix names and types, remove duplicates and map every ad account to its client, so each platform ends up in one shape." },
    { t: "Marts are what people read", on: ["stg", "mart"], flow: ["sm"], b: "Daily facts, monthly and quarterly rollups, and leads matched to campaigns. About 950 tests guard 236 models. A failed test stops the build, so a bad number is never published." },
    { t: "Changes are tested before they ship", on: ["ci", "stg", "mart"], flow: ["ci"], b: "Every push builds the changed models, and the ones that depend on them, in a throwaway dataset and runs their tests. It deploys only if they pass." },
    { t: "Everything reads the same tables", on: ["mart", "con"], flow: ["c"], b: "The web app, the team's Claude, the report decks and the alerts all read the same tested tables. The app and a deck cannot disagree." },
    { t: "Built to cost nothing to host", on: ["src", "raw", "stg", "mart", "ci", "con"], flow: ["s", "rs", "sm", "c"], b: "Cost comes from how often tables are re-read, not from their size. The build re-processes recent days only, and the app keeps each answer until the next load." }
  ];
  function route(fig) {
    var svg = fig.querySelector("svg"), box = fig.querySelector(".flow-stage"), state = { live: [], tok: null }, cur = 0, playing = false, timer = null, seen = false;
    var q = function (s) { return fig.querySelector(s); };
    var dots = q(".flow-dots"); dots.innerHTML = STEPS.map(function (s, i) { return '<button type="button" data-i="' + i + '" aria-label="Step ' + (i + 1) + ": " + esc(s.t) + '">' + (i + 1) + "</button>"; }).join("");
    var hl = fig.querySelector("[data-hl-stage]");
    function draw() {
      // The drawing is a Hairline figure: light this step's parts and wires in it.
      if (hl) { hl.dispatchEvent(new CustomEvent("hl-set", { detail: { on: STEPS[cur].on, flow: STEPS[cur].flow } })); return; }
      if (!box.clientWidth) return;  // inside a folded part: drawn when the part opens
      var W = box.clientWidth, v = W < 560, H = v ? Math.max(360, Math.min(640, window.innerHeight - 400)) : Math.max(280, Math.min(420, window.innerHeight - 200)); box.style.height = H + "px";
      var st = STEPS[cur], on = st.on, fl = st.flow, lanes = [], nodes = [], m = 14;
      var cls = function (k) { return on.indexOf(k) >= 0 ? "on" : "off"; };
      var lane = function (k, d, dash) { lanes.push('<path class="lane' + (fl.indexOf(k) >= 0 ? " live" : "") + (dash ? " dash" : "") + '" d="' + d + '"/>'); };
      var i;
      if (!v) {
        var top = 70, colW = (W - 2 * m) / 5, bw = Math.min(160, colW - 26), short = bw < 134;
        var cx = function (n) { return m + colW * (n + 0.5); }, gap = 14, avail = H - top - 14, hn = Math.min(56, (avail - 3 * gap) / 4);
        var total = 4 * hn + 3 * gap, y0 = top + (avail - total) / 2, yc = function (n) { return y0 + n * (hn + gap) + hn / 2; };
        var L = function (n) { return cx(n) - bw / 2; }, R = function (n) { return cx(n) + bw / 2; };
        for (i = 0; i < 4; i++) {
          lane("s", "M" + R(0) + " " + yc(i) + "H" + L(1)); lane("rs", "M" + R(1) + " " + yc(i) + "H" + L(2));
          lane("sm", "M" + R(2) + " " + yc(i) + "H" + L(3)); lane("c", "M" + R(3) + " " + yc(i) + "H" + L(4));
          nodes.push(rect(cls("src"), L(0), yc(i) - hn / 2, bw, hn, txt("l", cx(0), yc(i), short ? SRC[i][1] : SRC[i][0])));
          nodes.push(rect(cls("con"), L(4), yc(i) - hn / 2, bw, hn, txt("l", cx(4), yc(i), short ? CON[i][1] : CON[i][0])));
        }
        ["raw", "stg", "mart"].forEach(function (k, j) {
          var b = BLK[k], x = cx(j + 1);
          nodes.push(rect(cls(k), L(j + 1), y0, bw, total, txt("h", x, y0 + 26, b[0]) + b[1].map(function (s, n) { return txt("sub", x, y0 + 54 + n * 20, s); }).join("")));
        });
        var cw = Math.min(230, bw * 1.7), cxm = (cx(2) + cx(3)) / 2, ct = 12, ch = 42;
        lane("ci", "M" + (cxm - cw * 0.25) + " " + (ct + ch) + "C" + (cxm - cw * 0.25) + " " + (ct + ch + 16) + " " + cx(2) + " " + (y0 - 16) + " " + cx(2) + " " + y0, true);
        lane("ci", "M" + (cxm + cw * 0.25) + " " + (ct + ch) + "C" + (cxm + cw * 0.25) + " " + (ct + ch + 16) + " " + cx(3) + " " + (y0 - 16) + " " + cx(3) + " " + y0, true);
        nodes.push(rect(cls("ci"), cxm - cw / 2, ct, cw, ch, txt("l", cxm, ct + ch / 2, cw < 170 ? "Checks" : "A check on every push")));
      } else {
        var ciw = Math.min(92, W * 0.24), laneR = W - m - ciw - 12, laneW = laneR - m, cW = laneW / 4, bw2 = cW - 8, bx = function (n) { return m + cW * (n + 0.5); };
        var hs = 46, hb = 60, g2 = (H - 2 * m - 2 * hs - 3 * hb) / 4, y = [m];
        y[1] = y[0] + hs + g2; y[2] = y[1] + hb + g2; y[3] = y[2] + hb + g2; y[4] = y[3] + hb + g2;
        for (i = 0; i < 4; i++) {
          var x2 = bx(i);
          lane("s", "M" + x2 + " " + (y[0] + hs) + "V" + y[1]); lane("rs", "M" + x2 + " " + (y[1] + hb) + "V" + y[2]);
          lane("sm", "M" + x2 + " " + (y[2] + hb) + "V" + y[3]); lane("c", "M" + x2 + " " + (y[3] + hb) + "V" + y[4]);
          nodes.push(rect(cls("src"), x2 - bw2 / 2, y[0], bw2, hs, txt("l", x2, y[0] + hs / 2, SRC[i][1])));
          nodes.push(rect(cls("con"), x2 - bw2 / 2, y[4], bw2, hs, txt("l", x2, y[4] + hs / 2, CON[i][1])));
        }
        ["raw", "stg", "mart"].forEach(function (k, j) {
          var b = BLK[k], yy = y[j + 1];
          nodes.push(rect(cls(k), m, yy, laneW, hb, txt("h", m + 14, yy + 21, b[0], "start") + txt("sub", m + 14, yy + 42, b[2], "start")));
        });
        var cxl = W - m - ciw, cy = (y[2] + y[3] + hb) / 2, t1 = y[2] + hb / 2, t2 = y[3] + hb / 2;
        lane("ci", "M" + cxl + " " + (cy - 12) + "C" + (cxl - 14) + " " + (cy - 12) + " " + (laneR + 14) + " " + t1 + " " + laneR + " " + t1, true);
        lane("ci", "M" + cxl + " " + (cy + 12) + "C" + (cxl - 14) + " " + (cy + 12) + " " + (laneR + 14) + " " + t2 + " " + laneR + " " + t2, true);
        nodes.push(rect(cls("ci"), cxl, cy - 28, ciw, 56, txt("l", cxl + ciw / 2, cy, "Checks")));
      }
      finish(state, svg, W, H, lanes, nodes);
    }
    function plan() {
      clearTimeout(timer);
      if (playing) timer = setTimeout(function () { go(cur + 1); }, 7000);
      q(".flow-play").textContent = playing ? "Pause" : "Play"; q(".flow-play").setAttribute("aria-pressed", String(playing));
    }
    function go(i) {
      cur = (i + STEPS.length) % STEPS.length;
      q(".flow-n").textContent = "Step " + (cur + 1) + " of " + STEPS.length; q(".flow-t").textContent = STEPS[cur].t; q(".flow-b").textContent = STEPS[cur].b;
      Array.prototype.forEach.call(dots.children, function (b, n) { if (n === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      draw(); plan();
    }
    q(".flow-prev").addEventListener("click", function () { playing = false; go(cur - 1); });
    q(".flow-next").addEventListener("click", function () { playing = false; go(cur + 1); });
    q(".flow-play").addEventListener("click", function () { playing = !playing; plan(); });
    dots.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { playing = false; go(Number(b.dataset.i)); } });
    if (window.ResizeObserver) new ResizeObserver(draw).observe(box); else window.addEventListener("resize", draw);
    // It plays by itself only while it is on screen, and only once you have reached it.
    if (window.IntersectionObserver && !still) new IntersectionObserver(function (es) {
      var inView = es[0].isIntersecting;
      if (inView && !seen) { seen = true; playing = true; }
      if (!inView) clearTimeout(timer); else plan();
    }, { threshold: 0.4 }).observe(fig);
    go(0); drawn.push(state);
  }

  // Figure two: the path one request takes.
  var PATHS = {
    claude: { t: "Someone asks the team's Claude a question.", e: ["pd", "bd", "dc"], n: ["pg", "bq", "dl", "claude"], b: "Claude calls a tool on the app's own connector. The token is looked up on that call, the person is loaded from Postgres, and the tool runs through the same data layer as the app: their clients only, from the cache when it can. Claude writes the sentences. It never does the sums." },
    app: { t: "An account lead opens a client page.", e: ["pd", "bd", "da"], n: ["pg", "bq", "dl", "app"], b: "The server knows who they are from sign-in and looks up their clients in Postgres. Only then does it ask the data layer for numbers. On a cache miss it runs one named query against the tested tables, with a cost cap." },
    deck: { t: "A monthly report builds.", e: ["bk"], n: ["bq", "deck"], b: "Code works out every number the report may quote from the tested tables. The model only writes around them, and a checker flags any slide that looks off. The result is a draft. A person approves it before anything reaches a client." }
  };
  function paths(fig) {
    var svg = fig.querySelector("svg"), box = fig.querySelector(".flow-stage"), state = { live: [], tok: null }, pick = "claude", tabs = fig.querySelector(".flow-tabs");
    var hl = fig.querySelector("[data-hl-stage]");
    function draw() {
      if (hl) {
        var rq = PATHS[pick];
        hl.dispatchEvent(new CustomEvent("hl-set", { detail: { on: rq.n, flow: rq.e } }));
        fig.querySelector(".flow-t").textContent = rq.t; fig.querySelector(".flow-b").textContent = rq.b;
        Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.dataset.r === pick)); });
        return;
      }
      if (!box.clientWidth) return;  // inside a folded part: drawn when the part opens
      var W = box.clientWidth, H = Math.max(250, Math.min(W < 560 ? 300 : 330, window.innerHeight - 220)), m = 14; box.style.height = H + "px";
      var colW = (W - 2 * m) / 3, bw = Math.min(200, colW - 30), short = bw < 132;
      var cx = function (i) { return m + colW * (i + 0.5); }, L = function (i) { return cx(i) - bw / 2; }, R = function (i) { return cx(i) + bw / 2; };
      var gap = 18, hn = Math.min(60, (H - 2 * m - 3 * gap) / 4), y = function (i) { return m + i * (hn + gap) + hn / 2; };
      var r = PATHS[pick], lanes = [], nodes = [];
      var c = function (k) { return r.n.indexOf(k) >= 0 ? "on" : "off"; };
      var lane = function (k, d) { lanes.push('<path class="lane' + (r.e.indexOf(k) >= 0 ? " live" : "") + '" d="' + d + '"/>'); };
      var boxAt = function (k, i, row, label, sub) { nodes.push(rect(c(k), L(i), y(row) - hn / 2, bw, hn, sub ? txt("l", cx(i), y(row) - 9, label) + txt("sub", cx(i), y(row) + 11, sub) : txt("l", cx(i), y(row), label))); };
      var dlTop = y(1) - hn / 2, dlH = y(2) - y(1) + hn, mid = (R(1) + L(2)) / 2, midL = (R(0) + L(1)) / 2;
      lane("pd", "M" + R(0) + " " + y(0) + "C" + midL + " " + y(0) + " " + midL + " " + (dlTop + 18) + " " + L(1) + " " + (dlTop + 18));
      lane("bd", "M" + R(0) + " " + y(3) + "C" + midL + " " + y(3) + " " + midL + " " + (dlTop + dlH - 18) + " " + L(1) + " " + (dlTop + dlH - 18));
      lane("dc", "M" + R(1) + " " + (dlTop + 18) + "C" + mid + " " + (dlTop + 18) + " " + mid + " " + y(0) + " " + L(2) + " " + y(0));
      lane("da", "M" + R(1) + " " + (dlTop + dlH / 2) + "C" + mid + " " + (dlTop + dlH / 2) + " " + mid + " " + y(1.5) + " " + L(2) + " " + y(1.5));
      lane("bk", "M" + R(0) + " " + (y(3) + 12) + "H" + L(2));
      boxAt("pg", 0, 0, "Postgres", short ? "Who you are" : "People and their clients");
      boxAt("bq", 0, 3, short ? "Warehouse" : "Tested tables", short ? "Numbers" : "Every number");
      boxAt("claude", 2, 0, short ? "Claude" : "The team's Claude", short ? "" : "Through the connector");
      boxAt("app", 2, 1.5, short ? "App" : "Web app", short ? "" : "Client pages");
      boxAt("deck", 2, 3, short ? "Decks" : "Report decks", short ? "" : "A draft for review");
      var subs = short ? ["Your clients", "Cache"] : ["Who is asking?", "Your clients only", "Cache, cost cap"];
      nodes.push(rect(c("dl"), L(1), dlTop, bw, dlH, txt("h", cx(1), dlTop + 24, "Data layer") + subs.map(function (s, n) { return txt("sub", cx(1), dlTop + 50 + n * 19, s); }).join("")));
      finish(state, svg, W, H, lanes, nodes);
      fig.querySelector(".flow-t").textContent = r.t; fig.querySelector(".flow-b").textContent = r.b;
      Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.dataset.r === pick)); });
    }
    tabs.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { pick = b.dataset.r; draw(); } });
    if (window.ResizeObserver) new ResizeObserver(draw).observe(box); else window.addEventListener("resize", draw);
    draw(); drawn.push(state);
  }

  // Figure three: a short line of steps, or a loop, with the data running along it.
  function chain(fig) {
    var svg = fig.querySelector("svg"), box = fig.querySelector(".flow-stage"), state = { live: [], tok: null }, steps = fig.dataset.steps.split("|"), loop = fig.dataset.loop;
    function draw() {
      if (!box.clientWidth) return;  // inside a folded part: drawn when the part opens
      var W = box.clientWidth, n = steps.length, m = 14, lanes = [], nodes = [], i, H;
      if (W >= 720) {
        H = loop ? 190 : 116; var gap = 22, bw = (W - 2 * m - (n - 1) * gap) / n, hn = 56, y = loop ? 34 : (H - hn) / 2;
        for (i = 0; i < n; i++) {
          var x = m + i * (bw + gap);
          if (i < n - 1) lanes.push('<path class="lane live" d="M' + (x + bw) + " " + (y + hn / 2) + "H" + (x + bw + gap) + '"/>');
          nodes.push(rect("on", x, y, bw, hn, txt("l", x + bw / 2, y + hn / 2, steps[i])));
        }
        if (loop) {
          var x0 = m + bw / 2, x1 = m + (n - 1) * (bw + gap) + bw / 2, yb = y + hn;
          lanes.push('<path class="lane live dash" d="M' + x1 + " " + yb + "C" + x1 + " " + (yb + 76) + " " + x0 + " " + (yb + 76) + " " + x0 + " " + yb + '"/>');
          nodes.push(txt("sub", (x0 + x1) / 2, yb + 38, loop));
        }
      } else {
        var hn2 = 44, g2 = 16, side = loop ? 44 : 0, bw2 = Math.min(W - 2 * m - side, 340); H = 2 * m + n * hn2 + (n - 1) * g2;
        for (i = 0; i < n; i++) {
          var yy = m + i * (hn2 + g2);
          if (i < n - 1) lanes.push('<path class="lane live" d="M' + (m + bw2 / 2) + " " + (yy + hn2) + "V" + (yy + hn2 + g2) + '"/>');
          nodes.push(rect("on", m, yy, bw2, hn2, txt("l", m + bw2 / 2, yy + hn2 / 2, steps[i])));
        }
        if (loop) { var xr = m + bw2, ya = m + (n - 1) * (hn2 + g2) + hn2 / 2, yt = m + hn2 / 2; lanes.push('<path class="lane live dash" d="M' + xr + " " + ya + "C" + (xr + 38) + " " + ya + " " + (xr + 38) + " " + yt + " " + xr + " " + yt + '"/>'); }
      }
      box.style.height = H + "px";
      finish(state, svg, W, H, lanes, nodes);
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(box); else window.addEventListener("resize", draw);
    draw(); drawn.push(state);
  }

  figs.forEach(function (fig) { (fig.dataset.flow === "paths" ? paths : fig.dataset.flow === "chain" ? chain : route)(fig); });
  function loop(t) { drawn.forEach(function (s) { place(s, t); }); requestAnimationFrame(loop); }
  if (!still) requestAnimationFrame(loop);
})();


// Charts draw themselves once, when they come on screen. With scripts off or "reduce motion" on they are simply there.
(function () {
  var figs = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (!figs.length || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  figs.forEach(function (fig) { fig.classList.add("armed"); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("seen"); io.unobserve(en.target); } });
  }, { threshold: 0.35 });
  figs.forEach(function (fig) { io.observe(fig); });
  // A client work card plays its picture again when the pointer comes back to it.
  Array.prototype.slice.call(document.querySelectorAll(".case-card")).forEach(function (card) {
    var pic = card.querySelector("[data-reveal]");
    if (!pic) return;
    card.addEventListener("pointerenter", function () {
      if (!pic.classList.contains("seen")) return;
      pic.classList.remove("seen"); void pic.offsetWidth; pic.classList.add("seen");
    });
  });
})();

// Projects carousel. With one project showing, or scripts off, it is simply the project.
(function () {
  var car = document.getElementById("pcar");
  if (!car) return;
  var track = car.querySelector(".pcar-track"), nav = car.querySelector(".pcar-nav");
  var slides = Array.prototype.filter.call(track.children, function (el) { return !el.hidden; });
  var tabs = Array.prototype.filter.call(car.querySelectorAll(".pcar-tabs button"), function (el) { return !el.hidden; });
  var arrows = car.querySelectorAll(".pcar-arrows button"), at = 0;
  if (slides.length < 2) return;
  nav.hidden = false;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function mark(i) {
    at = i;
    tabs.forEach(function (tab, n) { tab.setAttribute("aria-pressed", n === i ? "true" : "false"); });
    arrows[0].disabled = i === 0; arrows[1].disabled = i === slides.length - 1;
  }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: calm ? "auto" : "smooth" });
    mark(i);
  }
  tabs.forEach(function (tab, n) { tab.addEventListener("click", function () { go(n); }); });
  Array.prototype.forEach.call(arrows, function (b) { b.addEventListener("click", function () { go(at + Number(b.getAttribute("data-dir"))); }); });
  var tick = null;
  track.addEventListener("scroll", function () {
    clearTimeout(tick);
    tick = setTimeout(function () {
      var best = 0, gap = Infinity;
      slides.forEach(function (el, n) { var d = Math.abs(el.offsetLeft - slides[0].offsetLeft - track.scrollLeft); if (d < gap) { gap = d; best = n; } });
      mark(best);
    }, 90);
  }, { passive: true });
  mark(0);
})();

// The motif: layers of data with checks between them. Lime means "passed" or "the thing that matters".
// Two small motions say that, and only once each, when the thing reaches the screen.
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function once(els, fn, margin) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }); }, { rootMargin: margin || "0px 0px -12% 0px" });
    els.forEach(function (el) { io.observe(el); });
  }

  // Section edges: a lime top line starts as a plain hairline and turns lime when it reaches the screen,
  // like a layer passing its check.
  var accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  var probe = document.createElement("i"); probe.style.color = accent; document.body.appendChild(probe);
  var lime = getComputedStyle(probe).color; probe.remove();
  var edges = $$("main *").filter(function (el) {
    var st = getComputedStyle(el);
    return parseFloat(st.borderTopWidth) >= 2 && st.borderTopColor === lime && el.getBoundingClientRect().top > window.innerHeight * 0.8;
  });
  edges.forEach(function (el) { el.classList.add("edge", "edge-wait"); });
  once(edges, function (el) { el.classList.remove("edge-wait"); });

  // Rolling numbers: each digit of a result rolls into place, in the mono face, like a refreshed feed.
  var nums = $$(".nums b, .tiles dt").filter(function (b) { return /[0-9]/.test(b.textContent); });
  nums.forEach(function (b) {
    var node = null;
    for (var n = b.lastChild; n; n = n.previousSibling) if (n.nodeType === 3 && /[0-9]/.test(n.nodeValue)) { node = n; break; }
    if (!node) return;
    b.setAttribute("aria-label", b.textContent.trim());
    var frag = document.createDocumentFragment(), k = 0;
    node.nodeValue.split("").forEach(function (ch) {
      if (!/[0-9]/.test(ch)) { frag.appendChild(document.createTextNode(ch)); return; }
      var col = document.createElement("roll-d"); col.setAttribute("aria-hidden", "true");
      col.style.setProperty("--d", ch); col.style.setProperty("--k", k++);
      col.innerHTML = "<roll-c>" + "0123456789".split("").map(function (d) { return "<roll-n>" + d + "</roll-n>"; }).join("") + "</roll-c>";
      frag.appendChild(col);
    });
    node.parentNode.replaceChild(frag, node);
    b.classList.add("rolls");
  });
  once(nums, function (b) { b.classList.add("rolled"); });
})();

// Dec 12 (owner's call: no folding; a side menu like a docs page, on every page). A page with three or more sections
// gets a menu of them. Wide screen: a column down the left of the page, the sections and the headings inside each, the
// one on screen marked with a dot on the line. The column sits right beside the content, starts level with the first
// section, and scrolls by itself if the list is long. Narrower and phone: no column; the index at the top of the page
// does the job. Without this script the page is simply the page.
(function () {
  if (document.querySelector(".hero.v2")) return;
  var main = document.querySelector("main"); if (!main) return;
  var parts = Array.prototype.slice.call(main.querySelectorAll("p.part"));
  var heads = Array.prototype.slice.call(main.querySelectorAll("h2")).filter(function (h) { return !h.closest(".contact, .pager, details"); });
  var tops = parts.length >= 3 ? parts : heads;
  if (tops.length < 3) return;
  var nav = document.createElement("nav"); nav.className = "pmenu"; nav.setAttribute("aria-label", "Sections of this page");
  var title = document.createElement("small"); title.textContent = "On this page"; nav.appendChild(title);
  var ol = document.createElement("ol"); nav.appendChild(ol);
  var marks = [], links = [];
  function text(m) { var num = m.querySelector("b"), t = ""; Array.prototype.forEach.call(m.childNodes, function (n) { if (n !== num) t += n.textContent; }); return t.trim(); }
  function add(list, m, sub) {
    if (!m.id) m.id = "s-" + (marks.length + 1);
    var li = document.createElement("li"), a = document.createElement("a"); a.href = "#" + m.id; a.textContent = text(m);
    if (sub) a.className = "pm-sub";
    li.appendChild(a); list.appendChild(li); marks.push(m); links.push(a);
    return li;
  }
  tops.forEach(function (m, i) {
    var li = add(ol, m, false);
    if (tops !== parts) return;
    var next = parts[i + 1];
    var inside = heads.filter(function (h) { return (m.compareDocumentPosition(h) & 4) && (!next || (next.compareDocumentPosition(h) & 2)); });
    if (inside.length < 2) return;   // one heading under a part says the same thing twice
    var sub = document.createElement("ol"); li.appendChild(sub);
    inside.forEach(function (h) { add(sub, h, true); });
  });
  document.body.appendChild(nav);
  document.documentElement.classList.add("has-pmenu");
  // A page that has no index of its own gets one at the top of its content, for phones and narrower screens.
  if (!main.querySelector(".toc")) {
    var toc = document.createElement("nav"); toc.className = "toc"; toc.setAttribute("data-n", String(tops.length)); toc.setAttribute("aria-label", "On this page");
    var lab = document.createElement("small"); lab.textContent = "On this page"; toc.appendChild(lab);
    var list = document.createElement("ol"); toc.appendChild(list);
    tops.forEach(function (m, i) {
      var li = document.createElement("li"), a = document.createElement("a"), n = document.createElement("i");
      var own = /^(\d+)\.\s+(.*)$/.exec(text(m));   // a heading that already carries its number keeps it
      a.href = "#" + m.id; n.textContent = own ? own[1] : String(i + 1); a.appendChild(n); a.appendChild(document.createTextNode(own ? own[2] : text(m)));
      li.appendChild(a); list.appendChild(li);
    });
    var at = tops[0].closest(".cs-block, section") || tops[0];
    if (!main.contains(at) || at === main) at = tops[0];
    at.parentNode.insertBefore(toc, at);
  }
  var cur = -2;
  function paint() {
    var line = window.innerHeight * 0.35, now = -1;
    marks.forEach(function (m, i) { if (m.getBoundingClientRect().top <= line) now = i; });
    // The column starts level with the first section and then stays under the header.
    nav.style.top = Math.max(104, Math.round(marks[0].getBoundingClientRect().top)) + "px";
    // The column ends where the footer band begins, so the band never covers the list. The list scrolls inside it.
    var foot = document.querySelector(".contact"), cut = foot ? window.innerHeight - foot.getBoundingClientRect().top : 0;
    nav.style.bottom = Math.max(0, Math.round(cut)) + "px";
    if (now === cur) return; cur = now;
    links.forEach(function (a, i) {
      a.classList.toggle("on", i === now);
      if (i === now) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    links.forEach(function (a) { a.classList.remove("in"); });
    if (now >= 0) {
      var top = links[now].closest("ol ol"); if (top) top.parentNode.firstChild.classList.add("in");
      // keep the marked link in view inside the column
      var r = links[now].getBoundingClientRect(), n = nav.getBoundingClientRect();
      if (r.top < n.top + 40 || r.bottom > n.bottom - 40) nav.scrollTop += r.top - n.top - n.height / 2;
    }
  }
  var ask = false;
  window.addEventListener("scroll", function () { if (ask) return; ask = true; requestAnimationFrame(function () { ask = false; paint(); }); }, { passive: true });
  window.addEventListener("resize", function () { cur = -2; paint(); });
  paint();
})();

// Write-up pages (the platform, the GTM project and its parts, client work): a thin data line runs down the left
// margin. A lime dot travels it as you scroll, and each section's tick turns lime once the dot has passed it: the page
// reads like data moving through the stages. Not on the home page.
(function () {
  if (document.querySelector(".hero.v2")) return;
  var blocks = Array.prototype.slice.call(document.querySelectorAll(".cs-block"));
  if (blocks.length < 5) blocks = Array.prototype.slice.call(document.querySelectorAll("main h2")).filter(function (h) { return !h.closest(".contact, details:not([open])"); });
  if (blocks.length < 3) return;
  var host = blocks[0].closest(".wrap") || blocks[0].parentNode;
  host.classList.add("dline-host");
  var line = document.createElement("div"); line.className = "dline"; line.setAttribute("aria-hidden", "true");
  var dot = document.createElement("i"); dot.className = "dline-dot"; line.appendChild(dot);
  host.appendChild(line);
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, ticks = [], top0 = 0, h = 0, first = blocks[0];
  function measure() {
    var hr = host.getBoundingClientRect(), y = window.scrollY;
    var seen = blocks.filter(function (b) { return b.offsetParent !== null; });
    if (!seen.length) return;
    first = seen[0];
    top0 = first.getBoundingClientRect().top - hr.top;
    var last = seen[seen.length - 1];
    h = last.getBoundingClientRect().top - first.getBoundingClientRect().top + 24;
    line.style.top = top0 + "px"; line.style.height = h + "px";
    ticks.forEach(function (t) { t.el.remove(); }); ticks = [];
    seen.forEach(function (b) {
      var head = b.matches("h2") ? b : b.querySelector("h2") || b, off = head.getBoundingClientRect().top - first.getBoundingClientRect().top + 12;
      var t = document.createElement("b"); t.style.top = off + "px"; line.appendChild(t); ticks.push({ el: t, y: off });
    });
    paint();
  }
  function paint() {
    var start = first.getBoundingClientRect().top, at = still ? h : Math.max(0, Math.min(h, window.innerHeight * 0.45 - start));
    dot.style.transform = "translateY(" + at.toFixed(1) + "px)";
    line.style.setProperty("--fill", at.toFixed(1) + "px");
    ticks.forEach(function (t) { t.el.classList.toggle("on", at >= t.y); });
  }
  var ask = false;
  window.addEventListener("scroll", function () { if (ask) return; ask = true; requestAnimationFrame(function () { ask = false; paint(); }); }, { passive: true });
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  measure();
})();

// The flat diagrams draw themselves the first time they come into view: boxes and words appear in reading order and
// every connecting line draws in behind them, so the eye follows the path the data takes. Then a lime dot runs the lime
// lines once. Nothing loops, and with "reduce motion" the diagram is simply there.
(function () {
  if (!("IntersectionObserver" in window)) return;
  var NS = "http://www.w3.org/2000/svg", still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Step by step. One set of controls (Back, Play, Next, "Step 2 of 6") under anything that is a sequence: a diagram, the
  // platform map, a row of steps. render(i) lights step i. Play goes through once and stops; it starts by itself the first
  // time the thing is in view, unless the reader asked for less motion.
  function stepper(after, n, render, say) {
    var ui = document.createElement("div"), cur = 0, playing = false, timer = null;
    ui.className = "dsteps";
    ui.innerHTML = '<div class="dsteps-ctl"><button type="button" class="d-prev" aria-label="Previous step">Back</button><button type="button" class="d-play" aria-pressed="false">Play</button><button type="button" class="d-next" aria-label="Next step">Next</button><span class="d-n"></span></div>' + (say ? '<p class="d-t" aria-live="polite"></p>' : "");
    after.parentNode.insertBefore(ui, after.nextSibling);
    function plan() {
      clearTimeout(timer);
      if (playing && cur < n - 1) timer = setTimeout(function () { go(cur + 1); }, say ? 4200 : 2600); else playing = false;
      var pb = ui.querySelector(".d-play"); pb.textContent = playing ? "Pause" : "Play"; pb.setAttribute("aria-pressed", String(playing));
    }
    function go(i) {
      cur = Math.max(0, Math.min(n - 1, i));
      ui.querySelector(".d-n").textContent = "Step " + (cur + 1) + " of " + n;
      if (say) ui.querySelector(".d-t").textContent = say(cur);
      render(cur); plan();
    }
    ui.querySelector(".d-prev").addEventListener("click", function () { playing = false; go(cur - 1); });
    ui.querySelector(".d-next").addEventListener("click", function () { playing = false; go(cur + 1); });
    ui.querySelector(".d-play").addEventListener("click", function () { playing = !playing; if (playing && cur === n - 1) cur = -1; if (playing) go(cur + 1); else plan(); });
    ui.querySelector(".d-n").textContent = "Step 1 of " + n;
    if (say) ui.querySelector(".d-t").textContent = say(0);
    return { go: function (i) { playing = false; go(i); }, start: function () { playing = !still; go(0); }, now: function () { return cur; } };
  }
  function race(svg, lines) {
    if (still) return;
    lines.forEach(function (l) {
      var dot = document.createElementNS(NS, "circle"), t0 = null, L = l.getTotalLength();
      dot.setAttribute("r", 4.5); dot.setAttribute("class", "lean-dot"); svg.appendChild(dot);
      (function frame(now) {
        if (t0 === null) t0 = now;
        var f = Math.min(1, (now - t0) / 1100), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, pt = l.getPointAtLength(L * e);
        dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
        if (f < 1) requestAnimationFrame(frame); else setTimeout(function () { dot.remove(); }, 300);
      })(performance.now());
    });
  }
  var nearBox = function (pt, b, pad) { return pt.x >= b.x - pad && pt.x <= b.x + b.width + pad && pt.y >= b.y - pad && pt.y <= b.y + b.height + pad; };
  function endOf(p) { return p.getPointAtLength(p.getTotalLength()); }


  // The build diagrams: each step lights its box and the line into it, and a dot runs that line.
  Array.prototype.forEach.call(document.querySelectorAll(".figure[data-steps]"), function (fig) {
    var svg = fig.querySelector("svg.dia"), steps = JSON.parse(fig.getAttribute("data-steps"));
    if (!svg) return;
    var texts = Array.prototype.slice.call(svg.querySelectorAll("text")), allRects = Array.prototype.slice.call(svg.querySelectorAll("rect")).filter(function (r) { return !r.closest("defs"); });
    function boxFor(key) {
      var t = texts.filter(function (x) { return x.textContent.trim().indexOf(key) === 0; })[0]; if (!t) return null;
      var tb = t.getBBox(), c = { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 };
      return allRects.filter(function (r) { return nearBox(c, r.getBBox(), 0); })[0] || null;
    }
    var rects = steps.map(function (s) { return boxFor(s[0]); }), lines = Array.prototype.slice.call(svg.querySelectorAll(".dia-line"));
    function paint(i) {
      var r = rects[i], b = r && r.getBBox(), into = [];
      allRects.forEach(function (x) { x.classList.toggle("lit", x === r); });
      lines.forEach(function (l) { var on = !!b && nearBox(endOf(l), b, 8); l.classList.toggle("lit", on); if (on) into.push(l); });
      return into;
    }
    var st = stepper(fig.lastElementChild, steps.length, function (i) { race(svg, paint(i)); }, function (i) { return steps[i][1]; });
    svg.addEventListener("click", function (e) { var k = rects.indexOf(e.target.closest("rect")); if (k >= 0) st.go(k); });
    svg._steps = { start: st.start, paint: function () { paint(st.now()); } };
  });

  // The platform map: the sources, then the parts in order. Each step lights its boxes and the lines into them.
  Array.prototype.forEach.call(document.querySelectorAll(".amap-w[data-steps]"), function (wrap) {
    var svg = wrap.querySelector("svg.amap"), steps = JSON.parse(wrap.getAttribute("data-steps"));
    if (!svg) return;
    var srcs = Array.prototype.slice.call(svg.querySelectorAll(".nd.src")), parts = Array.prototype.slice.call(svg.querySelectorAll(".rg")), lines = Array.prototype.slice.call(svg.querySelectorAll(".pp"));
    function groupsFor(k) { return k === "src" ? srcs : parts.filter(function (g) { return (g.getAttribute("aria-label") || "").indexOf(k + ".") === 0; }); }
    function paint(i) {
      var on = groupsFor(steps[i][0]), boxes = on.map(function (g) { return g.getBBox(); }), into = [];
      srcs.concat(parts).forEach(function (g) { g.classList.toggle("lit", on.indexOf(g) >= 0); });
      lines.forEach(function (l) {
        var e = endOf(l), a = l.getPointAtLength(0);
        var hit = boxes.some(function (b) { return steps[i][0] === "src" ? nearBox(a, b, 10) : nearBox(e, b, 12); });
        l.classList.toggle("lit", hit); if (hit) into.push(l);
      });
      return into;
    }
    var st = stepper(wrap, steps.length, function (i) { race(svg, paint(i)); }, function (i) { return steps[i][1]; });
    svg._steps = { start: st.start, paint: function () { paint(st.now()); } };
  });

  // Rows of steps (how a sweep runs, how my week ran, and the like): one step at a time comes forward, the ones done
  // keep a lime link to the next, the ones to come wait a shade lighter.
  Array.prototype.forEach.call(document.querySelectorAll("ol.flow:not(.par), ol.wk"), function (ol) {
    var items = Array.prototype.slice.call(ol.children);
    if (items.length < 3) return;
    function paint(i) { items.forEach(function (li, n) { li.classList.toggle("now", n === i); li.classList.toggle("done", n < i); li.classList.toggle("later", n > i); }); ol.classList.add("stepping"); }
    var next = ol.nextElementSibling, after = next && next.classList.contains("wk-loop") ? next : ol;
    var st = stepper(after, items.length, paint, null);
    items.forEach(function (li, n) { li.addEventListener("click", function () { st.go(n); }); });
    var io = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; io.disconnect(); setTimeout(st.start, 400); }, { threshold: 0.5 });
    io.observe(ol);
  });

  Array.prototype.forEach.call(document.querySelectorAll("svg.dia, .scene svg, svg.amap, .chart svg"), function (svg) {
    var parts = Array.prototype.slice.call(svg.querySelectorAll("rect, path, text, line, circle, polyline")).filter(function (el) { return !el.closest("defs, marker"); });
    if (!parts.length) return;
    if (still) { run(svg); return; }  // nothing moves: the diagram is simply there, and still answers the pointer
    // Reading order: top to bottom, then left to right, by where each piece starts.
    var at = parts.map(function (el, i) { var b; try { b = el.getBBox(); } catch (e) { b = { x: 0, y: 0 }; } return { el: el, x: b.x, y: b.y, i: i }; });
    at.sort(function (a, b) { return Math.round(a.y / 24) - Math.round(b.y / 24) || a.x - b.x || a.i - b.i; });
    svg.classList.add("draw-wait");
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      var step = Math.min(120, 2600 / at.length);
      at.forEach(function (o, n) {
        var el = o.el, isLine = /^(path|line|polyline)$/.test(el.tagName) && !el.closest(".nd, .rg") && (el.getAttribute("fill") === "none" || /line|wire|pp|ln|lane|ah|dia-line/.test(el.getAttribute("class") || ""));
        el.style.setProperty("--d", (n * step) + "ms");
        if (isLine && el.getTotalLength) { var L = el.getTotalLength(); el.style.strokeDasharray = L; el.style.setProperty("--len", L); el.classList.add("draw-line");
          if (el.getAttribute("marker-end")) { el.style.markerEnd = "none"; setTimeout(function () { el.style.markerEnd = ""; }, n * step + 1150); } }
        else el.classList.add("draw-in");
      });
      requestAnimationFrame(function () { svg.classList.remove("draw-wait"); svg.classList.add("drawing"); });
      var total = at.length * step + 1100;
      setTimeout(function () {
        at.forEach(function (o) { if (o.el.classList.contains("draw-line")) { o.el.style.strokeDasharray = ""; o.el.classList.remove("draw-line"); } });
        run(svg);
      }, total);
    }, { threshold: 0.35 });
    io.observe(svg);
  });
  // Point at a box: it and the lines that touch it light up. At rest the lines are quiet, so the lit path reads as one story.
  function lightable(svg) {
    if (!svg.matches("svg.dia, .scene svg")) return;
    var boxes = Array.prototype.slice.call(svg.querySelectorAll("rect")).filter(function (r) { return !r.closest("defs"); }).map(function (r) { return { el: r, b: r.getBBox() }; });
    var lines = Array.prototype.slice.call(svg.querySelectorAll(".dia-line, .wire")).map(function (p) { var L = p.getTotalLength(); return { el: p, a: p.getPointAtLength(0), z: p.getPointAtLength(L) }; });
    var near = function (pt, b) { return pt.x >= b.x - 8 && pt.x <= b.x + b.width + 8 && pt.y >= b.y - 8 && pt.y <= b.y + b.height + 8; };
    var lit = null;
    function light(box) {
      if (box === lit) return;
      lit = box;
      svg.classList.toggle("pointing", !!box);
      boxes.forEach(function (o) { o.el.classList.toggle("lit", o === box); });
      lines.forEach(function (l) { l.el.classList.toggle("lit", !!box && (near(l.a, box.b) || near(l.z, box.b))); });
    }
    svg.addEventListener("pointermove", function (e) {
      var m = svg.getScreenCTM(); if (!m) return;
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; pt = pt.matrixTransform(m.inverse());
      light(boxes.filter(function (o) { return near(pt, { x: o.b.x + 8, y: o.b.y + 8, width: o.b.width - 16, height: o.b.height - 16 }); })[0] || null);
    });
    svg.addEventListener("pointerleave", function () { light(null); if (svg._steps) svg._steps.paint(); });
    svg._boxes = boxes; svg._lines = lines; svg._near = near;
  }
  function run(svg) {
    lightable(svg);
    if (svg._steps) { svg._steps.start(); return; }
    if (still) return;
    var lines = Array.prototype.slice.call(svg.querySelectorAll(".dia-line, .wire, .pp")).filter(function (p) { return p.getTotalLength && p.getTotalLength() > 8; });
    if (!lines.length) return;
    var dot = document.createElementNS(NS, "circle"), i = 0, t0 = null, per = 850;
    dot.setAttribute("r", 4.5); dot.setAttribute("class", "lean-dot");
    svg.appendChild(dot);
    function frame(now) {
      if (t0 === null) t0 = now;
      var f = (now - t0) / per;
      if (f >= 1) { i++; t0 = now; f = 0; }
      if (i >= lines.length) { dot.remove(); return; }
      var p = lines[i], pt = p.getPointAtLength(p.getTotalLength() * (f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2));
      dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();

// Reason cards: when the grid first scrolls into view, each icon pops once, one after another.
(() => {
  const grids = document.querySelectorAll(".why");
  if (!grids.length || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.querySelectorAll("article").forEach((a, i) => a.style.setProperty("--n", i));
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }
  }, { threshold: 0.25 });
  grids.forEach((g) => io.observe(g));
})();

// Step maps: the group icons fade in once, the first time the figure is on screen.
(() => {
  const blocks = document.querySelectorAll(".figure:has(.dia-ic)");
  if (!blocks.length || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.querySelectorAll(".dia-ic").forEach((el, i) => el.style.setProperty("--n", i));
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }
  }, { threshold: 0.3 });
  blocks.forEach((b) => io.observe(b));
})();

// The home page drawing. It plays once when the page opens: each dot of raw data leaves the pile, runs through the three
// steps and lands in its place. It turns lime once code has checked it. One dot fails the check, goes back to the draft
// step and comes through again. Then the drawing rests, finished, and Replay runs it again. Nothing loops. With "reduce
// motion" it is simply there.
(function () {
  var svg = document.querySelector("svg.hflow"); if (!svg) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var NS = "http://www.w3.org/2000/svg", btn = document.querySelector(".hflow-replay");
  var raws = Array.prototype.slice.call(svg.querySelectorAll(".hf-raw")), dones = Array.prototype.slice.call(svg.querySelectorAll(".hf-done"));
  var boxes = Array.prototype.slice.call(svg.querySelectorAll(".hf-box")), spans = [[96, 160], [166, 230], [236, 300]];
  var IN = 520, RUN = 1150, OUT = 460, GAP = 105, BACK = 6, frame = null;
  function ease(f) { return f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; }
  function play() {
    cancelAnimationFrame(frame); if (btn) btn.hidden = true;
    Array.prototype.forEach.call(svg.querySelectorAll(".hf-go"), function (d) { d.remove(); });
    svg.classList.add("play"); dones.forEach(function (d) { d.style.opacity = ""; }); raws.forEach(function (r) { r.style.opacity = ""; });
    var movers = raws.map(function (r, i) {
      var d = document.createElementNS(NS, "circle"); d.setAttribute("r", 4.5); d.setAttribute("class", "hf-go"); d.style.display = "none";
      if (i === BACK) svg.appendChild(d); else svg.insertBefore(d, boxes[0]);   // dots pass behind the steps; the one sent back stays in view
      return { el: d, raw: r, done: dones[i], x0: +r.getAttribute("cx"), y0: +r.getAttribute("cy"), x1: +dones[i].getAttribute("cx"), y1: +dones[i].getAttribute("cy"),
               start: i * GAP + (i > BACK ? 700 : 0), extra: i === BACK ? 900 : 0, landed: false };
    });
    var t0 = performance.now();
    (function tick(now) {
      var t = now - t0, lit = [false, false, false], left = 0;
      movers.forEach(function (m) {
        if (m.landed) return; left++;
        var u = t - m.start; if (u < 0) return;
        m.raw.style.opacity = "0"; m.el.style.display = "";
        var x, y, state = "";
        if (u < IN) { var f = ease(u / IN); x = m.x0 + (90 - m.x0) * f; y = m.y0 + (150 - m.y0) * f; }
        else if (u < IN + RUN + m.extra) {
          var v = u - IN; y = 150;
          if (!m.extra) x = 90 + 220 * (v / RUN);
          else {
            // to the check step, back to the draft step, then all the way through
            var a = RUN * 0.5, b = a + 450, c = b + 450;
            if (v < a) x = 90 + 108 * (v / a);
            else if (v < b) { x = 198 - 70 * ease((v - a) / 450); state = "bad"; }
            else if (v < c) { x = 128 + 70 * ease((v - b) / 450); state = "bad"; }
            else x = 198 + 112 * ((v - c) / (RUN + m.extra - c));
          }
          if (!state && x > 198) state = "ok";
        } else if (u < IN + RUN + m.extra + OUT) { var g = ease((u - IN - RUN - m.extra) / OUT); x = 310 + (m.x1 - 310) * g; y = 150 + (m.y1 - 150) * g; state = "ok"; }
        else { m.landed = true; m.el.remove(); m.done.style.opacity = "1"; return; }
        m.el.setAttribute("cx", x.toFixed(1)); m.el.setAttribute("cy", y.toFixed(1)); m.el.setAttribute("class", "hf-go" + (state ? " " + state : ""));
        spans.forEach(function (s, k) { if (y === 150 && x >= s[0] && x <= s[1]) lit[k] = true; });
      });
      boxes.forEach(function (b, k) { b.classList.toggle("lit", lit[k]); });
      if (left) frame = requestAnimationFrame(tick);
      else { svg.classList.remove("play"); dones.forEach(function (d) { d.style.opacity = ""; }); raws.forEach(function (r) { r.style.opacity = ""; }); if (btn) btn.hidden = false; }
    })(t0);
  }
  if (btn) btn.addEventListener("click", play);
  setTimeout(play, 500);
})();
