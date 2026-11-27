export const FACES = [[1, 2, 3, 5, 6, 'X'], [1, 2, 3, 4, 7, 'X']];
export const COLORS = ['#ed915e', '#d573aa', '#65b6c6', '#adbc63', '#a88bd1', '#e5b74f'];
export const NAMES = ['Kaneli', 'Hertta', 'Kuura', 'Verso', 'Unelma', 'Aurinko'];
export const STRATEGIES = { human: 'Ihminen', cautious: 'Varovainen', balanced: 'Tasapainoinen', bold: 'Uhkarohkea' };
export const total = dice => Math.max(...dice.map(x => x === 'X' ? 0 : x)) * 10 + Math.min(...dice.map(x => x === 'X' ? 0 : x));
export const orderedDice = dice => [...dice].sort((a, b) => (b === 'X' ? 0 : b) - (a === 'X' ? 0 : a));
export function newGame(config) {
  if (!Array.isArray(config) || config.length < 2 || config.length > 6) throw Error('Pelaajia tarvitaan 2–6.');
  return { version: 1, players: config.map((p, id) => ({ id, name: String(p.name || NAMES[id]).trim().slice(0, 20) || NAMES[id], type: STRATEGIES[p.type] ? p.type : 'human', color: COLORS[id], position: 0, tokens: { zero: true, reroll: true } })), pairs: config.flatMap((_, owner) => Array.from({ length: config.length === 2 ? 2 : 1 }, (_, i) => ({ id: `${owner}-${i}`, owner, rung: null, dice: null }))), current: 0, phase: 'ready', turn: 0, rolls: 0, dice: null, activePair: null, beforeRoll: null, winner: null, events: ['Kilpailijat ovat lähtöviivalla. Valmiina, etanat, nyt!'] };
}
const say = (s, message) => { s.events.push(message); s.events = s.events.slice(-100); };
const player = s => s.players[s.current];
function move(s, amount) { player(s).position = Math.max(0, Math.min(21, player(s).position + amount)); if (player(s).position > 20) { s.winner = s.current; s.phase = 'won'; say(s, `${player(s).name} ylitti maaliviivan ja voitti kilpailun!`); } }
function finish(s) { s.current = (s.current + 1) % s.players.length; s.phase = 'ready'; s.dice = null; s.activePair = null; s.beforeRoll = null; s.rolls = 0; }
export function legalRungs(s) { return s.phase === 'choose' ? [0, 1, 2, 3, 4, 5].filter(r => r === 0 || !s.pairs.some(p => p.rung === r)) : []; }
export function bumpedPairs(s, rung, value = total(s.dice || [0, 0])) { return s.pairs.filter(p => p.owner !== s.current && p.rung !== null && p.rung > rung && total(p.dice) <= value); }
export function transition(state, action, random = Math.random) {
  const s = structuredClone(state), p = player(s);
  switch (action.type) {
    case 'START': {
      if (s.phase !== 'ready') return state;
      s.turn++; s.rolls = 0;
      const mine = s.pairs.filter(pair => pair.owner === s.current), placed = mine.filter(pair => pair.rung !== null);
      if (placed.length === mine.length) {
        const steps = placed.reduce((sum, pair) => sum + pair.rung, 0);
        placed.forEach(pair => { pair.rung = null; pair.dice = null; });
        say(s, `${p.name} lunasti tikapuilta ${steps} askelta.`); move(s, steps);
      } else if (placed.length) say(s, `${p.name}: ensimmäinen noppapari odottaa tikapuilla toista paria.`);
      if (s.winner !== null) break;
      s.activePair = mine.find(pair => pair.rung === null).id; s.phase = 'roll';
      break;
    }
    case 'ROLL': {
      if (!['roll', 'choose'].includes(s.phase)) return state;
      performRoll(s, random); break;
    }
    case 'ZERO': {
      if (s.phase !== 'bust' || !p.tokens.zero) return state;
      p.tokens.zero = false; s.phase = 'choose'; say(s, `${p.name} käytti X = 0 -mansikan. Tulos ${total(s.dice)} on nyt kelvollinen.`); break;
    }
    case 'REROLL': {
      if (!['bust', 'choose'].includes(s.phase) || !p.tokens.reroll) return state;
      p.tokens.reroll = false; p.position = s.beforeRoll;
      say(s, `${p.name} käytti uusintamansikan ja mitätöi viimeisen heiton.`);
      // This replaces the ignored roll; it does not change its position in the turn.
      s.rolls--; performRoll(s, random); break;
    }
    case 'BUST': {
      if (s.phase !== 'bust') return state;
      const penalty = s.dice.filter(x => x === 'X').length;
      move(s, -penalty); say(s, `${p.name} heitti ohi ja perääntyi ${penalty} ${penalty === 1 ? 'ruudun' : 'ruutua'} (enintään lähtöön).`); finish(s); break;
    }
    case 'PLACE': {
      if (!legalRungs(s).includes(action.rung)) return state;
      const removed = bumpedPairs(s, action.rung);
      const pair = s.pairs.find(pair => pair.id === s.activePair);
      pair.rung = action.rung; pair.dice = s.dice;
      removed.forEach(pair => { pair.rung = null; pair.dice = null; });
      const names = [...new Set(removed.map(pair => s.players[pair.owner].name))];
      say(s, `${p.name} asetti tuloksen ${total(s.dice)} portaalle ${action.rung}.${names.length ? ` Poisti tikapuilta: ${names.join(', ')}!` : ''}`);
      finish(s); break;
    }
    default: return state;
  }
  return s;
}
function performRoll(s, random) {
  const p = player(s); s.beforeRoll = p.position; s.rolls++;
  s.dice = FACES.map(faces => faces[Math.min(5, Math.max(0, Math.floor(random() * 6)))]);
  if (s.rolls > 1 && s.dice.includes('X')) { s.phase = 'bust'; say(s, `${p.name} heitti ${orderedDice(s.dice).join(' ja ')}. Käytätkö mansikan?`); }
  else {
    s.phase = 'choose';
    const double = s.dice[0] === s.dice[1] && s.dice[0] !== 'X';
    say(s, `${p.name} heitti ${total(s.dice)}.${double ? ` Tuplat: ${s.dice[0]} askelta heti!` : ''}`);
    if (double) move(s, s.dice[0]);
  }
}
export function aiAction(s) {
  const p = player(s);
  if (s.phase === 'ready') return { type: 'START' };
  if (s.phase === 'roll') return { type: 'ROLL' };
  if (s.phase === 'bust') {
    if (p.tokens.zero && total(s.dice) >= (p.type === 'bold' ? 30 : 40)) return { type: 'ZERO' };
    if (p.tokens.reroll) return { type: 'REROLL' };
    if (p.tokens.zero) return { type: 'ZERO' };
    return { type: 'BUST' };
  }
  if (s.phase !== 'choose') return null;
  const value = total(s.dice), candidates = legalRungs(s).map(rung => {
    // Exact one-roll threat, mixed with temperament: opponents can choose to reroll.
    let danger = 0;
    for (const a of FACES[0]) for (const b of FACES[1]) if (total([a, b]) >= value) danger++;
    const lowerOpen = legalRungs(s).filter(r => r < rung).length;
    const opponents = s.players.length === 2 ? 1 : s.players.length - 1;
    const riskWeight = p.type === 'cautious' ? 1.25 : p.type === 'bold' ? .55 : .9;
    const survival = Math.max(.08, (1 - danger / 36 * Math.min(1, lowerOpen / 3) * riskWeight) ** opponents);
    const extraPair = s.players.length === 2 && s.pairs.some(q => q.owner === s.current && q.rung !== null) ? 1.3 : 0;
    return { rung, score: (rung + extraPair) * survival + bumpedPairs(s, rung).length * .8 + (rung >= 21 - p.position ? 1.4 * survival : 0) };
  }).sort((a, b) => b.score - a.score || a.rung - b.rung);
  const threshold = p.type === 'cautious' ? 30 : p.type === 'bold' ? 62 : 48;
  const maxRolls = p.type === 'cautious' ? 2 : p.type === 'bold' ? 6 : 3;
  if (value < threshold && s.rolls < maxRolls && candidates[0].score < (p.type === 'bold' ? 3.1 : 2.2)) return { type: 'ROLL' };
  return { type: 'PLACE', rung: candidates[0].rung };
}
