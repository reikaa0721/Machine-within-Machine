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
  await page.getByRole('textbox',{name:'终端命令'}).fill(cmd);
  await page.getByRole('button',{name:'发送'}).click();
}
try {
  console.log('Chromium '+browser.version()+' / '+url);
  const desktop=await browser.newPage({viewport:{width:1440,height:1000}});
  diagnostics(desktop);
  await desktop.goto(url);
  assert.equal(await desktop.locator('html').getAttribute('lang'),'zh-CN');
  await desktop.getByRole('heading',{name:/机器中的/}).waitFor();
  await contains(desktop.locator(terminal),'ROM 启动完成');
  await contains(desktop.locator('[data-demo-status]'),'终端输出 20');
  assert.equal(await desktop.locator('[data-demo-output]').textContent(),'20');
  assert.equal(await desktop.getByRole('button',{name:/第 0 位，结果 0，进位 1/}).getAttribute('aria-pressed'),'true');
  assert.deepEqual(await desktop.locator('[data-demo-step-value]').allTextContents(),['13 + 7','ADD R1, R0','0014','R1 = 0014','20']);
  await desktop.evaluate(()=>document.fonts.ready);
  const board=desktop.getByRole('group',{name:'MWM-16 处理器封装示意图'});
  const boardCanvas=board.locator('canvas');
  await desktop.waitForFunction(()=>{
    const canvas=document.querySelector('.board-render');
    return canvas?.getContext('2d').getImageData(canvas.width>>1,canvas.height>>1,1,1).data[3]>0;
  });
  const movingFrame=await boardCanvas.evaluate(canvas=>canvas.toDataURL());
  await desktop.waitForFunction(previous=>document.querySelector('.board-render').toDataURL()!==previous,movingFrame,{polling:100});
  await desktop.emulateMedia({reducedMotion:'reduce'});
  const frames=()=>boardCanvas.evaluate(async canvas=>{
    const wait=()=>new Promise(resolve=>{
      let count=0;
      const next=()=>++count===8?resolve():requestAnimationFrame(next);
      requestAnimationFrame(next);
    });
    await wait();
    const before=canvas.toDataURL();
    await wait();
    return [before,canvas.toDataURL()];
  });
  const [still,afterStill]=await frames();
  assert.equal(still,afterStill);
  assert.equal(await board.evaluate(element=>getComputedStyle(element).animationName),'none');
  const zoom=board.getByRole('button',{name:'芯片特写'});
  await zoom.press('Enter');
  assert.equal(await zoom.getAttribute('aria-pressed'),'true');
  const [closeup,afterCloseup]=await frames();
  assert.notEqual(closeup,still);
  assert.equal(closeup,afterCloseup);
  await zoom.press('Enter');
  await noOverflow(desktop);
  if(results) {
    await zoom.blur();
    await desktop.screenshot({path:results+'/desktop.png',fullPage:true});
  }
  await desktop.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS animated processor, keyboard zoom and reduced-motion rendering');
  await desktop.getByRole('button',{name:'慢速重播'}).click();
  await desktop.locator('[data-demo-stage="2"][data-state="current"]').waitFor();
  await contains(desktop.locator('[data-demo-status]'),'终端输出 20');
  assert.equal(await desktop.locator('[data-demo-encoding]').textContent(),'0421 0000');
  const navigation=desktop.getByRole('navigation',{name:'工作台导航'});
  await desktop.getByRole('link',{name:'打开终端'}).click();
  await submit(desktop,'help');
  await contains(desktop.locator(terminal),'run <hello');
  await contains(desktop.locator(terminal),'显示帮助');
  await submit(desktop,'write 浏览器便笺𠮷');
  await contains(desktop.locator(terminal),'已保存 note.txt');
  await desktop.reload();
  await contains(desktop.locator(terminal),'ROM 启动完成');
  await submit(desktop,'cat note.txt');
  await contains(desktop.locator(terminal),'cat note.txt\n浏览器便笺𠮷');
  console.log('PASS desktop ROM, terminal, Shell commands, disk reload');

  await navigation.getByRole('link',{name:'逻辑实验室'}).click();
  await desktop.getByRole('button',{name:'A = 0'}).click();
  await desktop.getByRole('button',{name:'推进信号',exact:true}).click();
  await desktop.getByRole('button',{name:'推进信号',exact:true}).click();
  assert.equal(await desktop.locator('.signal-out strong').textContent(),'0');
  await desktop.getByRole('button',{name:'串行进位加法器'}).click();
  for(let i=0;i<4;i++) await desktop.getByRole('button',{name:'推进一位'}).click();
  await desktop.getByText('结果 15 · 进位 0 · 溢出 0').waitFor();
  await desktop.getByRole('button',{name:'D 触发器'}).click();
  await desktop.getByRole('button',{name:'D = 0'}).click();
  await desktop.getByRole('button',{name:'CLK = 0'}).click();
  assert.equal(await desktop.locator('.signal-out strong').textContent(),'1');
  await desktop.getByRole('button',{name:'选择、译码与比较'}).click();
  assert.equal(await desktop.locator('.active-wire span').textContent(),'译码器 / Y3');
  await desktop.getByRole('button',{name:'B = 1'}).click();
  assert.equal(await desktop.locator('.active-wire span').textContent(),'译码器 / Y2');
  await desktop.getByRole('button',{name:'S = 0'}).click();
  assert.equal(await desktop.locator('.readout strong').first().textContent(),'0');
  console.log('PASS gate propagation, ripple adder, rising edge, MUX and decoder');

  await navigation.getByRole('link',{name:'Loom 编辑器'}).click();
  await desktop.getByRole('textbox',{name:'Loom 源码'}).fill('fn main() { print(missing); }');
  await desktop.getByRole('button',{name:'编译',exact:true}).click();
  await contains(desktop.locator('#diagnostic'),'未知变量');
  await desktop.getByRole('button',{name:'载入示例'}).click();
  const elapsedStart=Date.now();
  await desktop.getByRole('button',{name:'编译并运行'}).click();
  await contains(desktop.locator(terminal),'0 1 1 2 3 5 8 13');
  const elapsed=Date.now()-elapsedStart;
  console.log('MEASURE Loom click to observed Fibonacci output: '+elapsed+' ms');
  await navigation.getByRole('link',{name:'执行追踪'}).click();
  await desktop.getByRole('button',{name:'语法树 AST'}).click();
  await contains(desktop.locator('.code-view'),'"name": "fib"');
  await desktop.getByRole('button',{name:'机器码'}).click();
  await desktop.getByRole('button',{name:'设置或取消断点 2000'}).waitFor();
  await desktop.getByRole('button',{name:'在入口断点停下'}).click();
  await contains(desktop.locator('#status'),'断点已命中');
  await desktop.getByRole('button',{name:'单拍时钟'}).click();
  await contains(desktop.locator('.pipeline .current'),'译码');
  await desktop.getByRole('button',{name:'运行',exact:true}).click();
  await contains(desktop.locator('#status'),'等待输入');
  await desktop.getByRole('button',{name:/查看周期/}).first().click();
  await contains(desktop.locator('[data-field=snapshot]'),'周期');
  await desktop.getByRole('button',{name:'门级信号'}).click();
  await desktop.getByRole('columnheader',{name:'进位输入'}).waitFor();
  assert.equal(await desktop.locator('.data-table tbody tr').count(),16);
  await navigation.getByRole('link',{name:'内存',exact:true}).click();
  await desktop.locator('#memory-format').selectOption('bin');
  assert.equal((await desktop.locator('.memory-cell strong').first().textContent()).length,16);
  await navigation.getByRole('link',{name:'汇编工作台',exact:true}).click();
  await desktop.getByRole('button',{name:'汇编并运行'}).click();
  await contains(desktop.locator(terminal),'55');
  console.log('PASS Loom and Assembly, compilation artifacts, breakpoint, clock tick, ALU and memory');

  await navigation.getByRole('link',{name:'系统总览',exact:true}).click();
  await desktop.getByRole('link',{name:/从 13 \+ 7 看懂一条指令/}).click();
  await desktop.getByRole('heading',{name:'动手实验 · 追踪 13 + 7'}).waitFor();
  const lessonSource=await desktop.locator('[data-lesson-source]').textContent();
  if(results) await desktop.screenshot({path:results+'/lesson.png',fullPage:true});
  await desktop.locator('.lesson-intro').getByRole('link',{name:'Loom 编辑器'}).click();
  const guide=desktop.locator('.field-guide');
  const guideTerms=guide.locator('dl');
  await guideTerms.waitFor({state:'hidden'});
  await guide.locator('summary').press('Enter');
  await contains(guideTerms,'抽象语法树');
  await guide.locator('summary').press('Enter');
  await guideTerms.waitFor({state:'hidden'});
  await desktop.getByRole('textbox',{name:'Loom 源码'}).fill(lessonSource);
  await desktop.getByRole('button',{name:'编译并运行'}).click();
  await contains(desktop.locator(terminal),/run user\s+20\s+mwm>/);
  await navigation.getByRole('link',{name:'执行追踪'}).click();
  await desktop.getByRole('button',{name:'机器码'}).click();
  const add=desktop.getByRole('row').filter({hasText:'ADD R1, R0'});
  await contains(add,'0421 0000');
  await add.getByRole('button',{name:'设置或取消断点 2010'}).click();
  await desktop.getByRole('button',{name:'在入口断点停下'}).click();
  await contains(desktop.locator('#status'),'断点已命中');
  const pc=desktop.locator('[data-field=cpuSummary] .readout').filter({hasText:/^PC/});
  await contains(pc,'2000');
  await desktop.getByRole('button',{name:'运行',exact:true}).click();
  await contains(pc,'2010');
  await contains(desktop.locator('#status'),'断点已命中');
  const tick=desktop.getByRole('button',{name:'单拍时钟'});
  for(let i=0;i<3;i++) await tick.click();
  await contains(desktop.locator('.pipeline .current'),'写回');
  const r1=desktop.locator('#trace-stage [data-field=registers] .readout').filter({has:desktop.getByText('R1',{exact:true})});
  assert.equal(await r1.locator('strong').textContent(),'000D');
  await tick.click();
  assert.equal(await r1.locator('strong').textContent(),'0014');
  await desktop.getByRole('button',{name:'门级信号'}).click();
  const bitZero=desktop.locator('#trace-stage tbody tr').first();
  assert.deepEqual(await bitZero.locator('td').allTextContents(),['0','1','1','0','1','0','0','1']);
  await navigation.getByRole('link',{name:'逻辑实验室'}).click();
  await desktop.getByRole('button',{name:'串行进位加法器'}).click();
  for(const [id,value] of [['#adder-a','13'],['#adder-b','7']]) {
    const input=desktop.locator(id);
    await input.fill(value);
    await input.press('Tab');
  }
  for(let i=0;i<4;i++) await desktop.getByRole('button',{name:'推进一位'}).click();
  await desktop.getByText('结果 4 · 进位 1 · 溢出 0').waitFor();
  console.log('PASS guided 13 + 7 through source, breakpoint, writeback and ripple carry');

  await desktop.emulateMedia({reducedMotion:'reduce'});
  await navigation.getByRole('link',{name:'系统总览',exact:true}).click();
  await desktop.getByRole('spinbutton',{name:'第一个数'}).fill('65535');
  await desktop.getByRole('spinbutton',{name:'第二个数'}).fill('1');
  await desktop.getByRole('button',{name:'运行计算'}).click();
  await contains(desktop.locator('[data-demo-status]'),'终端输出 0。最高位有进位');
  assert.equal(await desktop.locator('[data-demo-output]').textContent(),'0');
  await desktop.getByRole('button',{name:/第 15 位，结果 0，进位 1/}).click();
  await contains(desktop.locator('[data-demo-probe]'),'位 15 · 1 + 0 + 1 → 和 0 / 进位 1');
  await desktop.getByRole('button',{name:'带到调试器'}).click();
  await contains(desktop.locator('#status'),'断点已命中');
  await desktop.getByRole('button',{name:'源码',exact:false}).click();
  await contains(desktop.locator('#trace-stage .code-view'),'65535 + 1');
  console.log('PASS automatic live addition, 16-bit carry and exact program handoff');

  const mobile=await browser.newPage({...devices['Pixel 7']});
  diagnostics(mobile);
  await mobile.goto(url);
  await contains(mobile.locator(terminal),'ROM 启动完成');
  await noOverflow(mobile);
  if(results) await mobile.screenshot({path:results+'/mobile.png',fullPage:true});
  await contains(mobile.locator('[data-demo-output]'),'20');
  await mobile.getByRole('spinbutton',{name:'第一个数'}).fill('2');
  await mobile.getByRole('spinbutton',{name:'第二个数'}).fill('3');
  await mobile.getByRole('button',{name:'运行计算'}).tap();
  await contains(mobile.locator('[data-demo-status]'),'终端输出 5');
  const touchZoom=mobile.getByRole('button',{name:'芯片特写'});
  await touchZoom.tap();
  assert.equal(await touchZoom.getAttribute('aria-pressed'),'true');
  await touchZoom.tap();
  assert.equal(await touchZoom.getAttribute('aria-pressed'),'false');
  await mobile.getByRole('button',{name:'展开或收起导航'}).tap();
  await mobile.getByRole('link',{name:'原生应用',exact:true}).tap();
  await mobile.getByRole('button',{name:'运行 贪吃蛇'}).tap();
  await mobile.locator('.game-screen').waitFor();
  assert.equal(await mobile.locator('.game-screen span').count(),240);
  await mobile.getByRole('button',{name:'→',exact:true}).tap();
  await mobile.waitForFunction(()=>document.querySelectorAll('.game-screen .snake')[2]?.parentElement.children[111].classList.contains('snake'));
  await mobile.getByRole('button',{name:'退出'}).tap();
  await contains(mobile.locator(terminal),'游戏结束。得分：0');
  await noOverflow(mobile);
  await mobile.setViewportSize({width:320,height:740});
  for(const route of ['overview','logic','cpu','memory','assembly','loom','trace','terminal','apps','docs']) {
    await mobile.goto(new URL('#'+route,url).href);
    await mobile.getByRole('heading',{level:1}).waitFor();
    await noOverflow(mobile);
    if(await mobile.locator('.field-guide').count()) {
      await mobile.locator('.field-guide summary').tap();
      await mobile.locator('.field-guide dl').waitFor();
      await noOverflow(mobile);
    }
  }
  console.log('PASS touch navigation, native Snake and every view at 320 px');
  assert.deepEqual(errors,[]);
  const metrics=await desktop.evaluate(()=>({
    resources:performance.getEntriesByType('resource').map(item=>({path:new URL(item.name).pathname,bytes:item.encodedBodySize})),
    domReady:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)
  }));
  console.log('MEASURE '+JSON.stringify(metrics));
  console.log('PASS no browser console errors');
} finally {await browser.close();}
