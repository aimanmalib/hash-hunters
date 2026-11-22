// Hash Hunters — every floor is a real Sepolia block. Tunable values live in CONFIG.
'use strict';

const CONFIG = {
  rpcs: [
    'https://ethereum-sepolia-rpc.publicnode.com',
    'https://sepolia.drpc.org',
    'https://1rpc.io/sepolia'
  ],
  explorer: 'https://sepolia.etherscan.io/block/',
  rpcTimeoutMs: 7000,
  pollMs: 4000,
  simBlockMs: 12000,       // offline fallback block time
  gasMax: 5,
  gasMaxCap: 8,
  chargeMax: 3,            // enemy front-run meter
  bossEvery: 5,
  floorScale: 0.17,        // enemy stat growth per floor
  player: { hp: 48, atk: 9, def: 3, potions: 3, gas: 1 },
  between: { heal: 0.2 },  // heal share between floors
  quietFullness: 0.25,
  congestedFullness: 0.6,
  legendaryWords: ['dead', 'beef', 'cafe', 'babe', 'face', 'f00d', 'c0de'],
  enemySkillChance: 0.3,
  critChance: 0.12,
  enemyDelayMs: 650
};

const ELEMENTS = ['fire', 'leaf', 'water', 'volt', 'void'];
const BEATS = { fire: 'leaf', leaf: 'water', water: 'fire', volt: 'void', void: 'volt' };
const EL_HUE = { fire: 12, leaf: 110, water: 205, volt: 52, void: 280 };
const SYL = ['ka', 'zu', 'mo', 'rex', 'gor', 'bly', 'nak', 'shi', 'tor', 'vex', 'pli', 'dra', 'quo', 'mun',
  'ba', 'zel', 'kri', 'oth', 'ner', 'fu', 'gli', 'yom', 'sar', 'tek', 'wub', 'lan', 'hax', 'pyr', 'ost', 'dee', 'bok', 'jin'];

// ---------- helpers ----------
const $ = (s) => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem('hh_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hh_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
};
let LANG = store.get('lang', (navigator.language || 'en').toLowerCase().startsWith('ms') ? 'ms' : 'en');
function t(key, vars) {
  let s = (STR[LANG] && STR[LANG][key]) ?? STR.en[key] ?? key;
  if (vars && typeof s === 'string') for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}
const elName = (el) => t('el_' + el);
const short = (h) => h.slice(0, 10) + '…' + h.slice(-6);
const fmt = (n) => n.toLocaleString('en-US');

// ---------- sound (tiny WebAudio blips, no files) ----------
const Sound = {
  on: store.get('sound', true), ctx: null,
  play(kind) {
    if (!this.on) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), now = c.currentTime;
      const P = {
        hit: ['square', 220, 90, 0.12], crit: ['sawtooth', 440, 80, 0.2], heal: ['triangle', 330, 880, 0.25],
        block: ['sine', 880, 1320, 0.08], hurt: ['square', 140, 60, 0.18], win: ['triangle', 523, 1046, 0.4],
        lose: ['sawtooth', 300, 50, 0.6], big: ['sawtooth', 110, 900, 0.45], click: ['sine', 660, 660, 0.04]
      }[kind] || ['sine', 440, 440, 0.05];
      o.type = P[0]; o.frequency.setValueAtTime(P[1], now); o.frequency.exponentialRampToValueAtTime(P[2], now + P[3]);
      g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.0001, now + P[3]);
      o.connect(g).connect(c.destination); o.start(now); o.stop(now + P[3] + 0.02);
    } catch (e) { /* audio unavailable */ }
  }
};

