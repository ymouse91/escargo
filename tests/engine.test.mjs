import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, transition as step, total, legalRungs, aiAction } from '../engine.mjs';
const config = n => Array.from({length:n},(_,i)=>({name:'Pelaaja '+i,type:'human'}));
const rng = (a,b) => { let index = 0; return () => [a,b][index++ % 2] / 6 + .001; };
const start = (n=3) => step(newGame(config(n)),{type:'START'});
test('exact dice, ordered value and first-roll X protection',()=>{
  let s = step(start(),{type:'ROLL'},rng(5,5));
  assert.equal(s.phase,'choose'); assert.equal(total(s.dice),0);
  s=step(s,{type:'ROLL'},rng(5,4)); assert.equal(s.phase,'bust');
  assert.equal(total([4,6]),64); assert.equal(total([7,6]),76);
});
test('each double advances immediately and later bust preserves earned movement',()=>{
  let s=start(); s=step(s,{type:'ROLL'},rng(2,2)); s=step(s,{type:'ROLL'},rng(1,1));
  assert.equal(s.players[0].position,5);
  s=step(s,{type:'ROLL'},rng(5,5)); s=step(s,{type:'BUST'});
  assert.equal(s.players[0].position,3); assert.equal(s.current,1); assert.equal(s.phase,'ready');
});
test('placing lower bumps all equal or lower opposing results, not higher results',()=>{
  let s=start(4);
  s.pairs[1]={...s.pairs[1],rung:5,dice:[5,4]}; s.pairs[2]={...s.pairs[2],rung:4,dice:[3,4]}; s.pairs[3]={...s.pairs[3],rung:3,dice:[6,7]};
  s=step(s,{type:'ROLL'},rng(3,3)); // 54
  assert.equal(legalRungs(s).includes(5),false);
  s=step(s,{type:'PLACE',rung:1});
  assert.equal(s.pairs[1].rung,null); assert.equal(s.pairs[2].rung,null); assert.equal(s.pairs[3].rung,3);
  assert.equal(s.pairs[0].rung,1);
});
test('score only at next turn, not at placement',()=>{
  let s=start(); s=step(s,{type:'ROLL'},rng(4,4)); s=step(s,{type:'PLACE',rung:5});
  assert.equal(s.players[0].position,0);
  s.current=0; s=step(s,{type:'START'}); assert.equal(s.players[0].position,5); assert.equal(s.pairs[0].rung,null);
});
test('zero token rescues every X and is consumed once',()=>{
  let s=start(); s=step(s,{type:'ROLL'},rng(0,1)); s=step(s,{type:'ROLL'},rng(5,5)); s=step(s,{type:'ZERO'});
  assert.equal(s.phase,'choose'); assert.equal(s.players[0].tokens.zero,false); assert.equal(total(s.dice),0);
  s=step(s,{type:'PLACE',rung:0}); assert.equal(s.pairs[0].rung,0);
});
test('reroll cancels double movement and replaces ignored roll',()=>{
  let s=start(); s=step(s,{type:'ROLL'},rng(2,2)); assert.equal(s.players[0].position,3);
  s=step(s,{type:'REROLL'},rng(5,4)); assert.equal(s.players[0].position,0); assert.equal(s.rolls,1); assert.equal(s.phase,'choose'); assert.equal(s.players[0].tokens.reroll,false);
});
test('two-player scoring waits for both pairs; own dice are protected',()=>{
  let s=newGame(config(2)); s.pairs[0].rung=5; s.pairs[0].dice=[1,2];
  s=step(s,{type:'START'}); assert.equal(s.players[0].position,0); assert.equal(s.activePair,'0-1');
  s=step(s,{type:'ROLL'},rng(4,4)); s=step(s,{type:'PLACE',rung:4});
  assert.equal(s.pairs[0].rung,5);
  s.current=0; s=step(s,{type:'START'}); assert.equal(s.players[0].position,9); assert.equal(s.pairs.filter(p=>p.owner===0&&p.rung!==null).length,0);
});
test('finish line is beyond twenty and win is immediate',()=>{
  let s=start(); s.players[0].position=19; s=step(s,{type:'ROLL'},rng(0,0)); assert.equal(s.players[0].position,20); assert.equal(s.winner,null);
  s=step(s,{type:'ROLL'},rng(0,0)); assert.equal(s.winner,0); assert.equal(s.phase,'won');
});
test('invalid actions do not mutate state and bust cannot go before start',()=>{
  let s=start(); assert.equal(step(s,{type:'PLACE',rung:5}),s); s=step(s,{type:'ROLL'},rng(0,1)); s=step(s,{type:'ROLL'},rng(5,5)); s=step(s,{type:'BUST'}); assert.equal(s.players[0].position,0);
});
test('seeded AI games terminate across all player counts without breaking invariants',()=>{
  let seed=721; const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let n=2;n<=6;n++)for(let game=0;game<15;game++){
    let s=newGame(config(n).map((p,i)=>({...p,type:['cautious','balanced','bold'][i%3]})));
    let actions=0;
    while(s.phase!=='won' && actions++<15000){
      const a=aiAction(s); assert.ok(a); const next=step(s,a,random); assert.notEqual(next,s); s=next;
      for(let rung=1;rung<=5;rung++)assert.ok(s.pairs.filter(p=>p.rung===rung).length<=1);
      assert.ok(s.players.every(p=>p.position>=0&&p.position<=21));
    }
    assert.equal(s.phase,'won');
  }
});

