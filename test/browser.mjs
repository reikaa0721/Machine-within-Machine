import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
import {chromium,devices} from 'playwright';

const url=process.env.BASE_URL??'http://localhost:3000/';
const executable=process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath:executable,args:['--no-sandbox']});
const errors=[];
const diagnostics=page=>{
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error') errors.push(message.text()+' '+message.location().url);});
};
async function contains(locator,value) {
  await locator.filter({hasText:value}).waitFor({timeout:15000});
}
async function noOverflow(page) {
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===window.innerWidth),true);
}
const results=process.env.SCREENSHOTS;
if(results) mkdirSync(results,{recursive:true});
const terminal='[data-field=terminal]';
async function submit(page,cmd) {
  await page.getByRole('textbox',{name:'Terminal command'}).fill(cmd);
  await page.getByRole('button',{name:'Send'}).click();
}
try {
  console.log('Chromium '+browser.version()+' / '+url);
  const desktop=await browser.newPage({viewport:{width:1440,height:1000}});
  diagnostics(desktop);
  await desktop.goto(url);
  await contains(desktop.locator(terminal),'ROM boot complete');
  await desktop.evaluate(()=>document.fonts.ready);
  await noOverflow(desktop);
  if(results) await desktop.screenshot({path:results+'/desktop.png',fullPage:true});
  const navigation=desktop.getByRole('navigation',{name:'Workstation'});
  await desktop.getByRole('link',{name:'Launch terminal'}).click();
  await submit(desktop,'help');
  await contains(desktop.locator(terminal),'run <hello');
  await submit(desktop,'write browser test');
  await contains(desktop.locator(terminal),'Saved note.txt');
  await desktop.reload();
  await contains(desktop.locator(terminal),'ROM boot complete');
  await submit(desktop,'cat note.txt');
  await contains(desktop.locator(terminal),'cat note.txt\nbrowser test');
  console.log('PASS desktop ROM, terminal, Shell commands, disk reload');

  await navigation.getByRole('link',{name:'Logic Lab'}).click();
  await desktop.getByRole('button',{name:'A = 0'}).click();
  await desktop.getByRole('button',{name:'Propagate',exact:true}).click();
  await desktop.getByRole('button',{name:'Propagate',exact:true}).click();
  assert.equal(await desktop.locator('.signal-out strong').textContent(),'0');
  await desktop.getByRole('button',{name:'Ripple adder'}).click();
  for(let i=0;i<4;i++) await desktop.getByRole('button',{name:'Propagate bit'}).click();
  await desktop.getByText('RESULT 15 · CARRY 0 · OVERFLOW 0').waitFor();
  await desktop.getByRole('button',{name:'D flip-flop'}).click();
  await desktop.getByRole('button',{name:'D = 0'}).click();
  await desktop.getByRole('button',{name:'CLK = 0'}).click();
  assert.equal(await desktop.locator('.signal-out strong').textContent(),'1');
  await desktop.getByRole('button',{name:'Routing & comparison'}).click();
  assert.equal(await desktop.locator('.active-wire span').textContent(),'DECODER / Y3');
  await desktop.getByRole('button',{name:'B = 1'}).click();
  assert.equal(await desktop.locator('.active-wire span').textContent(),'DECODER / Y2');
  await desktop.getByRole('button',{name:'S = 0'}).click();
  assert.equal(await desktop.locator('.readout strong').first().textContent(),'0');
  console.log('PASS gate propagation, ripple adder, rising edge, MUX and decoder');

  await navigation.getByRole('link',{name:'Loom Editor'}).click();
  await desktop.getByRole('textbox',{name:'Loom source'}).fill('fn main() { print(missing); }');
  await desktop.getByRole('button',{name:'Compile',exact:true}).click();
  await contains(desktop.locator('#diagnostic'),'Unknown variable');
  await desktop.getByRole('button',{name:'Load example'}).click();
  const elapsedStart=Date.now();
  await desktop.getByRole('button',{name:'Compile & run'}).click();
  await contains(desktop.locator(terminal),'0 1 1 2 3 5 8 13');
  const elapsed=Date.now()-elapsedStart;
  console.log('MEASURE Loom click to observed Fibonacci output: '+elapsed+' ms');
  await navigation.getByRole('link',{name:'Execution Trace'}).click();
  await desktop.getByRole('button',{name:'AST'}).click();
  await contains(desktop.locator('.code-view'),'"name": "fib"');
  await desktop.getByRole('button',{name:'Machine code'}).click();
  await desktop.getByRole('button',{name:'Toggle breakpoint at 2000'}).waitFor();
  await desktop.getByRole('button',{name:'Load at entry breakpoint'}).click();
  await contains(desktop.locator('#status'),'BREAKPOINT');
  await desktop.getByRole('button',{name:'Clock tick'}).click();
  await contains(desktop.locator('.pipeline .current'),'DECODE');
  await desktop.getByRole('button',{name:'Run',exact:true}).click();
  await contains(desktop.locator('#status'),'READY');
  await desktop.getByRole('button',{name:/Inspect cycle/}).first().click();
  await contains(desktop.locator('[data-field=snapshot]'),'CYCLE');
  await desktop.getByRole('button',{name:'Gate signals'}).click();
  await desktop.getByRole('columnheader',{name:'CARRY IN'}).waitFor();
  assert.equal(await desktop.locator('.data-table tbody tr').count(),16);
  await navigation.getByRole('link',{name:'Memory',exact:true}).click();
  await desktop.locator('#memory-format').selectOption('bin');
  assert.equal((await desktop.locator('.memory-cell strong').first().textContent()).length,16);
  await navigation.getByRole('link',{name:'Assembly',exact:true}).click();
  await desktop.getByRole('button',{name:'Assemble & run'}).click();
  await contains(desktop.locator(terminal),'55');
  console.log('PASS Loom and Assembly, compilation artifacts, breakpoint, clock tick, ALU and memory');

  const mobile=await browser.newPage({...devices['Pixel 7']});
  diagnostics(mobile);
  await mobile.goto(url);
  await contains(mobile.locator(terminal),'ROM boot complete');
  await noOverflow(mobile);
  if(results) await mobile.screenshot({path:results+'/mobile.png',fullPage:true});
  await mobile.getByRole('button',{name:'Toggle navigation'}).tap();
  await mobile.getByRole('link',{name:'Native Apps',exact:true}).tap();
  await mobile.getByRole('button',{name:'Run snake'}).tap();
  await mobile.locator('.game-screen').waitFor();
  assert.equal(await mobile.locator('.game-screen span').count(),240);
  await mobile.getByRole('button',{name:'→',exact:true}).tap();
  await mobile.waitForFunction(()=>document.querySelectorAll('.game-screen .snake')[2]?.parentElement.children[111].classList.contains('snake'));
  await mobile.getByRole('button',{name:'Quit'}).tap();
  await contains(mobile.locator(terminal),'Snake ended. Score: 0');
  await noOverflow(mobile);
  console.log('PASS touch navigation, native Snake and responsive width');
  assert.deepEqual(errors,[]);
  const metrics=await desktop.evaluate(()=>({
    resources:performance.getEntriesByType('resource').map(item=>({path:new URL(item.name).pathname,bytes:item.encodedBodySize})),
    domReady:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)
  }));
  console.log('MEASURE '+JSON.stringify(metrics));
  console.log('PASS no browser console errors');
} finally {await browser.close();}