// ---------- chain (read-only JSON-RPC, simulated fallback) ----------
function fakeHash(seed) {
  let out = '';
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < 8; i++) {
    h1 = Math.imul(h1 ^ (h2 >>> 15) ^ i, 2654435761); h2 = Math.imul(h2 ^ (h1 >>> 13) ^ (i * 7), 1597334677);
    out += ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  }
  return '0x' + out;
}
const Chain = {
  online: null, head: 0, rpcIdx: 0, cache: new Map(), simT0: 0, simBase: 0,
  async rpc(method, params) {
    for (let i = 0; i < CONFIG.rpcs.length; i++) {
      const url = CONFIG.rpcs[(this.rpcIdx + i) % CONFIG.rpcs.length];
      const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), CONFIG.rpcTimeoutMs);
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ac.signal,
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        const j = await r.json(); clearTimeout(tm);
        if (j && 'result' in j) { this.rpcIdx = (this.rpcIdx + i) % CONFIG.rpcs.length; return j.result; }
      } catch (e) { clearTimeout(tm); }
    }
    throw new Error('all rpcs failed');
  },
  norm(b) {
    const used = parseInt(b.gasUsed, 16), lim = parseInt(b.gasLimit, 16) || 1;
    return { number: parseInt(b.number, 16), hash: b.hash, txs: (b.transactions || []).length, fullness: used / lim, sim: false };
  },
  sim(n) {
    const h = fakeHash(n);
    return { number: n, hash: h, txs: parseInt(h.slice(2, 4), 16), fullness: parseInt(h.slice(4, 6), 16) / 255, sim: true };
  },
  async init() {
    try {
      const n = parseInt(await this.rpc('eth_blockNumber', []), 16);
      if (!n) throw new Error('bad head');
      this.online = true; this.head = n;
    } catch (e) {
      this.online = false; this.simBase = 9000000; this.simT0 = Date.now(); this.head = this.simBase;
    }
    return this.head;
  },
  async poll() {
    if (!this.online) return this.simBase + Math.floor((Date.now() - this.simT0) / CONFIG.simBlockMs);
    try { const n = parseInt(await this.rpc('eth_blockNumber', []), 16); if (n) this.head = Math.max(this.head, n); } catch (e) { /* keep last */ }
    return this.head;
  },
  async block(n) {
    if (this.cache.has(n)) return this.cache.get(n);
    if (!this.online) { if (n > await this.poll()) return null; const b = this.sim(n); this.cache.set(n, b); return b; }
    try {
      const raw = await this.rpc('eth_getBlockByNumber', ['0x' + n.toString(16), false]);
      if (!raw) return null;
      const b = this.norm(raw); this.cache.set(n, b); return b;
    } catch (e) { return null; }
  }
};

// ---------- monsters from hashes ----------
function bytesOf(hash) { const a = []; for (let i = 2; i < 66; i += 2) a.push(parseInt(hash.slice(i, i + 2), 16)); return a; }
function makeMonster(block, floor) {
  const b = bytesOf(block.hash);
  const el = ELEMENTS[b[0] % 5];
  let name = SYL[b[1] % SYL.length] + SYL[b[2] % SYL.length] + (b[3] > 150 ? SYL[b[3] % SYL.length] : '');
  name = name[0].toUpperCase() + name.slice(1);
  const tail = block.hash.slice(2);
  const legendary = CONFIG.legendaryWords.some((w) => tail.includes(w));
  const shiny = tail.endsWith('00');
  const boss = floor % CONFIG.bossEvery === 0;
  const scale = 1 + (floor - 1) * CONFIG.floorScale;
  const congested = block.fullness >= CONFIG.congestedFullness;
  let hp = (22 + (b[4] % 18)) * scale * (1 + Math.min(block.txs, 200) / 400);
  let atk = (5 + (b[5] % 5)) * scale * (congested ? 1.25 : 1);
  let def = (1 + (b[6] % 4)) * (1 + (floor - 1) * 0.1);
  if (boss) { hp *= 1.8; atk *= 1.15; name = 'Validator ' + name; }
  if (legendary) { hp *= 1.5; atk *= 1.2; name = '★ ' + name; }
  hp = Math.round(hp);
  return { name, el, hp, maxHp: hp, atk: Math.round(atk), def: Math.round(def), burn: 0, charge: 0,
    boss, legendary, shiny, congested, quiet: block.fullness <= CONFIG.quietFullness, bytes: b, block };
}

