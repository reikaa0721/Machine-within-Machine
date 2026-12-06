import test from 'node:test';
import assert from 'node:assert/strict';
import {gates,half,full,ripple,mux,decoder,equalWord,Register,Latch,FlipFlop,alu} from '../src/logic.js';

test('complete truth tables, adders, MUX and decoder',()=>{
  for (const [name,expected] of Object.entries({NOT:[1,0],AND:[0,0,0,1],OR:[0,1,1,1],XOR:[0,1,1,0],NAND:[1,1,1,0],NOR:[1,0,0,0],XNOR:[1,0,0,1]})) {
    assert.deepEqual(name==='NOT'?[0,1].map(gates[name]):[0,1,2,3].map(n=>gates[name](n>>1,n&1)),expected);
  }
  for (let a=0;a<2;a++) for (let b=0;b<2;b++) for (let c=0;c<2;c++) {
    assert.equal(half(a,b).sum+2*half(a,b).carry,a+b);
    assert.equal(full(a,b,c).sum+2*full(a,b,c).carry,a+b+c);
    assert.equal(mux(a,b,c),c?b:a);
  }
  for (let i=0;i<16;i++) {
    assert.deepEqual(decoder(i,4),Array.from({length:16},(_,n)=>Number(n===i)));
    for(let j=0;j<16;j++) assert.equal(equalWord(i,j),Number(i===j));
  }
});
test('exhaustive 4-bit addition and subtraction, carry and signed overflow',()=>{
  const signed=n=>(n&8)?n-16:n;
  for (let a=0;a<16;a++) for (let b=0;b<16;b++) for(const sub of [false,true]) {
    const result=ripple(a,b,sub,4);
    const expected=sub?a-b:a+b;
    const s=sub?signed(a)-signed(b):signed(a)+signed(b);
    assert.deepEqual(result,{value:expected&15,carry:Number(sub?expected>=0:expected>15),overflow:Number(s<-8||s>7)});
  }
});
test('transparent latch, rising edge and word storage',()=>{
  const latch=new Latch(), flip=new FlipFlop();
  assert.equal(latch.update(1,0),0);
  assert.equal(latch.update(1,1),1);
  assert.equal(latch.update(0,0),1);
  assert.equal(flip.update(1,0),0);
  assert.equal(flip.update(1,1),1);
  assert.equal(flip.update(0,1),1);
  assert.equal(flip.update(0,0),1);
  assert.equal(flip.update(0,1),0);
  const register=new Register(0x8a39);
  assert.equal(register.read(),0x8a39);
  register.write(0xffff);
  assert.equal(register.read(),0xffff);
  register.write(0);
  assert.equal(register.read(),0);
});
test('gate and fast ALUs agree on edge cases and seeded 16-bit inputs',()=>{
  let seed=12345;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>16;
  const edge=[0,1,15,0x7fff,0x8000,0xfffe,0xffff];
  const cases=edge.flatMap(a=>edge.map(b=>[a,b]));
  for(let n=0;n<1200;n++) cases.push([rand(),rand()]);
  for(const [a,b] of cases) for(const op of ['ADD','SUB','CMP','MUL','DIV','MOD','AND','OR','XOR','NOT','SHL','SHR']) {
    if (!b&&(op==='DIV'||op==='MOD')) continue;
    assert.deepEqual(alu(op,a,b),alu(op,a,b,'fast'),[op,a,b].join(' '));
  }
});
