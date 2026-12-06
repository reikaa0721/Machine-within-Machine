import {assemble} from './assembler.js';
import {USER,IO} from './isa.js';

const typeNames=new Set(['word','bool','str']);
const builtins={print:{args:[null],type:'word'},putc:{args:['word'],type:'word'},
  key:{args:[],type:'word'},clock:{args:[],type:'word'}};
const binary={
  '||':1,'&&':2,'|':3,'^':4,'&':5,'==':6,'!=':6,'<':7,'<=':7,'>':7,'>=':7,
  '<<':8,'>>':8,'+':9,'-':9,'*':10,'/':10,'%':10
};
const arithmetic={'+':'ADD','-':'SUB','*':'MUL','/':'DIV','%':'MOD','&':'AND','|':'OR','^':'XOR','<<':'SHL','>>':'SHR'};
const compare={'==':'JZ','!=':'JNZ','<':'JL','>=':'JGE','<=':'JGE','>':'JL'};
const error=(token,message)=>{throw new SyntaxError('Loom '+token.line+':'+token.col+' '+message);};
const punctuation=new Set('(){},;:=+-*/%<>!&|^~');
const pairs=new Set(['==','!=','<=','>=','&&','||','<<','>>']);

export function tokenize(source) {
  const out=[];
  let i=0,line=1,col=1;
  function advance(raw) {
    for(const ch of raw) {
      if(ch==='\n') {line++;col=1;} else col++;
    }
    i+=raw.length;
  }
  while(i<source.length) {
    const rest=source.slice(i), at={line,col};
    const skip=/^(?:\s+|\/\/[^\n]*)/.exec(rest);
    if(skip) {advance(skip[0]);continue;}
    const literal=/^(?:"(?:[^"\\\n]|\\.)*"|0[xX][\da-fA-F]+|0[bB][01]+|\d+|[a-zA-Z_]\w*)/.exec(rest)?.[0];
    const raw=literal??(pairs.has(rest.slice(0,2))?rest.slice(0,2):punctuation.has(rest[0])?rest[0]:null);
    if(!raw) error(at,'Unexpected character '+rest[0]);
    const kind=raw[0]==='"'?'string':/^\d/.test(raw)?'number':/^\w/.test(raw)?'name':'symbol';
    out.push({...at,raw,kind});
    advance(raw);
    if(out.length>16000) error(at,'Token limit exceeded');
  }
  return [...out,{line,col,raw:'<eof>',kind:'end'}];
}

export function parse(tokens) {
  let i=0;
  const peek=()=>tokens[i];
  const is=raw=>peek().raw===raw;
  const eat=raw=>is(raw)?tokens[i++]:null;
  const expect=raw=>eat(raw)??error(peek(),'Expected '+raw);
  const keywords=new Set(['fn','let','if','else','while','return','true','false']);
  const name=()=>{
    const at=peek();
    if(at.kind!=='name'||keywords.has(at.raw)) error(at,'Expected identifier');
    i++;
    return at;
  };
  const type=()=>{
    const at=name();
    if(!typeNames.has(at.raw)) error(at,'Unknown type '+at.raw);
    return at.raw;
  };
  function argumentsOf(parseItem) {
    const items=[];
    if(!is(')')) do {items.push(parseItem());} while(eat(','));
    expect(')');
    return items;
  }
  function expr(min=1) {
    const at=peek();
    let left;
    if(eat('(')) {left=expr();expect(')');}
    else if(['-','!','~'].includes(at.raw)) {i++;left={kind:'unary',at,op:at.raw,value:expr(11)};}
    else if(at.kind==='number') {
      i++;
      const value=Number(at.raw);
      if(value>65535) error(at,'Numeric literal exceeds one word');
      left={kind:'literal',at,type:'word',value};
    } else if(at.kind==='string') {
      i++;
      try {left={kind:'literal',at,type:'str',value:JSON.parse(at.raw)};}
      catch {error(at,'Invalid string escape');}
      if(left.value.includes('\0')) error(at,'Strings cannot contain NUL');
    } else if(eat('true')||eat('false')) left={kind:'literal',at,type:'bool',value:Number(at.raw==='true')};
    else {
      const id=name();
      left=eat('(')?{kind:'call',at:id,name:id.raw,args:argumentsOf(()=>expr())}:{kind:'name',at:id,name:id.raw};
    }
    while(Object.hasOwn(binary,peek().raw)&&binary[peek().raw]>=min) {
      const op=tokens[i++];
      left={kind:'binary',at:op,op:op.raw,left,right:expr(binary[op.raw]+1)};
    }
    return left;
  }
  function block() {
    expect('{');
    const body=[];
    while(!eat('}')) {
      const at=peek();
      if(eat('let')) {
        const id=name(), declared=eat(':')?type():null;
        expect('=');
        body.push({kind:'let',at:id,name:id.raw,declared,value:expr()});
        expect(';');
      } else if(eat('if')||eat('while')) {
        const condition=expr(), yes=block();
        const no=at.raw==='if'&&eat('else')?block():null;
        body.push({kind:at.raw,at,condition,yes,no});
      } else if(eat('return')) {body.push({kind:'return',at,value:expr()});expect(';');}
      else if(at.kind==='name'&&tokens[i+1]?.raw==='=') {
        i+=2;body.push({kind:'set',at,name:at.raw,value:expr()});expect(';');
      } else {body.push({kind:'expr',at,value:expr()});expect(';');}
    }
    return body;
  }
  const functions=[];
  while(!is('<eof>')) {
    expect('fn');
    const at=name();expect('(');
    const params=argumentsOf(()=>{
      const at=name();
      return {at,name:at.raw,type:eat(':')?type():'word'};
    });
    const returns=eat(':')?type():'word';
    functions.push({kind:'function',at,name:at.raw,params,returns,body:block()});
  }
  return {kind:'program',functions};
}

