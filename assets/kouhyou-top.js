// 講評のページ(kouhyou/YYYYMMDD.html)の一番上に、その日の「動画」と「けんP分析動画」のボタンを出す(2026-12-21 けん)。
// データは index.html の practiceDays だけ(講評のページに写さない)。開くたびに ../index.html を読み、日付で引く。
//   動画が1本 … 「動画」 / 2本以上 … それぞれの名前(ステージ側・壁側 など) / analysis があれば「けんP分析動画」
// 講評ページを作る道具(drop-video-pipeline/tools/講評ページを作る.mjs)は、前の回のページの <head> を引き継ぐので、次の講評にも自動で付く。
(function () {
  var m = /\/(\d{4})(\d{2})(\d{2})\.html$/.exec(location.pathname);
  if (!m) return;   // -judge.html などの別ページでは出さない
  var date = m[1] + "/" + m[2] + "/" + m[3];

  function readPracticeDays(html) {
    var a = html.indexOf("const practiceDays = [");
    var b = html.indexOf("\n  ];", a);
    if (a < 0 || b < 0) return [];
    return Function('"use strict"; return ' + html.slice(a + "const practiceDays = ".length, b + 4))();
  }
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var play = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"></circle><path d="M10 8.5L16 12L10 15.5V8.5Z" fill="currentColor" stroke="none"></path></svg>';

  function draw(day) {
    var vids = day.videos || [];
    var btns = vids.map(function (v) {
      return '<a class="kt-btn" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">' + play + '<span>' + esc(vids.length === 1 ? (date >= "2026/12/26" ? "ノーカット版動画" : "動画") : v.name) + '</span></a>';
    });
    if (day.analysis) btns.push('<a class="kt-btn kt-ana" href="../' + esc(day.analysis) + '" target="_blank" rel="noopener">' + play + '<span>けんP分析動画</span></a>');
    if (!btns.length) return;
    var css = document.createElement("style");
    css.textContent =
      ".kt-bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;max-width:760px;margin:0 auto;padding:10px 14px;font-family:inherit}" +
      ".kt-btn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:8px 16px;border-radius:999px;background:var(--surface,#fff);border:1px solid var(--line,#d7e0e6);color:var(--ink,#16202b);text-decoration:none;font-size:14px;font-weight:700}" +
      ".kt-btn svg{color:var(--accent,#E2572B);flex-shrink:0}" +
      ".kt-btn.kt-ana{background:#FFD23F;border-color:#FFD23F;color:#3A2C00}.kt-btn.kt-ana svg{color:#3A2C00}";
    document.head.appendChild(css);
    var bar = document.createElement("nav");
    bar.className = "kt-bar";
    bar.setAttribute("aria-label", "この日の動画");
    bar.innerHTML = btns.join("");
    document.body.insertBefore(bar, document.body.firstChild);
  }

  function start() {
    fetch("../index.html", { cache: "no-cache" }).then(function (r) { return r.text(); }).then(function (html) {
      var day = readPracticeDays(html).filter(function (d) { return d.date === date; })[0];
      if (day) draw(day);
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
