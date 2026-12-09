// Math Puzzle as a web app: the whole game runs in the phone's browser and works offline once opened.
// Puzzles come from bank.json (written by "MathPuzzle.exe --webbank"). Score, time limits, ranks and ratings follow the
// PC app (src/MathPuzzle.cs, MathRank.cs, MathRating.cs). Everything the player does stays on the phone (localStorage), and in their own Google Drive when they sign in (sync.js).
'use strict';

const T = {
  app: 'Math Puzzle', loading: 'Loading…',
  noBank: 'The puzzles did not load. Connect to the internet once, then try again.', retry: 'Try again',
  install: 'To put Math Puzzle on your home screen: tap Share, then Add to Home Screen. Add it before you play: the icon keeps its own scores.',
  iconStyle: 'Icon style', iconStyles: ['Plain', 'Detailed', 'Soft', 'Glass'],
  iconStyleNote: 'Changes the icon of this page. For your home screen, choose the style first, then tap Share, then Add to Home Screen.',
  iconStyleInstalled: 'An app already on the home screen keeps its icon: iPhone cannot change it. To use a new style, delete the app from the home screen, open this page in Safari, choose the style, then add it again.',
  today: 'Today’s quiz', start: 'Start today’s quiz', resume: 'Resume today’s quiz', see: 'See today’s result',
  ready: n => n + ' puzzles, one attempt a day. The clock starts when you tap Start.',
  partial: (n, total) => n + ' of ' + total + ' answered. The clock of the current puzzle keeps running.',
  done: score => 'Finished. Score ' + score + '.',
  practice: 'Practice modes (3 minutes)', test: 'Test attempt (not recorded)', history: 'Past quizzes',
  catchUp: 'Unfinished days of the last week', pastDay: (date, n, total) => date + (n ? '  ·  ' + n + ' of ' + total + ' answered' : ''),
  modes: ['Spark', 'Surge', 'Inferno', 'Mixer'],
  blurbs: ['Easy puzzles, one after another.', 'Medium puzzles that bite back.', 'Hard puzzles, no mercy.', 'Every level shuffled together.'],
  levels: ['Easy', 'Medium', 'Hard', 'Extra hard'],
  ranks: ['Rookie', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Legend'],
  noGames: 'no games yet', games: n => n + (n === 1 ? ' game' : ' games'), rating: 'Daily rating: ',
  score: 'Score', over: 'over the time', pick: 'Pick an answer, then confirm it. Nothing is scored until you confirm.',
  confirm: 'Confirm', skip: 'Skip', next: 'Next', results: 'See results', leave: 'Leave', back: 'Back',
  correct: 'Correct. ', wrong: 'Not quite. ', skipped: 'Skipped. ',
  saved: s => ' + ' + s + ' s saved', streak: n => ', each ^ ' + n + ' in a row', wrongStreak: n => ' ^ ' + n + ' wrong in a row',
  overCost: (points, s) => ', including ' + points + ' for ' + s + ' s over the time',
  progress: (n, total, level) => 'Puzzle ' + n + ' of ' + total + '  ·  ' + level, solved: n => n + ' solved',
  rightOf: (right, total) => right + ' of ' + total + ' right', of: (right, total) => right + ' of ' + total,
  passed: '✓  Passed', failed: '✗  Failed', tomorrow: 'Come back tomorrow for the next quiz.',
  testNote: 'Test attempt: not recorded.', practiceNote: 'Practice: counts for your rating.',
  unsaved: 'The answer could not be saved on this phone, so it was not counted. Free some space or turn off private browsing, then try again.',
  privacy: 'Scores stay on this phone. Removing the home screen icon removes them.',
  privacySync: 'Scores stay on this phone and in a hidden app folder of your own Google Drive. The app cannot see your other files.',
  google: 'Google sync', signIn: 'Sign in with Google', signOut: 'Sign out of Google', syncNow: 'Sync now', syncing: 'Syncing…',
  syncOff: 'Not set up yet.', syncOut: 'Sign in to keep your quizzes and ratings the same on all your devices.',
  syncExpired: 'Sync paused: Google asks you to sign in again.', syncedAt: time => 'Synced ' + time + '.', syncReady: 'Signed in.',
  syncFailed: 'Could not sync. Check the connection and try again; nothing is lost.', syncRefused: 'Google sign-in did not finish, or access to the app folder was not allowed. Sign in again and allow it.',
  checking: 'Checking your other devices…',
  account: 'Account', accountOut: 'Sign in with a key and a password to keep your own progress on this phone, separate from other players.',
  accountIn: key => 'Signed in as ' + key + '. Your progress is saved to this account.', accountKey: 'Sign-in key', accountPassword: 'Password',
  accountSignIn: 'Sign in', accountCreate: 'Create account', accountLeave: 'Sign out', accountDelete: 'Delete account', accountWorking: 'Working…',
  accountLeaveNote: 'Signing out clears the progress from this screen; it stays in the account.', accountSavedAt: time => 'Saved ' + time + '.',
  accountDeleteAsk: 'Delete this account and all its progress? This cannot be undone.', accountDeleteYes: 'Yes, delete', accountDeleteNo: 'Cancel',
  accountNote: 'The account lives in this browser only: it is a demo store, not a secure server. Do not reuse a password you use elsewhere.',
  accountError: { badKey: 'The key needs 3 to 32 letters, digits, dots, dashes or underscores.', badPassword: 'The password needs at least 6 characters.',
    taken: 'That key is already used on this phone. Pick another, or sign in.', unknown: 'No account with that key on this phone.', wrong: 'The password does not match.',
    storage: 'The account could not be saved on this phone. Free some space or turn off private browsing.', unsupported: 'This browser cannot protect passwords. Open the app over https.' },
  keys: 'Keyboard: A to E picks an answer, Enter confirms, S skips, Esc leaves.'
};

// ---- score (as in src/MathPuzzle.cs, MathScore) ----
const GAIN = [1.01, 2.02, 2.525, 3.03], PENALTY = [1, 2, 2.5, 3], LIMIT = [60, 90, 120, 180], OVER_COST = [1, 2, 1000, 10000];
const PASS = 100, LOWEST = -25000000, PRACTICE_SECONDS = 180, RANK_FLOOR = [0, 10, 100, 1e3, 1e6, 1e9, 1e12];
const raised = (b, e) => { const v = Math.pow(b, e); return Number.isFinite(v) ? v : 1e300; };
const overOf = (level, s) => Math.max(0, s - LIMIT[level]), savedOf = (level, s) => Math.max(0, LIMIT[level] - s);
function tally(puzzles, result, seconds) {
  const t = { score: 0, right: 0, wrong: 0 };
  for (let i = 0; i < result.length; i++) {
    if (result[i] < 0) continue;
    const level = puzzles[i].l;
    if (result[i] === 1) { t.score += raised(GAIN[level], t.right + 1) + raised(savedOf(level, seconds[i]), t.right + 1); t.right++; t.wrong = 0; }
    else { t.score -= raised(PENALTY[level], t.wrong + 1); t.wrong++; t.right = 0; }
    t.score -= OVER_COST[level] * overOf(level, seconds[i]);
    if (t.score < LOWEST) t.score = LOWEST;
  }
  return t;
}
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg'];
const figure = (v, most, least = 0) => v.toLocaleString(undefined, { maximumFractionDigits: most, minimumFractionDigits: least, useGrouping: false });
function format(v, signed) {
  const a = Math.abs(v);
  const sign = Math.round(a * 100) === 0 ? '' : v < 0 ? '−' : signed ? '+' : '';
  if (a < 1000) return sign + figure(a, 3);
  let m = a, g = 0;
  while (m >= 1000 && g < SUFFIX.length - 1) { m /= 1000; g++; }
  if (m < 1000) return sign + figure(Math.floor(m * 100) / 100, 2) + SUFFIX[g];
  const exp = Math.floor(Math.log10(a));
  return sign + figure(Math.floor(a / Math.pow(10, exp) * 100) / 100, 2, 2) + ' × 10' + String(exp).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
}
function rank(score) { let r = 0; while (r + 1 < RANK_FLOOR.length && score >= RANK_FLOOR[r + 1] - 1e-9) r++; return T.ranks[r]; }

// ---- storage ----
function read(key, otherwise) { try { const v = JSON.parse(localStorage.getItem('mp.' + key)); return v === null ? otherwise : v; } catch (e) { return otherwise; } }
function write(key, value) { try { localStorage.setItem('mp.' + key, JSON.stringify(value)); return true; } catch (e) { return false; } }

// ---- icon style ----
// The icon of the page, and of the home screen when the app is added: one of four looks (the same as the PC apps').
const ICON_STYLES = ['plain', 'detailed', 'soft', 'glass'];
const iconFile = (style, size) => style === 'plain' ? 'icon-' + size + '.png' : 'icons/' + style + '-' + size + '.png';
let iconStyle = ICON_STYLES.includes(read('iconStyle', 'plain')) ? read('iconStyle', 'plain') : 'plain';
function wearIcon() {
  for (const id of ['touchIcon', 'tabIcon']) document.getElementById(id).href = iconFile(iconStyle, 180);
  // An iPhone may take the home screen icon from the manifest instead: each style has its own manifest.
  document.getElementById('manifestLink').href = iconStyle === 'plain' ? 'manifest.webmanifest' : 'manifest-' + iconStyle + '.webmanifest';
}
function iconCard() {
  const grid = el('div', undefined, 'styles');
  ICON_STYLES.forEach((style, i) => {
    const b = button('', 'style', () => { iconStyle = style; write('iconStyle', style); wearIcon(); home(); });
    const img = el('img'); img.src = iconFile(style, 180); img.alt = ''; img.width = img.height = 48;
    b.append(img, el('span', T.iconStyles[i]));
    b.setAttribute('aria-pressed', String(style === iconStyle));
    grid.append(b);
  });
  const card = el('div', undefined, 'card stack');
  card.append(el('b', T.iconStyle), grid, el('p', navigator.standalone ? T.iconStyleInstalled : T.iconStyleNote, 'muted'));
  return card;
}
wearIcon();

// ---- days ----
const pad = n => String(n).padStart(2, '0');
const dayKey = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
const dateOf = key => new Date(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8));
const longDate = key => dateOf(key).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const countFor = key => +key.slice(0, 4) >= 2027 ? [1, 3, 6, 10] : [1, 3, 6, 0];      // easy, medium, hard, extra hard

