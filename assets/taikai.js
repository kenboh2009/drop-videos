// 「これからの大会」「試合の結果」の描き方(index.html と tournaments.html の両方が使う)。
// データ(upcoming・pastResults)は index.html の「ここから」「ここまで」の間の1か所だけにある。
//   index.html … そのまま配列を渡す
//   tournaments.html … index.html を読み、印の間の JSON を taikaiReadData() で取り出す
// 大会情報の巡回(drop-video-pipeline/tools/大会情報の巡回.mjs)は今まで通り index.html の印の間だけを書き換える。

// ★ゲストの名前を出すか。ここ1か所で切り替える(2026-12-03 けん: 既定は「出さない」。返事待ち)。
//   false … 出場者の欄は「あき・ゆりこ + ゲスト2名」のように人数だけ(いまの形)
//   true  … ゲストの名前も出場者の欄に並ぶ(そのときは各チームに guests:["名前",…] を足す。いまのデータには人数 ng だけで名前は入っていない)
const SHOW_GUEST_NAMES = false;

// 画面に出す状態の言葉。データの値("エントリ済み")は大会情報の巡回が使うので変えず、表示だけ「エントリー済」にする(2026-12-21 けん)
const taikaiStatusLabel = (s) => s === "エントリ済み" ? "エントリー済" : s;

