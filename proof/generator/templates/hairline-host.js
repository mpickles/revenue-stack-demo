// Hairline host. Each figure file calls hairline() once; this mounts it in every stage on the page that
// names it (data-hl-stage="<name>"), shows the read-out under it with a longer label (or lights the matching row of its list), and plays its
// tour once, one lap, when the stage first comes into view. The tour gives way the moment a real pointer arrives.
(function () {
  var LONG = {
    desk: { rest: "Point at something on my desk", projects: "Laptop: my projects", notebook: "Notebook: where I have worked", phone: "Phone: get in touch", alpaca: "Alpaca: how I got here", camera: "Camera: I'm into photography, on an old Canon 60D", headphones: "Headphones: I'm into music, always on", window: "Chicago: I live here, in the Loop", lamp: "Lamp: lights on, lights off" },
    parts: { rest: "Point at a part", site: "1. Tracked site", routing: "2. Lead routing", nurture: "3. Nurture and sync", monitors: "4. Monitoring" },
    keys: { rest: "Point at a part", "data in": "1. Getting the data in", cleaning: "2. Cleaning and testing", "web app": "3. The web app", reports: "4. Reports and notes", audit: "5. Tracking audit", budgets: "6. Search terms and budgets" },
    empty: { rest: "Nothing filed here" },
    "pf-data-in": { rest: "Point at a part", "google ads": "Google Ads", "microsoft ads": "Microsoft Ads", crm: "CRM leads", tags: "Tag containers", tasks: "Tasks and call summaries", warehouse: "The warehouse: every client's data, cleaned and tested", "web app": "The web app: the whole account on one page", reports: "Reports and alerts: built overnight", claude: "The team's Claude: asks get the real numbers" }
  };
  window.hairline = function (figure) {
    var stages = Array.prototype.slice.call(document.querySelectorAll('[data-hl-stage="' + figure.name + '"]'));
    if (!stages.length) return;
    HL.inject(document);
    stages.forEach(function (stage) {
      var box = stage.closest("figure"), out = box && box.querySelector(".hl-read"), words = LONG[figure.name] || {};
      var items = box ? Array.prototype.slice.call(box.querySelectorAll(".hl-legend li")) : [];
      stage.setAttribute("data-hairline", figure.name);
      stage.setAttribute("role", "img");
      stage.setAttribute("aria-label", figure.means);
      var svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
      var text = null;
      var read = {
        get textContent() { return text; },
        set textContent(v) {
          text = v == null ? "" : String(v);
          if (out) out.textContent = words[text] || text;
          items.forEach(function (li) { li.classList.toggle("on", li.getAttribute("data-k") === text); });
          stage.style.cursor = figure.name === "desk" && /^(projects|notebook|phone|alpaca|lamp)$/.test(text) ? "pointer" : "";
        },
      };
      figure.mount({ stage: stage, svg: svg, read: read }, figure.range[1]);
      // The desk's objects are links: the one under the pointer opens its part of the page.
      var GO = { projects: "#work", notebook: "#experience", phone: "#contact", alpaca: "#about" };
      if (figure.name === "desk") {
        stage.addEventListener("click", function () {
          if (text === "lamp") { var t = document.querySelector("[data-theme-toggle]"); if (t) t.click(); return; }
          var to = GO[text] && document.querySelector(GO[text]);
          if (to) to.scrollIntoView({ behavior: HL.reducedMotion() ? "auto" : "smooth" });
        });
      }
      if (text === null) read.textContent = "rest";
      if (HL.reducedMotion() || !figure.tour || !("IntersectionObserver" in window)) return;
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setTimeout(function () { var lap = HL.tour(stage, figure.tour, function (i) { if (figure.tour[i] === null) lap.stop(); }); }, 600);
      }, { threshold: 0.5 });
      io.observe(stage);
    });
  };
})();
