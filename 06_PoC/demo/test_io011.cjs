// Run with Node 24, Playwright, local io011 and proim checkouts. No production requests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const {pathToFileURL} = require('node:url');
const {createHash} = require('node:crypto');
const {execFileSync, spawn} = require('node:child_process');
const {once} = require('node:events');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const io = process.env.IO011_DIR;
const proim = process.env.PROIM_DIR;
const host = '127.0.0.1';
const read = file => fs.readFileSync(path.join(root, file));
const git = (...args) => execFileSync('git', args, {cwd: root, encoding:'utf8'}).trim();
const url = server => 'http://' + host + ':' + server.address().port;
const site = {id:'formula', domain:'sttp.io011.com', port: 51002};
const cfg = {projects:[site,{id:'portal',domain:'io011.com'}], hostname:'localhost',
  address:host, storage:host, backendPort:443, images:{}};

async function run(tmp) {
  const {assemble,includeFile} = await import(pathToFileURL(path.join(proim,'src/deploy/sites/recipes.js')));
  const files = new Map(git('ls-files','06_PoC').split('\n')
    .filter(f => includeFile(site.id,f)).map(f => [f, read(f)]));
  const {web} = await assemble(cfg,site,{commit:git('rev-parse','HEAD'), files});
  const html = web.get('demo/index.html').toString();
  assert.match(html,/src="\.\/app.js"/);
  assert.doesNotMatch(html,/usage\.js|data-engineering-link/);
  const app = web.get('demo/app.js').toString();
  assert.equal(app.split('function io011PageView(').length,2);
  assert.match(app,/const enabled = true;/);
  assert.match(app,/const origin = 'https:\/\/sttp\.io011\.com';/);
  assert.match(app,/const base = 'https:\/\/io011\.com';/);
  const tracker = fs.readFileSync(path.join(io,'public/tracker.js'));
  const digest = 'sha384-' + createHash('sha384').update(tracker).digest('base64');
  assert.ok(app.includes(digest));
  const catalog = JSON.parse(fs.readFileSync(path.join(io,'public/data/projects.json')));
  assert.ok(catalog.projects.some(p => p.id === 'sttp'));
  const dataDir = path.join(tmp,'data');
  fs.mkdirSync(dataDir);
  const ids = ['sttp','io011','epic','ashares-pk'];
  fs.writeFileSync(path.join(dataDir,'projects.json'),JSON.stringify({projects:ids.map(id => ({id,name:id}))}));
  let atlas;
  const demo = spawn(process.env.STTP_PYTHON || 'python',['-u','-c',[
    'from serve import Handler, ThreadingHTTPServer',
    'srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)',
    'print("http://127.0.0.1:%d" % srv.server_port)',
    'srv.serve_forever()'
  ].join('\n')],{
    cwd:__dirname,stdio:['ignore','pipe','inherit'],windowsHide:true});
  let browser, origin, receiver, api, mode = 'off', scripts = 0, preflights = 0;
  const posts = [], errors = [];
  const webServer = http.createServer(async (req,res) => {
    const pathname = new URL(req.url,origin).pathname;
    if (pathname.startsWith('/demo/api/')) {
      const result = await fetch(api+req.url, {redirect:'error'});
      res.writeHead(result.status,{'Content-Type':'application/json'});
      return res.end(Buffer.from(await result.arrayBuffer()));
    }
    const key = pathname === '/demo/' ? 'demo/index.html' : pathname.slice(1);
    if (!web.has(key)) { res.writeHead(404); return res.end(); }
    const type = key.endsWith('.js') ? 'application/javascript' : key.endsWith('.css') ? 'text/css' : 'text/html';
    res.setHeader('Content-Type',type+'; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"base-uri 'self'; object-src 'none'; img-src 'self' data:; font-src 'self'; script-src 'self' "+receiver+"; connect-src 'self' "+receiver);
    if (key !== 'demo/app.js') return res.end(web.get(key));
    // Keep the release switch intact except for the disabled control. Never use the real receiver.
    let code = app.replace("'https://io011.com'",JSON.stringify(receiver));
    if (mode === 'off') code = code.replace('const enabled = true;', 'const enabled = false;');
    if (mode !== 'wrong-origin') code = code.replace("'https://sttp.io011.com'",JSON.stringify(origin));
    res.end(code+'\n'+code.slice(code.indexOf(';(function io011PageView()')));
  });
  try {
    const line = (await once(demo.stdout,'data'))[0].toString();
    api = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    webServer.listen(0,host);
    await once(webServer,'listening');
    origin = url(webServer);
    // Exercise the real origin check with the local page's ephemeral port.
    // Change only the STTP origin in a disposable copy of the receiver.
    const serverDir = path.join(tmp,'server');
    fs.mkdirSync(serverDir);
    for (const file of fs.readdirSync(path.join(io,'server'))) {
      if (!/^[a-z-]+\.mjs$/.test(file)) continue;
      let source = fs.readFileSync(path.join(io,'server',file),'utf8');
      if (file === 'app.mjs') {
        assert.equal(source.split('https://sttp.io011.com').length,2);
        source = source.replace('https://sttp.io011.com',origin);
      }
      fs.writeFileSync(path.join(serverDir,file),source);
    }
    const {createAtlasServer} = await import(pathToFileURL(path.join(serverDir,'app.mjs')));
    atlas = createAtlasServer({root:tmp,config:{host,port:0,dataDir,githubSyncMinutes:0,
      githubToken:'',pushToken:'',geoProvider:'off',trustGeoHeaders:false,trustProxy:false,
      visitRateLimitPerHour:3}});
    receiver = (await atlas.listen()).url;
    const visit = '/api/v1/projects/sttp/visits';
    atlas.server.prependListener('request',(req,res) => {
      if (req.url === '/tracker.js') {
        scripts++;
        if (mode === 'broken') req.url = '/missing.js';
      }
      if (req.method === 'OPTIONS') res.on('finish',() => {
        if (res.statusCode === 204) preflights++;
      });
      if (req.method === 'POST') {
        assert.equal(req.url,visit);
        assert.equal(req.headers.origin,origin);
        assert.ok(!req.headers.cookie && !req.headers.referer && !req.headers.authorization);
        const chunks = [];
        req.on('data',chunk => chunks.push(chunk));
        res.on('finish',() => {
          const body = JSON.parse(Buffer.concat(chunks));
          assert.deepEqual(Object.keys(body).sort(),['locale','path','referrer','timezone','visitorId']);
          assert.equal(body.path,'/demo/');
          assert.ok(body.visitorId && body.referrer === '');
          posts.push(res.statusCode);
        });
      }
    });
    fs.mkdirSync(path.join(tmp,'dist'));
    fs.writeFileSync(path.join(tmp,'dist/tracker.js'),tracker);
    browser = await chromium.launch({executablePath:process.env.STTP_BROWSER_PATH || undefined,
      args:['--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    const json = async endpoint => (await fetch(receiver+'/api/v1/'+endpoint)).json();
    async function totals(pv,uv) {
      const stats = await json('projects/sttp/stats');
      const all = (await json('stats/projects')).projects;
      assert.equal(all.length,ids.length);
      assert.equal((await json('visits/summary')).totals.visits,0);
      for (const row of [stats,...all]) {
        const t = row.totals;
        assert.deepEqual([t.visits,t.uniqueVisitors],row.projectId==='sttp'?[pv,uv]:[0,0]);
      }
      console.log('STTP PV/UV',pv,uv);
    }
    const makePage = async () => {
      const p = await browser.newPage({serviceWorkers:'block'});
      p.setDefaultTimeout(30000);
      p.on('pageerror',e => errors.push(e.message));
      p.on('request', req => {
        if (![origin,receiver,'null'].includes(new URL(req.url()).origin)) errors.push('unexpected origin');
      });
      return p;
    };
    const address = origin+'/demo/?q=not-for-analytics#private';
    const allow = async p => {
      await p.click('#visit-privacy summary');
      await p.check('#visit-consent');
    };
    async function recorded(p,act) {
      const done = p.waitForResponse(r => r.url()===receiver+visit && r.request().method()==='POST');
      await act();
      const response = await done;
      assert.equal(response.status(),201);
      const data = await response.json();
      assert.ok(data.recorded === true && data.projectId === 'sttp');
    }
    const page = await makePage();
    await page.goto(address);
    await page.waitForSelector('[data-theme]');
    assert.equal(await page.isVisible('#visit-privacy'),false);
    await page.evaluate(() => localStorage.setItem('sttp.io011.visits.v1','yes'));
    mode = 'wrong-origin';
    await page.reload();
    assert.equal(await page.isVisible('#visit-privacy'),false);
    mode = 'on';
    for (const [flag,value] of [['globalPrivacyControl',true],['doNotTrack','1']]) {
      const other = await makePage();
      await other.addInitScript(([k,v]) => {
        localStorage.setItem('sttp.io011.visits.v1','yes');
        Object.defineProperty(navigator,k,{value:v});
      },[flag,value]);
      await other.goto(address);
      assert.ok(await other.isDisabled('#visit-consent'));
      await other.close();
    }
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await totals(0,0);
    assert.equal(scripts,0);
    await recorded(page,()=>allow(page));
    await totals(1,1);
    await page.fill('#search-input','水分子');
    await page.press('#search-input','Enter');
    await page.waitForSelector('#search-results:not([hidden])');
    await page.click('[data-theme="water"]');
    await page.waitForSelector('#node-details h2');
    await page.click('#open-feedback');
    await page.fill('#feedback-text','private');
    await page.keyboard.press('Escape');
    await page.click('#back-home');
    await page.click('[data-theme="light"]');
    await page.getByRole('heading',{name:'比尔—朗伯定律'}).waitFor();
    await totals(1,1);
    await recorded(page,()=>page.reload());
    await totals(2,1);
    const second = await makePage();
    await second.goto(origin+'/demo/index.html');
    await recorded(second,()=>allow(second));
    await totals(3,2);
    await second.uncheck('#visit-consent');
    await second.reload();
    assert.equal(scripts,3);
    mode = 'broken';
    await page.reload();
    await page.click('[data-theme="light"]');
    await page.getByRole('heading',{name:'比尔—朗伯定律'}).waitFor();
    assert.equal(scripts,4);
    mode = 'on';
    fs.writeFileSync(path.join(tmp,'dist/tracker.js'),Buffer.concat([tracker, Buffer.from(' ')]));
    await page.addInitScript(() => window.addEventListener('error', e => {
      if (e.target?.dataset?.project === 'sttp') window.blockedTracker = true;
    }, true));
    await page.reload();
    await page.waitForSelector('[data-theme]');
    await page.waitForFunction(() => window.blockedTracker);
    assert.equal(scripts,5);
    assert.equal(await page.evaluate(() => typeof window.Io011Tracker),'undefined');
    fs.writeFileSync(path.join(tmp,'dist/tracker.js'),tracker);
    const limited = page.waitForResponse(r => r.url()===receiver+visit && r.status()===429);
    await page.reload();
    await limited;
    await page.click('[data-theme="light"]');
    await page.getByRole('heading',{name:'比尔—朗伯定律'}).waitFor();
    await totals(3,2);
    assert.deepEqual(posts,[201,201,201,429]);
    assert.ok(preflights>=1);
    assert.deepEqual(errors,[]);
    console.log('PASS: isolated proim bundle, 201 x3, 429 x1, OPTIONS 204 x'+preflights+', no other counters');
  } finally {
    await browser?.close();
    demo.kill();
    webServer.close();
    await atlas?.close();
  }
}
const temp = fs.mkdtempDisposableSync(path.join(os.tmpdir(),'sttp-test-'));
run(temp.path).catch(e => {console.error(e); process.exitCode=1;}).finally(()=>temp.remove());
