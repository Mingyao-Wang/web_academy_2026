// Pixel-art western standoff ("Author" vs "Reviewer Comments") shown along the
// bottom of the homepage after the bouncing square is caught. Decorative only;
// this file is loaded on demand by the homepage script.
//
// Background cycle (~27 s): dusk -> a nine-headed shark swallows the sun and
// spits out the moon -> night -> a sharknado sucks up the moon and spits the
// sun back out -> dusk.
(function () {
  if (window.showStandoff) return;

  var LH = 80, HORIZON = 58, FEET = 76, SUN_Y = 46, MOON_Y = 24;
  var PHASES = [["dusk", 6], ["shark", 7], ["night", 8], ["nado", 6]];
  var CYCLE = 27, TAU = Math.PI * 2;
  var box, canvas, ctx, closeBtn, LW, cx, spacing, height, scenery, stars;
  var raf = null, t0 = null, frozen = null;
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var DUSK = {
    sky: ["#e8935a", "#ec9f63", "#efac6e", "#f2b97a", "#f4c588", "#f6d197", "#f7dba6"],
    cloud: "#ffdda5", cloudShade: "#d88159", far: "#e7a36c", haze: "#f3bd83",
    mesa: "#cf8055", mesaDark: "#b86b49", edge: "#ed9e65", scree: "#db8f5c",
    bld: "#925735", wood: "#ab6a41", board: "#bc7c4c", beam: "#713e29", roof: "#593022",
    win: "#48291f", pane: "#754534", sign: "#f7cf89", trim: "#d99a5c",
    ground: "#d9a467", sand: "#e2af71", speck: "#bc8050", rut: "#c98e56", glint: "#f4ca86",
    spine: "#364a2a", cactus: "#617d39", rib: "#465f2f", tip: "#9ca14c"
  };
  var NIGHT = {
    sky: ["#121833", "#161e3c", "#1a2545", "#1f2c4f", "#263659", "#304363", "#3b506d"],
    cloud: "#4e6184", cloudShade: "#101831", far: "#414669", haze: "#4e5876",
    mesa: "#3b3a55", mesaDark: "#302f49", edge: "#565775", scree: "#464662",
    bld: "#352b40", wood: "#42364a", board: "#504054", beam: "#2a2235", roof: "#1f1a2d",
    win: "#ffdc83", pane: "#d88545", sign: "#dec097", trim: "#877084",
    ground: "#5b5468", sand: "#635b6e", speck: "#453f54", rut: "#514a60", glint: "#827384",
    spine: "#1e2330", cactus: "#354b44", rib: "#253535", tip: "#647365"
  };
  var C = {
    sun: "#fff1c9", sunRing: "#fbe0a0", moon: "#f1efd8", crater: "#cacdbd", star: "#fdf6dc",
    plate: "#2a1c12", plateText: "#f7ead0", gold: "#e0ae65"
  };

  // Hand-lettered shop signs. The larger face below is for the name plates.
  var FONT = {
    B: ["##.", "#.#", "##.", "#.#", "##."], F: ["###", "#..", "##.", "#..", "#.."],
    K: ["#.#", "#.#", "##.", "#.#", "#.#"],
    A: [".#.", "#.#", "###", "#.#", "#.#"], C: ["###", "#..", "#..", "#..", "###"],
    E: ["###", "#..", "##.", "#..", "###"], H: ["#.#", "#.#", "###", "#.#", "#.#"],
    I: ["###", ".#.", ".#.", ".#.", "###"], L: ["#..", "#..", "#..", "#..", "###"],
    M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"], N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
    O: ["###", "#.#", "#.#", "#.#", "###"], P: ["##.", "#.#", "##.", "#..", "#.."],
    R: ["##.", "#.#", "##.", "#.#", "#.#"], S: ["###", "#..", "###", "..#", "###"],
    T: ["###", ".#.", ".#.", ".#.", ".#."], U: ["#.#", "#.#", "#.#", "#.#", "###"],
    V: ["#.#", "#.#", "#.#", "#.#", ".#."], W: ["#...#", "#...#", "#.#.#", "#.#.#", ".#.#."],
    "1": [".#.", "##.", ".#.", ".#.", "###"], "2": ["##.", "..#", ".#.", "#..", "###"],
    " ": ["..", "..", "..", "..", ".."]
  };

  // ---------- helpers ----------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, k) {
    var x = rgb(a), y = rgb(b);
    return "rgb(" + Math.round(x[0] + (y[0] - x[0]) * k) + "," + Math.round(x[1] + (y[1] - x[1]) * k) + "," + Math.round(x[2] + (y[2] - x[2]) * k) + ")";
  }
  function rng(seed) { // deterministic PRNG so the town looks the same on resize
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function layer(w, h) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return g;
  }
  function rect(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function line(g, color, x, y, x2, y2) {
    var n = Math.max(Math.abs(x2 - x), Math.abs(y2 - y), 1);
    g.fillStyle = color;
    for (var i = 0; i <= n; i++)
      g.fillRect(Math.round(x + (x2 - x) * i / n), Math.round(y + (y2 - y) * i / n), 1, 1);
  }
  function oval(g, color, x, y, rx, ry) {
    for (var i = -ry; i <= ry; i++) {
      var half = Math.floor(rx * Math.sqrt(1 - i * i / ((ry + 0.35) * (ry + 0.35))));
      rect(g, color, x - half, y + i, half * 2 + 1, 1);
    }
  }
  function stamp(g, rows, pal, x, y) {
    rows.forEach(function (row, j) {
      for (var i = 0; i < row.length; i++)
        if (row[i] !== ".") rect(g, pal[row[i]], x + i, y + j, 1, 1);
    });
  }
  function textWidth(str, font) {
    var w = 0;
    for (var i = 0; i < str.length; i++) w += font[str[i]][0].length + 1;
    return w - 1;
  }
  function drawText(g, str, font, x, y, color) {
    var ink = { "#": color };
    for (var i = 0; i < str.length; i++) {
      var rows = font[str[i]];
      stamp(g, rows, ink, x, y);
      x += rows[0].length + 1;
    }
  }

  // ---------- the painted backdrop ----------
  // Ordered dithering on a four-column tile keeps the gradient on the pixel grid.
  function paintSky(p) {
    var g = layer(LW, HORIZON + 1), tile = layer(4, HORIZON + 1);
    var bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    for (var y = 0; y <= HORIZON; y++) {
      var v = y * (p.sky.length - 1) / HORIZON;
      var i = Math.min(p.sky.length - 2, Math.floor(v));
      for (var x = 0; x < 4; x++) {
        var f = Math.floor((v - i) * 2 + bayer[y % 4][x] / 16) / 2;
        rect(tile, mix(p.sky[i], p.sky[i + 1], f), x, y, 1, 1);
      }
    }
    rect(g, g.createPattern(tile.canvas, "repeat"), 0, 0, LW, HORIZON + 1);
    return g.canvas;
  }

  function paintClouds(p) {
    var g = layer(LW, 36), r = rng(116);
    for (var x = 0; x < LW - 42; x += 86 + Math.floor(r() * 90)) {
      var y = 6 + Math.floor(r() * 25), w = 28 + Math.floor(r() * 42);
      // Long sunset streaks with a scalloped bank and a sunlit lower edge.
      g.globalAlpha = 0.32;
      for (var j = 0; j < 6; j++)
        oval(g, p.cloudShade, x + 14 + Math.floor(r() * (w - 22)), y - 2, 6 + j, 1 + Math.floor(r() * 4));
      rect(g, p.cloudShade, x + 6, y - 1, w - 9, 1);
      g.globalAlpha = 0.55;
      rect(g, p.cloud, x, y, w, 1);
      rect(g, p.cloud, x + 12, y - 1, Math.floor(w / 3), 1);
      rect(g, p.cloud, x + w - 11, y + 2, 17, 1);
      rect(g, p.cloud, x + w + 11, y + 2, 5, 1);
      rect(g, p.cloud, x + w + 21, y - 4, 9 + Math.floor(r() * 14), 1);
    }
    return g.canvas;
  }

  var BLEED = 12; // room for the slow parallax pan, in both directions
  function paintMesas(p, far) {
    var g = layer(LW + BLEED * 2, HORIZON + 1), r = rng(far ? 101 : 62);
    var base = HORIZON, mid = cx + BLEED;
    // Build outwards from the sun, leaving a clear saddle for the gags.
    [-1, 1].forEach(function (side) {
      for (var offset = far ? 18 : 29; offset < mid + 20; ) {
        var w = (far ? 12 : 15) + Math.floor(r() * (far ? 33 : 29));
        var h = (far ? 13 : 9) + Math.floor(r() * (far ? 17 : 15));
        var cap = mid + side * (offset + Math.floor(w / 2));
        var top = base - h, ledge = 2 + Math.floor(r() * 4);
        var width = Math.floor(w * (0.18 + r() * 0.18)), split = Math.floor(width * 0.38);
        // A broken capstone and narrow butte alongside the broad escarpment.
        if (far && offset > 22) {
          var finger = cap - side * (width + 5);
          rect(g, p.far, finger - 2, top - 4, 5, h + 4);
          rect(g, p.far, finger - 1, top - 7, 3, 4);
          rect(g, p.haze, finger - 2, top + 1, 2, 5);
          rect(g, p.far, finger - 4, top + 7, 9, h - 6);
        }
        for (var y = 0; y <= h; y++) {
          var skirt = Math.max(0, y - Math.floor(h * 0.57));
          var flare = Math.floor(y / 7) + Math.floor(skirt * 1.6) + (y >= ledge ? 1 : 0);
          var a = cap - width - flare, b = cap + width + flare;
          var dark = y === 1 || y === ledge + 1 || y === ledge + 6;
          if (far) {
            rect(g, p.far, a, top + y, b - a + 1, 1);
            if (y === ledge || y === ledge + 6) rect(g, p.haze, a, top + y, width + 1, 1);
            if (y > 1 && y < h / 2) rect(g, p.haze, side > 0 ? a + 1 : b - 2, top + y, 2, 1);
          } else {
            rect(g, dark ? p.mesaDark : p.mesa, a, top + y, b - a + 1, 1);
            var shade = width - split + Math.floor(flare * 0.72);
            rect(g, dark ? p.mesa : p.mesaDark, side > 0 ? b - shade : a, top + y, shade + 1, 1);
            rect(g, y % 5 === 0 ? p.edge : p.scree, side > 0 ? a : b - 2, top + y, 3, 1);
            if (y === 0 || y === ledge || y === ledge + 5)
              rect(g, p.edge, a - 1, top + y, width + flare + 1, 1);
          }
        }
        if (!far) {
          rect(g, p.mesaDark, cap - 2, top + 2, 1, Math.floor(h / 3));
          rect(g, p.scree, cap + 2, top + ledge, 2, Math.floor(h / 3));
        }
        offset += w + Math.floor(r() * (far ? 13 : 31));
      }
    });
    return g.canvas;
  }

  // A pixel halo, also used for the lanterns and the lit window recesses.
  function halo(g, x, y, radius, color, strength) {
    var alpha = g.globalAlpha;
    for (var i = 0; i < 4; i++) {
      var r = Math.round(radius * (1 - i * 0.19));
      g.globalAlpha = alpha * strength * (i + 1) / 10;
      oval(g, color, x, y, r, r);
    }
    g.globalAlpha = alpha;
  }

  function paintTower(g, p, x) {
    var y = HORIZON - 30;
    for (var i = 0; i < 2; i++) {
      var leg = x + 3 + i * 12;
      rect(g, p.roof, leg, y + 12, 2, 19);
      rect(g, p.wood, leg, y + 14, 1, 16);
      line(g, p.beam, leg, y + 15, x + 15 - i * 12, y + 27);
    }
    rect(g, p.roof, x + 2, y + 26, 16, 1);
    rect(g, p.roof, x + 1, y + 2, 18, 12);
    rect(g, p.bld, x + 2, y + 2, 13, 11);
    for (var n = 3; n < 17; n += 3) rect(g, n < 10 ? p.board : p.beam, x + n, y + 2, 1, 11);
    [4, 10, 13].forEach(function (dy) { rect(g, p.roof, x + 1, y + dy, 18, 1); });
    rect(g, p.beam, x, y + 14, 20, 1);
    for (var j = 0; j < 5; j++) {
      rect(g, p.roof, x + 2 * j, y + 1 - j, 20 - 4 * j, 1);
      rect(g, p.wood, x + 2 * j, y - j, 2, 1);
    }
    rect(g, p.beam, x + 9, y - 5, 2, 2);
  }
  function paintWindow(g, p, x, y, w, h) {
    rect(g, p.roof, x - 1, y - 1, w + 2, h + 2);
    rect(g, p.win, x, y, w, h);
    rect(g, p.pane, x, y, w, 1);
    rect(g, p.pane, x, y + 1, 1, h - 1);
    rect(g, p.beam, x + (w >> 1), y, 1, h);
    if (h > 4) rect(g, p.beam, x, y + 2, w, 1);
    rect(g, p.board, x - 1, y + h + 1, w + 2, 1);
    if (p === NIGHT) halo(g, x + 2, y + 2, 7, "#ffad4e", 0.24);
  }
  function paintShop(g, p, x, w, h, sign, r) {
    var y = HORIZON - h, door = x + (w >> 1), porch = HORIZON - 12;
    // Siding, corner posts and false fronts.
    rect(g, p.beam, x, y, w, h + 1);
    rect(g, p.bld, x + 1, y, w - 3, h);
    for (var j = y + 2; j < HORIZON; j += 3) {
      rect(g, p.wood, x + 1, j, w - 3, 1);
      rect(g, p.beam, x + 2 + Math.floor(r() * (w - 7)), j, 3, 1);
    }
    rect(g, p.board, x + 1, y, 1, h);
    rect(g, p.beam, x - 1, y, w + 2, 2);
    rect(g, p.roof, x - 2, y - 1, w + 4, 1);
    rect(g, p.trim, x - 1, y - 2, w + 2, 1);
    if (sign) {
      var sw = textWidth(sign, FONT), sx = door - (sw >> 1);
      rect(g, p.roof, sx - 3, y - 4, sw + 6, 10);
      rect(g, p.board, sx - 2, y - 5, sw + 4, 1);
      rect(g, p.wood, sx - 2, y + 4, sw + 4, 1);
      drawText(g, sign, FONT, sx, y - 2, p.sign);
    } else if (h <= 19) {
      // Low gabled sheds break up the line of tall square false fronts.
      var rise = Math.floor(w / 5);
      for (var step = 0; step <= rise; step++) {
        var span = Math.round((w / 2 + 2) * (1 - step / rise));
        rect(g, p.beam, door - span, y - step, 2 * span + 1, 1);
        rect(g, p.wood, door - span, y - step - 1, 3, 1);
        rect(g, p.roof, door + span - 2, y - step - 1, 3, 1);
      }
      rect(g, p.roof, door - 2, y - 3, 5, 3);
      rect(g, p.board, door, y - 3, 1, 3);
    } else if (h > 21) {
      rect(g, p.beam, x + 3, y - 4, w - 6, 4);
      rect(g, p.roof, x + 2, y - 5, w - 4, 1);
      rect(g, p.wood, x + 4, y - 3, w - 8, 2);
    } else {
      rect(g, p.beam, x + w - 6, y - 5, 3, 4);
      rect(g, p.roof, x + w - 7, y - 6, 5, 1);
    }
    if (porch - y >= (sign ? 13 : 9)) {
      var count = w >= 32 ? 4 : w >= 25 ? 3 : 2;
      for (var i = 0; i < count; i++)
        paintWindow(g, p, x + Math.floor((i + 0.5) * w / count) - 2, porch - 6, 5, 4);
    }
    if (sign === "SALOON") {
      for (var rail = x; rail < x + w; rail += 3) rect(g, p.beam, rail, porch - 2, 1, 3);
      rect(g, p.roof, x - 1, porch - 2, w + 2, 1);
      rect(g, p.trim, x, porch - 3, w, 1);
    }
    // Boardwalk and steps, recessed door, overhanging porch.
    rect(g, p.roof, x - 3, HORIZON, w + 6, 3);
    rect(g, p.board, x - 3, HORIZON, w + 6, 1);
    for (var slat = x - 2; slat < x + w + 3; slat += 4) rect(g, p.beam, slat, HORIZON, 1, 2);
    rect(g, p.wood, door - 5, HORIZON + 2, 11, 2);
    rect(g, p.trim, door - 4, HORIZON + 2, 9, 1);
    rect(g, p.roof, door - 3, porch + 3, 7, 9);
    rect(g, p.beam, door - 2, porch + 4, 5, 8);
    rect(g, p.win, door - 1, porch + 4, 3, 3);
    rect(g, p.board, door, porch + 4, 1, 8);
    rect(g, p.sign, door + 1, porch + 8, 1, 1);
    if (w >= 22) {
      paintWindow(g, p, x + 3, porch + 4, 5, 5);
      paintWindow(g, p, x + w - 8, porch + 4, 5, 5);
    }
    rect(g, p.beam, x - 1, porch, w + 2, 3);
    rect(g, p.board, x - 1, porch, w + 2, 1);
    rect(g, p.roof, x - 3, porch + 2, w + 6, 1);
    for (var post = x - 1; post <= x + w; post += w + 1) {
      rect(g, p.roof, post, porch + 2, 2, 10);
      rect(g, p.wood, post, porch + 4, 1, 8);
    }
    if (!sign && h <= 19) {
      rect(g, p.roof, door - 4, porch + 3, 9, 9);
      rect(g, p.wood, door - 3, porch + 4, 7, 8);
      rect(g, p.beam, door, porch + 4, 1, 8);
      line(g, p.beam, door - 3, porch + 4, door + 3, porch + 11);
      line(g, p.beam, door + 3, porch + 4, door - 3, porch + 11);
    }
    if (sign) {
      var lamp = door + 5;
      rect(g, p.roof, lamp - 1, porch + 3, 3, 5);
      rect(g, p.trim, lamp, porch + 4, 1, 2);
      if (p === NIGHT) {
        halo(g, lamp, porch + 5, 9, "#ff9e32", 0.48);
        rect(g, "#fff6b3", lamp, porch + 4, 1, 2);
        rect(g, "#ae764e", lamp - 2, HORIZON, 5, 1);
      }
    }
  }

  function paintCactus(g, p, x, base, flip) {
    g.save();
    g.translate(x, base);
    if (flip) g.scale(-1, 1);
    oval(g, p.speck, 0, 0, 8, 1);
    var ink = { "#": p.spine, d: p.rib, g: p.cactus, l: p.tip };
    stamp(g, [
      "......###.......",
      ".....#lgg#......",
      ".....#lgd#......",
      ".....#lgd#...##.",
      ".....#ggd#..#lg#",
      ".....#lgd#..#lg#",
      ".##..#lgd#..#gd#",
      "#lg#.#lgd#..#gd#",
      "#lg#.#ggd###lgd#",
      "#gd#.#lgdglggd#.",
      "#gd#.#lgdggdd#..",
      "#gg##glgd####...",
      ".#glgglgd#......",
      "..#ddglgd#......",
      "...###ggd#......",
      ".....#lgd#......",
      ".....#lgd#......",
      ".....#ggd#......",
      ".....#ggd#......",
      ".....#gdd#......"
    ], ink, -7, -20);
    g.restore();
  }

  function paintTown(p) {
    var g = layer(LW, LH), r = rng(7);
    rect(g, p.ground, 0, HORIZON + 1, LW, LH - HORIZON - 1);
    rect(g, p.rut, 0, HORIZON + 1, LW, 2);
    rect(g, p.sand, 0, HORIZON + 6, LW, 3);
    for (var i = 0; i < LW * 0.56; i++) {
      var x = Math.floor(r() * LW), y = HORIZON + 3 + Math.floor(r() * 19);
      var w = i % 8 === 0 ? 4 + Math.floor(r() * 12) : 1 + Math.floor(r() * 3);
      rect(g, [p.rut, p.glint, p.speck, p.sand][i % 4], x, y, w, 1);
      if (i % 21 === 0) rect(g, p.speck, x - 1, y + 1, 3, 1);
    }
    // Each side has a different skyline, with an alley behind each cowboy.
    [-1, 1].forEach(function (side) {
      var left = side < 0, start = clamp(spacing - 56, 35, left ? 44 : 51);
      function shop(d, w, h, sign) {
        paintShop(g, p, left ? cx - d - w : cx + d, w, h, sign, r);
      }
      function tower(d) { paintTower(g, p, left ? cx - d - 20 : cx + d); }
      if (spacing >= 78) {
        shop(start, Math.min(left ? 36 : 35, spacing - start - 14), left ? 27 : 21, left ? "SALOON" : "SHERIFF");
        if (spacing - start > 78) {
          if (left) tower(start + 48);
          else shop(start + 46, 24, 18);
        }
      }
      var d = spacing + 22;
      if (left && spacing < 124) { tower(d); d += 35; }
      else {
        shop(d, left ? 26 : 32, left ? 23 : 26, left ? "" : "BANK");
        d += left ? 42 : 47;
      }
      var n = 0;
      while (d < cx + 4) {
        if ((n + (left ? 1 : 0)) % 5 === 0) {
          tower(d); d += 36;
        } else {
          var bw = 22 + Math.floor(r() * 16);
          shop(d, bw, 16 + Math.floor(r() * 12));
          d += bw + 9 + Math.floor(r() * 20);
        }
        n++;
      }
    });
    // Small stones, dry tufts and the two foreground saguaros.
    for (var s = 9; s < LW; s += 40 + Math.floor(r() * 65)) {
      var base = 62 + Math.floor(r() * 5);
      rect(g, p.speck, s - 2, base, 7, 1);
      line(g, p.beam, s, base, s - 2, base - 2);
      line(g, p.speck, s, base, s + 2, base - 3);
      rect(g, p.wood, s, base - 3, 1, 3);
      rect(g, p.board, s + 6, base, 3, 1);
      rect(g, p.glint, s + 6, base - 1, 2, 1);
    }
    paintCactus(g, p, Math.round(LW * 0.06), HORIZON + 9, false);
    paintCactus(g, p, Math.round(LW * 0.93), HORIZON + 8, true);
    return g.canvas;
  }

  function landscape(p) {
    return { sky: paintSky(p), clouds: paintClouds(p), far: paintMesas(p, true),
      near: paintMesas(p, false), town: paintTown(p) };
  }
  function blend(key, x, night) {
    var day = scenery[0][key], dark = scenery[1][key];
    if (night < 1) {
      // The clouds are translucent in both palettes.
      if (key === "clouds") ctx.globalAlpha = 1 - night;
      ctx.drawImage(day, x, 0);
    }
    if (night > 0) {
      ctx.globalAlpha = night;
      ctx.drawImage(dark, x, 0);
      ctx.globalAlpha = 1;
    }
  }
  function drawHills(t, night) {
    var pan = Math.sin(t * 0.31);
    blend("far", Math.round(3 * pan) - BLEED, night);
    var x = Math.round(7 * pan) - BLEED;
    blend("near", x, night);
    if (night < 0.6) {
      // Slight refraction on a few sun-baked ledges.
      ctx.globalAlpha = (0.6 - night) * 0.8;
      for (var i = 0; i < 4; i++) {
        var y = 45 + i * 4 + Math.round(Math.sin(t * 3 + i * 5));
        var shift = Math.round(1.6 * Math.sin(t * 5 + i));
        ctx.drawImage(scenery[0].near, -x + shift, y, LW, 1, 0, y, LW, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------- sky objects ----------
  function paintOrb(moon, discOnly) {
    var g = layer(65, 65);
    if (!discOnly) halo(g, 32, 32, moon ? 24 : 32, moon ? "#a6cbff" : "#fff096", moon ? 0.28 : 0.64);
    if (moon) {
      oval(g, "#a4aec0", 32, 32, 8, 8);
      oval(g, C.moon, 32, 31, 8, 7);
      oval(g, "#fffae2", 31, 30, 6, 6);
      oval(g, C.crater, 29, 29, 2, 1);
      oval(g, C.crater, 35, 35, 1, 1);
      rect(g, C.crater, 28, 34, 2, 2);
      rect(g, C.crater, 35, 27, 1, 1);
      rect(g, "#fffef1", 28, 28, 3, 1);
    } else {
      oval(g, C.sunRing, 32, 32, 13, 13);
      oval(g, C.sun, 32, 32, 11, 11);
      oval(g, "#fff8d9", 32, 30, 10, 9);
      rect(g, C.sunRing, 20, 38, 7, 1);
      rect(g, C.sunRing, 34, 41, 9, 1);
    }
    return g.canvas;
  }
  function drawOrb(moon, x, y, size, discOnly) {
    var r = Math.round(32 * size);
    if (r > 0) ctx.drawImage(orbs[moon ? 1 : discOnly ? 2 : 0], Math.round(x) - r, Math.round(y) - r, 2 * r + 1, 2 * r + 1);
  }
  function drawSky(t, night) {
    blend("sky", 0, night);
    if (night > 0) {
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i], glow = 0.66 + 0.34 * Math.sin(t * s[3] + s[2]);
        ctx.globalAlpha = night * glow;
        rect(ctx, C.star, s[0], s[1], 1, 1);
        if (i % 7 === 0 && glow > 0.79) {
          ctx.globalAlpha *= 0.52;
          rect(ctx, C.star, s[0] - 1, s[1], 3, 1);
          rect(ctx, C.star, s[0], s[1] - 1, 1, 3);
        }
      }
      ctx.globalAlpha = 1;
    }
    var drift = Math.floor(t * 3.5) % LW;
    blend("clouds", drift, night);
    if (drift) blend("clouds", drift - LW, night);
  }

  // ---------- the two gunslingers ----------
  // Both face right here, so the lit edge (!) always faces the middle of the
  // street after mirroring. The eye glint (e) sits just below the brim.
  var RIDERS = [
    { tag: "P1", name: "AUTHOR", tagColor: "#7fd0ee",
      pal: { H: "#483027", h: "#795035", l: "#af7b4c",
        D: "#17212f", c: "#254359", C: "#426b7f", B: "#7898a1",
        p: "#35292a", P: "#5c473b", m: "#856647" } },
    { tag: "P2", name: "REVIEWER COMMENTS", tagColor: "#f39a88",
      pal: { H: "#201c20", h: "#352f31", l: "#60514a",
        D: "#19171e", c: "#2e2a30", C: "#494044", B: "#776356",
        p: "#28252b", P: "#453e41", m: "#6c6060",
        q: "#2f2020", Q: "#59382b", t: "#865837", d: "#c08f5f" } }
  ];
  var LEATHER = {
    X: "#130f12", k: "#291b1a", s: "#86482f", S: "#c37b4b", L: "#eeb26d",
    q: "#43281d", Q: "#79472c", t: "#ac7345", d: "#d29d62",
    o: "#b88846", O: "#f2c576", g: "#787573", G: "#d0c7af",
    v: "#b79566", V: "#f1d6a1", r: "#651d20", R: "#a22e23", a: "#cf4e31",
    "!": "#ffdc89", e: "#fff1ba", E: "#ff5923", T: "#d04522"
  };

  var DRIFTER = [
    ".........XXXXX..XXX......",
    "........XhllhhHHhhlX.....",
    "........XHHHhhhhhhldX....",
    "........XHHHHHHhhhhlX....",
    "...XX...XkqqqqqqQotQX....",
    "....XhhHXXXXXXHHhhhlld!!X",
    ".....XXXXXXXXXXXXXXXXXXX.",
    ".........XkqkXXgeXX......",
    ".........XksqksSSsX......",
    "........XkqkqsSssL!X.....",
    ".........XkqksqkXXQqqQTE.",
    "..........XqsksSdX.......",
    "........XXCXkqsqkX.......",
    "......XXCCcCCXXXXXX......",
    "....XXCCccDDcccCVV!X.....",
    "...XBccDccVVDccVcDBXX....",
    "..XBcDcccVccVDVcDcXtX....",
    "..XCCvvcVccDcVccBXqt!X...",
    ".XBCvccvcDDccCBBXvqtdX...",
    ".XCvccDDccBcBBXXQvqQt!X..",
    ".XvccDccBCBBXXvVQvXQt!X..",
    ".....XqQQtXqqQvVOvXQttX..",
    "......XQtXqqQQvVQvXqqQX..",
    ".......XXqqqqqvvqvXgooX..",
    ".........XX.......XkqsX..",
    "..................XssSX..",
    "...................XsLX..",
    "....................XX..."
  ];
  var REVIEWER = [
    "..........XXXXXXXXX......",
    ".........XHhhhlhhhlX.....",
    ".........XHHHHHHhhhlX....",
    "........XHHHHHHHHhhlX....",
    "........XXXXXXXXXXgoX..XX",
    "...XXHHHhhhhhhhhhhllld!!X",
    "..XXXXXXXXXXXXXXXXXXXXXX.",
    ".........XHHgkXgeXX......",
    ".........XgkqksSSqX......",
    ".........XkqsSqqsL!X.....",
    "..........XkskXkXqX......",
    ".......XXXXkqsSvLXX......",
    "........XlXXksqsSX.......",
    "........XCcrrXXXX........",
    ".......XXCcXrRaRRX.......",
    "......XCCXcCXrRrXclX.....",
    ".....XCCcXccXkrXcCc!X....",
    "....XCCccXcBCXrXCcc!X....",
    "....XCccDXDcCXkXccDc!X...",
    "...XCCcDXXDDcCgXcDXc!X...",
    "...XccDX.XcDDCXXcDXcB!X..",
    "...XCcDXXXcDDCXXcDXccBX..",
    "....XccCXDDDDCokcDXDc!X..",
    ".....XXcXDDDDcXkcDXDcgX..",
    ".......XX.........XkqqX..",
    "..................XssSX..",
    "..................XqsLX..",
    "...................XsSX..",
    "....................XX..."
  ];

  // The belt, holster and boots stay planted. The reviewer stands back on his heel.
  var DRIFTER_STANCE = [
    ".......XkppppppqqqX.........",
    "......XXqttoQotOOOQX........",
    ".....XttXXqoQoQOqOqX........",
    ".....XqQggGXkkkkkkkX........",
    ".....XXggXXXPpkpPPm!X.......",
    "......XqttoXpXXpPPPmX.......",
    ".....XXqqQtXpX.XpPPmX.......",
    ".....XXqQOXpX..XppPm!X......",
    ".....XXqQtXpX...XpPPmX......",
    "....XppXqXpX....XpPmmX......",
    "....XpPmXPpX....XppPm!X.....",
    "....XpmPppX.....XpmmPPX.....",
    "...XppPPmPX......XpPmmX.....",
    "...XpPpppX.......XppmPdX....",
    "...XQQttQX.......XQQttdX....",
    "...XqqqQtX.......XqqqQdX....",
    "...XqqQQtX.......XqqQQdX....",
    "...XqqQtQX.......XqqQttX....",
    "...XqQQtX.........XqqQtX....",
    "...XqqqQX.........XqqqqX....",
    ".Q.XtQogX.......Q.XtQotX....",
    "QOgXqQttdX.....QOggXQQtd!X..",
    ".q.XqqQdtdX.....q.XqqQQttdX.",
    "...XXX.XXXX.......XXX.XXXXX."
  ];
  var REVIEWER_STANCE = [
    ".....XcXkppppppqqqXX........",
    "....XcXXqttoQotOOOQXX.......",
    "....XXttXXqoQoQOqOqXX.......",
    "....XXqQggGXkkkkkkkXX.......",
    "...XCXXggXXXPpkpPPm!X.......",
    "...XccXqttoXppXpPPm!X.......",
    "...XccXqqQtXpXDXpPPmX.......",
    "..XCcDXqQOXpXDDXpPmm!X......",
    "..XccDXqQtXpXDDDXpPPmX......",
    "..XccDXXqXPpXkDDXppPm!X.....",
    ".XCccXpPXmPXkkDDDXPmmPX.....",
    ".....XpmPppXXXkkDXppPmX.....",
    ".....XppPPpX..XXXkXpmm!X....",
    ".....XpPpmPX.....XXppmPX....",
    ".....XQttttX......XQtttdX...",
    ".....XqqqQtX......XqQQQdX...",
    ".....XqqQQtX......XqqQtdX...",
    ".....XqqQtQX.......XqQttX...",
    ".....XqQQtX........XqqQtX...",
    ".....XqqqQX........XqqQtX...",
    "...Q.XtQogX......Q.XtQotX...",
    "..QOgXqQttdX....QOggXQQtd!X.",
    "...q.XqqQdtdX....q.XqqQttddX",
    ".....XXX.XXXX......XXX.XXXXX"
  ];

  // The woven fringe and the split duster each have three wind poses.
  var FRINGE = [
    ["....XVcDDccBXXX", "....XcDccBXX...", "....XccBXXX....", "....XCBX.X.....",
      "....XcBX.......", "....XcX.X......", "....XX.........", ".....X........."],
    ["....XVcDDccBXXX", "....XcDccBXX...", "...XccCBXX.....", "...XCBCX.X.....",
      "...XcXX........", "...XX.X........", "....X.........."],
    ["....XVcDDccBXXX", "...XccDccBXX...", "..XcccBBXX.....", "..XCBXXX.X.....",
      ".XcXX.X........", ".XX.X.........."]
  ];
  var COAT_TAIL = [
    [".....XcDc", ".....XcDc", "....XCcDc", "....XcDcX", "...XCcDX.", "...XcDX..", "..XccX...", "..XXX...."],
    [".....XcDc", "....XCcDc", "....XcDcc", "...XccDcX", "..XCcDcX.", ".XccDXX..", ".XXXX...."],
    ["....XCcDc", "...XCcDcc", "..XccDDcX", ".XccDcXX.", "XCcDXX...", "XXXX....."]
  ];
  var DRIFTER_HAND = [
    [".XX.....", "XQtX....", ".XoQXX..", ".XsSSLX.", "..XsXsX.", "...X.X.."],
    [".XX.....", "XQtX....", ".XoQXX..", ".XsSSLX.", "..XsXSLX", "...X.XX."]
  ];
  var REVIEWER_HAND = [
    ["XXX.....", "XccX....", ".XcgXX..", ".XssSLX.", "..XsSS!X", "...XsX.X", "....X..."],
    ["XXX.....", "XccX....", ".XcgXX..", ".XssSLX.", "..XsXSLX", "...X.XX."]
  ];

  function paintRider(rd, i) {
    function suit(ink) {
      function piece(rows) {
        var g = layer(rows[0].length, rows.length);
        stamp(g, rows, ink, 0, 0);
        return g.canvas;
      }
      return {
        upper: piece(i ? REVIEWER : DRIFTER),
        lower: piece(i ? REVIEWER_STANCE : DRIFTER_STANCE),
        hem: (i ? COAT_TAIL : FRINGE).map(piece),
        hand: (i ? REVIEWER_HAND : DRIFTER_HAND).map(piece)
      };
    }
    var ink = Object.assign({}, LEATHER, rd.pal);
    rd.sun = suit(ink);
    // The same hard edge light turns silver as the street fades to night.
    var cool = {};
    Object.keys(ink).forEach(function (key) { cool[key] = mix(ink[key], "#1b2647", 0.24); });
    rd.moon = suit(Object.assign(cool, {
      X: "#0e0d17", "!": "#c4d9ed", e: "#fff7df", g: "#86909e", G: "#d2d7da",
      B: "#8196ae", d: "#ad9485", E: ink.E, T: ink.T
    }));
  }

  function drawSmoke(t, breath) {
    // A thin curl, anchored to the ember even as the drifter inhales.
    for (var j = 0; j < 11; j++) {
      var wave = j * 0.84 - t * 2.2;
      var x = 11 + Math.round(j * (0.42 + 0.2 * Math.sin(wave)));
      ctx.globalAlpha = (0.88 - 0.064 * j) * (0.8 + 0.2 * Math.cos(wave));
      rect(ctx, "#fff3d5", x, 9 - breath - j, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawRider(i, t, night) {
    var rd = RIDERS[i], beat = t + i * 1.3, x = cx + (i ? spacing : -spacing);
    var breath = Math.sin(beat * 1.48 - 0.6) > 0.36 ? 1 : 0;
    var wind = Math.round(1 + Math.sin(t * 1.9 + i * 0.8 + Math.sin(beat * 2.6) * 0.46));
    var flex = (beat + 1.9) % 4.7, twitch = flex < 0.15 || (flex > 0.31 && flex < 0.43);
    var squint = (beat + 2.1) % 5.3;
    ctx.save();
    ctx.translate(x, FEET - 46);
    if (i) ctx.scale(-1, 1);

    // Only three rows of street below the heels. Cast the shadows outwards
    // from the low central sun, widening into the bottom edge of the strip.
    oval(ctx, "#28182056", 0, 46, 15, 1);
    rect(ctx, "#31192180", -18, 47, 15, 1);
    rect(ctx, "#31192180", -1, 47, 12, 1);
    rect(ctx, "#31192187", -29, 48, 34, 1);
    rect(ctx, "#31192178", -41, 49, 38, 1);

    function figure(suit) {
      ctx.drawImage(suit.lower, -13, 23);
      ctx.drawImage(suit.upper, -13, -breath);
      if (i) ctx.drawImage(suit.hem[wind], -17, 34);
      else ctx.drawImage(suit.hem[wind], -16, 21 - breath);
      ctx.drawImage(suit.hand[twitch ? 1 : 0], -8, 20 - breath);
    }
    if (night < 1) figure(rd.sun);
    if (night > 0) {
      ctx.globalAlpha = night;
      figure(rd.moon);
      ctx.globalAlpha = 1;
    }

    if (squint < 0.86) {
      rect(ctx, LEATHER.X, 2, 7 - breath, 2, 1);
      if (squint > 0.11) rect(ctx, LEATHER.d, 3, 7 - breath, 1, 1);
    }
    var jingle = (t + i * 2.8 + 1) % 6.1;
    if (jingle < 0.23) {
      var spur = i ? -10 : -12;
      rect(ctx, LEATHER.O, spur, 44, 1, 1);
      if (jingle > 0.07 && jingle < 0.16) {
        rect(ctx, C.star, spur - 1, 44, 3, 1);
        rect(ctx, C.star, spur, 43, 1, 3);
      }
    }
    if (!i) drawSmoke(t, breath);
    ctx.restore();
  }

  // 5x7 slab letters for the plates. Narrow strips use the shop alphabet.
  var TYPE = {
    A: [14,17,17,31,17,17,17], C: [15,17,16,16,16,17,14],
    E: [31,16,16,30,16,16,31], H: [17,17,17,31,17,17,17],
    I: [14,4,4,4,4,4,14], M: [17,27,21,21,17,17,17],
    N: [17,25,25,21,19,19,17], O: [14,17,17,17,17,17,14],
    P: [30,17,17,30,16,16,16], R: [30,17,17,30,20,18,17],
    S: [15,16,16,14,1,1,30], T: [31,21,4,4,4,4,14],
    U: [17,17,17,17,17,17,14], V: [17,17,17,17,17,10,4],
    W: [17,17,17,21,21,27,17], "1": [4,12,4,4,4,4,14],
    "2": [14,17,1,2,4,8,31], " ": [0,0,0,0,0,0,0]
  };
  Object.keys(TYPE).forEach(function (ch) {
    TYPE[ch] = TYPE[ch].map(function (bits) {
      var row = bits.toString(2).padStart(5, "0").replace(/0/g, ".").replace(/1/g, "#");
      return "1I ".includes(ch) ? row.slice(1, 4) : row;
    });
  });
  function paintLabel(rd, i) {
    var small = LW < 306, f = small ? FONT : TYPE, h = small ? 11 : 15;
    var tw = textWidth(rd.tag, f), w = tw + textWidth(rd.name, f) + (small ? 15 : 19);
    var head = cx + (i ? spacing : -spacing);
    rd.left = clamp(head - (w >> 1), 2, LW - w - 2);
    var g = layer(w, h + 5), tagX = small ? 4 : 6, ty = small ? 3 : 4;
    rect(g, "#41202178", 2, 2, w - 3, h);
    rect(g, C.plateText, 1, 0, w - 2, h);
    rect(g, C.plateText, 0, 1, w, h - 2);
    rect(g, C.plate, 2, 1, w - 4, h - 2);
    rect(g, C.plate, 1, 2, w - 2, h - 4);
    rect(g, "#5e3b29", 2, h - 3, w - 4, 1);
    rect(g, C.gold, tagX + tw + 3, ty, 1, h - ty * 2);
    drawText(g, rd.tag, f, tagX, ty, rd.tagColor);
    drawText(g, rd.name, f, tagX + tw + 7, ty, C.plateText);
    for (var j = 0; j < 4; j++)
      rect(g, C.plateText, head - rd.left - 3 + j, h + j, 7 - j * 2, 1);
    rd.label = g.canvas;
  }
  function drawLabel(rd) { ctx.drawImage(rd.label, rd.left, 4); }

  // ---------- wind on the street ----------
  var tumble;
  function paintTumble() {
    var frames = [], r = rng(23), twigs = [];
    for (var i = 0; i < 12; i++) {
      var a = i * TAU / 12, radius = 4 + r() * 1.5;
      twigs.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    for (var step = 0; step < 12; step++) {
      var g = layer(15, 15), angle = step * TAU / 12;
      var points = twigs.map(function (p) {
        return [7 + Math.round(p[0] * Math.cos(angle) - p[1] * Math.sin(angle)),
          7 + Math.round(p[0] * Math.sin(angle) + p[1] * Math.cos(angle))];
      });
      for (var j = 0; j < 12; j++) {
        var p = points[j], q = points[(j + 1) % 12], b = points[(j + 5) % 12];
        line(g, j % 3 ? "#754526" : "#9d6330", p[0], p[1], q[0], q[1]);
        if (j % 2) line(g, j % 3 ? "#a26935" : "#794326", p[0], p[1], b[0], b[1]);
        rect(g, "#e2ad5b", p[0], p[1] - 1, 1, 1);
      }
      frames.push(g.canvas);
    }
    return frames;
  }
  function drawDust(t, night) {
    ctx.globalAlpha = 1 - night * 0.55;
    for (var d = 0; d < 7; d++) {
      var x = Math.floor((t * (12 + d * 4) + d * 117) % (LW + 30)) - 15;
      rect(ctx, "#f8d597", x, HORIZON + 6 + d % 4 + Math.round(Math.sin(t * 3 + d)), 2 + d % 3, 1);
    }
    ctx.globalAlpha = 1;
    var cyc = (t + 2) % 11;
    if (cyc >= 7) return;
    var tx = Math.round(-12 + (LW + 24) * cyc / 7);
    var hop = Math.round(Math.abs(Math.sin(cyc * 5.6)) * (2.5 + Math.sin(cyc * 3)));
    oval(ctx, "#50282b45", tx - 1, FEET, 7 - hop, 1);
    for (var j = 0; j < 9; j++) {
      var f = (cyc * 2 + j * 0.21) % 1;
      var y = FEET - Math.round(f * (j % 4 + 2));
      ctx.globalAlpha = (1 - f) * (night ? 0.53 : 0.94);
      rect(ctx, j % 4 ? "#ffe0a0" : "#955638", tx - 5 - Math.round(f * (13 + j)), y, j % 3 + 1, 1);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(tumble[Math.floor((tx + 12) / 3) % tumble.length], tx - 7, FEET - 12 - hop);
  }

  // ---------- the nine-headed shark ----------
  var SHARK = {
    X: "#253449", D: "#475973", G: "#778aa1", L: "#a4b6c3", B: "#c0d0d6",
    W: "#f4f4e6", E: "#101524", R: "#ad293c", r: "#621e34", T: "#fa6260"
  };
  // One body, with a fan of eight profile views and a head-on bite in the
  // middle. Rasterize the angles once so a moving jaw never blurs or crawls.
  var PROFILE = [
    [
      "..XXXX.......",
      ".XLLLLXX.....",
      ".XLGGGGLXX...",
      ".XLGGGGWXWX..",
      "XLGGGGGWXWWX.",
      "XLGGGGGWXWWX.",
      "XGGEEGGWXWWX.",
      "XGGEWGGGWXWX.",
      "XGGGGGGGWWWX."
    ], [
      "..XXXX.......",
      ".XLLLLXX.....",
      ".XLGGGGWX....",
      ".XLGGGGWXXWX.",
      "XLGGGGGWRWWX.",
      "XLGGGGWWrWWX.",
      "XGGEEGGWRWWX.",
      "XGGEWGGWWWWX.",
      "XGGGGGGGWWWX."
    ], [
      "..XXX........",
      ".XLLLXX......",
      ".XLGGGWX...X.",
      ".XLGGGWWX.XWX",
      "XLGGGGWRrrWWX",
      "XLGGGGWWrRTWX",
      "XGGEGGWRrTWWX",
      "XGGEEGWWRWWX.",
      "XGGGGGGWWWX.."
    ]
  ];
  var FRONT = [
    "...XXXXXXX...", "..XLLLLLLLX..", ".XLGGGGGGGLX.", "XLGGGGGGGGGLX",
    "XGEEGGGGGEEGX", "XGEWGDGDGWEGX", "XGBWWWWWWWBGX"
  ];
  var BITE = [
    ["XBWWWWWWWWWBX", "XWWXXXXXXXWWX", "XWXWWWWWWWXWX", ".XWWWWWWWWWX.", ".XGWWWWWWWGX.", "..XBBBBBBBX.."],
    ["XBWWWWWWWWWBX", "XWWrWrWrWrWWX", "XWWRrRrRrRWWX", ".XWWTWTWTWWX.", ".XGWWWWWWWGX.", "..XBBBBBBBX.."],
    ["XBWWrrRrrWWBX", "XWWrWrWrWrWWX", "XWrRrrrrrRrWX", "XWWRrRrRrRWWX", "XWRTTTTTTTRWX", ".XWWTWTWTWWX.", "..XWWWWWWWX.."]
  ];
  var GILLS = [
    ".XGDGGGBWWX..", ".XGGDGGGBWX..", ".XGDGGGGBWX..", "..XGDGGGBWX..",
    "..XGGGGGBX...", "..XDGGGGBX...", "...DGGGGG....", "...DGGGGG....",
    "....DGGGG....", "....DGGGG...."
  ];
  var REACH = 31, HEADS;
  function paintHeads() {
    var heads = [];
    for (var i = 0; i < 9; i++) {
      var angle = (i - 4) * 26.25 * Math.PI / 180;
      var sin = Math.sin(angle), cos = Math.cos(angle), jaws = [];
      for (var j = 0; j < 3; j++) {
        var rows = i === 4 ? FRONT.concat(BITE[j], GILLS.slice(4)) : PROFILE[j].concat(GILLS);
        var g = layer(26, 26);
        for (var y = -13; y < 13; y++) for (var x = -13; x < 13; x++) {
          var row = Math.round(y * cos - x * sin) + 9;
          var col = Math.round((x * cos + y * sin) * (i < 4 ? -1 : 1)) + 6;
          if (rows[row] && SHARK[rows[row][col]]) rect(g, SHARK[rows[row][col]], x + 13, y + 13, 1, 1);
        }
        jaws.push(g.canvas);
      }
      heads.push({ dx: sin, dy: -cos, jaws: jaws });
    }
    return heads;
  }

  var HIDDEN = HORIZON + REACH + 3;
  function clusterY(u) {
    var low = HORIZON + 2;
    if (u < 1.6) return HIDDEN + (low - HIDDEN) * ease(u / 1.6);
    if (u < 2.6) return low;
    if (u < 3.2) return low + (SUN_Y - low) * ease((u - 2.6) / 0.6);
    if (u < 3.8) return SUN_Y + Math.sin((u - 3.2) * 20) * 1.2;
    if (u < 4.8) return SUN_Y + (HORIZON + 6 - SUN_Y) * ease(u - 3.8);
    return HORIZON + 6 + (HIDDEN - HORIZON - 6) * ease((u - 4.8) / 2.2);
  }
  function jaw(u, i) {
    if (u < 1.6 || u >= 4.8) return Math.round(1 + Math.sin(u * 9 + i * 1.3));
    if (u < 3.05) return 2;
    if (u < 3.8) return Math.round(1 - Math.cos((u - 3.2) * TAU / 0.3));
    if (i === 4 && u > 3.9 && u < 4.4) return 2;
    return 0;
  }
  function drawCluster(u) {
    var x = cx + (u < 2.6 ? Math.round(Math.sin(u * 13) * 2) : 0), y = Math.round(clusterY(u));
    var gulp = Math.max(0, 1 - Math.abs(u - 3.25) / 0.54);
    // Keep the sun's halo behind the shark so it doesn't wash out the teeth.
    var bite = ease((u - 2.6) / 0.6), sunY = SUN_Y + (y - 22 - SUN_Y) * bite;
    if (u < 3.2) drawOrb(false, cx, sunY, 1 - bite);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, LW, HORIZON + 1); ctx.clip();
    oval(ctx, SHARK.X, x, y, 16, 14);
    oval(ctx, SHARK.D, x, y, 15, 13);
    oval(ctx, SHARK.G, x, y - 2, 14, 12);
    oval(ctx, SHARK.L, x, y + 5, 13, 8);
    oval(ctx, SHARK.B, x, y + 7, 12 + Math.round(gulp * 2), 6);
    oval(ctx, SHARK.W, x, y + 9, 10, 4);
    for (var j = -1; j <= 1; j += 2) {
      for (var h = 0; h < 3; h++)
        line(ctx, SHARK.D, x + j * (8 - h), y - 3 + h * 2, x + j * (5 - h), y - 5 + h * 2);
    }
    for (var i = 0; i < 9; i++) {
      var n = i % 2 ? 8 - (i >> 1) : i >> 1; // outermost first
      var head = HEADS[n], pose = jaw(u, n);
      var reach = REACH - 9 + (n === 4 ? 1 : Math.round(Math.sin(u * 9 + n * 1.7)));
      if (u >= 3.05 && u < 3.8) reach += pose - 1;
      if (n === 4 && u >= 3.8 && u < 4.4) reach += Math.round(2 * Math.sin((u - 3.8) * 10));
      ctx.drawImage(head.jaws[pose], x + Math.round(head.dx * reach) - 13, y + Math.round(head.dy * reach) - 13);
    }
    if (gulp > 0) halo(ctx, x, y + Math.round((u - 3.2) * 28), 16, "#ffbe43", gulp);
    // Pull the sun into the central mouth, then snap shut on the last glint.
    if (u < 3.2) drawOrb(false, cx, sunY, 1 - bite, true);
    if (u > 3.1 && u < 3.46) burst(x, y - 22, (u - 3.1) / 0.36, C.sunRing);
    if (u > 4 && u < 4.43) burst(x, clusterY(4) - REACH, (u - 4) / 0.43, C.moon);
    ctx.restore();
  }
  function burst(x, y, k, color) {
    for (var i = -3; i <= 3; i++) {
      var a = i * 0.47, r = 4 + k * (i % 2 ? 14 : 10);
      rect(ctx, color, Math.round(x + Math.sin(a) * r), Math.round(y - Math.cos(a) * r + k * k * 5), k < 0.62 ? 2 : 1, 1);
    }
  }

  // ---------- the sharknado ----------
  var MINI_SHARK = [
    ".......XX........",
    ".X.....XGX.......",
    ".XX..XXGGLXXXX...",
    ".XGXXGGGGGGEGLXX.",
    "..XGGGDGGGGGWWWX.",
    ".XGXXWWXWWWRXXX..",
    ".XX..XXGXWWWWX...",
    ".X.....XX.XXX...."
  ];
  var funnel, sharks;
  var WIND = ["#37465c", "#536377", "#6c7e91", "#899bab", "#a7b6bf", "#cedadd"];
  function paintFunnel() {
    var frames = [];
    for (var frame = 0; frame < 24; frame++) {
      var g = layer(50, 70), turn = frame / 24;
      // Scroll tapering helical bands over a curved, shaded cone. Each front
      // edge dips in the middle and curls up into shadow at the far side.
      for (var y = 0; y <= 61; y++) {
        var f = y / 61, bend = Math.sin(f * 7 - turn * TAU) * 4 * f;
        var mid = 25 + Math.round(bend);
        var half = Math.round(2 + 17 * Math.pow(1 - f, 1.55) + Math.sin(y * 0.69 + turn * TAU) * (1 - f));
        for (var x = -half; x <= half; x++) {
          var q = x / half;
          var wrap = (y * (0.09 + f * 0.028) + 0.32 * q * q + 0.32 * q + turn + 1) % 1;
          var tone = wrap < 0.13 ? 1 : wrap < 0.26 ? 5 : wrap < 0.58 ? 4 : wrap < 0.86 ? 3 : 2;
          if (q > 0.46 || q < -0.83) tone--;
          if (Math.abs(x) === half) tone = 0;
          rect(g, WIND[tone], mid + x, y + 6, 1, 1);
        }
      }
      oval(g, WIND[0], 25, 6, 20, 5);
      oval(g, WIND[4], 25, 5, 19, 4);
      oval(g, WIND[2], 25, 5, 15, 3);
      oval(g, WIND[0], 25, 5, 12, 2);
      for (var j = 0; j < 4; j++) {
        var a = (turn + j / 4) * TAU;
        rect(g, WIND[5], 23 + Math.round(Math.cos(a) * 15), 5 + Math.round(Math.sin(a) * 3), 4, 1);
      }
      frames.push(g.canvas);
    }
    return frames;
  }
  function paintMiniShark(flip) {
    var g = layer(17, 8);
    if (flip) { g.translate(17, 0); g.scale(-1, 1); }
    stamp(g, MINI_SHARK, SHARK, 0, 0);
    return g.canvas;
  }
  function nadoX(u) {
    if (u < 2) return -35 + (cx + 35) * ease(u / 2);
    if (u < 3) return cx;
    return cx + (LW + 35 - cx) * ease((u - 3) / 3);
  }
  function orbit(tx, u, front) {
    for (var i = 0; i < 26; i++) {
      var shark = i < 3, a = u * (shark ? 4 : 7.5) + i * 2.1;
      var v = Math.sin(a);
      if ((v > 0) !== front) continue;
      var y = shark ? 22 + i * 16 + Math.round(Math.sin(a * 2) * 3) : 69 - Math.floor((i * 13 + u * 21) % 57);
      var radius = 7 + (72 - y) * 0.31 + (shark ? -3 : i % 5);
      var x = tx + Math.round(Math.cos(a) * radius);
      if (shark) ctx.drawImage(sharks[front ? 1 : 0], x - 8, y - 4);
      else if (i % 4 === 0) {
        line(ctx, "#553324", x - 2, y, x + 2, y + Math.round(Math.sin(a * 3) * 3));
        rect(ctx, "#cb8c4b", x, y, 2, 1);
      } else if (i % 3 === 0) {
        rect(ctx, WIND[5], x - 3, y, 6, 1);
        rect(ctx, WIND[4], x + 3, y - 1, 2, 1);
      } else rect(ctx, front ? "#e8bc78" : "#886348", x, y, 2, 2);
    }
  }
  function drawNado(u) {
    var x = Math.round(nadoX(u));
    oval(ctx, "#301d303f", x, FEET, 18, 2);
    orbit(x, u, false);
    ctx.drawImage(funnel[Math.floor(u * 30) % funnel.length], x - 25, 8);
    orbit(x, u, true);
    for (var i = 0; i < 20; i++) {
      var f = (u * 1.8 + i * 0.37) % 1, angle = u * 9 + i * 3.3;
      var px = x + Math.round(Math.cos(angle) * (4 + 16 * f));
      var py = FEET - Math.floor(f * f * 9) + Math.round(Math.sin(angle) * 2);
      if (i < 9) oval(ctx, f < 0.5 ? "#ba8959" : "#e3b778b3", px, py - 2, 4 - Math.floor(f * 3), 2);
      else rect(ctx, i % 2 ? "#93694c" : "#f7d192", px, py - 1, 2, 1);
    }
  }

  // ---------- frame ----------
  function phaseAt(t) {
    var m = t % CYCLE;
    for (var i = 0; i < PHASES.length; i++) {
      if (m < PHASES[i][1]) return { name: PHASES[i][0], u: m };
      m -= PHASES[i][1];
    }
    return { name: "dusk", u: 0 };
  }

  function render(t) {
    var ph = phaseAt(t), u = ph.u, night = 0, sun = null, moon = null, k;
    if (ph.name === "dusk") sun = [cx, SUN_Y, 1];
    else if (ph.name === "shark") {
      night = clamp((u - 3) / 1.6, 0, 1);
      if (u >= 4) {
        k = ease(u - 4);
        var tip = clusterY(4) - REACH - 1;
        moon = [cx, tip + (MOON_Y - tip) * k - Math.sin(Math.PI * k) * 12, 0.3 + 0.7 * k];
      }
    } else if (ph.name === "night") {
      night = 1;
      moon = [cx, MOON_Y, 1];
    } else {
      night = 1 - clamp((u - 2) / 2, 0, 1);
      if (u < 3) {
        k = Math.max(0, u - 2);
        moon = [cx + Math.sin(k * TAU) * 5, MOON_Y + (14 - MOON_Y) * k, 1 - k];
      } else {
        k = ease((u - 3) / 1.2);
        sun = [cx - Math.sin(Math.PI * k) * 16, 14 + (SUN_Y - 14) * k - Math.sin(Math.PI * k) * 10, 0.4 + 0.6 * k];
      }
    }
    drawSky(t, night);
    drawHills(t, night);
    if (ph.name === "shark") drawCluster(u);
    var ejecting = ph.name === "nado" && u >= 3 && u < 3.7;
    if (sun && !ejecting) drawOrb(false, sun[0], sun[1], sun[2]);
    blend("town", 0, night);
    if (ph.name === "nado") drawNado(u);
    if (ejecting) {
      drawOrb(false, sun[0], sun[1], sun[2]);
      if (u < 3.4) burst(cx, 14, (u - 3) / 0.4, C.sun);
    }
    if (moon) drawOrb(true, moon[0], moon[1], moon[2]);
    drawDust(t, night);
    drawRider(0, t, night); drawRider(1, t, night);
    RIDERS.forEach(drawLabel);
  }

  // ---------- sizing and playback ----------
  var orbs;
  function layout() {
    var W = document.documentElement.clientWidth, H = window.innerHeight;
    var dpr = window.devicePixelRatio || 1;
    var limit = Math.min(W < 700 ? 120 : 180, H * (H < 610 || W < 700 ? 0.215 : 0.265));
    // Snap to whole *device* pixels, even on fractional-DPR screens. Preserve
    // enough horizontal art pixels for the long reviewer plate on phones.
    var scale = Math.max(1, Math.floor(Math.min(limit / LH, W / 260) * dpr)) / dpr;
    height = LH * scale;
    LW = Math.ceil(W / scale);
    cx = Math.round(LW / 2);
    spacing = Math.round(Math.min(LW * 0.3, 140));
    canvas.width = LW; canvas.height = LH;
    canvas.style.width = LW * scale + "px"; canvas.style.height = height + "px";
    ctx.imageSmoothingEnabled = false;
    box.style.height = height + "px";
    if (box.classList.contains("show")) document.body.style.paddingBottom = height + "px";
    scenery = [landscape(DUSK), landscape(NIGHT)];
    RIDERS.forEach(paintLabel);
    var r = rng(99);
    stars = [];
    for (var i = 0; i < Math.round(LW / 8); i++)
      stars.push([Math.floor(r() * LW), Math.floor(r() * 43), r() * TAU, 1.5 + r() * 3]);
    if (frozen !== null) render(frozen);
    else if (motion.matches && box.classList.contains("show")) render(0);
  }
  function frame(now) {
    if (t0 === null) t0 = now;
    render((now - t0) / 1000);
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    t0 = null;
  }
  function play() {
    stop();
    frozen = null;
    if (motion.matches) render(0);
    else frame(performance.now());
  }

  // ---------- show / hide ----------
  function build() {
    var style = document.createElement("style");
    style.textContent =
      ".standoff{position:fixed;left:0;right:0;bottom:0;z-index:80;overflow:hidden;background:#d9a467;" +
      "transform:translateY(100%);transition:transform .6s ease;box-shadow:0 -1px 0 rgba(0,0,0,.18)}" +
      ".standoff.show{transform:translateY(0)}" +
      ".standoff canvas{display:block;image-rendering:crisp-edges;image-rendering:pixelated}" +
      ".standoff-close{position:absolute;bottom:4px;right:6px;border:0;padding:0 5px;cursor:pointer;" +
      "font:13px/18px ui-monospace,Menlo,monospace;color:#f7ead0;background:rgba(42,28,18,.8)}" +
      ".standoff-close:hover{background:#2a1c12}" +
      "body{transition:padding-bottom .6s ease}" +
      "@media(prefers-reduced-motion:reduce){.standoff,body{transition:none}}";
    document.head.appendChild(style);
    box = document.createElement("div");
    box.className = "standoff";
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", "Pixel-art western standoff in a desert town: Author versus Reviewer Comments, while a nine-headed shark and a sharknado trade the sun and the moon");
    canvas = document.createElement("canvas");
    ctx = canvas.getContext("2d");
    closeBtn = document.createElement("button");
    closeBtn.className = "standoff-close"; closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close"); closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", hide);
    box.appendChild(canvas); box.appendChild(closeBtn);
    document.body.appendChild(box);
    window.addEventListener("resize", layout);
    if (motion.addEventListener) motion.addEventListener("change", function () {
      if (box.classList.contains("show") && frozen === null) play();
    });
    orbs = [paintOrb(false), paintOrb(true), paintOrb(false, true)];
    HEADS = paintHeads();
    tumble = paintTumble();
    funnel = paintFunnel();
    sharks = [paintMiniShark(false), paintMiniShark(true)];
    RIDERS.forEach(paintRider);
    layout();
  }
  function show() {
    if (!box) build();
    if (box.classList.contains("show")) return;
    box.getBoundingClientRect(); // commit the off-screen start before the slide-in
    box.classList.add("show");
    document.body.style.paddingBottom = height + "px";
    play();
  }
  function hide() {
    box.classList.remove("show");
    document.body.style.paddingBottom = "";
    setTimeout(function () {
      if (!box.classList.contains("show")) stop();
    }, 650);
  }
  // Freeze the same renderer used by playback, including across resizes.
  show.debugAt = function (sec) {
    if (!box) build();
    stop();
    frozen = sec;
    render(sec);
  };
  window.showStandoff = show;
})();
