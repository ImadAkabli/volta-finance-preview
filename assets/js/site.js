/* Volta Finance Limited, site behaviour. No build step, works from disk or a web server. */
(function () {
  'use strict';
  var root = document.documentElement;
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var SECTIONS = {
    monthly: { name: 'Monthly reports', page: 'monthly-reports.html' },
    annual: { name: 'Annual reports and accounts', page: 'annual-reports.html' },
    interim: { name: 'Interim reports and accounts', page: 'interim-reports.html' },
    ims: { name: 'Interim management statements', page: 'interim-management-statements.html' },
    kid: { name: 'Key information documents', page: 'key-information-documents.html' },
    portfolio: { name: 'Portfolio composition', page: 'portfolio-composition.html' },
    regulatory: { name: 'Regulatory disclosure', page: 'regulatory-disclosure.html' },
    meetings: { name: 'Meeting notes and proxies', page: 'meetings-and-proxies.html' },
    news: { name: 'News', page: 'news.html' },
    insights: { name: 'Insights', page: 'insights.html' },
    governance: { name: 'Board of directors', page: 'board.html' }
  };
  var DOCS = window.VOLTA_DOCS || [];
  var byId = {};
  DOCS.forEach(function (d) { byId[d.id] = d; });

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- focus helpers for modal layers ---------- */
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  function focusables(box) {
    return $$(FOCUSABLE, box).filter(function (el) { return el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'; });
  }
  function trapTab(e, box) {
    if (e.key !== 'Tab') return;
    var f = focusables(box), a = document.activeElement;
    if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || !box.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !box.contains(a))) { e.preventDefault(); first.focus(); }
  }
  /* make everything outside one layer inert, remembering what was there before */
  function isolate(layer) {
    var saved = [];
    $$('body > *').forEach(function (el) {
      if (el === layer || el.tagName === 'SCRIPT' || el.inert) return;
      saved.push([el, el.getAttribute('aria-hidden')]);
      el.inert = true; el.setAttribute('aria-hidden', 'true');
    });
    return saved;
  }
  function release(saved) {
    (saved || []).forEach(function (s) {
      s[0].inert = false;
      if (s[1] === null) s[0].removeAttribute('aria-hidden'); else s[0].setAttribute('aria-hidden', s[1]);
    });
  }
  function refocus(el) { if (el && el.focus && document.contains(el) && el.getClientRects().length) el.focus({ preventScroll: true }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dateLabel(d) {
    if (!d.y) return '';
    if (d.d && d.m) return d.d + ' ' + MONTHS[d.m - 1] + ' ' + d.y;
    if (d.m) return MONTHS[d.m - 1] + ' ' + d.y;
    return String(d.y);
  }
  function key(d) { return (d.y || 0) * 10000 + (d.m || 0) * 100 + (d.d || 0); }
  function sortDocs(a, b) { return key(b) - key(a) || (a.o || 0) - (b.o || 0); }
  function docUrl(d) { return 'document.html?id=' + encodeURIComponent(d.id); }
  function sizeLabel(kb) { return kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB'; }
  function formats(d) {
    var f = '';
    if (d.x) f += '<span class="fmt x" title="Interactive table">TABLE</span>';
    if (d.pdf) f += '<span class="fmt">PDF</span>';
    if (d.audio) f += '<span class="fmt a">AUDIO</span>';
    return f;
  }
  function metaLine(d) {
    var bits = [];
    var dl = dateLabel(d); if (dl) bits.push(dl);
    if (d.p) bits.push(d.p + (d.p === 1 ? ' page' : ' pages'));
    if (d.sub) bits.push(d.sub);
    return bits.join('  /  ');
  }

  /* ---------- entry notice ---------- */
  var gate = $('#gate'), savedY = 0, gateOpen = false;
  var GKEY = 'volta-entry-2026';
  function passed() { try { return sessionStorage.getItem(GKEY) === '1'; } catch (e) { return false; } }
  function blockWheel(e) { if (!e.target.closest('.gate-box')) e.preventDefault(); }
  function blockKeys(e) {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].indexOf(e.key) > -1 && !e.target.closest('select,input,button,summary,textarea')) e.preventDefault();
  }
  function lock() {
    savedY = window.scrollY; root.classList.add('locked');
    document.body.style.position = 'fixed'; document.body.style.top = -savedY + 'px'; document.body.style.width = '100%';
    addEventListener('wheel', blockWheel, { passive: false }); addEventListener('touchmove', blockWheel, { passive: false }); addEventListener('keydown', blockKeys);
  }
  function unlock() {
    root.classList.remove('locked');
    document.body.style.position = ''; document.body.style.top = ''; document.body.style.width = '';
    removeEventListener('wheel', blockWheel); removeEventListener('touchmove', blockWheel); removeEventListener('keydown', blockKeys);
    window.scrollTo(0, savedY);
  }
  var gateSaved = null, gateBox = gate && $('.gate-box', gate);
  function gateTrap(e) { if (gateOpen) trapTab(e, gateBox); }
  if (gate) {
    if (passed()) { gate.hidden = true; root.classList.remove('locked'); }
    else {
      gate.hidden = false; gateOpen = true; lock(); gateSaved = isolate(gate);
      document.addEventListener('keydown', gateTrap);
      var cs = $('#country'); if (cs) cs.focus({ preventScroll: true });
    }
    var err = $('.err', gate);
    $('#agree').addEventListener('click', function () {
      var v = $('#country').value;
      if (!v) { err.textContent = 'Please select your country of residence.'; return; }
      if (v === 'restricted') { err.textContent = 'This website is not available in your jurisdiction.'; return; }
      try { sessionStorage.setItem(GKEY, '1'); } catch (e) {}
      gate.hidden = true; gateOpen = false; unlock(); release(gateSaved); gateSaved = null;
      document.removeEventListener('keydown', gateTrap);
      var sk = $('.skip'); if (sk) sk.focus({ preventScroll: true });
      startReveal();
    });
    $('#decline').addEventListener('click', function () { err.textContent = 'You need to accept the notice to use this website.'; });
  }

  /* ---------- header, drawer, progress ---------- */
  var hdr = $('.hdr'), bar = $('.progress'), toTop = $('.to-top');
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if (hdr) hdr.classList.toggle('scrolled', y > 8);
    if (bar) bar.style.width = (h > 0 ? Math.min(100, y / h * 100) : 0) + '%';
    if (toTop) toTop.classList.toggle('show', y > 900);
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (toTop) toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); });

  $$('.nav > li.has-mega').forEach(function (li) {
    var btn = $('.nav-top', li), t;
    function open() { clearTimeout(t); $$('.nav > li.open').forEach(function (o) { if (o !== li) { o.classList.remove('open'); $('.nav-top', o).setAttribute('aria-expanded', 'false'); } }); li.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    function close() { t = setTimeout(function () { li.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }, 140); }
    li.addEventListener('mouseenter', open); li.addEventListener('mouseleave', close);
    btn.addEventListener('click', function (e) { e.preventDefault(); li.classList.contains('open') ? (li.classList.remove('open'), btn.setAttribute('aria-expanded', 'false')) : open(); });
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) { li.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { $$('.nav > li.open').forEach(function (o) { o.classList.remove('open'); }); closeDrawer(); closeSearch(); }
  });
  var drawer = $('.drawer'), drawerSaved = null, drawerOpener = null;
  function drawerTrap(e) { if (drawer.classList.contains('open')) trapTab(e, drawer); }
  function openDrawer(e) {
    if (!drawer) return;
    drawerOpener = (e && e.currentTarget) || document.activeElement;
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
    drawerSaved = isolate(drawer); document.addEventListener('keydown', drawerTrap);
    var c = $('.drawer-close', drawer); if (c) c.focus();
  }
  function closeDrawer(noReturn) {
    if (!drawer || !drawer.classList.contains('open')) return;
    drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); if (!gateOpen) document.body.style.overflow = '';
    release(drawerSaved); drawerSaved = null; document.removeEventListener('keydown', drawerTrap);
    if (noReturn !== true) refocus(drawerOpener);
  }
  $$('.burger').forEach(function (b) { b.addEventListener('click', openDrawer); });
  $$('.drawer-close').forEach(function (b) { b.addEventListener('click', closeDrawer); });
  /* choosing a link: close, then return focus once the browser has followed the link */
  if (drawer) $$('a[href]', drawer).forEach(function (a) { a.addEventListener('click', function () { var o = drawerOpener; closeDrawer(true); setTimeout(function () { refocus(o); }, 0); }); });

  /* ---------- search ---------- */
  var search = $('#search'), sInput = $('#search-input'), sRes = $('#search-res'), sel = -1, searchSaved = null, searchOpener = null;
  var PAGES = window.VOLTA_PAGES || [];
  function searchTrap(e) { if (!search.hidden) trapTab(e, search); }
  function openSearch(opener) {
    if (!search) return;
    opener = opener && opener.nodeType ? opener : document.activeElement;
    /* opened from inside the drawer: focus goes back to the button that opened the drawer */
    searchOpener = opener && opener.closest && opener.closest('.drawer') ? drawerOpener : opener;
    search.hidden = false; document.body.style.overflow = 'hidden'; sInput.value = ''; renderSearch('');
    searchSaved = isolate(search); document.addEventListener('keydown', searchTrap);
    setTimeout(function () { sInput.focus(); }, 30);
  }
  function closeSearch() {
    if (!search || search.hidden) return;
    search.hidden = true; if (!gateOpen) document.body.style.overflow = '';
    release(searchSaved); searchSaved = null; document.removeEventListener('keydown', searchTrap);
    refocus(searchOpener);
  }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function renderSearch(q) {
    q = norm(q.trim()); sel = -1;
    var out = [];
    if (!q) {
      out.push('<div class="search-hint">Popular</div>');
      ['monthly-reports.html', 'dividends.html', 'share-price.html', 'portfolio-composition.html', 'annual-reports.html', 'contact.html'].forEach(function (u) {
        var p = PAGES.filter(function (x) { return x.u === u; })[0];
        if (p) out.push('<a href="' + p.u + '"><div><b>' + esc(p.t) + '</b><span>' + esc(p.s) + '</span></div><em>Page</em></a>');
      });
      sRes.innerHTML = out.join(''); return;
    }
    var terms = q.split(/\s+/);
    function match(s) { s = norm(s); return terms.every(function (t) { return s.indexOf(t) > -1; }); }
    var pages = PAGES.filter(function (p) { return match(p.t + ' ' + p.s + ' ' + (p.k || '')); }).slice(0, 6);
    var docs = DOCS.filter(function (d) { return match(d.t + ' ' + (d.sub || '') + ' ' + dateLabel(d) + ' ' + (SECTIONS[d.s] ? SECTIONS[d.s].name : '')); }).sort(sortDocs).slice(0, 30);
    if (pages.length) { out.push('<div class="search-hint">Pages</div>'); pages.forEach(function (p) { out.push('<a href="' + p.u + '"><div><b>' + esc(p.t) + '</b><span>' + esc(p.s) + '</span></div><em>Page</em></a>'); }); }
    if (docs.length) { out.push('<div class="search-hint">Documents</div>'); docs.forEach(function (d) { out.push('<a href="' + docUrl(d) + '"><div><b>' + esc(d.t) + '</b><span>' + esc((SECTIONS[d.s] || {}).name || '') + (dateLabel(d) ? ', ' + dateLabel(d) : '') + '</span></div><em>' + (d.x ? 'Table' : d.audio ? 'Audio' : 'Read') + '</em></a>'); }); }
    sRes.innerHTML = out.length ? out.join('') : '<div class="search-empty">Nothing found for "' + esc(q) + '". Try a month, a year or a document type, for example "dividend 2025".</div>';
  }
  if (search) {
    $$('.open-search').forEach(function (b) { b.addEventListener('click', function () { closeDrawer(true); openSearch(b); }); });
    search.addEventListener('click', function (e) { if (e.target === search) closeSearch(); else if (e.target.closest('#search-res a')) closeSearch(); });
    sInput.addEventListener('input', function () { renderSearch(sInput.value); });
    sInput.addEventListener('keydown', function (e) {
      var items = $$('a', sRes);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); sel = Math.max(0, Math.min(items.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1)));
        items.forEach(function (a, i) { a.classList.toggle('on', i === sel); }); if (items[sel]) items[sel].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && items[sel > -1 ? sel : 0]) { location.href = items[sel > -1 ? sel : 0].getAttribute('href'); }
    });
    document.addEventListener('keydown', function (e) {
      if (gateOpen) return;
      if ((e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault(); if (!search.hidden) return;
        var from = document.activeElement; closeDrawer(true); openSearch(from);
      }
    });
  }

  /* ---------- reveal and counters ---------- */
  function fmt(n, dec) { var neg = n < 0, s = Math.abs(n).toFixed(dec); return (neg ? '-' : '') + s; }
  function count(el) {
    if (REDUCED) { el.textContent = fmt(parseFloat(el.getAttribute('data-to')), +el.getAttribute('data-dec') || 0); return; }
    var to = parseFloat(el.getAttribute('data-to')), dec = +el.getAttribute('data-dec') || 0, from = el.hasAttribute('data-from') ? parseFloat(el.getAttribute('data-from')) : 0, t0 = null;
    function f(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1500), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(from + (to - from) * e, dec); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  var revealed = false;
  function startReveal() {
    if (revealed) return; revealed = true;
    var els = $$('.rv,.timeline,.hbars,[data-count]');
    $$('.clip').forEach(function (c) { if (els.indexOf(c.parentElement) < 0) { c.parentElement.setAttribute('data-clip', ''); els.push(c.parentElement); } });
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        if (e.target.hasAttribute('data-clip')) $$(':scope > .clip', e.target).forEach(function (c) { c.classList.add('in'); });
        $$('.cnt', e.target).forEach(count);
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
    els.forEach(function (e) { io.observe(e); });
  }
  if (!gateOpen) startReveal();

  /* ---------- document lists ---------- */
  function topicOf(t) {
    t = t.toLowerCase();
    if (/dividend/.test(t)) return 'Dividends';
    if (/net asset value|\bnav\b|monthly report|fact sheet/.test(t)) return 'NAV and monthly';
    if (/director|board|chair|pdmr|directorate|appointment|retire/.test(t)) return 'Board';
    if (/agm|egm|general meeting|voting|proxy|circular|articles/.test(t)) return 'Meetings';
    if (/annual|interim|results|accounts|half.year/.test(t)) return 'Results';
    return 'Other';
  }
  $$('[data-list]').forEach(function (box) {
    var secs = box.getAttribute('data-list').split(','), filterFn = box.getAttribute('data-filter');
    var items = DOCS.filter(function (d) { return secs.indexOf(d.s) > -1; });
    if (filterFn === 'dividends') items = items.filter(function (d) { return /dividend/i.test(d.t); });
    items.sort(sortDocs);
    var useTopics = box.hasAttribute('data-topics');
    var featured = box.hasAttribute('data-featured') && items.length ? items[0] : null;
    var state = { q: '', y: 'all', topic: 'all', limit: 40 };
    var years = []; items.forEach(function (d) { if (d.y && years.indexOf(d.y) < 0) years.push(d.y); });
    var topics = useTopics ? ['Dividends', 'NAV and monthly', 'Results', 'Board', 'Meetings', 'Other'].filter(function (t) { return items.some(function (d) { return topicOf(d.t) === t; }); }) : [];
    var html = '';
    if (featured) {
      var rest = items.slice(1, 5);
      html += '<div class="latest"><div class="latest-body"><span class="tag">Latest</span><h2>' + esc(featured.t) + '</h2><p>' + esc(metaLine(featured)) + '</p><div class="btns"><a class="btn btn-green" href="' + docUrl(featured) + '">' + (featured.x ? 'Open the table' : 'Read it here') + ' <span class="ar">&rarr;</span></a></div></div>';
      if (rest.length) { html += '<div class="latest-side"><h4>Previous</h4>' + rest.map(function (d) { return '<a href="' + docUrl(d) + '">' + esc(d.t.replace(/^(Monthly report|Portfolio composition) /, '')) + '<span>' + (d.p ? d.p + ' p' : d.x ? 'Table' : '') + '</span></a>'; }).join('') + '</div>'; }
      html += '</div>';
    }
    if (items.length > 6) {
      html += '<div class="toolbar"><label class="field"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="sr">Filter documents</span><input type="search" placeholder="Filter by title, month or year" data-q></label>';
      if (topics.length) html += '<div class="years" role="group" aria-label="Topic"><button class="chip" aria-pressed="true" data-topic="all">All topics</button>' + topics.map(function (t) { return '<button class="chip" aria-pressed="false" data-topic="' + t + '">' + t + '</button>'; }).join('') + '</div>';
      html += '<span class="count" data-count-label></span></div>';
      if (years.length > 1) html += '<div class="years" role="group" aria-label="Year" style="margin:-12px 0 20px;overflow-x:auto;flex-wrap:nowrap;padding-bottom:4px"><button class="chip" aria-pressed="true" data-y="all">All years</button>' + years.map(function (y) { return '<button class="chip" aria-pressed="false" data-y="' + y + '">' + y + '</button>'; }).join('') + '</div>';
    }
    html += '<div data-rows></div><div class="more-wrap" data-more hidden><button class="btn btn-line">Show more <span class="ar">&darr;</span></button></div>';
    box.innerHTML = html;
    var rowsEl = $('[data-rows]', box), moreEl = $('[data-more]', box), countEl = $('[data-count-label]', box);
    function render() {
      var q = norm(state.q.trim()), terms = q ? q.split(/\s+/) : [];
      var list = items.filter(function (d) {
        if (state.y !== 'all' && String(d.y) !== state.y) return false;
        if (state.topic !== 'all' && topicOf(d.t) !== state.topic) return false;
        if (!terms.length) return true;
        var s = norm(d.t + ' ' + (d.sub || '') + ' ' + dateLabel(d));
        return terms.every(function (t) { return s.indexOf(t) > -1; });
      });
      if (countEl) countEl.textContent = list.length + (list.length === 1 ? ' document' : ' documents');
      var shown = list.slice(0, state.limit), groups = {}, order = [];
      shown.forEach(function (d) { var g = d.y || 'Undated'; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(d); });
      rowsEl.innerHTML = list.length ? order.map(function (g) {
        return '<div class="ygroup"><h3>' + g + '<span>' + groups[g].length + '</span></h3>' + groups[g].map(function (d) {
          return '<a class="drow" href="' + docUrl(d) + '"><div class="t"><b>' + esc(d.t) + '</b><span>' + esc(metaLine(d)) + '</span></div><div class="meta">' + formats(d) + '</div><span class="go"><span>' + (d.x ? 'Open' : d.audio ? 'Listen' : 'Read') + '</span> <i>&rarr;</i></span></a>';
        }).join('') + '</div>';
      }).join('') : '<p class="empty">No documents match this filter.</p>';
      moreEl.hidden = list.length <= state.limit;
    }
    var qi = $('[data-q]', box), qt;
    if (qi) qi.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { state.q = qi.value; state.limit = 40; render(); }, 120); });
    $$('[data-y]', box).forEach(function (b) { b.addEventListener('click', function () { state.y = b.getAttribute('data-y'); state.limit = 40; $$('[data-y]', box).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); render(); }); });
    $$('[data-topic]', box).forEach(function (b) { b.addEventListener('click', function () { state.topic = b.getAttribute('data-topic'); state.limit = 40; $$('[data-topic]', box).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); render(); }); });
    $('button', moreEl).addEventListener('click', function () { state.limit += 60; render(); });
    render();
  });

  /* latest-news widgets */
  $$('[data-latest]').forEach(function (box) {
    var secs = box.getAttribute('data-latest').split(','), n = +box.getAttribute('data-n') || 5;
    var items = DOCS.filter(function (d) { return secs.indexOf(d.s) > -1; }).sort(sortDocs).slice(0, n);
    box.innerHTML = items.map(function (d) {
      return '<a class="drow" href="' + docUrl(d) + '"><div class="t"><b>' + esc(d.t) + '</b><span>' + esc(dateLabel(d)) + '</span></div><div class="meta">' + formats(d) + '</div><span class="go"><span>Read</span> <i>&rarr;</i></span></a>';
    }).join('');
  });

  /* ---------- newsletter (front end only) ---------- */
  $$('form[data-newsletter]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var wrap = f.parentNode, ok = $('.ok', wrap), cb = $('input[type=checkbox]', wrap);
      if (cb && !cb.checked) { ok.textContent = 'Please tick the consent box to subscribe.'; ok.style.color = 'var(--neg)'; return; }
      ok.style.color = ''; ok.textContent = 'Thank you. You will receive the next monthly report by email.';
      var b = $('button', f); b.disabled = true; b.innerHTML = 'Subscribed';
    });
  });

  /* ---------- document viewer ---------- */
  var vroot = $('#viewer');
  if (vroot) initViewer();

  function initViewer() {
    var id = new URLSearchParams(location.search).get('id');
    var d = id && byId[id];
    if (!d) {
      $('#v-title').textContent = 'Document not found';
      $('#v-body').innerHTML = '<div class="notfound"><p class="lead" style="margin:0 auto">We could not find this document. It may have been renamed. Try the search, or browse the reports from the investors menu.</p><p style="margin-top:28px"><button class="btn btn-green open-search-inline">Search documents <span class="ar">&rarr;</span></button></p></div>';
      var b = $('.open-search-inline'); if (b) b.addEventListener('click', openSearch);
      return;
    }
    var sec = SECTIONS[d.s] || { name: 'Documents', page: 'index.html' };
    document.title = d.t + ' | Volta Finance Limited';
    $('#v-crumb').innerHTML = '<a href="index.html">Home</a><span aria-hidden="true">/</span><a href="' + sec.page + '">' + esc(sec.name) + '</a><span aria-hidden="true">/</span><span>' + esc(d.t) + '</span>';
    $('#v-tag').textContent = sec.name;
    $('#v-title').textContent = d.t;
    var meta = [];
    if (dateLabel(d)) meta.push('<span>' + esc(d.pub ? 'Published ' + d.pub : dateLabel(d)) + '</span>');
    if (d.p) meta.push('<span>' + d.p + (d.p === 1 ? ' page' : ' pages') + '</span>');
    if (d.sub) meta.push('<span>' + esc(d.sub) + '</span>');
    $('#v-meta').innerHTML = formats(d) + meta.join('<span aria-hidden="true">/</span>');

    var siblings = DOCS.filter(function (x) { return x.s === d.s; }).sort(sortDocs), i = siblings.indexOf(d);
    var nav = '';
    if (siblings[i + 1]) nav += '<a href="' + docUrl(siblings[i + 1]) + '"><small>&larr; Older</small><b>' + esc(siblings[i + 1].t) + '</b></a>'; else nav += '<span></span>';
    if (siblings[i - 1]) nav += '<a class="nx" href="' + docUrl(siblings[i - 1]) + '"><small>Newer &rarr;</small><b>' + esc(siblings[i - 1].t) + '</b></a>';
    $('#v-nav').innerHTML = nav;

    var body = $('#v-body'), tabs = $('#v-tabs');
    if (d.audio) {
      body.innerHTML = '<div class="aud"><span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg></span><div><b>' + esc(d.t) + '</b><span>Recording of the conference call</span><audio controls preload="metadata" src="' + d.audio + '"></audio></div></div>';
      return;
    }
    var views = [];
    if (d.x) views.push(['table', 'Table']);
    if (d.pdf) views.push(['pdf', d.x ? 'Original PDF' : 'Document']);
    if (views.length > 1) {
      tabs.innerHTML = '<div class="vtabs" role="tablist">' + views.map(function (v, k) { return '<button role="tab" aria-selected="' + (k === 0) + '" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div>';
      $$('[data-v]', tabs).forEach(function (b) { b.addEventListener('click', function () { $$('[data-v]', tabs).forEach(function (x) { x.setAttribute('aria-selected', x === b); }); show(b.getAttribute('data-v')); }); });
    }
    var shown = {};
    function show(v) {
      $$('[data-pane]', body).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== v; });
      if (!shown[v]) { shown[v] = true; v === 'table' ? loadTable(d, $('[data-pane=table]', body)) : loadPdf(d, $('[data-pane=pdf]', body)); }
    }
    body.innerHTML = (d.x ? '<div data-pane="table" class="xl"></div>' : '') + (d.pdf ? '<div data-pane="pdf"></div>' : '');
    show(views[0][0]);
  }

  function loadTable(d, pane) {
    pane.innerHTML = '<div class="vload" style="position:relative;min-height:240px;border-radius:16px"><div><div class="spin"></div>Loading the table</div></div>';
    var s = document.createElement('script');
    s.src = d.x;
    s.onload = function () { var data = (window.VOLTA_XLSX || {})[d.id]; data ? renderTable(data, pane) : (pane.innerHTML = '<p class="empty">The table could not be loaded.</p>'); };
    s.onerror = function () { pane.innerHTML = '<p class="empty">The table could not be loaded.</p>'; };
    document.body.appendChild(s);
  }
  function renderTable(data, pane) {
    var cur = 0, sortCol = -1, sortDir = 1, q = '';
    pane.innerHTML = '<div class="toolbar" style="margin-bottom:14px"><div class="xl-sheets" style="margin:0"></div><label class="field" style="margin-left:auto"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="sr">Filter rows</span><input type="search" placeholder="Filter rows, for example an issuer or ISIN"></label></div><p class="xl-cap"></p><div class="tbox"><div class="tscroll"></div></div>';
    var sheetsEl = $('.xl-sheets', pane), cap = $('.xl-cap', pane), scroll = $('.tscroll', pane), input = $('input', pane);
    sheetsEl.innerHTML = data.sheets.map(function (s, i) { return '<button class="chip" aria-pressed="' + (i === 0) + '" data-i="' + i + '">' + esc(s.name) + '</button>'; }).join('');
    $$('[data-i]', sheetsEl).forEach(function (b) { b.addEventListener('click', function () { cur = +b.getAttribute('data-i'); sortCol = -1; $$('[data-i]', sheetsEl).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); draw(); }); });
    input.addEventListener('input', function () { q = norm(input.value.trim()); draw(); });
    function numv(s) { var n = parseFloat(String(s).replace(/[,%\s]/g, '')); return isNaN(n) ? -Infinity : n; }
    function draw() {
      var sh = data.sheets[cur], hj = JSON.stringify(sh.header);
      cap.textContent = sh.title.join('  /  ');
      var rows = sh.rows.map(function (r) { return { r: r, div: JSON.stringify(r) === hj }; });
      if (q) rows = rows.filter(function (x) { return x.div || norm(x.r.join(' ')).indexOf(q) > -1; });
      if (sortCol > -1) {
        rows = rows.filter(function (x) { return !x.div; });
        rows.sort(function (a, b) { var A = a.r[sortCol], B = b.r[sortCol]; return (sh.num[sortCol] ? numv(A) - numv(B) : String(A).localeCompare(String(B))) * sortDir; });
      }
      var h = '<table><thead><tr>' + sh.header.map(function (c, j) { return '<th class="' + (sh.num[j] ? 'r' : '') + '" data-c="' + j + '" scope="col">' + esc(c || '') + (sortCol === j ? '<span class="s">' + (sortDir > 0 ? '&uarr;' : '&darr;') + '</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
      h += rows.map(function (x) {
        if (x.div) return '<tr class="div">' + x.r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
        return '<tr>' + x.r.map(function (c, j) { return '<td class="' + (sh.num[j] ? 'r' : '') + '">' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('');
      h += '</tbody></table>';
      if (!rows.length) h += '<p class="empty">No rows match.</p>';
      scroll.innerHTML = h;
      $$('th', scroll).forEach(function (th) { th.addEventListener('click', function () { var c = +th.getAttribute('data-c'); sortDir = sortCol === c ? -sortDir : (sh.num[c] ? -1 : 1); sortCol = c; draw(); }); });
    }
    draw();
  }

  function loadPdf(d, pane) {
    var local = location.protocol === 'file:' || !window.pdfjsLib || !window.pdfjsViewer;
    var bar = '<div class="vbar" role="toolbar" aria-label="Document controls">' +
      '<div class="grp"><button class="vbtn" data-act="prev" aria-label="Previous page"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button><span class="vpage"><input type="number" min="1" value="1" aria-label="Page number"> of <span data-total>' + (d.p || '') + '</span></span><button class="vbtn" data-act="next" aria-label="Next page"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg></button></div>' +
      '<span class="sep"></span><div class="grp"><button class="vbtn" data-act="out" aria-label="Zoom out">&minus;</button><button class="vbtn" data-act="fit" aria-label="Fit to width" style="font-size:13px">Fit</button><button class="vbtn" data-act="in" aria-label="Zoom in">+</button></div>' +
      '<label class="vfind"><span class="sr">Search in this document</span><input type="search" placeholder="Search in this document"><span class="res"></span><button class="vbtn" data-act="fnext" aria-label="Next match" style="min-width:30px;height:30px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></label>' +
      '<button class="vbtn" data-act="full" aria-label="Full screen"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg></button></div>';
    if (local) {
      pane.innerHTML = '<div class="vstage"><iframe title="' + esc(d.t) + '" src="' + d.pdf + '#view=FitH"></iframe></div>';
      return;
    }
    pane.innerHTML = bar + '<div class="vstage"><div class="vload"><div style="text-align:center"><div class="spin"></div>Opening ' + (d.p ? d.p + (d.p === 1 ? ' page' : ' pages') : 'the document') + '<div class="vprog"><i></i></div></div></div><div id="viewerContainer" tabindex="0"><div class="pdfViewer"></div></div></div>';
    var stage = $('.vstage', pane), container = $('#viewerContainer', pane), loadEl = $('.vload', pane), prog = $('.vprog i', pane);
    var pageIn = $('.vpage input', pane), total = $('[data-total]', pane), res = $('.vfind .res', pane), findIn = $('.vfind input', pane);
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js';
      var eventBus = new pdfjsViewer.EventBus();
      var linkService = new pdfjsViewer.PDFLinkService({ eventBus: eventBus, externalLinkTarget: 2 });
      var findController = new pdfjsViewer.PDFFindController({ eventBus: eventBus, linkService: linkService });
      var viewer = new pdfjsViewer.PDFViewer({ container: container, eventBus: eventBus, linkService: linkService, findController: findController, removePageBorders: true });
      linkService.setViewer(viewer);
      eventBus.on('pagesinit', function () { viewer.currentScaleValue = 'page-width'; loadEl.hidden = true; });
      eventBus.on('pagechanging', function (e) { pageIn.value = e.pageNumber; $('[data-act=prev]', pane).disabled = e.pageNumber <= 1; $('[data-act=next]', pane).disabled = e.pageNumber >= viewer.pagesCount; });
      var hasText = null, lastCount = null;
      function showRes(m) {
        if (m) lastCount = m;
        m = lastCount || { total: 0, current: 0 };
        var scan = !m.total && !!findIn.value && hasText === false;
        res.textContent = m.total ? (m.current + ' of ' + m.total) : (findIn.value ? (scan ? 'This document is a scanned image, so search is not available' : 'None') : '');
        res.classList.toggle('scan', scan); res.parentNode.classList.toggle('scan', scan);
      }
      eventBus.on('updatefindmatchescount', function (e) { showRes(e.matchesCount); });
      eventBus.on('updatefindcontrolstate', function (e) { if (e.matchesCount) showRes(e.matchesCount); });
      var task = pdfjsLib.getDocument({ url: d.pdf, cMapUrl: 'assets/vendor/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: 'assets/vendor/pdfjs/standard_fonts/' });
      task.onProgress = function (p) { if (p.total) prog.style.width = Math.round(p.loaded / p.total * 100) + '%'; };
      task.promise.then(function (doc) {
        viewer.setDocument(doc); linkService.setDocument(doc, null);
        total.textContent = doc.numPages; pageIn.max = doc.numPages;
        /* does any page carry a text layer? stop at the first one that does */
        (function check(i) {
          if (i > doc.numPages) { hasText = false; showRes(); return; }
          doc.getPage(i).then(function (pg) { return pg.getTextContent(); }).then(function (c) {
            if (c.items.some(function (it) { return /\S/.test(it.str); })) hasText = true; else check(i + 1);
          }).catch(function () { hasText = null; });
        })(1);
      }).catch(function () { fallback(); });
    } catch (e) { fallback(); return; }
    function fallback() { stage.innerHTML = '<iframe title="' + esc(d.t) + '" src="' + d.pdf + '#view=FitH"></iframe>'; $('.vbar', pane).style.display = 'none'; }
    var findTimer;
    function find(again) {
      eventBus.dispatch('find', { source: null, type: again ? 'again' : '', query: findIn.value, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: false, phraseSearch: true, matchDiacritics: false });
    }
    findIn.addEventListener('input', function () { clearTimeout(findTimer); findTimer = setTimeout(function () { find(false); }, 220); });
    findIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); find(true); } });
    pageIn.addEventListener('change', function () { var n = Math.max(1, Math.min(viewer.pagesCount, +pageIn.value || 1)); viewer.currentPageNumber = n; });
    $$('[data-act]', pane).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var a = b.getAttribute('data-act');
        if (a === 'prev' && viewer.currentPageNumber > 1) viewer.currentPageNumber--;
        if (a === 'next' && viewer.currentPageNumber < viewer.pagesCount) viewer.currentPageNumber++;
        if (a === 'in') viewer.currentScale = Math.min(4, viewer.currentScale * 1.2);
        if (a === 'out') viewer.currentScale = Math.max(0.3, viewer.currentScale / 1.2);
        if (a === 'fit') viewer.currentScaleValue = 'page-width';
        if (a === 'fnext') find(true);
        if (a === 'full') { var el = stage; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen(); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); }
      });
    });
    addEventListener('resize', function () { if (viewer && viewer.currentScaleValue === 'page-width') viewer.currentScaleValue = 'page-width'; });
  }
})();