// A day stays open for a week: it can be played, or finished, as long as it is not completed.
const CATCH_UP_DAYS = 7, FIRST_DAY = '20261122';
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
const playable = key => key >= FIRST_DAY && key >= daysAgo(CATCH_UP_DAYS) && key <= daysAgo(0);

// rating(day) = 0.8 * rating before + 0.2 * (average score of that day's games); after 100 days without one, 0.1 and 0.9
function ratingText(kind) {
  const days = new Map();
  for (const g of read('games', [])) if (g.k === kind) { const d = days.get(g.d) || { sum: 0, n: 0 }; d.sum += g.s; d.n++; days.set(g.d, d); }
  let rating = 0, before = null, games = 0;
  for (const key of [...days.keys()].sort()) {
    const d = days.get(key), when = dateOf(key);
    const keep = before && Math.round((when - before) / 86400000) > 100 ? 0.1 : 0.8;
    rating = keep * rating + (1 - keep) * (d.sum / d.n); before = when; games += d.n;
  }
  return games ? format(rating) + '  (' + T.games(games) + ')' : T.noGames;
}
function record(kind, day, score) {
  const games = read('games', []).filter(g => !(kind === 0 && g.k === 0 && g.d === day));
  games.push(kind === 0 ? { d: day, k: kind, s: score } : { d: day, k: kind, s: score, t: Date.now() });
  write('games', games);
}

