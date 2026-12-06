import './style.css';
import * as views from './views.js';
import {nav,icon} from './content.js';
import {Workstation,save} from './controller.js';
import {os} from './os.js';
import {compile} from './compiler.js';
import {assemble} from './assembler.js';
import {apps} from './apps.js';
import {sample,asmSample} from './examples.js';
import {FlipFlop,ripple,mux,decoder,equalWord,alu} from './logic.js';
import {IO,USER,SCREEN_W,SCREEN_H,disassemble,hex} from './isa.js';

const {$, $$}= { $:selector=>document.querySelector(selector), $$:selector=>[...document.querySelectorAll(selector)] };
const {button,panel,escape}=views;
const initialSource={loom:sample,assembly:asmSample};
const sources={...initialSource};
try {for(const key of Object.keys(sources)) sources[key]=JSON.parse(localStorage.getItem('mwm.'+key))??sources[key];} catch { /* Optional persistence. */ }
const artifacts={};
let active='overview',traceStage=0,traceArtifact=null,menuOpen=false,traceOffset=0;
let memoryAddress=USER,memoryFormat='hex';
let circuit='gate',gate='XOR',a=0,b=1,phase=0,adderA=9,adderB=6,subtract=false;
let d=0,clock=0,q=0,flip=new FlipFlop(),select=0;
let snapshot=null;
let terminalInput='', appSelected=null;
const routes={overview:views.overview,logic:views.logic,cpu:views.cpu,memory:views.memory,assembly:()=>views.editor('assembly',sources.assembly),
  loom:()=>views.editor('loom',sources.loom),trace:views.trace,terminal:views.terminal,apps:views.applications,docs:views.docs};

