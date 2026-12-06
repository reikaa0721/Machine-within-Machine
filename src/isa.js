export const ISA = [
  ['NOP',0], ['MOV',2], ['LD',2], ['ST',2], ['ADD',2], ['SUB',2], ['MUL',2],
  ['DIV',2], ['MOD',2], ['AND',2], ['OR',2], ['XOR',2], ['NOT',1], ['SHL',2],
  ['SHR',2], ['CMP',2], ['JMP',1], ['JZ',1], ['JNZ',1], ['JL',1], ['JGE',1],
  ['JC',1], ['JNC',1], ['PUSH',1], ['POP',1], ['CALL',1], ['RET',0],
  ['IN',2], ['OUT',2], ['WAIT',0], ['HALT',0], ['TRAP',1], ['LEA',2], ['GETSP',1]
].map(([name,args],code)=>({name,args,code}));
export const opcodes = Object.fromEntries(ISA.map(op=>[op.name,op]));
export const binaryALU = new Set(['ADD','SUB','MUL','DIV','MOD','AND','OR','XOR','SHL','SHR','CMP']);
export const jumps = new Set(['JMP','JZ','JNZ','JL','JGE','JC','JNC','CALL']);
export const hex = (value,width=4)=>Number(value).toString(16).toUpperCase().padStart(width,'0');
export const USER = 0x2000, ROM_END = USER, STACK_TOP = 0xf000, STACK_LOW = 0xc000;
export const IO = {TTY:0xff00, KEY:0xff01, READY:0xff02, CLEAR:0xff03, TIMER:0xff04,
  DISK_ADDR:0xff20, DISK_DATA:0xff21, SCREEN:0xf400, SCREEN_CLEAR:0xff30, SCREEN_MODE:0xff31};
export const SCREEN_W=20, SCREEN_H=12;
export function decode(word,operand) {
  const op=ISA[word>>>8];
  return op && {...op, a:(word>>>5)&7, b:(word>>>2)&7, mode:word&3, operand};
}
export function disassemble(word,operand) {
  const ins=decode(word,operand);
  if(!ins) return '.WORD 0x'+hex(word);
  const {name,a,b,mode,args}=ins;
  let value=['0x'+hex(operand),'R'+b,'[0x'+hex(operand)+']','[R'+b+'+0x'+hex(operand)+']'][mode];
  if(name==='OUT') return 'OUT '+value+', R'+a;
  if(name==='ST') return 'ST '+value+', R'+a;
  if(args===2) return name+' R'+a+', '+value;
  if(name==='NOT'||name==='POP'||name==='GETSP') return name+' R'+a;
  return args?name+' '+value:name;
}
