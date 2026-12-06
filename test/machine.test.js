import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble} from '../src/assembler.js';
import {Hardware,CPU} from '../src/machine.js';
import {IO,USER,STACK_TOP,STACK_LOW} from '../src/isa.js';

function execute(source, mode='gates', input='') {
  const image=assemble(source,{symbols:IO});
  const hw=new Hardware(image.words);
  hw.input(input);
  const cpu=new CPU(hw,mode);
  cpu.run(400);
  return {cpu,hw,image};
}
test('assembler encoding, symbols, data, listings and located errors',()=>{
  const {words,listing,symbols}=assemble('.equ ptr, 0x2000\nstart: MOV R2, -1\nST [R2+2], R1\nJMP start\n.string "π"\n.word ptr');
  assert.deepEqual([...words],[0x0140,65535,0x032b,2,0x1000,0,960,0,8192]);
  assert.equal(symbols.START,0);
  assert.equal(listing[1].text,'ST [R2+0x0002], R1');
  for(const source of ['MOV R8, 1','JMP nope','LD R0, R2','ST [hi], R0','NOP 1','X: NOP\nx: HALT','.word 70000','.word 0\nHALT']) {
    assert.throws(()=>assemble(source),/ASM [12]:/);
  }
});
test('four clock phases, register writeback, fetch and observable ALU wiring',()=>{
  const cpu=new CPU(new Hardware(assemble('MOV R0, 4\nADD R0, 7\nHALT').words));
  assert.equal(cpu.tick().stage,'FETCH');
  assert.equal(cpu.tick().stage,'DECODE');
  assert.equal(cpu.tick().stage,'EXECUTE');
  assert.equal(cpu.registers[0],0);
  assert.equal(cpu.tick().stage,'WRITEBACK');
  assert.equal(cpu.registers[0],4);
  cpu.step();
  assert.equal(cpu.registers[0],11);
  assert.equal(cpu.lastALU.signals.length,16);
  assert.equal(cpu.trace[0].events[0].control,'FETCH');
  cpu.step();
  assert.equal(cpu.retired,3);
});
test('control flow, stack, register addressing, memory and MMIO are equivalent',()=>{
  const code=`
    MOV R7, 0x2000
    LEA R0, [R7+4]
    ST [R7+4], R0
    LD R0, [0x2004]
    PUSH R0
    CALL arithmetic
    POP R2
    CMP R2, 0x2004
    JNZ error
    CMP R1, 21
    JZ keys
  error: TRAP 10
  arithmetic: MOV R1, 4
    SUB R1, 5
    JL negative
    TRAP 11
  negative: CMP R1, 1
    JC unsigned
    TRAP 12
  unsigned: ADD R1, 10
    JNC error
    JGE nonnegative
    TRAP 13
  nonnegative: MUL R1, 7
    DIV R1, 3
    RET
  keys: WAIT
    IN R3, READY
    IN R0, KEY
    OUT TTY, R0
    NOP
    JMP finish
  finish: HALT
  `;
  const slow=execute(code,'gates','X');
  const fast=execute(code,'fast','X');
  assert.deepEqual(slow.cpu.registers,fast.cpu.registers);
  assert.deepEqual(slow.hw.ram,fast.hw.ram);
  assert.equal(slow.cpu.fault,'');
  assert.equal(slow.hw.terminal,'X');
  assert.equal(slow.cpu.sp,STACK_TOP);
  assert.equal(slow.cpu.pc,fast.cpu.pc);
  assert.deepEqual(slow.cpu.trace,fast.cpu.trace);
});
test('boundary errors, illegal words, divide by zero, and safe input suspension',()=>{
  for(const [source,error] of [['POP R0',/underflow/],['ST [0], R0',/ROM/],['.word 0xff00, 0',/Illegal opcode/],['.word 0x0102, 0',/addressing/],['DIV R0, 0',/zero/],['JMP 3',/address/],['TRAP 15',/000F/],['ST [65535], R0',/Unmapped/]]) {
    assert.match(execute(source).cpu.fault,error);
  }
  const hw=new Hardware(assemble('PUSH 1').words);
  const cpu=new CPU(hw);
  cpu.put(9,STACK_LOW);
  cpu.step();
  assert.match(cpu.fault,/overflow/);
  assert.throws(()=>hw.load(new Uint16Array(16385)),/region/);
  const wait=execute('WAIT\nIN R0, KEY\nHALT');
  assert.equal(wait.cpu.waiting,true);
  wait.hw.input('Q');
  wait.cpu.run(8);
  assert.equal(wait.cpu.registers[0],81);
});
test('breakpoints stop before fetch and switching paths preserves live registers',()=>{
  const cpu=new CPU(new Hardware(assemble('MOV R0, 9\nADD R0, 5\nHALT').words),'gates');
  assert.equal(cpu.run(10,new Set([2])),'breakpoint');
  cpu.setMode('fast');
  cpu.step();
  cpu.setMode('gates');
  assert.equal(cpu.registers[0],14);
  assert.equal(cpu.pc,4);
  assert.equal(cpu.hw.peek(USER),0);
});
