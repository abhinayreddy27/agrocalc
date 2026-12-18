/**
 * AgroCalc 2.0 - Daily-Life Price Comparison & Shopping Intelligence Calculator
 * Features:
 * - Compare 2 to 5 products with automatic compatible unit normalization
 * - Regular price, sale price, discount %, Buy X Get Y Free, coupon & delivery rules
 * - Usable quantity & wastage % -> Effective price per standard unit
 * - Cheapest upfront vs Best overall value distinction
 * - Smart pack combination solver for a target quantity at minimum cost
 * - Price per use/serving/day + Monthly (30d) & Yearly (365d) cost projections
 * - Save, reuse, reset, Copy, WhatsApp, PDF & Excel in English and Telugu
 */
(function (global) {
  'use strict';

  const SAVED_CMP_KEY = 'agrocalc_price_compares_v1';

  const UNIT_META = {
    kg:     { family: 'weight',  factor: 1000, stdFactor: 1000, stdLabelEn: '1 kg',    stdLabelTe: '1 కిలో',   subFactor: 100, subLabelEn: '100 g',  subLabelTe: '100 గ్రా', labelEn: 'kg (Kilogram)',   labelTe: 'కిలో (kg)' },
    g:      { family: 'weight',  factor: 1,    stdFactor: 1000, stdLabelEn: '1 kg',    stdLabelTe: '1 కిలో',   subFactor: 100, subLabelEn: '100 g',  subLabelTe: '100 గ్రా', labelEn: 'g (Gram)',        labelTe: 'గ్రాము (g)' },
    l:      { family: 'volume',  factor: 1000, stdFactor: 1000, stdLabelEn: '1 Litre', stdLabelTe: '1 లీటరు',  subFactor: 100, subLabelEn: '100 ml', subLabelTe: '100 మి.లీ', labelEn: 'L (Litre)',       labelTe: 'లీటరు (L)' },
    ml:     { family: 'volume',  factor: 1,    stdFactor: 1000, stdLabelEn: '1 Litre', stdLabelTe: '1 లీటరు',  subFactor: 100, subLabelEn: '100 ml', subLabelTe: '100 మి.లీ', labelEn: 'ml (Millilitre)', labelTe: 'మి.లీ (ml)' },
    m:      { family: 'length',  factor: 100,  stdFactor: 100,  stdLabelEn: '1 Metre', stdLabelTe: '1 మీటరు',  subFactor: null, labelEn: 'm (Metre)',       labelTe: 'మీటరు (m)' },
    cm:     { family: 'length',  factor: 1,    stdFactor: 100,  stdLabelEn: '1 Metre', stdLabelTe: '1 మీటరు',  subFactor: null, labelEn: 'cm (Centimetre)', labelTe: 'సెం.మీ (cm)' },
    piece:  { family: 'count',   factor: 1,    stdFactor: 1,    stdLabelEn: '1 Piece', stdLabelTe: '1 పీసు',   subFactor: null, labelEn: 'Piece',           labelTe: 'పీసు (Piece)' },
    dozen:  { family: 'count',   factor: 12,   stdFactor: 1,    stdLabelEn: '1 Piece', stdLabelTe: '1 పీసు',   subFactor: null, labelEn: 'Dozen (12 pcs)',  labelTe: 'డజను (12)' },
    packet: { family: 'pack_packet', factor: 1, stdFactor: 1,   stdLabelEn: '1 Packet', stdLabelTe: '1 ప్యాకెట్', isDiscretePack: true, labelEn: 'Packet', labelTe: 'ప్యాకెట్' },
    box:    { family: 'pack_box',    factor: 1, stdFactor: 1,   stdLabelEn: '1 Box',    stdLabelTe: '1 బాక్స్',   isDiscretePack: true, labelEn: 'Box',    labelTe: 'బాక్స్' },
    bottle: { family: 'pack_bottle', factor: 1, stdFactor: 1,   stdLabelEn: '1 Bottle', stdLabelTe: '1 బాటిల్',   isDiscretePack: true, labelEn: 'Bottle', labelTe: 'బాటిల్' },
    custom: { family: 'custom',      factor: 1, stdFactor: 1,   stdLabelEn: '1 Unit',   stdLabelTe: '1 యూనిట్',   isDiscretePack: true, labelEn: 'Custom Unit', labelTe: 'కస్టమ్ యూనిట్' }
  };

  const PRESETS = [
    {
      id: 'groceries',
      labelEn: '🍚 Rice / Dal (3 Packs)',
      labelTe: '🍚 బియ్యం / పప్పు (3)',
      targetQty: 7,
      targetUnit: 'kg',
      useQty: 250,
      useUnit: 'g',
      usesPerDay: 2,
      items: [
        { name: '5 kg Family Pack', qty: 5, unit: 'kg', price: 320, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 },
        { name: '1 kg Loose Pack', qty: 1, unit: 'kg', price: 72, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 },
        { name: '2 kg Brand Pack', qty: 2, unit: 'kg', price: 150, salePrice: 138, discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 }
      ]
    },
    {
      id: 'oil_bogo',
      labelEn: '🌻 Oil (BOGO & Delivery)',
      labelTe: '🌻 నూనె (ఆఫర్ & డెలివరీ)',
      targetQty: 3,
      targetUnit: 'l',
      useQty: 30,
      useUnit: 'ml',
      usesPerDay: 2,
      items: [
        { name: '1 L Pouch (Buy 2 Get 1)', qty: 1, unit: 'l', price: 165, salePrice: '', discountPct: 0, buyX: 2, getY: 1, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 40, freeDelAbove: 300, wastagePct: 0 },
        { name: '500 ml Bottle (10% Off)', qty: 500, unit: 'ml', price: 85, salePrice: '', discountPct: 10, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 30, freeDelAbove: 200, wastagePct: 0 },
        { name: '2 L Jar (Coupon ₹25)', qty: 2, unit: 'l', price: 310, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 25, couponMode: 'flat', couponMin: 250, delivery: 0, freeDelAbove: 0, wastagePct: 0 }
      ]
    },
    {
      id: 'personal_care',
      labelEn: '🧴 Soap / Shampoo / Paste',
      labelTe: '🧴 సబ్బు / షాంపూ / పేస్ట్',
      targetQty: 300,
      targetUnit: 'g',
      useQty: 5,
      useUnit: 'g',
      usesPerDay: 2,
      items: [
        { name: 'Value Pack 150g', qty: 150, unit: 'g', price: 60, salePrice: 54, discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 },
        { name: 'Small Pack 75g', qty: 75, unit: 'g', price: 32, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 }
      ]
    },
    {
      id: 'fruits_waste',
      labelEn: '🥭 Fruits (Wastage Check)',
      labelTe: '🥭 పండ్లు (వృథా లెక్క)',
      targetQty: 2,
      targetUnit: 'kg',
      useQty: 200,
      useUnit: 'g',
      usesPerDay: 1,
      items: [
        { name: 'Loose Crate (15% Wastage)', qty: 2, unit: 'kg', price: 140, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 15 },
        { name: 'Sorted Fresh (2% Wastage)', qty: 1, unit: 'kg', price: 78, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 2 }
      ]
    },
    {
      id: 'cloth_thread',
      labelEn: '🧵 Cloth / Thread',
      labelTe: '🧵 బట్ట / దారం',
      targetQty: 6,
      targetUnit: 'm',
      useQty: 1,
      useUnit: 'm',
      usesPerDay: 1,
      items: [
        { name: '5m Bundle', qty: 5, unit: 'm', price: 220, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 },
        { name: '120cm Cut Piece', qty: 120, unit: 'cm', price: 65, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 }
      ]
    },
    {
      id: 'eggs_dozen',
      labelEn: '🥚 Eggs / Bananas',
      labelTe: '🥚 గుడ్లు / అరటిపండ్లు',
      targetQty: 18,
      targetUnit: 'piece',
      useQty: 2,
      useUnit: 'piece',
      usesPerDay: 1,
      items: [
        { name: '1 Dozen Pack', qty: 1, unit: 'dozen', price: 72, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 },
        { name: '6 Pieces Tray', qty: 6, unit: 'piece', price: 40, salePrice: '', discountPct: 0, buyX: 1, getY: 0, couponValue: 0, couponMode: 'flat', couponMin: 0, delivery: 0, freeDelAbove: 0, wastagePct: 0 }
      ]
    }
  ];

  const fmtInr = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return '₹0';
    return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  };

  function safeLSGet(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeLSSet(key, val) {
    try {
      global.localStorage?.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function evaluateOfferPack(item, idx, isTe) {
    const label = String(item.name || '').trim() || `Product ${String.fromCharCode(65 + idx)}`;
    const unitKey = String(item.unit || '').toLowerCase();
    const meta = UNIT_META[unitKey];
    const qty = Number(item.qty);
    const regularPrice = Number(item.price);
    const hasSale = item.salePrice !== '' && item.salePrice !== null && item.salePrice !== undefined;
    const salePrice = hasSale ? Number(item.salePrice) : null;
    const discountPct = item.discountPct === '' || item.discountPct == null ? 0 : Number(item.discountPct);
    const buyX = item.buyX === '' || item.buyX == null ? 1 : Number(item.buyX);
    const getY = item.getY === '' || item.getY == null ? 0 : Number(item.getY);
    const couponValue = item.couponValue === '' || item.couponValue == null ? 0 : Number(item.couponValue);
    const couponMode = item.couponMode === 'pct' ? 'pct' : 'flat';
    const couponMin = item.couponMin === '' || item.couponMin == null ? 0 : Number(item.couponMin);
    const delivery = item.delivery === '' || item.delivery == null ? 0 : Number(item.delivery);
    const freeDelAbove = item.freeDelAbove === '' || item.freeDelAbove == null ? 0 : Number(item.freeDelAbove);
    const wastagePct = item.wastagePct === '' || item.wastagePct == null ? 0 : Number(item.wastagePct);
    const customUnit = String(item.customUnit || '').trim();

    if (!meta) return { ok: false, reason: isTe ? `${label}: సరైన యూనిట్ ఎంచుకోండి.` : `${label}: Select a valid unit.` };
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, reason: isTe ? `${label}: పరిమాణం 0 కంటే ఎక్కువగా ఉండాలి.` : `${label}: Quantity must be greater than 0.` };
    if (!Number.isFinite(regularPrice) || regularPrice <= 0 || item.price === '' || item.price === null || item.price === undefined) {
      return { ok: false, reason: isTe ? `${label}: ధర (₹) 0 కంటే ఎక్కువగా నమోదు చేయండి.` : `${label}: Enter a valid regular price greater than ₹0.` };
    }
    if (hasSale && (!Number.isFinite(salePrice) || salePrice <= 0)) {
      return { ok: false, reason: isTe ? `${label}: సేల్ ధర 0 కంటే ఎక్కువగా ఉండాలి.` : `${label}: Sale price must be greater than ₹0.` };
    }
    if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct >= 100) {
      return { ok: false, reason: isTe ? `${label}: డిస్కౌంట్ 0% నుండి 99% మధ్య ఉండాలి.` : `${label}: Discount % must be between 0 and 99.` };
    }
    if (!Number.isFinite(buyX) || buyX < 1 || !Number.isInteger(buyX) || !Number.isFinite(getY) || getY < 0 || !Number.isInteger(getY)) {
      return { ok: false, reason: isTe ? `${label}: Buy X (కనీసం 1) & Get Y (0+) పూర్ణాంకాలుగా ఉండాలి.` : `${label}: Buy X (min 1) and Get Y (0+) must be whole numbers.` };
    }
    if (!Number.isFinite(couponValue) || couponValue < 0 || !Number.isFinite(couponMin) || couponMin < 0) {
      return { ok: false, reason: isTe ? `${label}: కూపన్ విలువ నెగటివ్ కాకూడదు.` : `${label}: Coupon value and minimum order cannot be negative.` };
    }
    if (!Number.isFinite(delivery) || delivery < 0 || !Number.isFinite(freeDelAbove) || freeDelAbove < 0) {
      return { ok: false, reason: isTe ? `${label}: డెలివరీ ఛార్జీ నెగటివ్ కాకూడదు.` : `${label}: Delivery charge cannot be negative.` };
    }
    if (!Number.isFinite(wastagePct) || wastagePct < 0 || wastagePct >= 95) {
      return { ok: false, reason: isTe ? `${label}: వృథా శాతం 0% నుండి 94% మధ్య ఉండాలి.` : `${label}: Wastage % must be between 0 and 94.` };
    }
    if (unitKey === 'custom' && !customUnit) {
      return { ok: false, reason: isTe ? `${label}: కస్టమ్ యూనిట్ పేరు నమోదు చేయండి.` : `${label}: Enter a custom unit name (e.g. roll, spool).` };
    }

    // Active pack price before coupon/delivery
    const activeStickerPrice = hasSale ? salePrice : regularPrice;
    const afterPctDiscount = activeStickerPrice * (1 - discountPct / 100);
    const totalPacksInOffer = buyX + getY;
    const bundleSubtotal = afterPctDiscount * buyX;

    // Coupon eligibility check
    const couponEligible = couponValue > 0 && bundleSubtotal >= couponMin;
    const couponSaved = couponEligible
      ? (couponMode === 'pct' ? bundleSubtotal * Math.min(99, couponValue) / 100 : Math.min(bundleSubtotal, couponValue))
      : 0;
    const afterCoupon = Math.max(0, bundleSubtotal - couponSaved);

    // Delivery eligibility check
    const freeDeliveryApplied = delivery > 0 && freeDelAbove > 0 && afterCoupon >= freeDelAbove;
    const deliveryApplied = freeDeliveryApplied ? 0 : delivery;
    const finalPayable = afterCoupon + deliveryApplied;

    if (finalPayable <= 0) {
      return { ok: false, reason: isTe ? `${label}: తుది చెల్లింపు ధర ₹0 కంటే ఎక్కువగా ఉండాలి.` : `${label}: Final payable price after discounts must exceed ₹0.` };
    }

    const grossBaseQty = qty * meta.factor * totalPacksInOffer;
    const usableBaseQty = grossBaseQty * (1 - wastagePct / 100);
    const bogoNote = getY > 0
      ? (isTe ? `Buy ${buyX} Get ${getY} ఉచితం (${totalPacksInOffer} ప్యాక్‌లకు చెల్లింపు)` : `Buy ${buyX} Get ${getY} Free (requires ${buyX} paid packs = ${totalPacksInOffer} total)`)
      : null;

    return {
      ok: true,
      index: idx,
      slot: String.fromCharCode(65 + idx),
      name: label,
      qty,
      unit: unitKey,
      customUnit,
      meta,
      regularPrice,
      salePrice,
      discountPct,
      buyX,
      getY,
      totalPacksInOffer,
      bundleSubtotal,
      couponValue,
      couponMode,
      couponMin,
      couponEligible,
      couponIneligibleMsg: couponValue > 0 && !couponEligible
        ? (isTe ? `కూపన్ వర్తించదు (కనీస ఆర్డర్ ${fmtInr(couponMin)})` : `Coupon ineligible (min order ${fmtInr(couponMin)})`)
        : null,
      couponSaved,
      delivery,
      freeDelAbove,
      deliveryApplied,
      freeDeliveryApplied,
      finalPayable,
      grossBaseQty,
      usableBaseQty,
      wastagePct,
      bogoNote,
      // Single-pack marginal info for Smart Combo Solver
      singlePackPaidPrice: afterPctDiscount,
      singlePackGrossBaseQty: qty * meta.factor,
      singlePackUsableBaseQty: qty * meta.factor * (1 - wastagePct / 100)
    };
  }

  function solvePackCombo(products, targetQtyRaw, targetUnitKey, isTe) {
    const tQty = Number(targetQtyRaw);
    const tMeta = UNIT_META[String(targetUnitKey || '').toLowerCase()];
    if (!Number.isFinite(tQty) || tQty <= 0 || !tMeta) {
      return { ok: false, reason: isTe ? 'సరైన లక్ష్య పరిమాణం నమోదు చేయండి.' : 'Enter a valid target quantity (> 0).' };
    }
    if (!products.length || tMeta.family !== products[0].meta.family) {
      return {
        ok: false,
        reason: isTe ? 'లక్ష్య యూనిట్ ఉత్పత్తుల యూనిట్‌తో సరిపోలడం లేదు.' : 'Target quantity unit is incompatible with product units.'
      };
    }

    const targetBase = tQty * tMeta.factor;

    // Build discrete purchasable units for each product:
    // If BOGO (getY > 0), you can buy in bundles of (buyX + getY) packs at bundleSubtotal, OR single packs at singlePackPaidPrice.
    // To keep solver fast and exact for everyday counts (up to 25 units per option), search combinations cleanly.
    const options = products.map((p) => {
      const unitQty = p.getY > 0 ? p.usableBaseQty : p.singlePackUsableBaseQty;
      const unitCost = p.getY > 0 ? p.bundleSubtotal : p.singlePackPaidPrice;
      const maxCount = Math.min(25, Math.ceil(targetBase / Math.max(1e-6, unitQty)) + 1);
      return { p, unitQty, unitCost, maxCount };
    });

    let best = null;

    const evalCombo = (counts) => {
      let totalUsable = 0;
      let totalGross = 0;
      let subtotal = 0;
      let totalDelivery = 0;
      const breakdown = [];

      for (let i = 0; i < counts.length; i++) {
        const c = counts[i];
        if (c <= 0) continue;
        const opt = options[i];
        const p = opt.p;
        const packs = c * (p.getY > 0 ? p.totalPacksInOffer : 1);
        const sub = c * opt.unitCost;
        // Apply coupon if eligible for this product's subtotal
        const coupOk = p.couponValue > 0 && sub >= p.couponMin;
        const coupSave = coupOk
          ? (p.couponMode === 'pct' ? sub * Math.min(99, p.couponValue) / 100 : Math.min(sub, p.couponValue))
          : 0;
        const afterCoup = Math.max(0, sub - coupSave);
        const delFee = (p.delivery > 0 && !(p.freeDelAbove > 0 && afterCoup >= p.freeDelAbove)) ? p.delivery : 0;

        subtotal += afterCoup;
        totalDelivery += delFee;
        totalUsable += c * opt.unitQty;
        totalGross += packs * p.singlePackGrossBaseQty;
        breakdown.push({ name: p.name, packs, unitLabel: p.unit === 'custom' ? p.customUnit : p.unit, qtyPerPack: p.qty, cost: afterCoup + delFee });
      }

      if (totalUsable + 1e-6 < targetBase) return;
      const totalCost = subtotal + totalDelivery;
      if (!best || totalCost < best.totalCost - 0.01 || (Math.abs(totalCost - best.totalCost) <= 0.01 && totalUsable < best.totalUsable)) {
        best = { totalCost, totalUsable, totalGross, excessBase: Math.max(0, totalUsable - targetBase), breakdown };
      }
    };

    // Bounded recursive search (with 2-5 products and smart pruning)
    const counts = new Array(options.length).fill(0);
    const search = (idx, curQty, curCost) => {
      if (curQty + 1e-6 >= targetBase) {
        evalCombo(counts);
        return;
      }
      if (best && curCost > best.totalCost * 1.15) return; // gentle prune (allows coupon threshold jumps)
      if (idx >= options.length) return;

      // Single-option fast bound when at last product
      if (idx === options.length - 1) {
        const need = Math.max(0, targetBase - curQty);
        const neededCnt = Math.ceil(need / Math.max(1e-6, options[idx].unitQty));
        if (neededCnt <= options[idx].maxCount) {
          counts[idx] = neededCnt;
          evalCombo(counts);
          counts[idx] = 0;
        }
        return;
      }

      const maxC = options[idx].maxCount;
      for (let c = 0; c <= maxC; c++) {
        counts[idx] = c;
        search(idx + 1, curQty + c * options[idx].unitQty, curCost + c * options[idx].unitCost);
        if (curQty + c * options[idx].unitQty >= targetBase) break;
      }
      counts[idx] = 0;
    };

    // Guard total search depth for 4-5 products by prioritizing top 3 lowest-unit-price options + single-product baselines
    if (options.length <= 3) {
      search(0, 0, 0);
    } else {
      const sortedIdx = options.map((o, i) => ({ i, rate: o.unitCost / o.unitQty })).sort((a, b) => a.rate - b.rate);
      // Try single-product baselines for all 5
      for (let i = 0; i < options.length; i++) {
        const c = Math.ceil(targetBase / Math.max(1e-6, options[i].unitQty));
        const arr = new Array(options.length).fill(0);
        arr[i] = c;
        evalCombo(arr);
      }
      // Search combinations across top 3 cheapest rate options
      const topSet = new Set(sortedIdx.slice(0, 3).map((x) => x.i));
      const searchTop = (idx, curQty, curCost) => {
        if (curQty + 1e-6 >= targetBase) { evalCombo(counts); return; }
        if (idx >= options.length) return;
        if (!topSet.has(idx)) { searchTop(idx + 1, curQty, curCost); return; }
        for (let c = 0; c <= options[idx].maxCount; c++) {
          counts[idx] = c;
          searchTop(idx + 1, curQty + c * options[idx].unitQty, curCost + c * options[idx].unitCost);
          if (curQty + c * options[idx].unitQty >= targetBase) break;
        }
        counts[idx] = 0;
      };
      searchTop(0, 0, 0);
    }

    if (!best) {
      return { ok: false, reason: isTe ? 'లక్ష్య పరిమాణానికి సరిపడే ప్యాక్ కలయిక కనుగొనబడలేదు.' : 'Target quantity exceeds single-order solver range (max 25 packs per option).' };
    }

    const baseFactor = products[0].meta.stdFactor;
    const stdUnit = products[0].meta.family === 'custom'
      ? `1 ${products[0].customUnit}`
      : (isTe ? products[0].meta.stdLabelTe : products[0].meta.stdLabelEn);

    return {
      ok: true,
      totalCost: best.totalCost,
      totalUsableStd: best.totalUsable / baseFactor,
      excessStd: best.excessBase / baseFactor,
      stdUnit,
      breakdown: best.breakdown
    };
  }

  function analyzeComparison(rawItems, opts = {}, isTe = false) {
    if (!Array.isArray(rawItems) || rawItems.length < 2) {
      return { ok: false, reason: isTe ? 'పోల్చడానికి కనీసం 2 ఉత్పత్తులు నమోదు చేయండి.' : 'Enter at least 2 products to compare.' };
    }
    if (rawItems.length > 5) {
      return { ok: false, reason: isTe ? 'గరిష్టంగా 5 ఉత్పత్తుల వరకు మాత్రమే పోల్చగలరు.' : 'You can compare up to 5 products at a time.' };
    }

    const parsed = [];
    for (let i = 0; i < rawItems.length; i++) {
      const ev = evaluateOfferPack(rawItems[i] || {}, i, isTe);
      if (!ev.ok) return { ok: false, invalidIndex: i, reason: ev.reason };
      parsed.push(ev);
    }

    const firstFamily = parsed[0].meta.family;
    const firstCustom = parsed[0].customUnit.toLowerCase();
    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i].meta.family !== firstFamily) {
        return {
          ok: false,
          incompatible: true,
          reason: isTe
            ? `అనుకూల యూనిట్లు కావు: "${parsed[0].name}" (${parsed[0].unit}) మరియు "${parsed[i].name}" (${parsed[i].unit}) వేర్వేరు కొలతలు. ఒకే రకమైన యూనిట్లు ఎంచుకోండి.`
            : `Cannot fairly compare incompatible units: "${parsed[0].name}" (${parsed[0].unit}) vs "${parsed[i].name}" (${parsed[i].unit}). Please use compatible units (e.g., kg/g, L/ml, m/cm).`
        };
      }
      if (firstFamily === 'custom' && parsed[i].customUnit.toLowerCase() !== firstCustom) {
        return {
          ok: false,
          incompatible: true,
          reason: isTe
            ? `కస్టమ్ యూనిట్లు వేరుగా ఉన్నాయి ("${parsed[0].customUnit}" vs "${parsed[i].customUnit}").`
            : `Custom units do not match ("${parsed[0].customUnit}" vs "${parsed[i].customUnit}").`
        };
      }
    }

    const baseMeta = parsed[0].meta;
    const stdUnitLabel = firstFamily === 'custom'
      ? `1 ${parsed[0].customUnit}`
      : (isTe ? baseMeta.stdLabelTe : baseMeta.stdLabelEn);
    const subUnitLabel = baseMeta.subFactor ? (isTe ? baseMeta.subLabelTe : baseMeta.subLabelEn) : null;

    // Optional usage/serving metrics
    const useQty = Number(opts.useQty || 0);
    const useUnitMeta = UNIT_META[String(opts.useUnit || parsed[0].unit).toLowerCase()];
    const usesPerDay = Number(opts.usesPerDay || 0);
    const usageValid = Number.isFinite(useQty) && useQty > 0 && useUnitMeta && useUnitMeta.family === firstFamily;
    const useBaseQty = usageValid ? useQty * useUnitMeta.factor : null;

    const rows = parsed.map((p) => {
      const grossUnitPrice = (p.finalPayable / p.grossBaseQty) * baseMeta.stdFactor;
      const effectiveUnitPrice = (p.finalPayable / p.usableBaseQty) * baseMeta.stdFactor;
      const subUnitPrice = baseMeta.subFactor ? (p.finalPayable / p.usableBaseQty) * baseMeta.subFactor : null;
      const totalUses = usageValid ? (p.usableBaseQty / useBaseQty) : null;
      const pricePerUse = totalUses && totalUses > 0 ? (p.finalPayable / totalUses) : null;
      const pricePerDay = pricePerUse !== null && Number.isFinite(usesPerDay) && usesPerDay > 0 ? pricePerUse * usesPerDay : null;
      const monthlyCost = pricePerDay !== null ? pricePerDay * 30 : null;
      const yearlyCost = pricePerDay !== null ? pricePerDay * 365 : null;
      return {
        ...p,
        grossUnitPrice,
        unitPrice: effectiveUnitPrice,
        subUnitPrice,
        totalUses,
        pricePerUse,
        pricePerDay,
        monthlyCost,
        yearlyCost
      };
    });

    const sortedByValue = rows.slice().sort((a, b) => a.unitPrice - b.unitPrice);
    const sortedByPayable = rows.slice().sort((a, b) => a.finalPayable - b.finalPayable);
    const bestValue = sortedByValue[0];
    const costliest = sortedByValue[sortedByValue.length - 1];
    const cheapestUpfront = sortedByPayable[0];

    const isTie = Math.abs(costliest.unitPrice - bestValue.unitPrice) < 0.005;
    const savingsPerUnit = isTie ? 0 : (costliest.unitPrice - bestValue.unitPrice);
    const savingsPct = isTie || costliest.unitPrice <= 0 ? 0 : ((savingsPerUnit / costliest.unitPrice) * 100);
    const equivalentSavings = isTie ? 0 : (costliest.finalPayable - (bestValue.unitPrice * (costliest.usableBaseQty / baseMeta.stdFactor)));
    const yearlySavings = bestValue.yearlyCost !== null && costliest.yearlyCost !== null ? Math.max(0, costliest.yearlyCost - bestValue.yearlyCost) : 0;

    const cheapestDiffersFromBest = !isTie && cheapestUpfront.index !== bestValue.index;

    const enrichedRows = rows.map((r) => {
      const extraPct = bestValue.unitPrice > 0 ? ((r.unitPrice - bestValue.unitPrice) / bestValue.unitPrice) * 100 : 0;
      const isWinner = !isTie && Math.abs(r.unitPrice - bestValue.unitPrice) < 0.005;
      const isUpfrontLowest = cheapestDiffersFromBest && r.index === cheapestUpfront.index;
      return { ...r, isWinner, isUpfrontLowest, extraPct };
    });

    const packWarning = baseMeta.isDiscretePack
      ? (isTe
        ? `గమనిక: ప్రతి ${stdUnitLabel} ఒకే పరిమాణంలో ఉందని భావించి పోల్చబడింది. ప్యాకెట్ పరిమాణాలు వేరుగా ఉంటే నికర బరువు (g/kg) లేదా పరిమాణం (ml/L) నమోదు చేయండి.`
        : `Note: Comparing ${stdUnitLabel} packs assumes equal net size per pack. Enter weight (g/kg) or volume (ml/L) if pack sizes differ.`)
      : null;

    let combo = null;
    if (opts.targetQty !== undefined && opts.targetQty !== '' && Number(opts.targetQty) > 0) {
      combo = solvePackCombo(parsed, opts.targetQty, opts.targetUnit || parsed[0].unit, isTe);
    }

    const explanation = isTie
      ? (isTe
        ? `అన్ని ఉత్పత్తుల ప్రభావవంతమైన ధర ${stdUnitLabel} కు సమానంగా (${fmtInr(bestValue.unitPrice)}) ఉంది.`
        : `All products have the exact same effective cost of ${fmtInr(bestValue.unitPrice)} per ${stdUnitLabel}.`)
      : (isTe
        ? `${bestValue.name} (తుది చెల్లింపు ${fmtInr(bestValue.finalPayable)} → ${fmtInr(bestValue.unitPrice)}/${stdUnitLabel}) అత్యుత్తమ విలువ! ${costliest.name} తో పోలిస్తే ${stdUnitLabel} కు ${fmtInr(savingsPerUnit)} (${savingsPct.toFixed(1)}%) ఆదా.${cheapestDiffersFromBest ? ` గమనిక: ${cheapestUpfront.name} తక్కువ ధరకు (${fmtInr(cheapestUpfront.finalPayable)}) వస్తున్నా, ${stdUnitLabel} ప్రకారం ${bestValue.name} ఎక్కువ ఆదా ఇస్తుంది.` : ''}`
        : `${bestValue.name} (final payable ${fmtInr(bestValue.finalPayable)} → ${fmtInr(bestValue.unitPrice)} per ${stdUnitLabel}) is the best overall value! Saves ${fmtInr(savingsPerUnit)} per ${stdUnitLabel} (${savingsPct.toFixed(1)}% cheaper) vs ${costliest.name}.${cheapestDiffersFromBest ? ` Note: ${cheapestUpfront.name} has the lowest upfront bill (${fmtInr(cheapestUpfront.finalPayable)}), while ${bestValue.name} gives the lowest cost per ${stdUnitLabel}.` : ''}`);

    return {
      ok: true,
      isTie,
      stdUnitLabel,
      subUnitLabel,
      cheapest: bestValue,
      bestValue,
      cheapestUpfront,
      cheapestDiffersFromBest,
      costliest,
      savingsPerUnit,
      savingsPct,
      equivalentSavings,
      yearlySavings,
      packWarning,
      usageValid,
      combo,
      explanation,
      rows: enrichedRows
    };
  }

  // Backward-compatible simple alias
  function compareProducts(rawItems, isTe = false) {
    return analyzeComparison(rawItems, {}, isTe);
  }

  function injectPriceCompareCard() {
    if (typeof document === 'undefined') return;
    const grid = document.querySelector('.dashboard-category[data-region-group="india"] .tools-grid');
    if (!grid) return;
    const isTe = global.STATE?.lang === 'te';
    let card = grid.querySelector('.tool-card[data-open="tool-price-compare"]');
    if (!card) {
      card = document.createElement('div');
      card.className = 'tool-card';
      card.setAttribute('data-open', 'tool-price-compare');
      card.setAttribute('data-cat', 'conv');
      card.setAttribute('data-subcat', 'Daily Shopping & Value');
      card.setAttribute('data-keywords', 'price compare cheaper best value groceries rice oil soap thread bogo coupon delivery wastage ధరల పోలిక చవక');
      const slug = (global.AGRO_SEO_ROUTES && global.AGRO_SEO_ROUTES['tool-price-compare']) || 'price-comparison-calculator';
      card.innerHTML = `
        <div class="tool-card-icon tool-svg-badge"></div>
        <div class="tool-card-info">
          <h4></h4>
          <p></p>
        </div>
        <a href="/${slug}" class="arrow-indicator" data-open="tool-price-compare" aria-label="Open Price Comparison Calculator">➔</a>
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
      ? '2–5 ఉత్పత్తులు, ఆఫర్లు (BOGO, కూపన్), డెలివరీ, వృథా, రోజువారీ/సంవత్సర ఖర్చు & స్మార్ట్ ప్యాక్ కలయిక.'
      : 'Compare 2–5 packs with offers (BOGO, coupons, delivery), wastage, usage cost & smart pack combo.';
  }

  function makeEmptyProduct(unit = 'kg') {
    return {
      name: '', qty: '', unit, customUnit: '', price: '',
      salePrice: '', discountPct: 0, buyX: 1, getY: 0,
      couponValue: 0, couponMode: 'flat', couponMin: 0,
      delivery: 0, freeDelAbove: 0, wastagePct: 0
    };
  }

  function renderPriceCompare(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const esc = global.escapeHtml || ((s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    let state = {
      count: 2,
      proMode: false,
      targetQty: 7,
      targetUnit: 'kg',
      useQty: 250,
      useUnit: 'g',
      usesPerDay: 2,
      items: [
        { ...makeEmptyProduct('kg'), name: '5 kg Family Pack', qty: 5, price: 320 },
        { ...makeEmptyProduct('kg'), name: '1 kg Loose Pack', qty: 1, price: 72 },
        { ...makeEmptyProduct('kg'), name: '2 kg Brand Pack', qty: 2, price: 150, salePrice: 138 },
        { ...makeEmptyProduct('kg'), name: 'Product D', qty: 1, price: 70 },
        { ...makeEmptyProduct('kg'), name: 'Product E', qty: 3, price: 205 }
      ]
    };

    const unitOptionsHtml = (selected) =>
      Object.entries(UNIT_META).map(([k, m]) =>
        `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(isTe ? m.labelTe : m.labelEn)}</option>`
      ).join('');

    const paintShell = () => {
      const savedList = safeLSGet(SAVED_CMP_KEY) || [];
      container.innerHTML = `
        <div class="tool-detail-card">
          <div class="calc-two-panel">
            <div class="calc-panel-left">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                <div>
                  <h2 style="margin-bottom:2px !important;">${isTe ? 'ధరల పోలిక – ఏది చవక?' : 'Daily-Life Price Comparison – Which Is Cheaper?'}</h2>
                  <p style="margin-bottom:0 !important;">${isTe ? '2 నుండి 5 ఉత్పత్తులను సులభంగా పోల్చి నిజమైన ఆదా కనుగొనండి.' : 'Compare 2–5 products across units, offers, wastage & usage.'}</p>
                </div>
                <div style="display:inline-flex; padding:3px; border-radius:8px; background:var(--pill); border:1px solid var(--card-border);">
                  <button type="button" id="pc-mode-simple" class="preset-pill" style="min-height:30px !important; padding:4px 10px !important; border:none !important; ${!state.proMode ? 'background:var(--green) !important; color:#fff !important;' : 'background:transparent !important;'}">${isTe ? 'సింపుల్' : 'Simple'}</button>
                  <button type="button" id="pc-mode-pro" class="preset-pill" style="min-height:30px !important; padding:4px 10px !important; border:none !important; ${state.proMode ? 'background:var(--green) !important; color:#fff !important;' : 'background:transparent !important;'}">${isTe ? 'ప్రో ఆఫర్లు' : 'Pro Offers'}</button>
                </div>
              </div>

              <div class="preset-row" aria-label="Everyday category examples">
                ${PRESETS.map((p) => `<button type="button" class="preset-pill" data-pc-preset="${p.id}">${esc(isTe ? p.labelTe : p.labelEn)}</button>`).join('')}
              </div>

              <div id="pc-products-list" style="display:flex; flex-direction:column; gap:10px;">
                ${state.items.slice(0, state.count).map((item, idx) => {
                  const slot = String.fromCharCode(65 + idx);
                  const hasAdv = Boolean(item.salePrice || Number(item.discountPct) > 0 || Number(item.getY) > 0 || Number(item.couponValue) > 0 || Number(item.delivery) > 0 || Number(item.wastagePct) > 0);
                  return `
                    <div class="pc-product-box" data-pc-idx="${idx}" style="background:var(--card); border:1px solid var(--card-border); border-radius:10px; padding:12px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <strong style="font-size:0.88rem; color:var(--ink);">${isTe ? `ఉత్పత్తి ${slot}` : `Product ${slot}`}</strong>
                        ${idx >= 2 ? `<button type="button" class="preset-pill" data-pc-remove="${idx}" style="min-height:26px; padding:2px 8px; font-size:0.74rem;">✕ ${isTe ? 'తొలగించు' : 'Remove'}</button>` : ''}
                      </div>
                      <div class="form-group" style="margin-bottom:8px !important;">
                        <label for="pc-name-${idx}">${isTe ? 'ఉత్పత్తి / బ్రాండ్ పేరు' : 'Product / Brand Name (Optional)'}</label>
                        <input type="text" id="pc-name-${idx}" class="form-control" value="${esc(item.name)}" placeholder="e.g. Brand ${slot}">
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
                          <label for="pc-price-${idx}">${isTe ? 'ధర (₹)' : 'Regular Price (₹)'}</label>
                          <input type="number" inputmode="decimal" id="pc-price-${idx}" class="form-control" value="${item.price}" min="0" step="any">
                        </div>
                      </div>
                      <div class="form-group" id="pc-custom-wrap-${idx}" style="margin-top:8px; margin-bottom:0 !important; display:${item.unit === 'custom' ? 'block' : 'none'};">
                        <label for="pc-custom-${idx}">${isTe ? 'కస్టమ్ యూనిట్ పేరు' : 'Custom Unit Name'}</label>
                        <input type="text" id="pc-custom-${idx}" class="form-control" value="${esc(item.customUnit || '')}" placeholder="e.g. roll, spool, sachet">
                      </div>

                      <details ${hasAdv ? 'open' : ''} style="margin-top:8px; border-top:1px dashed var(--card-border); padding-top:8px; display:${state.proMode ? 'block' : 'none'};">
                        <summary style="cursor:pointer; font-size:0.78rem; font-weight:600; color:var(--green);">
                          + ${isTe ? 'ఆఫర్లు (సేల్, BOGO, కూపన్, డెలివరీ & వృథా)' : 'Offers (Sale, BOGO, Coupon, Delivery & Wastage)'}
                        </summary>
                        <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; margin-top:8px;">
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-sale-${idx}">${isTe ? 'సేల్ ధర (₹, ఐచ్ఛికం)' : 'Sale Price (₹, Opt)'}</label>
                            <input type="number" inputmode="decimal" id="pc-sale-${idx}" class="form-control" value="${item.salePrice}" min="0" step="any" placeholder="Same as regular">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-disc-${idx}">${isTe ? 'డిస్కౌంట్ (%)' : 'Discount (%)'}</label>
                            <input type="number" inputmode="decimal" id="pc-disc-${idx}" class="form-control" value="${item.discountPct}" min="0" max="99" step="0.5">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-buyx-${idx}">${isTe ? 'Buy X (కొనేవి)' : 'Buy X (Paid)'}</label>
                            <input type="number" inputmode="numeric" id="pc-buyx-${idx}" class="form-control" value="${item.buyX}" min="1" step="1">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-gety-${idx}">${isTe ? 'Get Y Free (ఉచితం)' : 'Get Y Free'}</label>
                            <input type="number" inputmode="numeric" id="pc-gety-${idx}" class="form-control" value="${item.getY}" min="0" step="1">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-coup-${idx}">${isTe ? 'కూపన్ (₹ / %)' : 'Coupon Discount'}</label>
                            <div style="display:flex; gap:4px;">
                              <input type="number" inputmode="decimal" id="pc-coup-${idx}" class="form-control" value="${item.couponValue}" min="0" step="any">
                              <select id="pc-coupmode-${idx}" class="select-control" style="max-width:74px;">
                                <option value="flat" ${item.couponMode === 'flat' ? 'selected' : ''}>₹</option>
                                <option value="pct" ${item.couponMode === 'pct' ? 'selected' : ''}>%</option>
                              </select>
                            </div>
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-cmin-${idx}">${isTe ? 'కూపన్ కనీస ఆర్డర్ (₹)' : 'Coupon Min Order (₹)'}</label>
                            <input type="number" inputmode="decimal" id="pc-cmin-${idx}" class="form-control" value="${item.couponMin}" min="0" step="any">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-del-${idx}">${isTe ? 'డెలివరీ ఛార్జీ (₹)' : 'Delivery Fee (₹)'}</label>
                            <input type="number" inputmode="decimal" id="pc-del-${idx}" class="form-control" value="${item.delivery}" min="0" step="any">
                          </div>
                          <div class="form-group" style="margin-bottom:0 !important;">
                            <label for="pc-fdel-${idx}">${isTe ? 'ఉచిత డెలివరీ ≥ (₹)' : 'Free Delivery ≥ (₹)'}</label>
                            <input type="number" inputmode="decimal" id="pc-fdel-${idx}" class="form-control" value="${item.freeDelAbove}" min="0" step="any">
                          </div>
                        </div>
                        <div class="form-group" style="margin-top:8px; margin-bottom:0 !important;">
                          <label for="pc-waste-${idx}">${isTe ? 'వృథా / తొక్క % (Wastage %)' : 'Wastage / Unusable % (Peel, Spoilage)'}</label>
                          <input type="number" inputmode="decimal" id="pc-waste-${idx}" class="form-control" value="${item.wastagePct}" min="0" max="94" step="1">
                        </div>
                      </details>
                    </div>
                  `;
                }).join('')}
              </div>

              <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
                ${state.count < 5 ? `<button type="button" class="preset-pill" id="btn-pc-add">+ ${isTe ? `ఉత్పత్తి ${String.fromCharCode(65 + state.count)} కలపండి` : `Add Product ${String.fromCharCode(65 + state.count)}`} (${state.count}/5)</button>` : ''}
                <button type="button" class="preset-pill" id="btn-pc-reset">↺ ${isTe ? 'రీసెట్' : 'Reset'}</button>
              </div>

              <!-- Smart Pack Combo & Daily Consumption Settings -->
              <details style="margin-top:12px; background:var(--card); border:1px solid var(--card-border); border-radius:10px; padding:12px; display:${state.proMode ? 'block' : 'none'};">
                <summary style="cursor:pointer; font-size:0.84rem; font-weight:700; color:var(--ink);">
                  🧮 ${isTe ? 'స్మార్ట్ ప్యాక్ కలయిక & రోజువారీ వినియోగం (నెల/సంవత్సర ఖర్చు)' : 'Smart Pack Combo & Usage Cost (Day / Month / Year)'}
                </summary>
                <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; margin-top:10px;">
                  <div class="form-group" style="margin-bottom:0 !important;">
                    <label for="pc-target-qty">${isTe ? 'కావలసిన మొత్తం పరిమాణం' : 'Target Quantity Needed'}</label>
                    <input type="number" inputmode="decimal" id="pc-target-qty" class="form-control" value="${state.targetQty}" min="0" step="any">
                  </div>
                  <div class="form-group" style="margin-bottom:0 !important;">
                    <label for="pc-target-unit">${isTe ? 'లక్ష్య యూనిట్' : 'Target Unit'}</label>
                    <select id="pc-target-unit" class="select-control">${unitOptionsHtml(state.targetUnit)}</select>
                  </div>
                  <div class="form-group" style="margin-bottom:0 !important;">
                    <label for="pc-use-qty">${isTe ? 'ఒక్కసారి వాడకం పరిమాణం' : 'Qty per Use / Serving'}</label>
                    <input type="number" inputmode="decimal" id="pc-use-qty" class="form-control" value="${state.useQty}" min="0" step="any">
                  </div>
                  <div class="form-group" style="margin-bottom:0 !important;">
                    <label for="pc-use-unit">${isTe ? 'వాడకం యూనిట్' : 'Usage Unit'}</label>
                    <select id="pc-use-unit" class="select-control">${unitOptionsHtml(state.useUnit)}</select>
                  </div>
                </div>
                <div class="form-group" style="margin-top:8px; margin-bottom:0 !important;">
                  <label for="pc-uses-day">${isTe ? 'రోజుకు ఎన్ని సార్లు వాడతారు?' : 'Uses / Servings per Day'}</label>
                  <input type="number" inputmode="decimal" id="pc-uses-day" class="form-control" value="${state.usesPerDay}" min="0" step="0.5">
                </div>
              </details>

              ${savedList.length ? `
                <div style="margin-top:12px; background:var(--card); border:1px solid var(--card-border); border-radius:10px; padding:10px 12px;">
                  <strong style="font-size:0.8rem; color:var(--muted); display:block; margin-bottom:6px;">${isTe ? 'సేవ్ చేసిన పోలికలు (క్లిక్ చేసి వాడండి):' : 'Saved Comparisons (Click to Reuse):'}</strong>
                  <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    ${savedList.map((s, si) => `
                      <span style="display:inline-flex; align-items:center; gap:4px;">
                        <button type="button" class="preset-pill" data-pc-load="${si}" style="font-size:0.75rem;">${esc(s.title)}</button>
                        <button type="button" class="preset-pill" data-pc-del="${si}" aria-label="Delete saved comparison" style="min-height:28px; padding:2px 6px; font-size:0.72rem;">✕</button>
                      </span>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>

            <div class="calc-panel-right">
              <div class="calc-panel-right-header">${isTe ? 'షాపింగ్ విశ్లేషణ & ఫలితం' : 'Comparison & Value Intelligence'}</div>
              <div class="result-box" id="pc-result-box"></div>
            </div>
          </div>
        </div>
      `;

      wireInputs();
      recompute();
    };

    const readInputs = () => {
      state.targetQty = document.getElementById('pc-target-qty')?.value ?? '';
      state.targetUnit = document.getElementById('pc-target-unit')?.value ?? 'kg';
      state.useQty = document.getElementById('pc-use-qty')?.value ?? '';
      state.useUnit = document.getElementById('pc-use-unit')?.value ?? 'g';
      state.usesPerDay = document.getElementById('pc-uses-day')?.value ?? '';

      for (let i = 0; i < state.count; i++) {
        const it = state.items[i];
        it.name = document.getElementById(`pc-name-${i}`)?.value ?? '';
        it.qty = document.getElementById(`pc-qty-${i}`)?.value ?? '';
        it.unit = document.getElementById(`pc-unit-${i}`)?.value ?? 'kg';
        it.customUnit = document.getElementById(`pc-custom-${i}`)?.value ?? '';
        it.price = document.getElementById(`pc-price-${i}`)?.value ?? '';
        it.salePrice = document.getElementById(`pc-sale-${i}`)?.value ?? '';
        it.discountPct = document.getElementById(`pc-disc-${i}`)?.value ?? 0;
        it.buyX = document.getElementById(`pc-buyx-${i}`)?.value ?? 1;
        it.getY = document.getElementById(`pc-gety-${i}`)?.value ?? 0;
        it.couponValue = document.getElementById(`pc-coup-${i}`)?.value ?? 0;
        it.couponMode = document.getElementById(`pc-coupmode-${i}`)?.value ?? 'flat';
        it.couponMin = document.getElementById(`pc-cmin-${i}`)?.value ?? 0;
        it.delivery = document.getElementById(`pc-del-${i}`)?.value ?? 0;
        it.freeDelAbove = document.getElementById(`pc-fdel-${i}`)?.value ?? 0;
        it.wastagePct = document.getElementById(`pc-waste-${i}`)?.value ?? 0;
        const cw = document.getElementById(`pc-custom-wrap-${i}`);
        if (cw) cw.style.display = it.unit === 'custom' ? 'block' : 'none';
      }
    };

    const recompute = () => {
      const box = document.getElementById('pc-result-box');
      if (!box) return;
      const res = analyzeComparison(state.items.slice(0, state.count), {
        targetQty: state.targetQty,
        targetUnit: state.targetUnit,
        useQty: state.useQty,
        useUnit: state.useUnit,
        usesPerDay: state.usesPerDay
      }, isTe);

      if (!res.ok) {
        box.innerHTML = `
          <div style="padding:14px; border-radius:10px; border:1px solid #FECACA; background:#FEF2F2; color:#991B1B; font-size:0.88rem; line-height:1.5;">
            <strong>⚠️ ${res.incompatible ? (isTe ? 'పోల్చడం సాధ్యం కాదు' : 'Cannot Compare Fairly') : (isTe ? 'వివరాలు సరిచూసుకోండి' : 'Check Input')}</strong>
            <div style="margin-top:4px;">${esc(res.reason)}</div>
          </div>
        `;
        return;
      }

      const heroTitle = res.isTie ? (isTe ? 'సమాన విలువ!' : 'Equal Value (Tie)') : res.bestValue.name;
      const heroSub = res.isTie
        ? `${fmtInr(res.bestValue.unitPrice)} / ${res.stdUnitLabel}`
        : (isTe
          ? `${fmtInr(res.bestValue.unitPrice)} / ${res.stdUnitLabel} • ${res.savingsPct.toFixed(1)}% చవక (తుది ధర ${fmtInr(res.bestValue.finalPayable)})`
          : `${fmtInr(res.bestValue.unitPrice)} / ${res.stdUnitLabel} • ${res.savingsPct.toFixed(1)}% cheaper (Payable ${fmtInr(res.bestValue.finalPayable)})`);

      const usageHtml = res.usageValid && res.bestValue.pricePerUse !== null
        ? `
          <div style="margin:10px 0; padding:10px 12px; border-radius:8px; background:var(--card-elevated); border:1px solid var(--card-border);">
            <strong style="font-size:0.8rem; color:var(--ink); display:block; margin-bottom:6px;">
              ⏱️ ${isTe ? `వినియోగ ఖర్చు (${esc(res.bestValue.name)}):` : `Consumption Cost (${esc(res.bestValue.name)}):`}
            </strong>
            <div class="res-grid" style="margin-bottom:0 !important;">
              <div class="res-item">
                <div class="res-item-lbl">${isTe ? 'ఒక్క వాడకానికి' : 'Per Use / Serving'}</div>
                <div class="res-item-val">${fmtInr(res.bestValue.pricePerUse)}</div>
              </div>
              <div class="res-item">
                <div class="res-item-lbl">${isTe ? 'రోజుకు' : 'Per Day'}</div>
                <div class="res-item-val">${res.bestValue.pricePerDay !== null ? fmtInr(res.bestValue.pricePerDay) : '—'}</div>
              </div>
              <div class="res-item">
                <div class="res-item-lbl">${isTe ? 'నెలవారీ (30 రోజులు)' : 'Monthly (30d)'}</div>
                <div class="res-item-val">${res.bestValue.monthlyCost !== null ? fmtInr(res.bestValue.monthlyCost) : '—'}</div>
              </div>
              <div class="res-item">
                <div class="res-item-lbl">${isTe ? 'వార్షిక (365 రోజులు)' : 'Yearly (365d)'}</div>
                <div class="res-item-val">${res.bestValue.yearlyCost !== null ? fmtInr(res.bestValue.yearlyCost) : '—'}</div>
              </div>
            </div>
            ${res.yearlySavings > 1 ? `<div style="margin-top:6px; font-size:0.78rem; color:var(--green-deep); font-weight:600;">💡 ${isTe ? `సంవత్సరానికి ఆదా: ${fmtInr(res.yearlySavings)}` : `Estimated Yearly Savings vs costliest: ${fmtInr(res.yearlySavings)}/year`}</div>` : ''}
          </div>
        `
        : '';

      const comboHtml = res.combo
        ? (res.combo.ok
          ? `<div style="margin:10px 0; padding:10px 12px; border-radius:8px; background:var(--green-tint); border:1px solid color-mix(in srgb, var(--green) 24%, transparent);">
               <strong style="font-size:0.82rem; color:var(--green-deep); display:block; margin-bottom:4px;">
                 🧩 ${isTe ? `స్మార్ట్ ప్యాక్ కలయిక (${state.targetQty} ${state.targetUnit} కోసం):` : `Smart Pack Combination (for ${state.targetQty} ${state.targetUnit}):`}
               </strong>
               <div style="font-size:0.84rem; color:var(--ink); font-weight:600;">
                 ${res.combo.breakdown.map((b) => `${b.packs} × ${esc(b.name)} (${fmtInr(b.cost)})`).join(' + ')}
                 → <strong>${fmtInr(res.combo.totalCost)}</strong>
               </div>
               <div style="font-size:0.76rem; color:var(--muted); margin-top:2px;">
                 ${isTe
                   ? `లభించే నికర పరిమాణం: ${res.combo.totalUsableStd.toFixed(2)} ${res.combo.stdUnit} (అదనంగా: ${res.combo.excessStd.toFixed(2)} ${res.combo.stdUnit})`
                   : `Total usable received: ${res.combo.totalUsableStd.toFixed(2)} ${res.combo.stdUnit} (surplus: ${res.combo.excessStd.toFixed(2)} ${res.combo.stdUnit})`}
               </div>
             </div>`
          : `<div style="margin:10px 0; padding:8px 10px; border-radius:8px; border:1px solid var(--card-border); font-size:0.78rem; color:var(--muted);">🧩 ${esc(res.combo.reason)}</div>`)
        : '';

      const maxBarPrice = Math.max(1e-6, ...res.rows.map((r) => r.unitPrice));
      const visualBarsHtml = `
        <div style="margin:10px 0; padding:10px 12px; border-radius:8px; background:var(--card-elevated); border:1px solid var(--card-border);">
          <div style="font-size:0.75rem; font-weight:600; color:var(--muted); margin-bottom:8px;">
            ${isTe ? `దృశ్య పోలిక (${res.stdUnitLabel} కు — చిన్న బార్ చవక)` : `Visual Cost per ${res.stdUnitLabel} (Shorter = Cheaper)`}
          </div>
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${res.rows.map((r) => {
              const pctW = Math.max(18, Math.round((r.unitPrice / maxBarPrice) * 100));
              return `
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:0.76rem; margin-bottom:3px;">
                    <span style="${r.isWinner ? 'font-weight:700; color:var(--green-deep);' : 'color:var(--ink);'}">${esc(r.name)}${r.isWinner ? ' ✓' : ''}</span>
                    <span style="font-variant-numeric:tabular-nums; font-weight:${r.isWinner ? '700' : '500'}; color:${r.isWinner ? 'var(--green-deep)' : 'var(--muted)'};">${fmtInr(r.unitPrice)} / ${esc(res.stdUnitLabel)}</span>
                  </div>
                  <div style="height:8px; border-radius:999px; background:var(--pill); overflow:hidden;">
                    <div style="height:100%; width:${pctW}%; border-radius:999px; background:${r.isWinner ? '#057A55' : '#A1A1AA'};"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      box.innerHTML = `
        <div class="res-hero-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div class="res-hero-sub">${isTe ? 'అత్యుత్తమ విలువ (BEST OVERALL VALUE)' : 'BEST OVERALL VALUE'}</div>
            <button type="button" id="pc-speak" class="preset-pill" style="min-height:26px !important; padding:2px 9px !important; font-size:0.72rem !important; background:rgba(255,255,255,0.16) !important; color:#fff !important; border:1px solid rgba(255,255,255,0.28) !important;">🔊 ${isTe ? 'విను' : 'Speak'}</button>
          </div>
          <div class="res-hero-main">${esc(heroTitle)}</div>
          <div class="res-hero-sub" style="margin-top:4px; opacity:0.95;">${esc(heroSub)}</div>
        </div>

        ${visualBarsHtml}

        ${res.cheapestDiffersFromBest ? `
          <div style="padding:8px 11px; border-radius:8px; border:1px solid #FCD34D; background:#FFFBEB; color:#92400E; font-size:0.78rem; margin-bottom:10px;">
            ⚖️ <strong>${isTe ? 'తక్కువ బిల్లు vs ఉత్తమ విలువ:' : 'Cheapest Upfront vs Best Value:'}</strong>
            ${isTe
              ? `${esc(res.cheapestUpfront.name)} తక్కువ బిల్లు (${fmtInr(res.cheapestUpfront.finalPayable)}), కానీ ${esc(res.bestValue.name)} ప్రతి ${res.stdUnitLabel} కు ఎక్కువ ఆదా ఇస్తుంది.`
              : `${esc(res.cheapestUpfront.name)} has the lowest bill (${fmtInr(res.cheapestUpfront.finalPayable)}), while ${esc(res.bestValue.name)} is cheapest per ${res.stdUnitLabel}.`}
          </div>
        ` : ''}

        <div class="res-grid">
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? `ఆదా (${res.stdUnitLabel} కు)` : `Savings / ${res.stdUnitLabel}`}</div>
            <div class="res-item-val" style="color:var(--green);">${fmtInr(res.savingsPerUnit)}</div>
          </div>
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? 'శాతం ఆదా' : 'Percentage Saved'}</div>
            <div class="res-item-val" style="color:var(--green);">${res.savingsPct.toFixed(1)}%</div>
          </div>
          <div class="res-item">
            <div class="res-item-lbl">${isTe ? 'సమాన పరిమాణంపై ఆదా' : 'Equivalent Pack Savings'}</div>
            <div class="res-item-val">${fmtInr(res.equivalentSavings)}</div>
          </div>
        </div>

        <div class="data-table-wrap" style="margin:10px 0;">
          <table class="agro-table" style="width:100%; font-size:0.8rem;">
            <thead>
              <tr>
                <th>${isTe ? 'ఉత్పత్తి' : 'Product'}</th>
                <th>${isTe ? 'తుది బిల్లు' : 'Final Payable'}</th>
                <th>${isTe ? `${res.stdUnitLabel} కు` : `Eff. / ${res.stdUnitLabel}`}</th>
                <th>${isTe ? 'స్థితి' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              ${res.rows.map((r) => {
                const notes = [];
                if (r.bogoNote) notes.push(r.bogoNote);
                if (r.couponSaved > 0) notes.push(`Coupon -${fmtInr(r.couponSaved)}`);
                if (r.couponIneligibleMsg) notes.push(r.couponIneligibleMsg);
                if (r.deliveryApplied > 0) notes.push(`+${fmtInr(r.deliveryApplied)} del`);
                if (r.freeDeliveryApplied) notes.push('Free delivery');
                if (r.wastagePct > 0) notes.push(`${r.wastagePct}% wastage`);
                return `
                  <tr style="${r.isWinner ? 'background:var(--green-tint); font-weight:600;' : ''}">
                    <td>
                      ${esc(r.name)}<br>
                      <small style="color:var(--subtle);">${r.qty * r.totalPacksInOffer} ${esc(r.unit === 'custom' ? r.customUnit : r.unit)}${notes.length ? ' • ' + esc(notes.join(', ')) : ''}</small>
                    </td>
                    <td>${fmtInr(r.finalPayable)}</td>
                    <td>
                      <strong>${fmtInr(r.unitPrice)}</strong>
                      ${r.subUnitPrice != null ? `<br><small style="color:var(--subtle);">${fmtInr(r.subUnitPrice)} / ${esc(res.subUnitLabel)}</small>` : ''}
                    </td>
                    <td>
                      ${r.isWinner
                        ? `<span style="color:var(--green-deep); font-weight:700;">✓ ${isTe ? 'ఉత్తమం' : 'Best Value'}</span>`
                        : (res.isTie ? (isTe ? 'సమానం' : 'Equal') : `+${r.extraPct.toFixed(1)}%`)}
                      ${r.isUpfrontLowest ? `<br><small style="color:#B45309;">${isTe ? 'తక్కువ బిల్లు' : 'Lowest bill'}</small>` : ''}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        ${usageHtml}
        ${comboHtml}
        ${res.packWarning ? `<div style="padding:8px 10px; border-radius:8px; border:1px solid #FCD34D; background:#FFFBEB; color:#92400E; font-size:0.78rem; margin-bottom:10px;">ℹ️ ${esc(res.packWarning)}</div>` : ''}

        <div class="formula-box">
          <strong>${isTe ? 'వివరణ:' : 'Explanation:'}</strong> ${esc(res.explanation)}
        </div>

        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="pc-save">💾 ${isTe ? 'సేవ్' : 'Save'}</button>
          <button type="button" class="btn-export-pill" id="pc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-export-pill" id="pc-wa">💬 WhatsApp</button>
          <button type="button" class="btn-export-pill" id="pc-pdf">📄 PDF</button>
          <button type="button" class="btn-export-pill" id="pc-xls">📊 Excel</button>
        </div>
      `;

      const summary = `🛒 AgroCalc Price Comparison\nBest Value: ${heroTitle} (${fmtInr(res.bestValue.unitPrice)} / ${res.stdUnitLabel})\nSavings: ${fmtInr(res.savingsPerUnit)} per ${res.stdUnitLabel} (${res.savingsPct.toFixed(1)}% cheaper)\n${res.explanation}`;

      document.getElementById('pc-speak')?.addEventListener('click', () => {
        try {
          if (global.speechSynthesis) {
            global.speechSynthesis.cancel();
            const utt = new global.SpeechSynthesisUtterance(res.explanation);
            utt.lang = isTe ? 'te-IN' : 'en-IN';
            global.speechSynthesis.speak(utt);
          }
        } catch {}
      });

      document.getElementById('pc-save').onclick = () => {
        global.saveHistory?.('Price Comparison', `${heroTitle} (${res.savingsPct.toFixed(1)}% saved)`);
        const existing = safeLSGet(SAVED_CMP_KEY) || [];
        const snapshot = {
          title: `${heroTitle} (${res.rows.length} packs)`,
          savedAt: new Date().toISOString(),
          state: JSON.parse(JSON.stringify(state))
        };
        safeLSSet(SAVED_CMP_KEY, [snapshot, ...existing].slice(0, 12));
        paintShell();
        global.AgroLegacy?.showToast?.(isTe ? 'పోలిక సేవ్ చేయబడింది!' : 'Comparison saved for reuse!');
      };
      document.getElementById('pc-copy').onclick = () => global.copyText?.(summary);
      document.getElementById('pc-wa').onclick = () => global.shareWhatsApp?.(summary);
      document.getElementById('pc-pdf').onclick = () => {
        if (!global.AgroExports) return;
        const rows = res.rows.map((r) => [r.name, `Payable ${fmtInr(r.finalPayable)} -> ${fmtInr(r.unitPrice)} / ${res.stdUnitLabel}`]);
        const blob = global.AgroExports.buildPdfBlob('Price Comparison', res.explanation, [{ heading: 'Compared Products', rows }]);
        global.AgroExports.triggerDownload(blob, 'price_comparison.pdf');
      };
      document.getElementById('pc-xls').onclick = () => {
        if (!global.AgroExports) return;
        const rows = res.rows.map((r) => [r.name, r.qty * r.totalPacksInOffer, r.unit, r.finalPayable.toFixed(2), r.unitPrice.toFixed(2), r.isWinner ? 'Best Value' : `+${r.extraPct.toFixed(1)}%`]);
        const blob = global.AgroExports.buildExcelBlob('PriceCompare', ['Product', 'TotalQty', 'Unit', 'FinalPayable', `EffectivePer_${res.stdUnitLabel}`, 'Status'], rows);
        global.AgroExports.triggerDownload(blob, 'price_comparison.xls');
      };
    };

    const wireInputs = () => {
      ['pc-target-qty', 'pc-target-unit', 'pc-use-qty', 'pc-use-unit', 'pc-uses-day'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const h = () => { readInputs(); recompute(); };
        el.addEventListener('input', h);
        el.addEventListener('change', h);
      });

      for (let i = 0; i < state.count; i++) {
        ['name', 'qty', 'unit', 'custom', 'price', 'sale', 'disc', 'buyx', 'gety', 'coup', 'coupmode', 'cmin', 'del', 'fdel', 'waste'].forEach((field) => {
          const el = document.getElementById(`pc-${field}-${i}`);
          if (!el) return;
          const h = () => { readInputs(); recompute(); };
          el.addEventListener('input', h);
          el.addEventListener('change', h);
        });
      }

      document.getElementById('pc-mode-simple')?.addEventListener('click', () => {
        readInputs();
        state.proMode = false;
        paintShell();
      });
      document.getElementById('pc-mode-pro')?.addEventListener('click', () => {
        readInputs();
        state.proMode = true;
        paintShell();
      });
      document.getElementById('btn-pc-add')?.addEventListener('click', () => {
        readInputs();
        if (state.count < 5) state.count += 1;
        paintShell();
      });
      container.querySelectorAll('[data-pc-remove]').forEach((btn) => {
        btn.addEventListener('click', () => {
          readInputs();
          const rmIdx = Number(btn.getAttribute('data-pc-remove'));
          if (state.count > 2 && rmIdx >= 2 && rmIdx < state.count) {
            state.items.splice(rmIdx, 1);
            state.items.push(makeEmptyProduct(state.items[0].unit || 'kg'));
            state.count -= 1;
            paintShell();
          }
        });
      });
      document.getElementById('btn-pc-reset')?.addEventListener('click', () => {
        state = {
          count: 2, targetQty: '', targetUnit: 'kg', useQty: '', useUnit: 'g', usesPerDay: '',
          items: [makeEmptyProduct('kg'), makeEmptyProduct('kg'), makeEmptyProduct('kg'), makeEmptyProduct('kg'), makeEmptyProduct('kg')]
        };
        paintShell();
      });
      container.querySelectorAll('[data-pc-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = PRESETS.find((p) => p.id === btn.getAttribute('data-pc-preset'));
          if (!preset) return;
          state.count = preset.items.length;
          state.targetQty = preset.targetQty ?? '';
          state.targetUnit = preset.targetUnit || preset.items[0].unit;
          state.useQty = preset.useQty ?? '';
          state.useUnit = preset.useUnit || preset.items[0].unit;
          state.usesPerDay = preset.usesPerDay ?? '';
          state.items = [0, 1, 2, 3, 4].map((idx) => ({ ...makeEmptyProduct(preset.items[0].unit), ...(preset.items[idx] || {}) }));
          paintShell();
        });
      });
      container.querySelectorAll('[data-pc-load]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const saved = safeLSGet(SAVED_CMP_KEY) || [];
          const entry = saved[Number(btn.getAttribute('data-pc-load'))];
          if (entry && entry.state) {
            state = JSON.parse(JSON.stringify(entry.state));
            paintShell();
          }
        });
      });
      container.querySelectorAll('[data-pc-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-pc-del'));
          const saved = safeLSGet(SAVED_CMP_KEY) || [];
          saved.splice(idx, 1);
          safeLSSet(SAVED_CMP_KEY, saved);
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
      ['view-dashboard', 'view-all-tools', 'view-farmers-news', 'view-platform'].forEach((vid) => {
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
      if (typeof global.syncFocusedToolHeader === 'function') global.syncFocusedToolHeader('tool-price-compare', isTe ? 'ధరల పోలిక – ఏది చవక?' : 'Price Comparison – Which Is Cheaper?');
      if (global.AgroCore?.enhanceOpenedTool) global.AgroCore.enhanceOpenedTool('tool-price-compare');
      if (global.AgroShell?.wrapToolIntoTwoPanel) global.AgroShell.wrapToolIntoTwoPanel('tool-price-compare');

      if (global.AgroShell?.recordRecentTool) global.AgroShell.recordRecentTool('tool-price-compare');
      if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
    };
    wrapped.__pcWrapped = true;
    global.openTool = wrapped;
  }

  global.AgroPriceCompare = {
    UNIT_META,
    PRESETS,
    evaluateOfferPack,
    solvePackCombo,
    analyzeComparison,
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
