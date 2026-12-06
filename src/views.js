import {nav,layers,icon} from './content.js';
import {apps} from './apps.js';
import {ISA,hex} from './isa.js';
import {gates} from './logic.js';

export const escape=text=>String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const button=(label,action,style='',glyph='')=>`<button type="button" class="button ${style}" data-action="${action}">${glyph?icon(glyph):''}${label}</button>`;
export const link=(label,view,style='',glyph='')=>`<a class="button ${style}" href="#${view}">${glyph?icon(glyph):''}${label}</a>`;
export const panel=(label,body,side='',className='')=>`<section class="panel ${className}"><header class="panel-head"><h2>${label}</h2>${side}</header>${body}</section>`;
export const sectionTitle=(eyebrow,title,subtitle)=>`<header class="view-title"><div class="eyebrow"><i></i>${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p></header>`;

export const shell=()=>`
  <a class="skip" href="#workspace">Skip to workspace</a>
  <header class="topbar">
    ${button('', 'menu','menu-button','menu').replace('<button ','<button aria-label="Toggle navigation" aria-expanded="false" ')}
    <a class="brand" href="#overview"><span class="brand-icon">${icon('chip')}</span><span>MWM<span class="brand-dot">.</span></span></a>
    <div class="top-path"><span>LAB /</span> <span id="breadcrumb">SYSTEM OVERVIEW</span></div>
    <div class="top-right"><a class="repo" href="https://github.com/reikaa0721/Machine-within-Machine" target="_blank" rel="noopener noreferrer">SOURCE ${icon('upRight')}</a><span class="top-divider"></span><span class="status" id="status" role="status"><i></i><span>BOOTING</span></span></div>
  </header>
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-name"><span class="side-square"></span><div>MWM-16<small>VIRTUAL WORKSTATION</small></div></div>
    <nav aria-label="Workstation">${nav.map(group=>`<div class="nav-group"><h2>${group.label}</h2>${group.items.map(([id,name,glyph])=>`<a href="#${id}" data-nav="${id}">${icon(glyph)}<span>${name}</span><b></b></a>`).join('')}</div>`).join('')}</nav>
    <div class="sidebar-foot"><span class="side-pulse">${icon('trace')}</span><div>LOCAL SESSION<small>BROWSER RUNTIME</small></div></div>
  </aside>
  <main id="workspace" tabindex="-1"></main>
`;

const board=`<div class="board" aria-label="MWM-16 illustrated processor package">
  <div class="board-top"><span>FIG. 01 <b>/</b> PROCESSOR CORE</span><span>MWM–16</span></div>
  <div class="board-cross cross-tl">+</div><div class="board-cross cross-tr">+</div><div class="board-cross cross-bl">+</div><div class="board-cross cross-br">+</div>
  <div class="board-wires" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
  <div class="chip-package">
    ${['t','r','b','l'].map(side=>`<div class="pins pins-${side}">${'<i></i>'.repeat(12)}</div>`).join('')}
    <div class="chip-die"><div class="chip-mark"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div><strong>MWM–16</strong><small>RIPPLE CORE · REV 01</small></div>
    <i class="chip-index"></i>
  </div>
  <div class="board-bottom"><span><i></i> <b data-field="modeLabel">FAST PATH</b></span><span>16-BIT / 64K WORDS</span></div>
</div>`;

const consoleBody=`<div class="console-screen"><pre data-field="terminal"></pre></div>`;
const stat=(key,value,sub)=>`<div class="spec"><span>${key}</span><strong>${value}</strong><small>${sub}</small></div>`;
export const overview=()=>`
  <section class="hero">
    <div class="hero-copy">
      <div class="eyebrow"><i></i> MWM-16 <span class="eyeline"></span> SYSTEM OVERVIEW</div>
      <h1>MACHINE<br>WITHIN<br>MACHINE<span>.</span></h1>
      <div class="hero-cn" lang="zh">机器中的机器</div>
      <p>A working 16-bit computer built from logic gates. Write code, boot the OS, and follow computation down to individual gate signals.</p>
      <div class="hero-actions">${link('Launch terminal','terminal','primary','terminal')}${link('Trace a program','trace','outline','trace')}</div>
    </div>
    ${board}
  </section>
  <div class="specs">${stat('WORD SIZE','16 <em>BIT</em>','MWM-16 ISA')}${stat('ADDRESS SPACE','64K','word-addressed')}${stat('ABSTRACTION','09','connected layers')}${stat('CPU CYCLES','<span data-field="cycles">0</span>','since ROM boot')}</div>
  <div class="overview-grid">
    ${panel('System stack',`<div class="layer-list">${layers.map(([no,title,sub,url])=>`<a class="layer" href="#${url}"><span class="layer-no">${no}</span><strong>${title}</strong><small>${sub}</small>${icon('arrow')}</a>`).join('')}</div>`,'<span class="micro">FROM GATES TO APPS</span>')}
    ${panel('Live terminal',consoleBody+`<div class="console-footer"><span><i></i> MONITOR OS</span>${link('Open terminal','terminal','plain','upRight')}</div>`,'<span class="micro">TTY / FF00</span>','console-panel')}
  </div>`;

