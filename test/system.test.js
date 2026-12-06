import test from 'node:test';
import assert from 'node:assert/strict';
import {os} from '../src/os.js';
import {CPU,Hardware} from '../src/machine.js';
import {compile} from '../src/compiler.js';
import {sample} from '../src/examples.js';
import {STACK_TOP,IO} from '../src/isa.js';

function system(mode='fast',disk) {
  const hw=new Hardware(os.rom.words,disk);
  const cpu=new CPU(hw,mode);
  function command(input='') {
    hw.input(input);
    assert.equal(cpu.run(45000),'stop');
    assert.equal(cpu.fault,'');
    assert.equal(cpu.waiting,true);
    return hw.terminal;
  }
  command();
  return {hw,cpu,command};
}
test('ROM shell boots and handles help, ls, cat, echo, clear, write, mem and invalid commands',()=>{
  const {hw,command}=system();
  assert.match(hw.terminal,/ROM boot complete/);
  assert.match(command('help\n'),/run <hello/);
  assert.match(command('ls\n'),/readme.txt  note.txt/);
  assert.match(command('cat readme.txt\n'),/16-bit ROM workstation/);
  assert.match(command('echo text\n'),/echo text\ntext\n/);
  assert.match(command('mem\n'),/Clock cycles \(low word\): \d+/);
  assert.match(command('write persistent\n'),/Saved note.txt/);
  assert.match(command('cat note.txt\n'),/cat note.txt\npersistent\n/);
  assert.match(system('fast',hw.disk).command('cat note.txt\n'),/persistent/);
  assert.equal(command('clear\n'),'mwm> ');
  assert.match(command('false\n'),/Unknown command/);
});
test('ROM loads and executes all six applications through the target ISA',()=>{
  const {command,hw,cpu}=system();
  assert.match(command('run hello\n'),/Hello from MWM-16/);
  assert.match(command('run sort\n'),/3 5 11 17 29 42/);
  assert.match(command('run fib\n'),/0 1 1 2 3 5 8 13 21 34 55 89/);
  for(const [expr,value] of [['9+3',12],['9-3',6],['9*3',27],['9/3',3]]) {
    assert.ok(command('run calc\n'+expr+'\n').includes(expr+'\n'+value+'\n'));
  }
  assert.match(command('run calc\n9/0\n'),/Invalid expression/);
  assert.match(command('run edit\npostcard\ncat note.txt\n'),/cat note.txt\npostcard/);
  command('run snake\n');
  assert.equal(hw.screenMode,true);
  assert.equal(hw.peek(IO.SCREEN+110),'o'.charCodeAt(0));
  command('dddd');
  assert.equal(hw.peek(IO.SCREEN+114),'o'.charCodeAt(0));
  assert.match(command('q'),/Snake ended. Score: 1/);
  assert.equal(hw.screenMode,false);
  assert.equal(cpu.sp,STACK_TOP-1);
});
test('lexing, semantic typing, source mapping and recursive Loom execution',()=>{
  const source=`
fn fact(n: word): word {
  if n <= 1 { return 1; }
  return n * fact(n - 1);
}
fn main() {
  let x: word = 6;
  let ok: bool = x > 2 && !(x == 5);
  if ok {
    let x: str = "factorial=";
    print(x);
  } else { print("unexpected"); }
  print(fact(x));
  putc(10);
  return 0;
}
`;
  const image=compile(source,os.sys);
  assert.ok(image.listing.some(row=>row.sourceLine===9));
  assert.equal(image.ast.functions[1].locals,3);
  const gate=system('gates'),fast=system('fast');
  for(const current of [gate,fast]) {
    current.hw.load(image.words);
    assert.match(current.command('run user\n'),/factorial=720\n/);
    assert.equal(current.cpu.sp,STACK_TOP-1);
  }
  assert.equal(gate.hw.terminal,fast.hw.terminal);
  assert.deepEqual(gate.hw.ram,fast.hw.ram);
  assert.deepEqual(gate.cpu.trace,fast.cpu.trace);
});
test('Loom reports lexical, syntactic and semantic failures with a position',()=>{
  for(const code of ['@','fn main() { let = 2; }','fn main() { print(x); }','fn main() { let x: bool = 2; }','fn main() { if 1 {} }','fn main(a) {}','fn main() { key(3); }','fn main() { let x=1; let x=2; }','fn main() { return 65536; }']) {
    assert.throws(()=>compile(code,os.sys),/Loom \d+:\d+/);
  }
});
test('flagship ROM-to-Loom sample with a breakpoint and gate signal propagation',()=>{
  const {hw,cpu}=system('gates');
  const image=compile(sample,os.sys);
  hw.load(image.words);
  const add=image.listing.find(row=>row.sourceLine===7&&row.text.startsWith('ADD'));
  assert.ok(add);
  hw.input('run user\n');
  assert.equal(cpu.run(10000,new Set([add.address])),'breakpoint');
  cpu.step();
  assert.equal(cpu.lastALU.address,add.address);
  assert.equal(cpu.lastALU.signals.length,16);
  assert.equal(cpu.run(20000),'stop');
  assert.match(hw.terminal,/0 1 1 2 3 5 8 13/);
});
