import {alu,bit,decoder,Register,ripple,mask} from './logic.js';
import {decode,binaryALU,hex,USER,ROM_END,STACK_TOP,STACK_LOW,IO,SCREEN_W,SCREEN_H} from './isa.js';

export class Hardware {
  ram = new Uint16Array(65536);
  rom = new Uint16Array(ROM_END);
  disk = new Uint16Array(256);
  screen = new Uint16Array(SCREEN_W*SCREEN_H);
  queue = [];
  terminal = '';
  diskAddress = 0;
  screenMode = false;
  diskDirty = false;
  constructor(rom,disk) {
    if (rom.length>ROM_END) throw new RangeError('ROM image too large');
    this.rom.set(rom);
    if(disk) this.disk.set(disk.slice(0,256));
  }
  input(string) {
    for (const ch of string.slice(0,4096-this.queue.length)) this.queue.push(ch.charCodeAt(0));
  }
  peek(address,timer=0) {
    if(address<ROM_END) return this.rom[address];
    if(address>=IO.SCREEN&&address<IO.SCREEN+this.screen.length) return this.screen[address-IO.SCREEN];
    switch(address) {
      case IO.KEY: return this.queue[0]??0;
      case IO.READY: return Number(this.queue.length>0);
      case IO.TIMER: return timer&mask;
      case IO.DISK_ADDR: return this.diskAddress;
      case IO.DISK_DATA: return this.disk[this.diskAddress];
      case IO.SCREEN_MODE: return Number(this.screenMode);
      default: return this.ram[address]??0;
    }
  }
  read(address,timer) {
    return address===IO.KEY ? this.queue.shift()??0 : this.peek(address,timer);
  }
  write(address,value) {
    if(address<ROM_END) throw new Error('Write to ROM at '+hex(address));
    if(address>=IO.SCREEN&&address<IO.SCREEN+this.screen.length) {
      this.screen[address-IO.SCREEN]=value;
      return;
    }
    switch(address) {
      case IO.TTY: this.terminal=(this.terminal+String.fromCharCode(value)).slice(-16384); return;
      case IO.CLEAR: this.terminal=''; return;
      case IO.DISK_ADDR: this.diskAddress=value&255; return;
      case IO.DISK_DATA: this.disk[this.diskAddress]=value; this.diskDirty=true; return;
      case IO.SCREEN_CLEAR: this.screen.fill(0); return;
      case IO.SCREEN_MODE: this.screenMode=Boolean(value); return;
      default:
        if(address>=STACK_TOP) throw new Error('Unmapped write at '+hex(address));
        this.ram[address]=value;
    }
  }
  load(words) {
    if(words.length>0x4000) throw new Error('Program exceeds user region');
    this.ram.fill(0,USER,USER+0x4000);
    this.ram.set(words,USER);
  }
}

