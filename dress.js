/* 의상실: 게임 아이템 도감 「미리 입어보기」로 찍은 그림을 겹쳐 입혀 봄.
   dress/dress.json = { w, h, erase:[r,g,b], hair:[이름…], items:{ w:[무기 이름…], a:[방어구…], d:[꾸밈…] } }
   시트 PNG 는 아이템마다 한 줄, 한 줄에 4방향(앞 · 왼쪽 · 뒤 · 오른쪽). 머리 시트는 몸까지 그린 전체 그림,
   아이템 시트는 맨몸과 달라진 칸만 (erase 색 칸 = 원래 몸을 지움: 무기를 들면 팔 모양이 바뀜).
   items.f = 꾸밈 여자 옷: 여자 캐릭터가 입은 전체 그림(deco_f.png). 여자 맨몸 그림이 없어 다른 것과 겹치지 않고 그대로 보여 줌 */
(function () {
  var BASE = "dress/";
  var DIRS = ["앞모습", "왼쪽", "뒷모습", "오른쪽"];
  var BGS = [["", "없음"], ["#000000", "검정"], ["#ffffff", "흰색"], ["#808080", "회색"], ["#00b140", "초록"],
             ["#1e6fe0", "파랑"], ["#ff6fb5", "분홍"], ["#ffd400", "노랑"], ["#23206b", "남색"],
             ["@0", "해변"], ["@1", "주막1"], ["@2", "주막2"], ["@3", "객잔"]];   // @n: 게임 입어보기 창 배경(bg.png 의 n번째 칸)
  var BGI = new Image(); BGI.src = BASE + "bg.png?v=7";
  BGI.onload = function () { if (M && cur.bg.charAt(0) === "@") drawStage(); };
  function fillBg(x, bg, sx, sy, sw, sh, dx, dw, dh) {          // 배경 칠하기: 색 또는 게임 배경 그림
    if (!bg) return;
    if (bg.charAt(0) === "@") { if (BGI.complete && BGI.naturalWidth) x.drawImage(BGI, +bg.slice(1) * M.w + (sx || 0), sy || 0, sw || M.w, sh || M.h, dx, 0, dw, dh); return; }
    x.fillStyle = bg; x.fillRect(dx, 0, dw, dh);
  }
  var TABS = [["h", "머리"], ["w", "무기"], ["s", "보조무기"], ["a", "방어구"], ["d", "꾸밈"]];
  var M = null, SH = {}, started = false;
  var cur = { h: 0, w: -1, a: -1, d: -1, s: -1, f: -1, dir: 0, bg: "", tab: "h", q: "" };

  function $(id) { return document.getElementById(id); }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function hairName(i) {
    var n = M.hair[i];
    var sp = n.indexOf("특수 ") === 0;
    return (sp ? "특수 머리 " : "머리 ") + (sp ? i - M.hairSp0 + 1 : i + 1);
  }
  function nameOf(k, i) {
    if (k === "h") return hairName(i);
    var n = M.items[k === "s" ? "a" : k][i];
    return k === "f" && M.fa != null && i >= M.fa && M.items.a.indexOf(n) >= 0 ? n + "(여)" : n;   // 남자 방어구와 이름이 같은 여자 방어구
  }
  var OFF = ["백옥약칼","비취약칼","신농도","약초칼","연화약칼","은약칼","청동약칼","침향약칼","도화비도","북방표주박","천도등","용린비도'검","용린비도'지"];   // 왼손에 드는 보조무기(방패 · 한약방 칼 등): 방어구 시트에 있지만 따로 칸
  function isShield(k, i) { var n = M.items.a[i]; return k === "a" && (/방패$/.test(n) || OFF.indexOf(n) >= 0); }
  function slotOf(k, i) { return isShield(k, i) ? "s" : k; }

  function loadSheet(k, file) {
    return new Promise(function (ok, bad) {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
        var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        SH[k] = x; ok();
      };
      im.onerror = bad;
      im.src = BASE + file + "?v=7";
    });
  }
  // 한 방향 그림 하나를 만듦: 머리(몸 포함) → 옷(방어구 또는 꾸밈) → 무기
  function compose(sel, d) {
    var W = M.w, H = M.h, er = M.erase;
    var fem = sel.f != null && sel.f >= 0 && SH.f;              // 여자 옷: 여자 캐릭터 그림 위에 무기만 얹음
    var out;
    if (!fem) out = SH.h.getImageData(d * W, sel.h * H, W, H);
    else if (sel.h === (M.fhs ? M.fhs[sel.f] : M.fhair) || !SH.fb || !SH.hb) out = SH.f.getImageData(d * W, sel.f * H, W, H);   // 찍을 때 머리: 찍은 그림 그대로
    else {                                                      // 다른 머리: 머리는 남녀 같음 → 목 위는 고른 머리, 목 아래는 여자 옷 + 늘어진 머리
      out = SH.h.getImageData(d * W, sel.h * H, W, H);
      var hp = out.data, hb = SH.hb.getImageData(d * W, 0, W, H).data, fb = SH.fb.getImageData(d * W, sel.f * H, W, H).data, N = M.neck * W * 4;
      var keep = new Uint8ClampedArray(hp);
      for (var j = 0; j < hp.length; j += 4) {
        var low = j >= N, hair = keep[j + 3] && (keep[j] !== hb[j] || keep[j + 1] !== hb[j + 1] || keep[j + 2] !== hb[j + 2] || !hb[j + 3]);
        if (low) hp[j + 3] = 0;
        if (fb[j + 3]) { hp[j] = fb[j]; hp[j + 1] = fb[j + 1]; hp[j + 2] = fb[j + 2]; hp[j + 3] = 255; }
        if (low && hair) { hp[j] = keep[j]; hp[j + 1] = keep[j + 1]; hp[j + 2] = keep[j + 2]; hp[j + 3] = 255; }
      }
    }
    var o = out.data;
    (fem ? [["a", sel.s], ["w", sel.w]] : [["a", sel.a], ["d", sel.d], ["a", sel.s], ["w", sel.w]]).forEach(function (p) {
      if (p[1] == null || p[1] < 0 || !SH[p[0]]) return;
      var L = SH[p[0]].getImageData(d * W, p[1] * H, W, H).data;
      for (var i = 0; i < L.length; i += 4) {
        if (!L[i + 3]) continue;
        if (L[i] === er[0] && L[i + 1] === er[1] && L[i + 2] === er[2]) { o[i + 3] = 0; continue; }
        o[i] = L[i]; o[i + 1] = L[i + 1]; o[i + 2] = L[i + 2]; o[i + 3] = 255;
      }
    });
    return out;
  }
  function paint(canvas, img, bg, sx, sy, sw, sh) {
    var t = document.createElement("canvas"); t.width = M.w; t.height = M.h; t.getContext("2d").putImageData(img, 0, 0);
    var x = canvas.getContext("2d");
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, canvas.width, canvas.height);
    fillBg(x, bg, sx, sy, sw, sh, 0, canvas.width, canvas.height);
    x.drawImage(t, sx || 0, sy || 0, sw || M.w, sh || M.h, 0, 0, canvas.width, canvas.height);
  }

  function drawStage() {
    paint($("dr-stage"), compose(cur, cur.dir), cur.bg);
    $("dr-dir").textContent = DIRS[cur.dir];
    var box = $("dr-dirs"); box.textContent = "";
    for (var d = 0; d < 4; d++) {
      var b = mk("button", "dr-mini"); b.type = "button"; b.title = DIRS[d];
      b.setAttribute("aria-pressed", d === cur.dir ? "true" : "false");
      var c = mk("canvas"); c.width = M.w; c.height = M.h; paint(c, compose(cur, d), cur.bg);
      b.appendChild(c);
      (function (dd) { b.addEventListener("click", function () { cur.dir = dd; drawStage(); }); })(d);
      box.appendChild(b);
    }
    var wear = $("dr-wear"); wear.textContent = "";
    (cur.f >= 0 ? [["h", "머리"], ["f", M.fa != null && cur.f >= M.fa ? "방어구" : "꾸밈"], ["s", "보조무기"], ["w", "무기"]] : [["h", "머리"], ["a", "방어구"], ["d", "꾸밈"], ["s", "보조무기"], ["w", "무기"]]).forEach(function (p) {
      var i = cur[p[0]];
      if (p[0] !== "h" && i < 0) return;
      var li = mk("li"); li.appendChild(mk("span", "k", p[1])); li.appendChild(mk("span", "v", nameOf(p[0], i)));
      if (p[0] !== "h") {
        var x = mk("button", "dr-off", "벗기"); x.type = "button";
        x.addEventListener("click", function () { cur[p[0]] = -1; drawStage(); drawGrid(); });
        li.appendChild(x);
      }
      wear.appendChild(li);
    });
  }

  // 목록 그림: 앞모습을 가운데 폭 110칸만 잘라 그림 (높이는 그대로라 무기 끝이 남음)
  function thumb(k, i) {
    var sel = { h: k === "h" ? i : cur.h, w: -1, a: -1, d: -1, s: -1, f: -1 };
    if (k !== "h") sel[slotOf(k, i)] = i;
    var c = mk("canvas"); c.width = 110; c.height = M.h;
    paint(c, compose(sel, 0), "", (M.w - 110) / 2, 0, 110, M.h);
    return c;
  }
  function drawGrid() {
    var k = cur.tab, box = $("dr-grid"); box.textContent = "";
    if (!SH[k === "s" ? "a" : k]) { box.appendChild(mk("p", "empty", "그림을 불러오는 중입니다…")); return; }
    var list = [];                                              // [종류, 번호]: 꾸밈 칸은 남자 꾸밈 다음에 꾸밈(여)를 이어서 보여 줌
    var kk0 = k === "s" ? "a" : k, n0 = k === "h" ? M.hair.length : M.items[kk0].length;
    for (var i = 0; i < n0; i++) if (k === "h" || k === "w" || k === "d" || (k === "s") === isShield("a", i)) list.push([kk0, i]);
    var fa = M.fa == null ? (M.items.f ? M.items.f.length : 0) : M.fa;   // f 줄: fa 앞은 여자 꾸밈 옷, fa 부터는 여자 방어구
    if ((k === "d" || k === "a") && SH.f && M.items.f) for (i = 0; i < M.items.f.length; i++) if ((k === "a") === (i >= fa)) list.push(["f", i]);
    var n = list.length, shown = 0;
    list.forEach(function (e) {
      var kk = e[0], ii = e[1], nm = nameOf(kk, ii);
      if (cur.q && !(window.qhit ? window.qhit(nm, cur.q) : nm.indexOf(cur.q) >= 0)) return;
      var b = mk("button", "dr-cell"); b.type = "button"; b.title = nm;
      b.setAttribute("aria-pressed", cur[slotOf(kk, ii)] === ii ? "true" : "false");
      b.appendChild(thumb(kk, ii)); b.appendChild(mk("span", null, nm.replace(/^\[꾸밈\]/, "")));
      b.addEventListener("click", function () {
        if (kk === "f") cur.f = cur.f === ii ? -1 : ii;           // 여자 옷: 머리 · 무기와 함께 입힘
        else if (kk === "h") cur.h = ii;
        else {
          var sl = slotOf(kk, ii);
          if (sl !== "w" && sl !== "s") cur.f = -1;                             // 무기는 남녀 공통: 여자 옷을 입은 채로 듦
          cur[sl] = cur[sl] === ii ? -1 : ii;                     // 다시 누르면 벗음
          if (sl === "a" && cur.a >= 0) cur.d = -1;               // 옷은 하나만: 방어구와 꾸밈 가운데 나중에 고른 것
          if (sl === "d" && cur.d >= 0) cur.a = -1;
        }
        drawStage(); drawGrid();
      });
      box.appendChild(b); shown++;
    });
    $("dr-n").textContent = shown === n ? n + "가지" : n + "가지 중 " + shown + "가지";
    if (!shown) box.appendChild(mk("p", "empty", "맞는 이름이 없습니다."));
  }
  function setTab(k) {
    cur.tab = k;
    document.querySelectorAll("#c-dress .chip").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false"); });
    drawGrid();
  }

  function save(all) {
    var S = 4, W = M.w, H = M.h, n = all ? 4 : 1;
    var c = document.createElement("canvas"); c.width = W * S * n; c.height = H * S;
    var x = c.getContext("2d"); x.imageSmoothingEnabled = false;
    for (var k = 0; k < n; k++) {
      var d = all ? k : cur.dir;
      fillBg(x, cur.bg, 0, 0, W, H, k * W * S, W * S, H * S);
      var t = document.createElement("canvas"); t.width = W; t.height = H; t.getContext("2d").putImageData(compose(cur, d), 0, 0);
      x.drawImage(t, 0, 0, W, H, k * W * S, 0, W * S, H * S);
    }
    var a = document.createElement("a");
    a.download = "의상실_" + (all ? "4방향" : DIRS[cur.dir]) + ".png";
    a.href = c.toDataURL("image/png");
    document.body.appendChild(a); a.click(); a.remove();
  }

  function start() {
    if (started) return; started = true;
    fetch(BASE + "dress.json?v=7").then(function (r) { return r.json(); }).then(function (m) {
      M = m;
      M.hairSp0 = M.hair.findIndex(function (n) { return n.indexOf("특수 ") === 0; });
      var bgb = $("dr-bg");
      BGS.forEach(function (b) {
        var s = mk("button", "dr-sw"); s.type = "button"; s.title = b[1]; s.setAttribute("aria-label", "배경 " + b[1]);
        if (b[0].charAt(0) === "@") { s.classList.add("pic"); s.style.backgroundImage = "url(" + BGI.src + ")"; s.style.backgroundPosition = (+b[0].slice(1) / 3 * 100) + "% 0"; }
        else if (b[0]) s.style.background = b[0]; else s.classList.add("none");
        s.setAttribute("aria-pressed", b[0] === cur.bg ? "true" : "false");
        s.addEventListener("click", function () {
          cur.bg = b[0];
          bgb.querySelectorAll(".dr-sw").forEach(function (z) { z.setAttribute("aria-pressed", z === s ? "true" : "false"); });
          drawStage();
        });
        bgb.appendChild(s);
      });
      var cb = $("c-dress");
      TABS.forEach(function (t) {
        var b = mk("button", "chip", t[1]); b.type = "button"; b.dataset.k = t[0];
        b.addEventListener("click", function () { setTab(t[0]); });
        cb.appendChild(b);
      });
      $("dr-prev").addEventListener("click", function () { cur.dir = (cur.dir + 3) % 4; drawStage(); });
      $("dr-next").addEventListener("click", function () { cur.dir = (cur.dir + 1) % 4; drawStage(); });
      $("dr-save1").addEventListener("click", function () { save(false); });
      $("dr-save4").addEventListener("click", function () { save(true); });
      $("dr-reset").addEventListener("click", function () { cur.h = 0; cur.w = cur.a = cur.d = cur.s = cur.f = -1; cur.dir = 0; drawStage(); drawGrid(); });
      $("q-dress").addEventListener("input", function () { cur.q = this.value.trim(); drawGrid(); });
      setTab("h");
      return loadSheet("h", "hair.png").then(function () {
        drawStage(); drawGrid();
        return Promise.all([["w", "weapon.png"], ["a", "armor.png"], ["d", "deco.png"], ["f", "deco_f.png"], ["fb", "deco_fb.png"], ["hb", "hair_base.png"]].filter(function (p) { return M.items[p[0]] || (M.items.f && (p[0] === "fb" || p[0] === "hb")); }).map(function (p) {
          return loadSheet(p[0], p[1]).then(function () { if (cur.tab === p[0] || (p[0] === "a" && cur.tab === "s") || ("f fb hb".indexOf(p[0]) >= 0 && (cur.tab === "d" || cur.f >= 0))) { drawStage(); drawGrid(); } });
        }));
      });
    }).catch(function () {
      $("dr-grid").textContent = "";
      $("dr-grid").appendChild(mk("p", "empty", "의상실 그림을 불러오지 못했습니다. 새로 고침해 주세요."));
    });
  }
  window.__dressShow = start;
})();
