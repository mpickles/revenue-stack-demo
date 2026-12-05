// Hairline host. Each figure file calls hairline() once; this mounts it in every stage on the page that
// names it (data-hl-stage="<name>"), shows the read-out under it with a longer label (or lights the matching row of its list), and plays its
// tour once, one lap, when the stage first comes into view. The tour gives way the moment a real pointer arrives.
(function () {
  var LONG = {
    desk: { rest: "Point at something on my desk", projects: "Laptop: my projects", notebook: "Notebook: where I have worked", phone: "Phone: get in touch", alpaca: "Alpaca: how I got here", camera: "Camera: I'm into photography, on an old Canon 60D", headphones: "Headphones: I'm into music, always on", window: "Chicago: I live here, in the Loop", lamp: "Lamp: lights on, lights off" },
    parts: { rest: "Point at a part", site: "1. Tracked site", routing: "2. Lead routing", nurture: "3. Nurture and sync", monitors: "4. Monitoring" },
    keys: { rest: "Point at a part", "data in": "1. Getting the data in", cleaning: "2. Cleaning and testing", "web app": "3. The web app", reports: "4. Reports and notes", audit: "5. Tracking audit", budgets: "6. Search terms and budgets" },
    empty: { rest: "Nothing filed here" }
  };
  window.hairline = function (figure) {
    var stages = Array.prototype.slice.call(document.querySelectorAll('[data-hl-stage="' + figure.name + '"]'));
    if (!stages.length) return;
    HL.inject(document);
    stages.forEach(function (stage) {
      var box = stage.closest("figure") || stage.parentElement, out = box && box.querySelector(".hl-read"), words = figure.labels || LONG[figure.name] || {};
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
          var said = words[text], row = items.filter(function (li) { return li.getAttribute("data-k") === text; })[0];
          if (!said && row) { var b = row.querySelector("b"), sp = row.querySelector("span"); said = b && sp ? b.textContent + ": " + sp.textContent : row.textContent; }
          if (out) out.textContent = said || (text === "rest" ? "Point at a part" : text);
          items.forEach(function (li) { li.classList.toggle("on", li.getAttribute("data-k") === text); });
          stage.style.cursor = figure.name === "desk" && /^(projects|notebook|phone|alpaca|lamp)$/.test(text) ? "pointer" : "";
        },
      };
      figure.mount({ stage: stage, svg: svg, read: read }, figure.range[1]);
      // The list drives the drawing too: pointing at a row picks its part.
      items.forEach(function (li) {
        li.addEventListener("mouseenter", function () { stage.dispatchEvent(new CustomEvent("hl-pick", { detail: li.getAttribute("data-k") })); });
        li.addEventListener("mouseleave", function () { stage.dispatchEvent(new CustomEvent("hl-pick", { detail: null })); });
      });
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
      if (HL.reducedMotion() || !figure.tour || stage.hasAttribute("data-hl-still") || !("IntersectionObserver" in window)) return;
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setTimeout(function () { var lap = HL.tour(stage, figure.tour, function (i) { if (figure.tour[i] === null) lap.stop(); }); }, 600);
      }, { threshold: 0.5 });
      io.observe(stage);
    });
  };
})();

