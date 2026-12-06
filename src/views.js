import {nav,layers,icon} from './content.js';
import {apps} from './apps.js';
import {ISA,hex} from './isa.js';
import {gates} from './logic.js';
import {fieldGuide,additionLesson} from './guide.js';

export const escape=text=>String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const button=(label,action,style='',glyph='')=>`<button type="button" class="button ${style}" data-action="${action}">${glyph?icon(glyph):''}${label}</button>`;
export const link=(label,view,style='',glyph='')=>`<a class="button ${style}" href="#${view}">${glyph?icon(glyph):''}${label}</a>`;
export const panel=(label,body,side='',className='')=>`<section class="panel ${className}"><header class="panel-head"><h2>${label}</h2>${side}</header>${body}</section>`;
export const sectionTitle=(eyebrow,title,subtitle)=>`<header class="view-title"><div class="eyebrow"><i></i>${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p></header>`;

export const shell=()=>`
  <a class="skip" href="#workspace">跳到工作区</a>
  <header class="topbar">
    ${button('', 'menu','menu-button','menu').replace('<button ','<button aria-label="展开或收起导航" aria-expanded="false" ')}
    <a class="brand" href="#overview"><span class="brand-icon">${icon('chip')}</span><span>MWM<span class="brand-dot">.</span></span></a>
    <div class="top-path"><span>实验室 /</span> <span id="breadcrumb">系统总览</span></div>
    <div class="top-right"><a class="repo" href="https://github.com/reikaa0721/Machine-within-Machine" target="_blank" rel="noopener noreferrer">源码 ${icon('upRight')}</a><span class="top-divider"></span><span class="status" id="status" role="status"><i></i><span>启动中</span></span></div>
  </header>
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-name"><span class="side-square"></span><div>MWM-16<small>虚拟工作站</small></div></div>
    <nav aria-label="工作台导航">${nav.map(group=>`<div class="nav-group"><h2>${group.label}</h2>${group.items.map(([id,name,glyph])=>`<a href="#${id}" data-nav="${id}">${icon(glyph)}<span>${name}</span><b></b></a>`).join('')}</div>`).join('')}</nav>
    <div class="sidebar-foot"><span class="side-pulse">${icon('trace')}</span><div>本地会话<small>浏览器运行</small></div></div>
  </aside>
  <main id="workspace" tabindex="-1"></main>
`;

const board=`<div class="board" aria-label="MWM-16 处理器封装示意图">
  <div class="board-top"><span>图 01 <b>/</b> 处理器核心</span><span>MWM–16</span></div>
  <div class="board-cross cross-tl">+</div><div class="board-cross cross-tr">+</div><div class="board-cross cross-bl">+</div><div class="board-cross cross-br">+</div>
  <div class="board-wires" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
  <div class="chip-package">
    ${['t','r','b','l'].map(side=>`<div class="pins pins-${side}">${'<i></i>'.repeat(12)}</div>`).join('')}
    <div class="chip-die"><div class="chip-mark"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div><strong>MWM–16</strong><small>串行进位核心 · 修订 01</small></div>
    <i class="chip-index"></i>
  </div>
  <div class="board-bottom"><span><i></i> <b data-field="modeLabel">快速路径</b></span><span>16 位 / 64K 字</span></div>
</div>`;

const consoleBody=`<div class="console-screen"><pre data-field="terminal"></pre></div>`;
const stat=(key,value,sub)=>`<div class="spec"><span>${key}</span><strong>${value}</strong><small>${sub}</small></div>`;
export const overview=()=>`
  <section class="hero">
    <div class="hero-copy">
      <div class="eyebrow"><i></i> MWM-16 <span class="eyeline"></span> 系统总览</div>
      <h1>机器中的<br>机器<span>.</span></h1>
      <div class="hero-cn" lang="en">MACHINE WITHIN MACHINE</div>
      <p>在浏览器里运行一台 16 位计算机。写下一行加法，跟着真实指令和电路信号，看它怎样算出答案。</p>
      <div class="hero-actions">${link('打开终端','terminal','primary','terminal')}${link('追踪一次计算','trace','outline','trace')}</div>
    </div>
    ${board}
  </section>
  <div class="specs">${stat('字长','16 <em>位</em>','MWM-16 指令集')}${stat('地址空间','64K','按字寻址')}${stat('抽象层级','09','层层相连')}${stat('CPU 周期','<span data-field="cycles">0</span>','自 ROM 启动起')}</div>
  <a href="#docs" class="lesson-entry">
    <span class="lesson-entry-icon">${icon('book')}</span>
    <span><strong>从 13 + 7 看懂一条指令</strong><small>写下算式，找出指令，再看进位如何传过电路。</small></span>
    ${icon('arrow')}
  </a>
  <div class="overview-grid">
    ${panel('体系结构',`<div class="layer-list">${layers.map(([no,title,sub,url])=>`<a class="layer" href="#${url}"><span class="layer-no">${no}</span><strong>${title}</strong><small>${sub}</small>${icon('arrow')}</a>`).join('')}</div>`,'<span class="micro">从逻辑门到应用</span>')}
    ${panel('实时终端',consoleBody+`<div class="console-footer"><span><i></i> Monitor OS</span>${link('进入终端','terminal','plain','upRight')}</div>`,'<span class="micro">TTY / FF00</span>','console-panel')}
  </div>`;