// 10x10 symmetric sprite: centre body is always solid, edges come from hash bits; eyes fixed.
function drawMonster(canvas, m) {
  const ctx = canvas.getContext('2d'), W = 10, H = 10, px = canvas.width / W;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const b = m.bytes;
  const hue = m.shiny ? 45 : (EL_HUE[m.el] + (b[14] % 40) - 20 + 360) % 360;
  const main = m.shiny ? 'hsl(45 95% 58%)' : `hsl(${hue} 70% 55%)`;
  const dark = m.shiny ? 'hsl(35 90% 35%)' : `hsl(${hue} 60% 30%)`;
  const acc = m.legendary ? 'hsl(330 95% 65%)' : `hsl(${(hue + 120 + b[15]) % 360} 75% 62%)`;
  let bit = 0;
  const getBit = () => { const v = (b[7 + (bit >> 3)] >> (bit & 7)) & 1; bit++; return v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < 5; x++) {
    const core = x >= 2 && y >= 2 && y <= 7;
    const on = core || getBit();
    if (!on) continue;
    const c = (y + x) % 3 === 0 && getBit() ? acc : (y > 6 || x === 0 ? dark : main);
    ctx.fillStyle = c;
    ctx.fillRect(x * px, y * px, px, px); ctx.fillRect((W - 1 - x) * px, y * px, px, px);
  }
  for (const ex of [3, 6]) { ctx.fillStyle = '#fff'; ctx.fillRect(ex * px, 4 * px, px, px); ctx.fillStyle = '#111'; ctx.fillRect(ex * px + px * 0.4, 4 * px + px * 0.3, px * 0.5, px * 0.6); }
  if (m.boss) { ctx.fillStyle = 'hsl(48 100% 60%)'; for (const cx of [3, 5, 6]) ctx.fillRect(cx * px, 0, px, px); ctx.fillRect(4 * px, 0, px, px); }
}

const HERO = [
  '...hhhh...', '..hhhhhh..', '..hsssss..', '..ssesse..', '...ssss...', '..aaYaaa..',
  '.saaaaaasw', '.saaaaaa.w', '..aaaaaa.w', '..bb..bb..', '..bb..bb..', '.kkk..kkk.'
];
function drawHero(canvas, el) {
  const ctx = canvas.getContext('2d'), px = canvas.width / 10;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const col = { h: '#3a2a5c', s: '#f1c79b', e: '#111', a: `hsl(${EL_HUE[el]} 65% 50%)`, Y: '#ffe066', b: '#2b3a55', k: '#5a3b22', w: '#cfd8e3' };
  HERO.forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) { ctx.fillStyle = col[ch]; ctx.fillRect(x * px, y * px, px, px); } }));
}

// ---------- game state ----------
const G = {
  state: 'title', startBlock: 0, floor: 1, busy: false, lastHead: 0, guard: false,
  p: null, e: null, challenge: null, perks: { premine: 0 }
};

function newPlayer(heroBlock) {
  const el = ELEMENTS[bytesOf(heroBlock.hash)[31] % 5];
  const c = CONFIG.player;
  return { hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, potions: c.potions, gas: c.gas, gasMax: CONFIG.gasMax, el, burn: 0 };
}

