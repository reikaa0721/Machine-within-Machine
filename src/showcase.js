import {compile} from './compiler.js';
import {CPU,Hardware} from './machine.js';
import {os} from './os.js';
import {disassemble,hex} from './isa.js';
import {icon} from './content.js';

const steps=[
  ['源码','把算式写成 Loom 程序，编译器生成 MWM-16 机器指令。'],
  ['取指','CPU 从内存读取这条指令，控制单元识别出 ADD。'],
  ['逐位相加','从右侧第 0 位计算。若这一位产生进位，左边一位会把它也加进去。'],
  ['寄存器写回','执行阶段算出答案，下一拍才将它写回寄存器 R1。'],
  ['终端输出','程序调用 ROM 的数字输出例程，终端收到字符并显示结果。']
];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const wordFormat=new Intl.NumberFormat('zh-CN');
const wordNumber=value=>value!==''&&Number.isInteger(Number(value))&&Number(value)>=0&&Number(value)<=65535;

export const calculationForm=`
  <form id="calculation-form" class="calculation-form" aria-label="16 位加法演示">
    <div class="calculation-operands">
      <label><span>第一个数</span><input name="left" aria-label="第一个数" type="number" min="0" max="65535" step="1" value="13" inputmode="numeric" required></label>
      <b aria-hidden="true">+</b>
      <label><span>第二个数</span><input name="right" aria-label="第二个数" type="number" min="0" max="65535" step="1" value="7" inputmode="numeric" required></label>
      <button class="button primary calculation-run" type="submit">${icon('play')}运行计算</button>
    </div>
  </form>`;

export const calculationReadout=`
  <div class="calculation-out">
    <span class="out-label">终端结果</span><strong data-demo-output>—</strong>
    <span data-demo-brief>等待执行</span>
  </div>
`;

export const calculationTrace=`
  <section class="calculation-trace" aria-labelledby="calculation-heading">
    <header class="calculation-head">
      <div><h2 id="calculation-heading">看一条指令跑完整台机器</h2><p>输入 0 至 65,535，计算完成后点任意一位查看进位。</p></div>
      <div class="calculation-tools">
        <button type="button" class="button outline" data-demo-replay>${icon('reset')}慢速重播</button>
        <button type="button" class="button outline" data-demo-debug disabled>带到调试器 ${icon('upRight')}</button>
      </div>
    </header>
    <ol class="calculation-steps" role="list">${steps.map(([name],i)=>`<li data-demo-stage="${i}"><div><span>0${i+1}</span><b>${name}</b></div><code data-demo-step-value>—</code>${i===1?'<small data-demo-encoding></small>':''}</li>`).join('')}</ol>
    <div class="calculation-register">
      <div class="demo-register-info"><h3>16 位加法器</h3><span>高位 ← 进位 ← 低位</span></div>
      <div class="demo-bits" role="group" aria-label="逐位查看加法信号">${Array.from({length:16},(_,i)=>`<button type="button" class="demo-bit" data-demo-bit="${15-i}" aria-label="第 ${15-i} 位" aria-pressed="false" disabled><small>${15-i}</small><strong>·</strong><i aria-hidden="true"></i></button>`).join('')}</div>
      <div class="demo-explanation"><span data-demo-detail>运行后查看位级读数。</span><code data-demo-probe>—</code></div>
    </div>
    <p class="demo-status" data-demo-status role="status" aria-live="polite"></p>
  </section>
`;

function buildImage(left,right) {
  const source=`fn main() {
    let total = ${left} + ${right};
    print(total);
    putc(10);
    return 0;
}`;
  const image={...compile(source,os.sys),kind:'loom',source};
  const row=image.listing.find(entry=>entry.sourceLine===2&&entry.text.startsWith('ADD '));
  if(!row) throw new Error('未找到加法指令');
  return {image,address:row.address};
}

export class CalculationShowcase {
  constructor(openDebugger) {
    this.openDebugger=openDebugger;
    this.values=['13','7'];
    this.version=0;
  }

  attach(root) {
    this.root=root;
    const find=selector=>root.querySelector(selector);
    this.form=find('#calculation-form');
    this.board=find('mwm-board');
    this.stages=[...root.querySelectorAll('[data-demo-stage]')];
    this.bits=[...root.querySelectorAll('[data-demo-bit]')];
    this.output=find('[data-demo-output]');
    this.brief=find('[data-demo-brief]');
    this.cycle=find('[data-demo-cycle]');
    this.detail=find('[data-demo-detail]');
    this.probe=find('[data-demo-probe]');
    this.status=find('[data-demo-status]');
    this.debug=find('[data-demo-debug]');
    this.encoding=find('[data-demo-encoding]');
    [this.form.elements.left.value,this.form.elements.right.value]=this.values;
    this.form.addEventListener('submit',event=>{
      event.preventDefault();
      this.run();
    });
    find('[data-demo-replay]').addEventListener('click',()=>this.run(true));
    this.debug.addEventListener('click',()=>{
      if(this.record?.finished) this.openDebugger(this.record.image);
    });
    this.bits.forEach(button=>button.addEventListener('click',()=>{
      this.record.selected=Number(button.dataset.demoBit);
      this.paint();
    }));
    if(this.record?.finished) this.paint();
    else this.run();
  }

  detach() {
    this.version++;
    this.root=null;
  }