// ---- puzzles ----
let bank = null;
// The same date always draws the same numbers.
function seeded(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffled(list, random) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// "count" puzzles of a level, taking the kinds in turn so that no kind comes again before the others had theirs.
function draw(level, count, random, taken) {
  const kinds = new Map();
  for (const p of shuffled(bank.levels[Math.min(level, 2)], random)) { if (taken.has(p.q)) continue; if (!kinds.has(p.f)) kinds.set(p.f, []); kinds.get(p.f).push(p); }
  const order = shuffled([...kinds.keys()], random), made = [];
  for (let turn = 0; made.length < count && order.some(k => kinds.get(k).length); turn++) {
    const p = kinds.get(order[turn % order.length]).pop();
    if (p) { taken.add(p.q); made.push({ ...p, l: level }); }
  }
  return made;
}
function setFor(counts, random) { const taken = new Set(); return counts.flatMap((n, level) => n ? draw(level, n, random, taken) : []); }
function practiceSet(mode) {
  const taken = new Set();
  const all = (mode < 3 ? [mode] : [0, 1, 2]).flatMap(level => bank.levels[level].map(p => ({ ...p, l: level })));
  return shuffled(all, Math.random).filter(p => !taken.has(p.q) && taken.add(p.q));
}

// ---- Google sync ----
let syncProblem = '';
function sync() {
  if (Account.signedIn()) Account.sync().then(changed => { if (changed) arrived(); accountShow(); }, () => {});
  if (Sync.state() !== 'ready') return Promise.resolve();
  const run = Sync.now().then(changed => { syncProblem = ''; if (changed) arrived(); }, () => { syncProblem = Sync.state() === 'ready' ? T.syncFailed : ''; }).then(syncShow);
  syncShow();
  return run;
}
// Answers came from another device.
function arrived() {
  if (!game) { home(); return; }
  if (game.kind !== 'daily') return;
  const d = dailySaved(game.day);
  if (!d || d.set.map(p => p.q).join() !== game.set.map(p => p.q).join()) { home(); return; }
  const open = !game.finished && !game.revealed && d.result[game.idx] >= 0;
  Object.assign(game, { result: d.result, seconds: d.seconds, at: d.at || game.at, startIdx: d.startIdx, start: d.start });
  if (open) resumeDaily();
}
// ---- account (sign-in key and password, see account.js) ----
let accountCard = null, accountProblem = '', accountBusy = false, confirmDelete = false, typedKey = '';
function accountShow() {
  if (!accountCard) return;
  const parts = [el('b', T.account)];
  if (Account.signedIn()) {
    const at = Account.updated();
    parts.push(el('p', T.accountIn(Account.current()), 'muted'), el('p', (at ? T.accountSavedAt(new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })) + ' ' : '') + T.accountLeaveNote, 'muted'));
    if (confirmDelete) {
      const note = el('p', T.accountDeleteAsk, 'bad'); note.setAttribute('role', 'alert');
      parts.push(note, button(T.accountDeleteYes, '', () => { Account.remove(); confirmDelete = false; home(); }), button(T.accountDeleteNo, '', () => { confirmDelete = false; accountShow(); }));
    } else {
      parts.push(button(T.accountLeave, '', async () => { accountBusy = true; accountShow(); const ok = await Account.leave(); accountBusy = false; accountProblem = ok ? '' : T.accountError.storage; home(); }),
        button(T.accountDelete, '', () => { confirmDelete = true; accountShow(); }));
    }
  } else {
    const key = el('input'), pass = el('input');
    key.id = 'accKey'; key.autocomplete = 'username'; key.autocapitalize = 'none'; key.spellcheck = false; key.maxLength = 32;
    key.value = typedKey; key.oninput = () => { typedKey = key.value; };
    pass.id = 'accPass'; pass.type = 'password'; pass.autocomplete = 'current-password'; pass.maxLength = 200;
    const kl = el('label', T.accountKey), pl = el('label', T.accountPassword);
    kl.htmlFor = key.id; pl.htmlFor = pass.id;
    const go = make => async () => {
      accountBusy = true; accountProblem = ''; accountShow();
      const why = await (make ? Account.create(key.value, pass.value) : Account.check(key.value, pass.value));
      accountBusy = false; accountProblem = why ? T.accountError[why] : '';
      if (!why) { typedKey = ''; try { await Account.sync(); } catch (e) {} home(); } else accountShow();
    };
    const signIn = button(accountBusy ? T.accountWorking : T.accountSignIn, '', go(false)), create = button(T.accountCreate, '', go(true));
    signIn.disabled = create.disabled = accountBusy;
    parts.push(el('p', T.accountOut, 'muted'), kl, key, pl, pass, accountProblem ? Object.assign(el('p', accountProblem, 'bad'), { role: 'alert' }) : null, signIn, create);
  }
  parts.push(el('p', T.accountNote, 'muted'));
  accountCard.replaceChildren(...parts.filter(Boolean));
}
let syncCard = null;
function syncShow() {
  if (!syncCard) return;
  const state = Sync.state(), at = Sync.lastAt();
  const line = state === 'off' ? T.syncOff : state === 'out' ? T.syncOut : state === 'expired' ? T.syncExpired
    : Sync.busy() ? T.syncing : at ? T.syncedAt(new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })) : T.syncReady;
  const status = el('p', line, 'muted');
  status.setAttribute('role', 'status');
  const parts = [el('b', T.google), status, syncProblem ? el('p', syncProblem, 'bad') : null];
  if (state === 'ready') { const b = button(T.syncNow, '', () => sync()); b.disabled = Sync.busy(); parts.push(b); }
  else { const b = button(T.signIn, '', () => location.assign(Sync.signInUrl())); b.disabled = state === 'off' || !navigator.onLine; parts.push(b); }
  if (state === 'ready' || state === 'expired') parts.push(button(T.signOut, '', () => { Sync.signOut(); syncProblem = ''; home(); }));
  syncCard.replaceChildren(...parts.filter(Boolean));
}

