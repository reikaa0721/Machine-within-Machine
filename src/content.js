export const nav=[
  {label:'工作台',items:[['overview','系统总览','grid'],['logic','逻辑实验室','circuit'],['cpu','CPU 监视器','chip'],['memory','内存','memory']]},
  {label:'开发',items:[['assembly','汇编工作台','code'],['loom','Loom 编辑器','file'],['trace','执行追踪','trace']]},
  {label:'系统',items:[['terminal','终端','terminal'],['apps','原生应用','apps'],['docs','技术手册','book']]}
];

export const layers=[
  ['01','逻辑门','布尔逻辑元件','logic'],
  ['02','数字电路','加法器、锁存器与 ALU','logic'],
  ['03','处理器','寄存器与控制单元','cpu'],
  ['04','指令集','MWM-16 机器码','docs'],
  ['05','虚拟硬件','内存与设备','memory'],
  ['06','汇编器','从符号生成机器字','assembly'],
  ['07','Loom 编译器','从源码生成目标代码','loom'],
  ['08','Monitor OS','ROM 内核与命令行','terminal'],
  ['09','应用程序','六个原生程序','apps']
];

const paths={
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  circuit:'M4 5h5v5H4z M15 14h5v5h-5z M9 7.5h8v4 M7 10v7h8',
  chip:'M6 6h12v12H6z M9 9h6v6H9z M9 2v4m6-4v4m-6 12v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4',
  memory:'M3 6h18v12H3z M6 9v6m4-6v6m4-6v6m4-6v6',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  file:'M5 3h10l4 4v14H5z M14 3v5h5M8 12h8m-8 4h8',
  trace:'M2 13h5l3-8 4 14 3-6h5',
  terminal:'M3 5h18v14H3z m4-7 3 2-3 2m5 1h5',
  apps:'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h6v6h-6z M12 9v6m-3-3h6',
  book:'M12 5c-3-2-6-2-9-2v16c3 0 6 0 9 2 3-2 6-2 9-2V3c-3 0-6 0-9 2zm0 0v16',
  play:'m8 5 11 7-11 7z', pause:'M8 5v14m8-14v14', arrow:'M3 12h17m-7-7 7 7-7 7',
  upRight:'M6 18 18 6M7 6h11v11', reset:'M3 11a9 9 0 1 1 2 7m-2-7V4m0 7h7',
  clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zm0 4v5l3 2', menu:'M3 6h18M3 12h18M3 18h18',
  chevron:'m9 5 7 7-7 7', step:'m4 5 11 7-11 7z M20 5v14',
  cross:'m5 5 14 14M19 5 5 19', check:'m4 12 5 5L20 6',
  github:'M8 19c-4 1-4-2-6-2m12 5v-3c0-1 .3-1.5.8-2-4 .5-8-.5-8-5 0-1 .5-2.6 1.3-3.4C7.7 7.7 7.7 6 8 5c1 0 2.1.5 3 1 1-.3 3-.3 4 0 1-.5 2-1 3-1 .3 1 .3 2.7-.1 3.6.8.8 1.1 2.4 1.1 3.4 0 4.5-4 5.5-8 5 .5.5 1 1 1 2v3'
};
export const icon=name=>`<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]??paths.arrow}"/></svg>`;