const toolbar=()=>`<div class="toolbar">
  ${button('运行','run','primary','play')}${button('暂停','pause','outline','pause')}${button('单步指令','step','outline','step')}${button('单拍时钟','tick','outline','clock')}${button('重启 ROM','reset','outline','reset')}
  <label class="control">时钟速度 <select id="speed"><option value="1">慢速</option><option value="12">中速</option><option value="160">快速</option><option value="480">极速</option></select></label>
  <label class="control">数据通路 <select id="mode"><option value="gates">门级</option><option value="fast">快速</option></select></label>
</div>`;
const registers=()=>`<div class="registers" data-field="registers"></div>`;
const stages=()=>`<div class="pipeline" data-field="pipeline"></div>`;
export const cpu=()=>sectionTitle('第 03 层 / 处理器','CPU 监视器','看看 CPU 正在执行哪条指令、读写了哪里，以及结果何时存入寄存器。')+fieldGuide('cpu')+toolbar()+`
  <div class="monitor-grid">${panel('控制单元',stages()+'<div class="readouts" data-field="cpuSummary"></div>','<span class="micro">四个时钟阶段</span>')}${panel('寄存器',registers(),'<span class="micro">16 位字</span>')}</div>
  ${panel('指令流','<div class="table-scroll" data-field="instructions"></div>','<span class="micro">点击地址设置断点</span>')}
  ${panel('总线事件','<div class="table-scroll" data-field="bus"></div>','<span class="micro">实时控制信号</span>')}
  ${panel('ALU 探针','<div data-field="alu"></div>','<span class="micro">最近一次运算</span>')}
`;
export const memory=()=>sectionTitle('第 05 层 / 虚拟硬件','内存','按地址查看程序、数据和设备。切换显示格式，对照同一个值的二进制与十六进制写法。')+fieldGuide('memory')+`
  <div class="region-strip">${[['0000','启动 ROM'],['2000','用户 RAM'],['6000','原生应用'],['8000','内核 RAM'],['EFFE','堆栈'],['F400','显示设备'],['FF00','设备端口']].map(([addr,name])=>`<button class="region" data-action="region" data-value="${addr}"><span>${addr}</span>${name}</button>`).join('')}</div>
  ${panel('内存检查器',`<form id="memory-form" class="toolbar"><label class="control">十六进制地址 <input name="address" id="memory-address" value="2000" maxlength="6" spellcheck="false"></label><button class="button primary">跳转</button><label class="control">显示格式 <select id="memory-format"><option value="hex">十六进制</option><option value="bin">二进制</option><option value="dec">十进制</option><option value="char">字符</option></select></label><span id="memory-error" role="status"></span></form><div data-field="memory"></div>`,'<span class="micro">64 字窗口</span>')}
`;

export const logic=()=>sectionTitle('第 01–02 层 / 布尔逻辑','逻辑实验室','切换 0 和 1，观察它们如何经过逻辑门、串成加法器，再被触发器记住。')+fieldGuide('logic')+`
  <div class="tab-strip" role="group" aria-label="电路类型"><button data-action="circuit" data-value="gate">逻辑门</button><button data-action="circuit" data-value="adder">串行进位加法器</button><button data-action="circuit" data-value="latch">D 触发器</button><button data-action="circuit" data-value="routing">选择、译码与比较</button></div>
  <div id="lab-content"></div>`;
