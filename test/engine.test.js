/* Engine checks. Use: node test/engine.test.js */
'use strict';
const assert = require('assert'), TT = require('../web/engine.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('a new game has one pickup, no cash and Maple Hollow', () => {
  const s = TT.fresh(); assert.equal(s.trucks.pickup, 1); assert.equal(s.cash, 0); assert.equal(TT.market(s).res, 400);
});
t('riding along pays and customers sign up on their own', () => {
  const s = TT.fresh(); TT.act.tap(s); assert(s.cash >= 1);
  for (let i = 0; i < 120; i++) TT.tick(s, 1, true); assert(s.cust.res > 10); assert(s.cash > 1);
});
t('a pickup serves 40 homes; more customers than that are missed and hurt reputation', () => {
  const s = TT.fresh(); s.cust.res = 200; const e = TT.economy(s); assert.equal(e.served.res, 40); assert.equal(e.missed.res, 160);
  const r0 = s.rep; for (let i = 0; i < 60; i++) TT.tick(s, 1, true); assert(s.rep < r0);
});
t('a second truck sits parked until a driver is hired', () => {
  const s = TT.fresh(); s.cash = 1e5; assert.equal(TT.act.buyTruck(s, 'rear'), '');
  assert.equal(TT.working(s).rear + TT.working(s).pickup, 1);
  TT.act.hireDriver(s); assert.equal(TT.working(s).rear, 1); assert.equal(TT.working(s).pickup, 1, 'you take the rear loader, the new driver the pickup');
  TT.act.buyTruck(s, 'rear'); TT.act.hireDriver(s); assert.equal(TT.working(s).rear, 1, 'a driver without a CDL cannot take a rear loader');
  TT.act.hireCdl(s); assert.equal(TT.working(s).rear, 2);
});
t('locked trucks and a full yard refuse to sell', () => {
  const s = TT.fresh(); s.cash = 1e9; assert.match(TT.act.buyTruck(s, 'front'), /Commercial/);
  TT.act.buyTruck(s, 'pickup'); TT.act.buyTruck(s, 'pickup'); TT.act.buyTruck(s, 'pickup'); assert.match(TT.act.buyTruck(s, 'pickup'), /yard/);
  TT.act.buyYard(s); assert.equal(TT.act.buyTruck(s, 'pickup'), '');
});
t('unlocks need their prerequisite', () => {
  const s = TT.fresh(); s.cash = 1e9; assert.match(TT.act.unlock(s, 'landfill'), /Transfer/); TT.act.unlock(s, 'transfer'); assert.equal(TT.act.unlock(s, 'landfill'), '');
  assert.equal(TT.economy(s).dump, 0);
});
t('towns keep going past the named map', () => {
  const a = TT.townDef(6), b = TT.townDef(7); assert(b.homes > a.homes && b.cost > a.cost); assert.match(a.name, /County/);
});
t('paused sign-ups stop growth', () => {
  const s = TT.fresh(); TT.act.pause(s, 'res'); for (let i = 0; i < 60; i++) TT.tick(s, 1, true); assert.equal(s.cust.res, 0);
});
t('contracts need room on the trucks', () => {
  const s = TT.fresh(); s.offer = { svc: 'res', title: 'x', qty: 100, bonus: 500, left: 90 };
  assert.match(TT.act.acceptOffer(s), /room/); s.trucks.rear = 1; s.drivers = 1; s.cdl = 1;
  assert.equal(TT.act.acceptOffer(s), ''); assert.equal(s.cust.res, 100); assert.equal(s.cash, 500);
});
t('achievements are found and kept after selling', () => {
  const s = TT.fresh(); s.earned = 2e6; s.cust.res = 60; const got = TT.checkAch(s).map(a => a.id);
  assert(got.includes('cust0') && got.includes('earn3'));
  const n2 = TT.act.sell(s); assert(n2.legacy.stars >= 1); assert(n2.legacy.achievements.cust0); assert.equal(n2.trucks.pickup, 1); assert.equal(n2.cash, 0);
});
t('selling needs $1M earned', () => { const s = TT.fresh(); assert.equal(typeof TT.act.sell(s), 'string'); });
t('time away is capped and pays', () => {
  const s = TT.fresh(); s.cust.res = 40; s.lastSeen = Date.now() - 10 * 3600e3; const r = TT.catchUp(s);
  assert(r.capped); assert.equal(r.seconds, 4 * 3600); assert(r.cash > 0);
});
t('saves round-trip through a code', () => {
  const s = TT.fresh(); s.cash = 1234; s.software.planner = 2; s.name = 'Test & Co';
  const b = TT.importCode(TT.exportCode(s)); assert.equal(b.cash, 1234); assert.equal(b.software.planner, 2); assert.equal(b.name, 'Test & Co');
  assert.throws(() => TT.load('{"v":9}'));
});
t('numbers read well', () => {
  assert.equal(TT.fmt(999), '999'); assert.equal(TT.fmt(1500), '1.50K'); assert.equal(TT.fmtMoney(2.5e9), '$2.50B'); assert.equal(TT.fmtMoney(-12), '-$12');
});
t('a long greedy game runs without NaN', () => {
  const s = TT.fresh(); s.seed = 7; s.cash = 1e25;
  Object.keys(TT.UNLOCKS).forEach(k => TT.act.unlock(s, k)); for (let i = 0; i < 12; i++) TT.act.expand(s);
  for (let i = 0; i < 20; i++) TT.act.buyYard(s); for (let i = 0; i < 150; i++) { TT.act.buyTruck(s, 'side'); TT.act.hireCdl(s); }
  for (let i = 0; i < 3600; i++) TT.tick(s, 1); const e = TT.economy(s);
  assert(isFinite(s.cash) && isFinite(e.net) && isFinite(s.rep)); assert(s.towns === 13);
});
t('a boost doubles income, runs out, and caps at two hours', () => {
  const s = TT.fresh(); s.cust.res = 40; const base = TT.economy(s).income;
  assert.equal(TT.act.boost(s), ''); assert.equal(s.boost, 1800); assert(Math.abs(TT.economy(s).income - 2 * base) < 1e-9);
  for (let i = 0; i < 3; i++) TT.act.boost(s); assert.equal(s.boost, 7200); assert.match(TT.act.boost(s), /banked/);
  TT.tick(s, 7200); assert.equal(s.boost, 0); assert(Math.abs(TT.economy(s).income - base) < 1e-9);
});
t('away earnings double once', () => {
  const s = TT.fresh(); s.cust.res = 40; s.lastSeen = Date.now() - 3600e3; const r = TT.catchUp(s), c = s.cash;
  assert.equal(TT.act.doubleAway(s, r), ''); assert(Math.abs(s.cash - (c + r.cash)) < 1e-6); assert.notEqual(TT.act.doubleAway(s, r), '');
});
t('a banked boost survives selling the company', () => { const s = TT.fresh(); s.earned = 2e6; TT.act.boost(s); assert.equal(TT.act.sell(s).boost, 1800); });
t('a new region starts with its set amount; the old one is kept as it was', () => {
  const s = TT.fresh(); s.cash = 1e6; s.earned = 2e7; s.trucks.rear = 3; s.software.planner = 2; s.towns = 3;
  assert.match(TT.act.move(s, 2), /Earn/);
  assert.equal(TT.act.move(s, 1), ''); assert.equal(s.region, 1); assert.equal(s.cash, TT.REGIONS[1].fund); assert.equal(s.earned, 2e7);
  assert.equal(s.trucks.rear, 0); assert.equal(s.towns, 1); assert.equal(s.software.planner, 2); assert.equal(s.rep, 50);
  assert.equal(TT.town(s, 0).name, 'Loon Lake'); assert(TT.market(s).res > 400);
  s.cash = 777;
  assert.equal(TT.act.move(s, 0), ''); assert.equal(s.region, 0); assert.equal(s.trucks.rear, 3); assert.equal(s.towns, 3); assert(s.cash >= 1e6, 'money does not move between regions');
  assert.equal(TT.act.move(s, 1), ''); assert.equal(s.cash, 777); assert.equal(TT.town(s, 0).name, 'Loon Lake');
});
t('regions you are not in keep running at a quarter speed; a manager speeds them up', () => {
  const mk = mgr => { const s = TT.fresh(); s.earned = 2e7; s.cust.res = 40; s.manager = mgr; TT.act.move(s, 1); return s; };
  const a = mk(0), b = mk(5), c0 = a.regions[0].cash;
  for (let i = 0; i < 100; i++) { TT.tick(a, 1, true); TT.tick(b, 1, true); }
  const gotA = a.regions[0].cash - c0, gotB = b.regions[0].cash - c0, full = TT.fresh(); full.cust.res = 40; const f0 = full.cash; for (let i = 0; i < 100; i++) TT.tick(full, 1, true);
  const gotF = full.cash - f0;
  assert(gotA > 0 && Math.abs(gotA / gotF - 0.15) < 0.05, '15% speed ' + gotA / gotF); assert(Math.abs(gotB / gotF - 1) < 0.06, 'manager level 5 runs it at full speed ' + gotB / gotF);
  assert(Math.abs(TT.awaySpeed({ manager: 2 }) - 0.49) < 1e-9);
});
t('run out of a hard region: shut for 30 minutes, half the customers lost, trucks kept', () => {
  const s = TT.fresh(); s.earned = 6e8; TT.act.move(s, 2); s.trucks.rear = 4; s.drivers = 4; s.cdl = 4; s.cust.res = 1000; s.rep = 5;
  for (let i = 0; i < 130 && s.region === 2; i++) { s.rep = 5; TT.tick(s, 1); }
  assert.equal(s.region, 0, 'back to the branch you have'); assert(!s.banned.plains); assert.match(TT.act.move(s, 2), /shut to you for 30 more minutes/);
  const p = s.regions[2]; assert.equal(p.trucks.rear, 4); assert(p.cust.res <= 500); assert.equal(p.rep, TT.REGIONS[2].startRep);
  assert(TT.checkAch(s).some(a => a.id === 'banned'));
  for (let i = 0; i < 31; i++) TT.tick(s, 60, true);
  assert.equal(TT.act.move(s, 2), ''); assert.equal(s.trucks.rear, 4);
});
t('run out of Capital Metro: that branch is gone until you rebrand, and it starts lower each time', () => {
  const s = TT.fresh(); s.name = 'Curbside Hauling'; s.earned = 2e13; TT.act.move(s, 5); s.trucks.rear = 9; s.rep = 5;
  for (let i = 0; i < 130 && s.region === 5; i++) { s.rep = 5; TT.tick(s, 1); }
  assert.equal(s.region, 0, 'back to a branch you already have'); assert(s.banned.metro); assert(!s.regions[5]); assert.match(TT.act.move(s, 5), /Rebrand/);
  assert.equal(TT.price.rename(s), 0, 'the first change from the starting name is free');
  assert.equal(TT.act.rename(s, 'Blue Line Waste'), ''); assert(!s.banned.metro); assert.equal(s.metroRep, TT.REGIONS[5].startRep - 10);
  assert.equal(TT.act.move(s, 5), ''); assert.equal(s.trucks.rear, 0); assert.equal(s.rep, 20); assert.equal(s.cash, TT.REGIONS[5].fund);
  assert(TT.price.rename(s) >= 25000, 'after that, renaming costs'); s.cash = 0; assert.match(TT.act.rename(s, 'Again'), /costs/);
});
t('old saves: a run-out that lasted until a sale is lifted, except Capital Metro', () => {
  const s = TT.fresh(); s.banned = { plains: 1, metro: 1 }; const l = TT.load(TT.save(s)); assert(!l.banned.plains); assert(l.banned.metro); assert.deepEqual(l.regions, {});
});
t('selling the company clears every region and ban', () => {
  const s = TT.fresh(); s.earned = 2e13; TT.act.move(s, 1); s.banned.metro = 1; const n = TT.act.sell(s); assert.equal(n.region, 0); assert.deepEqual(n.regions, {}); assert(!n.banned.metro);
});
t('route supervisors: open at 15 drivers, more stops and fewer breakdowns for the drivers they cover', () => {
  const s = TT.fresh(); s.cash = 1e9; s.drivers = 10; assert.match(TT.act.hireSupervisor(s), /15 drivers/);
  s.drivers = 30; s.cdl = 30; s.trucks.rear = 30; s.yards = 3; const c0 = TT.capacity(s).res, b0 = TT.mults(s).brk;
  assert.equal(TT.act.hireSupervisor(s), ''); assert.equal(TT.superCover(s), 0.5);
  assert(Math.abs(TT.capacity(s).res / c0 - 1.05) < 1e-9); assert(TT.mults(s).brk < b0); assert(TT.wagesPerSec(s) > 0);
});
t('yard levels park more trucks and add perks; every yard upgrades together', () => {
  const s = TT.fresh(); s.cash = 1e12; assert.match(TT.act.upgradeYards(s), /Open a yard/);
  TT.act.buyYard(s); TT.act.buyYard(s); assert.equal(TT.slots(s), 24);
  const p1 = TT.price.yardTier(s); assert.equal(TT.act.upgradeYards(s), ''); assert.equal(TT.slots(s), 34); assert(TT.mults(s).repair < 1);
  assert(TT.price.yardTier(s) > p1); TT.act.upgradeYards(s); TT.act.upgradeYards(s); assert.equal(TT.slots(s), 94);
  assert(TT.mults(s).fuel < 1 && TT.mults(s).dump < 1); assert.match(TT.act.upgradeYards(s), /as big/);
});
t('the home region never bans, and time away never bans', () => {
  const s = TT.fresh(); s.rep = 1; for (let i = 0; i < 300; i++) { s.rep = 1; TT.tick(s, 1); } assert.equal(s.region, 0);
  const h = TT.fresh(); h.earned = 2e7; TT.act.move(h, 1); h.rep = 1; h.lastSeen = Date.now() - 3600e3; TT.catchUp(h); assert.equal(h.region, 1);
});
t('reputation climbs slower and falls faster in later regions', () => {
  const a = TT.fresh(), b = TT.fresh(); b.earned = 1e13; TT.act.move(b, 5);
  a.rep = b.rep = 50; TT.tick(a, 1); TT.tick(b, 1); assert(a.rep - 50 > b.rep - 50);
});
t('drivers stay cheap next to the trucks they drive', () => {
  const s = TT.fresh(); s.drivers = 150; s.trucks.side = 150;
  assert(TT.price.driver(s) < TT.price.truck(s, 'side') / 1000);
});
t('training: pros and veterans add stops to the biggest trucks', () => {
  const s = TT.fresh(); s.cash = 1e12; s.unlocks.arms = true; s.yards = 2;
  for (let i = 0; i < 12; i++) { TT.act.buyTruck(s, 'rear'); TT.act.hireCdl(s); }
  TT.act.buyTruck(s, 'side'); TT.act.hireCdl(s);
  const before = TT.capacity(s).res;
  assert.equal(TT.act.train(s, 'vet'), 'Needs 50 drivers on the payroll first.');
  assert.equal(TT.act.train(s, 'pro'), ''); assert.equal(s.pros, 1);
  assert(Math.abs(TT.capacity(s).res - before - 0.3 * 1100) < 1e-6, 'the pro should drive the side loader');
  s.drivers = 60; s.cdl = 60; assert.equal(TT.act.train(s, 'vet'), ''); assert.equal(s.pros, 0); assert.equal(s.vets, 1);
  assert(TT.wagesPerSec(s) > 0);
});
t('old saves with higher software levels are capped', () => {
  const s = TT.fresh(); s.software.pricing = 18; assert.equal(TT.load(TT.save(s)).software.pricing, 15);
});
t('mechanic grades: journeymen and masters do more work', () => {
  const s = TT.fresh(); s.cash = 1e12; for (let i = 0; i < 9; i++) TT.act.hireMechanic(s);
  assert.equal(TT.mechPower(s), 9); const brk = TT.mults(s).brk;
  assert.equal(TT.act.trainMech(s, 'master'), 'Nobody to train: hire or train a journeyman first.');
  assert.equal(TT.act.trainMech(s, 'jour'), ''); assert(Math.abs(TT.mechPower(s) - 9.6) < 1e-9); assert(TT.mults(s).brk < brk);
  assert.equal(TT.act.trainMech(s, 'master'), ''); assert.equal(s.mjour, 0); assert.equal(s.mmaster, 1); assert(Math.abs(TT.mechPower(s) - 10.5) < 1e-9);
  const t = TT.fresh(); t.cash = 1e9; TT.act.hireMechanic(t); assert.match(TT.act.trainMech(t, 'jour'), /3 mechanics/);
});
t('bulk buying stops at the yard and the cash', () => {
  const s = TT.fresh(); s.cash = 1e9; s.yards = 1;
  const b = TT.bulkPrice(s, 'truck:rear', 10); assert.equal(b.count, 10);
  assert.equal(TT.act.buyTrucks(s, 'rear|max'), ''); assert.equal(TT.truckCount(s), TT.slots(s));
  assert.equal(TT.act.hireMany(s, 'cdl|need'), ''); assert.equal(TT.act.hireMany(s, 'driver|need'), ''); assert.equal(s.drivers, TT.needDrivers(s)); assert.equal(s.cdl, s.drivers - 1, 'the pickup takes a driver without a CDL');
  assert.equal(TT.bulkPrice(s, 'cdl', 'need').count, 0); assert.equal(TT.bulkPrice(s, 'driver', 'need').count, 0);
  const p = TT.fresh(); p.cash = 100; assert.equal(TT.act.buyTrucks(p, 'pickup|10'), ''); assert.equal(p.trucks.pickup, 2);
});
t('the front loader pays back about as fast as the other trucks late in a run', () => {
  const s = TT.fresh(); s.trucks.front = 70; s.trucks.side = 40;
  const pay = k => TT.price.truck(s, k) / (TT.TRUCKS[k].cap * TT.SERVICES[TT.TRUCKS[k].svc].rate);
  assert(pay('front') < 3 * pay('side'));
});
t('daily goals: three a day, progress counts, a claim pays double income, streaks', () => {
  const s = TT.fresh(); s.trucks.rear = 12; s.drivers = 12; s.cdl = 12; s.mechanics = 4; s.cust.res = 3000;
  const d = TT.daily(s, '2026-11-27'); assert.equal(d.goals.length, 3); assert.equal(TT.daily(s, '2026-11-27'), d);
  assert.equal(new Set(d.goals.map(g => g.id)).size, 3);
  const L = s.legacy; L.counts = L.counts || {}; d.goals.forEach(g => { L.counts[TT.DAILIES[g.id].k] = (L.counts[TT.DAILIES[g.id].k] || 0) + g.goal; });
  L.counts = L.counts || {}; d.goals.forEach(g => assert.equal(TT.dailyProgress(s, g), g.goal));
  assert.equal(TT.act.claimDaily(s, 0), ''); assert.equal(s.boost, TT.DAILY_REWARD); assert.notEqual(TT.act.claimDaily(s, 0), '');
  TT.act.claimDaily(s, 1); TT.act.claimDaily(s, 2); assert.equal(L.streak, 1);
  TT.daily(s, '2026-11-28'); assert.equal(L.streak, 1, 'the next day keeps the streak');
  TT.daily(s, '2026-11-30'); assert.equal(L.streak, 0, 'a missed day resets it');
  assert(TT.checkAch(s).some(a => a.id === 'daily0'));
});
t('daily progress survives selling the company', () => {
  const s = TT.fresh(); s.earned = 2e6; TT.daily(s, '2026-11-27'); TT.act.tap(s);
  const n2 = TT.act.sell(s); assert.equal(n2.legacy.daily.key, '2026-11-27'); assert(n2.legacy.counts.taps >= 1);
});
t('random events come in, a yes applies its effect, a pass on diesel triples fuel', () => {
  const s = TT.fresh(); s.seed = 3; s.trucks.rear = 5; s.drivers = 5; s.cdl = 5; s.cust.res = 2000; s.cash = 1e6;
  for (let i = 0; i < 800 && !s.event; i++) TT.tick(s, 1); assert(s.event, 'an event should arrive within ~13 minutes');
  s.event = { id: 'storm', town: 'X', left: 60, cost: 0 }; const r0 = TT.economy(s).income;
  assert.equal(TT.act.eventYes(s), ''); assert(Math.abs(TT.economy(s).income - 1.6 * r0) < 1e-6); TT.tick(s, 181); assert.equal(s.fx, null);
  s.event = { id: 'fuel', town: 'X', left: 1, cost: 10 }; const f0 = TT.economy(s).fuel; TT.tick(s, 2);
  assert(s.fx && s.fx.id === 'fuel'); assert(Math.abs(TT.economy(s).fuel - 3 * f0) < 1e-6);
  s.fx = null; s.event = { id: 'bid', town: 'X', left: 60, cost: 1e9 }; assert.match(TT.act.eventYes(s), /cash/);
});
t('the fleet manager buys trucks and drivers but keeps a reserve', () => {
  const s = TT.fresh(); s.cash = 1e6; s.unlocks.fleetmgr = true; s.auto = true; s.cust.res = 5000; s.yards = 1;
  for (let i = 0; i < 60; i++) TT.tick(s, 1);
  assert(TT.truckCount(s) > 1); assert.equal(s.drivers, TT.needDrivers(s)); assert(s.cash > 0);
  const t = TT.fresh(); t.cash = 1e6; t.cust.res = 5000; TT.tick(t, 10); assert.equal(TT.truckCount(t), 1, 'off without the unlock');
});
t('automated front loaders need the forks', () => {
  const s = TT.fresh(); s.cash = 1e9; s.yards = 1; s.unlocks.commercial = true;
  assert.match(TT.act.buyTruck(s, 'afront'), /Automated forks/); TT.act.unlock(s, 'forks'); assert.equal(TT.act.buyTruck(s, 'afront'), '');
  assert(TT.capacity(s).com > 200, 'you drive the biggest truck yourself');
  const old = TT.load(JSON.stringify(Object.assign(TT.fresh(), { trucks: { pickup: 1, rear: 2, side: 0, front: 0, roll: 0 } }))); assert.equal(old.trucks.afront, 0);
});
t('branches saved before the automated front loader keep real money', () => {
  const s = TT.fresh(); s.cash = 1e6; s.towns = 3; s.trucks.rear = 5; s.drivers = 5; s.cdl = 5; s.cust.res = 500;
  const old = JSON.parse(TT.save(s)); old.regions = { 0: {} };
  TT.REGION_KEYS.forEach(k => { if (!['mjour', 'mmaster', 'auto', 'event', 'nextEvent', 'fx'].includes(k)) old.regions[0][k] = JSON.parse(JSON.stringify(s[k])); });
  delete old.regions[0].trucks.afront; old.region = 1;
  const n = TT.load(JSON.stringify(old));
  for (let i = 0; i < 30; i++) TT.tick(n, 1);
  assert(isFinite(n.regions[0].cash) && n.regions[0].cash > 1e6, 'the branch kept earning');
  TT.act.move(n, 0); for (let i = 0; i < 30; i++) TT.tick(n, 1); assert(isFinite(n.cash), 'and is fine on screen');
});
t('money moves between branches with a cut', () => {
  const s = TT.fresh(); s.earned = 1e12; s.cash = 1e6; TT.act.move(s, 1); s.regions[0].cash = 1e6; const c0 = s.cash, e0 = s.earned;
  assert.equal(TT.act.transfer(s, 0), ''); assert.equal(s.regions[0].cash, 1e5); assert.equal(s.cash - c0, 675000); assert.equal(s.earned, e0, 'not counted as earned');
  assert.match(TT.act.transfer(s, 4), /No branch/);
});
t('the next town says what it will take to serve', () => {
  const s = TT.fresh(); s.towns = 3; s.cust.res = 6900; const nd = TT.townNeed(s); assert(nd.trucks > 10 && nd.cost > 0);
  const p = TT.sellPreview(Object.assign(TT.fresh(), { earned: 32e6 })); assert.equal(p.stars, 4); assert(Math.abs(p.faster - 1.4) < 1e-9); assert(TT.starsFor({ earned: p.nextAt }) === 5);
});
t('CDL: pickups take anyone, bigger trucks need a CDL, CDL drivers cost more, pros come from CDL drivers', () => {
  const s = TT.fresh(); s.cash = 1e9; s.yards = 2;
  for (let i = 0; i < 3; i++) TT.act.buyTruck(s, 'pickup'); TT.act.buyTruck(s, 'rear'); TT.act.buyTruck(s, 'rear');
  assert.deepEqual(TT.shortDrivers(s), { cdl: 1, plain: 4 }, 'you drive one rear loader');
  assert.equal(TT.act.hireMany(s, 'driver|need'), ''); assert.equal(TT.working(s).rear, 1); assert.equal(TT.working(s).pickup, 4);
  assert.equal(TT.act.hireMany(s, 'cdl|need'), ''); assert.equal(TT.working(s).rear, 2); assert.deepEqual(TT.shortDrivers(s), { cdl: 0, plain: 0 });
  assert(TT.price.cdl(s) > 5 * TT.price.driver(s)); assert(TT.CDL.wage > TT.GRADES.rookie.wage);
  const p = TT.fresh(); p.cash = 1e9; p.drivers = 12; assert.match(TT.act.train(p, 'pro'), /CDL/); p.cdl = 1; assert.equal(TT.act.train(p, 'pro'), ''); assert.match(TT.act.train(p, 'pro'), /CDL/);
});
t('cart delivery: new sign-ups wait for a cart drop, crews speed it up, roll-off needs none', () => {
  const run = crews => { const s = TT.fresh(); s.seed = 1; s.towns = 3; s.trucks.side = 30; s.unlocks.arms = true; s.yards = 3; s.drivers = s.cdl = 29; s.cartTrucks = s.cartDrivers = crews;
    for (let i = 0; i < 60; i++) TT.tick(s, 1, true); return s; };
  const a = run(0), b = run(8);
  assert(a.wait.res > 100, 'customers wait for carts'); assert(b.cust.res > a.cust.res * 1.5, 'crews start service faster');
  assert(TT.economy(b).deliver > TT.economy(a).deliver);
  assert(TT.economy(b).wages > TT.economy(a).wages && TT.economy(b).fuel > TT.economy(a).fuel, 'crews cost wages and fuel');
  const r = TT.fresh(); r.unlocks.commercial = r.unlocks.rolloff = true; for (let i = 0; i < 30; i++) TT.tick(r, 1, true);
  assert(r.cust.ro > 0 && r.wait.ro === undefined);
  const c = TT.fresh(); c.cash = 1e6; assert.equal(TT.act.buyCartTruck(c), ''); assert.equal(TT.cartCrews(c), 0); TT.act.hireCartDriver(c); assert.equal(TT.cartCrews(c), 1);
  assert.equal(TT.truckCount(c), 1, 'cart trucks do not take a route truck spot');
  const p = TT.fresh(); p.wait.res = 300; TT.act.pause(p, 'res'); TT.tick(p, 10, true); assert.equal(p.cust.res, 0, 'paused sign-ups hold the drops');
});
t('saves from before CDL and cart delivery: every driver keeps a CDL, and the company gets starter cart crews', () => {
  const s = TT.fresh(); s.trucks.rear = 20; s.trucks.pickup = 5; s.drivers = 24; s.pros = 3; s.cash = 1e6; s.towns = 2; s.yards = 3;
  const old = JSON.parse(TT.save(s)); ['cdl', 'cartTrucks', 'cartDrivers', 'wait'].forEach(k => delete old[k]);
  old.regions = { 1: JSON.parse(JSON.stringify(old)) }; delete old.regions[1].regions; delete old.regions[1].legacy;
  const n = TT.load(JSON.stringify(old));
  assert.equal(n.cdl, 24); assert.equal(n.cartTrucks, 3); assert.equal(n.cartDrivers, 3); assert.deepEqual(n.wait, { res: 0, com: 0 });
  assert.equal(TT.working(n).rear, 20); const e = TT.economy(n); assert(isFinite(e.net));
  for (let i = 0; i < 30; i++) TT.tick(n, 1); assert.equal(n.regions[1].cdl, 24); assert(n.regions[1].cartTrucks >= 1);
  assert(isFinite(n.cash) && isFinite(n.regions[1].cash));
  const again = TT.load(TT.save(n)); assert.equal(again.cdl, 24, 'a migrated save stays migrated');
});
console.log(n + ' checks passed');
