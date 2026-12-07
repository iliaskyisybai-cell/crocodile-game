(() => {
'use strict';
const $ = s => document.querySelector(s);
const ROUND_MS = 180000, KEY = 'croc-state', PKEY = 'croc-pref';
const DICT = { ru: window.RU_WORDS, kz: window.KZ_WORDS };
let S = null, tick = null, busy = false, lastBeep = -1, actx = null;
let pref = Object.assign({ lang: 'ru', diff: 'easy', t: ['', ''] }, JSON.parse(localStorage.getItem(PKEY) || '{}'));

// ---------- Звук (Web Audio, без файлов — работает офлайн) ----------
function unlockAudio() { // iOS разрешает звук только после касания пользователя
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume();
  } catch (_) {}
}
function beep(freq, dur, delay = 0, type = 'square', vol = 0.35) {
  try {
    if (!actx || actx.state !== 'running') return;
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + delay;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch (_) {}
}

const save = () => S ? localStorage.setItem(KEY, JSON.stringify(S)) : localStorage.removeItem(KEY);
const show = id => { document.querySelectorAll('.screen').forEach(e => e.classList.toggle('active', e.id === id)); };
const modal = (id, on) => $(id).classList.toggle('open', on);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const scoreHtml = () => S.names.map((n, i) => `<span class="${i === S.turn && S.phase !== 'results' ? 'act' : ''}">${esc(n)}: ${S.scores[i]}</span>`).join('');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = ms => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const curWord = () => S.deck[S.i];
function nextWord() { S.i++; if (S.i >= S.deck.length) { S.deck = shuffle(DICT[S.lang][S.diff]); S.i = 0; } }

// ---------- Настройка ----------
function renderSetup() {
  document.querySelectorAll('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === pref.lang));
  document.querySelectorAll('#diffSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === pref.diff));
  $('#team1').value = pref.t[0]; $('#team2').value = pref.t[1];
}
document.querySelectorAll('#langSeg button').forEach(b => b.onclick = () => { pref.lang = b.dataset.v; renderSetup(); });
document.querySelectorAll('#diffSeg button').forEach(b => b.onclick = () => { pref.diff = b.dataset.v; renderSetup(); });
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));

function startGame() {
  pref.t = [$('#team1').value.trim(), $('#team2').value.trim()];
  localStorage.setItem(PKEY, JSON.stringify(pref));
  S = { phase: 'ready', lang: pref.lang, diff: pref.diff, names: [pref.t[0] || 'Команда 1', pref.t[1] || 'Команда 2'],
        scores: [0, 0], roundPts: [null, null], startScore: 0, turn: 0, deck: shuffle(DICT[pref.lang][pref.diff]), i: 0, endAt: 0, finalDone: false, msg: '' };
  save(); render();
}

// ---------- Раунд ----------
function render() {
  clearInterval(tick);
  if (!S) { show('home'); return; }
  if (S.phase === 'ready') {
    renderReady(); show('ready');
  } else if (S.phase === 'round') {
    show('game'); $('#gTeam').textContent = S.names[S.turn]; $('#gScore').innerHTML = scoreHtml(); $('#word').textContent = curWord();
    tickFn(); tick = setInterval(tickFn, 250);
  } else if (S.phase === 'final') {
    show('final'); $('#finalWord').textContent = curWord(); $('#fScore').innerHTML = scoreHtml(); $('#fMsg').textContent = S.msg || '';
    $('#btnGuessed').disabled = $('#btnNobody').disabled = S.finalDone;
  } else if (S.phase === 'results') {
    show('results'); const [a, b] = S.scores;
    $('#winner').textContent = a === b ? 'Ничья!' : '🏆 ' + S.names[a > b ? 0 : 1];
    $('#r1n').textContent = S.names[0]; $('#r1s').textContent = a; $('#r2n').textContent = S.names[1]; $('#r2s').textContent = b;
  }
}
function renderReady() {
  const rp = S.roundPts || [null, null], n = S.names, played = rp[0] !== null || rp[1] !== null;
  $('#rdTitle').textContent = played ? 'РЕЗУЛЬТАТЫ РАУНДА' : 'ГОТОВЫ?';
  $('#rdCards').innerHTML = n.map((name, i) => `<div><b>${esc(name)}</b><span>${S.scores[i]}</span><small>очков всего</small></div>`).join('');
  let win = '';
  if (rp[0] !== null && rp[1] !== null) win = rp[0] === rp[1] ? 'Предыдущий раунд: ничья' : `Предыдущий раунд выиграла команда «${n[rp[0] > rp[1] ? 0 : 1]}»`;
  else if (played) { const k = rp[0] !== null ? 0 : 1; win = `В раунде «${n[k]}» набрала ${rp[k]} оч.`; }
  $('#rdWin').textContent = win;
  $('#rdNext').textContent = `Раунд ${S.turn + 1} — играет «${n[S.turn]}»`;
  $('#btnRound').textContent = played ? 'НАЧАТЬ СЛЕДУЮЩИЙ РАУНД' : 'НАЧАТЬ РАУНД';
}
function tickFn() {
  const left = Math.max(0, S.endAt - Date.now());
  const sec = Math.ceil(left / 1000);
  if (S.phase === 'round' && sec >= 1 && sec <= 5 && sec !== lastBeep) { lastBeep = sec; beep(880, 0.15); } // пик ×5
  $('#timer').textContent = fmt(left); $('#timer').classList.toggle('low', left < 30000);
  if (left <= 0 && S.phase === 'round') { beep(440, 1.0); S.phase = 'final'; S.finalDone = false; S.msg = ''; save(); render(); }
}
function answer(d) {
  if (busy || !S || S.phase !== 'round' || Date.now() >= S.endAt) return false;
  busy = true; setTimeout(() => busy = false, 280);
  S.scores[S.turn] += d; nextWord(); save();
  if (d > 0) { beep(660, 0.12, 0, 'sine', 0.4); beep(990, 0.18, 0.1, 'sine', 0.4); } // угадали: вверх «динь-динь»
  else beep(200, 0.25, 0, 'sawtooth', 0.25);                                          // пропуск: низкий «бзз»
  $('#gScore').innerHTML = scoreHtml();
  const f = $('#flash'); f.className = 'flash ' + (d > 0 ? 'ok' : 'no'); f.textContent = d > 0 ? '✓' : '✕'; void f.offsetWidth; f.classList.add('show');
  $('#word').textContent = curWord();
  return true;
}

// ---------- Свайпы ----------
const card = $('#card'); let sy = null, dy = 0;
card.addEventListener('pointerdown', e => { if (busy) return; sy = e.clientY; dy = 0; card.classList.remove('anim'); card.setPointerCapture(e.pointerId); });
card.addEventListener('pointermove', e => { if (sy === null) return; dy = e.clientY - sy; card.style.transform = `translateY(${dy}px) rotate(${dy / 40}deg)`; card.style.opacity = 1 - Math.min(Math.abs(dy) / 400, .5); });
const endSwipe = () => {
  if (sy === null) return; const d = dy; sy = null; card.classList.add('anim');
  if (Math.abs(d) > 80) { const ok = answer(d < 0 ? 1 : -1); card.style.transform = `translateY(${d < 0 ? -60 : 60}px)`; card.style.opacity = 0;
    setTimeout(() => { card.classList.remove('anim'); card.style.transform = card.style.opacity = ''; }, 120); }
  else { card.style.transform = card.style.opacity = ''; }
};
card.addEventListener('pointerup', endSwipe); card.addEventListener('pointercancel', endSwipe);

// ---------- Финальное слово ----------
function resolveFinal(k) {
  if (!S || S.phase !== 'final' || S.finalDone) return;
  S.finalDone = true; modal('#mTeam', false);
  if (k >= 0) { S.scores[k]++; S.msg = `+1 балл: ${S.names[k]}!`; } else S.msg = 'Никто не угадал';
  if (!S.roundPts) S.roundPts = [null, null];
  S.roundPts[S.turn] = S.scores[S.turn] - S.startScore; // очки за раунд команды, играющей сейчас
  save(); render();
  setTimeout(() => {
    if (!S || S.phase !== 'final') return;
    nextWord();
    if (S.turn === 0) { S.turn = 1; S.phase = 'ready'; } else S.phase = 'results';
    S.msg = ''; save(); render();
  }, 1500);
}

// ---------- Кнопки ----------
$('#btnStart').onclick = () => { renderSetup(); show('setup'); };
$('#btnGo').onclick = startGame;
$('#btnRound').onclick = () => { unlockAudio(); lastBeep = -1; S.phase = 'round'; S.startScore = S.scores[S.turn]; S.endAt = Date.now() + ROUND_MS; save(); render(); };
$('#btnOk').onclick = () => answer(1);
$('#btnSkip').onclick = () => answer(-1);
$('#btnGuessed').onclick = () => { $('#mt0').textContent = S.names[0]; $('#mt1').textContent = S.names[1]; modal('#mTeam', true); };
$('#mt0').onclick = () => resolveFinal(0); $('#mt1').onclick = () => resolveFinal(1);
$('#btnNobody').onclick = () => resolveFinal(-1); $('#mtX').onclick = () => modal('#mTeam', false);
$('#btnQuit').onclick = () => modal('#mQuit', true); $('#qNo').onclick = () => modal('#mQuit', false);
$('#qYes').onclick = () => { modal('#mQuit', false); S = null; save(); render(); };
$('#btnRules').onclick = () => modal('#mRules', true); $('#rClose').onclick = () => modal('#mRules', false);
$('#btnAgain').onclick = () => { S = null; save(); renderSetup(); show('setup'); };
$('#btnHome').onclick = () => { S = null; save(); render(); };

// ---------- Защита и запуск ----------
window.addEventListener('beforeunload', e => { if (S && S.phase !== 'results') { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('touchmove', e => { if (e.target.closest('.scroll,.box')) return; e.preventDefault(); }, { passive: false });
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && S.phase === 'round') tickFn(); });
try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { S = null; }
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
})();