const escH = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ymdText = (d) => d.slice(0, 4) + "/" + Number(d.slice(5, 7)) + "/" + Number(d.slice(8));
const linkKey = (u) => { const m = /\/d\/([^/?#]+)/.exec(u); return m ? m[1] : u; };
const evLink = (l) => `<a href="${l[1]}" target="_blank" rel="noopener">${escH(l[0])}</a>`;
function evSec(title, html) { return html ? `<h4 class="ev-sec">${title}</h4>${html}` : ""; }

// 試合の結果に出すのはセット数だけ。点数の列(見出しが「点」)は表に出さない(けんの決まり)。
const isScoreCol = (c) => /^点(数)?$/.test(String(c).trim());

// 出場者の欄(ニックネームだけ)。ゲストの名前は index.html に入れない。人数 ng だけ持つ。けんが載せてよいと言ったら、チームに guests:["名前",…] を足し、SHOW_GUEST_NAMES を true にする。
function teamNames(t) {
  const g = t.guests || [], ng = t.ng ?? g.length;
  let names = (t.members || []).map(escH).join("・");
  if (SHOW_GUEST_NAMES && g.length) names += "・" + g.map(escH).join("・");
  else if (ng) names += " + ゲスト" + ng + "名";
  return names;
}

// 案内の中身。d = 行の "d"。extra = 行のほかのリンク(要項・対戦表・結果)
function evBody(d, extra) {
  const place = d.kaijo ? (d.map ? `<a href="${d.map}" target="_blank" rel="noopener">${escH(d.kaijo)}</a>` : escH(d.kaijo)) : "";
  const info = [["日時", d.nichiji && escH(d.nichiji)], ["会場", place], ["ボール", d.ball && escH(d.ball)], ["参加料", d.fee && escH(d.fee)], ["申込", d.moshi && escH(d.moshi)]]
    .filter((x) => x[1]).map((x) => `<div class="ev-k">${x[0]}</div><div class="ev-v">${x[1]}</div>`).join("");
  const links = [...(d.links || [])];
  for (const e of extra || []) if (e[1] && !links.some((l) => linkKey(l[1]) === linkKey(e[1]))) links.push(e);
  const teams = (d.teams || []).map((t) => {
    const names = teamNames(t);
    return `<div class="ev-team"><b>${escH(t.name)}</b>${t.bu ? `<span class="ev-bu">${escH(t.bu)}</span>` : ""}<div>${names}</div>${t.staff ? `<div class="ev-staff">${escH(t.staff)}</div>` : ""}</div>`;
  }).join("");
  const res = (d.res || []).map((x) => {
    const keep = (x.cols || []).map((c, i) => isScoreCol(c) ? -1 : i).filter((i) => i >= 0);
    const table = x.rows ? `<div class="ev-tw"><table class="ev-t"><thead><tr>${keep.map((i) => `<th>${escH(x.cols[i])}</th>`).join("")}</tr></thead><tbody>${x.rows.map((r) => `<tr>${(x.cols ? keep : r.map((_, i) => i)).map((i) => `<td>${escH(r[i] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
    return `<div class="ev-res"><b>${escH(x.t)}</b><span class="ev-h">${escH(x.h)}</span>${table}${x.memo ? `<div class="ev-memo">${escH(x.memo)}</div>` : ""}</div>`;
  }).join("");
  return `<div class="ev-body">
    ${info ? `<div class="ev-info">${info}</div>` : ""}
    ${evSec("資料", links.length ? `<div class="ev-links">${links.map(evLink).join("")}</div>` : "")}
    ${evSec("出場チームと出場者", teams)}
    ${evSec("結果", res)}
    ${evSec("動画・写真・ファインプレー集", d.media ? `<div class="ev-links">${d.media.map(evLink).join("")}</div>` : "")}
    ${evSec("備考", d.note ? `<div>${escH(d.note)}</div>` : "")}
    ${evSec("ひとこと", d.hito ? `<div class="ev-hito">${escH(d.hito)}</div>` : "")}
  </div>`;
}

// これからの大会のうち、まだ終わっていないもの(date の翌日から消える。null なら月末を過ぎたら)
function taikaiUpcomingLeft(upcoming) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return upcoming.filter((u) => {
    if (u.date) return now <= new Date(u.date + "T00:00:00");
    const [y, m] = u.month.split("/").map(Number);
    return now < new Date(y, m, 1);
  });
}

// 試合の結果(新しい順)。中止になった大会は載せない(けんの決まり)。
function taikaiResultsList(pastResults) {
  return [...pastResults].filter((r) => !/中止/.test((r.summary || "") + (r.status || ""))).sort((a, b) => b.date.localeCompare(a.date));
}

// 行の HTML。opt.open = true なら案内を最初から開いておく(専用ページ用)
function taikaiUpcomingRows(list, opt = {}) {
  const op = opt.open ? " open" : "";
  return list.map((u) => {
    const newB = (u.addedAt && Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(u.addedAt + "T00:00:00")) / 86400000) < 7) ? ` <span class="new-badge">NEW!</span>` : "";
    const badge = u.status ? `<span class="up-badge up-${u.status === "エントリ済み" ? "done" : u.status === "エントリ予定" ? "plan" : "think"}">${escH(taikaiStatusLabel(u.status))}</span>` : "";
    if (u.d) {
      const extra = [["要項", u.url], ["対戦表", u.kumiawase], ["結果", u.result]].filter((e) => e[1]);
      return `
    <details class="ev"${op}>
      <summary class="up-row">
        <span class="up-when">${u.when}</span>
        <span class="up-title">${escH(u.title)}${u.stage ? ` <span class="up-stage">${u.stage}</span>` : ""}</span>
        ${badge}<span class="ev-more">案内</span>
      </summary>
      ${evBody(u.d, extra)}
    </details>`;
    }
    return `
    <div class="up-row">
      <span class="up-when">${u.when}</span>
      <span class="up-title">${u.url ? `<a href="${u.url}" target="_blank" rel="noopener">${u.title}</a> <a class="up-doc" href="${u.url}" target="_blank" rel="noopener">📄要項</a>` : u.title}${u.kumiawase ? ` <a class="up-doc" href="${u.kumiawase}" target="_blank" rel="noopener">🆚対戦表</a>` : ""}${u.result ? ` <a class="up-doc" href="${u.result}" target="_blank" rel="noopener">🏆結果</a>` : ""}${u.stage ? ` <span class="up-stage">${u.stage}</span>` : ""}${newB}</span>
      ${badge}
    </div>`;
  }).join("");
}

// skip が立っている行は「不参加」と小さく残すだけ。d があれば押すと案内が開く。
function taikaiResultsRows(list, opt = {}) {
  const op = opt.open ? " open" : "";
  return list.map((r) => {
    if (r.skip) return `
    <div class="up-row up-skip">
      <span class="up-when">${ymdText(r.date)}</span>
      <span class="up-title">${escH(r.title)}<span class="up-sum">${escH(r.summary)}</span></span>
    </div>`;
    if (r.d) return `
    <details class="ev"${op}>
      <summary class="up-row">
        <span class="up-when">${ymdText(r.date)}</span>
        <span class="up-title">${escH(r.title)}<span class="up-sum">${escH(r.summary)}</span></span>
        <span class="ev-more">案内</span>
      </summary>
      ${evBody(r.d, r.result ? [["結果", r.result]] : [])}
    </details>`;
    return `
    <div class="up-row">
      <span class="up-when">${ymdText(r.date)}</span>
      <span class="up-title">${r.result ? `<a href="${r.result}" target="_blank" rel="noopener">${r.title}</a> <a class="up-doc" href="${r.result}" target="_blank" rel="noopener">🏆結果</a>` : r.title}<span class="up-sum">${r.summary}</span></span>
    </div>`;
  }).join("");
}

// 行に出てくるチーム: "AKY"(名前に AKY が入るチーム)と "Drop"(それ以外の Drop のチーム)。分からない行は空。
function taikaiTeams(row) {
  const names = ((row.d && row.d.teams) || []).map((t) => t.name);
  if (!names.length && row.summary) names.push(...(row.summary.match(/Drop[\s\w぀-ヿ]*/g) || []));
  const out = new Set();
  for (const n of names) { const s = n.replace(/\s+/g, ""); if (/AKY/i.test(s)) out.add("DropAKY"); else if (/^Drop/i.test(s)) out.add("Drop"); }
  return [...out];
}

// HTML(index.html の中身)から、印の間の JSON を取り出す
function taikaiReadData(html) {
  const pick = (name) => {
    const a = html.indexOf(`/*${name}:ここから*/`), b = html.indexOf(`/*${name}:ここまで*/`);
    if (a < 0 || b < a) throw new Error(name + " の印が見つからない");
    return JSON.parse(html.slice(a + `/*${name}:ここから*/`.length, b));
  };
  return { upcoming: pick("大会の行"), pastResults: pick("試合の結果") };
}

// ===== 公式試合(2026-12-21 けん「公式試合に統合するとわかりやすいかも」) =====
// 3つの表(index.html の events・upcoming・pastResults)を大会の日付でつなぎ、1つの大会を1行にする。
//   予定 … upcoming のうちまだ終わっていないもの(日付の近い順)
//   結果 … pastResults と events(日付が同じものを1行に)。日付が合わない行は無理に合わせず、そのまま1行で出す(新しい順)
const TK_ICON = {
  video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.5"></circle><path d="M10 8.5L16 12L10 15.5V8.5Z" fill="currentColor" stroke="none"></path></svg>',
  photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2.5"></rect><circle cx="8.5" cy="10" r="1.8"></circle><path d="M4 17l4.5-5 3.5 4 3-2.5L20 17"></path></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"></path><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"></path></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3.5h9.5L19 8v12.5H5V3.5Z"></path><path d="M14 3.5V8h5"></path><path d="M8.5 13h7M8.5 16.5h4.5"></path></svg>',
};
// 行の見出しに出す短い名前(2026-12-21 けん)。「ソフトバレーボール」などの文言を外す。開いた中・共有の文・データは正式な名前のまま
function taikaiShortName(t) {
  let s = String(t || "");
  for (const w of ["ソフトバレーボール", "ソフトバレー", "ソフバ", "ソフト", "バレー"]) s = s.split(w).join("");
  s = s.replace(/[ \u3000]+/g, " ").replace(/\s*・\s*/g, "・").replace(/・{2,}/g, "・").replace(/^[・\s]+|[・\s]+$/g, "").replace(/・(?=[(（])/g, "");
  return s || String(t || "");
}
const tkChip = (label, url, type) => `<a class="gm-chip ${type}" href="${url}" target="_blank" rel="noopener">${TK_ICON[type] || ""}<span>${escH(label)}</span></a>`;
const tkIsNew = (addedAt) => !!addedAt && Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(addedAt + "T00:00:00")) / 86400000) < 7;

function taikaiGames({ upcoming, pastResults, events }) {
  const ymd = (s) => String(s).replace(/\//g, "-");
  const used = new Set();
  const takeEv = (date) => { const e = date && (events || []).find((x) => !used.has(x) && ymd(x.date) === date); if (e) used.add(e); return e || null; };
  const up = taikaiUpcomingLeft(upcoming).filter((u) => !/中止/.test((u.status || "") + (u.stage || "")))
    .map((u) => ({ kind: "予定", date: u.date, month: u.month, up: u, ev: takeEv(u.date) }));
  const res = taikaiResultsList(pastResults).map((r) => ({ kind: "結果", date: r.date, res: r, ev: takeEv(r.date) }));
  const onlyEv = (events || []).filter((e) => !used.has(e)).map((e) => ({ kind: "結果", date: ymd(e.date), ev: e }));
  const out = { upcoming: up, results: [...res, ...onlyEv].sort((a, b) => b.date.localeCompare(a.date)) };
  taikaiAssignIds([...out.upcoming, ...out.results]);
  return out;
}

// 大会ごとの印(tournaments.html#t-20270207 のように直接飛べる。2026-12-21 けん)。データから毎回同じ印ができる:
//   日付あり … t-YYYYMMDD。同じ日に2つ以上あれば、大会名の順で2つ目から -2, -3
//   日付未定 … t-YYYYMM-<大会名から作る短い記号>
const tkTitleOf = (g) => (g.res && g.res.title) || (g.up && g.up.title) || (g.ev && g.ev.title) || "";
function tkHash(str) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36).slice(0, 5); }
function taikaiAssignIds(all) {
  const byDate = new Map();
  for (const g of all) {
    if (!g.date) { g.id = "t-" + g.month.replace("/", "") + "-" + tkHash(tkTitleOf(g)); continue; }
    const k = g.date.replace(/-/g, ""); (byDate.get(k) || byDate.set(k, []).get(k)).push(g);
  }
  for (const [k, l] of byDate) l.sort((a, b) => tkTitleOf(a).localeCompare(tkTitleOf(b), "ja")).forEach((g, i) => { g.id = "t-" + k + (i ? "-" + (i + 1) : ""); });
}
const taikaiLinkOf = (id) => new URL("tournaments.html#" + id, location.href).href;

// 「この大会のリンク」: スマホは共有の画面、パソコンは URL のコピー
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest(".gm-share");
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const url = taikaiLinkOf(b.dataset.id);
  const mobile = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  try {
    if (mobile && navigator.share) { await navigator.share({ title: b.dataset.title, url }); return; }
    await navigator.clipboard.writeText(url);
    b.classList.add("gm-copied"); b.title = "URL をコピーしました";
  } catch (err) {
    if (err && err.name === "AbortError") return;
    window.prompt("この URL をコピーしてください", url);
  }
  setTimeout(() => { b.classList.remove("gm-copied"); b.title = "この大会のリンク"; }, 2500);
});
const taikaiGameYear = (g) => (g.date || (g.month || "").replace("/", "-")).slice(0, 4);
function taikaiGameTeams(g) {
  const s = new Set([...taikaiTeams(g.up || {}), ...taikaiTeams(g.res || {})]);
  if (g.ev && /AKY/i.test(g.ev.title)) s.add("DropAKY");
  return [...s];
}
// 動画・写真を足した日(addedAt)か、ファインプレー集を足した日(fine の3つ目)が7日以内なら NEW!
const taikaiGameNew = (g) => tkIsNew((g.ev && g.ev.addedAt) || (g.up && g.up.addedAt)) || tkFineNew(g.ev);
function tkFineNew(ev) { return ((ev && ev.fine) || []).some((f) => tkIsNew(f[2])); }

// 1行の HTML。opt.open = true なら案内を最初から開いておく
function taikaiGameRow(g, opt = {}) {
  const u = g.up, r = g.res, e = g.ev, d = (u && u.d) || (r && r.d);
  const title = (r && r.title) || (u && u.title) || (e && e.title) || "";
  const when = g.kind === "予定" ? u.when : ymdText(g.date);
  const badge = u && u.status ? `<span class="up-badge up-${u.status === "エントリ済み" ? "done" : u.status === "エントリ予定" ? "plan" : "think"}">${escH(taikaiStatusLabel(u.status))}</span>` : "";
  const stage = u && u.stage ? ` <span class="up-stage">${escH(u.stage)}</span>` : "";
  let sub = "";
  // これからの大会(予定・エントリー済)の行は、閉じた形では月日・印・大会名だけ。ほかは全部「案内」(押すと開く所)の中(2026-12-21 けん)
  if (g.kind === "予定") sub = "";
  else if (r) sub = `<span class="gm-sum">${escH(r.summary)}</span>`;
  const chips = [];
  if (e && e.video) chips.push(tkChip("YouTube", e.video, "video"));
  if (e && e.photo) chips.push(tkChip("Google Photos", e.photo, "photo"));
  if (u && u.url) chips.push(tkChip("要項", u.url, "doc"));
  if (u && u.kumiawase) chips.push(tkChip("対戦表", u.kumiawase, "doc"));
  const resUrl = (u && u.result) || (r && r.result);
  if (resUrl) chips.push(tkChip("結果", resUrl, "doc"));
  // 「この大会のリンク」はアイコンのボタン(閉じた行でも見える。押しても行は開き閉じしない: 上の click で preventDefault)
  const share = g.id ? `<button type="button" class="gm-share" data-id="${g.id}" data-title="${escH(title)}" title="この大会のリンク" aria-label="この大会のリンク">${TK_ICON.link}</button>` : "";
  const extra = u ? [["要項", u.url], ["対戦表", u.kumiawase], ["結果", u.result]].filter((x) => x[1]) : (r && r.result ? [["結果", r.result]] : []);
  const more = d ? `<details class="ev gm-more"${opt.open ? " open" : ""}><summary><span class="ev-more">${g.kind === "予定" ? "案内" : "出場者・対戦・資料"}</span></summary><div class="gm-fullname">${escH(title)}</div>${evBody(d, extra)}</details>` : "";
  const thumb = e || r ? `<img class="gm-thumb" src="${(e && e.thumb) || "assets/drop-icon.jpg"}" alt="" loading="lazy">` : "";
  const head = (tail) => `
      <div class="gm-head">
        ${thumb}
        <div class="gm-text">
          <div class="gm-top"><span class="gm-date">${escH(when)}</span>${badge}${taikaiGameNew(g) ? `<span class="new-badge">NEW!</span>` : ""}${tail || ""}</div>
          <div class="gm-title" title="${escH(title)}">${escH(taikaiShortName(title))}${stage}</div>
          ${sub}
        </div>
      </div>`;
  // これからの大会は、閉じた1〜2行(日付・状態・大会名)だけ。行のどこを押しても開いて、日時・会場・申込・要項・案内が出る(2026-12-21 けん)
  if (g.kind === "予定") {
    // 開いたら: 段階・要項などのボタン・案内(日時・会場・申込・出場者)
    const body = `<div class="gm-fullname">${escH(title)}</div>` + (u.stage ? `<div class="gm-line">${escH(u.stage)}</div>` : "") + (chips.length ? `<div class="gm-links">${chips.join("")}</div>` : "") + (d ? evBody(d, extra) : "");
    return `
    <details class="gm gm-up" id="${g.id}" data-kind="予定">
      <summary class="gm-row1"><span class="gm-date">${escH(when)}</span>${badge}<span class="gm-title" title="${escH(title)}">${escH(taikaiShortName(title))}</span>${taikaiGameNew(g) ? `<span class="new-badge">NEW!</span>` : ""}<span class="gm-open">案内</span>${share}</summary>
      <div class="gm-body">${body}</div>
    </details>`;
  }
  return `
    <div class="gm${r && r.skip ? " gm-skip" : ""}" id="${g.id}" data-kind="${g.kind}">${head()}
      <div class="gm-links">${chips.join("")}${share}</div>
      ${more}
    </div>`;
}

// index.html の中身から events(JS の配列)を取り出す。自分のサイトの index.html だけに使う
function taikaiReadEvents(html) {
  const a = html.indexOf("const events = [");
  const b = html.indexOf("\n  ];", a);
  if (a < 0 || b < 0) throw new Error("events が見つからない");
  return Function('"use strict"; return ' + html.slice(a + "const events = ".length, b + 4))();
}

// 状態: 予定(まだ申し込んでいない: エントリ予定・検討中・空) / エントリー済(エントリ済み) / 結果(終わった大会)
const TAIKAI_STATES = ["予定", "エントリー済", "結果"], TAIKAI_STATES_DEF = ["エントリー済", "結果"];
const taikaiGameState = (g) => g.kind === "結果" ? "結果" : g.up.status === "エントリ済み" ? "エントリー済" : "予定";