function analyze(ast) {
  const functions=new Map();
  for(const fn of ast.functions) {
    if(functions.has(fn.name)||Object.hasOwn(builtins,fn.name)) error(fn.at,'Duplicate or reserved function '+fn.name);
    fn.label='FN_'+functions.size;
    functions.set(fn.name,fn);
  }
  const main=functions.get('main');
  if(!main||main.params.length) throw new SyntaxError('Loom 1:1 Expected fn main()');
  function check(at,expected,actual) {
    if(expected&&expected!==actual) error(at,'Expected '+expected+', got '+actual);
  }
  for(const fn of ast.functions) {
    const lookup=(scope,node)=>scope.get(node.name)??error(node.at,'Unknown variable '+node.name);
    let locals=0;
    const root=new Map();
    fn.params.forEach((p,index)=>{
      if(root.has(p.name)) error(p.at,'Duplicate parameter '+p.name);
      p.slot=fn.params.length+1-index;
      root.set(p.name,p);
    });
    function expression(node,scope) {
      const {kind,at,op}=node;
      if(kind==='name') {
        const variable=lookup(scope,node);
        node.type=variable.type;node.slot=variable.slot;
      } else if(kind==='unary') {
        const value=expression(node.value,scope);
        check(at,op==='!'?'bool':'word',value);
        node.type=value;
      } else if(kind==='binary') {
        const left=expression(node.left,scope), right=expression(node.right,scope);
        if(op==='=='||op==='!=') {
          check(at,left,right);
          if(left==='str') error(at,'String comparison is unavailable');
        } else {
          const expected=op==='&&'||op==='||'?'bool':'word';
          check(at,expected,left);check(at,expected,right);
        }
        node.type=Object.hasOwn(arithmetic,op)?'word':'bool';
      } else if(kind==='call') {
        const target=functions.get(node.name);
        const signature=target?{args:target.params.map(p=>p.type),type:target.returns}:Object.hasOwn(builtins,node.name)?builtins[node.name]:null;
        if(!signature) error(at,'Unknown function '+node.name);
        if(signature.args.length!==node.args.length) error(at,'Expected '+signature.args.length+' argument(s)');
        node.args.forEach((arg,index)=>check(arg.at,signature.args[index],expression(arg,scope)));
        node.type=signature.type;
        node.target=target?.label;
      }
      return node.type;
    }
    function statements(body,parent,names=new Set()) {
      const scope=new Map(parent);
      for(const node of body) {
        if(node.kind==='let') {
          if(names.has(node.name)) error(node.at,'Duplicate local '+node.name);
          const type=expression(node.value,scope);
          check(node.at,node.declared,type);
          node.type=type;node.slot=--locals;
          scope.set(node.name,node);names.add(node.name);
        } else if(node.kind==='set') {
          const variable=lookup(scope,node);
          check(node.at,variable.type,expression(node.value,scope));
          node.slot=variable.slot;
        } else if(node.kind==='if'||node.kind==='while') {
          check(node.at,'bool',expression(node.condition,scope));
          statements(node.yes,scope);
          if(node.no) statements(node.no,scope);
        } else {
          const value=expression(node.value,scope);
          if(node.kind==='return') check(node.at,fn.returns,value);
        }
      }
    }
    statements(fn.body,root,new Set(root.keys()));
    fn.locals=-locals;
    if(fn.returns==='str' && !alwaysReturns(fn.body)) error(fn.at,'A str function must return on every path');
  }
}
function alwaysReturns(body) {
  return body.some(node=>node.kind==='return'||(node.kind==='if'&&node.no&&alwaysReturns(node.yes)&&alwaysReturns(node.no)));
}

