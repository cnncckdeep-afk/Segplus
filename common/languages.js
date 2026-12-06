// 文件扩展名 -> 语言标识。高亮与自动分割共用。

const EXT_LANG = {
  // C / C++
  c: 'c', h: 'c',
  cpp: 'cpp', cc: 'cpp', cxx: 'cpp', 'c++': 'cpp',
  hpp: 'cpp', hxx: 'cpp', hh: 'cpp', ipp: 'cpp', ino: 'cpp',
  // JVM / .NET
  java: 'java',
  cs: 'csharp',
  kt: 'kotlin', kts: 'kotlin',
  scala: 'scala', sc: 'scala',
  // Web / JS
  js: 'js', jsx: 'js', mjs: 'js', cjs: 'js',
  ts: 'ts', tsx: 'ts', mts: 'ts', cts: 'ts',
  vue: 'html', svelte: 'html',
  html: 'html', htm: 'html',
  xml: 'xml', svg: 'xml', xsl: 'xml', xslt: 'xml', plist: 'xml',
  css: 'css', scss: 'css', sass: 'css', less: 'css',
  json: 'json', jsonc: 'json', json5: 'json',
  // 其他主流语言
  go: 'go',
  rs: 'rust',
  php: 'php', phtml: 'php',
  py: 'python', pyw: 'python',
  rb: 'ruby', rake: 'ruby', gemspec: 'ruby',
  swift: 'swift',
  dart: 'dart',
  lua: 'lua',
  sql: 'sql',
  sh: 'shell', bash: 'shell', zsh: 'shell', fish: 'shell',
  m: 'objc', mm: 'objc',
  pl: 'perl', pm: 'perl',
  r: 'r',
  ps1: 'powershell', psm1: 'powershell',
  jl: 'julia',
  hs: 'haskell', lhs: 'haskell',
  asm: 'asm', s: 'asm',
  groovy: 'java',
  // 文档 / 配置
  md: 'markdown', markdown: 'markdown',
  yml: 'yaml', yaml: 'yaml',
  toml: 'toml',
  ini: 'ini', cfg: 'ini', conf: 'ini', properties: 'ini',
  txt: 'plain', log: 'plain'
}

// 没有扩展名但常见的源码文件
const SPECIAL_NAMES = {
  makefile: 'shell',
  gnumakefile: 'shell',
  dockerfile: 'shell',
  'cmakelists.txt': 'plain',
  '.gitignore': 'plain',
  '.gitattributes': 'plain',
  '.editorconfig': 'ini'
}

function baseName(name) {
  const s = String(name == null ? '' : name)
  const parts = s.split(/[\\/]/)
  return parts[parts.length - 1].toLowerCase()
}

/** 根据文件名（或带扩展名的路径）判断语言，未知返回 plain。 */
export function langFromName(name) {
  const base = baseName(name)
  if (SPECIAL_NAMES[base]) return SPECIAL_NAMES[base]
  const i = base.lastIndexOf('.')
  if (i < 0) return 'plain'
  const ext = base.slice(i + 1).toLowerCase()
  return EXT_LANG[ext] || 'plain'
}

/** 是否作为源码/文本文件导入。 */
export function isSupportedName(name) {
  const base = baseName(name)
  if (SPECIAL_NAMES[base]) return true
  const i = base.lastIndexOf('.')
  if (i < 0) return false
  return Object.prototype.hasOwnProperty.call(EXT_LANG, base.slice(i + 1).toLowerCase())
}
