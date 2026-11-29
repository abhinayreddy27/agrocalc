/**
 * AgroCalc 2.0 - Daily-Life Price Comparison Calculator ("Which Is Cheaper?")
 * Compares 2 or 3 everyday products across normalized weight, volume, length,
 * count, and package units with strict compatibility & validation checks.
 */
(function (global) {
  'use strict';

  const UNIT_META = {
    kg:     { family: 'weight',  factor: 1000, stdFactor: 1000, stdLabelEn: '1 kg',    stdLabelTe: '1 కిలో',   subFactor: 100, subLabelEn: '100 g',  subLabelTe: '100 గ్రా', labelEn: 'kg (Kilogram)', labelTe: 'కిలో (kg)' },
    g:      { family: 'weight',  factor: 1,    stdFactor: 1000, stdLabelEn: '1 kg',    stdLabelTe: '1 కిలో',   subFactor: 100, subLabelEn: '100 g',  subLabelTe: '100 గ్రా', labelEn: 'g (Gram)',      labelTe: 'గ్రాము (g)' },
    l:      { family: 'volume',  factor: 1000, stdFactor: 1000, stdLabelEn: '1 Litre', stdLabelTe: '1 లీటరు',  subFactor: 100, subLabelEn: '100 ml', subLabelTe: '100 మి.లీ', labelEn: 'L (Litre)',     labelTe: 'లీటరు (L)' },
    ml:     { family: 'volume',  factor: 1,    stdFactor: 1000, stdLabelEn: '1 Litre', stdLabelTe: '1 లీటరు',  subFactor: 100, subLabelEn: '100 ml', subLabelTe: '100 మి.లీ', labelEn: 'ml (Millilitre)', labelTe: 'మి.లీ (ml)' },
    m:      { family: 'length',  factor: 100,  stdFactor: 100,  stdLabelEn: '1 Metre', stdLabelTe: '1 మీటరు',  subFactor: null, labelEn: 'm (Metre)',     labelTe: 'మీటరు (m)' },
    cm:     { family: 'length',  factor: 1,    stdFactor: 100,  stdLabelEn: '1 Metre', stdLabelTe: '1 మీటరు',  subFactor: null, labelEn: 'cm (Centimetre)', labelTe: 'సెం.మీ (cm)' },
    piece:  { family: 'count',   factor: 1,    stdFactor: 1,    stdLabelEn: '1 Piece', stdLabelTe: '1 పీసు',   subFactor: null, labelEn: 'Piece',         labelTe: 'పీసు (Piece)' },
    dozen:  { family: 'count',   factor: 12,   stdFactor: 1,    stdLabelEn: '1 Piece', stdLabelTe: '1 పీసు',   subFactor: null, labelEn: 'Dozen (12 pcs)', labelTe: 'డజను (12)' },
    packet: { family: 'pack_packet', factor: 1, stdFactor: 1,   stdLabelEn: '1 Packet', stdLabelTe: '1 ప్యాకెట్', isDiscretePack: true, labelEn: 'Packet', labelTe: 'ప్యాకెట్' },
    box:    { family: 'pack_box',    factor: 1, stdFactor: 1,   stdLabelEn: '1 Box',    stdLabelTe: '1 బాక్స్',   isDiscretePack: true, labelEn: 'Box',    labelTe: 'బాక్స్' },
    bottle: { family: 'pack_bottle', factor: 1, stdFactor: 1,   stdLabelEn: '1 Bottle', stdLabelTe: '1 బాటిల్',   isDiscretePack: true, labelEn: 'Bottle', labelTe: 'బాటిల్' },
    custom: { family: 'custom',      factor: 1, stdFactor: 1,   stdLabelEn: '1 Unit',   stdLabelTe: '1 యూనిట్',   isDiscretePack: true, labelEn: 'Custom Unit', labelTe: 'కస్టమ్ యూనిట్' }
  };

  const PRESETS = [
    {
      id: 'groceries',
      labelEn: '🍚 Rice / Dal / Flour',
      labelTe: '🍚 బియ్యం / పప్పు / పిండి',
      items: [
        { name: '5 kg Family Pack', qty: 5, unit: 'kg', price: 320 },
        { name: '1 kg Loose Pack', qty: 1, unit: 'kg', price: 72 },
        { name: '2 kg Brand Pack', qty: 2, unit: 'kg', price: 138 }
      ],
      showC: true
    },
    {
      id: 'oil_milk',
      labelEn: '🌻 Cooking Oil / Milk',
      labelTe: '🌻 నూనె / పాలు',
      items: [
        { name: '1 Litre Pouch', qty: 1, unit: 'l', price: 145 },
        { name: '500 ml Bottle', qty: 500, unit: 'ml', price: 78 }
      ],
      showC: false
    },
    {
      id: 'personal_care',
      labelEn: '🧴 Soap / Shampoo / Paste',
      labelTe: '🧴 సబ్బు / షాంపూ / పేస్ట్',
      items: [
        { name: 'Value Pack 150g', qty: 150, unit: 'g', price: 54 },
        { name: 'Small Pack 75g', qty: 75, unit: 'g', price: 32 }
      ],
      showC: false
    },
    {
      id: 'cloth_thread',
      labelEn: '🧵 Cloth / Thread',
      labelTe: '🧵 బట్ట / దారం',
      items: [
        { name: '5m Bundle', qty: 5, unit: 'm', price: 220 },
        { name: '120cm Cut Piece', qty: 120, unit: 'cm', price: 65 }
      ],
      showC: false
    },
    {
      id: 'fruits_veg',
      labelEn: '🍌 Fruits / Eggs',
      labelTe: '🍌 పండ్లు / గుడ్లు',
      items: [
        { name: '1 Dozen Pack', qty: 1, unit: 'dozen', price: 60 },
        { name: '5 Pieces Loose', qty: 5, unit: 'piece', price: 30 }
      ],
      showC: false
    },
    {
      id: 'fuel_water',
      labelEn: '⛽ Petrol / Water Can',
      labelTe: '⛽ పెట్రోల్ / నీరు',
      items: [
        { name: '5 Litre Can', qty: 5, unit: 'l', price: 545 },
        { name: '1.5 Litre Bottle', qty: 1.5, unit: 'l', price: 174 }
      ],
      showC: false
    }
  ];

  const fmtInr = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return '₹0';
    return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  };

  function compareProducts(rawItems, isTe) {
    if (!Array.isArray(rawItems) || rawItems.length < 2) {
      return {
        ok: false,
        reason: isTe ? 'పోల్చడానికి కనీసం 2 ఉత్పత్తులు నమోదు చేయండి.' : 'Enter at least 2 products to compare.'
      };
    }

    const parsed = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i] || {};
      const label = String(item.name || '').trim() || `Product ${String.fromCharCode(65 + i)}`;
      const unitKey = String(item.unit || '').toLowerCase();
      const meta = UNIT_META[unitKey];
      const qty = Number(item.qty);
      const price = Number(item.price);
      const customUnit = String(item.customUnit || '').trim();

      if (!meta) {
        return {
          ok: false,
          invalidIndex: i,
          reason: isTe ? `${label}: సరైన యూనిట్ ఎంచుకోండి.` : `${label}: Please select a valid unit.`
        };
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        return {
          ok: false,
          invalidIndex: i,
          reason: isTe ? `${label}: పరిమాణం (Quantity) 0 కంటే ఎక్కువగా ఉండాలి.` : `${label}: Quantity must be greater than 0.`
        };
      }
      if (!Number.isFinite(price) || price <= 0 || item.price === '' || item.price === null || item.price === undefined) {
        return {
          ok: false,
          invalidIndex: i,
          reason: isTe ? `${label}: ధర (₹) 0 కంటే ఎక్కువగా నమోదు చేయండి.` : `${label}: Enter a valid price greater than ₹0.`
        };
      }
      if (unitKey === 'custom' && !customUnit) {
        return {
          ok: false,
          invalidIndex: i,
          reason: isTe ? `${label}: కస్టమ్ యూనిట్ పేరు నమోదు చేయండి (ఉదా: roll, spool).` : `${label}: Enter a custom unit name (e.g. roll, spool, sachet).`
        };
      }

      parsed.push({
        index: i,
        slot: String.fromCharCode(65 + i),
        name: label,
        qty,
        unit: unitKey,
        customUnit,
        price,
        meta,
        baseQty: qty * meta.factor
      });
    }

    // Strict unit compatibility verification
    const firstFamily = parsed[0].meta.family;
    const firstCustom = parsed[0].customUnit.toLowerCase();
    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i].meta.family !== firstFamily) {
        return {
          ok: false,
          incompatible: true,
          reason: isTe
            ? `అనుకూల యూనిట్లు కావు: "${parsed[0].name}" (${parsed[0].unit}) మరియు "${parsed[i].name}" (${parsed[i].unit}) లను నేరుగా పోల్చలేము. దయచేసి ఒకే రకమైన యూనిట్లు (kg/g లేదా L/ml లేదా m/cm) ఎంచుకోండి.`
            : `Cannot fairly compare incompatible units: "${parsed[0].name}" (${parsed[0].unit}) and "${parsed[i].name}" (${parsed[i].unit}) measure different things. Please convert both to compatible units (e.g., both kg/g, both L/ml, or both m/cm).`
        };
      }
      if (firstFamily === 'custom' && parsed[i].customUnit.toLowerCase() !== firstCustom) {
        return {
          ok: false,
          incompatible: true,
          reason: isTe
            ? `కస్టమ్ యూనిట్లు వేరుగా ఉన్నాయి ("${parsed[0].customUnit}" vs "${parsed[i].customUnit}"). పోల్చడానికి ఒకే కస్టమ్ యూనిట్ ఉపయోగించండి.`
            : `Custom units do not match ("${parsed[0].customUnit}" vs "${parsed[i].customUnit}"). Use the exact same custom unit to compare fairly.`
        };
      }
    }

    const baseMeta = parsed[0].meta;
    const stdUnitLabel = firstFamily === 'custom'
      ? `1 ${parsed[0].customUnit}`
      : (isTe ? baseMeta.stdLabelTe : baseMeta.stdLabelEn);
    const subUnitLabel = baseMeta.subFactor ? (isTe ? baseMeta.subLabelTe : baseMeta.subLabelEn) : null;

    const rows = parsed.map((p) => {
      const unitPrice = (p.price / p.baseQty) * baseMeta.stdFactor;
      const subUnitPrice = baseMeta.subFactor ? (p.price / p.baseQty) * baseMeta.subFactor : null;
      return {
        ...p,
        unitPrice,
        subUnitPrice
      };
    });

    const sorted = rows.slice().sort((a, b) => a.unitPrice - b.unitPrice);
    const cheapest = sorted[0];
    const costliest = sorted[sorted.length - 1];
    const isTie = Math.abs(costliest.unitPrice - cheapest.unitPrice) < 0.005;

    const savingsPerUnit = isTie ? 0 : (costliest.unitPrice - cheapest.unitPrice);
    const savingsPct = isTie || costliest.unitPrice <= 0 ? 0 : ((savingsPerUnit / costliest.unitPrice) * 100);
    const equivalentSavings = isTie ? 0 : (costliest.price - (cheapest.unitPrice * (costliest.baseQty / baseMeta.stdFactor)));

    const enrichedRows = rows.map((r) => {
      const extraPct = cheapest.unitPrice > 0 ? ((r.unitPrice - cheapest.unitPrice) / cheapest.unitPrice) * 100 : 0;
      const isWinner = !isTie && Math.abs(r.unitPrice - cheapest.unitPrice) < 0.005;
      return {
        ...r,
        isWinner,
        extraPct
      };
    });

    const packWarning = baseMeta.isDiscretePack
      ? (isTe
        ? `గమనిక: ప్రతి ${stdUnitLabel} ఒకే పరిమాణంలో ఉందని భావించి పోల్చబడింది. ప్యాకెట్ పరిమాణాలు వేరుగా ఉంటే నికర బరువు (g/kg) లేదా పరిమాణం (ml/L) నమోదు చేయండి.`
        : `Note: Comparing ${stdUnitLabel} packs 1-to-1 assumes every pack has the same net size. If pack sizes differ, enter weight (g/kg) or volume (ml/L) for an exact comparison.`)
      : null;

    const explanation = isTie
      ? (isTe
        ? `అన్ని ఉత్పత్తుల ధర ${stdUnitLabel} కు సమానంగా (${fmtInr(cheapest.unitPrice)}) ఉంది.`
        : `All entered products cost the exact same at ${fmtInr(cheapest.unitPrice)} per ${stdUnitLabel}.`)
      : (isTe
        ? `${cheapest.name} (${cheapest.qty} ${cheapest.unit === 'custom' ? cheapest.customUnit : cheapest.unit} ధర ${fmtInr(cheapest.price)}) అత్యంత చవకైనది! ${costliest.name} తో పోలిస్తే ${stdUnitLabel} కు ${fmtInr(savingsPerUnit)} (${savingsPct.toFixed(1)}%) ఆదా అవుతుంది.`
        : `${cheapest.name} (${cheapest.qty} ${cheapest.unit === 'custom' ? cheapest.customUnit : cheapest.unit} at ${fmtInr(cheapest.price)}) is the cheapest! It saves ${fmtInr(savingsPerUnit)} per ${stdUnitLabel} (${savingsPct.toFixed(1)}% cheaper) compared to ${costliest.name}.`);

    return {
      ok: true,
      isTie,
      stdUnitLabel,
      subUnitLabel,
      cheapest,
      costliest,
      savingsPerUnit,
      savingsPct,
      equivalentSavings,
      packWarning,
      explanation,
      rows: enrichedRows
    };
  }

  function injectPriceCompareCard() {
    if (typeof document === 'undefined') return;
    const grid = document.querySelector('#view-dashboard .dashboard-category[data-region-group="india"] .tools-grid');
    if (!grid) return;
    const isTe = global.STATE?.lang === 'te';
    let card = grid.querySelector('.tool-card[data-open="tool-price-compare"]');
    if (!card) {
      card = document.createElement('div');
      card.className = 'tool-card';
      card.setAttribute('data-open', 'tool-price-compare');
      card.setAttribute('data-cat', 'money');
      card.setAttribute('data-subcat', 'Daily Shopping & Value');
      card.setAttribute('data-keywords', 'price compare cheaper best value groceries rice oil soap thread pack ధరల పోలిక చవక');
      card.innerHTML = `
        <div class="tool-card-icon tool-svg-badge"></div>
        <div class="tool-card-info">
          <h4></h4>
          <p></p>
        </div>
        <span class="arrow-indicator">➔</span>
      `;
      grid.prepend(card);
    }
    const iconBox = card.querySelector('.tool-card-icon, .tool-icon');
    if (iconBox && global.AgroIcons) {
      iconBox.innerHTML = global.AgroIcons.render('scale', { size: 22 });
      iconBox.dataset.svgInjected = '1';
    }
    card.querySelector('h4').textContent = isTe ? 'ధరల పోలిక – ఏది చవక?' : 'Daily-Life Price Comparison – Which Is Cheaper?';
    card.querySelector('p').textContent = isTe
      ? 'కిరాణా, నూనె, సబ్బు, పెట్రోల్, దారం, బట్ట లేదా ప్యాకెట్ల ధరలు పోల్చి ఏది చవకో తెలుసుకోండి.'
      : 'Compare 2 or 3 products of different pack sizes & units (kg/g, L/ml, m/cm, dozen, packs) to find the cheapest.';
  }

  function renderPriceCompare(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const esc = global.escapeHtml || ((s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    let state = {
      showC: false,
      items: [
        { name: 'Product A (5 kg)', qty: 5, unit: 'kg', customUnit: '', price: 320 },
        { name: 'Product B (1 kg)', qty: 1, unit: 'kg', customUnit: '', price: 72 },
        { name: 'Product C (2 kg)', qty: 2, unit: 'kg', customUnit: '', price: 138 }
      ]
    };

    const unitOptionsHtml = (selected) =>
      Object.entries(UNIT_META).map(([k, m]) =>
        `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(isTe ? m.labelTe : m.labelEn)}</option>`
      ).join('');

    const paintShell = () => {
      const visibleCount = state.showC ? 3 : 2;
      container.innerHTML = `
        <div class="tool-detail-card">
          <div class="calc-two-panel">
            <div class="calc-panel-left">
              <h2>${isTe ? 'ధరల పోలిక కాలిక్యులేటర్ – ఏది చవక?' : 'Daily-Life Price Comparison – Which Is Cheaper?'}</h2>
              <p>${isTe ? 'వేర్వేరు పరిమాణాలు & ధరలు ఉన్న 2 లేదా 3 ఉత్పత్తులను సులభంగా పోల్చండి.' : 'Compare 2 or 3 products across different weights, volumes, lengths, or packs to find best value.'}</p>

              <div class="preset-row" aria-label="Product category examples">
                ${PRESETS.map((p) => `<button type="button" class="preset-pill" data-pc-preset="${p.id}">${esc(isTe ? p.labelTe : p.labelEn)}</button>`).join('')}
              </div>

              <div id="pc-products-list" style="display:flex; flex-direction:column; gap:12px;">
                ${state.items.slice(0, visibleCount).map((item, idx) => {
                  const slot = String.fromCharCode(65 + idx);
                  return `
                    <div class="pc-product-box" data-pc-idx="${idx}" style="background:var(--card); border:1px solid var(--card-border); border-radius:10px; padding:14px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <strong style="font-size:0.9rem; color:var(--ink);">${isTe ? `ఉత్పత్తి ${slot}` : `Product ${slot}`}</strong>
                        ${idx === 2 ? `<button type="button" class="preset-pill" id="btn-pc-remove-c" style="min-height:28px; padding:2px 10px; font-size:0.75rem;">✕ ${isTe ? 'తొలగించు' : 'Remove'}</button>` : ''}
                      </div>
                      <div class="form-group" style="margin-bottom:10px !important;">
                        <label for="pc-name-${idx}">${isTe ? 'ఉత్పత్తి / బ్రాండ్ పేరు (ఐచ్ఛికం)' : 'Product / Brand Name (Optional)'}</label>
                        <input type="text" id="pc-name-${idx}" class="form-control" value="${esc(item.name)}" placeholder="${isTe ? `ఉదా: బ్రాండ్ ${slot}` : `e.g. Brand ${slot} Pack`}">
                      </div>
                      <div class="form-grid-3" style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
                        <div class="form-group" style="margin-bottom:0 !important;">
                          <label for="pc-qty-${idx}">${isTe ? 'పరిమాణం' : 'Quantity'}</label>
                          <input type="number" inputmode="decimal" id="pc-qty-${idx}" class="form-control" value="${item.qty}" min="0" step="any">
                        </div>
                        <div class="form-group" style="margin-bottom:0 !important;">
                          <label for="pc-unit-${idx}">${isTe ? 'యూనిట్' : 'Unit'}</label>
                          <select id="pc-unit-${idx}" class="select-control">${unitOptionsHtml(item.unit)}</select>
                        </div>
                        <div class="form-group" style="margin-bottom:0 !important;">
                          <label for="pc-price-${idx}">${isTe ? 'ధర (₹)' : 'Price (₹)'}</label>
                          <input type="number" inputmode="decimal" id="pc-price-${idx}" class="form-control" value="${item.price}" min="0" step="any">
                        </div>
                      </div>
                      <div class="form-group" id="pc-custom-wrap-${idx}" style="margin-top:8px; margin-bottom:0 !important; display:${item.unit === 'custom' ? 'block' : 'none'};">
                        <label for="pc-custom-${idx}">${isTe ? 'కస్టమ్ యూనిట్ పేరు' : 'Custom Unit Name'}</label>
                        <input type="text" id="pc-custom-${idx}" class="form-control" value="${esc(item.customUnit || '')}" placeholder="e.g. roll, spool, sachet">
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
                ${!state.showC ? `<button type="button" class="preset-pill" id="btn-pc-add-c">+ ${isTe ? '3వ ఉత్పత్తి (C) కలపండి' : 'Add Product C'}</button>` : ''}
                <button type="button" class="preset-pill" id="btn-pc-reset">↺ ${isTe ? 'రీసెట్' : 'Reset'}</button>
              </div>
            </div>

            <div class="calc-panel-right">
              <div class="calc-panel-right-header">${isTe ? 'పోలిక ఫలితం' : 'Comparison Result'}</div>
              <div class="result-box" id="pc-result-box"></div>
            </div>
          </div>
        </div>
      `;

      wireInputs();
      recompute();
    };

    const readInputs = () => {
      const count = state.showC ? 3 : 2;
      for (let i = 0; i < count; i++) {
        state.items[i].name = document.getElementById(`pc-name-${i}`)?.value ?? '';
        state.items[i].qty = document.getElementById(`pc-qty-${i}`)?.value ?? '';
        state.items[i].unit = document.getElementById(`pc-unit-${i}`)?.value ?? 'kg';
        state.items[i].customUnit = document.getElementById(`pc-custom-${i}`)?.value ?? '';
        state.items[i].price = document.getElementById(`pc-price-${i}`)?.value ?? '';
        const cw = document.getElementById(`pc-custom-wrap-${i}`);
        if (cw) cw.style.display = state.items[i].unit === 'custom' ? 'block' : 'none';
      }
    };

    const recompute = () => {
      const box = document.getElementById('pc-result-box');
      if (!box) return;
      const count = state.showC ? 3 : 2;
      const res = compareProducts(state.items.slice(0, count), isTe);

      if (!res.ok) {
        box.innerHTML = `
          <div style="padding:14px; border-radius:10px; border:1px solid #FECACA; background:#FEF2F2; color:#991B1B; font-size:0.88rem; line-height:1.5;">
            <strong>⚠️ ${res.incompatible ? (isTe ? 'పోల్చడం సాధ్యం కాదు' : 'Cannot Compare Fairly') : (isTe ? 'వివరాలు సరిచూసుకోండి' : 'Check Input')}</strong>
            <div style="margin-top:4px;">${esc(res.reason)}</div>
          </div>
        `;
        return;
      }

      const heroTitle = res.isTie
        ? (isTe ? 'సమాన ధర!' : 'Same Value (Tie)')
        : `${res.cheapest.name}`;
      const heroSub = res.isTie
        ? `${fmtInr(res.cheapest.unitPrice)} / ${res.stdUnitLabel}`
        : (isTe
          ? `${fmtInr(res.cheapest.unitPrice)} / ${res.stdUnitLabel} • ${res.savingsPct.toFixed(1)}% చవక`
          : `${fmtInr(res.cheapest.unitPrice)} / ${res.stdUnitLabel} • ${res.savingsPct.toFixed(1)}% cheaper`);

      box.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-sub">${isTe ? 'అత్యంత చవకైనది (BEST VALUE)' : 'CHEAPEST / BEST VALUE'}</div>
          <div class="res-hero-main">${esc(heroTitle)}</div>
          <div class="res-hero-sub" style="margin-top:4px; opacity:0.95;">${esc(heroSub)}</div>
        </div>

        <div class="res-grid">
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? `ఆదా (${res.stdUnitLabel} కు)` : `Savings per ${res.stdUnitLabel}`}</div>
            <div class="res-item-val" style="color:var(--green);">${fmtInr(res.savingsPerUnit)}</div>
          </div>
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? 'శాతం ఆదా' : 'Percentage Saved'}</div>
            <div class="res-item-val" style="color:var(--green);">${res.savingsPct.toFixed(1)}%</div>
          </div>
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? 'సమాన పరిమాణంపై ఆదా' : 'Total Pack Savings'}</div>
            <div class="res-item-val">${fmtInr(res.equivalentSavings)}</div>
          </div>
        </div>

        <div class="data-table-wrap" style="margin:10px 0;">
          <table class="agro-table" style="width:100%; font-size:0.82rem;">
            <thead>
              <tr>
                <th>${isTe ? 'ఉత్పత్తి' : 'Product'}</th>
                <th>${isTe ? 'ప్యాక్' : 'Pack'}</th>
                <th>${isTe ? 'ధర' : 'Price'}</th>
                <th>${isTe ? `${res.stdUnitLabel} ధర` : `Per ${res.stdUnitLabel}`}</th>
                <th>${isTe ? 'స్థితి' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              ${res.rows.map((r) => `
                <tr style="${r.isWinner ? 'background:var(--green-tint); font-weight:600;' : ''}">
                  <td>${esc(r.name)}</td>
                  <td>${r.qty} ${esc(r.unit === 'custom' ? r.customUnit : r.unit)}</td>
                  <td>${fmtInr(r.price)}</td>
                  <td>
                    <strong>${fmtInr(r.unitPrice)}</strong>
                    ${r.subUnitPrice != null ? `<br><small style="color:var(--subtle);">${fmtInr(r.subUnitPrice)} / ${esc(res.subUnitLabel)}</small>` : ''}
                  </td>
                  <td>${r.isWinner ? `<span style="color:var(--green-deep); font-weight:700;">✓ ${isTe ? 'చవక' : 'Cheapest'}</span>` : (res.isTie ? (isTe ? 'సమానం' : 'Equal') : `+${r.extraPct.toFixed(1)}%`)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        ${res.packWarning ? `<div style="padding:9px 11px; border-radius:8px; border:1px solid #FCD34D; background:#FFFBEB; color:#92400E; font-size:0.78rem; margin-bottom:10px;">ℹ️ ${esc(res.packWarning)}</div>` : ''}

        <div class="formula-box">
          <strong>${isTe ? 'సరళమైన వివరణ:' : 'Simple Explanation:'}</strong> ${esc(res.explanation)}
        </div>

        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="pc-save">💾 ${isTe ? 'సేవ్' : 'Save'}</button>
          <button type="button" class="btn-export-pill" id="pc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-export-pill" id="pc-wa">💬 WhatsApp</button>
          <button type="button" class="btn-export-pill" id="pc-pdf">📄 PDF</button>
          <button type="button" class="btn-export-pill" id="pc-xls">📊 Excel</button>
        </div>
      `;

      const summary = `🛒 AgroCalc Price Comparison\nWinner: ${heroTitle} (${fmtInr(res.cheapest.unitPrice)} / ${res.stdUnitLabel})\nSavings: ${fmtInr(res.savingsPerUnit)} per ${res.stdUnitLabel} (${res.savingsPct.toFixed(1)}% cheaper)\n${res.explanation}`;
      document.getElementById('pc-save').onclick = () => global.saveHistory?.('Price Comparison', `${heroTitle} (${res.savingsPct.toFixed(1)}% saved)`);
      document.getElementById('pc-copy').onclick = () => global.copyText?.(summary);
      document.getElementById('pc-wa').onclick = () => global.shareWhatsApp?.(summary);
      document.getElementById('pc-pdf').onclick = () => {
        if (!global.AgroExports) return;
        const rows = res.rows.map((r) => [r.name, `${r.qty} ${r.unit} • ${fmtInr(r.price)} → ${fmtInr(r.unitPrice)} / ${res.stdUnitLabel}`]);
        const blob = global.AgroExports.buildPdfBlob('Price Comparison', res.explanation, [{ heading: 'Compared Products', rows }]);
        global.AgroExports.triggerDownload(blob, 'price_comparison.pdf');
      };
      document.getElementById('pc-xls').onclick = () => {
        if (!global.AgroExports) return;
        const rows = res.rows.map((r) => [r.name, r.qty, r.unit === 'custom' ? r.customUnit : r.unit, r.price, r.unitPrice.toFixed(2), r.isWinner ? 'Cheapest' : `+${r.extraPct.toFixed(1)}%`]);
        const blob = global.AgroExports.buildExcelBlob('PriceCompare', ['Product', 'Qty', 'Unit', 'Price', `PricePer_${res.stdUnitLabel}`, 'Status'], rows);
        global.AgroExports.triggerDownload(blob, 'price_comparison.xls');
      };
    };

    const wireInputs = () => {
      const count = state.showC ? 3 : 2;
      for (let i = 0; i < count; i++) {
        ['name', 'qty', 'unit', 'custom', 'price'].forEach((field) => {
          const el = document.getElementById(`pc-${field}-${i}`);
          if (!el) return;
          const handler = () => { readInputs(); recompute(); };
          el.addEventListener('input', handler);
          el.addEventListener('change', handler);
        });
      }
      document.getElementById('btn-pc-add-c')?.addEventListener('click', () => {
        readInputs();
        state.showC = true;
        paintShell();
      });
      document.getElementById('btn-pc-remove-c')?.addEventListener('click', () => {
        readInputs();
        state.showC = false;
        paintShell();
      });
      document.getElementById('btn-pc-reset')?.addEventListener('click', () => {
        state = {
          showC: false,
          items: [
            { name: '', qty: '', unit: 'kg', customUnit: '', price: '' },
            { name: '', qty: '', unit: 'kg', customUnit: '', price: '' },
            { name: '', qty: '', unit: 'kg', customUnit: '', price: '' }
          ]
        };
        paintShell();
      });
      container.querySelectorAll('[data-pc-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = PRESETS.find((p) => p.id === btn.getAttribute('data-pc-preset'));
          if (!preset) return;
          state.showC = Boolean(preset.showC);
          state.items = [0, 1, 2].map((idx) => {
            const src = preset.items[idx] || { name: '', qty: 1, unit: preset.items[0].unit, price: 100 };
            return { name: src.name, qty: src.qty, unit: src.unit, customUnit: '', price: src.price };
          });
          paintShell();
        });
      });
    };

    paintShell();
  }

  function hookOpenTool() {
    if (typeof global.openTool !== 'function' || global.openTool.__pcWrapped) return;
    const prevOpen = global.openTool;
    const wrapped = function (toolId) {
      if (toolId !== 'tool-price-compare') return prevOpen.apply(this, arguments);

      if (global.STATE) global.STATE.currentTool = 'tool-price-compare';
      ['view-dashboard', 'view-farmers-news', 'view-platform'].forEach((vid) => {
        const el = document.getElementById(vid);
        if (el) { el.classList.remove('view-active'); el.classList.add('view-hidden'); }
      });
      const tv = document.getElementById('view-tool-detail');
      if (tv) { tv.classList.remove('view-hidden'); tv.classList.add('view-active'); }

      const isTe = global.STATE?.lang === 'te';
      const badge = document.getElementById('tool-view-category-badge') || document.getElementById('tool-cat-badge');
      if (badge) badge.textContent = isTe ? 'రోజువారీ ధరల పోలిక' : 'Daily Shopping & Value';
      if (typeof document !== 'undefined') {
        document.title = isTe
          ? 'ధరల పోలిక – ఏది చవక? — AgroCalc'
          : 'Daily-Life Price Comparison – Which Is Cheaper? — AgroCalc';
      }
      const content = document.getElementById('tool-view-content');
      if (content) renderPriceCompare(content);

      if (global.AgroShell?.recordRecentTool) global.AgroShell.recordRecentTool('tool-price-compare');
      if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
    };
    wrapped.__pcWrapped = true;
    global.openTool = wrapped;
  }

  global.AgroPriceCompare = {
    UNIT_META,
    PRESETS,
    compareProducts,
    renderPriceCompare,
    injectPriceCompareCard
  };

  function boot() {
    injectPriceCompareCard();
    hookOpenTool();
    global.AgroShell?.renderCategoryCards?.();
    global.AgroShell?.renderCategoryToolsView?.();
    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) langBtn.addEventListener('click', () => setTimeout(injectPriceCompareCard, 35));
  }

  if (typeof document !== 'undefined') {
    injectPriceCompareCard();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