export function compile(source, symbols) {
  if(source.length>64000) throw new SyntaxError('Loom 1:1 Source exceeds 64,000 characters');
  const tokens=tokenize(source),ast=parse(tokens);
  analyze(ast);
  const lines=[], sourceLines=[], strings=[];
  let sequence=0,cleanup='';
  const label=()=> 'L_'+(++sequence);
  function emit(text,at) {lines.push(text);sourceLines.push(at?.line??null);}
  const mem=slot=>'[R7'+(slot<0?'':'+')+slot+']';
  function expression(node) {
    const {kind,at,op}=node;
    if(kind==='literal') {
      if(node.type==='str') {
        const key=label();
        strings.push([key,node.value]);
        emit('MOV R0, '+key,at);
      } else emit('MOV R0, '+node.value,at);
    }
    if(kind==='name') emit('LD R0, '+mem(node.slot),at);
    if(kind==='unary') {
      expression(node.value);
      if(op==='-') {emit('MOV R1, 0',at);emit('SUB R1, R0',at);emit('MOV R0, R1',at);}
      else emit(op==='!'?'XOR R0, 1':'NOT R0',at);
    }
    if(kind==='call') {
      if(node.name==='print'||node.name==='putc') {
        const arg=node.args[0];expression(arg);
        if(node.name==='putc') emit('OUT TTY, R0',at);
        else emit('CALL '+(arg.type==='str'?'SYS_STR':'SYS_NUM'),at);
        emit('MOV R0, 0',at);
      } else if(node.name==='key') emit('CALL SYS_KEY',at);
      else if(node.name==='clock') emit('IN R0, TIMER',at);
      else {
        for(const arg of node.args) {expression(arg);emit('PUSH R0',at);}
        emit('CALL '+node.target,at);
        for(const arg of node.args) emit('POP R1',arg.at);
      }
    }
    if(kind==='binary') {
      expression(node.left);
      if(op==='&&'||op==='||') {
        const exit=label();
        emit('CMP R0, 0',at);emit((op==='&&'?'JZ ':'JNZ ')+exit,at);
        expression(node.right);emit(exit+':',at);
      } else {
        emit('PUSH R0',at);expression(node.right);emit('POP R1',at);
        if(Object.hasOwn(arithmetic,op)) {emit(arithmetic[op]+' R1, R0',at);emit('MOV R0, R1',at);}
        else {
          const yes=label(),end=label();
          emit(op==='<='||op==='>'?'CMP R0, R1':'CMP R1, R0',at);
          emit(compare[op]+' '+yes,at);emit('MOV R0, 0',at);emit('JMP '+end,at);
          emit(yes+': MOV R0, 1',at);emit(end+':',at);
        }
      }
    }
  }
  function statements(body) {
    for(const node of body) {
      const {kind,at}=node;
      if(kind==='let'||kind==='set') {expression(node.value);emit('ST '+mem(node.slot)+', R0',at);}
      if(kind==='return') {expression(node.value);emit('JMP '+cleanup,at);}
      if(kind==='expr') expression(node.value);
      if(kind==='if'||kind==='while') {
        const start=label(),otherwise=label(),end=label();
        emit(start+':',at);expression(node.condition);emit('CMP R0, 0',at);emit('JZ '+otherwise,at);
        statements(node.yes);
        if(kind==='while') emit('JMP '+start,at);
        if(node.no) emit('JMP '+end,at);
        emit(otherwise+':',at);
        if(node.no) {statements(node.no);emit(end+':',at);}
      }
    }
  }
  emit('JMP '+ast.functions.find(fn=>fn.name==='main').label);
  for(const fn of ast.functions) {
    cleanup=label();
    emit(fn.label+': PUSH R7',fn.at);
    emit('GETSP R7',fn.at);
    for(let i=0;i<fn.locals;i++) emit('PUSH 0',fn.at);
    statements(fn.body);
    emit('MOV R0, 0',fn.at);
    emit(cleanup+':',fn.at);
    for(let i=0;i<fn.locals;i++) emit('POP R1',fn.at);
    emit('POP R7',fn.at);
    emit('RET',fn.at);
  }
  for(const [key,value] of strings) emit(key+': .string '+JSON.stringify(value));
  const assembly=lines.join('\n');
  const image=assemble(assembly,{origin:USER,symbols:{...IO,...symbols}});
  for(const row of image.listing) row.sourceLine=sourceLines[row.line-1];
  return {...image,tokens,ast,assembly};
}
