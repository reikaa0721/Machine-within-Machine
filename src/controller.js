import {CPU,Hardware} from './machine.js';
import {os} from './os.js';
import {USER} from './isa.js';

function restore(key,fallback) {
  try {return JSON.parse(localStorage.getItem(key))??fallback;}
  catch {return fallback;}
}
export function save(key,value) {
  try {localStorage.setItem(key,JSON.stringify(value));} catch { /* Storage may be disabled. */ }
}
export class Workstation {
  running=false;
  message='';
  speed=160;
  budget=0;
  breakpoints=new Set();
  userTrace=[];
  entryBreakpoint=false;
  program=null;
  constructor(render) {
    this.render=render;
    this.reset();
    requestAnimationFrame(this.frame);
  }
  reset() {
    const saved=this.hw?.disk??restore('mwm.disk',[]);
    const disk=Array.isArray(saved)||saved instanceof Uint16Array?saved:[];
    const mode=this.cpu?.mode??'fast';
    this.hw=new Hardware(os.rom.words,disk);
    this.hw.load(this.program?.words??os.defaultUser.words);
    this.cpu=new CPU(this.hw,mode);
    this.userTrace=[];
    this.entryBreakpoint=false;
    this.lastUserALU=null;
    this.running=false;
    this.message='';
    this.cpu.onTick=entry=>{
      if(entry.pc>=USER&&entry.pc<USER+(this.program?.words.length??0)) {
        this.userTrace.push(entry);
        if(this.userTrace.length>320) this.userTrace.shift();
        if(this.cpu.lastALU?.cycle===entry.cycle) this.lastUserALU=this.cpu.lastALU;
      }
    };
  }
  boot() {
    this.reset();
    this.resume();
  }
  load(program,breakAtEntry=false) {
    if(program.words.length>0x4000) throw new Error('Program exceeds 16,384 words');
    this.program=program;
    this.reset();
    this.entryBreakpoint=breakAtEntry;
    this.hw.input('run user\n');
    this.resume();
  }
  input(text) {
    this.hw.input(text);
    if(!this.cpu.halted) this.resume();
  }
  resume() {
    this.skip=this.message==='Breakpoint'?this.cpu.pc:null;
    this.running=true;
    this.budget=500000;
    this.message='';
  }
  pause() {this.running=false;this.message='Paused';}
  step(clock=false) {
    this.running=false;
    this.message='';
    if(clock) this.cpu.tick(); else this.cpu.step();
    this.persist();
  }
  persist() {
    if(this.hw.diskDirty) {
      this.hw.diskDirty=false;
      save('mwm.disk',Array.from(this.hw.disk));
    }
  }
  frame=(now)=>{
    requestAnimationFrame(this.frame);
    if(!this.running) return;
    const start=performance.now();
    const batch=Math.max(1,Math.floor(this.speed*Math.min(32,now-(this.previous??now-16))/16));
    this.previous=now;
    for(let i=0;i<batch;i++) {
      if(this.cpu.halted || (this.cpu.waiting&&!this.hw.queue.length)) {this.running=false;break;}
      const entry=this.entryBreakpoint&&this.cpu.pc===USER;
      if(this.cpu.phase===0&&(entry||this.breakpoints.has(this.cpu.pc))&&this.skip!==this.cpu.pc) {
        if(entry) this.entryBreakpoint=false;
        this.message='Breakpoint';this.running=false;break;
      }
      this.skip=null;
      this.cpu.step();
      if(--this.budget===0) {this.message='Execution limit';this.running=false;break;}
      if(i%8===0&&performance.now()-start>4) break;
    }
    this.persist();
    if(!this.running||now-(this.lastPaint??0)>45) {
      this.lastPaint=now;
      this.render();
    }
  };
  get status() {
    if(this.cpu.fault) return 'FAULT';
    if(this.message) return this.message.toUpperCase();
    if(this.cpu.halted) return 'HALTED';
    if(this.running) return 'RUNNING';
    if(this.cpu.waiting) return 'READY';
    return 'PAUSED';
  }
}