export const labGate=(name,a,b,phase)=>`
  <div class="monitor-grid">
    ${panel('逻辑门工作台',`<div class="lab-controls"><label class="control">逻辑门<select id="gate-select">${Object.keys(gates).map(g=>`<option ${g===name?'selected':''}>${g}</option>`).join('')}</select></label>${button('推进信号','propagate','primary','step')}</div>
    <div class="gate-diagram"><div class="signal-inputs">${button('A = '+a,'input-a',a?'bit on':'bit')}${name==='NOT'?'':button('B = '+b,'input-b',b?'bit on':'bit')}</div><div class="signal-wire ${phase>=1?'energized':''}"></div><div class="gate-block"><span>${name}</span>${icon('circuit')}</div><div class="signal-wire ${phase>=2?'energized':''}"></div><div class="signal-out">输出 <strong>${phase>=2?gates[name](a,b):'·'}</strong></div></div>
    <div class="note">${['输入已更改。推进一步，采样输入信号。','已采样输入。推进一步，查看逻辑门输出。','已按采样值计算输出。'][phase]}</div>`)}
    ${panel('真值表',`<table class="data-table"><thead><tr><th>A</th>${name==='NOT'?'':'<th>B</th>'}<th>Q</th></tr></thead><tbody>${(name==='NOT'?[0,1]:[0,1,2,3]).map(i=>{const x=name==='NOT'?i:i>>1,y=i&1;return `<tr class="${x===a&&(y===b||name==='NOT')?'selected':''}"><td>${x}</td>${name==='NOT'?'':`<td>${y}</td>`}<td>${gates[name](x,y)}</td></tr>`;}).join('')}</tbody></table><div class="note mono">${({NOT:'Q = ¬A',AND:'Q = A ∧ B',OR:'Q = A ∨ B',XOR:'Q = A ⊕ B',NAND:'Q = ¬(A ∧ B)',NOR:'Q = ¬(A ∨ B)',XNOR:'Q = ¬(A ⊕ B)'})[name]}</div>`)}
  </div>`;
export const labAdder=(a,b,num,sub,result)=>panel('四位串行进位电路',`
  <div class="lab-controls"><label class="control">A <input id="adder-a" type="number" min="0" max="15" value="${a}"></label><label class="control">B <input id="adder-b" type="number" min="0" max="15" value="${b}"></label>${button(sub?'减法':'加法','adder-mode','outline')}${button('推进一位','propagate','primary','step')}</div>
  <div class="carry-chain">${result.bits.map((s,i)=>`<div class="carry-cell ${i<num?'energized':''}"><span>第 ${i} 位</span><strong>${i<num?s.sum:'·'}</strong><small>${i<num?`${s.a} + ${s.b} + C${s.carryIn} → C${s.carry}`:'等待进位'}</small></div>`).join('')}</div><div class="note mono">结果 ${num===4?result.value:'—'} · 进位 ${num===4?result.carry:'—'} · 溢出 ${num===4?result.overflow:'—'}</div>
`);
export const labRoutes=(a,b,select,outputs)=>`
  <div class="monitor-grid">
    ${panel('多路选择器与译码器',`<div class="lab-controls">${button('A = '+a,'input-a',a?'bit on':'bit')}${button('B = '+b,'input-b',b?'bit on':'bit')}${button('S = '+select,'routing-select',select?'bit on':'bit')}</div>
    <div class="readouts"><div class="readout"><span>MUX / Q</span><strong>${outputs.selected}</strong></div>${outputs.lines.map((value,i)=>`<div class="readout ${value?'active-wire':''}"><span>译码器 / Y${i}</span><strong>${value}</strong></div>`).join('')}</div><div class="note">S 选择多路选择器的输入。A 和 B 决定哪一路译码输出为高电平。</div>`)}
    ${panel('比较器与移位器',`<div class="readouts"><div class="readout"><span>A = B</span><strong>${outputs.equal}</strong></div><div class="readout"><span>A &lt; B</span><strong>${outputs.less}</strong></div><div class="readout"><span>AB &lt;&lt; S</span><strong>${hex(outputs.shifted)}</strong></div></div><div class="note">比较器使用门级等值检测和减法进位。移位器将两个输入位拼成一个字再移位。</div>`)}
  </div>`;
export const labLatch=(d,clock,q)=>panel('上升沿 D 触发器',`<div class="gate-diagram"><div class="signal-inputs">${button('D = '+d,'flip-d',d?'bit on':'bit')}${button('CLK = '+clock,'flip-clock',clock?'bit on':'bit')}</div><div class="signal-wire energized"></div><div class="gate-block">D → Q</div><div class="signal-wire ${q?'energized':''}"></div><div class="signal-out">Q<strong>${q}</strong></div></div><div class="note">CLK 为低电平时，主锁存器接收输入。CLK 上升沿到来时，输出锁存主锁存器的值。</div>`);

export const editor=(kind,source)=>sectionTitle(kind==='loom'?'第 07 层 / 编译器':'第 06 层 / 汇编器',kind==='loom'?'Loom 编辑器':'汇编工作台',kind==='loom'?'输入一段程序，查看编译器怎样把变量、表达式和函数转换成 MWM-16 指令。':'把写给人看的助记符变成 CPU 读取的机器字，并对照两种写法。')+fieldGuide(kind)+`
  <div class="editor-grid">
    ${panel(kind==='loom'?'main.loom':'main.asm',`<div class="source-wrap"><pre id="line-numbers" aria-hidden="true"></pre><textarea id="source" spellcheck="false" aria-label="${kind==='loom'?'Loom 源码':'汇编源码'}" wrap="off">${escape(source)}</textarea></div><div class="toolbar editor-actions">${button(kind==='loom'?'编译并运行':'汇编并运行','build-run','primary','play')}${button(kind==='loom'?'编译':'汇编','build','outline','code')}${button('载入示例','example','outline')}</div><div class="diagnostic" id="diagnostic" role="status"></div>`,'<span class="micro">用户区 / 2000</span>')}
    ${panel('程序输出',consoleBody+`<div class="console-footer"><span><i></i> 虚拟机终端</span>${link('打开追踪','trace','plain','upRight')}</div>`,'<span class="micro">MMIO / FF00</span>','console-panel')}
  </div>
  <section class="panel compiler-panel"><div class="panel-head"><h2>${kind==='loom'?'编译过程':'汇编结果'}</h2><span class="micro">点击地址设置断点</span></div><div id="artifact"></div></section>`;
