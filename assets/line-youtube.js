// LINE のアプリ内ブラウザで YouTube のリンクを押したら、YouTube アプリで開く
// (アプリ内ブラウザの再生画面は 長押し2倍速 などが使えないため)。
// LINE 以外のブラウザでは何もしない。アプリが無い場合は通常の https リンクに戻る。
// 埋め込みプレーヤーに差し替える処理より先に動くよう、window の capture で受ける。
(function () {
  var ua = navigator.userAgent || "";
  if (!/ Line\//.test(ua)) return;
  var isAndroid = /Android/i.test(ua);
  var isIOS = /iPhone|iPad|iPod/i.test(ua);
  if (!isAndroid && !isIOS) return;
  window.addEventListener("click", function (e) {
    if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }
    var host = u.hostname.replace(/^(www\.|m\.)/, "");
    var path, p = new URLSearchParams(u.search);
    if (host === "youtu.be" && u.pathname.length > 1) {
      p.set("v", u.pathname.slice(1)); path = "/watch";
    } else if (host === "youtube.com" && (u.pathname === "/watch" || u.pathname === "/playlist")) {
      path = u.pathname;
    } else return;
    var t = p.get("t");
    if (t && /^\d+$/.test(t)) p.set("t", t + "s");
    var q = "?" + p.toString();
    var https = "https://www.youtube.com" + path + q;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (isAndroid) {
      location.href = "intent://www.youtube.com" + path + q +
        "#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=" +
        encodeURIComponent(https) + ";end";
    } else {
      location.href = "vnd.youtube://www.youtube.com" + path + q;
      setTimeout(function () { if (!document.hidden) location.href = https; }, 1500);
    }
  }, true);
})();
