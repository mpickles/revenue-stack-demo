// Hairline host for the home page. The figure (hero-stack.js) calls hairline() once; this mounts it in the
// hero, shows its read-out with a longer label, and plays its tour once, one lap, when the page opens, so a phone
// visitor sees it answer too. The tour gives way the moment a real pointer arrives.
(function () {
  var stage = document.querySelector(".hero-sys [data-hl-stage]");
  var out = document.querySelector(".hero-sys .hero-read");
  var LONG = { rest: "Point at a layer", ads: "Ads: Google, Microsoft", tags: "Tags: Tag Manager, GA4", crm: "CRM: HubSpot, Salesforce", work: "Work: tasks, calls, notes", warehouse: "Warehouse: BigQuery" };
  window.hairline = function (figure) {
    if (!stage) return;
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", figure.means);
    var svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    var text = null;
    var read = {
      get textContent() { return text; },
      set textContent(v) { text = v == null ? "" : String(v); if (out) out.textContent = LONG[text] || text; },
    };
    figure.mount({ stage: stage, svg: svg, read: read }, figure.range[1]);
    if (text === null) read.textContent = "rest";
    if (HL.reducedMotion() || !figure.tour) return;
    var played = false;
    function play() { if (played) return; played = true; setTimeout(function () { var lap = HL.tour(stage, figure.tour, function (i) { if (figure.tour[i] === null) lap.stop(); }); }, 900); }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.5 });
      io.observe(stage);
    } else play();
  };
})();
