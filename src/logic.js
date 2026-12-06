export const gates = {
  NOT: a => a ^ 1,
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  NAND: (a, b) => (a & b) ^ 1,
  NOR: (a, b) => (a | b) ^ 1,
  XNOR: (a, b) => (a ^ b) ^ 1
};
const {NOT, AND, OR, XOR, NOR, XNOR} = gates;
export const bit = (word, index) => (word >>> index) & 1;
export const mask = 0xffff;
export const half = (a, b) => ({sum: XOR(a,b), carry: AND(a,b)});
export function full(a, b, carryIn) {
  const p = half(a,b);
  const q = half(p.sum,carryIn);
  return {sum:q.sum, carry:OR(p.carry,q.carry), p:p.sum, g:p.carry, carryIn, a, b};
}
export const mux = (a,b,select) => OR(AND(a,NOT(select)),AND(b,select));
export function decoder(input, width) {
  let lines = [1];
  for (let i=width-1; i>=0; i--) {
    const value = bit(input,i);
    lines = lines.flatMap(line => [AND(line,NOT(value)), AND(line,value)]);
  }
  return lines;
}
export const equalWord = (a,b) => {
  let same = 1;
  for (let i=0;i<16;i++) same = AND(same,XNOR(bit(a,i),bit(b,i)));
  return same;
};
export class Latch {
  value = 0;
  update(d, enable) { this.value = mux(this.value,d,enable); return this.value; }
}
export class FlipFlop {
  master = new Latch();
  slave = new Latch();
  update(d,clock) {
    this.master.update(d,NOT(clock));
    return this.slave.update(this.master.value,clock);
  }
}
export class Register {
  constructor(value=0) { this.cells = Array.from({length:16},()=>new FlipFlop()); this.write(value); }
  read() { return this.cells.reduce((word,cell,i)=>word | (cell.slave.value << i),0); }
  write(value) {
    this.cells.forEach((cell,i)=>{
      cell.update(bit(value,i),0);
      cell.update(bit(value,i),1);
    });
  }
}
export function ripple(a,b,subtract=false,width=16,probe) {
  let carry=Number(subtract), value=0, overflow=0;
  for (let i=0;i<width;i++) {
    const stage=full(bit(a,i),XOR(bit(b,i),Number(subtract)),carry);
    overflow=XOR(carry,stage.carry);
    carry=stage.carry;
    value |= stage.sum << i;
    probe?.({...stage, bit:i, op:subtract?'SUB':'ADD'});
  }
  return {value,carry,overflow};
}
function product(a,b,probe) {
  let low=0, high=0;
  for (let i=0;i<16;i++) {
    if (!bit(b,i)) continue;
    const next=ripple(low,(a<<i)&mask,false,16,probe);
    low=next.value;
    high=ripple(high,i===0?0:a>>>(16-i)).value;
    high=ripple(high,next.carry).value;
  }
  return {value:low,carry:Number(Boolean(high)),overflow:0};
}
function quotient(a,b,probe) {
  let rest=0, value=0;
  for (let i=15;i>=0;i--) {
    const high=bit(rest,15);
    rest=OR(rest<<1,bit(a,i))&mask;
    const trial=ripple(rest,b,true,16,probe);
    if (OR(high,trial.carry)) {
      rest=trial.value;
      value |= 1<<i;
    }
  }
  return {value,rest,carry:0,overflow:0};
}
export function alu(op,a,b,mode='gates',probe) {
  let value=0,carry=0,overflow=0;
  if ((op==='DIV'||op==='MOD') && b===0) throw new Error('Division by zero');
  if (mode==='gates') {
    if (op==='ADD'||op==='SUB'||op==='CMP') ({value,carry,overflow}=ripple(a,b,op!=='ADD',16,probe));
    else if (op==='MUL') ({value,carry,overflow}=product(a,b,probe));
    else if (op==='DIV'||op==='MOD') {
      const result=quotient(a,b,probe);
      value=op==='DIV'?result.value:result.rest;
    } else {
      const logic=gates[op];
      const shift=b&15;
      carry=shift && (op==='SHL'||op==='SHR') ? bit(a,op==='SHL'?16-shift:shift-1) : 0;
      for (let i=0;i<16;i++) {
        const x=bit(a,i),y=bit(b,i);
        const source=op==='SHL'?i-shift:i+shift;
        const out=logic?logic(x,y):AND(Number(source>=0&&source<16),bit(a,source));
        value |= out<<i;
        probe?.({op,bit:i,a:x,b:y,sum:out,carry,source:logic?null:source});
      }
    }
  } else {
    const shift=b&15;
    switch (op) {
      case 'ADD': value=(a+b)&mask; carry=Number(a+b>mask); overflow=bit(~(a^b)&(a^value),15); break;
      case 'CMP':
      case 'SUB': value=(a-b)&mask; carry=Number(a>=b); overflow=bit((a^b)&(a^value),15); break;
      case 'MUL': value=(a*b)&mask; carry=Number(a*b>mask); break;
      case 'DIV': value=Math.floor(a/b); break;
      case 'MOD': value=a%b; break;
      case 'AND': value=a&b; break;
      case 'OR': value=a|b; break;
      case 'XOR': value=a^b; break;
      case 'NOT': value=~a&mask; break;
      case 'SHL': value=(a<<shift)&mask; carry=shift?bit(a,16-shift):0; break;
      case 'SHR': value=a>>>shift; carry=shift?bit(a,shift-1):0; break;
      default: throw new Error('Unknown ALU operation');
    }
  }
  const zero=mode==='gates'?equalWord(value,0):Number(value===0);
  return {value,flags:OR(OR(zero,carry<<1),OR(bit(value,15)<<2,overflow<<3))};
}