// ---- the game ----
const view = document.getElementById('view');
let game = null;      // null: the first page; else { kind, mode, day, set, result, seconds, idx, startIdx, start, revealed, finished, chosen, why }
let timer = 0, notice = '';

// The drifting pieces only show where no clock is running.
function calm(yes) { document.getElementById('sky').hidden = !yes; }
function el(tag, text, cls) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
function button(text, cls, act) { const b = el('button', text, cls); b.type = 'button'; b.onclick = act; return b; }
function show(...parts) { view.replaceChildren(...parts.filter(Boolean)); }
let lastScreen = '';
function toTop(screen) { if (screen !== lastScreen) { lastScreen = screen; window.scrollTo(0, 0); } }

function dailySaved(day) {
  const d = read('daily.' + day, null);
  return d && Array.isArray(d.set) && Array.isArray(d.result) && Array.isArray(d.seconds) ? d : null;
}
const answered = d => d.result.filter(r => r >= 0).length;

// A past or running day as the season's challenges count it.
function seasonDay(date) {
  const d = dailySaved(dayKey(date));
  if (!d || !answered(d)) return null;
  const rightAt = levels => d.set.filter((p, i) => levels.includes(p.l) && d.result[i] === 1).length;
  const complete = answered(d) === d.set.length, easy = d.set.filter(p => p.l === 0).length;
  return { right: rightAt([0, 1, 2, 3]), hard: rightAt([2, 3]), complete: complete, passed: complete && tally(d.set, d.result, d.seconds).score >= PASS - 1e-9,
    clean: complete && d.set.every((p, i) => overOf(p.l, d.seconds[i]) === 0), easy: easy > 0 && rightAt([0]) === easy };
}
// Today's theme is put on the page; returns what the season card shows.
function season() { const now = Season.of(new Date(), seasonDay); Season.wear(now); return now; }
function title(now) { const h = el('h1', undefined, 'title'); h.append(Season.emblem(now.theme.e, 'emblem'), el('span', T.app)); return h; }