const stages=['FETCH','DECODE','EXECUTE','WRITEBACK'];
export class CPU {
  words=Array.from({length:12},()=>new Register());
  fast=new Uint16Array(12);
  phase=0;
  cycles=0;
  retired=0;
  halted=false;
  waiting=false;
  fault='';
  trace=[];
  lastALU=null;
  constructor(hardware,mode='gates') {
    this.hw=hardware;
    this.mode=mode;
    this.put(9,STACK_TOP);
  }
  get pc() {return this.get(8);}
  get sp() {return this.get(9);}
  get ir() {return this.get(10);}
  get flags() {return this.get(11);}
  get registers() {return Array.from({length:8},(_,i)=>this.get(i));}
  get(index) {return this.mode==='gates'?this.words[index].read():this.fast[index];}
  put(index,value) {
    if(this.mode==='gates') this.words[index].write(value&mask);
    else this.fast[index]=value;
  }
  setMode(mode) {
    if(this.mode===mode) return;
    for(let i=0;i<12;i++) {
      const value=this.get(i);
      if(mode==='gates') this.words[i].write(value);
      else this.fast[i]=value;
    }
    this.mode=mode;
  }
  read(address,control='MEM-R') {
    const value=this.hw.read(address,this.cycles);
    this.events.push({control,address,value});
    return value;
  }
  write(address,value,control='MEM-W') {
    this.hw.write(address,value);
    this.events.push({control,address,value});
  }
  tick() {
    if(this.halted || (this.waiting&&!this.hw.queue.length)) return null;
    this.waiting=false;
    this.cycles++;
    const stage=stages[this.phase];
    this.events=[];
    let entry;
    try {
      switch(this.phase) {
        case 0:
          this.address=this.pc;
          if(this.address>=STACK_TOP||this.address%2) throw new Error('Invalid instruction address '+hex(this.address));
          this.put(10,this.read(this.address,'FETCH'));
          this.operand=this.read(this.address+1,'FETCH');
          break;
        case 1: {
          const opcode=this.mode==='gates'?decoder(this.ir>>>8,8).indexOf(1):this.ir>>>8;
          this.ins=decode((opcode<<8)|(this.ir&255),this.operand);
          if(!this.ins) throw new Error('Illegal opcode '+hex(this.ir>>>8,2));
          const {name,mode}=this.ins;
          const valid=name==='LD'||name==='ST'||name==='LEA'?mode>=2:mode<2;
          if(!valid) throw new Error('Illegal addressing mode');
          this.events.push({control:'CU',value:this.ins.code});
          break;
        }
        case 2:
          this.pending=[];
          this.nextPC=this.add(this.address,2);
          this.execute(this.ins);
          break;
        case 3:
          for(const [index,value] of this.pending) {
            this.put(index,value);
            this.events.push({control:index===11?'FLAGS':index===9?'SP':'REG',address:index,value});
          }
          this.put(8,this.nextPC);
          this.events.push({control:'PC',value:this.pc});
          this.retired++;
          this.waiting=Boolean(this.waitAfterWriteback);
          this.halted=Boolean(this.haltAfterWriteback);
          this.waitAfterWriteback=false;
          this.haltAfterWriteback=false;
          break;
      }
      this.phase=(this.phase+1)%4;
    } catch(error) {
      this.fault=error.message;
      this.halted=true;
      this.events.push({control:'FAULT',message:this.fault});
    }
    entry={cycle:this.cycles,stage,pc:this.address??this.pc,word:this.ir,operand:this.operand??0,
      events:this.events, regs:this.registers, flags:this.flags, sp:this.sp};
    this.trace.push(entry);
    if(this.trace.length>192) this.trace.shift();
    this.onTick?.(entry);
    return entry;
  }
  step() {
    const before=this.retired;
    do {if(!this.tick()) break;} while(!this.halted && this.retired===before);
  }
  run(limit=1000, breakpoints=new Set()) {
    for(let i=0;i<limit;i++) {
      if(this.halted || (this.waiting&&!this.hw.queue.length)) return 'stop';
      if(this.phase===0&&breakpoints.has(this.pc)) return 'breakpoint';
      this.step();
    }
    return 'budget';
  }
  add(a,b) {
    return this.mode==='gates'?ripple(a,b).value:(a+b)&mask;
  }
  execute({name,a,b,mode,operand}) {
    const reg=this.get(a), value=mode===1?this.get(b):operand;
    const address=mode===3?this.add(this.get(b),operand):operand;
    const put=(index,data)=>this.pending.push([index,data]);
    const push=data=>{
      if(this.sp<=STACK_LOW) throw new Error('Stack overflow');
      const next=this.add(this.sp,mask);
      this.write(next,data,'STACK-W');
      put(9,next);
    };
    const pop=()=>{
      if(this.sp>=STACK_TOP) throw new Error('Stack underflow');
      const data=this.read(this.sp,'STACK-R');
      put(9,this.add(this.sp,1));
      return data;
    };
    const z=bit(this.flags,0),c=bit(this.flags,1),signed=bit(this.flags,2)^bit(this.flags,3);
    if(binaryALU.has(name)||name==='NOT') {
      const signals=[];
      const result=alu(name,reg,value,this.mode,stage=>signals.push(stage));
      this.lastALU={address:this.address,cycle:this.cycles,name,a:reg,b:value,...result,signals,mode:this.mode};
      this.events.push({control:'ALU',value:result.value});
      if(name!=='CMP') put(a,result.value);
      put(11,result.flags);
      return;
    }
    switch(name) {
      case 'NOP': break;
      case 'GETSP': put(a,this.sp); break;
      case 'MOV': put(a,value); break;
      case 'LEA': put(a,address); break;
      case 'LD': put(a,this.read(address)); break;
      case 'ST': this.write(address,reg); break;
      case 'IN': put(a,this.read(value,'IO-R')); break;
      case 'OUT': this.write(value,reg,'IO-W'); break;
      case 'PUSH': push(value); break;
      case 'POP': put(a,pop()); break;
      case 'CALL': push(this.nextPC); this.nextPC=value; break;
      case 'RET': this.nextPC=pop(); break;
      case 'JMP': this.nextPC=value; break;
      case 'JZ': if(z) this.nextPC=value; break;
      case 'JNZ': if(!z) this.nextPC=value; break;
      case 'JL': if(signed) this.nextPC=value; break;
      case 'JGE': if(!signed) this.nextPC=value; break;
      case 'JC': if(c) this.nextPC=value; break;
      case 'JNC': if(!c) this.nextPC=value; break;
      case 'WAIT': this.waitAfterWriteback=true; break;
      case 'HALT': this.haltAfterWriteback=true; break;
      case 'TRAP': throw new Error('Software trap '+hex(value));
      default: throw new Error('Illegal instruction');
    }
  }
}
