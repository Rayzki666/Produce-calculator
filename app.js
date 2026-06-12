/* Produce Calc NZ — UI wiring. All math lives in calc.js (window.Calc). */
(() => {
  'use strict';

  const C = window.Calc;
  const LS_KEY = 'producecalc-v1';

  /* ---------- State & persistence ---------- */
  let S;
  try { S = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch { S = {}; }
  S.inputs = S.inputs || {};
  S.toggles = S.toggles || {};
  S.open = S.open || {};
  S.presets = S.presets || [];
  S.retailers = S.retailers || [
    { name: 'Costco', gp: 25 },
    { name: 'Foodstuffs NI', gp: 25 },
    { name: 'Woolworths', gp: 25 },
    { name: "Pak'nSave", gp: 25 },
    { name: 'New World', gp: 25 },
    { name: 'Independents', gp: 25 },
  ];
  S.retSel = S.retSel || S.retailers[0].name;

  let saveTimer;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* storage full/blocked */ }
    }, 200);
  };

  /* ---------- Helpers ---------- */
  const $ = (id) => document.getElementById(id);

  const num = (v) => {
    const n = parseFloat(String(v).replace(/[$,\s]/g, ''));
    return Number.isFinite(n) ? n : NaN;
  };
  const val = (id) => num($(id).value);
  const ok = Number.isFinite;

  const money = (n, dp = 2) => {
    if (!ok(n)) return '—';
    const s = Math.abs(n).toLocaleString('en-NZ', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return (n < 0 ? '-$' : '$') + s;
  };
  const numF = (n, dp = 0) => ok(n)
    ? n.toLocaleString('en-NZ', { minimumFractionDigits: 0, maximumFractionDigits: dp })
    : '—';
  const pct = (n, dp = 1) => ok(n) ? n.toFixed(dp) + '%' : '—';

  // Restore a persisted input value, wire live recalc
  const bind = (ids, fn) => {
    ids.forEach((id) => {
      const el = $(id);
      if (S.inputs[id] !== undefined) el.value = S.inputs[id];
      el.addEventListener('input', () => {
        S.inputs[id] = el.value;
        save();
        fn(id);
      });
    });
  };

  // Write a computed value back into an input (bidirectional calculators).
  // Accepts numbers (NaN clears the field) or pre-formatted strings.
  const setVal = (id, v) => {
    const text = (v === null || v === undefined || (typeof v === 'number' && !ok(v))) ? '' : String(v);
    $(id).value = text;
    S.inputs[id] = text;
    save();
  };
  const r2 = (n) => ok(n) ? (Math.round(n * 100) / 100).toFixed(2) : NaN;
  const r1 = (n) => ok(n) ? (Math.round(n * 10) / 10).toFixed(1) : NaN;

  const markDerived = (ids, derivedId) => {
    ids.forEach((id) => {
      const f = document.querySelector(`.field[data-for="${id}"]`);
      if (f) f.classList.toggle('derived', id === derivedId);
    });
  };

  // Segmented control: restore, persist, notify
  const setupSeg = (id, def, onChange) => {
    const seg = $(id);
    const apply = (v) => {
      [...seg.querySelectorAll('button')].forEach((b) => b.classList.toggle('active', b.dataset.val === v));
    };
    if (S.toggles[id] === undefined) S.toggles[id] = def;
    apply(S.toggles[id]);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-val]');
      if (!b) return;
      S.toggles[id] = b.dataset.val;
      save();
      apply(b.dataset.val);
      onChange(b.dataset.val);
    });
    return () => S.toggles[id];
  };

  // Copy-result registry: key -> () => string|null
  const summaries = {};

  /* ---------- Global UI: clear buttons, copy buttons, cards, tabs, theme ---------- */
  document.addEventListener('click', (e) => {
    const clr = e.target.closest('.clear');
    if (clr) {
      const input = clr.parentElement.querySelector('input');
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      return;
    }
    const cp = e.target.closest('.copy');
    if (cp) copyResult(cp);
  });

  const flash = (btn, text) => {
    const orig = 'Copy result';
    btn.textContent = text;
    setTimeout(() => { btn.textContent = orig; }, 1300);
  };

  const copyResult = async (btn) => {
    const fn = summaries[btn.dataset.copy];
    const text = fn && fn();
    if (!text) { flash(btn, 'Nothing to copy'); return; }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
    }
    flash(btn, 'Copied ✓');
  };

  // Collapsible cards remember open/closed
  document.querySelectorAll('details.card').forEach((d) => {
    if (S.open[d.id] !== undefined) d.open = S.open[d.id];
    d.addEventListener('toggle', () => { S.open[d.id] = d.open; save(); });
  });

  // Bottom tabs
  const TABS = ['pricing', 'convert', 'promo'];
  const showTab = (t) => {
    S.tab = t;
    save();
    TABS.forEach((x) => { $('tab-' + x).hidden = x !== t; });
    document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    window.scrollTo(0, 0);
  };
  document.querySelectorAll('.tabbar button').forEach((b) => {
    b.addEventListener('click', () => showTab(b.dataset.tab));
  });
  showTab(TABS.includes(S.tab) ? S.tab : 'pricing');

  // Theme: dark default
  const applyTheme = () => {
    const light = S.theme === 'light';
    document.documentElement.classList.toggle('light', light);
    $('themeBtn').textContent = light ? '☾' : '☀';
    document.getElementById('metaTheme').setAttribute('content', light ? '#f1f5f2' : '#0c1210');
  };
  $('themeBtn').addEventListener('click', () => {
    S.theme = S.theme === 'light' ? 'dark' : 'light';
    save();
    applyTheme();
  });
  applyTheme();

  /* ========== 1a. GP% Calculator (bidirectional) ========== */
  (() => {
    const IDS = { cost: 'gp-cost', sell: 'gp-sell', gp: 'gp-gp' };
    const KEYS = Object.keys(IDS);
    let order = Array.isArray(S.gpOrder) && S.gpOrder.length === 2 ? S.gpOrder.slice() : ['cost', 'sell'];

    const UNIT = { kg: 'kg', carton: 'ctn', unit: 'unit' };
    const getUnit = setupSeg('gp-unit', 'kg', () => recalc());

    const recalc = (touched) => {
      if (touched && order[order.length - 1] !== touched) {
        order = order.filter((k) => k !== touched).concat(touched).slice(-2);
        S.gpOrder = order.slice();
        save();
      }
      const derived = KEYS.find((k) => !order.includes(k));
      markDerived(Object.values(IDS), IDS[derived]);

      const v = { cost: val(IDS.cost), sell: val(IDS.sell), gp: val(IDS.gp) };
      const [a, b] = order;
      if (ok(v[a]) && ok(v[b])) {
        if (derived === 'gp' && v.sell > 0) {
          v.gp = C.gpFromCostSell(v.cost, v.sell).gp;
          setVal(IDS.gp, r1(v.gp));
        } else if (derived === 'sell') {
          v.sell = C.sellFromCostGp(v.cost, v.gp);
          setVal(IDS.sell, r2(v.sell));
        } else if (derived === 'cost') {
          v.cost = C.costFromSellGp(v.sell, v.gp);
          setVal(IDS.cost, r2(v.cost));
        }
      } else if (ok(v[derived])) {
        setVal(IDS[derived], NaN); // a source went blank — clear the stale derived value
        v[derived] = NaN;
      }

      const unit = UNIT[getUnit()];
      const main = $('gp-main');
      const sub = $('gp-sub');
      if (ok(v.cost) && ok(v.sell) && v.sell > 0) {
        const g = C.gpFromCostSell(v.cost, v.sell);
        main.textContent = 'GP ' + pct(g.gp);
        sub.textContent = `Markup ${pct(g.markup)} · margin ${money(g.margin)}/${unit}`;
        summaries.gp = () =>
          `GP%: cost ${money(v.cost)}, sell ${money(v.sell)} per ${unit} → GP ${pct(g.gp)}, markup ${pct(g.markup)}`;
      } else {
        main.textContent = '—';
        sub.textContent = '';
        summaries.gp = () => null;
      }
    };

    const idToKey = (id) => KEYS.find((k) => IDS[k] === id);
    bind(Object.values(IDS), (id) => recalc(idToKey(id)));
    recalc();
  })();

  /* ========== 1b. GST Quick Calculator ========== */
  (() => {
    const getDir = setupSeg('gst-dir', 'add', () => recalc());

    const recalc = () => {
      const p = val('gst-price');
      const main = $('gst-main');
      const sub = $('gst-sub');
      if (!ok(p)) {
        main.textContent = '—';
        sub.textContent = '';
        summaries.gst = () => null;
        return;
      }
      const r = getDir() === 'add' ? C.gstAdd(p) : C.gstRemove(p);
      if (getDir() === 'add') {
        main.textContent = money(r.incl) + ' incl GST';
        sub.textContent = `${money(r.excl)} excl · GST ${money(r.gst)}`;
        summaries.gst = () => `GST: ${money(r.excl)} excl = ${money(r.incl)} incl (GST ${money(r.gst)})`;
      } else {
        main.textContent = money(r.excl) + ' excl GST';
        sub.textContent = `${money(r.incl)} incl · GST ${money(r.gst)}`;
        summaries.gst = () => `GST: ${money(r.incl)} incl = ${money(r.excl)} excl (GST ${money(r.gst)})`;
      }
    };

    bind(['gst-price'], recalc);
    recalc();
  })();

  /* ========== 1c. Retailer Margin Templates ========== */
  (() => {
    const chips = $('ret-chips');
    const selected = () => S.retailers.find((r) => r.name === S.retSel) || S.retailers[0];

    const renderChips = () => {
      chips.innerHTML = '';
      S.retailers.forEach((r) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (r.name === S.retSel ? ' active' : '');
        b.innerHTML = `${r.name} <span class="pct">${ok(r.gp) ? r.gp + '%' : '—'}</span>`;
        b.addEventListener('click', () => {
          S.retSel = r.name;
          save();
          $('ret-gp').value = ok(r.gp) ? String(r.gp) : '';
          renderChips();
          recalc();
        });
        chips.appendChild(b);
      });
      $('ret-name').textContent = S.retSel;
    };

    const getDir = setupSeg('ret-dir', 'toSell', () => {
      $('ret-price-label').textContent = getDir() === 'toSell'
        ? 'Target retail price $ (incl GST)'
        : 'Your sell price $ (excl GST)';
      recalc();
    });

    const recalc = () => {
      const ret = selected();
      const gp = ret.gp;
      const p = val('ret-price');
      const main = $('ret-main');
      const sub = $('ret-sub');
      if (!ok(p) || !ok(gp)) {
        main.textContent = '—';
        sub.textContent = '';
        summaries.ret = () => null;
        return;
      }
      if (getDir() === 'toSell') {
        const r = C.maxSellFromRetail(p, gp);
        main.textContent = 'Max sell ' + money(r.maxSell);
        sub.textContent = `Retail ${money(p)} incl → ${money(r.retailExGST)} ex GST · ${ret.name} GP ${pct(gp)}`;
        summaries.ret = () =>
          `${ret.name} @ ${pct(gp)} GP: retail ${money(p)} incl GST → max sell price ${money(r.maxSell)}`;
      } else {
        const r = C.retailFromSell(p, gp);
        main.textContent = 'Retail ' + money(r.retailIncl) + ' incl';
        sub.textContent = `Sell ${money(p)} → ${money(r.retailExGST)} ex GST · ${ret.name} GP ${pct(gp)}`;
        summaries.ret = () =>
          `${ret.name} @ ${pct(gp)} GP: sell ${money(p)} → retail ${money(r.retailIncl)} incl GST`;
      }
    };

    // GP input edits the selected retailer's saved margin
    const gpInput = $('ret-gp');
    gpInput.value = ok(selected().gp) ? String(selected().gp) : '';
    gpInput.addEventListener('input', () => {
      const n = num(gpInput.value);
      selected().gp = ok(n) ? n : NaN;
      save();
      renderChips();
      recalc();
    });

    bind(['ret-price'], recalc);
    renderChips();
    $('ret-price-label').textContent = getDir() === 'toSell'
      ? 'Target retail price $ (incl GST)'
      : 'Your sell price $ (excl GST)';
    recalc();
  })();

  /* ========== 2a. Carton ↔ kg ↔ unit converter ========== */
  (() => {
    const PRICE_IDS = { carton: 'cv-carton', kg: 'cv-kg', unit: 'cv-unit' };
    let basis = ['carton', 'kg', 'unit'].includes(S.cvBasis) ? S.cvBasis : 'carton';

    const recalc = (touchedId) => {
      if (touchedId && PRICE_IDS[basisOf(touchedId)] === touchedId) {
        basis = basisOf(touchedId);
        S.cvBasis = basis;
        save();
      }
      const w = val('cv-weight');
      const u = val('cv-units');
      const p = val(PRICE_IDS[basis]);
      const r = C.cartonPrices(w, u, p, basis);

      Object.entries(PRICE_IDS).forEach(([k, id]) => {
        if (k !== basis) setVal(id, r2(r[k]));
      });
      markDerived(Object.values(PRICE_IDS), null);
      Object.entries(PRICE_IDS).forEach(([k, id]) => {
        if (k !== basis) document.querySelector(`.field[data-for="${id}"]`).classList.add('derived');
      });

      const main = $('cv-main');
      const sub = $('cv-sub');
      if (ok(r.carton) || ok(r.kg) || ok(r.unit)) {
        const parts = [];
        if (ok(r.carton)) parts.push(money(r.carton) + '/ctn');
        if (ok(r.kg)) parts.push(money(r.kg) + '/kg');
        if (ok(r.unit)) parts.push(money(r.unit) + '/unit');
        main.textContent = parts.join(' = ');
        main.classList.add('small');
        sub.textContent = `${ok(w) ? numF(w, 2) + ' kg' : '? kg'} per carton${ok(u) ? ' · ' + numF(u) + ' units' : ''}`;
        summaries.cv = () =>
          `Carton ${ok(w) ? numF(w, 2) + 'kg' : ''}${ok(u) ? ', ' + numF(u) + ' units' : ''}: ${parts.join(' = ')}`;
      } else {
        main.textContent = '—';
        main.classList.remove('small');
        sub.textContent = '';
        summaries.cv = () => null;
      }
    };

    const basisOf = (id) => Object.keys(PRICE_IDS).find((k) => PRICE_IDS[k] === id);

    bind(['cv-weight', 'cv-units', 'cv-carton', 'cv-kg', 'cv-unit'], (id) => recalc(id));

    // Presets: name + carton weight + units, persisted
    const renderPresets = () => {
      const box = $('cv-presets');
      box.innerHTML = '';
      S.presets.forEach((pr, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.innerHTML = `${pr.name} <span class="pct">${pr.w}kg${pr.u ? ' · ' + pr.u : ''}</span> <span class="x" data-del="${i}" aria-label="Delete preset">×</span>`;
        b.addEventListener('click', (e) => {
          const del = e.target.closest('.x');
          if (del) {
            S.presets.splice(Number(del.dataset.del), 1);
            save();
            renderPresets();
            return;
          }
          setVal('cv-weight', pr.w);
          setVal('cv-units', pr.u !== null && pr.u !== undefined ? pr.u : NaN);
          recalc();
        });
        box.appendChild(b);
      });
    };

    $('cv-save').addEventListener('click', () => {
      const w = val('cv-weight');
      if (!ok(w)) return;
      const u = val('cv-units');
      const nameInput = $('cv-preset-name');
      const name = nameInput.value.trim() || `${numF(w, 2)}kg${ok(u) ? ' / ' + numF(u) : ''}`;
      const existing = S.presets.findIndex((p) => p.name === name);
      const preset = { name, w, u: ok(u) ? u : null };
      if (existing >= 0) S.presets[existing] = preset;
      else S.presets.push(preset);
      save();
      nameInput.value = '';
      renderPresets();
    });

    renderPresets();
    recalc();
  })();

  /* ========== 2b. Count Size ========== */
  (() => {
    const recalc = () => {
      const w = val('cs-weight');
      const c = val('cs-count');
      const p = val('cs-price');
      const main = $('cs-main');
      const sub = $('cs-sub');

      const r = C.countSize(w, c, p);
      if (ok(r.gramsPerFruit)) {
        main.textContent = numF(Math.round(r.gramsPerFruit)) + ' g / fruit';
        sub.textContent = ok(r.costPerFruit)
          ? `${money(r.costPerFruit)}/fruit @ ${money(p)}/tray · count ${numF(c)}`
          : `count ${numF(c)} · ${numF(w, 2)} kg tray`;
        summaries.cs = () =>
          `Count ${numF(c)} (${numF(w, 2)}kg tray): ${Math.round(r.gramsPerFruit)}g/fruit` +
          (ok(r.costPerFruit) ? `, ${money(r.costPerFruit)}/fruit @ ${money(p)}/tray` : '');
      } else {
        main.textContent = '—';
        sub.textContent = '';
        summaries.cs = () => null;
      }

      // Quick-compare table across counts
      const table = $('cs-table');
      const tbody = table.querySelector('tbody');
      tbody.innerHTML = '';
      const counts = ($('cs-compare').value || '20, 24, 30')
        .split(/[,\s]+/)
        .map((x) => parseFloat(x))
        .filter((x) => ok(x) && x > 0);
      if (ok(w) && counts.length) {
        counts.forEach((n) => {
          const row = C.countSize(w, n, p);
          const tr = document.createElement('tr');
          if (ok(c) && n === c) tr.className = 'hit';
          tr.innerHTML = `<td>${numF(n)}</td><td>${numF(Math.round(row.gramsPerFruit))} g</td><td>${ok(row.costPerFruit) ? money(row.costPerFruit) : '—'}</td>`;
          tbody.appendChild(tr);
        });
        table.hidden = false;
      } else {
        table.hidden = true;
      }
    };

    bind(['cs-weight', 'cs-count', 'cs-price', 'cs-compare'], recalc);
    if (!$('cs-compare').value) $('cs-compare').value = '20, 24, 30';
    recalc();
  })();

  /* ========== 2c. Pallet & Truck ========== */
  (() => {
    const recalc = () => {
      const ti = val('pl-ti');
      const hi = val('pl-hi');
      const main = $('pl-main');
      const sub = $('pl-sub');
      if (!ok(ti) || !ok(hi)) {
        main.textContent = '—';
        sub.textContent = '';
        summaries.pl = () => null;
        return;
      }
      const r = C.pallet({
        ti, hi,
        cartonKg: val('pl-weight'),
        palletsPerTruck: val('pl-truck'),
        pricePerCarton: val('pl-price'),
      });

      main.textContent = `${numF(r.cartonsPerPallet)} ctns` + (ok(r.kgPerPallet) ? ` · ${numF(r.kgPerPallet, 1)} kg` : '') + ' / pallet';
      const lines = [];
      if (ok(r.valuePerPallet)) lines.push(`Value ${money(r.valuePerPallet)}/pallet`);
      if (ok(r.cartonsPerTruck)) {
        let t = `Truck (${numF(val('pl-truck'))} plts): ${numF(r.cartonsPerTruck)} ctns`;
        if (ok(r.kgPerTruck)) t += ` · ${numF(r.kgPerTruck, 1)} kg`;
        if (ok(r.valuePerTruck)) t += ` · ${money(r.valuePerTruck)}`;
        lines.push(t);
      }
      sub.innerHTML = lines.join('<br>');

      summaries.pl = () => {
        let s = `Pallet TI${numF(ti)}×HI${numF(hi)} = ${numF(r.cartonsPerPallet)} ctns`;
        if (ok(r.kgPerPallet)) s += ` (${numF(r.kgPerPallet, 1)}kg)`;
        if (ok(r.valuePerPallet)) s += ` ${money(r.valuePerPallet)}`;
        if (ok(r.cartonsPerTruck)) {
          s += `; truck = ${numF(r.cartonsPerTruck)} ctns`;
          if (ok(r.kgPerTruck)) s += ` (${numF(r.kgPerTruck, 1)}kg)`;
          if (ok(r.valuePerTruck)) s += ` ${money(r.valuePerTruck)}`;
        }
        return s;
      };
    };

    bind(['pl-ti', 'pl-hi', 'pl-weight', 'pl-truck', 'pl-price'], recalc);
    recalc();
  })();

  /* ========== 3a. Promo Funding ========== */
  (() => {
    const recalc = () => {
      const retail = val('pf-retail');
      const gp = val('pf-gp');
      const sell = val('pf-sell');
      const main = $('pf-main');
      const sub = $('pf-sub');

      if (!ok(retail) || !ok(gp) || !ok(sell)) {
        main.textContent = '—';
        main.classList.remove('good');
        sub.textContent = '';
        summaries.pf = () => null;
        return;
      }
      const r = C.promoFunding({
        promoRetail: retail,
        retailerGp: gp,
        normalSell: sell,
        perCarton: val('pf-percarton'),
        volume: val('pf-volume'),
        cost: val('pf-cost'),
      });

      const lines = [`Retail ex GST ${money(r.retailExGST)} → required sell ${money(r.requiredSell)}`];
      if (r.noFundingNeeded) {
        main.textContent = 'No funding needed ✓';
        main.classList.add('good');
        lines.push(`Your price ${money(sell)} is at/below the required sell price`);
      } else {
        main.textContent = `Funding ${money(r.fundingPerUnit)} / unit`;
        main.classList.remove('good');
        if (ok(r.fundingPerCarton)) lines.push(`Funding ${money(r.fundingPerCarton)} / carton`);
        if (ok(r.totalFunding)) lines.push(`Total funding ${money(r.totalFunding)} (${numF(val('pf-volume'))} units/kg)`);
      }
      if (ok(r.fundedGp)) lines.push(`Your GP at funded price: ${pct(r.fundedGp)}`);
      sub.innerHTML = lines.join('<br>');

      summaries.pf = () => {
        if (r.noFundingNeeded) {
          return `Promo ${money(retail)} @ ${pct(gp)} retailer GP: required sell ${money(r.requiredSell)} — no funding needed (normal sell ${money(sell)})`;
        }
        let s = `Promo ${money(retail)} @ ${pct(gp)} retailer GP: required sell ${money(r.requiredSell)}, funding ${money(r.fundingPerUnit)}/unit`;
        if (ok(r.fundingPerCarton)) s += ` (${money(r.fundingPerCarton)}/ctn)`;
        if (ok(r.totalFunding)) s += `, total ${money(r.totalFunding)}`;
        return s;
      };
    };

    bind(['pf-retail', 'pf-gp', 'pf-sell', 'pf-percarton', 'pf-volume', 'pf-cost'], recalc);
    recalc();
  })();

  /* ========== 3b. Markdown vs Dump ========== */
  (() => {
    const lossLabel = (n) => (n < 0 ? `Profit ${money(-n)}` : `Loss ${money(n)}`);

    const recalc = () => {
      const cost = val('md-cost');
      const qty = val('md-qty');
      const price = val('md-price');
      const st = val('md-st');
      const boxes = { markdown: $('md-box-markdown'), dump: $('md-box-dump') };
      const verdict = $('md-verdict');

      if (!ok(cost) || !ok(qty) || !ok(price) || !ok(st)) {
        $('md-lines-markdown').innerHTML = '';
        $('md-lines-dump').innerHTML = '';
        $('md-total-markdown').textContent = '—';
        $('md-total-dump').textContent = '—';
        boxes.markdown.classList.remove('winner');
        boxes.dump.classList.remove('winner');
        verdict.textContent = '';
        summaries.md = () => null;
        return;
      }

      const r = C.markdownVsDump({ cost, qty, markdownPrice: price, sellThroughPct: st, dumpCost: val('md-dump') });

      const mdLines = [
        `<div><span>Revenue (${numF(r.sold, 1)} @ ${money(price)})</span><span>${money(r.revenue)}</span></div>`,
        `<div><span>Stock cost</span><span>${money(r.stockCost)}</span></div>`,
      ];
      if (r.dumpOnUnsold > 0) mdLines.push(`<div><span>Dump ${numF(r.unsold, 1)} unsold</span><span>${money(r.dumpOnUnsold)}</span></div>`);
      $('md-lines-markdown').innerHTML = mdLines.join('');
      $('md-total-markdown').textContent = lossLabel(r.markdownLoss);

      const dumpLines = [`<div><span>Stock cost</span><span>${money(r.stockCost)}</span></div>`];
      if (r.dumpLoss > r.stockCost) dumpLines.push(`<div><span>Dump cost</span><span>${money(r.dumpLoss - r.stockCost)}</span></div>`);
      $('md-lines-dump').innerHTML = dumpLines.join('');
      $('md-total-dump').textContent = lossLabel(r.dumpLoss);

      boxes.markdown.classList.toggle('winner', r.winner === 'markdown');
      boxes.dump.classList.toggle('winner', r.winner === 'dump');
      const winName = r.winner === 'markdown' ? 'Markdown' : 'Dump';
      verdict.textContent = `${winName} wins by ${money(r.difference)}`;

      summaries.md = () =>
        `Markdown ${money(price)} @ ${pct(st, 0)} sell-through: ${lossLabel(r.markdownLoss).toLowerCase()} vs dump ${lossLabel(r.dumpLoss).toLowerCase()} → ${winName.toLowerCase()} wins by ${money(r.difference)}`;
    };

    bind(['md-cost', 'md-qty', 'md-price', 'md-st', 'md-dump'], recalc);
    recalc();
  })();

  /* ---------- PWA ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* offline-first is best effort */ });
    });
  }
})();