// The scene kit: most figures on the sub-pages are a few solids on a plinth, joined by wires. A figure file gives the
// parts and the wires as data and gets a Hairline mount back. The part under the pointer lifts and takes the bright
// edge, and its wires light. When the figure first comes into view, a lime dot runs the wires once, in order, to show
// the way things move. Nothing loops, and with "reduce motion" the dot does not run.
(function () {
  var H = window.HL;
  var rings = H.rings, circ = H.circ;
  var depthOf = function (az) { var a = az * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); return function (x, y) { return x * s + y * c; }; };
  var K = depthOf(45);
  /** A rounded box from (x0, y0) to (x1, y1), standing from z0 to z1. r is the corner radius, b the crease inset. */
  function box(x0, y0, x1, y1, z0, z1, r, b) {
    r = r == null ? 2.5 : r; b = b == null ? 1 : b;
    return { ring: rings(x0, y0, x1, y1, r, b), z0: z0, z1: z1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  /** A cylinder at (cx, cy) of radius R, standing from z0 to z1. */
  function cyl(cx, cy, R, z0, z1, b) {
    b = b == null ? 1.2 : b;
    var sh = function (ring) { return ring.map(function (q) { return { u: q.u + cx, v: q.v + cy, nu: q.nu, nv: q.nv }; }); };
    return { ring: [sh(circ(R, 44)), sh(circ(Math.max(0.4, R - b), 44))], z0: z0, z1: z1, cx: cx, cy: cy };
  }
  /** Any solid given by its corners: drawn as the hull of their projections. */
  function hullOf(points) {
    var xs = points.map(function (q) { return q[0]; }), ys = points.map(function (q) { return q[1]; }), zs = points.map(function (q) { return q[2]; });
    var cx = (Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2, cy = (Math.min.apply(0, ys) + Math.max.apply(0, ys)) / 2;
    return { custom: function (P) { return { sil: H.poly(H.hull(points.map(function (q) { return P(q[0], q[1], q[2]); }))), crease: "" }; }, z0: Math.min.apply(0, zs), z1: Math.max.apply(0, zs), cx: cx, cy: cy };
  }
  /** A thin panel standing up along x at depth y (a screen, a slide, a gate), from z0 to z1. */
  function panel(x0, x1, y, z0, z1, t) {
    return box(x0, y - (t || 1.6), x1, y, z0, z1, 1.6, 0.6);
  }

  /** The point a fraction f of the way along a screen polyline of length L. */
  function along(pts, L, f) {
    var want = L * f;
    for (var i = 1; i < pts.length; i++) {
      var s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (want <= s || i === pts.length - 1) { var u = s ? Math.min(1, want / s) : 1; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; }
      want -= s;
    }
    return pts[pts.length - 1];
  }

  function scene(cfg) {
    var az = cfg.az == null ? 45 : cfg.az, k = cfg.k || 0.5, LIFT = cfg.lift || 10, Kd = depthOf(az);
    return function mount(ctx, value) {
      var stage = ctx.stage, svg = ctx.svg, read = ctx.read, bag = H.disposer(), lift = value;
      var C = H.Cam(az, k, cfg.scale || 1.4);
      H.fit(C, cfg.fit, 200, cfg.cy || 160);
      var P = H.proj(C), front = H.facing(C);
      var base = H.mk("g", {}, svg), wiresG = H.mk("g", {}, svg), g = H.mk("g", {}, svg), top = H.mk("g", {}, svg);
      if (cfg.plinth) { var q = cfg.plinth, pr = rings(q[0], q[1], q[2], q[3], q[4] || 8, 2); H.put(H.solid(base), H.prism(P, front, pr[0], pr[1], -5, 0)); }
      var wires = (cfg.wires || []).map(function (w) {
        var el = H.mk("path", { class: "nf lo" + (w.dash ? " dash" : "") }, wiresG);
        var pts = w.pts.map(function (p) { return P(p[0], p[1], p[2] || 0.4); });
        el.setAttribute("d", H.open(pts));
        return { el: el, on: w.on || [], tag: w.tag, pts: pts };
      });
      var objs = cfg.objects.map(function (o) {
        var p0 = o.parts[0];
        return Object.assign({}, o, { depth: o.depth != null ? o.depth : Kd(p0.cx, p0.cy), sp: H.spring(0), drawn: NaN });
      }).sort(function (a, b) { return a.depth - b.depth; });
      objs.forEach(function (o) {
        o.g = H.mk("g", o.ghost || o.cls ? { class: [o.ghost ? "ghost" : "", o.cls || ""].join(" ").trim() } : {}, g);
        o.els = o.parts.map(function () { return H.solid(o.g); });
        if (o.lines) o.path = H.mk("path", { class: "nf lo" }, o.g);
        if (o.marks) o.mark = H.mk("path", { class: "nf mk" }, o.g);
        var zt = -1e9, zb = 1e9, sx = 0, sy = 0;
        o.parts.forEach(function (p) { zt = Math.max(zt, p.z1); zb = Math.min(zb, p.z0); sx += p.cx; sy += p.cy; });
        o.rest = o.at ? P(o.at[0], o.at[1], o.at[2]) : P(sx / o.parts.length, sy / o.parts.length, (zt + zb) / 2);
      });
      function draw(o) {
        var h = o.sp.x;
        if (h === o.drawn) return;
        o.drawn = h;
        var Ph = function (x, y, z) { return P(x, y, z + h); };
        o.parts.forEach(function (p, i) { H.put(o.els[i], p.custom ? p.custom(Ph) : H.prism(P, front, p.ring[0], p.ring[1], p.z0 + h, p.z1 + h)); });
        if (o.lines) o.path.setAttribute("d", o.lines(Ph));
        if (o.marks) o.mark.setAttribute("d", o.marks(Ph));
      }
      var B = H.register(stage, function (dt) { var m = false; objs.forEach(function (o) { if (H.stepS(o.sp, dt)) m = true; draw(o); }); return m; });
      bag.add(B.unregister);
      var act = "", setOn = null, setFlow = null;
      function choose(name, force) {
        if (name === act && !force) return;
        act = name;
        var lit = name ? [name] : setOn || [cfg.rest];
        objs.forEach(function (o) {
          o.sp.t = o.name === name ? lift : 0;
          o.els.forEach(function (e) { e.sil.classList.toggle("hi", lit.indexOf(o.name) >= 0); });
        });
        wires.forEach(function (w) {
          var on = name ? name === cfg.hub || w.on.indexOf(name) >= 0 : setFlow ? setFlow.indexOf(w.tag) >= 0 : cfg.rest === cfg.hub || w.on.indexOf(cfg.rest) >= 0;
          w.el.classList.toggle("hi", on); w.el.classList.toggle("lo", !on);
        });
        read.textContent = name || "rest";
        if (cfg.go) stage.style.cursor = name && cfg.go[name] ? "pointer" : "";
        B.wake();
      }
      function hit(p) {
        var best = null, d0 = cfg.reach || 34;
        objs.forEach(function (o) { var d = Math.hypot(p[0] - o.rest[0], p[1] - o.rest[1]); if (d < d0) { d0 = d; best = o.name; } });
        return best;
      }
      bag.add(H.pointer(stage, { move: function (p) { choose(hit(p)); }, leave: function () { choose(null); } }));
      // A part with a page (cfg.go) opens it on a click.
      if (cfg.go) {
        var open = function () { var to = act && cfg.go[act]; if (to) location.href = to; };
        stage.addEventListener("click", open);
        bag.add(function () { stage.removeEventListener("click", open); });
      }
      var pick = function (e) { choose(e.detail); };
      stage.addEventListener("hl-pick", pick);
      bag.add(function () { stage.removeEventListener("hl-pick", pick); });
      // A stepper outside the drawing can light a set of parts and wires (hl-set). Dots then run the lit wires once.
      var dots = [];
      function race(ws) {
        dots.forEach(function (d) { d.remove(); }); dots = [];
        if (H.reducedMotion() || !ws.length) return;
        var t0 = null, per = cfg.legMs || 900;
        var legs = ws.map(function (w) { var L = 0; for (var i = 1; i < w.pts.length; i++) L += Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]); return { pts: w.pts, L: L, dot: H.mk("circle", { class: "dot", r: 3, cx: -20, cy: -20 }, top) }; });
        dots = legs.map(function (l) { return l.dot; });
        function frame(now) {
          if (t0 === null) t0 = now;
          var f = Math.min(1, (now - t0) / per), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
          legs.forEach(function (l) { var q = along(l.pts, l.L, e); l.dot.setAttribute("cx", q[0]); l.dot.setAttribute("cy", q[1]); });
          if (f < 1) requestAnimationFrame(frame); else setTimeout(function () { dots.forEach(function (d) { d.remove(); }); }, 250);
        }
        requestAnimationFrame(frame);
      }
      var setter = function (e) { setOn = e.detail.on; setFlow = e.detail.flow; choose(null, true); race(wires.filter(function (w) { return setFlow.indexOf(w.tag) >= 0; })); };
      stage.addEventListener("hl-set", setter);
      bag.add(function () { stage.removeEventListener("hl-set", setter); });
      // The run: once, the first time the figure is in view. A dot travels each wire listed in cfg.run, in order.
      if (cfg.run && !H.reducedMotion() && !stage.hasAttribute("data-hl-still") && "IntersectionObserver" in window) {
        var dot = H.mk("circle", { class: "dot", r: 3.2, cx: -20, cy: -20 }, top), io = new IntersectionObserver(function (es) {
          if (!es[0].isIntersecting) return;
          io.disconnect();
          var legs = cfg.run.filter(function (i) { return wires[i]; }).map(function (i) { return wires[i].pts; }), t0 = null, per = cfg.legMs || 700;
          var lens = legs.map(function (pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; });
          function at(pts, L, f) {
            var want = L * f;
            for (var i = 1; i < pts.length; i++) {
              var s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
              if (want <= s || i === pts.length - 1) { var u = s ? Math.min(1, want / s) : 1; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; }
              want -= s;
            }
            return pts[pts.length - 1];
          }
          function frame(now) {
            if (t0 === null) t0 = now;
            var e = (now - t0) / per, i = Math.floor(e);
            if (i >= legs.length) { dot.remove(); return; }
            var f = e - i, ease = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, q = at(legs[i], lens[i], ease);
            dot.setAttribute("cx", q[0]); dot.setAttribute("cy", q[1]);
            requestAnimationFrame(frame);
          }
          setTimeout(function () { requestAnimationFrame(frame); }, 300);
        }, { threshold: 0.4 });
        io.observe(stage);
        bag.add(function () { io.disconnect(); });
      }
      bag.add(function () { svg.replaceChildren(); });
      return { set: function (v) { lift = v; }, destroy: bag.dispose };
    };
  }
  window.HLKit = { box: box, cyl: cyl, hullOf: hullOf, panel: panel, scene: scene, K: K };
})();
