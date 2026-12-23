import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { installedLocalModels, proposeLocalCad } from '../src/local-agent.js';
import { startPartModeServer } from '../src/server.js';

const model = 'test:local';
const proposal = { action: 'box', message: 'Create a simple block.', width: 40, depth: 30, height: 8 };
const mock = async (url: string | URL | Request, _init?: RequestInit) => {
  assert.match(String(url), /^http:\/\/127\.0\.0\.1:11434\/api\/(tags|chat)$/);
  if (String(url).endsWith('/tags')) return Response.json({ models: [{ name: model }, { name: 'qwen:cloud' }] });
  return Response.json({ message: { content: JSON.stringify(proposal) } });
};
assert.deepEqual(await installedLocalModels(mock as typeof fetch), [model]);
assert.deepEqual(await proposeLocalCad({model, prompt: 'Create a box with width 40 mm, depth 30 mm and height 8 mm', parameters: []}, mock as typeof fetch), proposal);
await assert.rejects(proposeLocalCad({ model: 'https://example.org', prompt: 'Create a box with width 40 mm, depth 30 mm and height 8 mm', parameters: [] }, mock as typeof fetch));
await assert.rejects(proposeLocalCad({ model: 'missing', prompt: 'Create a box with width 40 mm, depth 30 mm and height 8 mm', parameters: [] }, mock as typeof fetch));
await assert.rejects(proposeLocalCad({ model, prompt: 'Create a box with width 40 mm, depth 30 mm and height 8 mm', parameters: [] }, (async (url: string) =>
  String(url).endsWith('/tags') ? mock(url) : Response.json({message:{content:'{"action":"box","message":"bad","width":-1,"depth":30,"height":8}'}})) as typeof fetch));
console.log('Adapter: local allowlist, fixed endpoint, malformed dimensions rejected.');

const temporary = mkdtempSync(join(tmpdir(), 'partmode-local-agent-'));
process.env.PARTMODE_LOCAL_AGENT = '1';
const server = await startPartModeServer({port: 0, stateDir: temporary});
let browser: Awaited<ReturnType<typeof puppeteer.launch>> | undefined;
try {
  const blocked = await fetch(server.url + '/api/v1/local-agent', {headers: {'x-partmode-local-agent':'1','sec-fetch-site':'cross-site'}});
  assert.equal(blocked.status, 403);
  const invalidOrigin = await fetch(server.url + '/api/v1/local-agent', {method:'POST', headers:{'content-type':'application/json','x-partmode-local-agent':'1',origin:'http://other.test'},body:'{}'});
  assert.equal(invalidOrigin.status, 403);
  browser = await puppeteer.launch({ headless: true, ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}), args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.setViewport({width: 1440, height: 900});
  if (process.env.PARTMODE_SMOKE_REAL !== '1') await page.evaluateOnNewDocument((model, proposal) => {
    const liveFetch = window.fetch.bind(window);
    window.fetch = (input, options) => {
      if (String(input).endsWith('/api/v1/local-agent')) return Promise.resolve(Response.json(options?.method === 'POST' ? proposal : {models:[model]}));
      return liveFetch(input, options);
    };
  }, model, proposal);
  page.on('pageerror', error => console.error('pageerror', error));
  await page.goto(server.url, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => (window as any).__bwStudio?.mode().kind === 'idle' && (window as any).__bwStudio?.appliedRevision() === (window as any).__bwStudio?.documentRevision());
  if (await page.$('#pm-cookie-essential')) { await page.click('#pm-cookie-essential'); }
  await page.waitForFunction(() => Boolean((document.querySelector('#bw-local-agent-model') as HTMLSelectElement)?.value), {timeout:60000});
  await page.waitForFunction(() => (window as any).__bwStudio?.mode().kind === 'idle');
  if (process.env.PARTMODE_SMOKE_REAL === '1') await page.select('#bw-local-agent-model','qwen2.5:7b-instruct');
  const before = await page.evaluate(() => (window as any).__bwStudio.canonicalHash());
  await page.type('#bw-local-agent-prompt', 'Create a 40 x 30 x 8 mm box');
  await page.click('#bw-local-agent-send');
  await page.waitForSelector('#bw-local-agent-review:not([hidden])', {visible:true,timeout:75000}).catch(async error => { console.log(await page.evaluate(() => ({log:document.querySelector('#bw-local-agent-log')?.textContent, mode:(window as any).__bwStudio?.mode(), send:(document.querySelector('#bw-local-agent-send') as HTMLButtonElement)?.disabled}))); throw error; });
  assert.equal(await page.evaluate(() => (window as any).__bwStudio.canonicalHash()),before);
  assert.equal(await page.evaluate(() => (window as any).__bwStudio.passiveAgentPreview()?.renderedBodies),1);
  await page.click('#bw-local-agent-cancel');
  await page.waitForSelector('#bw-local-agent-review', {hidden:true});
  assert.equal(await page.evaluate(() => (window as any).__bwStudio.passiveAgentPreview()), null);
  assert.equal(await page.evaluate(() => (window as any).__bwStudio.canonicalHash()),before);
  await page.type('#bw-local-agent-prompt', 'Create another 40 x 30 x 8 mm box');
  await page.click('#bw-local-agent-send');
  await page.waitForSelector('#bw-local-agent-review:not([hidden])',{visible:true,timeout:60000});
  assert.equal(await page.$eval('#bw-welcome',el=>(el as HTMLElement).hidden),true);
  if (process.env.PARTMODE_LOCAL_AGENT_SCREENSHOT) await page.screenshot({path:process.env.PARTMODE_LOCAL_AGENT_SCREENSHOT as `${string}.png`});
  await page.click('#bw-local-agent-apply');
  await page.waitForSelector('#bw-local-agent-review', {hidden:true, timeout:90000});
  console.log('Preview exact body confirmed; discard unchanged; applying second proposal.');
  await page.waitForFunction(() => (window as any).__bwStudio.bodyResults().some((b: any) => !b.error && b.geometry?.valid === true && b.geometry?.brepValid === true && b.geometry?.solidCount === 1 && Number(b.geometry?.volume) > 0), {timeout:60000});
  const state = await page.evaluate(() => ({hash:(window as any).__bwStudio.canonicalHash(), bodies:(window as any).__bwStudio.bodyResults()}));
  assert.notEqual(state.hash,before);
  assert.equal(state.bodies.filter((b:any)=>b.geometry?.valid === true).length,1);
  console.log('Browser: exact one-body preview left revision unchanged; discard unchanged; explicit Apply produced one valid solid.');
} finally {
  await browser?.close();
  await server.close();
  rmSync(temporary,{recursive:true,force:true});
}
