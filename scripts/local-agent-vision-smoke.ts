import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { localAgentModelList, proposeLocalCad } from '../src/local-agent.js';
import { startPartModeServer } from '../src/server.js';

const textModel = 'test:text', visionModel = 'test:vision';
let imageCalls = 0;
const transport = async (url: string | URL | Request, init?: RequestInit) => {
  const path = String(url);
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  if (path.endsWith('/api/tags')) return Response.json({models: [{name:textModel},{name:visionModel},{name:'remote:cloud'}]});
  if (path.endsWith('/api/show')) return Response.json({capabilities:body.model === visionModel ? ['completion','vision'] : ['completion']});
  assert.equal(path, 'http://127.0.0.1:11434/api/chat');
  assert.equal(body.model, visionModel);
  assert.ok(body.messages[1].images[0]);
  imageCalls++;
  // Even if model tries to create geometry from image, server must not allow it.
  return Response.json({message:{content:JSON.stringify({action:'box', message:'Visible rectangular outline; measurements unclear.',width:999,depth:999,height:999})}});
};
const validJpeg = Buffer.from([255,216,255,192,0,11,8,0,8,0,8,1,1,17,0,255,217]).toString('base64');
assert.deepEqual(await localAgentModelList(transport as typeof fetch), {models:[textModel,visionModel],visionModels:[visionModel]});
await assert.rejects(proposeLocalCad({model:textModel,prompt:'Analyze',parameters:[],image:validJpeg},transport as typeof fetch),/image support/);
await assert.rejects(proposeLocalCad({model:visionModel,prompt:'Analyze',parameters:[],image:'AAAA'},transport as typeof fetch),/Invalid image/);
const analysis = await proposeLocalCad({model:visionModel,prompt:'Analyze',parameters:[],image:validJpeg},transport as typeof fetch);
assert.equal(analysis.action,'answer');
assert.match(analysis.message,/unverified/);
assert.equal(imageCalls,1);
const confirmed = await proposeLocalCad({model:visionModel,prompt:'confirm box 40 x 30 x 8 mm',parameters:[],image:validJpeg},transport as typeof fetch);
assert.deepEqual(confirmed,{action:'box',message:'Using your confirmed dimensions, not inferred measurements.',width:40,depth:30,height:8,source:'confirmed-dimensions'});
assert.equal(imageCalls,1);
console.log('Adapter: vision capability, unsupported-model rejection, JPEG validation and independent dimension confirmation passed.');

