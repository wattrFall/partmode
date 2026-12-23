import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { startPartModeServer } from '../src/server.js';

const temp=mkdtempSync(join(tmpdir(),'partmode-conversation-'));
process.env.PARTMODE_LOCAL_AGENT='1';
const server=await startPartModeServer({port:0,stateDir:temp});
let browser:Awaited<ReturnType<typeof puppeteer.launch>>|undefined;
try {
  browser=await puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH?{executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();await page.setViewport({width:1440,height:900});
  await page.evaluateOnNewDocument(()=>{
    const native=window.fetch.bind(window);
    window.fetch=(input,opts)=>{
      if(String(input).endsWith('/api/v1/local-agent')&&opts?.method==='POST'){
        (window as any).__actualLastRequest=JSON.parse(String(opts.body));
        if((window as any).__failNext){(window as any).__failNext=false;return Promise.reject(new TypeError('Failed to fetch'));}
      }
      return native(input,opts);
    };
  });
  page.on('pageerror',e=>console.error('Page error:',e));
  const ready=async()=>{
    await page.waitForFunction(()=>Boolean((document.querySelector('#bw-local-agent-model') as HTMLSelectElement)?.value),{timeout:60000});
    if(await page.$('#pm-cookie-essential')) {const visible=await page.$eval('#pm-cookie-essential',el=>!!(el as HTMLElement).offsetParent);if(visible)await page.click('#pm-cookie-essential');}
  };
  await page.goto(server.url,{waitUntil:'domcontentloaded'});await ready();
  const theme=await page.evaluate(()=>{
    const selectors=['.ws-appbar','.ws-workspaces button','.wsr-btn .wsr-label','.ws-tree-document b','#bw-local-agent-prompt','.ws-status'];
    const fonts=selectors.map(s=>getComputedStyle(document.querySelector(s)!).fontFamily);
    const colors=['.ws-appbar','.ws-ribbon-panel:not([hidden])','.ws-tree','#bw-local-agent','.ws-status'].map(s=>getComputedStyle(document.querySelector(s)!).backgroundColor);
    return {fonts,colors,mode:(document.querySelector('.cadstudio-app') as HTMLElement).dataset.wattrWorkspace};
  });
  assert.equal(theme.mode,'dark');
  assert.equal(new Set(theme.fonts).size,1);
  const contrast=await page.evaluate(()=>{
    const rgb=(value:string)=>value.match(/\d+/g)!.slice(0,3).map(Number);
    const lum=(value:string)=>rgb(value).map(n=>{const x=n/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i]!,0);
    const app=getComputedStyle(document.querySelector('.cadstudio-app')!);
    const base=lum(app.getPropertyValue('--w-base').trim().replace(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i,(_,r,g,b)=>'rgb('+[r,g,b].map(x=>parseInt(x,16)).join(',')+')'));
    return ['--w-text','--w-muted','--w-dim'].map(key=>{
      const color=app.getPropertyValue(key).trim().replace(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i,(_,r,g,b)=>'rgb('+[r,g,b].map(x=>parseInt(x,16)).join(',')+')');
      return (lum(color)+.05)/(base+.05);
    });
  });
  assert.ok(contrast.every(r=>r>=4.5),'Text contrast against dark base: '+contrast);
  for(const color of theme.colors) {const values=color.match(/\d+/g)!.slice(0,3).map(Number);assert.ok(Math.max(...values)<60, 'Dark surface expected: '+color);}
  console.log('Workspace: one shared font family; title, ribbon, tree, assistant and status dark.',theme.colors);
  if(process.env.PARTMODE_FIRST_RUN_SCREENSHOT)await page.screenshot({path:process.env.PARTMODE_FIRST_RUN_SCREENSHOT as `${string}.png`});
  await page.select('#bw-local-agent-model','qwen2.5:7b-instruct');
  const initial=await page.evaluate(()=>(window as any).__bwStudio.canonicalHash());
  async function send(prompt:string){
    await page.type('#bw-local-agent-prompt',prompt);
    await page.click('#bw-local-agent-send');
    await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='true',{timeout:10000});
    await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='false',{timeout:120000});
  }
  await send('I want to build a data hall');
  const first=await page.$eval('#bw-local-agent-log',el=>el.textContent||'');
  console.log('Actual broad answer:',first);
  assert.match(first,/data hall|footprint|dimensions|rack|floor plan/i);
  assert.equal(await page.$eval('#bw-local-agent-review',e=>(e as HTMLElement).hidden),true);
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),initial);
  await send('The footprint is 20 m by 30 m. I want 40 racks. What should we clarify next?');
  assert.ok(await page.evaluate(()=>((window as any).__actualLastRequest.history||[]).some((t:any)=>t.content.includes('build a data hall'))));
  const latest=await page.$eval('#bw-local-agent-log p[data-role=assistant]:last-of-type',el=>el.textContent||'');
  console.log('Actual follow-up:',latest);
  assert.match(latest,/rack|hall|aisle|cooling|power|footprint|layout|clarif/i);
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),initial);
  if(process.env.PARTMODE_CONVERSATION_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_CONVERSATION_SCREENSHOT as `${string}.png`});
  await page.reload({waitUntil:'domcontentloaded'});await ready();
  assert.match(await page.$eval('#bw-local-agent-log',el=>el.textContent||''),/I want to build a data hall/);
  await page.evaluate(()=>{(window as any).__failNext=true;});
  await page.type('#bw-local-agent-prompt','What information about cooling do you need from me?');await page.click('#bw-local-agent-send');
  await page.waitForSelector('#bw-local-agent-retry:not([hidden])',{visible:true});
  assert.match(await page.$eval('#bw-local-agent-log',el=>el.textContent||''),/local CAD service disconnected/);
  await page.click('#bw-local-agent-refresh');await page.waitForSelector('#bw-local-agent-retry:not([disabled])',{visible:true});
  await page.click('#bw-local-agent-retry');
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='true');
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='false',{timeout:120000});
  assert.equal(await page.$eval('#bw-local-agent-retry',e=>(e as HTMLElement).hidden),true);
  await page.type('#bw-local-agent-prompt','Describe the next steps for a data hall in detail.');await page.click('#bw-local-agent-send');
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='true');
  if(process.env.PARTMODE_WORKING_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_WORKING_SCREENSHOT as `${string}.png`});
  await page.click('#bw-local-agent-send');
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='false',{timeout:120000});
  assert.match(await page.$eval('#bw-local-agent-log',el=>el.textContent||''),/Stopped\. No project changes/);
  // New chat should leave CAD document intact and clear local transcript.
  await page.click('#bw-local-agent-new');
  assert.doesNotMatch(await page.$eval('#bw-local-agent-log',el=>el.textContent||''),/data hall/);
  await send('Create a 40 x 30 x 8 mm box');
  await page.waitForSelector('#bw-local-agent-review:not([hidden])',{visible:true,timeout:20000}).catch(async e=>{console.log('Geometry failure:',await page.$eval('#bw-local-agent-log',el=>el.textContent||''));throw e;});
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.passiveAgentPreview()?.renderedBodies),1);
  if(process.env.PARTMODE_CONVERSATION_GEOMETRY_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_CONVERSATION_GEOMETRY_SCREENSHOT as `${string}.png`});
  await page.click('#bw-local-agent-apply');
  await page.waitForFunction(()=>(window as any).__bwStudio.bodyResults().some((b:any)=>b.geometry?.brepValid===true&&b.geometry?.solidCount===1&&Math.abs(b.geometry.volume-9600)<1),{timeout:90000});
  const priorWidth=await page.$eval('#bw-side',el=>el.getBoundingClientRect().width);await page.focus('#bw-local-agent-resize');await page.keyboard.press('ArrowLeft');assert.ok((await page.$eval('#bw-side',el=>el.getBoundingClientRect().width))>priorWidth);
  await page.click('#bw-local-agent-properties');await page.waitForSelector('#bw-local-agent-return',{visible:true});await page.click('#bw-local-agent-return');
  await page.setViewport({width:1024,height:768});
  const bounds=await page.evaluate(()=>({canvas:document.querySelector('#bw-studio')!.getBoundingClientRect().width,sidebar:document.querySelector('#bw-side')!.getBoundingClientRect().width,overflow:document.documentElement.scrollWidth-window.innerWidth}));
  assert.ok(bounds.canvas>250 && bounds.sidebar>=280 && bounds.overflow<=1,'Intermediate workspace overflow: '+JSON.stringify(bounds));
  await page.setViewport({width:390,height:844});await page.click('#bw-local-agent-mobile');await page.waitForSelector('#bw-local-agent[data-mobile-open="true"]',{visible:true});
  if(process.env.PARTMODE_CONVERSATION_MOBILE_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_CONVERSATION_MOBILE_SCREENSHOT as `${string}.png`});
  console.log('Actual Qwen conversation, history reload, injected network error + real retry, user stop, exact primitive and mobile passed.');
}finally{await browser?.close();await server.close();rmSync(temp,{recursive:true,force:true});}