function home() {
  clearInterval(timer); game = null; toTop('home'); calm(true);
  const day = dayKey(new Date()), saved = dailySaved(day);
  const total = saved ? saved.set.length : countFor(day).reduce((a, b) => a + b), done = saved ? answered(saved) : 0;
  const card = el('div', undefined, 'card');
  card.append(el('b', T.today), el('p', longDate(day), 'muted'), el('p', done === 0 ? T.ready(total) : done < total ? T.partial(done, total) : T.done(format(tally(saved.set, saved.result, saved.seconds).score))));
  const modes = T.modes.map((name, i) => { const b = button('', '', () => startPractice(i)); b.append(el('b', name), el('span', T.blurbs[i] + '\n' + ratingText(i + 1), 'muted')); return b; });
  let keys = []; try { keys = Object.keys(localStorage).filter(k => k.startsWith('mp.daily.')).map(k => k.slice(9)).filter(k => k !== day).sort().reverse(); } catch (e) {}
  const past = keys.slice(0, 60).map(k => {
    const d = dailySaved(k); if (!d) return null;
    const score = tally(d.set, d.result, d.seconds).score, whole = answered(d) === d.set.length, good = whole && score >= PASS - 1e-9;
    const c = el('div', undefined, 'card');
    c.append(el('b', longDate(k)), el('p', (whole ? (good ? T.passed : T.failed) + '  ·  ' : '') + T.score + ' ' + format(score) + '  ·  ' + T.rightOf(d.result.filter(r => r === 1).length, d.set.length), good ? 'good' : whole ? 'bad' : 'muted'));
    return c;
  }).filter(Boolean);
  const open = Array.from({ length: CATCH_UP_DAYS }, (_, i) => daysAgo(i + 1)).filter(playable).map(k => {
    const d = dailySaved(k), n = d ? answered(d) : 0, all = d ? d.set.length : countFor(k).reduce((a, b) => a + b);
    return n < all ? button(T.pastDay(longDate(k), n, all), '', () => startAfterSync(k)) : null;
  }).filter(Boolean);
  const install = navigator.standalone === false ? el('p', T.install, 'card') : null;
  syncCard = el('div', undefined, 'card stack');
  syncShow();
  accountCard = el('div', undefined, 'card stack');
  accountShow();
  // another device may have answered already: look first, but never wait long
  async function startAfterSync(key) {
    if (Sync.state() === 'ready' && navigator.onLine) {
      daily.disabled = true; daily.textContent = T.checking;
      await Promise.race([sync(), new Promise(r => setTimeout(r, 5000))]);
      if (game) return;
    }
    startDaily(key);
  }
  const daily = button(done === 0 ? T.start : done < total ? T.resume : T.see, 'main', () => startAfterSync(dayKey(new Date())));
  const now = season();
  show(title(now), install, notice ? el('p', notice, 'card bad') : null, card, daily, open.length ? el('h2', T.catchUp) : null, ...open, el('p', T.rating + ratingText(0), 'muted'), Season.card(now),
    el('h2', T.practice), ...modes, button(T.test, '', startTest), past.length ? el('h2', T.history) : null, ...past,
    iconCard(), accountCard, syncCard, el('p', Sync.state() === 'off' || Sync.state() === 'out' ? T.privacy : T.privacySync, 'muted'));
  notice = '';
}