const toolbar=()=>`<div class="toolbar">
  ${button('Run','run','primary','play')}${button('Pause','pause','outline','pause')}${button('Instruction','step','outline','step')}${button('Clock tick','tick','outline','clock')}${button('Reset ROM','reset','outline','reset')}
  <label class="control">Clock <select id="speed"><option value="1">Slow</option><option value="12">Medium</option><option value="160">Fast</option><option value="480">Turbo</option></select></label>
  <label class="control">Datapath <select id="mode"><option value="gates">Gate level</option><option value="fast">Optimized</option></select></label>
</div>`;
const registers=()=>`<div class="registers" data-field="registers"></div>`;
const stages=()=>`<div class="pipeline" data-field="pipeline"></div>`;
export const cpu=()=>sectionTitle('LAYER 03 / PROCESSOR','CPU Monitor','Observe the next clock phase, register writeback and address, data and control buses.')+toolbar()+`
  <div class="monitor-grid">${panel('Control unit',stages()+'<div class="readouts" data-field="cpuSummary"></div>','<span class="micro">FOUR CLOCK PHASES</span>')}${panel('Registers',registers(),'<span class="micro">16-BIT WORDS</span>')}</div>
  ${panel('Instruction stream','<div class="table-scroll" data-field="instructions"></div>','<span class="micro">SELECT ADDRESS TO BREAK</span>')}
  ${panel('Bus events','<div class="table-scroll" data-field="bus"></div>','<span class="micro">LIVE CONTROL SIGNALS</span>')}
  ${panel('ALU probe','<div data-field="alu"></div>','<span class="micro">LAST EXECUTED OPERATION</span>')}
`;
export const memory=()=>sectionTitle('LAYER 05 / VIRTUAL HARDWARE','Memory','Inspect live ROM, RAM and memory-mapped device words.')+`
  <div class="region-strip">${[['0000','BOOT ROM'],['2000','USER RAM'],['6000','NATIVE APPS'],['8000','KERNEL RAM'],['EFFE','STACK'],['F400','DISPLAY'],['FF00','DEVICES']].map(([addr,name])=>`<button class="region" data-action="region" data-value="${addr}"><span>${addr}</span>${name}</button>`).join('')}</div>
  ${panel('Memory inspector',`<form id="memory-form" class="toolbar"><label class="control">Hex address <input name="address" id="memory-address" value="2000" maxlength="6" spellcheck="false"></label><button class="button primary">Go to address</button><label class="control">Format <select id="memory-format"><option value="hex">Hexadecimal</option><option value="bin">Binary</option><option value="dec">Decimal</option><option value="char">Character</option></select></label><span id="memory-error" role="status"></span></form><div data-field="memory"></div>`,'<span class="micro">64 WORD WINDOW</span>')}
`;

export const logic=()=>sectionTitle('LAYERS 01–02 / BOOLEAN LOGIC','Logic Lab','Switch inputs and advance propagation through the same primitives used by the CPU.')+`
  <div class="tab-strip" role="group" aria-label="Circuit"><button data-action="circuit" data-value="gate">Logic gates</button><button data-action="circuit" data-value="adder">Ripple adder</button><button data-action="circuit" data-value="latch">D flip-flop</button><button data-action="circuit" data-value="routing">Routing &amp; comparison</button></div>
  <div id="lab-content"></div>`;
export const labGate=(name,a,b,phase)=>`
  <div class="monitor-grid">
    ${panel('Gate bench',`<div class="lab-controls"><label class="control">Primitive<select id="gate-select">${Object.keys(gates).map(g=>`<option ${g===name?'selected':''}>${g}</option>`).join('')}</select></label>${button('Propagate','propagate','primary','step')}</div>
    <div class="gate-diagram"><div class="signal-inputs">${button('A = '+a,'input-a',a?'bit on':'bit')}${name==='NOT'?'':button('B = '+b,'input-b',b?'bit on':'bit')}</div><div class="signal-wire ${phase>=1?'energized':''}"></div><div class="gate-block"><span>${name}</span>${icon('circuit')}</div><div class="signal-wire ${phase>=2?'energized':''}"></div><div class="signal-out">OUT <strong>${phase>=2?gates[name](a,b):'·'}</strong></div></div>
    <div class="note">${['Inputs changed. Advance to sample the wires.','Inputs sampled. Advance to publish the gate output.','Output computed from the sampled inputs.'][phase]}</div>`)}
    ${panel('Truth table',`<table class="data-table"><thead><tr><th>A</th>${name==='NOT'?'':'<th>B</th>'}<th>Q</th></tr></thead><tbody>${(name==='NOT'?[0,1]:[0,1,2,3]).map(i=>{const x=name==='NOT'?i:i>>1,y=i&1;return `<tr class="${x===a&&(y===b||name==='NOT')?'selected':''}"><td>${x}</td>${name==='NOT'?'':`<td>${y}</td>`}<td>${gates[name](x,y)}</td></tr>`;}).join('')}</tbody></table><div class="note mono">${({NOT:'Q = ¬A',AND:'Q = A ∧ B',OR:'Q = A ∨ B',XOR:'Q = A ⊕ B',NAND:'Q = ¬(A ∧ B)',NOR:'Q = ¬(A ∨ B)',XNOR:'Q = ¬(A ⊕ B)'})[name]}</div>`)}
  </div>`;
