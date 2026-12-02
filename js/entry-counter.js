/* =========================================================
 * 申込状況カウンター＆締切制御（5パターン共通）
 * GAS API から各コースの申込人数を取得し、HTML 内の data 属性へ反映します。
 *
 *  合計          : [data-total-count] [data-total-cap] [data-total-remain]
 *                  [data-total-pct] [data-total-bar](width) [data-total-ring](--p)
 *  コース別      : [data-course="pharmacist"] の中に
 *                  [data-c-name] [data-c-count] [data-c-cap] [data-c-remain]
 *                  [data-c-pct] [data-c-bar](width) [data-c-ring](--p) [data-c-state]
 *  状態          : [data-status-label] [data-updated] [data-demo-note]
 *                  <body data-entry="before|open|few|full|closed">
 *  申込ボタン    : <a data-apply>   … 締切・満員時は無効化
 *  その他フォーム: <a data-form="reason|consent">
 *
 *  【締切制御】
 *   ・締切日時（CLOSE_AT）を過ぎた           → 全体を締切（メッセージ表示・ボタン無効）
 *   ・全体の申込人数が TOTAL_CAPACITY に到達 → 全体を締切
 *   ・全コースが定員に到達                   → 全体を締切
 *   ・一部のコースだけ定員に到達             → そのコースのみ「受付終了」表示＋お知らせ帯
 *
 *  【表示確認用URLパラメータ】
 *   ?preview=closed        … 締切日超過の表示
 *   ?preview=full          … 全体定員到達の表示
 *   ?preview=open          … 受付中の表示（受付開始前でも確認可）
 *   ?full=dentist          … 指定コースを定員到達として表示（カンマ区切りで複数可）
 *   例) ?preview=open&full=dentist,rehab
 * ========================================================= */
