const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {build} = require('./demo/build.cjs');
const {execFileSync} = require('node:child_process');
const ROOT = __dirname;
const ARTIFACTS = path.join(ROOT, 'artifacts/ui-simplification');

async function assertPills(studio) {
  const shapes = await studio.locator('button:not(.img-thumb):not(.video-reference-box), .card-dl-btn, .dl-all-btn, .download-menu>summary, .upload-btn, .chip-opt, .video-format-choice>span').evaluateAll(nodes => nodes.filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map(el => {
    const box = el.getBoundingClientRect(); return {name:el.id || el.textContent, radius:parseFloat(getComputedStyle(el).borderTopLeftRadius), width:box.width, height:box.height};
  }));
  for (const shape of shapes) assert.ok(shape.radius >= Math.min(shape.width, shape.height) / 2, `Pill: ${shape.name}`);
}

test('brand-blue pill UI preserves regular/demo workflows with mocked APIs', {timeout:180000}, async t => {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/User/Documents/Oomagent/food-for-skin-studio/node_modules/@playwright/test');
  const output = path.join(ARTIFACTS, 'site');
  await build(output);
  const clip = path.join(ARTIFACTS, 'mock-video.mp4');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=180x320:r=10', '-t', '0.5', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-y', clip]);
  const mp4 = await fs.readFile(clip);
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, 'http://local.test').pathname;
      // Chromium's attachment downloads can bypass Playwright request routing.
      if (req.method === 'GET' && pathname === '/.netlify/functions/download-veo-video') {
        res.writeHead(200, {'Content-Type':'video/mp4', 'Content-Disposition':'attachment; filename="mock-video.mp4"'}); res.end(mp4); return;
      }
      if (pathname.startsWith('/.netlify/')) { res.writeHead(500); res.end('APIs must be mocked'); return; }
      const demo = pathname.startsWith('/demo/'), base = demo ? output : ROOT;
      const name = demo ? (pathname.slice(6) || 'index.html') : (pathname.slice(1) || 'spectron-social-studio.html');
      const file = path.resolve(base, name);
      if (!file.startsWith(base + path.sep)) { res.writeHead(404); res.end(); return; }
      const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp'}[path.extname(file)];
      if (!mime) { res.writeHead(404); res.end(); return; }
      const bytes = await fs.readFile(file);
      res.writeHead(200, {'Content-Type':mime}); res.end(bytes);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const demo of [false, true]) for (const width of [1280, 390]) await t.test(`${demo ? 'demo' : 'regular'} ${width}px`, async () => {
      const context = await browser.newContext({viewport:{width, height:900}});
      const errors = [], badResponses = [], calls = [];
      await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin !== origin) return route.fulfill({status:200, contentType:'text/css', body:''});
        if (!url.pathname.startsWith('/.netlify/')) return route.continue();
        const body = request.postDataJSON() || {};
        const action = demo ? body.action : ({generate:'text', 'start-veo-video':'video', 'veo-video-status':'status', 'download-veo-video':'download'})[url.pathname.split('/').pop()];
        const json = value => route.fulfill({status:200, contentType:'application/json', body:JSON.stringify(value)});
        if (action === 'session') return json({authenticated:true});
        if (action === 'create') return json({workspace:'11111111-1111-4111-8111-111111111111'});
        if (action === 'check') return json({active:true});
        if (action === 'text') {
          calls.push('text');
          return json({candidates:[{content:{parts:[{text:JSON.stringify({variants:Array.from({length:4}, (_, i) => ({headline:`Mock advertentie ${i + 1}`, body:'Lokale mocktekst.', cta:'Ontdek meer', hashtags:[]}))})}]}}]});
        }
        if (action === 'video') { calls.push('video'); return json({operation:'interactions/mock-ui'}); }
        if (action === 'status') return json({state:'completed', outputAvailable:true});
        if (action === 'download') return route.fulfill({status:200, contentType:'video/mp4', body:mp4});
        throw new Error(`Unexpected mock action: ${action}`);
      });
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('response', response => { if (response.status() >= 400) badResponses.push(response.status()); });
      try {
        await page.goto(origin + (demo ? '/demo/' : '/'));
        const studio = demo ? await (await page.locator('iframe').elementHandle()).contentFrame() : page.mainFrame();
        await studio.locator('#uploadInput').waitFor({state:'attached'});
        if (demo) await studio.locator('#brand').fill('Testklant');
        else await studio.locator('#brand').selectOption('Bluey');
        const data = await page.evaluate(() => {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
          canvas.getContext('2d').fillRect(0, 0, 64, 64); return canvas.toDataURL().split(',')[1];
        });
        await studio.locator('#uploadInput').setInputFiles({name:'mock.png', mimeType:'image/png', buffer:Buffer.from(data, 'base64')});
        await studio.waitForFunction(() => !!selectedImage);
        await studio.getByRole('button', {name:'Advertentie', exact:true}).click();
        const primary = studio.getByRole('button', {name:'Maak een advertentie', exact:true});
        assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 0, 255)');
        await assertPills(studio);
        await primary.click();
        await studio.locator('#resultsArea .card').nth(3).waitFor();
        assert.equal((await primary.innerText()).replace(/\s+/g, ' '), 'Maak een advertentie →');
        assert.deepEqual(calls, ['text']);
        await page.screenshot({path:path.join(ARTIFACTS, `${demo ? 'demo' : 'regular'}-${width}-ads.png`), fullPage:true});
        await studio.getByRole('button', {name:'Opslaan', exact:true}).first().click();
        await studio.waitForFunction(() => document.getElementById('savedCount').textContent === '1');
        await studio.getByRole('button', {name:'Verander achtergrond', exact:true}).click();
        assert.equal(await studio.getByRole('button', {name:'Maak AI-achtergrond', exact:true}).isVisible(), true);
        assert.deepEqual(calls, ['text'], 'Opening settings must not generate');
        await studio.locator('#workflowBack').click();
        await studio.locator('#chooseVideo').click();
        await studio.locator('#aiVideoPrompt').fill('Subtiele productpresentatie met zacht licht.');
        await studio.locator('.video-format-choice:has(input[value="16:9"])').click();
        assert.equal(await studio.locator('#aiVideoAspect').inputValue(), '16:9');
        await studio.locator('.video-format-choice:has(input[value="9:16"])').click();
        assert.equal(await studio.locator('#aiVideoAspect').inputValue(), '9:16');
        const film = studio.getByRole('button', {name:'Maak een film', exact:true});
        await film.click();
        assert.equal(await studio.locator('#aiVideoConfirmModal').isVisible(), true);
        assert.deepEqual(calls, ['text'], 'Video requires confirmation');
        await assertPills(studio);
        assert.match(await studio.locator('#aiVideoConfirmModal').innerText(), /geld of credits/);
        assert.doesNotMatch(await studio.locator('#aiVideoConfirmModal').innerText(), /Sinterklaas|Pas de prompt aan/);
        await studio.locator('#aiVideoCancelButton').click();
        assert.deepEqual(calls, ['text']);
        await film.click(); await studio.locator('#aiVideoConfirmButton').click();
        await studio.waitForFunction(() => !aiVideoRunning);
        await studio.locator('#aiVideoPreview').waitFor({state:'visible'});
        assert.ok(await studio.locator('#aiVideoPreview').evaluate(video => video.readyState >= 2));
        assert.equal(await studio.locator('#generateAIVideoBtn').innerText(), 'Maak een film');
        assert.deepEqual(calls, ['text', 'video']);
        const download = page.waitForEvent('download');
        await studio.locator('#aiVideoDownload').click();
        assert.deepEqual(await fs.readFile(await (await download).path()), mp4);
        await studio.getByRole('button', {name:'Opnieuw maken', exact:true}).click();
        await studio.locator('#aiVideoCancelButton').click();
        assert.deepEqual(calls, ['text', 'video'], 'Cancelling regeneration preserves the existing clip');
        await assertPills(studio);
        assert.equal(await studio.locator('.video-reference-box').last().evaluate(el => getComputedStyle(el).borderTopLeftRadius), '8px', 'Reference image boxes stay rectangular');
        assert.equal(await studio.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        assert.deepEqual(errors, []); assert.deepEqual(badResponses, []);
        await page.screenshot({path:path.join(ARTIFACTS, `${demo ? 'demo' : 'regular'}-${width}.png`), fullPage:true});
      } finally { await context.close(); }
    });
    await t.test('page scrolling and touch spacing at 320/390/768/1280px', async () => {
      const safeBrowser = {newContext:async options => {
        const context = await browser.newContext(options);
        await context.route('**/*', route => new URL(route.request().url()).origin === origin
          ? route.continue() : route.fulfill({status:200, contentType:'text/css', body:''}));
        return context;
      }};
      await require('./test-button-spacing-page-scroll-browser.cjs')(safeBrowser, origin);
    });
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
});
