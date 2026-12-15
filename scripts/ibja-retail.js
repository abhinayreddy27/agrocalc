'use strict';

const source = 'https://ibja.co/';
const zone = 'Asia/Kolkata';
const inIndia = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
const rateIds = [
  [24, 'lblFineGold999'],
  [22, 'lblSellingPriceFor22KT'],
  [20, 'PriceFor20KT'],
  [18, 'lblBuyingPriceFor22KT'],
  [14, 'PriceFor14KT']
];

function parseIbjaRetail(html, day) {
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  const start = markup.indexOf('id="lblHeaderTextForTimeUnit"');
  if (start < 0) throw Error('Retail rate heading missing.');
  const table = markup.slice(markup.lastIndexOf('<span', start), start + 5000);
  const text = (id) => table.match(new RegExp(`<span\\b[^>]*\\bid=["']${id}["'][^>]*>\\s*([^<]+)</span>`, 'i'))?.[1]?.trim();
  const session = text('lblHeaderTextForTimeUnit')?.match(/\((AM|PM)\)\s*$/i)?.[1]?.toUpperCase();
  const date = text('lblDate')?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const rateDate = date ? `${date[3]}-${date[2]}-${date[1]}` : '';
  const dateObject = new Date(`${rateDate}T00:00:00Z`);
  if (!session || !Number.isFinite(+dateObject) || dateObject.toISOString().slice(0, 10) !== rateDate ||
      rateDate > day || !/Rates per gram/i.test(table)) {
    throw Error('Retail rate date, session or units are invalid.');
  }
  const prices = rateIds.map(([karat, id]) => {
    const value = text(id)?.replace(/^(?:₹|&#8377;|&#x20b9;)\s*/i, '').replaceAll(',', '');
    if (!value || !/^\d+(?:\.\d{1,2})?$/.test(value) || !Number.isFinite(Number(value)) || Number(value) <= 0) {
      throw Error('Retail gold price is invalid.');
    }
    return { karat, rupeesPerGram: Number(value) };
  });
  return { rateDate, session, unit: 'INR/g', source, prices };
}

function createIbjaRetailReader({ now = Date.now, fetchPage = fetch } = {}) {
  let snapshot;
  let pending;
  let nextCheck = 0;
  return async function readRetailQuote() {
    if (pending) return pending;
    const time = now();
    if (time < nextCheck) return snapshot;
    pending = (async () => {
      const day = inIndia.format(time);
      try {
        const response = await fetchPage(source, { redirect: 'error', signal: AbortSignal.timeout(6500) });
        if (!response.ok) throw Error('The retail source is unavailable.');
        const quote = parseIbjaRetail(await response.text(), day);
        snapshot = { ok: true, ...quote, checkedAt: new Date(time).toISOString() };
        const nextDay = new Date(`${day}T00:00:00+05:30`).getTime() + 86400000;
        const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
        nextCheck = quote.rateDate < day && weekday > 0 && weekday < 6
          ? Math.min(nextDay, time + 60 * 60 * 1000) : nextDay;
      } catch {
        snapshot = snapshot?.ok ? { ...snapshot, cached: true } : { ok: false, source };
        nextCheck = time + 15 * 60 * 1000;
      }
      return snapshot;
    })();
    try { return await pending; }
    finally { pending = null; }
  };
}

module.exports = { parseIbjaRetail, createIbjaRetailReader };