test('a placement can be above a better result but cannot replace an occupied rung',()=>{
  let s=start();
  s.pairs[1]={...s.pairs[1],rung:2,dice:[6,7]};
  s=step(s,{type:'ROLL'},rng(0,1)); // 21, no double movement
  assert.equal(step(s,{type:'PLACE',rung:2}),s);
  s=step(s,{type:'PLACE',rung:5});
  assert.equal(s.pairs[0].rung,5);
  assert.equal(s.pairs[1].rung,2);
});

test('zero rung accepts multiple pairs and can bump every higher rung',()=>{
  let s=start(6);
  for(let i=1;i<6;i++)s.pairs[i]={...s.pairs[i],rung:i,dice:[6,7]};
  s=step(s,{type:'ROLL'},rng(4,4)); // 76
  assert.deepEqual(legalRungs(s),[0]);
  s=step(s,{type:'PLACE',rung:0});
  assert.ok(s.pairs.slice(1).every(p=>p.rung===null));
  s=step(s,{type:'START'});s=step(s,{type:'ROLL'},rng(5,5)); // first-roll XX = 00
  assert.equal(s.players[1].position,0); // XX is not a double bonus
  s=step(s,{type:'PLACE',rung:0});
  assert.equal(s.pairs.filter(p=>p.rung===0).length,2);
  s.current=0;s=step(s,{type:'START'});
  assert.equal(s.players[0].position,0);
  assert.equal(s.pairs[0].rung,null);
  assert.equal(s.pairs[1].rung,0);
});

test('70 knocks off 70 and 64 above it, but not 71 or a lower rung',()=>{
  let s=start(6);
  const entries=[[5,[7,'X']],[4,[6,4]],[3,[7,1]],[1,[2,1]],[0,[1,1]]];
  entries.forEach(([rung,dice],i)=>{s.pairs[i+1]={...s.pairs[i+1],rung,dice};});
  s=step(s,{type:'ROLL'},rng(5,4)); // X and 7 on first roll = 70
  s=step(s,{type:'PLACE',rung:2});
  assert.deepEqual(s.pairs.map(p=>p.rung),[2,null,null,3,1,0]);
  s=step(s,{type:'START'});
  assert.equal(s.players[1].position,0); // removed dice score nothing
});

test('two-player pair on zero still counts as present; only the opponent is bumped',()=>{
  let s=newGame(config(2));
  s.pairs[0]={...s.pairs[0],rung:5,dice:[1,2]};
  s.pairs[2]={...s.pairs[2],rung:4,dice:[1,2]};
  s=step(s,{type:'START'});
  s=step(s,{type:'ROLL'},rng(4,4));
  s=step(s,{type:'PLACE',rung:0});
  assert.equal(s.pairs[0].rung,5);
  assert.equal(s.pairs[1].rung,0);
  assert.equal(s.pairs[2].rung,null);
  s.current=0;s=step(s,{type:'START'});
  assert.equal(s.players[0].position,5);
  assert.ok(s.pairs.filter(p=>p.owner===0).every(p=>p.rung===null));
});

function aiSituation(positions, dice, phase='bust', type='balanced') {
  const s=start(positions.length); s.players.forEach((p,i)=>{p.position=positions[i];p.type=type;});
  s.phase=phase;s.dice=dice;s.rolls=2;return s;
}
test('all AI temperaments save both strawberries in the opening and a close middle game',()=>{
  for(const type of ['cautious','balanced','bold'])for(const positions of [[0,1,3],[4,6,5],[10,12,11],[14,16,15]]){
    const s=aiSituation(positions,['X',7],'bust',type);
    assert.deepEqual(aiAction(s),{type:'BUST'});
    assert.deepEqual(s.players[0].tokens,{zero:true,reroll:true});
  }
});
test('AI can use a valuable strawberry in the finish fight',()=>{
  const s=aiSituation([19,20,18],['X',7]);
  assert.deepEqual(aiAction(s),{type:'ZERO'});
});
test('AI removes a leader about to finish instead of taking an unprotected high rung',()=>{
  const s=aiSituation([7,19,8],[7,'X'],'choose');
  s.pairs[1]={...s.pairs[1],rung:3,dice:[6,4]};
  s.pairs[2]={...s.pairs[2],rung:5,dice:[6,7]};
  const action=aiAction(s);
  assert.equal(action.type,'PLACE');assert.ok(action.rung<3);
  assert.equal(step(s,action).pairs[1].rung,null);
});
test('AI favors the safest sufficient rung when only one step from the finish',()=>{
  const s=aiSituation([20,14,12],[6,7],'choose');
  assert.deepEqual(aiAction(s),{type:'PLACE',rung:1});
});