export const labAdder=(a,b,num,sub,result)=>panel('Four-bit ripple carry',`
  <div class="lab-controls"><label class="control">A <input id="adder-a" type="number" min="0" max="15" value="${a}"></label><label class="control">B <input id="adder-b" type="number" min="0" max="15" value="${b}"></label>${button(sub?'Subtract':'Add','adder-mode','outline')}${button('Propagate bit','propagate','primary','step')}</div>
  <div class="carry-chain">${result.bits.map((s,i)=>`<div class="carry-cell ${i<num?'energized':''}"><span>BIT ${i}</span><strong>${i<num?s.sum:'·'}</strong><small>${i<num?`${s.a} + ${s.b} + C${s.carryIn} → C${s.carry}`:'AWAITING CARRY'}</small></div>`).join('')}</div><div class="note mono">RESULT ${num===4?result.value:'—'} · CARRY ${num===4?result.carry:'—'} · OVERFLOW ${num===4?result.overflow:'—'}</div>
`);
export const labRoutes=(a,b,select,outputs)=>`
  <div class="monitor-grid">
    ${panel('Multiplexer & decoder',`<div class="lab-controls">${button('A = '+a,'input-a',a?'bit on':'bit')}${button('B = '+b,'input-b',b?'bit on':'bit')}${button('S = '+select,'routing-select',select?'bit on':'bit')}</div>
    <div class="readouts"><div class="readout"><span>MUX / Q</span><strong>${outputs.selected}</strong></div>${outputs.lines.map((value,i)=>`<div class="readout ${value?'active-wire':''}"><span>DECODER / Y${i}</span><strong>${value}</strong></div>`).join('')}</div><div class="note">S selects the MUX input. A and B select one decoder output.</div>`)}
    ${panel('Comparator & shifter',`<div class="readouts"><div class="readout"><span>A = B</span><strong>${outputs.equal}</strong></div><div class="readout"><span>A &lt; B</span><strong>${outputs.less}</strong></div><div class="readout"><span>AB &lt;&lt; S</span><strong>${hex(outputs.shifted)}</strong></div></div><div class="note">The comparator uses gate equality and the subtraction carry. The shifter routes the two input bits as one word.</div>`)}
  </div>`;
export const labLatch=(d,clock,q)=>panel('Rising-edge D flip-flop',`<div class="gate-diagram"><div class="signal-inputs">${button('D = '+d,'flip-d',d?'bit on':'bit')}${button('CLK = '+clock,'flip-clock',clock?'bit on':'bit')}</div><div class="signal-wire energized"></div><div class="gate-block">D → Q</div><div class="signal-wire ${q?'energized':''}"></div><div class="signal-out">Q<strong>${q}</strong></div></div><div class="note">The master latch opens with CLK low. The output captures the master on a low-to-high transition.</div>`);

export const editor=(kind,source)=>sectionTitle(kind==='loom'?'LAYER 07 / COMPILER':'LAYER 06 / ASSEMBLER',kind==='loom'?'Loom Editor':'Assembly Workbench',kind==='loom'?'Compile a typed program to native MWM-16 instructions and run it through Monitor OS.':'Assemble symbolic instructions into machine words, then inspect and execute them.')+`
  <div class="editor-grid">
    ${panel(kind==='loom'?'main.loom':'main.asm',`<div class="source-wrap"><pre id="line-numbers" aria-hidden="true"></pre><textarea id="source" spellcheck="false" aria-label="${kind==='loom'?'Loom':'Assembly'} source" wrap="off">${escape(source)}</textarea></div><div class="toolbar editor-actions">${button(kind==='loom'?'Compile & run':'Assemble & run','build-run','primary','play')}${button(kind==='loom'?'Compile':'Compile image','build','outline','code')}${button('Load example','example','outline')}</div><div class="diagnostic" id="diagnostic" role="status"></div>`,'<span class="micro">USER / 2000</span>')}
    ${panel('Program output',consoleBody+`<div class="console-footer"><span><i></i> TARGET TERMINAL</span>${link('Open trace','trace','plain','upRight')}</div>`,'<span class="micro">MMIO / FF00</span>','console-panel')}
  </div>
  <section class="panel compiler-panel"><div class="panel-head"><h2>${kind==='loom'?'Compiler pipeline':'Assembler output'}</h2><span class="micro">CLICK ROW ADDRESS TO BREAK</span></div><div id="artifact"></div></section>`;