const temporary=mkdtempSync(join(tmpdir(),'partmode-vision-test-'));
process.env.PARTMODE_LOCAL_AGENT='1';
let browser:Awaited<ReturnType<typeof puppeteer.launch>>|undefined;
const server=await startPartModeServer({port:0,stateDir:temporary});
const real=process.env.PARTMODE_VISION_REAL==='1';
try {
  browser=await puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH ? {executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.setViewport({width:1440,height:900});
  if (!real) await page.evaluateOnNewDocument((textModel,visionModel) => {
    const nativeFetch=window.fetch.bind(window);
    window.fetch=(input,options)=>{
      if (!String(input).endsWith('/api/v1/local-agent')) return nativeFetch(input,options);
      if (options?.method!=='POST') return Promise.resolve(Response.json({models:[textModel,visionModel],visionModels:[visionModel]}));
      const body=JSON.parse(String(options.body));
      (window as any).__visionBody=body;
      return Promise.resolve(Response.json(body.prompt.startsWith('confirm box')?{action:'box',message:'Using your confirmed dimensions.',width:40,depth:30,height:8}:{action:'answer',message:'Visible outline. Please confirm width, depth and height.'}));
    };
  },textModel,visionModel);
  page.on('pageerror',e=>console.error(e));
  await page.goto(server.url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean((document.querySelector('#bw-local-agent-model') as HTMLSelectElement)?.value),{timeout:60000});
  if (await page.$('#pm-cookie-essential')) await page.click('#pm-cookie-essential');
  // A synthetic, readable engineering sketch, not user data.
  const sample=process.env.PARTMODE_VISION_SAMPLE || join(temporary,'synthetic-sketch.png');
  if (!process.env.PARTMODE_VISION_SAMPLE || process.env.PARTMODE_VISION_CREATE_SAMPLE==='1') {
    const data=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=540;c.height=360;const g=c.getContext('2d')!;
      g.fillStyle='#fff';g.fillRect(0,0,540,360);g.strokeStyle='#17212b';g.lineWidth=3;
      g.strokeRect(105,105,270,150);g.beginPath();g.moveTo(105,105);g.lineTo(170,55);g.lineTo(440,55);g.lineTo(375,105);g.moveTo(375,255);g.lineTo(440,205);g.lineTo(440,55);g.stroke();
      g.font='20px sans-serif';g.fillStyle='#17212b';g.fillText('40 mm',210,285);g.fillText('30 mm',390,40);g.fillText('8 mm',448,178);
      return c.toDataURL('image/png').split(',')[1];
    });writeFileSync(sample,Buffer.from(data!,'base64'));
  }
  const input=await page.$('input#bw-local-agent-file');assert.ok(input);
  if (!real) await page.select('#bw-local-agent-model',textModel);
  else await page.select('#bw-local-agent-model','qwen2.5:7b-instruct');
  await input.uploadFile(sample);
  await page.waitForSelector('#bw-local-agent-attachment:not([hidden])',{visible:true});
  assert.equal(await page.$eval('#bw-local-agent-send',el=>(el as HTMLButtonElement).disabled),true);
  assert.match(await page.$eval('#bw-local-agent-status',el=>el.textContent||''),/vision model/);
  await page.click('#bw-local-agent-remove');
  await page.waitForSelector('#bw-local-agent-attachment',{hidden:true});
  await input.uploadFile(sample);
  await page.waitForSelector('#bw-local-agent-attachment:not([hidden])',{visible:true});
  const selected=real?'qwen3-vl:4b-instruct':visionModel;
  assert.ok((await page.select('#bw-local-agent-model',selected)).includes(selected));
  await page.type('#bw-local-agent-prompt','Review this hand-drawn part, and tell me what dimensions need confirmation.');
  const before=await page.evaluate(()=>(window as any).__bwStudio.canonicalHash());
  await page.click('#bw-local-agent-send');
  await page.waitForFunction(()=>{const e=document.querySelector('#bw-local-agent-send') as HTMLButtonElement;return !e.disabled&&e.dataset.working==='false'},{timeout:120000});
  assert.equal(await page.$eval('#bw-local-agent-review',el=>(el as HTMLElement).hidden),true);
  assert.equal(await page.$$eval('#bw-local-agent-log p[data-role=error]',els=>els.length),0);
  if (real) assert.match(await page.$eval('#bw-local-agent-log',el=>el.textContent||''),/Image reading \(unverified\)/);
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  if (!real) assert.ok(await page.evaluate(()=>String((window as any).__visionBody.image).startsWith('/9j/')));
  if (process.env.PARTMODE_VISION_ANALYSIS_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_VISION_ANALYSIS_SCREENSHOT as `${string}.png`});
  await page.type('#bw-local-agent-prompt','confirm box 40 x 30 x 8 mm');
  await page.click('#bw-local-agent-send');
  await page.waitForSelector('#bw-local-agent-review:not([hidden])',{visible:true,timeout:120000});
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.passiveAgentPreview()?.renderedBodies),1);
  assert.equal(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  if (process.env.PARTMODE_VISION_LIGHT_SCREENSHOT) { await page.click('#bw-local-agent-theme'); await page.screenshot({path:process.env.PARTMODE_VISION_LIGHT_SCREENSHOT as `${string}.png`}); await page.click('#bw-local-agent-theme'); }
  if (process.env.PARTMODE_VISION_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_VISION_SCREENSHOT as `${string}.png`});
  await page.click('#bw-local-agent-apply');
  await page.waitForFunction(()=>(window as any).__bwStudio.bodyResults().some((b:any)=>!b.error && b.geometry?.valid===true && b.geometry?.brepValid===true && b.geometry?.solidCount===1 && Math.abs(b.geometry.volume-9600)<1),{timeout:90000});
  assert.notEqual(await page.evaluate(()=>(window as any).__bwStudio.canonicalHash()),before);
  await page.setViewport({width:390,height:844});
  await page.click('#bw-local-agent-mobile');
  await page.waitForSelector('#bw-local-agent[data-mobile-open="true"]',{visible:true});
  assert.ok(await page.$eval('#bw-local-agent-capture',el=>getComputedStyle(el).display!=='none'));
  if (process.env.PARTMODE_VISION_MOBILE_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_VISION_MOBILE_SCREENSHOT as `${string}.png`});
  console.log('Browser: attached and removed synthetic sketch, blocked text-only model, review did not edit CAD, explicit dimensions + Apply produced exact 9600 mm³ solid; mobile panel opened.');
} finally {
  await browser?.close(); await server.close(); rmSync(temporary,{recursive:true,force:true});
}