function begin(kind, set, more) {
  game = Object.assign({ kind: kind, set: set, result: set.map(() => -1), seconds: set.map(() => 0), at: set.map(() => 0), idx: 0, startIdx: -1, start: Date.now(), revealed: false, finished: false, chosen: -1, why: '' }, more);
}
function keep() { return write('daily.' + game.day, { set: game.set, result: game.result, seconds: game.seconds, at: game.at, startIdx: game.startIdx, start: game.start }); }
function startDaily(day) {
  const saved = dailySaved(day);
  begin('daily', saved ? saved.set : setFor(countFor(day), seeded(+day)), { day: day });
  if (saved) Object.assign(game, { result: saved.result, seconds: saved.seconds, at: saved.at || game.at, startIdx: saved.startIdx, start: saved.start });
  resumeDaily();
}
// The first puzzle without an answer; its clock starts once and keeps running while the app is closed.
function resumeDaily() {
  game.idx = game.result.findIndex(r => r < 0);
  if (game.idx < 0) { game.idx = game.set.length; game.finished = true; }
  else if (game.startIdx !== game.idx) {
    game.startIdx = game.idx; game.start = Date.now();
    if (!keep()) { notice = T.unsaved; home(); return; }
  }
  render();
}
function startTest() { begin('test', setFor(countFor(dayKey(new Date())), Math.random)); render(); }
function startPractice(mode) { begin('practice', practiceSet(mode), { mode: mode, ends: Date.now() + PRACTICE_SECONDS * 1000 }); render(); }