// ---------- UI ----------
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.hidden = s.id !== id); G.state = id; }
function log(msg, cls) {
  const box = $('#log'); const d = document.createElement('div'); d.textContent = msg; if (cls) d.className = cls;
  box.prepend(d); while (box.children.length > 4) box.lastChild.remove();
}
function floatNum(target, text, cls) {
  const host = $(target); if (!host) return;
  const s = document.createElement('span'); s.className = 'float ' + (cls || ''); s.textContent = text;
  host.appendChild(s); setTimeout(() => s.remove(), 1000);
}
function shake(sel) { const el = $(sel); if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function pips(n, max, cls) { let h = ''; for (let i = 0; i < max; i++) h += `<i class="pip ${cls} ${i < n ? 'on' : ''}"></i>`; return h; }

function applyStaticText() {
  document.documentElement.lang = LANG === 'ms' ? 'ms' : 'en';
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  $('#how-list').innerHTML = t('how').map((s) => `<li>${s}</li>`).join('');
  $('#btn-lang').textContent = t('lang_toggle');
  $('#btn-sound').textContent = Sound.on ? t('sound_on') : t('sound_off');
  $('#best').textContent = t('best', { n: store.get('best', 0) });
  const ch = G.challenge; $('#btn-challenge').hidden = !ch;
  if (ch) $('#btn-challenge').textContent = t('start_challenge', { n: fmt(ch) });
  if (G.state === 'battle') renderBattle();
}

function chainBadge() {
  const el = $('#chain');
  if (Chain.online === null) { el.textContent = t('connecting'); el.className = 'chain'; return; }
  el.className = 'chain ' + (Chain.online ? 'live' : 'sim');
  el.textContent = (Chain.online ? '● ' + t('online') : '○ ' + t('offline')) + ' · #' + fmt(G.lastHead || Chain.head);
}

function renderBattle() {
  const p = G.p, e = G.e; if (!p || !e) return;
  $('#floor').textContent = t('floor', { n: G.floor }) + (e.boss ? ' · ' + t('boss') : '');
  $('#e-name').textContent = e.name;
  $('#e-el').textContent = elName(e.el); $('#e-el').className = 'el el-' + e.el;
  $('#e-hpbar').style.width = (100 * e.hp / e.maxHp) + '%';
  $('#e-hp').textContent = `${Math.max(0, e.hp)}/${e.maxHp}`;
  $('#e-stats').textContent = t('stats', { a: e.atk, d: e.def });
  $('#e-charge').innerHTML = `<span>${t('frontrun')}</span>` + pips(e.charge, CONFIG.chargeMax, 'red');
  $('#p-el').textContent = elName(p.el); $('#p-el').className = 'el el-' + p.el;
  $('#p-hpbar').style.width = (100 * p.hp / p.maxHp) + '%';
  $('#p-hpbar').classList.toggle('low', p.hp / p.maxHp < 0.3);
  $('#p-hp').textContent = `HP ${Math.max(0, p.hp)}/${p.maxHp}` + (p.burn ? ' 🔥' : '');
  $('#p-stats').textContent = t('stats', { a: p.atk, d: p.def });
  $('#p-gas').innerHTML = `<span>${t('gas')}</span>` + pips(p.gas, p.gasMax, 'blue');
  const b = e.block;
  $('#blockcard').innerHTML =
    `<div class="mono">${short(b.hash)}</div><div>${t('block_card', { n: fmt(b.number), txs: b.txs, full: Math.round(b.fullness * 100) })}` +
    (b.sim ? '' : ` · <a href="${CONFIG.explorer}${b.number}" target="_blank" rel="noopener">${t('view_block')}</a>`) + '</div>' +
    (e.legendary ? `<div class="tag gold">${t('legendary')}</div>` : '') + (e.shiny ? `<div class="tag gold">${t('shiny')}</div>` : '') +
    (e.congested ? `<div class="tag red">${t('congested')}</div>` : '') + (e.quiet ? `<div class="tag green">${t('quiet')}</div>` : '');
  const cmds = [
    ['attack', 0], ['strike', 2], ['hodl', 0], ['fork', 1], ['potion', 0], ['51', p.gasMax]
  ];
  const box = $('#cmds');
  if (box.dataset.lang !== LANG || box.children.length !== cmds.length) {
    box.dataset.lang = LANG;
    box.innerHTML = cmds.map(([k]) => `<button class="cmd cmd-${k}" data-cmd="${k}" title="${t('tip_' + k)}"><b>${t('cmd_' + k)}</b><small></small></button>`).join('');
  }
  cmds.forEach(([k, cost], i) => {
    const btn = box.children[i];
    btn.disabled = !!(G.busy || (cost && p.gas < cost) || (k === 'potion' && !p.potions));
    btn.querySelector('small').textContent = k === 'potion' ? t('potions', { n: p.potions }) : cost ? t('cost', { n: cost }) : '';
  });
  chainBadge();
}

// ---------- flow ----------
async function startRun(fromBlock) {
  Sound.play('click');
  if (Chain.online === null) await Chain.init();
  G.lastHead = await Chain.poll();
  G.startBlock = fromBlock || G.lastHead;
  G.floor = 1; G.perks = { premine: 0 };
  const heroBlock = (await Chain.block(G.startBlock)) || Chain.sim(G.startBlock);
  G.p = newPlayer(heroBlock);
  $('#log').innerHTML = '';
  history.replaceState(null, '', location.pathname + '?b=' + G.startBlock);
  await enterFloor();
  log(t('hero_born', { n: fmt(G.startBlock), el: elName(G.p.el) }), 'sys');
}

async function enterFloor() {
  const n = G.startBlock + G.floor - 1;
  let blk = await Chain.block(n);
  if (!blk) {
    show('mining');
    $('#mining-t').textContent = t('mining', { f: G.floor });
    $('#mining-s').textContent = t('mining_sub', { n: fmt(n) });
    while (!blk) { await sleep(3000); await Chain.poll(); blk = await Chain.block(n); }
  }
  G.e = makeMonster(blk, G.floor);
  G.p.gas = clamp(G.p.gas + G.perks.premine, 0, G.p.gasMax);
  G.p.burn = 0; G.guard = false; G.busy = false;
  show('battle');
  drawMonster($('#e-sprite'), G.e); drawHero($('#p-sprite'), G.p.el);
  $('#e-sprite').classList.remove('dead');
  if (G.e.quiet) { const h = Math.round(G.p.maxHp * 0.2); G.p.hp = Math.min(G.p.maxHp, G.p.hp + h); }
  log(t('appears', { name: G.e.name }), 'sys');
  renderBattle();
}

function dmgToEnemy(base, ignoreDef) {
  const e = G.e; let d = Math.round(base * rnd(0.85, 1.15) - (ignoreDef ? 0 : e.def * 0.6));
  d = Math.max(1, d); e.hp -= d; shake('#e-sprite'); floatNum('#e-wrap', '-' + d); return d;
}
function dmgToPlayer(base, ignoreDef) {
  const p = G.p; let d = Math.round(base * rnd(0.85, 1.15) - (ignoreDef ? 0 : p.def * 0.6));
  d = Math.max(1, d); if (G.guard) d = Math.max(1, Math.round(d * 0.4));
  p.hp -= d; shake('#p-sprite'); floatNum('#p-wrap', '-' + d, 'red'); Sound.play('hurt'); return d;
}

async function playerAct(cmd) {
  if (G.busy || G.state !== 'battle') return;
  const p = G.p, e = G.e;
  G.guard = false;
  switch (cmd) {
    case 'attack': {
      const crit = Math.random() < CONFIG.critChance;
      const d = dmgToEnemy(p.atk * (crit ? 1.8 : 1));
      Sound.play(crit ? 'crit' : 'hit');
      log(crit ? t('you_crit', { d }) : t('you_hit', { name: e.name, d }));
      break;
    }
    case 'strike': {
      if (p.gas < 2) return log(t('no_gas'), 'warn');
      p.gas -= 2;
      const mult = BEATS[p.el] === e.el ? 2 : BEATS[e.el] === p.el ? 0.5 : 1;
      const d = dmgToEnemy(p.atk * 1.5 * mult + e.def * 0.3);
      Sound.play(mult > 1 ? 'crit' : 'hit');
      log(t('strike_hit', { d, eff: mult > 1 ? t('eff_super') : mult < 1 ? t('eff_weak') : '' }));
      break;
    }
    case 'hodl': {
      G.guard = true; const h = Math.max(1, Math.round(p.maxHp * 0.1)); p.hp = Math.min(p.maxHp, p.hp + h);
      Sound.play('heal'); floatNum('#p-wrap', '+' + h, 'green'); log(t('hodl', { h }));
      break;
    }
    case 'fork': {
      const target = Object.keys(BEATS).find((k) => BEATS[k] === e.el);
      if (target === p.el) return log(t('fork_same'), 'warn');
      if (p.gas < 1) return log(t('no_gas'), 'warn');
      p.gas -= 1; p.el = target; drawHero($('#p-sprite'), p.el); Sound.play('block');
      log(t('fork', { el: elName(p.el) }));
      break;
    }
    case 'potion': {
      if (!p.potions) return log(t('no_potion'), 'warn');
      p.potions--; const h = Math.round(p.maxHp * 0.5); p.hp = Math.min(p.maxHp, p.hp + h);
      Sound.play('heal'); floatNum('#p-wrap', '+' + h, 'green'); log(t('potion', { h }));
      break;
    }
    case '51': {
      if (p.gas < p.gasMax) return log(t('no_gas'), 'warn');
      p.gas = 0; const d = dmgToEnemy(p.atk * 3.2, true);
      Sound.play('big'); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 300);
      log(t('big', { d }), 'big');
      break;
    }
    default: return;
  }
  G.busy = true; renderBattle();
  if (await checkEnd()) return;
  await sleep(CONFIG.enemyDelayMs);
  if (G.state !== 'battle') return;
  enemyAct(false);
  if (p.burn > 0) { const d = Math.max(1, Math.round(2 + G.floor * 0.5)); p.hp -= d; p.burn--; log(t('burn_tick', { d }), 'warn'); }
  G.busy = false; renderBattle();
  await checkEnd();
}