export const trace=()=>sectionTitle('SIGNAL PATH / SOURCE TO GATES','Execution Trace','Step a Loom calculation from source and syntax tree to machine words, clock phases and bit-level signals.')+`
  <div class="trace-steps">${['Source','AST','Assembly','Machine code','CPU state','Gate signals'].map((name,i)=>`<button class="trace-step" data-action="trace-stage" data-value="${i}"><span>0${i+1}</span>${name}</button>`).join('')}</div>
  <div class="trace-actions">${button('Trace Fibonacci','trace-example','primary','play')}${link('Edit Loom source','loom','outline','code')}${button('Load at entry breakpoint','trace-break','outline','chip')}</div>
  ${toolbar()}
  <div id="trace-stage"></div>`;
export const terminal=()=>sectionTitle('LAYER 08 / MONITOR OS','Terminal','The ROM monitor reads your keystrokes through the keyboard device and writes its output to the virtual terminal.')+`
  ${panel('Monitor terminal',`<div class="console-screen full"><pre data-field="terminal"></pre><div data-field="screen"></div></div>
  <form class="terminal-input" id="terminal-form"><label for="command">›</label><input id="command" name="command" autocomplete="off" spellcheck="false" placeholder="Enter a command…" aria-label="Terminal command"><button class="button primary">Send ${icon('arrow')}</button></form>
  <div class="game-controls" id="game-controls" hidden>${[['w','↑'],['a','←'],['s','↓'],['d','→'],['q','Quit']].map(([key,text])=>`<button class="button outline" data-action="game-key" data-value="${key}">${text}</button>`).join('')}</div>`,'<span class="micro">KEYBOARD / FF01 · TTY / FF00</span>','console-panel')}
  <div class="command-strip">${['help','ls','cat readme.txt','cat note.txt','mem','clear'].map(command=>`<button class="button outline" data-action="command" data-value="${command}">${command}</button>`).join('')}${button('Reboot ROM','reset','outline','reset')}</div>`;
export const applications=()=>sectionTitle('LAYER 09 / NATIVE SOFTWARE','Native Applications','Six programs assembled into the ROM image. Monitor OS copies them to RAM before calling their entry point.')+`
  <div class="app-grid">${apps.map(app=>`<section class="panel app-card"><div class="micro"><span>APP ${app.number}</span><span>${app.type}</span></div><h2>${app.title}</h2><p>${app.description}</p><div>${button('Run '+app.id,'app-run','outline','play').replace('data-action="app-run"',`data-action="app-run" data-value="${app.id}"`)}${button('View source','app-source','plain','code').replace('data-action="app-source"',`data-action="app-source" data-value="${app.id}"`)}</div></section>`).join('')}</div><div id="app-source"></div>`;
const docsFiles=[['Architecture','ARCHITECTURE'],['ISA reference','ISA'],['Assembly & Loom','LANGUAGES'],['Monitor OS & apps','OS'],['Verification','VERIFICATION']];
export const docs=()=>sectionTitle('MWM-16 / TECHNICAL MANUAL','Reference','Machine architecture, programming guides and reproducible acceptance checks.')+`
<div class="document-links">${docsFiles.map(([label,file])=>`<a class="button outline" href="https://github.com/reikaa0721/Machine-within-Machine/blob/main/docs/${file}.md" target="_blank" rel="noopener noreferrer">${label}${icon('upRight')}</a>`).join('')}</div>
${panel('Run your first program',`<div class="tutorial"><ol><li>Open Terminal. The boot banner comes from ROM. Enter <code>help</code> or <code>run hello</code>.</li><li>Load the example in Loom Editor and press Compile &amp; run.</li><li>Open Execution Trace. Inspect a source-mapped instruction and set an address breakpoint.</li><li>Load at the entry breakpoint, select Gate level, then step the clock.</li><li>Continue to an arithmetic instruction. Gate signals shows the last user ALU operation.</li></ol></div>`)}
${panel('Instruction index',`<div class="table-scroll"><table class="data-table"><thead><tr><th>Opcode</th><th>Mnemonic</th><th>Operands</th></tr></thead><tbody>${ISA.map(row=>`<tr><td>${hex(row.code,2)}</td><td>${row.name}</td><td>${row.args}</td></tr>`).join('')}</tbody></table></div>`)}`;