const elapsed = () => Math.max(0, (Date.now() - game.start) / 1000);
function stale() {
  if (game.kind === 'daily' && !game.finished && !playable(game.day)) { home(); return true; }
  if (game.kind === 'practice' && !game.finished && Date.now() >= game.ends) { finishPractice(); return true; }
  return false;
}

function answer(pick) {
  if (!game || game.finished || game.revealed || stale()) return;
  if (pick === -1 && game.kind === 'daily') return;
  const i = game.idx, p = game.set[i];
  const before = tally(game.set, game.result, game.seconds).score;
  const used = game.kind === 'practice' ? LIMIT[p.l] : Math.floor(elapsed());   // practice: no time bonus, no overtime
  const res = pick === -1 ? 2 : pick === p.c ? 1 : 0;
  game.result[i] = res; game.seconds[i] = used; game.at[i] = Date.now();
  // saved before it is shown: an answer that could not be saved is not revealed
  if (game.kind === 'daily' && !keep()) { game.result[i] = -1; game.seconds[i] = 0; notice = T.unsaved; home(); return; }
  if (game.kind === 'daily' && answered(game) === game.set.length) record(0, game.day, tally(game.set, game.result, game.seconds).score);
  game.revealed = true; game.chosen = pick;
  const after = tally(game.set, game.result, game.seconds), over = overOf(p.l, used), saved = savedOf(p.l, used);
  const detail = res === 1 ? ' (' + format(GAIN[p.l]) + (saved ? T.saved(saved) : '') + (after.right > 1 ? T.streak(after.right) : '') + ')'
    : after.wrong > 1 ? ' (' + format(PENALTY[p.l]) + T.wrongStreak(after.wrong) + ')' : '';
  game.why = (res === 2 ? T.skipped : '') + (res === 1 ? T.correct : T.wrong) + T.score + ' ' + format(after.score - before, true) + detail +
    (over ? T.overCost(format(-OVER_COST[p.l] * over), over) : '') + '. ' + p.w;
  render();
  if (game.kind === 'daily') sync();
}
function next() {
  if (!game || game.finished || !game.revealed || stale()) return;
  game.revealed = false; game.why = ''; game.chosen = -1;
  if (game.kind === 'daily') { resumeDaily(); return; }
  game.idx++; game.start = Date.now();
  if (game.idx >= game.set.length) { if (game.kind === 'practice') { finishPractice(); return; } game.finished = true; }
  render();
}
function finishPractice() {
  const n = game.result.filter(r => r >= 0).length;
  game.set = game.set.slice(0, n); game.result = game.result.slice(0, n); game.seconds = game.seconds.slice(0, n);
  game.finished = true; game.revealed = false;
  if (n) record(game.mode + 1, dayKey(new Date()), tally(game.set, game.result, game.seconds).score);
  render();
  sync();
}

