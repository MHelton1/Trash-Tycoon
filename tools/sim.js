/* Pacing bot: plays the game greedily and prints when it reaches each milestone.
   Use: node tools/sim.js [hours] [taps-per-second]   (MOVE=1 opens each region as soon as it can; earlier regions keep running at their manager's speed)  */
'use strict';
const TT = require('../web/engine.js');
const hours = +process.argv[2] || 6, tps = process.argv[3] !== undefined ? +process.argv[3] : 2;
let s = TT.fresh(); s.seed = 42;
const seen = new Set(), mark = (t, what) => { if (!seen.has(what)) { seen.add(what); console.log(clock(t).padStart(8), what); } };
const clock = t => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60); return (h ? h + 'h' : '') + String(m).padStart(h ? 2 : 1, '0') + 'm'; };

function think() {
  const e = TT.economy(s), mk = TT.market(s), P = TT.price, A = TT.act;
  if (s.offer) A.acceptOffer(s);
  s.down.forEach((d, i) => { if (P.rush(s, d) < s.cash * 0.05) A.rush(s, i); });
  const cands = [];
  const short = TT.shortDrivers(s), parked = short.cdl + short.plain, hire = () => { const n = TT.shortDrivers(s); if (n.cdl) A.hireCdl(s); else if (n.plain) A.hireDriver(s); };
  if (short.cdl > 0) cands.push(['cdl driver', P.cdl(s), () => A.hireCdl(s)]);
  if (short.plain > 0) cands.push(['driver', P.driver(s), () => A.hireDriver(s)]);
  if (s.cartDrivers < s.cartTrucks) cands.push(['cart driver', P.cartDriver(s), () => A.hireCartDriver(s)]);
  else if (TT.waitUnits(s) > 30 && TT.waitUnits(s) / TT.deliveryRate(s) > 30) cands.push(['cart crew', P.cartTruck(s) + P.cartDriver(s), () => { A.buyCartTruck(s); A.hireCartDriver(s); }]);
  ['res', 'com', 'ro'].forEach(k => {
    if (k !== 'res' && !s.unlocks[k === 'com' ? 'commercial' : 'rolloff']) return;
    const want = Math.min(mk[k], s.cust[k] + mk[k] * 0.05);
    if (e.cap[k] < want) {
      const opts = TT.TRUCK_ORDER.filter(t => TT.TRUCKS[t].svc === k && (!TT.TRUCKS[t].unlock || s.unlocks[TT.TRUCKS[t].unlock]));
      let best = null; opts.forEach(t => { const v = TT.TRUCKS[t].cap / P.truck(s, t); if (!best || v > best[1]) best = [t, v]; });
      if (TT.truckCount(s) >= TT.slots(s)) cands.push(['yard', P.yard(s), () => A.buyYard(s)]);
      else if (best) cands.push(['truck ' + best[0], P.truck(s, best[0]) + (best[0] === 'pickup' ? P.driver(s) : P.cdl(s)), () => { A.buyTruck(s, best[0]); hire(); }]);
    }
  });
  const fill = (s.cust.res + s.cust.com + s.cust.ro) / (mk.res + mk.com + mk.ro);
  ['res','com','ro'].forEach(k => { s.paused[k] = e.missed[k] > 0; });
  if (fill > 0.6) cands.push(['town', P.town(s), () => A.expand(s)]);
  if (s.marketing < 25 && fill < 0.6) cands.push(['mkt', P.marketing(s), () => A.marketing(s)]);
  Object.keys(TT.SOFTWARE).forEach(k => { if (TT.lvl(s.software, k) < TT.SOFTWARE[k].max) cands.push(['sw ' + k, P.software(s, k) * (k === 'offline' ? 3 : 1), () => A.software(s, k)]); });
  Object.keys(TT.UNLOCKS).forEach(k => { const U = TT.UNLOCKS[k]; if (!s.unlocks[k] && (!U.needs || s.unlocks[U.needs])) cands.push(['unlock ' + k, U.cost, () => A.unlock(s, k)]); });
  ['pro', 'vet'].forEach(g => { const G = TT.GRADES[g]; if (s.drivers >= G.needs && TT.gradeCount(s, g === 'pro' ? 'cdl' : G.from) > 0) cands.push(['train ' + g, P.train(s, g) * 2, () => A.train(s, g)]); });
  ['jour', 'master'].forEach(g => { const G = TT.MGRADES[g]; if (s.mechanics >= G.needs && TT.mechCount(s, G.from) > 0) cands.push(['mtrain ' + g, P.trainMech(s, g) * 3, () => A.trainMech(s, g)]); });
  if (s.mechanics < TT.truckCount(s) / 6) cands.push(['mech', P.mechanic(s) * 2, () => A.hireMechanic(s)]);
  if (s.drivers >= TT.SUPER.needs && TT.superCover(s) < 1) cands.push(['supervisor', P.supervisor(s) * 1.5, () => A.hireSupervisor(s)]);
  if (s.yards >= 2 && TT.YARD_TIERS[(s.yardLvl || 0) + 1] && TT.truckCount(s) >= TT.slots(s) - 2) cands.push(['yard level', P.yardTier(s), () => A.upgradeYards(s)]);
  if (Object.keys(s.regions || {}).length && (s.manager || 0) < TT.MANAGER.max) cands.push(['manager', P.manager(s) * 3, () => A.hireManager(s)]);
  cands.sort((a, b) => a[1] - b[1]);
  for (const c of cands.slice(0, 3)) if (c[1] <= s.cash) { c[2](); if (process.env.V && t0 < +process.env.V * 60) console.log(clock(t0).padStart(8), '   buy', c[0], TT.fmtMoney(c[1])); return true; }
  return false;
}

