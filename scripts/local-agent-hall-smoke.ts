import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { HALL_ASSUMPTIONS, HALL_CONCEPT, proposeLocalCad } from '../src/local-agent.js';
import { startPartModeServer } from '../src/server.js';

const model='test:text';
const falseClaim='I created a preliminary 8,000 × 5,000 data hall and added 6mm cooling holes.';
const fake=async(url:string|URL|Request)=>{
  if(String(url).endsWith('/api/tags')) return Response.json({models:[{name:model}]});
  assert.ok(String(url).endsWith('/api/chat'));
  return Response.json({message:{content:JSON.stringify({action:'answer',message:falseClaim})}});
};
const first=await proposeLocalCad({model,prompt:'build me a data hall',parameters:[]},fake as typeof fetch);
assert.equal(first.action,'answer');assert.doesNotMatch(first.message,/cooling holes|I created/);
const history=[{role:'user',content:'build me a data hall'},{role:'assistant',content:first.message}];
const assumption=await proposeLocalCad({model,prompt:"i don't know what they are just come up with something",parameters:[],history},fake as typeof fetch);
assert.equal(assumption.action,'answer');assert.equal(assumption.message,HALL_ASSUMPTIONS);
const rejected=await proposeLocalCad({model,prompt:'proceed with this layout, now go in and build it out fully',parameters:[],history},fake as typeof fetch);
assert.equal(rejected.action,'answer');assert.equal(rejected.message,HALL_ASSUMPTIONS);
const approved=await proposeLocalCad({model,prompt:'proceed with this layout, now go in and build it out fully',parameters:[],history:[...history,{role:'user',content:"i don't know what they are just come up with something"},{role:'assistant',content:HALL_ASSUMPTIONS}]},fake as typeof fetch);
assert.equal(approved.action,'hall-concept');assert.deepEqual((approved as any).plan,HALL_CONCEPT);
console.log('Adapter: false model claim blocked, illustrative assumptions disclosed, no layout without immediate approval, confirmed concept bounded.');

const temp=mkdtempSync(join(tmpdir(),'partmode-hall-'));
process.env.PARTMODE_LOCAL_AGENT='1';
const server=await startPartModeServer({port:0,stateDir:temp});
let browser:Awaited<ReturnType<typeof puppeteer.launch>>|undefined;
try {
  browser=await puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH?{executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();await page.setViewport({width:1440,height:900});
  page.on('pageerror',e=>console.error('Page error:',e));
  await page.goto(server.url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean((document.querySelector('#bw-local-agent-model') as HTMLSelectElement)?.value),{timeout:60000});
  if(await page.$('#pm-cookie-essential'))await page.click('#pm-cookie-essential');
  await page.select('#bw-local-agent-model','qwen2.5:7b-instruct');
  const before=await page.evaluate(()=>(window as any).__bwStudio.canonicalHash());
  async function send(prompt:string,expect:string){
    await page.type('#bw-local-agent-prompt',prompt);
    await page.click('#bw-local-agent-send');
    await page.waitForFunction(expected=>{const log=document.querySelector('#bw-local-agent-log');return log?.textContent?.toLowerCase().includes(expected.toLowerCase())&&document.querySelector('#bw-local-agent-send')?.getAttribute('data-working')==='false';},{timeout:120000},expect).catch(async e=>{console.log('Unexpected chat:',await page.$eval('#bw-local-agent-log',el=>el.textContent||''));throw e;});
  }
  await send('build me a data hall','Discussion only');
  console.log('First actual model reply:',await page.$eval('#bw-local-agent-log',el=>el.textContent||''));
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  assert.equal(await page.$eval('#bw-local-agent-hall-next',el=>el.textContent),'Propose example →');
  await send('yes go ahead','Illustrative concept assumptions');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-hall-next')?.textContent==='Preview this layout →' && !(document.querySelector('#bw-local-agent-hall-next') as HTMLButtonElement).disabled,{timeout:60000});
  await send('hello??','I’m here.');
  assert.equal(await page.$eval('#bw-local-agent-hall-next',el=>el.textContent),'Preview this layout →');
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  assert.equal(await page.$eval('#bw-local-agent-review',el=>(el as HTMLElement).hidden),true);
  if(process.env.PARTMODE_HALL_ASSUMPTIONS_SCREENSHOT)await page.screenshot({path:process.env.PARTMODE_HALL_ASSUMPTIONS_SCREENSHOT as `${string}.png`});
  await page.type('#bw-local-agent-prompt','yes go ahead');await page.click('#bw-local-agent-send');
  await page.waitForSelector('#bw-local-agent-review:not([hidden])',{visible:true,timeout:120000}).catch(async e=>{console.log('Preview failure:',await page.$eval('#bw-local-agent-log',el=>el.textContent||''));throw e;});
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.passiveAgentPreview()?.renderedBodies),9);
  if(process.env.PARTMODE_HALL_PREVIEW_SCREENSHOT)await page.screenshot({path:process.env.PARTMODE_HALL_PREVIEW_SCREENSHOT as `${string}.png`});
  await page.click('#bw-local-agent-apply');
  await page.waitForFunction(()=>{
    const bodies=(window as any).__bwStudio.bodyResults();
    return bodies.length===9&&bodies.every((b:any)=>!b.error&&b.geometry?.valid===true&&b.geometry?.brepValid===true&&b.geometry?.solidCount===1);
  },{timeout:120000});
  const bodies=await page.evaluate(()=>(window as any).__bwStudio.bodyResults().map((b:any)=>({name:b.name||b.bodyName,volume:b.geometry.volume})));
  assert.equal(bodies.length,9);
  const volumes=bodies.map((b:any)=>Number(b.volume)).sort((a:number,b:number)=>a-b);
  const expected=[3200000000,...Array(8).fill(1200000000)].sort((a,b)=>a-b);
  assert.ok(volumes.every((v:number,i:number)=>Math.abs(v-expected[i]!)<expected[i]!*1e-7));
  assert.notEqual(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  console.log('Actual exact bodies:',bodies);
  if(process.env.PARTMODE_HALL_APPLIED_SCREENSHOT)await page.screenshot({path:process.env.PARTMODE_HALL_APPLIED_SCREENSHOT as `${string}.png`});
  await page.click('#bw-undo');
  await page.waitForFunction(()=>(window as any).__bwStudio.bodyResults().length===0,{timeout:120000});
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  console.log('Actual browser: Qwen-backed offer, yes, reload, hello, yes, exact nine-body preview without mutation, Apply and atomic Undo passed.');
  await page.click('#bw-local-agent-new');
  await send('Can you design a server room?','Discussion only');
  await page.click('#bw-local-agent-hall-next');
  await page.waitForFunction(()=>document.querySelector('#bw-local-agent-hall-next')?.textContent==='Preview this layout →' && !(document.querySelector('#bw-local-agent-hall-next') as HTMLButtonElement).hidden,{timeout:60000});
  await send('looks good','Proposed (not applied)');
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  await page.click('#bw-local-agent-cancel');
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  console.log('Paraphrase and clickable action, preview/discard without mutation passed.');
}finally{await browser?.close();await server.close();rmSync(temp,{recursive:true,force:true});}