function enemyAct(frontrun) {
  const e = G.e, p = G.p;
  if (frontrun) { const d = dmgToPlayer(e.atk * 1.1); log(t('e_frontrun', { name: e.name, d }), 'warn'); return; }
  if (Math.random() < CONFIG.enemySkillChance) {
    switch (e.el) {
      case 'fire': { const d = dmgToPlayer(e.atk * 0.8); p.burn = 3; return log(t('e_burn', { name: e.name, d }), 'warn'); }
      case 'water': { if (e.hp < e.maxHp * 0.85) { const h = Math.round(e.maxHp * 0.15); e.hp = Math.min(e.maxHp, e.hp + h); floatNum('#e-wrap', '+' + h, 'green'); return log(t('e_heal', { name: e.name, h }), 'warn'); } break; }
      case 'leaf': { const d = dmgToPlayer(e.atk * 0.9); e.hp = Math.min(e.maxHp, e.hp + Math.round(d / 2)); return log(t('e_drain', { name: e.name, d }), 'warn'); }
      case 'volt': { const d = dmgToPlayer(e.atk * 0.65) + dmgToPlayer(e.atk * 0.65); return log(t('e_double', { name: e.name, d }), 'warn'); }
      case 'void': { const d = dmgToPlayer(e.atk, true); return log(t('e_void', { name: e.name, d }), 'warn'); }
    }
  }
  const d = dmgToPlayer(e.atk); log(t('e_hit', { name: e.name, d }));
}