let t0 = 0;
for (let t = 0; t < hours * 3600; t++) { t0 = t;
  if (t < 1200 && (tps >= 1 || t % Math.round(1 / tps) === 0)) for (let i = 0; i < Math.max(1, tps); i++) TT.act.tap(s);
  if (t < 600 && t % 2 === 0) TT.act.flyer(s);
  TT.tick(s, 1);
  for (let k = 0; k < 4 && think(); k++);
  if (process.env.MOVE && t % 60 === 0) Object.keys(s.regions || {}).forEach(i => { if (s.regions[i].cash > s.cash * 3 + 1e6) TT.act.transfer(s, i); });
  if (process.env.MOVE) { const r = (s.region || 0) + 1; if (TT.REGIONS[r] && s.earned >= TT.REGIONS[r].need && !TT.act.move(s, r)) console.log(clock(t).padStart(8), 'moved to', TT.REGIONS[r].name, 'with', TT.fmtMoney(s.cash)); }
  TT.checkAch(s).forEach(a => mark(t, '★ ' + a.name + ' — ' + a.desc));
  Object.keys(s.unlocks).forEach(k => mark(t, 'unlock ' + k));
  Object.keys(TT.SOFTWARE).forEach(k => { if (TT.lvl(s.software, k) >= TT.SOFTWARE[k].max) mark(t, 'maxed ' + k); });
  if (t % 1800 === 0) { const e = TT.economy(s); console.log(clock(t).padStart(8), `  [cash ${TT.fmtMoney(s.cash)} net ${TT.fmtMoney(e.net)}/s cust ${TT.fmt(e.totalCust)} wait ${TT.fmt(e.waiting)} carts ${TT.cartCrews(s)} missed ${TT.fmt(e.totalMissed)} rep ${s.rep.toFixed(0)} trucks ${TT.truckCount(s)} region ${s.region} drivers ${s.drivers}/${s.pros}p/${s.vets}v sup ${s.supers} yards ${s.yards}L${s.yardLvl} towns ${s.towns} stars ${TT.starsFor(s)} away ${Object.keys(s.regions || {}).map(i => i + ':' + TT.fmtMoney(s.regions[i].cash)).join(' ')}]`); }
}
console.log('achievements', Object.keys(s.legacy.achievements).length, '/', TT.ACH.length);
if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP, TT.save(s));
