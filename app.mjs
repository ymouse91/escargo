import { newGame, transition, total, orderedDice, legalRungs, bumpedPairs, aiAction, STRATEGIES, NAMES, COLORS } from './engine.mjs';
import { snail, strawberry, scenery } from './art.mjs';
import { VERSION } from './version.mjs';
import { installDoubleTapGuard } from './gestures.mjs';
const $ = id => document.getElementById(id);
$('app-version').textContent = `v${VERSION}`;
installDoubleTapGuard(document.querySelector('.app-shell'));
let motionEnabled = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const saved = localStorage.getItem('etanaralli-dice-motion'); if (saved !== null) motionEnabled = saved === 'on'; } catch {}
function updateMotionButton() {
  $('motion-button').textContent = motionEnabled ? 'Nopat: liike päällä' : 'Nopat: liike pois';
  $('motion-button').setAttribute('aria-pressed', String(motionEnabled));
}
$('motion-button').addEventListener('click', () => {
  motionEnabled = !motionEnabled;
  try { localStorage.setItem('etanaralli-dice-motion', motionEnabled ? 'on' : 'off'); } catch {}
  updateMotionButton();
});
updateMotionButton();
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORAGE = 'etanaralli-game-v1';
const placedDice = dice => orderedDice(dice).map(face => face === 'X' ? 0 : face);
let state, started = false, aiTimer, rolling = false, paused = false, winnerShown = false, saveWarning = false;
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE));
  if (saved?.version === 1 && Array.isArray(saved.players) && saved.players.length >= 2 && saved.players.length <= 6 && Array.isArray(saved.pairs) && ['ready','roll','choose','bust','won'].includes(saved.phase) && Number.isInteger(saved.current) && saved.current >= 0 && saved.current < saved.players.length && saved.players.every(p => Number.isInteger(p.position) && p.position >= 0 && p.position <= 21 && p.tokens && STRATEGIES[p.type]) && Array.isArray(saved.events)) { state = saved; started = true; }
} catch { /* A corrupt or unavailable save should never prevent starting a game. */ }
state ||= newGame([{ name: 'Kaneli', type: 'human' }, { name: 'Hertta', type: 'balanced' }, { name: 'Kuura', type: 'bold' }]);
$('brand-snail').innerHTML = snail('#ed915e');
$('scenery').innerHTML = scenery();
const typeLabel = p => p.type === 'human' ? 'Sinun vuorosi' : `${STRATEGIES[p.type]} tekoäly`;
function save() { try { localStorage.setItem(STORAGE, JSON.stringify(state)); saveWarning = false; } catch { saveWarning = true; } }
function dispatch(action) {
  if (rolling) return;
  const next = transition(state, action);
  if (next === state) return;
  state = next; save(); render();
}
function roll(action = { type: 'ROLL' }) {
  if (rolling) return;
  rolling = true; clearTimeout(aiTimer);
  const dice = document.querySelector('.dice-pair');
  dice?.classList.add('rolling');
  if (motionEnabled) dice?.querySelectorAll('.die').forEach((die, index) => {
    const direction = index === 0 ? 1 : -1;
    die.animate([
      { transform: `translateY(0) rotate(${direction * -6}deg)` },
      { transform: `translateY(-9px) rotate(${direction * -28}deg)`, offset: .2 },
      { transform: `translateY(3px) rotate(${direction * 25}deg)`, offset: .4 },
      { transform: `translateY(-6px) rotate(${direction * -23}deg)`, offset: .6 },
      { transform: `translateY(2px) rotate(${direction * 17}deg)`, offset: .8 },
      { transform: `translateY(0) rotate(${direction * -6}deg)` }
    ], { duration: 650, easing: 'ease-in-out' });
  });
  document.querySelectorAll('.turn-console button, .log-rung').forEach(button => button.disabled = true);
  setTimeout(() => { rolling = false; dispatch(action); }, motionEnabled ? 650 : 0);
}
function render() {
  const p = state.players[state.current], human = p.type === 'human', canPlace = started && human && state.phase === 'choose';
  document.documentElement.style.setProperty('--active-color', p.color);
  const slots = Array.from({ length: 21 }, (_, visual) => { const row = Math.floor(visual / 7), col = visual % 7; return row * 7 + (row % 2 ? 6 - col : col); });
  $('race-grid').innerHTML = slots.map(position => {
    const occupants = state.players.filter(q => q.position === position);
    return `<div class="race-space ${position === 0 ? 'start-space' : ''} ${position === 20 ? 'last-space' : ''}" data-position="${position}" aria-label="${position === 0 ? 'Lähtö' : 'Ruutu ' + position}${occupants.length ? ': ' + occupants.map(q => escape(q.name)).join(', ') : ''}"><span class="space-number">${position === 0 ? 'LÄHTÖ' : position}</span>${position === 20 ? '<span class="finish-ribbon" aria-label="Maaliviiva ruudun jälkeen"></span>' : ''}<div class="space-snails count-${occupants.length}">${occupants.map(q => `<div class="racer ${q.id === state.current && state.phase !== 'won' ? 'current-racer' : ''}" title="${escape(q.name)}" style="--racer-color:${q.color}">${snail(q.color, q.id)}<span>${escape(q.name)}</span></div>`).join('')}</div></div>`;
  }).join('');
  if (state.winner !== null) {
    const winner = state.players[state.winner];
    document.querySelector('[data-position="20"] .space-snails').insertAdjacentHTML('beforeend', `<div class="racer winner-racer">${snail(winner.color,winner.id)}<span>${escape(winner.name)} · Maalissa!</span></div>`);
  }
  $('ladder').innerHTML = [5,4,3,2,1,0].map(rung => {
    const pairs = state.pairs.filter(pair => pair.rung === rung);
    const available = canPlace && legalRungs(state).includes(rung);
    const bumps = available ? bumpedPairs(state,rung) : [];
    return `<button class="log-rung log-${rung} ${available ? 'available' : ''} ${pairs.length ? 'occupied' : ''}" data-rung="${rung}" ${available ? '' : 'disabled'} aria-label="Porras ${rung}${pairs.length ? ', ' + pairs.map(pair => escape(state.players[pair.owner].name) + ' tulos ' + total(pair.dice)).join(', ') : ', vapaa'}${available ? ', sijoita tähän' + (bumps.length ? ', poistaa ' + bumps.length + ' paria' : '') : ''}"><span class="rung-number">${rung}</span><span class="rung-content">${pairs.length ? pairs.map(pair => `<span class="placed-pair" style="--pair-color:${state.players[pair.owner].color}">${rung === 0 ? `<span class="zero-total" title="${escape(state.players[pair.owner].name)}: ${total(pair.dice)}">${total(pair.dice)}</span>` : ''}<span class="mini-die">${placedDice(pair.dice)[0]}</span><span class="mini-die">${placedDice(pair.dice)[1]}</span><span class="pair-owner">${escape(state.players[pair.owner].name)}${state.players.length === 2 ? ' ' + (Number(pair.id.split('-')[1])+1) : ''}</span></span>`).join('') : `<span class="empty-rung">${available ? `Sijoita ${total(state.dice)}${bumps.length ? ` · poista ${bumps.length}` : ''}` : rung === 0 ? 'Tilaa kaikille' : 'Vapaa'}</span>`}</span><span class="rung-score">${rung}<small>ASKEL${rung === 1 ? '' : 'TA'}</small></span></button>`;
  }).join('');
  document.querySelectorAll('[data-rung]').forEach(b => b.addEventListener('click', () => dispatch({ type:'PLACE', rung: Number(b.dataset.rung) })));
  $('ladder-hint').textContent = canPlace ? 'Valitse korostettu porras. Nopat pisteytetään vasta seuraavalla vuorollasi.' : 'Sijoitus poistaa ylempien portaiden yhtä suuret ja pienemmät vastustajien tulokset.';
  let title, subtitle, actions;
  if (!started) { title = 'Puutarha odottaa.'; subtitle = 'Pieni kilpailu, suuret suunnitelmat.'; actions = '<button class="primary-button" data-action="setup">Aloita uusi peli</button>'; }
  else if (state.phase === 'won') { title = `${escape(state.players[state.winner].name)} voitti!`; subtitle = 'Tänään puutarhan nopein. Vieläkö yksi kilpailu?'; actions = '<button class="primary-button" data-action="setup">Uusi kilpailu</button>'; }
  else if (state.phase === 'ready') { title = `${escape(p.name)}, lähtövalmiina?`; subtitle = state.players.length === 2 ? 'Kaksi noppaparia, yksi etana. Molempien on säilyttävä!' : 'Lunasta tikapuille jääneet noppasi ja aloita vuoro.'; actions = human ? '<button class="primary-button" data-action="start">Aloita vuoro</button>' : '<span class="thinking"><i></i> Valmistautuu vuoroon…</span>'; }
  else if (state.phase === 'roll') { title = `${escape(p.name)}, sinun heittosi.`; subtitle = 'Ensimmäinen heitto on turvallinen. X lasketaan nollaksi.'; actions = human ? '<button class="primary-button" data-action="roll">Heitä nopat <span aria-hidden="true">⚄</span></button>' : '<span class="thinking"><i></i> Tarttuu noppiin…</span>'; }
  else if (state.phase === 'bust') { title = 'Voi rähmä, X!'; subtitle = p.tokens.zero || p.tokens.reroll ? 'Mansikka voi vielä pelastaa. Valitse se alta tai hyväksy takaisku.' : 'Mansikat on käytetty. Peräänny yksi ruutu jokaista X:ää kohti.'; actions = human ? '<button class="secondary-button" data-action="bust">Hyväksy takaisku</button>' : '<span class="thinking"><i></i> Miettii mansikkaa…</span>'; }
  else { title = `Tulos ${total(state.dice)}. Vieläkö uskallat?`; subtitle = 'Heitä uudelleen tai napauta vapaata noppaporrasta.'; actions = human ? '<button class="primary-button" data-action="roll">Heitä uudelleen <span aria-hidden="true">⚄</span></button>' : '<span class="thinking"><i></i> Puntaroi riskiä…</span>'; }
  const tokens = ['zero','reroll'].map(type => {
    const usable = started && human && p.tokens[type] && (type === 'zero' ? state.phase === 'bust' : ['choose','bust'].includes(state.phase));
    return `<button class="strawberry ${p.tokens[type] ? '' : 'spent'}" data-token="${type}" ${usable ? '' : 'disabled'} title="${type === 'zero' ? 'Muuta kaikki X:t nolliksi' : 'Mitätöi viimeinen heitto ja heitä uudelleen'}" aria-label="${type === 'zero' ? 'X:t nolliksi -mansikka' : 'Uusintaheiton mansikka'}${p.tokens[type] ? '' : ', käytetty'}">${strawberry(type,!p.tokens[type])}<span>${type === 'zero' ? 'X = 0' : 'Uusinta'}</span></button>`;
  }).join('');
  $('turn-console').innerHTML = `<div class="console-main"><div class="dice-pair" aria-label="${state.dice ? 'Nopat ' + orderedDice(state.dice).join(' ja ') : 'Noppia ei vielä heitetty'}">${(state.dice ? orderedDice(state.dice) : ['?','?']).map(d => `<span class="die ${d === 'X' ? 'die-x' : ''}">${d}</span>`).join('')}</div><div class="turn-copy"><div class="turn-label"><span style="background:${p.color}"></span>${started && state.phase !== 'won' ? escape(p.name) + ' · ' + typeLabel(p) : 'VALMIINA KILPAILUUN'}${state.rolls ? ' · Heitto ' + state.rolls : ''}</div><h3>${title}</h3><p>${subtitle}</p></div></div><div class="console-bottom"><div class="token-group"><span class="token-label">MANSIKAT</span>${tokens}</div><div class="turn-actions">${actions}${started && !human && state.phase !== 'won' ? `<button class="text-button" data-action="pause">${paused ? 'Jatka tekoälyjä' : 'Tauko'}</button>` : ''}</div></div>`;
  $('turn-console').querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.action;
    if (a === 'setup') openSetup(); else if (a === 'pause') { paused = !paused; render(); } else if (a === 'roll') roll(); else dispatch({ type: a === 'start' ? 'START' : 'BUST' });
  }));
  $('turn-console').querySelectorAll('[data-token]').forEach(b => b.addEventListener('click', () => b.dataset.token === 'reroll' ? roll({ type:'REROLL' }) : dispatch({ type:'ZERO' })));
  $('players').style.setProperty('--player-count',state.players.length);
  $('players').innerHTML = state.players.map(q => `<article class="player-card ${started && q.id === state.current && state.phase !== 'won' ? 'active-player' : ''}" style="--player-color:${q.color}"><div class="player-art">${snail(q.color,q.id)}</div><div class="player-info"><h3>${escape(q.name)}</h3><p>${q.type === 'human' ? 'Ihminen' : STRATEGIES[q.type]}</p><span class="player-position">${q.position > 20 ? 'Maalissa!' : q.position === 0 ? 'Lähtöviivalla' : `Ruutu ${q.position} / 20`}</span></div><div class="player-berries" aria-label="Mansikat: ${Number(q.tokens.zero)+Number(q.tokens.reroll)} jäljellä">${strawberry('zero',!q.tokens.zero)}${strawberry('reroll',!q.tokens.reroll)}</div>${started && q.id === state.current && state.phase !== 'won' ? '<span class="active-player-tag">VUOROSSA</span>' : ''}</article>`).join('');
  $('round-label').textContent = started ? `Vuoro ${state.turn || 1} · ${state.players.length} pelaajaa${state.players.length === 2 ? ' · Kaksi noppaparia / pelaaja' : ''}` : 'Puutarha odottaa kilpailijoita';
  $('latest-event').textContent = saveWarning ? 'Tallennus ei ole käytettävissä tässä selaimessa. Pidä välilehti auki pelin ajan.' : state.events.at(-1);
  $('event-log').innerHTML = state.events.map(event => `<li>${escape(event)}</li>`).reverse().join('');
  clearTimeout(aiTimer);
  if (started && !human && state.phase !== 'won' && !paused && !document.querySelector('dialog[open]') && !document.hidden) aiTimer = setTimeout(() => { const action = aiAction(state); if (action?.type === 'ROLL' || action?.type === 'REROLL') roll(action); else if (action) dispatch(action); }, 1150);
  if (state.phase === 'won' && !winnerShown) {
    winnerShown = true;
    const w = state.players[state.winner];
    $('winner-content').innerHTML = `<div class="winner-art">${snail(w.color,w.id)}</div><span class="eyebrow">PUUTARHAN UUSI MESTARI</span><h2 id="winner-title">${escape(w.name)} voitti!</h2><p>Hurraa! Maaliviiva ylittyi ${state.turn}. vuorolla.</p>`;
    $('winner-dialog').showModal();
  }
}
let setupDraft = [];
function collectDraft() { document.querySelectorAll('.player-setting').forEach((row,i) => setupDraft[i] = { name: row.querySelector('input').value, type: row.querySelector('select').value }); }
function renderSettings() {
  const count = Number($('player-count').value);
  $('player-settings').innerHTML = Array.from({ length: count }, (_,i) => `<div class="player-setting"><div class="setting-snail">${snail(COLORS[i],i)}</div><label><span>Pelaaja ${i+1}</span><input aria-label="Pelaajan ${i+1} nimi" maxlength="20" value="${escape(setupDraft[i]?.name ?? NAMES[i])}" required></label><label><span>Pelaajan tyyppi</span><select aria-label="Pelaajan ${i+1} tyyppi">${Object.entries(STRATEGIES).map(([key,label]) => `<option value="${key}" ${key === (setupDraft[i]?.type ?? (i === 0 ? 'human' : i % 2 ? 'balanced' : 'bold')) ? 'selected' : ''}>${key === 'human' ? label : 'AI · ' + label}</option>`).join('')}</select></label></div>`).join('');
  $('setup-note').textContent = count === 2 ? 'Kaksinpelissä kummallakin on yksi etana ja kaksi noppaparia. Vain molempien säilyminen tuottaa etenemisen.' : 'Pelaatte vuorotellen samalla laitteella. Peli tallentuu automaattisesti tähän selaimeen.';
}
function openSetup() { clearTimeout(aiTimer); setupDraft = state.players.map(p => ({name:p.name,type:p.type})); $('player-count').value=state.players.length; renderSettings(); $('cancel-setup').hidden=!started; if (!$('setup-dialog').open) $('setup-dialog').showModal(); }
$('player-count').addEventListener('change', () => { collectDraft(); renderSettings(); });
$('setup-form').addEventListener('submit', event => { event.preventDefault(); if (rolling) return; collectDraft(); state = newGame(setupDraft.slice(0,Number($('player-count').value))); started=true; paused=false; winnerShown=false; save(); $('setup-dialog').close(); render(); });
$('new-game-button').addEventListener('click',openSetup);
$('cancel-setup').addEventListener('click',()=>$('setup-dialog').close());
for (const [open,dialog,close] of [['rules-button','rules-dialog','close-rules'],['log-button','log-dialog','close-log']]) { $(open).addEventListener('click',()=>{ clearTimeout(aiTimer); $(dialog).showModal(); }); $(close).addEventListener('click',()=>$(dialog).close()); }
$('view-board').addEventListener('click',()=>$('winner-dialog').close());
$('play-again').addEventListener('click',()=>{ $('winner-dialog').close(); openSetup(); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close',render));
document.addEventListener('visibilitychange',()=>{ if (document.hidden) clearTimeout(aiTimer); else render(); });
render(); if (!started) openSetup();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