async function checkEnd() {
  if (G.p.hp <= 0) { G.p.hp = 0; renderBattle(); await sleep(500); gameOver(); return true; }
  if (G.e.hp <= 0) {
    G.e.hp = 0; renderBattle(); $('#e-sprite').classList.add('dead');
    Sound.play('win'); log(t('win', { name: G.e.name }), 'big');
    if (G.e.legendary || G.e.shiny) G.p.potions++;
    await sleep(900); perkScreen(); return true;
  }
  return false;
}

const PERKS = {
  hp: (p) => { p.maxHp += 10; p.hp += 10; },
  atk: (p) => { p.atk += 2; },
  def: (p) => { p.def += 1; },
  potion: (p) => { p.potions += 1; },
  gasmax: (p) => { p.gasMax = Math.min(CONFIG.gasMaxCap, p.gasMax + 1); },
  heal: (p) => { p.hp = p.maxHp; },
  premine: () => { G.perks.premine += 1; }
};
function perkScreen() {
  show('perk');
  $('#perk-title').textContent = t('perk_title', { n: G.floor });
  const keys = Object.keys(PERKS).filter((k) => !(k === 'gasmax' && G.p.gasMax >= CONFIG.gasMaxCap));
  const pick = []; while (pick.length < 3 && keys.length) pick.push(keys.splice(Math.floor(Math.random() * keys.length), 1)[0]);
  $('#perks').innerHTML = pick.map((k) => `<button class="perk" data-perk="${k}">${t('perk_' + k)}</button>`).join('');
}
async function choosePerk(k) {
  if (!PERKS[k] || G.state !== 'perk') return;
  Sound.play('click'); PERKS[k](G.p);
  G.p.hp = Math.min(G.p.maxHp, G.p.hp + Math.round(G.p.maxHp * CONFIG.between.heal));
  G.floor++;
  $('#perks').innerHTML = ''; G.state = 'loading';
  await enterFloor();
}

