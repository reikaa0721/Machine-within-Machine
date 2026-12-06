import {assemble} from './assembler.js';
import {IO,USER} from './isa.js';
import {apps} from './apps.js';

const commands=[
  ['help','help_cmd'],['ls','ls_cmd'],['cat readme.txt','cat_rom'],['cat note.txt','cat_note'],
  ['echo ','echo_cmd',true],['write ','write_cmd',true],['clear','clear_cmd'],['mem','mem_cmd'],
  ['run user','user_cmd'], ...apps.map(app=>['run '+app.id,'app_'+app.id])
];

const kernel=`
boot: MOV R0, banner
  CALL SYS_STR
prompt: MOV R0, ps
  CALL SYS_STR
  MOV R4, 0
  MOV R5, 0x8000
read_line: CALL SYS_KEY
  CMP R0, 10
  JZ dispatch
  CMP R0, 13
  JZ read_line
  CMP R0, 8
  JZ erase
  CMP R0, 32
  JL read_line
  CMP R4, 200
  JZ read_line
  OUT TTY, R0
  ST [R5], R0
  ADD R5, 1
  ADD R4, 1
  JMP read_line
erase: CMP R4, 0
  JZ read_line
  SUB R4, 1
  SUB R5, 1
  OUT TTY, R0
  JMP read_line
dispatch: CALL SYS_NL
  MOV R0, 0
  ST [R5], R0
  CMP R4, 0
  JZ prompt
${commands.map(([name,target,prefix],i)=>`
  MOV R0, cmd_${i}
  MOV R1, 0x8000
  CALL ${prefix?'prefix':'match'}
  CMP R0, 1
  JZ ${target}`).join('\n')}
  MOV R0, unknown
  JMP print_prompt
help_cmd: MOV R0, help_text
  JMP print_prompt
ls_cmd: MOV R0, directory
  JMP print_prompt
cat_rom: MOV R0, readme
  JMP print_prompt
echo_cmd: MOV R0, R1
  CALL SYS_STR
  CALL SYS_NL
  JMP prompt
write_cmd: MOV R0, R1
  CALL SYS_SAVE
  MOV R0, saved
  JMP print_prompt
cat_note: MOV R1, 0
disk_read: OUT DISK_ADDR, R1
  IN R0, DISK_DATA
  CMP R0, 0
  JZ disk_end
  OUT TTY, R0
  ADD R1, 1
  CMP R1, 256
  JNZ disk_read
disk_end: CALL SYS_NL
  JMP prompt
clear_cmd: MOV R0, 0
  OUT CLEAR, R0
  JMP prompt
mem_cmd: MOV R0, mem_text
  CALL SYS_STR
  IN R0, TIMER
  CALL SYS_NUM
  CALL SYS_NL
  JMP prompt
user_cmd: CALL 0x2000
  JMP prompt
${apps.map(app=>`app_${app.id}: MOV R0, image_${app.id}
  MOV R1, length_${app.id}
  JMP load_app`).join('\n')}
load_app: MOV R2, 0x6000
copy: LD R3, [R0]
  ST [R2], R3
  ADD R0, 1
  ADD R2, 1
  SUB R1, 1
  JNZ copy
  CALL 0x6000
  JMP prompt
print_prompt: CALL SYS_STR
  JMP prompt

match: CALL prefix
  CMP R0, 0
  JZ no_match
  LD R2, [R1]
  CMP R2, 0
  JNZ no_match
  RET
prefix: LD R2, [R0]
  CMP R2, 0
  JZ yes_match
  LD R3, [R1]
  CMP R2, R3
  JNZ no_match
  ADD R0, 1
  ADD R1, 1
  JMP prefix
yes_match: MOV R0, 1
  RET
no_match: MOV R0, 0
  RET

SYS_KEY: WAIT
  IN R0, KEY
  RET
SYS_NL: MOV R0, 10
  OUT TTY, R0
  RET
SYS_STR: MOV R1, R0
str_next: LD R0, [R1]
  CMP R0, 0
  JZ str_end
  OUT TTY, R0
  ADD R1, 1
  JMP str_next
str_end: RET
SYS_NUM: MOV R1, 0
num_split: MOV R2, R0
  MOD R2, 10
  ADD R2, 48
  PUSH R2
  ADD R1, 1
  DIV R0, 10
  CMP R0, 0
  JNZ num_split
num_emit: POP R0
  OUT TTY, R0
  SUB R1, 1
  JNZ num_emit
  RET
SYS_SAVE: MOV R1, 0
disk_write: LD R2, [R0]
  OUT DISK_ADDR, R1
  OUT DISK_DATA, R2
  CMP R2, 0
  JZ disk_saved
  ADD R0, 1
  ADD R1, 1
  CMP R1, 255
  JNZ disk_write
  MOV R2, 0
  OUT DISK_ADDR, R1
  OUT DISK_DATA, R2
disk_saved: RET

banner: .string "MWM-16 MONITOR 1.0\\nROM boot complete. Type help to begin.\\n\\n"
ps: .string "mwm> "
unknown: .string "Unknown command. Type help.\\n"
help_text: .string "help  ls  cat <file>  echo <text>  write <text>\\nclear  mem  run <hello|calc|sort|fib|edit|snake|user>\\n"
directory: .string "readme.txt  note.txt\\nhello  calc  sort  fib  edit  snake  user\\n"
readme: .string "MACHINE WITHIN MACHINE\\nMonitor OS / 16-bit ROM workstation.\\n"
saved: .string "Saved note.txt.\\n"
mem_text: .string "ROM 0000-1FFF / RAM 2000-EFFF / I/O F000-FFFF\\nClock cycles (low word): "
${commands.map(([command],i)=>'cmd_'+i+': .string '+JSON.stringify(command)).join('\n')}
`;

const defaultUser=assemble('MOV R0, 10\nOUT TTY, R0\nRET',{origin:USER,symbols:IO});
export function buildOS() {
  const first=assemble(kernel,{symbols:Object.fromEntries(apps.flatMap(app=>[['image_'+app.id,0],['length_'+app.id,0]]).concat(Object.entries(IO)))});
  const sys=Object.fromEntries(Object.entries(first.symbols).filter(([key])=>key.startsWith('SYS_')));
  const images=apps.map(app=>({...app,...assemble(app.source,{origin:0x6000,symbols:{...IO,...sys}})}));
  const data=images.map(app=>{
    const rows=[];
    for(let i=0;i<app.words.length;i+=16) rows.push('.word '+Array.from(app.words.slice(i,i+16)).join(','));
    return ['.equ length_'+app.id+', '+app.words.length,'image_'+app.id+':',...rows].join('\n');
  }).join('\n');
  const rom=assemble(kernel+'\n.org 0x1000\n'+data,{symbols:IO});
  if(rom.words.length>USER) throw new Error('ROM capacity exceeded');
  return {rom,sys,images,defaultUser};
}
export const os=buildOS();
