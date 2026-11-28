/* Optional rewards and the Supporter Pack, for the Android app only. The web version has neither.
   No ad ever plays unless the player taps a reward button. The Supporter Pack gives every reward
   without an ad. It is a one-time Google Play purchase tied to the player's Google account, so it
   comes back after a reinstall or on a new phone. */
(function () {
'use strict';
const CONFIG = {
  // Idle Roundsman's own AdMob rewarded unit. The AdMob app ID is in apps/mobile/android/app/src/main/res/values/strings.xml.
  // For sample ads while developing, use Google's test unit ca-app-pub-3940256099942544/5224354917 and set testing to true.
  rewardedAdId: 'ca-app-pub-5053037162821375/2331589132',
  testing: false,
  product: 'supporter_pack',
  roundsmanUrl: 'https://roundsman.app'
};
const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.registerPlugin);
const AdMob = native ? cap.registerPlugin('AdMob') : null, Shop = native ? cap.registerPlugin('NativePurchases') : null;
const KEY = 'idle-roundsman-supporter';
let supporter = false, adsOn = false, adsStarted = false, ready = false, loading = false, busy = false;
let shopOn = false, price = '', privacyNeeded = false;
try { supporter = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked */ }
const subs = []; const changed = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
function setSupporter(v) {
  if (supporter === v) return; supporter = v;
  try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
  changed(); if (!v) startAds();
}
const owned = p => p && p.productIdentifier === CONFIG.product && (p.purchaseState === undefined || String(p.purchaseState) === '1');

/* ---------- ads ---------- */
async function startAds() {
  if (!AdMob || adsStarted || supporter) return; adsStarted = true;
  try {
    let c = await AdMob.requestConsentInfo();
    if (c.isConsentFormAvailable && c.status === 'REQUIRED') c = await AdMob.showConsentForm();
    privacyNeeded = c.privacyOptionsRequirementStatus === 'REQUIRED';
    if (c.canRequestAds) { await AdMob.initialize({ initializeForTesting: CONFIG.testing }); adsOn = true; preload(); }
  } catch (e) { console.warn('Ads are off:', e); }
  changed();
}
function preload() {
  if (!adsOn || ready || loading) return; loading = true;
  AdMob.prepareRewardVideoAd({ adId: CONFIG.rewardedAdId, isTesting: CONFIG.testing })
    .then(() => { ready = true; })
    .catch(() => { setTimeout(preload, 60000); })
    .finally(() => { loading = false; changed(); });
}
/* Resolves true when the player earned the reward. */
async function reward() {
  if (supporter) return true;
  if (!ready || busy) return false;
  busy = true; ready = false; changed();
  let got = false; const hs = [];
  try {
    await new Promise(async done => {
      const finish = () => setTimeout(done, 400); // the reward callback can land just after the close
      hs.push(await AdMob.addListener('onRewardedVideoAdReward', () => { got = true; }));
      hs.push(await AdMob.addListener('onRewardedVideoAdDismissed', finish));
      hs.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', finish));
      AdMob.showRewardVideoAd().then(() => { got = true; }).catch(finish);
    });
  } finally { hs.forEach(h => { try { h.remove(); } catch (e) { /* gone */ } }); busy = false; preload(); changed(); }
  return got;
}

/* ---------- Supporter Pack ---------- */
async function startShop() {
  if (!Shop) return;
  try {
    const b = await Shop.isBillingSupported(); if (!b || !b.isBillingSupported) return;
    shopOn = true;
    const r = await Shop.getProducts({ productIdentifiers: [CONFIG.product], productType: 'inapp' });
    if (r && r.products && r.products[0]) price = r.products[0].priceString || '';
    await restore();
  } catch (e) { console.warn('Shop is off:', e); }
  changed();
}
/* Asks Google Play what this account owns. With no answer (no signal) the last known state stays. */
async function restore() {
  const r = await Shop.getPurchases({ productType: 'inapp' });
  const mine = (r && r.purchases || []).filter(owned);
  mine.forEach(p => { if (p.isAcknowledged === false && p.purchaseToken) Shop.acknowledgePurchase({ purchaseToken: p.purchaseToken }).catch(() => {}); });
  setSupporter(mine.length > 0); return mine.length > 0;
}
async function buy() {
  const t = await Shop.purchaseProduct({ productIdentifier: CONFIG.product, productType: 'inapp' });
  if (owned(t)) { setSupporter(true); return 'owned'; }
  return 'pending'; // e.g. paying cash at a store: Google finishes it later and restore() picks it up
}

function openRoundsman() {
  if (native) window.location.href = CONFIG.roundsmanUrl; // the app hands outside links to the browser
  else window.open(CONFIG.roundsmanUrl, '_blank', 'noopener');
}

window.Money = {
  native,
  get supporter() { return supporter; },
  get shopOn() { return shopOn; },
  get price() { return price; },
  get privacyNeeded() { return privacyNeeded; },
  /* Reward buttons show only in the app, once ads can load or the player owns the Supporter Pack. */
  get offered() { return native && (supporter || adsOn); },
  get canReward() { return supporter || (ready && !busy); },
  reward, buy, restore,
  privacyOptions: () => AdMob ? AdMob.showPrivacyOptionsForm() : Promise.resolve(),
  onChange: f => subs.push(f),
  openRoundsman, roundsmanUrl: CONFIG.roundsmanUrl
};
if (native) window.addEventListener('DOMContentLoaded', () => { startShop(); startAds(); });
})();

/* "Routes stopped" reminder (Nov 27). Off until the player switches it on in Company > Settings, which is when
   Android asks for permission to post notifications. When the game goes to the background it schedules one
   notice for the moment away earnings hit their time limit, and cancels it when the game comes back. */
(function () {
'use strict';
const cap = window.Capacitor, KEY = 'idle-roundsman-reminder';
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.registerPlugin);
const LN = native ? cap.registerPlugin('LocalNotifications') : null, ID = 1;
let on = false; try { on = localStorage.getItem(KEY) === '1'; } catch (e) { /* private mode */ }
const save = v => { on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* private mode */ } };
async function enable() {
  if (!LN) return 'Reminders work in the phone app.';
  try {
    let p = await LN.checkPermissions(); if (p.display !== 'granted') p = await LN.requestPermissions();
    if (p.display !== 'granted') { save(false); return 'Notifications are turned off for Idle Roundsman in your phone settings.'; }
    save(true); return '';
  } catch (e) { return 'Could not turn on reminders.'; }
}
function disable() { save(false); cancel(); }
function cancel() { if (LN) LN.cancel({ notifications: [{ id: ID }] }).catch(() => {}); }
/* at: when the routes stop (ms since 1970); hours: the away limit, for the message */
function schedule(at, hours) {
  if (!LN || !on || at < Date.now() + 60000) return;
  LN.schedule({ notifications: [{ id: ID, title: 'Your routes have stopped', body: 'Your crews ran ' + hours + ' hours and parked the trucks. Open Idle Roundsman to get them rolling again.', schedule: { at: new Date(at), allowWhileIdle: true } }] }).catch(() => {});
}
window.Reminder = { native, get on() { return on; }, enable, disable, schedule, cancel };
})();