function gameOver() {
  Sound.play('lose');
  const reached = G.floor;
  const best = store.get('best', 0); const isBest = reached > best; if (isBest) store.set('best', reached);
  show('over');
  $('#over-score').textContent = t('over_score', { n: reached });
  $('#over-blocks').textContent = t('over_blocks', { a: fmt(G.startBlock), b: fmt(G.startBlock + reached - 1) });
  $('#over-best').textContent = isBest ? t('new_best') : t('best', { n: best });
  $('#over-best').className = isBest ? 'tag gold' : 'muted';
  $('#copied').textContent = '';
}
function shareLink() { return location.origin + location.pathname + '?b=' + G.startBlock; }

// ---------- live chain ticker: gas for you, front-run charge for them ----------
async function tick() {
  const h = await Chain.poll();
  if (!G.lastHead) G.lastHead = h;
  if (h > G.lastHead) {
    const steps = Math.min(h - G.lastHead, 3); G.lastHead = h;
    const tk = $('#ticker'); tk.textContent = t('new_block', { n: fmt(h) }); tk.classList.remove('pulse'); void tk.offsetWidth; tk.classList.add('pulse');
    if (G.state === 'battle' && G.p && G.e && G.e.hp > 0 && G.p.hp > 0) {
      for (let i = 0; i < steps; i++) {
        if (G.p.gas < G.p.gasMax) { G.p.gas++; floatNum('#p-wrap', '+1 ' + t('gas'), 'blue'); }
        G.e.charge++;
      }
      Sound.play('block');
      log(t('gas_gain', { n: fmt(h) }), 'sys');
      if (G.e.charge >= CONFIG.chargeMax && !G.busy) {
        G.e.charge = 0; G.busy = true; renderBattle(); await sleep(250);
        enemyAct(true); G.busy = false; renderBattle(); await checkEnd();
      } else if (G.e.charge > CONFIG.chargeMax) G.e.charge = CONFIG.chargeMax;
    }
    if (G.state === 'battle') renderBattle();
  }
  chainBadge();
}

// ---------- wiring ----------
function boot() {
  const q = new URLSearchParams(location.search).get('b');
  G.challenge = q && /^\d{1,10}$/.test(q) ? parseInt(q, 10) : null;
  applyStaticText(); show('title'); chainBadge();
  Chain.init().then((h) => { G.lastHead = h; chainBadge(); });
  setInterval(tick, CONFIG.pollMs);
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.cmd) return playerAct(b.dataset.cmd);
    if (b.dataset.perk) return choosePerk(b.dataset.perk);
    switch (b.id) {
      case 'btn-start': case 'btn-retry': return startRun(null);
      case 'btn-challenge': return startRun(G.challenge);
      case 'btn-same': return startRun(G.startBlock);
      case 'btn-quit': return gameOver();
      case 'btn-lang': LANG = LANG === 'en' ? 'ms' : 'en'; store.set('lang', LANG); return applyStaticText();
      case 'btn-sound': Sound.on = !Sound.on; store.set('sound', Sound.on); return applyStaticText();
      case 'btn-share': {
        const txt = t('share_text', { n: G.floor, b: fmt(G.startBlock) }) + ' ' + shareLink();
        const done = () => { $('#copied').textContent = t('copied'); };
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, () => prompt('', txt)); else prompt('', txt);
        return;
      }
      case 'btn-home': applyStaticText(); return show('title');
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (G.state === 'battle') { const m = { 1: 'attack', 2: 'strike', 3: 'hodl', 4: 'fork', 5: 'potion', 6: '51' }[ev.key]; if (m) playerAct(m); }
    if (G.state === 'perk' && ['1', '2', '3'].includes(ev.key)) { const b = document.querySelectorAll('#perks .perk')[+ev.key - 1]; if (b) choosePerk(b.dataset.perk); }
  });
}
document.addEventListener('DOMContentLoaded', boot);
