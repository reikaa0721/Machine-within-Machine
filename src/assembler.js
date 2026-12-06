import {opcodes,disassemble} from './isa.js';

const symbol=/^[a-z_][\w]*$/i;
const register=/^r([0-7])$/i;
const chunks=/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\[[^\]]*\]|[^,\s]+/g;
export function assemble(source,{origin=0, symbols={}}={}) {
  const table=new Map(Object.entries(symbols).map(([name,value])=>[name.toUpperCase(),value]));
  const records=[], listing=[];
  let address=origin;
  const fail=(line,message)=>{throw new SyntaxError('ASM '+line+': '+message);};
  function define(name,value,line) {
    const key=name.toUpperCase();
    if(!symbol.test(name)||table.has(key)||register.test(name)) fail(line,'Invalid or duplicate symbol '+name);
    table.set(key,value);
  }
  function evaluate(raw,line) {
    const expr=raw.trim().replace(/\s+(?=[^']*$)/g,'');
    if(/^'(?:[^'\\]|\\.)'$/.test(raw)) {
      const token=raw.slice(1,-1);
      const ch=token.startsWith('\\')?({n:'\n',r:'\r',t:'\t','0':'\0'}[token[1]]??token[1]):token;
      return ch.charCodeAt(0);
    }
    const terms=expr.match(/[+-]?[^+-]+/g);
    if(!terms||terms.join('')!==expr) fail(line,'Invalid expression '+raw);
    return terms.reduce((total,term)=>{
      const sign=term.startsWith('-')?-1:1;
      const value=term.replace(/^[+-]/,'');
      if(/^(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+)$/.test(value)) return total+sign*Number(value);
      if(!table.has(value.toUpperCase())) fail(line,'Unknown symbol '+value);
      return total+sign*table.get(value.toUpperCase());
    },0);
  }
  function string(raw,line) {
    try {
      const value=JSON.parse(raw);
      if(typeof value==='string') return value.split('').map(c=>c.charCodeAt(0));
    } catch {}
    fail(line,'Expected a double-quoted string');
  }
  source.split(/\r?\n/).forEach((raw,index)=>{
    const line=index+1;
    let clean=(raw.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|;.*$|[^;"']+/g)??[])
      .filter(part=>!part.startsWith(';')).join('').trim();
    const label=clean.match(/^([\w]+):/);
    if(label) {define(label[1],address,line); clean=clean.slice(label[0].length).trim();}
    if(!clean) return;
    const [head,...rest]=clean.match(chunks)??[];
    const mnemonic=head?.toUpperCase();
    if(mnemonic==='.EQU') {
      if(rest.length!==2) fail(line,'Expected .equ NAME, VALUE');
      define(rest[0],evaluate(rest[1],line),line);
      return;
    }
    const record={line,address,mnemonic,args:rest};
    switch(mnemonic) {
      case '.ORG': {
        if(rest.length!==1) fail(line,'Expected .org ADDRESS');
        const next=evaluate(rest[0],line);
        if(next<address||next>65535) fail(line,'Invalid or overlapping origin');
        address=next; return;
      }
      case '.WORD':
        if(!rest.length) fail(line,'Expected at least one word');
        address+=rest.length; break;
      case '.STRING':
        if(rest.length!==1) fail(line,'Expected one string');
        record.data=[...string(rest[0],line),0];
        address+=record.data.length; break;
      case '.SPACE':
        if(rest.length!==1) fail(line,'Expected .space SIZE');
        record.size=evaluate(rest[0],line);
        if(record.size<0||record.size>65536) fail(line,'Invalid space size');
        address+=record.size; break;
      default: {
        const op=opcodes[mnemonic];
        if(!op) fail(line,'Unknown mnemonic '+head);
        if(rest.length!==op.args) fail(line,'Expected '+op.args+' operand(s)');
        if(address%2) fail(line,'Instructions must start at an even address');
        address+=2;
      }
    }
    if(address>65536) fail(line,'Address space exceeded');
    records.push(record);
  });
  const words=new Uint16Array(address-origin);
  function word(value,line) {
    if(!Number.isInteger(value)||value< -32768||value>65535) fail(line,'Word out of range');
    return value&65535;
  }
  function reg(raw,line) {
    const result=register.exec(raw);
    if(!result) fail(line,'Expected register, got '+raw);
    return Number(result[1]);
  }
  function operand(raw,line) {
    const match=register.exec(raw);
    if(match) return [1,Number(match[1]),0];
    if(raw.startsWith('[')&&raw.endsWith(']')) {
      const inner=raw.slice(1,-1).trim();
      const indexed=/^r([0-7])\b(.*)$/i.exec(inner);
      return indexed?[3,Number(indexed[1]),indexed[2].trim()?evaluate(indexed[2],line):0]:[2,0,evaluate(inner,line)];
    }
    return [0,0,evaluate(raw,line)];
  }
  for(const {line,address,mnemonic,args,data} of records) {
    const offset=address-origin;
    if(mnemonic==='.WORD') words.set(args.map(arg=>word(evaluate(arg,line),line)),offset);
    else if(mnemonic==='.STRING') words.set(data,offset);
    else if(mnemonic!=='.SPACE') {
      const op=opcodes[mnemonic];
      let a=0,b=0,mode=0,value=0;
      if(['ST','OUT'].includes(mnemonic)) {
        a=reg(args[1],line);
        [mode,b,value]=operand(args[0],line);
      } else if(op.args===2) {
        a=reg(args[0],line);
        [mode,b,value]=operand(args[1],line);
      } else if(['POP','NOT','GETSP'].includes(mnemonic)) a=reg(args[0],line);
      else if(op.args===1) [mode,b,value]=operand(args[0],line);
      if((['ST','LD','LEA'].includes(mnemonic))!==(mode>=2)) fail(line,'Invalid addressing mode');
      const head=(op.code<<8)|(a<<5)|(b<<2)|mode;
      words[offset]=head;
      words[offset+1]=word(value,line);
      listing.push({address,line,words:[head,words[offset+1]],text:disassemble(head,words[offset+1])});
    }
  }
  return {words,listing,symbols:Object.fromEntries(table),origin};
}