export const trace=()=>sectionTitle('信号路径 / 从源码到逻辑门','执行追踪','挑一行源码，找到它变成的机器指令，再跟踪 CPU 如何一步步执行。')+fieldGuide('trace')+`
  <div class="trace-steps">${['源码','语法树 AST','汇编','机器码','CPU 状态','门级信号'].map((name,i)=>`<button class="trace-step" data-action="trace-stage" data-value="${i}"><span>0${i+1}</span>${name}</button>`).join('')}</div>
  <div class="trace-actions">${button('追踪斐波那契数列','trace-example','primary','play')}${link('编辑 Loom 源码','loom','outline','code')}${button('在入口断点停下','trace-break','outline','chip')}</div>
  ${toolbar()}
  <div id="trace-stage"></div>`;
export const terminal=()=>sectionTitle('第 08 层 / Monitor OS','终端','在 mwm> 提示符后输入命令。Monitor OS 通过虚拟键盘读取命令，再把结果写到终端。')+fieldGuide('terminal')+`
  ${panel('Monitor OS 终端',`<div class="console-screen full"><pre data-field="terminal"></pre><div data-field="screen"></div></div>
  <form class="terminal-input" id="terminal-form"><label for="command">›</label><input id="command" name="command" autocomplete="off" spellcheck="false" placeholder="输入命令…" aria-label="终端命令"><button class="button primary">发送 ${icon('arrow')}</button></form>
  <div class="game-controls" id="game-controls" hidden>${[['w','↑'],['a','←'],['s','↓'],['d','→'],['q','退出']].map(([key,text])=>`<button class="button outline" data-action="game-key" data-value="${key}">${text}</button>`).join('')}</div>`,'<span class="micro">键盘 / FF01 · TTY / FF00</span>','console-panel')}
  <div class="command-strip">${['help','ls','cat readme.txt','cat note.txt','mem','clear'].map(command=>`<button class="button outline" data-action="command" data-value="${command}">${command}</button>`).join('')}${button('重启 ROM','reset','outline','reset')}</div>`;
export const applications=()=>sectionTitle('第 09 层 / 原生软件','原生应用','运行一个程序，再打开它的汇编源码，对照屏幕上的结果和 CPU 执行的指令。')+fieldGuide('apps')+`
  <div class="app-grid">${apps.map(app=>`<section class="panel app-card"><div class="micro"><span>应用 ${app.number}</span><span>${app.type}</span></div><h2>${app.title}</h2><p>${app.description}</p><div>${button('运行 '+app.title,'app-run','outline','play').replace('data-action="app-run"',`data-action="app-run" data-value="${app.id}"`)}${button('查看源码','app-source','plain','code').replace('data-action="app-source"',`data-action="app-source" data-value="${app.id}"`)}</div></section>`).join('')}</div><div id="app-source"></div>`;
const docsFiles=[['体系结构','ARCHITECTURE'],['指令集手册','ISA'],['汇编与 Loom','LANGUAGES'],['操作系统与应用','OS'],['验收记录','VERIFICATION']];
export const docs=()=>sectionTitle('MWM-16 / 技术手册','技术手册','先跟做一次计算，再查体系结构、指令编码和编程细节。')+`
${panel('动手实验 · 追踪 13 + 7',additionLesson,'<span class="micro">源码 → 指令 → 门级信号</span>','lesson-panel')}
<div class="document-links">${docsFiles.map(([label,file])=>`<a class="button outline" href="https://github.com/reikaa0721/Machine-within-Machine/blob/main/docs/${file}.md" target="_blank" rel="noopener noreferrer">${label}${icon('upRight')}</a>`).join('')}</div>
${panel('指令索引',`<div class="table-scroll"><table class="data-table"><thead><tr><th>操作码</th><th>助记符</th><th>操作数个数</th></tr></thead><tbody>${ISA.map(row=>`<tr><td>${hex(row.code,2)}</td><td>${row.name}</td><td>${row.args}</td></tr>`).join('')}</tbody></table></div>`)}`;