$('#app').innerHTML=views.shell();
const machine=new Workstation(update);
machine.resume();
function navigate() {
  const next=location.hash.slice(1);
  if(next==='workspace') return;
  active=Object.hasOwn(routes,next)?next:'overview';
  $('#workspace').innerHTML=routes[active]();
  $('#breadcrumb').textContent=active==='overview'?'SYSTEM OVERVIEW':nav.flatMap(group=>group.items).find(row=>row[0]===active)[1].toUpperCase();
  for(const anchor of $$('[data-nav]')) {
    if(anchor.dataset.nav===active) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
  closeMenu();
  scrollTo(0,0);
  if(active==='logic') renderLab();
  if(active==='loom'||active==='assembly') {
    lines();
    $('#source').addEventListener('scroll',()=>{$('#line-numbers').scrollTop=$('#source').scrollTop;});
    renderArtifact();
  }
  if(active==='trace') renderTrace();
  if(active==='terminal') $('#command').value=terminalInput;
  if(active==='apps'&&appSelected) showApp(appSelected,false);
  if(active==='memory') {
    $('#memory-address').value=hex(memoryAddress);
    $('#memory-format').value=memoryFormat;
  }
  if($('#speed')) $('#speed').value=String(machine.speed);
  if($('#mode')) $('#mode').value=machine.cpu.mode;
  update();
}
function closeMenu() {
  menuOpen=false;
  document.body.classList.remove('menu-open');
  $('[data-action="menu"]').setAttribute('aria-expanded','false');
}
function runProgram(program,breakAtEntry=false) {
  machine.cpu.setMode('gates');
  if($('#mode')) $('#mode').value='gates';
  machine.load(program,breakAtEntry);
  traceArtifact=program;
  traceOffset=0;
  snapshot=null;
}
function build(kind,run=false) {
  const source=sources[kind];
  try {
    if(source.length>64000) throw new Error('Source exceeds 64,000 characters');
    const image=kind==='loom'?compile(source,os.sys):assemble(source,{origin:USER,symbols:{...IO,...os.sys}});
    if(image.words.length>16384) throw new Error('Image exceeds user RAM');
    artifacts[kind]={...image,kind,source,assembly:image.assembly??source};
    if(run) runProgram(artifacts[kind]);
    if($('#diagnostic')) $('#diagnostic').textContent=image.words.length+' words · entry 0x2000'+(run?' · queued via run user':'');
    renderArtifact();update();
  } catch(error) {
    if($('#diagnostic')) $('#diagnostic').textContent=error.message;
    else if($('#trace-stage')) $('#trace-stage').innerHTML=panel('Build error','<div class="note">'+escape(error.message)+'</div>');
  }
}
function traceProgram(example=false,entry=false) {
  try {
    const source=example?sample:sources.loom;
    const program={...compile(source,os.sys),kind:'loom',source};
    runProgram(program,entry);
    if(entry) traceStage=4;
    renderTrace();
    update();
  } catch(error) {
    $('#trace-stage').innerHTML=panel('Build error','<div class="note">'+escape(error.message)+'</div>');
  }
}
function lines() {
  $('#line-numbers').textContent=$('#source').value.split('\n').map((_,index)=>index+1).join('\n');
}
function table(headers, rows) {
  return '<table class="data-table"><thead><tr>'+headers.map(key=>'<th>'+key+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(({cells,style=''})=>'<tr class="'+style+'">'+cells.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function breakpoint(address) {
  const on=machine.breakpoints.has(address);
  return '<button class="breakpoint '+(on?'armed':'')+'" aria-pressed="'+on+'" data-action="breakpoint" data-value="'+address+'" aria-label="Toggle breakpoint at '+hex(address)+'"><i></i>'+hex(address)+'</button>';
}
function listing(image,offset=0) {
  if(!image?.listing.length) return '<div class="note">No instructions in the image.</div>';
  const page=image.listing.slice(offset,offset+100);
  const controls=image.listing.length>100?`<div class="pagination"><span>${offset+1}–${offset+page.length} / ${image.listing.length}</span>${button('Previous','listing-prev','outline')}${button('Next','listing-next','outline')}</div>`:'';
  return table(['ADDRESS','MACHINE WORDS','INSTRUCTION','SOURCE LINE'],page.map(row=>({
    style:machine.cpu.pc===row.address?'selected':'',
    cells:[breakpoint(row.address),row.words.map(value=>hex(value)).join(' '),escape(row.text),row.sourceLine??row.line??'—']
  })))+controls;
}
function renderArtifact() {
  const holder=$('#artifact');
  if(!holder) return;
  const image=artifacts[active];
  holder.innerHTML=image?`
    <details><summary>Machine listing · ${image.listing.length} instructions</summary><div class="table-scroll" id="editor-listing">${listing(image,traceOffset)}</div></details>
    ${image.ast?`<details><summary>Lexer · ${image.tokens.length-1} tokens</summary><pre class="code-view">${escape(image.tokens.map(t=>t.line+':'+t.col+'  '+t.kind.padEnd(7)+' '+t.raw).join('\n'))}</pre></details>
    <details><summary>AST · ${image.ast.functions.length} functions</summary><pre class="code-view">${escape(JSON.stringify(image.ast,null,2))}</pre></details>
    <details><summary>Emitted assembly</summary><pre class="code-view">${escape(image.assembly)}</pre></details>`:`<details><summary>Symbol table</summary><pre class="code-view">${escape(Object.entries(image.symbols).map(([key,value])=>key.padEnd(22)+hex(value)).join('\n'))}</pre></details>`}
  `:'<div class="note">Build the source to inspect its machine image.</div>';
  if(image) holder.querySelector('details').open=true;
}
function renderTrace() {
  $$('.trace-step').forEach((el,index)=>el.setAttribute('aria-pressed',String(index===traceStage)));
  const target=$('#trace-stage');
  if(!target) return;
  const image=traceArtifact;
  if(traceStage===4) {
    target.innerHTML=panel('CPU state','<div data-field="pipeline" class="pipeline"></div><div data-field="cpuSummary" class="readouts"></div><div data-field="registers" class="registers"></div>')+
      panel('User instruction trace','<div data-field="snapshot"></div><div class="table-scroll" data-field="userTrace"></div>','<span class="micro">SELECT A CYCLE TO INSPECT</span>');
  } else if(traceStage===5) {
    target.innerHTML=panel('Gate signals','<div data-field="userAlu"></div>','<span class="micro">LAST USER ALU OPERATION</span>');
  } else if(!image) {
    target.innerHTML=panel('Trace workspace','<div class="note">Start Trace Fibonacci or compile and run your own program from Loom Editor.</div>');
  } else {
    const code=value=>'<pre class="code-view">'+escape(value)+'</pre>';
    const display=[
      ['Source',code(image.source)],
      ['Abstract syntax tree',image.ast?code(JSON.stringify(image.ast,null,2)):'<div class="note">Assembly source has no Loom AST.</div>'],
      ['Generated assembly',code(image.assembly)],
      ['Machine code','<div class="table-scroll" data-field="traceListing"></div>']
    ][traceStage];
    target.innerHTML=panel(display[0],display[1]);
  }
  update();
}
function renderLab() {
  $$('.tab-strip button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.value===circuit)));
  let view;
  if(circuit==='gate') view=views.labGate(gate,a,b,phase);
  if(circuit==='adder') {
    const bits=[];
    const result=ripple(adderA,adderB,subtract,4,stage=>bits.push(stage));
    view=views.labAdder(adderA,adderB,phase,subtract,{...result,bits});
  }
  if(circuit==='latch') view=views.labLatch(d,clock,q);
  if(circuit==='routing') view=views.labRoutes(a,b,select,{
    selected:mux(a,b,select),lines:decoder((a<<1)|b,2),equal:equalWord(a,b),
    less:ripple(a,b,true).carry^1,shifted:alu('SHL',(a<<1)|b,select).value
  });
  $('#lab-content').innerHTML=view;
}
function readTerminal() {
  const chars=[];
  for(const char of machine.hw.terminal) {
    if(char==='\b') {if(chars.at(-1)!=='\n') chars.pop();}
    else chars.push(char);
  }
  return chars.join('');
}
function screen() {
  if(!machine.hw.screenMode) return '';
  let content='';
  for(let y=0;y<SCREEN_H;y++) for(let x=0;x<SCREEN_W;x++) {
    const value=machine.hw.screen[y*SCREEN_W+x];
    content+='<span class="'+(value===42?'food':value===111?'snake':'')+'">'+(value?escape(String.fromCharCode(value)):'·')+'</span>';
  }
  return '<div class="game-screen" aria-label="Snake character display">'+content+'</div>';
}
const valBox=(name,value)=>'<div class="readout"><span>'+name+'</span><strong>'+value+'</strong></div>';
function alumark(signal) {
  if(!signal) return '<div class="note">Execute an arithmetic or logical instruction to capture the ALU.</div>';
  const {name,address,a,b,value,signals,cycle,mode}=signal;
  const data=signals.slice(-16);
  return '<div class="readouts">'+valBox('PC / CLK',hex(address)+' / '+cycle)+valBox('A / B',hex(a)+' / '+hex(b))+valBox(name,hex(value))+'</div>'+
    (mode==='fast'?'<div class="note">This operation used the optimized path. Select Gate level and execute the instruction again to capture bit signals.</div>':
      '<div class="note">Bit cells from the live datapath. For multiply and divide, the table shows the last ripple pass.</div>'+
      '<div class="table-scroll">'+table(['BIT','A','B','A XOR B','A AND B','CARRY IN','SUM / OUT','CARRY OUT'],data.map(s=>({cells:[s.bit,s.a,s.b,s.p??'—',s.g??'—',s.carryIn??'—',s.sum,s.carry]})))+'</div>');
}
function formatWord(word) {
  if(memoryFormat==='bin') return word.toString(2).padStart(16,'0');
  if(memoryFormat==='dec') return word;
  if(memoryFormat==='char') return word>=32&&word!==127?escape(String.fromCharCode(word)):'·';
  return hex(word);
}
function sourceFor(pc) {
  const image=machine.program;
  const row=image?.listing.find(row=>row.address===pc);
  const line=row?.sourceLine??row?.line;
  return {line,text:line?image.source.split('\n')[line-1]:null};
}
function ioEvents(entries,limit,user=false) {
  const visible=entries.filter(entry=>entry.events.length).slice(-limit).reverse();
  if(!visible.length) return '<div class="note">No clock events yet.</div>';
  const headers=['CYCLE','PHASE','PC','CONTROL','ADDR / DATA'];
  if(user) headers.push('SOURCE');
  return table(headers,visible.map(entry=>{
    const cycle=user?`<button class="breakpoint" data-action="snapshot" data-value="${entry.cycle}" aria-label="Inspect cycle ${entry.cycle}">${entry.cycle}</button>`:entry.cycle;
    const cells=[cycle,entry.stage,hex(entry.pc),entry.events.map(event=>event.control).join(' · '),
      entry.events.map(event=>event.message?escape(event.message):(event.address===undefined?'':hex(event.address)+' : ')+hex(event.value??0)).join(' · ')];
    if(user) cells.push(sourceFor(entry.pc).line??'—');
    return {cells,style:snapshot?.cycle===entry.cycle?'selected':''};
  }));
}
function snapshotView() {
  if(!snapshot) return '<div class="note">Select a recorded clock cycle for its source line and register snapshot.</div>';
  const {line,text}=sourceFor(snapshot.pc);
  const source=line?'LINE '+line+'  '+text.trim():disassemble(snapshot.word,snapshot.operand);
  return '<div class="note mono">CYCLE '+snapshot.cycle+' / '+snapshot.stage+' · '+escape(source)+'</div>'+
    '<div class="registers">'+snapshot.regs.map((value,i)=>valBox('R'+i,hex(value))).join('')+
    valBox('SP',hex(snapshot.sp))+valBox('FLAGS Z C N V',[0,1,2,3].map(i=>(snapshot.flags>>>i)&1).join(' '))+'</div>';
}
function setField(el,value,asText=false) {
  if(el.dataset.last===value) return;
  el.dataset.last=value;
  if(asText) {
    el.textContent=value;
    el.parentElement.scrollTop=el.parentElement.scrollHeight;
  } else {
    const focused=el.contains(document.activeElement)?document.activeElement:null;
    el.innerHTML=value;
    if(focused?.dataset.value) el.querySelector('[data-action="'+focused.dataset.action+'"][data-value="'+focused.dataset.value+'"]')?.focus({preventScroll:true});
  }
}
function update() {
  const {cpu,hw,status}=machine;
  const statusEl=$('#status');
  statusEl.lastElementChild.textContent=status;
  statusEl.dataset.state=status;
  for(const el of $$('[data-field]')) {
    const field=el.dataset.field;
    let value='';
    if(field==='terminal') value=readTerminal();
    if(field==='cycles') value=cpu.cycles.toLocaleString('en-US');
    if(field==='modeLabel') value=cpu.mode==='gates'?'GATE-LEVEL PATH':'OPTIMIZED PATH';
    if(field==='screen') value=screen();
    if(field==='pipeline') value=['FETCH','DECODE','EXECUTE','WRITEBACK'].map((label,i)=>'<div class="'+(cpu.phase===i?'current':'')+'"><small>0'+(i+1)+'</small>'+label+'</div>').join('');
    if(field==='registers') value=cpu.registers.map((word,i)=>valBox('R'+i,hex(word))).join('');
    if(field==='cpuSummary') value=[['PC',hex(cpu.pc)],['IR',hex(cpu.ir)],['SP',hex(cpu.sp)],['FLAGS Z C N V',[0,1,2,3].map(i=>(cpu.flags>>>i)&1).join(' ')],['CYCLES',cpu.cycles],['RETIRED',cpu.retired]].map(row=>valBox(...row)).join('')+
      (cpu.fault?'<div class="fault">'+escape(cpu.fault)+'</div>':'');
    if(field==='bus') value=ioEvents(cpu.trace,14);
    if(field==='userTrace') value=ioEvents(machine.userTrace,24,true);
    if(field==='snapshot') value=snapshotView();
    if(field==='alu'||field==='userAlu') value=alumark(field==='alu'?cpu.lastALU:machine.lastUserALU);
    if(field==='traceListing') value=listing(traceArtifact,traceOffset);
    if(field==='instructions') {
      const start=Math.max(0,(cpu.pc&0xfffe)-4);
      value=table(['ADDRESS','WORDS','DECODED'],Array.from({length:8},(_,i)=>{
        const addr=start+i*2;
        if(addr>65534) return {cells:['—','—','—']};
        const w=hw.peek(addr),arg=hw.peek(addr+1);
        return {style:addr===cpu.pc?'selected':'',cells:[breakpoint(addr),hex(w)+' '+hex(arg),escape(disassemble(w,arg))]};
      }));
    }
    if(field==='memory') {
      const cells=Array.from({length:64},(_,i)=>{
        const addr=memoryAddress+i;
        return '<div class="memory-cell"><small>'+ (addr<=65535?hex(addr):'—')+'</small><strong>'+(addr<=65535?formatWord(hw.peek(addr,cpu.cycles)):'—')+'</strong></div>';
      });
      value='<div class="memory-grid '+memoryFormat+'">'+cells.join('')+'</div>';
    }
    setField(el,value,field==='terminal');
  }
  if($('#game-controls')) $('#game-controls').hidden=!hw.screenMode;
}
function showApp(id,scroll=true) {
  const app=apps.find(value=>value.id===id);
  if(!app) return;
  appSelected=id;
  $('#app-source').innerHTML=panel(app.title+' / '+app.id+'.asm','<pre class="code-view">'+escape(app.source.trim())+'</pre>');
  if(scroll) $('#app-source').scrollIntoView({block:'nearest'});
}
function keyInput(value) {machine.input(value);update();}
function command(value) {keyInput(value+'\n');}
function startApp(id) {
  command('run '+id);
  location.hash='terminal';
}
function moveListing(delta) {
  const image=active==='trace'?traceArtifact:artifacts[active];
  if(!image) return;
  traceOffset=Math.max(0,Math.min(traceOffset+delta,Math.floor((image.listing.length-1)/100)*100));
  if(active==='trace') update(); else $('#editor-listing').innerHTML=listing(image,traceOffset);
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el) return;
  const {action,value}=el.dataset;
  if(action==='menu') {
    menuOpen=!menuOpen;
    document.body.classList.toggle('menu-open',menuOpen);
    el.setAttribute('aria-expanded',String(menuOpen));
  }
  if(action==='reset') {machine.boot();snapshot=null;}
  if(action==='run') machine.resume();
  if(action==='pause') machine.pause();
  if(action==='step'||action==='tick') machine.step(action==='tick');
  if(action==='circuit') {circuit=value;phase=0;renderLab();}
  if(action==='propagate') {phase=Math.min(phase+1,circuit==='gate'?2:4);renderLab();}
  if(action==='input-a') {a^=1;phase=0;renderLab();}
  if(action==='input-b') {b^=1;phase=0;renderLab();}
  if(action==='routing-select') {select^=1;renderLab();}
  if(action==='adder-mode') {subtract=!subtract;phase=0;renderLab();}
  if(action==='flip-clock'||action==='flip-d') {
    if(action==='flip-clock') clock^=1; else d^=1;
    q=flip.update(d,clock);renderLab();
  }
  if(action==='build'||action==='build-run') {traceOffset=0;build(active,action==='build-run');}
  if(action==='example') {$('#source').value=initialSource[active];$('#source').dispatchEvent(new Event('input',{bubbles:true}));}
  if(action==='trace-example'||action==='trace-break') traceProgram(action==='trace-example',action==='trace-break');
  if(action==='trace-stage') {traceStage=Number(value);renderTrace();}
  if(action==='snapshot') snapshot=machine.userTrace.find(entry=>entry.cycle===Number(value))??null;
  if(action==='breakpoint') {
    const address=Number(value);
    if(machine.breakpoints.has(address)) machine.breakpoints.delete(address);else machine.breakpoints.add(address);
    if($('#editor-listing')) $('#editor-listing').innerHTML=listing(artifacts[active],traceOffset);
  }
  if(action==='listing-prev'||action==='listing-next') moveListing(action==='listing-next'?100:-100);
  if(action==='region') {memoryAddress=parseInt(value,16);$('#memory-address').value=value;$('#memory-error').textContent='';}
  if(action==='command') command(value);
  if(action==='game-key') keyInput(value);
  if(action==='app-run') startApp(value);
  if(action==='app-source') showApp(value);
  update();
});
document.addEventListener('submit',event=>{
  if(event.target.id==='terminal-form') {
    event.preventDefault();
    command($('#command').value);
    $('#command').value=terminalInput='';
    $('#command').focus();
  }
  if(event.target.id==='memory-form') {
    event.preventDefault();
    const value=$('#memory-address').value.trim();
    if(!/^(?:0x)?[0-9a-f]{1,4}$/i.test(value)) $('#memory-error').textContent='Enter an address from 0000 to FFFF.';
    else {memoryAddress=parseInt(value,16);$('#memory-address').value=hex(memoryAddress);$('#memory-error').textContent='';update();}
  }
});
document.addEventListener('change',event=>{
  const {id,value}=event.target;
  if(id==='speed') machine.speed=Number(value);
  if(id==='mode') machine.cpu.setMode(value);
  if(id==='memory-format') memoryFormat=value;
  if(id==='gate-select') {gate=value;phase=0;renderLab();}
  if(id==='adder-a'||id==='adder-b') {
    const word=Math.max(0,Math.min(15,Math.floor(Number(value)||0)));
    if(id==='adder-a') adderA=word; else adderB=word;
    phase=0;renderLab();
  }
  update();
});
document.addEventListener('input',event=>{
  if(event.target.id==='source') {sources[active]=event.target.value;save('mwm.'+active,sources[active]);lines();}
  if(event.target.id==='command') terminalInput=event.target.value;
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menuOpen) closeMenu();
  if(event.target.id==='source'&&event.key==='Tab'&&!event.shiftKey) {
    const input=event.target;
    if(input.dataset.tabEscape==='true') {delete input.dataset.tabEscape;return;}
    event.preventDefault();
    input.setRangeText('    ',input.selectionStart,input.selectionEnd,'end');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  if(event.target.id==='source'&&event.key==='Escape') event.target.dataset.tabEscape='true';
  if(active==='terminal'&&machine.hw.screenMode&&event.target.id!=='command') {
    const key={ArrowUp:'w',ArrowLeft:'a',ArrowDown:'s',ArrowRight:'d'}[event.key]??event.key;
    if(['w','a','s','d','q'].includes(key)) {event.preventDefault();keyInput(key);}
  }
});
window.addEventListener('hashchange',navigate);
navigate();