function clock(s) { const a = Math.abs(s); return (s < 0 ? '+' : '') + Math.floor(a / 60) + ':' + pad(a % 60); }
let keyed = {};
function render() {
  clearInterval(timer); keyed = {};
  const t = tally(game.set, game.result, game.seconds), right = game.result.filter(r => r === 1).length;
  const note = game.kind === 'test' ? T.testNote : game.kind === 'practice' ? T.practiceNote : '';
  calm(game.finished);
  if (game.finished) {
    toTop('result');
    const good = game.kind === 'practice' || t.score >= PASS - 1e-9, c = el('div', undefined, 'card');
    c.append(el('h1', game.kind === 'practice' ? T.modes[game.mode] + '  ·  ' + T.solved(right) : good ? T.passed : T.failed, good ? 'good' : 'bad'),
      el('p', T.score + ' ' + format(t.score) + '  ·  ' + rank(t.score)), el('p', T.rightOf(right, game.set.length)));
    T.levels.forEach((name, level) => {
      const n = game.set.filter(q => q.l === level).length;
      if (n) c.append(el('p', name + ': ' + T.of(game.set.filter((q, i) => q.l === level && game.result[i] === 1).length, n)));
    });
    if (game.kind === 'daily' && game.day === dayKey(new Date())) c.append(el('p', T.tomorrow, 'muted'));
    const back = button(T.back, 'main', home);
    keyed = { Escape: back };
    show(c, note ? el('p', note, 'muted') : null, game.kind === 'daily' ? Season.card(season()) : null, back);
    back.focus({ preventScroll: true });
    return;
  }
  toTop(game.kind + game.idx);
  const p = game.set[game.idx], flex = game.kind !== 'daily';
  const head = el('div', undefined, 'row'), time = el('span', '', 'clock');
  time.setAttribute('role', 'timer');
  head.append(el('span', game.kind === 'practice' ? T.modes[game.mode] + '  ·  ' + T.solved(right) : T.progress(game.idx + 1, game.set.length, T.levels[p.l]), 'muted'), time);
  let pick = -1;
  const confirm = button(T.confirm, 'main', () => answer(pick));
  confirm.disabled = true;
  const options = p.o.map((text, k) => {
    const letter = 'ABCDE'[k];
    const b = button(letter + '     ' + text, '', () => {
      if (!flex) { answer(k); return; }
      pick = k; confirm.disabled = false;
      options.forEach((o, j) => { o.classList.toggle('picked', j === k); o.setAttribute('aria-pressed', j === k); });
    });
    keyed[letter.toLowerCase()] = keyed[String(k + 1)] = b;
    if (game.revealed) {
      b.disabled = true;
      if (k === p.c) { b.className = 'right'; b.textContent = '✓   ' + b.textContent; }
      else if (k === game.chosen) { b.className = 'wrong'; b.textContent = '✗   ' + b.textContent; }
    }
    return b;
  });
  const parts = [head, el('p', T.score + ' ' + format(t.score) + '  ·  ' + rank(t.score), 'muted'), el('p', p.q, 'card question'), ...options];
  let forward = null;
  if (game.revealed) {
    const why = el('p', game.why, game.result[game.idx] === 1 ? 'card good' : 'card');
    why.setAttribute('role', 'status');
    forward = button(game.kind !== 'practice' && game.idx + 1 >= game.set.length ? T.results : T.next, 'main', next);
    keyed.Enter = forward;
    parts.push(why, forward);
  } else if (flex) {
    const skip = button(T.skip, '', () => answer(-1));
    keyed.Enter = confirm; keyed.s = skip;
    parts.push(el('p', T.pick, 'muted'), confirm, skip);
  }
  const leave = button(T.leave, '', home);
  keyed.Escape = leave;
  parts.push(leave, note ? el('p', note, 'muted') : null, matchMedia('(pointer: fine)').matches ? el('p', T.keys, 'muted') : null);
  show(...parts);
  if (forward) forward.focus({ preventScroll: true });
  const tick = () => {
    const left = game.kind === 'practice' ? (game.ends - Date.now()) / 1000 : LIMIT[p.l] - (game.revealed ? game.seconds[game.idx] : elapsed());
    const s = left >= 0 ? Math.ceil(left) : -Math.floor(-left);
    time.textContent = clock(s) + (left < 0 ? ' ' + T.over : '');
    time.className = 'clock' + (left <= 20 ? ' bad' : '');
    if (!game.finished) stale();
  };
  timer = setInterval(tick, 250);
  tick();
}

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON' && !(document.activeElement.getAttribute('aria-pressed') === 'true')) return;   // the focused button acts by itself
  const b = keyed[key];
  if (b && !b.disabled) { e.preventDefault(); b.click(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && bank) { if (!game) home(); else if (!game.finished) stale(); sync(); } });
window.addEventListener('online', () => { syncShow(); sync(); });

async function load() {
  show(el('h1', T.app), el('p', T.loading, 'muted'));
  try {
    const r = await fetch('bank.json');
    if (!r.ok) throw new Error(r.status);
    bank = await r.json();
  } catch (e) { show(el('h1', T.app), el('p', T.noBank, 'card bad'), button(T.retry, 'main', load)); return; }
  if (Sync.arrive() === 'refused') syncProblem = T.syncRefused;
  home();
  sync();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
load();