  async run(slow=false) {
    if(!this.form.reportValidity()) return;
    const values=[this.form.elements.left.value,this.form.elements.right.value];
    if(!values.every(wordNumber)) {
      this.status.textContent='请输入两个 0 到 65,535 之间的整数。';
      return;
    }
    const version=++this.version;
    const stillHere=()=>version===this.version&&Boolean(this.root);
    this.values=values;
    const [left,right]=values.map(Number);
    const record=this.record={stage:0,values:[`${left} + ${right}`,'—','—','—','—'],revealed:0,selected:0,cycle:0};
    this.paint();
    const pause=ms=>delay(motion.matches?0:ms*(slow?3:1));

    try {
      const {image,address}=buildImage(left,right);
      record.image=image;
      const hardware=new Hardware(os.rom.words);
      hardware.load(image.words);
      hardware.input('run user\n');
      const cpu=new CPU(hardware,'fast');
      const breakpoints=new Set([address]);
      let state;
      do {
        await delay(0);
        if(!stillHere()) return;
        state=cpu.run(360,breakpoints);
      } while(state==='budget' && cpu.retired<4000);
      if(state!=='breakpoint') throw new Error(cpu.fault||'未到达加法指令');
      cpu.setMode('gates');
      await pause(190);
      if(!stillHere()) return;

      const fetch=cpu.tick();
      cpu.tick();
      record.stage=1;
      record.cycle=cpu.cycles;
      record.values[1]=disassemble(fetch.word,fetch.operand);
      record.words=hex(fetch.word)+' '+hex(fetch.operand);
      this.paint();
      await pause(270);
      if(!stillHere()) return;

      cpu.tick();
      record.stage=2;
      record.cycle=cpu.cycles;
      record.signal=cpu.lastALU;
      if(record.signal?.signals.length!==16) throw new Error('未采集到 16 位加法信号');
      record.values[2]='传播进位';
      if(!motion.matches) {
        for(const signal of record.signal.signals) {
          if(!stillHere()) return;
          record.selected=signal.bit;
          record.revealed=signal.bit+1;
          this.paint();
          await pause(42);
        }
      }
      if(!stillHere()) return;
      record.revealed=16;
      record.selected=0;
      record.values[2]=hex(record.signal.value);
      const previous=cpu.registers[1];
      cpu.tick();
      record.stage=3;
      record.cycle=cpu.cycles;
      record.register=cpu.registers[1];
      record.values[3]='R1 = '+hex(record.register);
      record.before=previous;
      this.paint();
      await pause(260);
      if(!stillHere()) return;

      const offset=hardware.terminal.length;
      do {
        await delay(0);
        if(!stillHere()) return;
        state=cpu.run(360);
      } while(state==='budget' && cpu.retired<5000);
      if(state!=='stop'||cpu.fault||!cpu.waiting) throw new Error(cpu.fault||'终端未收到计算结果');
      const output=hardware.terminal.slice(offset).split('\n')[0];
      if(!/^\d+$/.test(output)) throw new Error('终端返回了无法识别的数据');
      record.stage=4;
      record.finished=true;
      record.cycle=cpu.cycles;
      record.values[4]=output;
      record.output=output;
      this.paint();
    } catch(error) {
      if(!stillHere()) return;
      record.error=error.message;
      this.paint();
    }
  }

  paint() {
    const {stage,values,cycle,signal,revealed,selected,register,before,output,finished,words,error}=this.record;
    if(!this.root) return;
    this.stages.forEach((item,i)=>{
      item.dataset.state=i===stage?'current':i<stage?'complete':'pending';
      item.querySelector('[data-demo-step-value]').textContent=values[i];
    });
    this.root.dataset.calculationState=error?'failed':finished?'complete':'running';
    this.board.dataset.demoStage=String(stage);
    this.board.dataset.demoCycles=String(cycle);
    this.cycle.textContent=wordFormat.format(cycle);
    this.output.textContent=finished?wordFormat.format(Number(output)):'—';
    this.encoding.textContent=words??'';
    this.brief.textContent=error?'演算中断':finished?'ROM 终端已收到':['正在编译','正在取指','正在逐位相加','正在写回','正在输出'][stage];
    this.detail.textContent=finished?'下方细线亮起，表示这一位向左传出进位。':steps[stage][1];
    this.debug.disabled=!finished;
    this.bits.forEach(button=>{
      const index=Number(button.dataset.demoBit);
      const bit=index<revealed?signal?.signals[index]:null;
      button.disabled=!bit;
      button.dataset.carry=bit?.carry??0;
      button.dataset.value=bit?.sum??'';
      button.setAttribute('aria-pressed',String(Boolean(bit)&&index===selected));
      button.setAttribute('aria-label',bit?`第 ${index} 位，结果 ${bit.sum}，进位 ${bit.carry}`:`第 ${index} 位`);
      button.querySelector('strong').textContent=bit?.sum??'·';
    });
    const current=signal?.signals[selected];
    if(finished||stage===2) {
      if(current) {
        this.probe.textContent=`位 ${selected} · ${current.a} + ${current.b} + ${current.carryIn} → 和 ${current.sum} / 进位 ${current.carry}`;
        this.board.dataset.demoCarry=String(current.carry);
      }
    } else {
      this.probe.textContent=stage===3?`R1 · ${hex(before)} → ${hex(register)}`:words??'—';
      this.board.dataset.demoCarry='0';
    }
    if(finished) {
      const carry=signal.signals.at(-1).carry;
      const message=carry?`终端输出 ${output}。最高位有进位，结果保留低 16 位。`:`终端输出 ${output}，运行共 ${wordFormat.format(cycle)} 个时钟周期。`;
      if(this.status.textContent!==message) this.status.textContent=message;
    } else {
      this.status.textContent=error??'';
    }
  }
}
