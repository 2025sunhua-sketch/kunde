/* KUNDE ELECTRIC — progressive enhancement layer
   No framework, no dependencies, no network calls except the lazy search index.
   Every feature degrades to usable HTML when JS is unavailable. */
(() => {
  'use strict';
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- toast */
  let toastTimer;
  function toast(msg) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast';
      el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------------------------------------------------------------- theme */
  const themeBtn = $('#theme-toggle');
  function syncThemeLabel() {
    if (!themeBtn) return;
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    themeBtn.setAttribute('title', dark ? 'Light theme' : 'Dark theme');
    const sun = themeBtn.querySelector('.i-sun'), moon = themeBtn.querySelector('.i-moon');
    if (sun && moon) { sun.hidden = !dark; moon.hidden = dark; }
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  themeBtn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('kunde-theme', next); } catch (_) {}
    syncThemeLabel();
    toast(next === 'dark' ? 'Dark theme on' : 'Light theme on');
  });
  syncThemeLabel();

  /* ------------------------------------------------------- mobile drawer */
  const drawer = $('#drawer');
  const backdrop = $('#drawer-backdrop');
  const burger = $('#menu-toggle');
  function setDrawer(open) {
    if (!drawer || !backdrop) return;
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    document.body.classList.toggle('no-scroll', open);
    burger?.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    drawer.inert = !open;   // 离屏抽屉不进入 Tab 顺序
    if (open) { $('#drawer-close')?.focus(); }
    else { burger?.focus(); }
  }
  burger?.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
  $('#drawer-close')?.addEventListener('click', () => setDrawer(false));
  backdrop?.addEventListener('click', () => setDrawer(false));
  $$('#drawer a').forEach(a => a.addEventListener('click', () => setDrawer(false)));

  /* ------------------------------------------------------------ mega menu */
  // 交互契约：hover 或点击 Products 都会展开；鼠标向下移动绝不关闭菜单。
  // 只有「点外部」「点分类链接」「再次点按钮」「Esc」才收起。
  const megaBtn = $('#mega-toggle');
  const mega = $('#mega');
  const megaWrap = megaBtn?.parentElement;
  function setMega(open) {
    if (!mega || !megaBtn) return;
    mega.hidden = !open;
    megaBtn.setAttribute('aria-expanded', String(open));
  }
  const canHover = () => matchMedia('(hover: hover) and (min-width: 961px)').matches;
  megaBtn?.addEventListener('click', e => {
    e.stopPropagation();
    setMega(mega.hidden);
  });
  megaWrap?.addEventListener('mouseenter', () => { if (canHover()) setMega(true); });
  // 刻意不监听 mouseleave：鼠标下移 / 经过滚动条都不应让菜单消失。
  mega?.addEventListener('click', e => { if (e.target.closest('a')) setMega(false); });
  document.addEventListener('click', e => {
    if (mega && !mega.hidden && !e.target.closest('.mega-wrap')) setMega(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mega && !mega.hidden) { setMega(false); megaBtn?.focus(); }
  });

  /* ---------------------------------------------------------------- search */
  const overlay = $('#search-overlay');
  const input = $('#search-input');
  const results = $('#search-results');
  const searchFoot = $('#search-foot');
  let index = null, loading = false, activeIdx = -1;

  async function loadIndex() {
    if (index) { render(input ? input.value : ''); return; }
    if (loading) return;
    loading = true;
    if (searchFoot) searchFoot.textContent = 'Loading catalogue index…';
    try {
      const res = await fetch('assets/search-index.json', { credentials: 'same-origin' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      index = await res.json();
      if (searchFoot) searchFoot.textContent =
        index.length.toLocaleString('en-US') + ' products indexed · type to filter · ↑↓ to navigate · Esc to close';
      render(input ? input.value : '');
    } catch (err) {
      if (searchFoot) searchFoot.textContent = 'Search index unavailable — use the product catalogue instead.';
    } finally { loading = false; }
  }
  function render(q) {
    if (!results || !index) return;
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let hits = index;
    if (terms.length) {
      hits = index.filter(p => terms.every(t => p.k.includes(t)));
    }
    const top = hits.slice(0, 40);
    activeIdx = -1;
    if (!top.length) {
      results.innerHTML = '<div class="search-empty">No matching products. Try a shorter model or a material keyword.</div>';
      return;
    }
    results.innerHTML = top.map((p, i) =>
      `<a href="${p.u}" data-i="${i}">` +
      `<img src="${p.t}" alt="" width="46" height="46" loading="lazy" decoding="async">` +
      `<span><span class="t">${escapeHtml(p.n)}</span><br><span class="s">ID ${p.i}${p.c ? ' · ' + escapeHtml(p.c) : ''}</span></span></a>`
    ).join('');
    if (terms.length && searchFoot) searchFoot.textContent =
      `${hits.length.toLocaleString('en-US')} result${hits.length === 1 ? '' : 's'}${hits.length > 40 ? ' · showing first 40' : ''}`;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function openSearch(initialQuery = '') {
    if (!overlay) return;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    setMega(false); setDrawer(false);
    if (input) {
      if (initialQuery) input.value = initialQuery;
      input.focus();
    }
    loadIndex();
  }
  function closeSearch() {
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    if (!drawer?.classList.contains('open')) document.body.classList.remove('no-scroll');
  }
  $$('[data-open-search]').forEach(b => b.addEventListener('click', () => openSearch(b.dataset.searchQ || '')));
  $('#hero-search-form')?.addEventListener('submit', e => {
    e.preventDefault();
    openSearch($('#hero-search-input')?.value.trim() || '');
  });
  $$('.sidebar-toggle').forEach(btn => btn.addEventListener('click', () => {
    const sb = btn.closest('.sidebar');
    if (!sb) return;
    const open = sb.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
  }));
  $('#search-close')?.addEventListener('click', closeSearch);
  overlay?.addEventListener('click', e => { if (e.target === overlay) closeSearch(); });
  input?.addEventListener('input', () => render(input.value));
  input?.addEventListener('keydown', e => {
    const links = $$('#search-results a');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!links.length) return;
      activeIdx = (activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((a, i) => a.toggleAttribute('data-active', i === activeIdx));
      links[activeIdx].focus();
    } else if (e.key === 'Enter' && activeIdx >= 0 && links[activeIdx]) {
      e.preventDefault(); links[activeIdx].click();
    }
  });

  /* ------------------------------------------------------------- shortcuts */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSearch(); setMega(false); setDrawer(false); }
    if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName || '')
        && !overlay?.classList.contains('open')) { e.preventDefault(); openSearch(); }
  });

  /* --------------------------------------------------------------- gallery */
  const mainImg = $('#gallery-main-img');
  const galleryData = (() => {
    try { return JSON.parse($('#gallery-data')?.textContent || '[]'); } catch (_) { return []; }
  })();
  $$('.thumbs button').forEach((btn, i) => {
    btn.addEventListener('click', () => {
      if (!mainImg) return;
      mainImg.src = btn.dataset.src;
      mainImg.alt = btn.dataset.alt || mainImg.alt;
      $$('.thumbs button').forEach(b => b.setAttribute('aria-current', 'false'));
      btn.setAttribute('aria-current', 'true');
      mainImg.dataset.current = String(i);
    });
  });

  const lightbox = $('#lightbox');
  const lbImg = $('#lightbox-img');
  const lbCount = $('#lightbox-count');
  let lbIdx = 0;
  function showLb(i) {
    if (!lightbox || !galleryData.length) return;
    lbIdx = (i + galleryData.length) % galleryData.length;
    if (lbImg) { lbImg.src = galleryData[lbIdx].src; lbImg.alt = galleryData[lbIdx].alt; }
    if (lbCount) lbCount.textContent = `${lbIdx + 1} / ${galleryData.length}`;
  }
  $$('[data-open-lightbox]').forEach(b => b.addEventListener('click', () => {
    if (!lightbox) return;
    showLb(Number(mainImg?.dataset.current || b.dataset.i || 0));
    if (typeof lightbox.showModal === 'function') lightbox.showModal();
    else location.href = galleryData[lbIdx].src;
  }));
  $('#lightbox-close')?.addEventListener('click', () => lightbox?.close());
  $('#lightbox-prev')?.addEventListener('click', () => showLb(lbIdx - 1));
  $('#lightbox-next')?.addEventListener('click', () => showLb(lbIdx + 1));
  lightbox?.addEventListener('click', e => { if (e.target === lightbox) lightbox.close(); });
  lightbox?.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') showLb(lbIdx - 1);
    if (e.key === 'ArrowRight') showLb(lbIdx + 1);
  });

  /* ------------------------------------------- prefill enquiry & ?q= search */
  const qs = new URLSearchParams(location.search);
  const prefill = qs.get('product');
  if (prefill && $('#f-product')) $('#f-product').value = prefill;
  const initialQ = qs.get('q');
  if (initialQ) openSearch(initialQ);

  /* -------------------------------------------------- GTM / GA4 lead helper */
  function trackLead(channel, count = 1) {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'generate_lead', lead_channel: channel, item_count: count });
    } catch (_) {}
  }
  $$('[data-lead-channel]').forEach(el => {
    el.addEventListener('click', () => trackLead(el.dataset.leadChannel || 'outbound', 1));
  });

  /* ----------------------------------------------------- BOM Quote List */
  const BOM_KEY = 'kunde-bom';
  const bomFab = $('#bom-fab');
  const bomCountEl = $('#bom-count');
  const bomDialog = $('#bom-dialog');
  const bomItemsEl = $('#bom-items');

  function loadBom() {
    try {
      const arr = JSON.parse(localStorage.getItem(BOM_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function saveBom(list) {
    try { localStorage.setItem(BOM_KEY, JSON.stringify(list)); } catch (_) {}
    syncBomUi(list);
  }
  function formatBomText(list) {
    return list.map((x, idx) =>
      `${idx + 1}. ${x.mpn || x.pid} (ID ${x.pid}) — ${x.title} — Qty: ${x.qty || 'TBD'}`
    ).join('\n');
  }
  function syncBomUi(list = loadBom()) {
    if (bomCountEl) bomCountEl.textContent = String(list.length);
    if (bomFab) bomFab.classList.toggle('has-items', list.length > 0);
    if (!bomItemsEl) return;
    if (!list.length) {
      bomItemsEl.innerHTML = '<div class="bom-empty">Your BOM List is empty. Click <strong>Add to BOM</strong> on any product page or paste SKU lines below.</div>';
      return;
    }
    bomItemsEl.innerHTML = list.map((x, i) =>
      `<div class="bom-row" data-idx="${i}">` +
      `<div class="bom-meta"><strong>${escapeHtml(x.mpn || x.pid)}</strong><span>ID ${escapeHtml(x.pid)} · ${escapeHtml(x.title)}</span></div>` +
      `<div class="bom-ctrl"><input type="text" value="${escapeHtml(x.qty || '100')}" aria-label="Quantity" data-bom-qty="${i}">` +
      `<button class="icon-btn" type="button" data-bom-del="${i}" aria-label="Remove item">✕</button></div></div>`
    ).join('');
  }
  function addToBom(item) {
    const list = loadBom();
    const existing = list.find(x => x.pid === item.pid);
    if (existing) {
      toast('Already in BOM List: ' + (item.mpn || item.pid));
      syncBomUi(list);
      return;
    }
    list.push({
      pid: item.pid,
      mpn: item.mpn || item.pid,
      title: item.title || item.pid,
      cat: item.cat || '',
      qty: item.qty || '100',
    });
    saveBom(list);
    toast('Added to BOM List: ' + (item.mpn || item.pid));
  }
  $$('[data-bom-add]').forEach(btn => btn.addEventListener('click', () => {
    addToBom({
      pid: btn.dataset.pid || '',
      mpn: btn.dataset.mpn || '',
      title: btn.dataset.title || '',
      cat: btn.dataset.cat || '',
    });
  }));
  bomFab?.addEventListener('click', () => {
    syncBomUi();
    if (bomDialog && typeof bomDialog.showModal === 'function') bomDialog.showModal();
  });
  $$('[data-open-bom]').forEach(btn => btn.addEventListener('click', () => {
    syncBomUi();
    if (bomDialog && typeof bomDialog.showModal === 'function') bomDialog.showModal();
  }));
  $('#bom-close')?.addEventListener('click', () => bomDialog?.close());
  bomDialog?.addEventListener('click', e => { if (e.target === bomDialog) bomDialog.close(); });
  bomItemsEl?.addEventListener('input', e => {
    const inp = e.target.closest('[data-bom-qty]');
    if (!inp) return;
    const list = loadBom();
    const idx = Number(inp.dataset.bomQty);
    if (list[idx]) {
      list[idx].qty = inp.value;
      try { localStorage.setItem(BOM_KEY, JSON.stringify(list)); } catch (_) {}
    }
  });
  bomItemsEl?.addEventListener('click', e => {
    const del = e.target.closest('[data-bom-del]');
    if (!del) return;
    const list = loadBom();
    list.splice(Number(del.dataset.bomDel), 1);
    saveBom(list);
  });
  $('#bom-paste-add')?.addEventListener('click', () => {
    const ta = $('#bom-paste');
    const raw = (ta?.value || '').trim();
    if (!raw) return;
    const list = loadBom();
    let added = 0;
    raw.split(/\r?\n/).forEach(line => {
      const clean = line.trim();
      if (!clean) return;
      const parts = clean.split(/[,;\t]+/).map(s => s.trim()).filter(Boolean);
      const ref = parts[0];
      const qty = parts[1] || '100';
      if (!list.some(x => x.pid === ref || x.mpn === ref)) {
        list.push({ pid: ref, mpn: ref, title: 'Pasted BOM item', cat: '', qty });
        added++;
      }
    });
    if (ta) ta.value = '';
    saveBom(list);
    toast(added ? `Added ${added} BOM line${added === 1 ? '' : 's'}` : 'No new BOM lines added');
  });
  $('#bom-clear')?.addEventListener('click', () => { saveBom([]); toast('BOM List cleared'); });
  $('#bom-copy')?.addEventListener('click', async () => {
    const list = loadBom();
    if (!list.length) { toast('BOM List is empty'); return; }
    const txt = formatBomText(list);
    try { await navigator.clipboard.writeText(txt); toast('BOM List copied'); }
    catch (_) { toast('Copy failed — use Contact Form'); }
  });
  $('#bom-csv')?.addEventListener('click', () => {
    const list = loadBom();
    if (!list.length) { toast('BOM List is empty'); return; }
    const csvCell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [
      ['Product ID', 'Model / Series', 'Title', 'Category', 'Quantity'],
      ...list.map(x => [x.pid, x.mpn, x.title, x.cat, x.qty]),
    ];
    const blob = new Blob([rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kunde-bom-rfq.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
    toast('BOM CSV exported');
  });
  $('#bom-share')?.addEventListener('click', async () => {
    const list = loadBom();
    if (!list.length) { toast('BOM List is empty'); return; }
    const slim = list.map(x => [x.pid, x.mpn, x.title, x.cat, x.qty]);
    const enc = btoa(unescape(encodeURIComponent(JSON.stringify(slim))));
    const url = location.origin + '/contact.html?bom_data=' + encodeURIComponent(enc);
    try { await navigator.clipboard.writeText(url); toast('Shareable BOM link copied'); }
    catch (_) { toast('Copy failed — please bookmark this page'); }
  });
  $('#bom-print')?.addEventListener('click', () => {
    const list = loadBom();
    if (!list.length) { toast('BOM List is empty'); return; }
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { toast('Allow pop-ups to print RFQ'); return; }
    const trs = list.map((x, i) =>
      `<tr><td>${i + 1}</td><td>${escapeHtml(x.pid)}</td><td>${escapeHtml(x.mpn)}</td><td>${escapeHtml(x.title)}</td><td>${escapeHtml(x.qty)}</td></tr>`
    ).join('');
    w.document.write(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>KUNDE ELECTRIC — BOM RFQ</title>` +
      `<style>body{font:14px/1.5 system-ui,sans-serif;padding:28px;color:#111}h1{margin:0 0 6px;font-size:20px}` +
      `.meta{color:#555;font-size:12px;margin-bottom:18px}table{width:100%;border-collapse:collapse;margin-top:12px}` +
      `th,td{border:1px solid #ccc;padding:8px;text-align:left;font-size:13px}th{background:#f3f4f6}` +
      `</style></head><body><h1>Yiwu Kunde Electric Co., Ltd. (KUNDE ELECTRIC) — BOM RFQ</h1>` +
      `<div class="meta">A0-033~035, Binwang Market, Yiwu, Zhejiang, China · sales@kdelec.com · +86-13566954989 · https://kdelec.com</div>` +
      `<table><thead><tr><th>#</th><th>Product ID</th><th>Model / Series</th><th>Description</th><th>Qty</th></tr></thead><tbody>${trs}</tbody></table>` +
      `<script>window.onload=()=>window.print();</script></body></html>`
    );
    w.document.close();
  });
  $$('[data-print-datasheet]').forEach(btn => btn.addEventListener('click', () => window.print()));
  if (qs.get('bom_data')) {
    try {
      const parsed = JSON.parse(decodeURIComponent(escape(atob(qs.get('bom_data')))));
      if (Array.isArray(parsed) && parsed.length) {
        const list = loadBom();
        let added = 0;
        parsed.forEach(row => {
          if (!Array.isArray(row) || !row[0]) return;
          const pid = String(row[0]);
          if (!list.some(x => x.pid === pid)) {
            list.push({ pid, mpn: String(row[1] || pid), title: String(row[2] || pid), cat: String(row[3] || ''), qty: String(row[4] || '100') });
            added++;
          }
        });
        saveBom(list);
        if (added) toast(`Imported ${added} shared BOM item${added === 1 ? '' : 's'}`);
      }
    } catch (_) {}
  }
  $('#bom-to-email')?.addEventListener('click', () => {
    const list = loadBom();
    if (!list.length) { toast('Add at least 1 item to your BOM List'); return; }
    trackLead('bom_email', list.length);
    const subj = `[BOM Quote Request] ${list.length} item${list.length === 1 ? '' : 's'}`;
    const body = 'Hello KUNDE ELECTRIC,\n\nPlease quote and share datasheets for this BOM:\n\n' + formatBomText(list) + '\n\nDestination port/country:\n';
    window.location.href = 'mailto:sales@kdelec.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  });
  $('#bom-to-wa')?.addEventListener('click', () => {
    const list = loadBom();
    if (!list.length) { toast('Add at least 1 item to your BOM List'); return; }
    trackLead('bom_whatsapp', list.length);
    const msg = 'Hello KUNDE ELECTRIC, please quote this BOM:\n' + formatBomText(list);
    window.open('https://wa.me/8613566954989?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });
  if (qs.get('bom') === '1' && $('#f-message')) {
    const list = loadBom();
    if (list.length) {
      if ($('#f-product') && !$('#f-product').value) {
        $('#f-product').value = `BOM List (${list.length} item${list.length === 1 ? '' : 's'})`;
      }
      $('#f-message').value = 'Please share datasheets and written quotation for:\n' + formatBomText(list) + '\n\nDestination port/country: ';
    }
  }
  syncBomUi();

  /* ------------------------------------------------------------ copy email */
  $$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    const value = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      toast('Copied: ' + value);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Copied: ' + value); }
      catch (_) { toast('Please copy manually: ' + value); }
      ta.remove();
    }
  }));

  /* ---------------------------------------------------------- inquiry form */
  const form = $('#inquiry-form');
  form?.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const subject = `[Website enquiry] ${fd.get('product') || 'General enquiry'}`;
    const lines = [
      `Name:    ${fd.get('name') || ''}`,
      `Company: ${fd.get('company') || ''}`,
      `Email:   ${fd.get('email') || ''}`,
      `Phone:   ${fd.get('phone') || ''}`,
      `Product / ID: ${fd.get('product') || ''}`,
      `Quantity: ${fd.get('quantity') || ''}`,
      '', 'Message:', String(fd.get('message') || '')
    ];
    const body = lines.join('\n');
    const mailto = 'mailto:sales@kdelec.com?subject=' + encodeURIComponent(subject) +
                   '&body=' + encodeURIComponent(body);
    trackLead('rfq_form', 1);
    // 无后端的静态站：生成邮件草稿，用户确认后由本机邮件客户端发送。
    window.location.href = mailto;
    toast('Your email draft is ready — send it from your mail app.');
  });

  /* ----------------------------------------------------------- back to top */
  const toTop = $('.to-top');
  toTop?.addEventListener('click', () => window.scrollTo({ top: 0,
    behavior: reduceMotion ? 'auto' : 'smooth' }));
  const onScroll = () => toTop?.classList.toggle('show', window.scrollY > 700);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------------------------------------------- /tools sizing calculators */
  const toolAwg = $('#tool-awg');
  if (toolAwg) {
    const AWG_MM2 = {
      '22 AWG': 0.326, '20 AWG': 0.518, '18 AWG': 0.823, '16 AWG': 1.31,
      '14 AWG': 2.08, '12 AWG': 3.31, '10 AWG': 5.26, '8 AWG': 8.37,
      '6 AWG': 13.3, '4 AWG': 21.2, '2 AWG': 33.6, '1 AWG': 42.4,
      '1/0 AWG': 53.5, '2/0 AWG': 67.4, '3/0 AWG': 85.0, '4/0 AWG': 107.2,
    };
    const METRIC_STEPS = [0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630];
    const awgSel = $('#awg-select');
    const mm2Inp = $('#mm2-input');
    const metalSel = $('#awg-metal');
    const typeSel = $('#awg-type');
    const resSize = $('#awg-res-size');
    const resFam = $('#awg-res-family');
    const resSku = $('#awg-res-sku');
    const resNote = $('#awg-res-note');
    const resLink = $('#awg-res-link');
    const bomBtn = $('#tool-awg-bom');
    let curAwgSku = { pid: '931280395', mpn: 'DT', title: 'DT Copper lugs', cat: 'Copper Lugs' };

    const pickMetric = area => {
      for (const s of METRIC_STEPS) { if (s >= area * 0.96) return s; }
      return 630;
    };
    const updateAwg = () => {
      const raw = parseFloat(mm2Inp?.value || '25');
      const area = Number.isFinite(raw) && raw > 0 ? raw : 25;
      const metric = pickMetric(area);
      const metal = metalSel?.value || 'cu-cu';
      const role = typeSel?.value || 'lug';
      let fam = 'Copper Lugs (DT / DTC / SC)';
      let href = 'category-copper-terminal.html';
      let note = 'Verify stud bolt diameter (M6-M16) and barrel wall style on the written datasheet.';

      if (role === 'block') {
        fam = 'Terminal Blocks (KD Series)';
        href = 'category-terminal-block.html';
        curAwgSku = { pid: '933783903', mpn: 'KD001', title: 'KD001 Terminal Blocks', cat: 'Terminal Blocks' };
        note = 'Confirm pole count, mounting style, and current bridge requirements in writing.';
      } else if (role === 'panel' || (metric <= 6 && metal === 'cu-cu')) {
        fam = 'Insulated Ring & Spade Terminals (RV / SV)';
        href = 'category-insulated-terminal.html';
        curAwgSku = { pid: '945329903', mpn: 'RV', title: 'RV Vinyl-insulated Ring Terminals', cat: 'Insulated Terminals' };
        note = 'Standard sleeves follow 0.5-1.5 mm² (Red), 1.5-2.5 mm² (Blue), and 4-6 mm² (Yellow).';
      } else if (metal === 'al-cu') {
        fam = 'Bimetal Lugs (DTL Series)';
        href = 'category-copper-and-aluminum-terminal.html';
        curAwgSku = metric >= 50
          ? { pid: '931279834', mpn: 'DTL-2', title: 'DTL-2 Bimetal Lugs (Copper-Aluminum)', cat: 'Bimetal Lugs' }
          : { pid: '931279745', mpn: 'DTL-1', title: 'DTL-1 Bimetal Lugs (Copper-Aluminum)', cat: 'Bimetal Lugs' };
        note = 'Friction-welded Cu-Al barrel prevents galvanic oxidation between aluminum cable and copper busbars.';
      } else if (metal === 'al-al') {
        fam = 'Aluminum Lugs (DL / DLS Series)';
        href = 'category-aluminum-terminal.html';
        curAwgSku = { pid: '931281097', mpn: 'DL', title: 'DL Aluminum Lugs Cable Terminals', cat: 'Aluminum Lugs' };
        note = 'Use pure aluminum palm lugs only when busbar or terminal pad is also aluminum.';
      } else {
        curAwgSku = metric >= 185
          ? { pid: '931281281', mpn: 'DTC-200', title: 'DTC-200 Copper Cable Lugs', cat: 'Copper Lugs' }
          : { pid: '931280395', mpn: 'DT', title: 'DT Copper lugs', cat: 'Copper Lugs' };
      }

      if (resSize) resSize.textContent = `${metric} mm² (from ${area} mm²)`;
      if (resFam) resFam.textContent = fam;
      if (resSku) resSku.textContent = `${curAwgSku.title} (ID ${curAwgSku.pid})`;
      if (resNote) resNote.textContent = note;
      if (resLink) resLink.href = href;
    };

    awgSel?.addEventListener('change', () => {
      const val = AWG_MM2[awgSel.value];
      if (val && mm2Inp) mm2Inp.value = String(val);
      updateAwg();
    });
    mm2Inp?.addEventListener('input', () => {
      if (awgSel) awgSel.value = '';
      updateAwg();
    });
    metalSel?.addEventListener('change', updateAwg);
    typeSel?.addEventListener('change', updateAwg);
    bomBtn?.addEventListener('click', () => addToBom(curAwgSku));
    updateAwg();
  }

  const toolClamp = $('#tool-clamp');
  if (toolClamp) {
    const lineSel = $('#clamp-line');
    const roleSel = $('#clamp-role');
    const metalSel = $('#clamp-metal');
    const resFam = $('#clamp-res-family');
    const resSku = $('#clamp-res-sku');
    const resNote = $('#clamp-res-note');
    const resLink = $('#clamp-res-link');
    const bomBtn = $('#tool-clamp-bom');
    let curClampSku = { pid: '931285874', mpn: 'CPC-1', title: 'CPC-1 Insulation Piercing Clamp', cat: 'Insulated Piercing Clamps' };

    const updateClamp = () => {
      const line = lineSel?.value || 'abc';
      const role = roleSel?.value || 'tap';
      const metal = metalSel?.value || 'al-al';
      let fam = 'Insulated Piercing Clamps (CPC Series)';
      let href = 'category-insulated-piercing-clamp.html';
      let note = 'Confirm main and branch mm² wire ranges and bolt shear-head torque size on datasheet.';

      if (role === 'equip') {
        fam = 'Equipment Clamps (SL / SLG / ST Series)';
        href = 'category-equipment-cable-clamp.html';
        if (metal === 'cu-al') curClampSku = { pid: '931289315', mpn: 'SLG', title: 'SLG Copper Aluminum Transition Terminal Connectors', cat: 'Equipment Clamps' };
        else if (metal === 'cu-cu') curClampSku = { pid: '931289257', mpn: 'ST', title: 'ST Copper Terminal Connectors', cat: 'Equipment Clamps' };
        else curClampSku = { pid: '931289298', mpn: 'SL', title: 'SL Aluminum Terminal Connectors', cat: 'Equipment Clamps' };
        note = 'Specify transformer/arrester stud thread or palm hole pitch and conductor diameter.';
      } else if (role === 'susp') {
        fam = 'Suspension Clamps (95 Series)';
        href = 'category-suspension-clamp.html';
        curClampSku = { pid: '931289504', mpn: '95A', title: '95A Suspension Clamps', cat: 'Suspension Clamps' };
        note = 'Pair suspension cradles with pole brackets and stainless strapping for intermediate angles.';
      } else if (role === 'strain') {
        if (line === 'drop') {
          fam = 'Anchor Clamps (DN / NF Service Drop)';
          href = 'category-anchor-clamp.html';
          curClampSku = { pid: '984707111', mpn: 'DN1', title: 'DN1 Anchor Clamp', cat: 'Anchor Clamps' };
          note = 'Self-tightening wedge anchor clamp sized for insulated 2-core or 4-core service drops.';
        } else {
          fam = 'Strain Clamps (PA / CASU Dead-End)';
          href = 'category-strain-clamp.html';
          curClampSku = { pid: '933642095', mpn: 'PA2-35', title: 'PA2-35 Strain Clamps', cat: 'Strain Clamps' };
          note = 'Verify neutral messenger cross-section and required dead-end bail length.';
        }
      } else if (line === 'bare') {
        fam = 'Parallel Groove Clamps (APG / CAPG)';
        href = 'category-parallel-groove-clamp.html';
        if (metal === 'cu-al') {
          curClampSku = { pid: '931284915', mpn: 'CAPG-A', title: 'CAPG-A Copper Aluminum Parallel Groove Clamps', cat: 'Parallel Groove Clamps' };
          note = 'Bimetal CAPG inlay separates bare aluminum main conductor from copper tap wire.';
        } else {
          curClampSku = { pid: '931284878', mpn: 'APG-A', title: 'APG-A Parallel Groove Clamps', cat: 'Parallel Groove Clamps' };
          note = 'Confirm bare main and jumper diameter range (ACSR/AAC) for matching groove jaws.';
        }
      } else {
        curClampSku = line === 'drop'
          ? { pid: '931285869', mpn: 'CPB', title: 'CPB Insulation Piercing Clamp', cat: 'Insulated Piercing Clamps' }
          : { pid: '931285874', mpn: 'CPC-1', title: 'CPC-1 Insulation Piercing Clamp', cat: 'Insulated Piercing Clamps' };
      }

      if (resFam) resFam.textContent = fam;
      if (resSku) resSku.textContent = `${curClampSku.title} (ID ${curClampSku.pid})`;
      if (resNote) resNote.textContent = note;
      if (resLink) resLink.href = href;
    };

    lineSel?.addEventListener('change', updateClamp);
    roleSel?.addEventListener('change', updateClamp);
    metalSel?.addEventListener('change', updateClamp);
    bomBtn?.addEventListener('click', () => addToBom(curClampSku));
    updateClamp();
  }

  /* ------------------------------------------------------------ reveal */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach(el => io.observe(el));
  } else {
    $$('.reveal').forEach(el => el.classList.add('in'));
  }
})();
