// Hideout-Crafts bewerten: Gewinn und Crafting-Erfahrung pro Stunde. Kein DOM.
const RUB = '5449016a4bdc2d6f028b456f';
/** Gebuehr am Flohmarkt pro Stueck: base = Grundwert, ask = verlangter Preis. */
export function fleaFee(base, ask, offer = 0.05, request = 0.05) {
  if (!base || !ask) return 0; let po = Math.log10(base / ask), pr = Math.log10(ask / base);
  if (ask < base) po = po ** 1.08; else pr = pr ** 1.08;
  return Math.round(base * offer * 4 ** po + ask * request * 4 ** pr);
}
const flea = i => (i.types.includes('noFlea') ? 0 : i.avg || i.low || 0);
/** Guenstigster Einkauf: Haendler (Stufe und Quest erfuellt) oder Flohmarkt. null = nicht zu kaufen. */
export function buyPrice(i, id, ctx) {
  if (id === RUB) return { p: 1, at: '' }; if (!i) return null; let best = null;
  for (const b of i.buy) if (b.p && (ctx.traders[b.t] || 1) >= b.l && (!b.q || ctx.st[b.q]?.s === 'done') && (!best || b.p < best.p)) best = { p: b.p, at: b.t };
  const f = ctx.flea ? flea(i) : 0; return f && (!best || f < best.p) ? { p: f, at: 'flea' } : best;
}
/** Bester Verkauf nach Abzug der Gebuehr. */
export function sellPrice(i, ctx) {
  if (!i) return null; const f = ctx.flea ? flea(i) : 0, net = f ? f - fleaFee(i.base, f, ctx.rates?.[0], ctx.rates?.[1]) : 0;
  return i.sell && i.sell.p >= net ? { p: i.sell.p, at: i.sell.t } : net > 0 ? { p: net, at: 'flea' } : null;
}
const special = (l, edition) => !l?.length || (edition >= 4 && l.some(x => /edge|eod/.test(x))) || (edition === 5 && l.some(x => /unheard|tue/.test(x)));

/** ctx: { items, st, traders, levels: { station: Stufe }, edition, skill, flea, rates } */
export function rateCrafts(crafts, ctx) {
  const speed = 1 - 0.0075 * Math.min(50, ctx.skill || 0), out = [];
  for (const c of crafts) {
    if (c.requiredQuestItems?.length || !c.productItem) continue; // einmalige Quest-Crafts
    const time = c.duration * speed, h = time / 3600, needs = c.requiredItems.map(r => ({ id: r.item, n: r.count, tool: !!r.attributes?.tool, buy: buyPrice(ctx.items[r.item], r.item, ctx) }));
    const used = needs.filter(n => !n.tool), sell = sellPrice(ctx.items[c.productItem.item], ctx), missing = used.filter(n => !n.buy);
    const cost = used.reduce((s, n) => s + (n.buy ? n.buy.p * n.n : 0), 0), profit = missing.length || !sell ? null : Math.round(sell.p * c.productItem.count - cost);
    const why = []; if ((ctx.levels[c.station] || 0) < c.level) why.push('station'); if (c.taskUnlock && ctx.st[c.taskUnlock]?.s !== 'done') why.push('quest'); if (!special(c.gameEditions, ctx.edition)) why.push('edition');
    // Crafting-Fertigkeit (Wiki): 1,5 Punkte je 8 Stunden, dazu 5 beim Wechsel zwischen zwei Rezepten derselben Station.
    const xp = 5 + 1.5 * h / 8;
    out.push({ c, id: c.id, product: c.productItem.item, n: c.productItem.count, time, needs, missing, sell, cost, profit, perHour: profit === null ? null : profit / h, xp, xpHour: xp / h, why, few: [c.productItem.item, ...used.filter(n => n.buy?.at === 'flea').map(n => n.id)].some(i => { const x = ctx.items[i]; return x && ctx.flea && flea(x) && x.offers < 5; }) });
  }
  return out;
}
/** Guenstig leveln: je Station die besten n Rezepte, die zugleich schnell Erfahrung und Geld bringen.
 *  Jedes Rezept bekommt zwei Raenge innerhalb seiner Station (0 bis 1); ihr geometrisches Mittel verlangt, dass beide stimmen. */
export function bestPerStation(list, n = 3) {
  const by = {}; for (const x of list) if (!x.missing.length && x.profit !== null) (by[x.c.station] ||= []).push(x);
  return Object.entries(by).map(([station, l]) => {
    const rank = (x, k) => (l.length < 2 ? 1 : l.filter(y => y[k] < x[k]).length / (l.length - 1)), seen = new Set();
    const top = l.map(x => ({ ...x, score: Math.round(100 * Math.sqrt(rank(x, 'xpHour') * rank(x, 'perHour'))) })).sort((a, b) => b.score - a.score || b.perHour - a.perHour).filter(x => !seen.has(x.product) && seen.add(x.product)).slice(0, n);
    const h = top.reduce((a, x) => a + x.time, 0) / 3600; return { station, top, time: h * 3600, xpHour: top.length > 1 ? top.reduce((a, x) => a + x.xp, 0) / h : 0, perHour: top.reduce((a, x) => a + x.profit, 0) / h };
  }).sort((a, b) => b.xpHour - a.xpHour);
}
/** Sortieren. Fuer die Erfahrung zaehlt das Paar aus Rezept und kuerzestem Partner derselben Station, denn nur Abwechseln bringt Punkte. */
export function rankCrafts(list, by) {
  if (by !== 'xp') return list.slice().sort((a, b) => (b.perHour ?? -1e12) - (a.perHour ?? -1e12));
  // Rezepte, deren Zutaten man nicht kaufen kann, lassen sich nicht wiederholen: ans Ende.
  const l = list.filter(x => !x.missing.length).sort((a, b) => a.time - b.time || (b.profit ?? -1e9) - (a.profit ?? -1e9));
  return list.map(x => { const mate = l.find(y => y !== x && y.c.station === x.c.station && y.product !== x.product) || null; return { ...x, mate, xpHour: mate && !x.missing.length ? (x.xp + mate.xp) / (x.time + mate.time) * 3600 : 0 }; }).sort((a, b) => b.xpHour - a.xpHour || (b.profit ?? -1e9) - (a.profit ?? -1e9));
}