(function () {
  'use strict';
  var C = window.INTERN_CONFIG;
  if (!C) return;

  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var setText = function (sel, val, root) { $$(sel, root).forEach(function (el) { el.textContent = val; }); };
  var sumCap = C.COURSES.reduce(function (a, c) { return a + c.capacity; }, 0);
  var params = new URLSearchParams(location.search);
  var preview = params.get('preview');
  var previewFull = (params.get('full') || '').split(',').filter(Boolean);
  var M = C.MESSAGES || {};
  var shown = {};

  var LABEL = {
    before: '受付開始前',
    open:   '参加申込受付中',
    few:    '残りわずか',
    full:   '定員に達したため受付終了',
    closed: '受付は終了しました'
  };

  // 「3つのお仕事体験」などコースごとの状態表示
  var COURSE_LABEL = {
    before: '受付開始前',
    open:   '受付中',
    few:    '残りわずか',
    full:   '受付終了しました'
  };

  /* ---------- 締切メッセージ用のスタイル（全パターン共通で注入） ---------- */
  var css = ''
    + '.ec-banner{background:#3f2a23;color:#fff;text-align:center;padding:16px 18px;font-size:14px;line-height:1.75;position:relative;z-index:60}'
    + '.ec-banner b{display:block;font-size:17px;color:#fadeba;letter-spacing:.04em}'
    + '.ec-banner.ec-partial{background:#fef5eb;color:#3f2a23;border-bottom:1px solid #eadfce;font-size:13.5px}'
    + '.ec-banner.ec-partial b{color:#c94653;font-size:14.5px}'
    + '.ec-box{max-width:760px;margin:0 auto 32px;border-radius:14px;padding:22px 20px;text-align:center;line-height:1.8;font-size:14.5px;background:#3f2a23;color:#fff}'
    + '.ec-box b{display:block;font-size:18px;color:#fadeba;margin-bottom:4px}'
    + '.ec-box.ec-partial{background:#fef5eb;color:#3f2a23;border:1px solid #eadfce}'
    + '.ec-box.ec-partial b{color:#c94653;font-size:15.5px}'
    + '[data-course][data-state="full"]{position:relative}'
    + '[data-course][data-state="full"] [data-c-bar]{background:#f27179 !important}'
    + '.ec-nw{white-space:nowrap}'
    + 'body[data-entry="closed"] .entrybar .rem,body[data-entry="full"] .entrybar .rem{display:none}'
    + 'body[data-entry="closed"] .entrybar .in,body[data-entry="full"] .entrybar .in{grid-template-columns:1fr}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- お知らせ帯（ページ最上部と応募方法セクション）を用意 ---------- */
  function ensureBanners() {
    var top = document.getElementById('ecBannerTop');
    if (!top) {
      top = document.createElement('div');
      top.id = 'ecBannerTop'; top.className = 'ec-banner'; top.hidden = true;
      top.setAttribute('role', 'status');
      var host = document.querySelector('main') || document.body;
      host.insertBefore(top, host.firstChild);
    }
    var box = document.getElementById('ecBannerApply');
    var apply = document.getElementById('apply');
    if (!box && apply) {
      box = document.createElement('div');
      box.id = 'ecBannerApply'; box.className = 'ec-box'; box.hidden = true;
      var inner = apply.querySelector('.wrap') || apply;
      var head = inner.querySelector('.sec-head, h2');
      if (head && head.parentNode === inner) inner.insertBefore(box, head.nextSibling);
      else if (head && head.parentNode) head.parentNode.insertBefore(box, head.nextSibling);
      else inner.insertBefore(box, inner.firstChild);
    }
    return [top, box].filter(Boolean);
  }

  // GoogleフォームのURLか（スプレッドシート等のURLを誤って設定した場合は使わない）
  function isFormUrl(u) {
    return /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/.test(String(u || '')) && !/X{8,}|Y{8,}|Z{8,}/.test(u);
  }
  ['apply', 'reason', 'consent'].forEach(function (k) {
    if (C.FORMS && C.FORMS[k] && !isFormUrl(C.FORMS[k])) {
      console.warn('[config.js] FORMS.' + k + ' がGoogleフォームのURLではありません（' + C.FORMS[k] + '）。'
        + 'スプレッドシートの「設定情報」シートにある「回答用URL」（https://docs.google.com/forms/d/e/…/viewform）を設定してください。');
    }
  });

  function md(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function fmtTime(d) {
    var p = function (n) { return ('0' + n).slice(-2); };
    return md(d) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  // 「（2/28現在）」のようなかっこ部分は途中で改行しない
  function setMsg(el, text) {
    el.textContent = '';
    String(text).split(/(（[^）]*）)/).forEach(function (part) {
      if (!part) return;
      if (/^（/.test(part)) { var n = document.createElement('span'); n.className = 'ec-nw'; n.textContent = part; el.appendChild(n); }
      else el.appendChild(document.createTextNode(part));
    });
  }
  function fill(t, map) { return String(t || '').replace(/\{(\w+)\}/g, function (_, k) { return map[k] != null ? map[k] : ''; }); }

  function countUp(el, to) {
    var key = el.__cuKey || (el.__cuKey = Math.random().toString(36).slice(2));
    var from = shown[key] || 0;
    shown[key] = to;
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
    var start = null, dur = 900;
    function step(ts) {
      if (!start) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function render(data) {
    var now = new Date();
    var total = 0, anyFew = false, allFull = true, fullCourses = [], courseDates = [], courseBoxes = [];
    var closedAt = data.courseClosedAt || {};

    C.COURSES.forEach(function (c) {
      var cap = (data.capacity && data.capacity[c.key]) || c.capacity;
      var n = Math.max(0, Number(data.counts && data.counts[c.key]) || 0);
      if (previewFull.indexOf(c.key) > -1) n = Math.max(n, cap);
      var shownN = Math.min(n, cap);             // 表示は定員を上限に
      total += shownN;
      var pct = Math.min(100, Math.round(shownN / cap * 100));
      var state = n >= cap ? 'full' : (n / cap >= C.NEARLY_FULL_RATIO ? 'few' : 'open');
      if (state === 'few') anyFew = true;
      if (state !== 'full') allFull = false;
      if (state === 'full') {
        fullCourses.push(c.name);
        courseDates.push(closedAt[c.key] ? new Date(closedAt[c.key]) : now);
      }

      $$('[data-course="' + c.key + '"]').forEach(function (box) {
        setText('[data-c-name]', c.name, box);
        $$('[data-c-count]', box).forEach(function (el) { countUp(el, shownN); });
        setText('[data-c-cap]', cap, box);
        setText('[data-c-remain]', Math.max(0, cap - shownN), box);
        setText('[data-c-pct]', pct, box);
        $$('[data-c-bar]', box).forEach(function (el) { el.style.width = pct + '%'; });
        $$('[data-c-ring]', box).forEach(function (el) { el.style.setProperty('--p', pct); });
        courseBoxes.push({ box: box, state: state });   // 状態の文言は受付期間の判定後に設定
      });
    });

    var capTotal = data.totalCapacity || C.TOTAL_CAPACITY || sumCap;
    var shownTotal = Math.min(total, capTotal);
    var pctT = Math.min(100, Math.round(shownTotal / capTotal * 100));
    $$('[data-total-count]').forEach(function (el) { countUp(el, shownTotal); });
    setText('[data-total-cap]', capTotal);
    setText('[data-total-remain]', Math.max(0, capTotal - shownTotal));
    setText('[data-total-pct]', pctT);
    $$('[data-total-bar]').forEach(function (el) { el.style.width = pctT + '%'; });
    $$('[data-total-ring]').forEach(function (el) { el.style.setProperty('--p', pctT); });

    /* ---- 全体の状態を判定 ---- */
    var state, closeDate = null;
    var server = data.closed || {};
    if (now < new Date(C.OPEN_AT)) {
      state = 'before';
    } else if (now > new Date(C.CLOSE_AT) || server.reason === 'deadline') {
      state = 'closed';
      closeDate = new Date(C.CLOSE_AT);
    } else if (server.all || allFull || shownTotal >= capTotal) {
      state = 'full';
      closeDate = server.at ? new Date(server.at)
        : (courseDates.length ? new Date(Math.max.apply(null, courseDates)) : now);
    } else {
      state = anyFew ? 'few' : 'open';
    }
    if (preview && LABEL[preview]) {
      state = preview;
      if (state === 'closed') closeDate = new Date(C.CLOSE_AT);
      if (state === 'full' && !closeDate) closeDate = now;
    }
    document.body.setAttribute('data-entry', state);
    setText('[data-status-label]', LABEL[state]);

    /* ---- コース別の状態表示（受付開始前／受付中／残りわずか／受付終了しました） ---- */
    courseBoxes.forEach(function (o) {
      var cs;
      if (state === 'before') cs = 'before';                              // 受付開始前
      else if (state === 'closed' || state === 'full') cs = 'full';       // 締切日超過・全体定員到達
      else cs = o.state;                                                  // コースごとの状況
      setText('[data-c-state]', COURSE_LABEL[cs], o.box);
      o.box.setAttribute('data-state', cs);
    });

    /* ---- 申込ボタン ---- */
    var canApply = (state === 'open' || state === 'few') && isFormUrl(C.FORMS.apply);
    $$('[data-apply]').forEach(function (a) {
      var plain = a.children.length === 0;
      if (plain && !a.dataset.label) a.dataset.label = a.textContent;
      if (canApply) {
        a.href = C.FORMS.apply;
        a.removeAttribute('aria-disabled');
        a.removeAttribute('tabindex');
        if (plain) a.textContent = a.dataset.label;
      } else {
        a.removeAttribute('href');
        a.setAttribute('aria-disabled', 'true');
        a.setAttribute('tabindex', '-1');
        if (plain) a.textContent = state === 'before' ? '2027年1月 受付開始' : '受付終了';
      }
    });

    /* ---- お知らせ帯 ---- */
    var banners = ensureBanners();
    banners.forEach(function (b) { b.hidden = true; b.classList.remove('ec-partial'); });
    if (state === 'closed' || state === 'full') {
      var date = md(closeDate || now);
      banners.forEach(function (b) {
        b.innerHTML = '';
        var t = document.createElement('b'); t.textContent = M.closedTitle || '応募を締め切らせていただきます';
        var s = document.createElement('span'); setMsg(s, fill(M.closedBody, { date: date }));
        b.appendChild(t); b.appendChild(s); b.hidden = false;
      });
    } else if (canApply && fullCourses.length) {
      var d2 = md(courseDates.length ? new Date(Math.max.apply(null, courseDates)) : now);
      var names = fullCourses.map(function (n) { return '【' + n + '】'; }).join('');
      banners.forEach(function (b) {
        b.innerHTML = '';
        b.classList.add('ec-partial');
        var t = document.createElement('b'); t.textContent = names + ' 受付終了のお知らせ';
        var s = document.createElement('span'); setMsg(s, fill(M.courseClosed, { courses: names, date: d2 }));
        b.appendChild(t); b.appendChild(s); b.hidden = false;
      });
    }

    setText('[data-updated]', data.demo
      ? 'デモ表示中（API未設定）'
      : '最終更新 ' + fmtTime(data.updatedAt ? new Date(data.updatedAt) : now));
    $$('[data-demo-note]').forEach(function (el) { el.hidden = !data.demo; });
  }

  function load() {
    if (!C.API_URL) { render({ counts: C.DEMO, demo: true }); return; }
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 10000);
    var url = C.API_URL + (C.API_URL.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
    fetch(url, ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error('bad response');
        render(j);
      })
      .catch(function () {
        // 取得失敗時も締切日時による制御は行う
        if (!document.body.hasAttribute('data-entry')) render({ counts: {} });
        setText('[data-updated]', '申込状況を取得できませんでした（自動で再試行します）');
      })
      .then(function () { if (timer) clearTimeout(timer); });
  }

  // 無効化中のボタンのクリックを止める
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-apply][aria-disabled="true"]');
    if (a) e.preventDefault();
  });
  $$('[data-form]').forEach(function (a) {
    var u = C.FORMS[a.getAttribute('data-form')];
    if (isFormUrl(u)) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.style.opacity = '.5'; }
  });
  $$('[data-apply]').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener'; });

  /* ---- 様式ダウンロード（Googleドライブ） <a data-download="form1"> ----
   *  共有リンク https://drive.google.com/file/d/<ID>/view?usp=sharing を
   *  直接ダウンロード用URLに変換します。未設定の場合は「準備中」表示。 */
  function driveDownloadUrl(u) {
    u = String(u || '');
    var m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([\w-]+)/);
    if (m) return 'https://drive.google.com/uc?export=download&id=' + m[1];
    return /^https:\/\//.test(u) ? u : '';
  }
  $$('[data-download]').forEach(function (a) {
    var url = driveDownloadUrl((C.DOWNLOADS || {})[a.getAttribute('data-download')]);
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
    else {
      a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true');
      var lb = a.querySelector('[data-dl-label]');
      if (lb) lb.textContent = '様式は準備中です';
    }
  });

  load();
  // API未設定でも、締切日時をまたいだら表示を切り替えるため定期的に再判定
  setInterval(function () { if (!document.hidden) load(); }, Math.max(30, C.REFRESH_SEC) * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
