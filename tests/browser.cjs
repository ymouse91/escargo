const { chromium, webkit } = require('C:/Users/jouko/Documents/codex-tools/node_modules/playwright');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
async function verifyDoubleTapGuard(page) {
  const canceled=await page.evaluate(()=>{
    const surface=document.querySelector('.garden');
    const fire=(type,touches,changedTouches=touches)=>{
      const event=new Event(type,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{touches:{value:touches},changedTouches:{value:changedTouches}});
      surface.dispatchEvent(event);return event.defaultPrevented;
    };
    const a={clientX:150,clientY:150},b={clientX:210,clientY:150};
    fire('touchstart',[a]);const first=fire('touchend',[],[a]);
    fire('touchstart',[a]);const second=fire('touchend',[],[a]);
    fire('touchstart',[a,b]);const pinch=fire('touchend',[],[a,b]);
    fire('touchstart',[a]);const afterPinch=fire('touchend',[],[a]);
    fire('touchcancel',[]);
    return {first,second,pinch,afterPinch};
  });
  assert.deepEqual(canceled,{first:false,second:true,pinch:false,afterPinch:false});
  assert.equal(await page.locator('#app-version').textContent(),'v1.2.0');
}
(async()=>{
  await fs.mkdir('test-results',{recursive:true});
  const browser=await chromium.launch({headless:true});
  const errors=[];
  const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:4173');
  await verifyDoubleTapGuard(page);
  await page.getByRole('dialog',{name:'Ketkä lähtevät viivalle?'}).waitFor();
  await page.getByRole('button',{name:'Lähdetään kilpailemaan!'}).click();
  await page.screenshot({path:'test-results/desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Aloita vuoro',exact:true}).click();
  await page.getByRole('button',{name:'Heitä nopat'}).click();
  await page.locator('.log-rung.available').first().waitFor();
  await page.screenshot({path:'test-results/desktop-playing.png',fullPage:true});
  await page.locator('.log-rung.available').first().click();
  await page.reload();
  assert.equal(await page.locator('#setup-dialog').evaluate(d=>d.open),false);
  await page.getByRole('button',{name:'Peliohjeet'}).click();
  await page.getByRole('button',{name:'Nyt osaan!'}).click();
  await page.getByRole('button',{name:'Uusi peli',exact:true}).click();
  await page.locator('#player-count').selectOption('6');
  for(let i=1;i<=6;i++)await page.getByLabel(`Pelaajan ${i} tyyppi`,{exact:true}).selectOption('human');
  await page.getByRole('button',{name:'Lähdetään kilpailemaan!'}).click();
  for (const [name,width,height] of [['ipad-landscape',1180,820],['ipad-portrait',820,1180],['tablet-small',768,1024],['ipad-safari-landscape',1024,600],['ipad-mini-landscape',1133,650],['ipad-safari-portrait',768,900],['mobile',390,844]]){
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
    if(width>=650){
      const layout=await page.evaluate(()=>({height:innerHeight,scrollHeight:document.documentElement.scrollHeight,boxes:[...document.querySelectorAll('.race-panel,.ladder-panel,.player-card,.turn-console,.log-rung,.event-strip')].map(el=>({name:el.className,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,scroll:el.scrollHeight,client:el.clientHeight}))}));
      assert.ok(layout.scrollHeight<=height+1,name+' vertical overflow: '+JSON.stringify(layout));
      for(const box of layout.boxes){assert.ok(box.top>=0&&box.bottom<=height+1,name+' offscreen '+JSON.stringify(box));assert.ok(box.scroll<=box.client+2,name+' clipped content '+JSON.stringify(box));}
    }
    await page.screenshot({path:`test-results/${name}.png`,fullPage:true});
  }
  // The actual playing states must fit too, including five pairs on rung zero.
  for(const [width,height] of [[1024,600],[1024,650],[1180,720],[1366,900]]){
    await page.setViewportSize({width,height});
    const original=await page.evaluate(()=>localStorage.getItem('etanaralli-game-v1'));
    for(const phase of ['choose','bust']){
      await page.evaluate(({original,phase})=>{
        const s=JSON.parse(original);s.phase=phase;s.current=0;s.activePair='0-0';s.dice=['X',7];s.rolls=2;
        s.pairs.forEach(pair=>{if(pair.owner!==0){pair.rung=0;pair.dice=[6,7];}});
        s.players.forEach((p,i)=>{p.position=i*3;});
        localStorage.setItem('etanaralli-game-v1',JSON.stringify(s));
      },{original,phase});
      await page.reload();
      assert.deepEqual(await page.locator('.race-space .racer').evaluateAll(racers=>racers.map(racer=>({position:Number(racer.closest('[data-position]').dataset.position),left:getComputedStyle(racer.querySelector('svg')).transform.startsWith('matrix(-1')})).filter(r=>r.left!==(r.position>=7&&r.position<=13))),[],'snails must face the direction of their track row');
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.dice-pair .die')].every(die=>getComputedStyle(die).backgroundColor===getComputedStyle(document.querySelector('.turn-label > span')).backgroundColor)),'rolled dice must match current player color');
      const problems=await page.evaluate(()=>[...document.querySelectorAll('.race-panel,.ladder-panel,.player-card,.turn-console,.log-rung,.event-strip,.console-main,.console-bottom')].filter(el=>{const r=el.getBoundingClientRect();return r.bottom>innerHeight+1||r.top<0||el.scrollHeight>el.clientHeight+2;}).map(el=>({name:el.className,scroll:el.scrollHeight,client:el.clientHeight})));
      assert.deepEqual(problems,[],`${width}x${height} ${phase}`);
      assert.ok(await page.locator('.strawberry').evaluateAll(buttons=>buttons.every(button=>{const r=button.getBoundingClientRect();const svg=button.querySelector('svg').getBoundingClientRect();return r.width>=92&&r.height>=56&&svg.width>=42&&svg.height>=46;})),'larger strawberry touch targets');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
      if(width===1024&&height===600)await page.screenshot({path:`test-results/ipad-landscape-${phase}.png`});
    }
    await page.evaluate(original=>localStorage.setItem('etanaralli-game-v1',original),original);await page.reload();
  }
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('etanaralli-game-v1'));
    s.pairs[1].rung=4;s.pairs[1].dice=['X',7];
    s.pairs[2].rung=5;s.pairs[2].dice=['X','X'];
    localStorage.setItem('etanaralli-game-v1',JSON.stringify(s));
  });
  await page.reload();
  assert.deepEqual(await page.locator('[data-rung="4"] .mini-die').allTextContents(),['7','0']);
  assert.deepEqual(await page.locator('[data-rung="5"] .mini-die').allTextContents(),['0','0']);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('etanaralli-game-v1')).pairs[1].dice),['X',7]);
  await page.getByRole('button',{name:'Uusi peli',exact:true}).click();
  await page.locator('#player-count').selectOption('2');
  await page.getByRole('button',{name:'Lähdetään kilpailemaan!'}).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('etanaralli-game-v1')));
  assert.equal(saved.pairs.length,4);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();
  await page.context().setOffline(true); await page.reload();
  await page.locator('.wordmark').waitFor();
  assert.equal(await page.locator('.player-card').count(),2);
  await page.context().setOffline(false);
  await page.evaluate(()=>{
    const game=JSON.parse(localStorage.getItem('etanaralli-game-v1'));
    game.players[0].position=20;game.phase='roll';game.activePair='0-0';game.current=0;
    localStorage.setItem('etanaralli-game-v1',JSON.stringify(game));
  });
  await page.reload();
  await page.evaluate(()=>{Math.random=()=>0;});
  await page.getByRole('button',{name:'Heitä nopat'}).click();
  await page.getByRole('dialog',{name:'Kaneli voitti!'}).waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('etanaralli-game-v1')).winner),0);
  await page.getByRole('button',{name:'Katso lopputilanne'}).click();
  await page.getByRole('button',{name:'Uusi kilpailu',exact:true}).click();
  await page.getByRole('button',{name:'Lähdetään kilpailemaan!'}).click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('etanaralli-game-v1')).winner),null);
  assert.deepEqual(errors,[]);
  await browser.close();
  try {
    const safari=await webkit.launch({headless:true});
    const ipad=await safari.newContext({viewport:{width:820,height:1180},hasTouch:true,isMobile:true,deviceScaleFactor:2});
    const tab=await ipad.newPage(); const safariErrors=[]; tab.on('pageerror',e=>safariErrors.push(e.message));
    await tab.goto('http://localhost:4173');
    await verifyDoubleTapGuard(tab);
    await tab.getByRole('button',{name:'Lähdetään kilpailemaan!'}).click();
    await tab.getByRole('button',{name:'Aloita vuoro',exact:true}).tap();
    await tab.getByRole('button',{name:'Heitä nopat'}).tap();
    await tab.locator('.log-rung.available').first().waitFor();
    await tab.locator('.log-rung.available').first().tap();
    await tab.getByRole('button',{name:'Uusi peli',exact:true}).tap();
    await tab.locator('#player-count').selectOption('6');
    for(let i=1;i<=6;i++)await tab.getByLabel(`Pelaajan ${i} tyyppi`,{exact:true}).selectOption('human');
    await tab.getByRole('button',{name:'Lähdetään kilpailemaan!'}).tap();
    assert.equal(await tab.locator('body').evaluate(el=>getComputedStyle(el).touchAction),'manipulation');
    for(const [width,height] of [[1024,600],[1180,720],[1366,900]]){
      await tab.setViewportSize({width,height});
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'WebKit landscape vertical overflow');
      for(const selector of ['.race-panel','.ladder-panel','.turn-console','.players','.event-strip']){
        assert.ok(await tab.locator(selector).evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1),'WebKit offscreen '+selector);
      }
    }
    await tab.getByRole('button',{name:'Aloita vuoro',exact:true}).tap();
    await tab.getByRole('button',{name:'Heitä nopat'}).tap();
    await tab.locator('.log-rung.available').first().waitFor();
    await tab.locator('.log-rung.available').first().tap();
    assert.deepEqual(safariErrors,[]);
    await tab.screenshot({path:'test-results/ipad-webkit.png',fullPage:true});
    await safari.close(); console.log('WebKit touch flow passed.');
  } catch(e) { if(/Executable doesn't exist/.test(e.message))console.log('WebKit unavailable: actual Safari testing still needed.');else throw e; }
  console.log('Chromium gameplay, 6-player layouts, persistence and offline checks passed.');
})().catch(e=>{console.error(e);process.exit(1)});
