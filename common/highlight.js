// 多语言语法高亮：纯 JS、不依赖 DOM，App / H5 / 小程序通用。
// 输出按行组织的 token 数组，页面里用嵌套 <text> 着色渲染。

const COLORS = {
  plain: '#c9d1d9',
  keyword: '#ff7b72',
  func: '#d2a8ff',
  string: '#a5d6ff',
  number: '#79c0ff',
  comment: '#8b949e',
  pre: '#ff7b72',
  builtin: '#ffa657',
  meta: '#d2a8ff',
  tag: '#7ee787',
  attr: '#79c0ff',
  heading: '#58a6ff',
  property: '#79c0ff'
}

const IDENT_RE = /^[A-Za-z_$][\w$]*/
const NUM_RE = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*)[uUlLfFdDnN]*/

const C_LIKE = {
  lineComments: ['//'],
  blockComments: [['/*', '*/']],
  strings: ['"', "'"]
}

const KW = {
  c: 'auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while'.split(' '),
  cTypes: 'char double float int long short signed unsigned void _Bool bool size_t ssize_t ptrdiff_t FILE int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t'.split(' '),
  cpp: 'and and_eq asm auto bitand bitor break case catch class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do dynamic_cast else enum explicit export extern false final for friend goto if inline mutable namespace new noexcept not not_eq nullptr operator or or_eq override private protected public reflexpr register reinterpret_cast requires return sizeof static static_assert static_cast struct switch synchronized template this thread_local throw true try typedef typeid typename union using virtual volatile while xor xor_eq'.split(' '),
  cppTypes: 'bool char char8_t char16_t char32_t double float int long short signed unsigned void wchar_t size_t string wstring vector map set unordered_map unordered_set pair tuple array deque list'.split(' '),
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record sealed permits yield true false null'.split(' '),
  csharp: 'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while async await get set init record'.split(' '),
  js: 'async await break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while with yield'.split(' '),
  jsBuiltins: 'console document window globalThis Math JSON Promise Array Object String Number Boolean Symbol Map Set WeakMap WeakSet Date RegExp Error parseInt parseFloat isNaN setTimeout setInterval fetch require module exports'.split(' '),
  ts: 'any unknown never string number boolean bigint symbol object interface type enum namespace declare abstract implements private protected public readonly as keyof infer is asserts module satisfies override'.split(' '),
  go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil'.split(' '),
  goBuiltins: 'append cap close complex copy delete imag len make new panic print println real recover string int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 uintptr byte rune error bool float32 float64 complex64 complex128 any comparable'.split(' '),
  rust: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while yield box macro_rules'.split(' '),
  rustBuiltins: 'i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Some None Ok Err println format vec'.split(' '),
  php: 'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield true false null'.split(' '),
  python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self cls'.split(' '),
  pythonBuiltins: 'print len range str int float list dict set tuple bytes type isinstance super open enumerate zip map filter sorted sum min max abs all any input repr format'.split(' '),
  ruby: 'alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield require require_relative include extend attr_reader attr_writer attr_accessor'.split(' '),
  rubyBuiltins: 'puts print p gets raise loop proc lambda'.split(' '),
  shell: 'if then else elif fi for while until do done case esac function in select time coproc break continue return exit export local readonly declare typeset unset shift source alias echo printf read cd pwd test set eval exec trap wait'.split(' '),
  sql: 'select from where insert into values update set delete create table alter drop index view join inner left right full outer on as and or not null is in like between group by order having limit offset distinct union all exists case when then else end primary key foreign references default unique check constraint begin commit rollback transaction with recursive over partition asc desc count sum avg min max'.split(' '),
  sqlTypes: 'int integer varchar char text date datetime timestamp boolean decimal numeric serial bigint smallint'.split(' '),
  lua: 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while'.split(' '),
  luaBuiltins: 'print pairs ipairs type tostring tonumber require setmetatable getmetatable rawget rawset assert error pcall xpcall select next'.split(' '),
  swift: 'associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private protocol public rethrows static struct subscript typealias var break case continue default defer do else fallthrough for guard if in repeat return switch where while as Any catch false is nil super self Self throw throws true try async await actor some any'.split(' '),
  swiftTypes: 'Int Double Float String Bool Character Array Dictionary Optional Set'.split(' '),
  kotlin: 'as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while by catch constructor delegate dynamic field file finally get import init param property receiver set setparam where actual abstract annotation companion const crossinline data enum expect external final infix inline inner internal lateinit noinline open operator out override private protected public reified sealed suspend tailrec vararg'.split(' '),
  kotlinTypes: 'Int Long Short Byte Double Float Boolean Char String Any Unit Nothing List Map Set Array'.split(' '),
  scala: 'abstract case catch class def do else extends false final finally for forSome if implicit import lazy match new null object override package private protected return sealed super this throw trait try true type val var while with yield given using enum export then'.split(' '),
  scalaTypes: 'Int Long Double Float Boolean Char String Any Unit Nothing List Map Set Option'.split(' '),
  dart: 'abstract as assert async await break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for function get hide if implements import in interface is late library mixin new null on operator part required rethrow return set show static super switch sync this throw true try typedef var void while with yield'.split(' '),
  dartTypes: 'int double num bool String List Map Set Future Stream'.split(' '),
  perl: 'my our sub use package require if elsif else unless while until for foreach last next redo return print say undef local BEGIN END'.split(' '),
  r: 'function if else for while repeat break next return in library TRUE FALSE NULL NA Inf NaN'.split(' '),
  rBuiltins: 'c list data.frame matrix vector print paste cat length sum mean sd plot read.csv write.csv'.split(' '),
  powershell: 'function param begin process end if else elseif foreach for while do until switch return break continue try catch finally throw class enum filter in not and or'.split(' '),
  powershellBuiltins: 'Write-Host Write-Output Get-ChildItem Set-Content Get-Content'.split(' '),
  julia: 'function end if else elseif for while begin let global local const return break continue using import export module struct mutable abstract primitive type where do try catch finally macro quote in isa'.split(' '),
  juliaBuiltins: 'println print length push! pop! map filter reduce sum typeof ones zeros'.split(' '),
  haskell: 'module where import data type newtype class instance deriving do let in case of if then else'.split(' '),
  haskellBuiltins: 'putStrLn print map filter foldr foldl length head tail'.split(' '),
  asm: 'mov add sub mul div inc dec and or xor not shl shr cmp test jmp je jne jz jnz call ret push pop lea int nop section global extern'.split(' ')
}

function makeConfig(o) {
  const lower = !!o.caseInsensitive
  const set = arr => new Set((arr || []).map(k => (lower ? String(k).toLowerCase() : k)))
  return {
    keywords: set(o.keywords),
    builtins: set(o.builtins),
    lineComments: o.lineComments || [],
    blockComments: o.blockComments || [],
    strings: o.strings || ['"', "'"],
    tripleStrings: o.tripleStrings || [],
    preproc: !!o.preproc,
    decorator: !!o.decorator,
    caseInsensitive: lower,
    keyColon: !!o.keyColon,
    keyEqual: !!o.keyEqual,
    hashColor: !!o.hashColor,
    jsonKeys: !!o.jsonKeys,
    atRule: !!o.atRule
  }
}

const LANGS = {
  c: makeConfig({ ...C_LIKE, preproc: true, keywords: KW.c.concat(KW.cTypes), builtins: ['NULL', 'EOF'] }),
  cpp: makeConfig({ ...C_LIKE, preproc: true, keywords: KW.cpp.concat(KW.cppTypes), builtins: ['NULL', 'EOF', 'true', 'false', 'nullptr'] }),
  java: makeConfig({ ...C_LIKE, tripleStrings: ['"""'], keywords: KW.java }),
  csharp: makeConfig({ ...C_LIKE, keywords: KW.csharp }),
  js: makeConfig({ ...C_LIKE, strings: ['"', "'", '`'], keywords: KW.js, builtins: KW.jsBuiltins }),
  ts: makeConfig({ ...C_LIKE, strings: ['"', "'", '`'], keywords: KW.js.concat(KW.ts), builtins: KW.jsBuiltins }),
  go: makeConfig({ ...C_LIKE, strings: ['"', "'", '`'], keywords: KW.go, builtins: KW.goBuiltins }),
  rust: makeConfig({ ...C_LIKE, keywords: KW.rust, builtins: KW.rustBuiltins }),
  php: makeConfig({ ...C_LIKE, keywords: KW.php }),
  python: makeConfig({
    lineComments: ['#'],
    strings: ['"', "'"],
    tripleStrings: ['"""', "'''"],
    decorator: true,
    keywords: KW.python,
    builtins: KW.pythonBuiltins
  }),
  ruby: makeConfig({
    lineComments: ['#'],
    blockComments: [['=begin', '=end']],
    strings: ['"', "'"],
    keywords: KW.ruby,
    builtins: KW.rubyBuiltins
  }),
  shell: makeConfig({ lineComments: ['#'], strings: ['"', "'", '`'], keywords: KW.shell }),
  sql: makeConfig({
    lineComments: ['--'],
    blockComments: [['/*', '*/']],
    strings: ["'", '"'],
    keywords: KW.sql.concat(KW.sqlTypes),
    caseInsensitive: true
  }),
  lua: makeConfig({
    lineComments: ['--'],
    blockComments: [['--[[', ']]']],
    strings: ['"', "'"],
    keywords: KW.lua,
    builtins: KW.luaBuiltins
  }),
  swift: makeConfig({ ...C_LIKE, keywords: KW.swift, builtins: KW.swiftTypes }),
  kotlin: makeConfig({ ...C_LIKE, tripleStrings: ['"""'], keywords: KW.kotlin, builtins: KW.kotlinTypes }),
  scala: makeConfig({ ...C_LIKE, tripleStrings: ['"""'], keywords: KW.scala, builtins: KW.scalaTypes }),
  dart: makeConfig({ ...C_LIKE, keywords: KW.dart, builtins: KW.dartTypes }),
  objc: makeConfig({ ...C_LIKE, preproc: true, decorator: true, keywords: KW.cpp.concat(KW.cppTypes), builtins: ['nil', 'Nil', 'YES', 'NO', 'NULL'] }),
  perl: makeConfig({ lineComments: ['#'], strings: ['"', "'"], keywords: KW.perl }),
  r: makeConfig({ lineComments: ['#'], strings: ['"', "'"], keywords: KW.r, builtins: KW.rBuiltins }),
  powershell: makeConfig({
    lineComments: ['#'],
    blockComments: [['<#', '#>']],
    strings: ['"', "'"],
    keywords: KW.powershell,
    builtins: KW.powershellBuiltins
  }),
  julia: makeConfig({
    lineComments: ['#'],
    blockComments: [['#=', '=#']],
    strings: ['"', "'"],
    tripleStrings: ['"""'],
    keywords: KW.julia,
    builtins: KW.juliaBuiltins
  }),
  haskell: makeConfig({
    lineComments: ['--'],
    blockComments: [['{-', '-}']],
    strings: ['"', "'"],
    keywords: KW.haskell,
    builtins: KW.haskellBuiltins
  }),
  asm: makeConfig({ lineComments: [';', '#'], strings: ['"', "'"], keywords: KW.asm, caseInsensitive: true }),
  css: makeConfig({
    lineComments: [],
    blockComments: [['/*', '*/']],
    strings: ['"', "'"],
    keyColon: true,
    hashColor: true,
    atRule: true
  }),
  json: makeConfig({
    lineComments: ['//'],
    blockComments: [['/*', '*/']],
    strings: ['"'],
    keywords: ['true', 'false', 'null'],
    jsonKeys: true
  }),
  yaml: makeConfig({
    lineComments: ['#'],
    strings: ['"', "'"],
    keywords: ['true', 'false', 'null', 'yes', 'no', 'on', 'off'],
    keyColon: true
  }),
  toml: makeConfig({
    lineComments: ['#'],
    strings: ['"', "'"],
    tripleStrings: ['"""', "'''"],
    keywords: ['true', 'false'],
    keyEqual: true
  }),
  ini: makeConfig({
    lineComments: [';', '#'],
    strings: ['"', "'"],
    keywords: ['true', 'false', 'yes', 'no'],
    keyEqual: true
  }),
  plain: makeConfig({ lineComments: [], strings: [] })
}

function tokenizeCode(src, cfg) {
  const out = []
  const n = src.length
  let i = 0
  let lineStart = true

  const push = (text, color) => {
    if (text) out.push({ text, color })
  }

  while (i < n) {
    const ch = src[i]

    if (ch === '\n') {
      push('\n', COLORS.plain)
      i++
      lineStart = true
      continue
    }

    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let j = i
      while (j < n && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j++
      push(src.slice(i, j), COLORS.plain)
      i = j
      continue
    }

    // 块注释
    let block = null
    for (let k = 0; k < cfg.blockComments.length; k++) {
      const pair = cfg.blockComments[k]
      if (src.startsWith(pair[0], i)) { block = pair; break }
    }
    if (block) {
      const end = src.indexOf(block[1], i + block[0].length)
      const j = end < 0 ? n : end + block[1].length
      push(src.slice(i, j), COLORS.comment)
      i = j
      lineStart = false
      continue
    }

    // 行注释
    let lineComment = null
    for (let k = 0; k < cfg.lineComments.length; k++) {
      if (src.startsWith(cfg.lineComments[k], i)) { lineComment = cfg.lineComments[k]; break }
    }
    if (lineComment) {
      let j = src.indexOf('\n', i)
      if (j < 0) j = n
      push(src.slice(i, j), COLORS.comment)
      i = j
      lineStart = false
      continue
    }

    // 三引号字符串（可跨行）
    let triple = null
    for (let k = 0; k < cfg.tripleStrings.length; k++) {
      if (src.startsWith(cfg.tripleStrings[k], i)) { triple = cfg.tripleStrings[k]; break }
    }
    if (triple) {
      let j = i + triple.length
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue }
        if (src.startsWith(triple, j)) { j += triple.length; break }
        j++
      }
      push(src.slice(i, j), COLORS.string)
      i = j
      lineStart = false
      continue
    }

    // 普通字符串
    let quote = null
    for (let k = 0; k < cfg.strings.length; k++) {
      if (src.startsWith(cfg.strings[k], i)) { quote = cfg.strings[k]; break }
    }
    if (quote) {
      let j = i + quote.length
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue }
        if (src.startsWith(quote, j)) { j += quote.length; break }
        if (src[j] === '\n' && quote !== '`') break
        j++
      }
      let color = COLORS.string
      if (cfg.jsonKeys) {
        let k = j
        while (k < n && (src[k] === ' ' || src[k] === '\t')) k++
        if (src[k] === ':') color = COLORS.attr
      }
      push(src.slice(i, j), color)
      i = j
      lineStart = false
      continue
    }

    // C/C++ 预处理指令
    if (cfg.preproc && ch === '#' && lineStart) {
      let j = i
      while (j < n && src[j] !== '\n') j++
      pushDirective(src.slice(i, j), push)
      i = j
      continue
    }

    // Python 装饰器
    if (cfg.decorator && ch === '@' && lineStart) {
      let j = i + 1
      while (j < n && /[A-Za-z0-9_.]/.test(src[j])) j++
      push(src.slice(i, j), COLORS.meta)
      i = j
      lineStart = false
      continue
    }

    // CSS @media 等
    if (cfg.atRule && ch === '@') {
      let j = i + 1
      while (j < n && /[A-Za-z0-9_-]/.test(src[j])) j++
      push(src.slice(i, j), COLORS.keyword)
      i = j
      lineStart = false
      continue
    }

    // CSS 十六进制颜色
    if (cfg.hashColor && ch === '#' && /[0-9a-fA-F]/.test(src[i + 1] || '')) {
      let j = i + 1
      while (j < n && /[0-9a-fA-F]/.test(src[j])) j++
      push(src.slice(i, j), COLORS.number)
      i = j
      lineStart = false
      continue
    }

    lineStart = false

    // 数字
    if ((ch >= '0' && ch <= '9') || (ch === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
      const m = NUM_RE.exec(src.slice(i))
      const num = m ? m[0] : ch
      push(num, COLORS.number)
      i += num.length
      continue
    }

    // 标识符 / 关键字 / 函数名
    const im = IDENT_RE.exec(src.slice(i))
    if (im) {
      const word = im[0]
      const key = cfg.caseInsensitive ? word.toLowerCase() : word
      let color = COLORS.plain

      if (cfg.keywords.has(key)) color = COLORS.keyword
      else if (cfg.builtins.has(key)) color = COLORS.builtin
      else {
        let k = i + word.length
        while (k < n && (src[k] === ' ' || src[k] === '\t')) k++
        if (cfg.keyColon && src[k] === ':') color = COLORS.property
        else if (cfg.keyEqual && src[k] === '=') color = COLORS.property
        else if (src[k] === '(') color = COLORS.func
      }

      push(word, color)
      i += word.length
      continue
    }

    push(ch, COLORS.plain)
    i++
  }

  return out
}

/** 处理 #include "x.h" 这类预处理行。 */
function pushDirective(line, push) {
  const m = /^(#\s*[A-Za-z_]\w*)([\s\S]*)$/.exec(line)
  if (!m) {
    push(line, COLORS.pre)
    return
  }
  push(m[1], COLORS.pre)
  const rest = m[2]
  let i = 0
  while (i < rest.length) {
    const ch = rest[i]
    if (ch === '/' && rest[i + 1] === '/') {
      push(rest.slice(i), COLORS.comment)
      break
    }
    if (ch === '"' || ch === '<') {
      const close = ch === '"' ? '"' : '>'
      let j = rest.indexOf(close, i + 1)
      j = j < 0 ? rest.length : j + 1
      push(rest.slice(i, j), COLORS.string)
      i = j
      continue
    }
    let j = i + 1
    while (
      j < rest.length &&
      rest[j] !== '"' && rest[j] !== '<' &&
      !(rest[j] === '/' && rest[j + 1] === '/')
    ) j++
    push(rest.slice(i, j), COLORS.plain)
    i = j
  }
}

/* ---------------- HTML / XML ---------------- */

function pushTagAttrs(text, push) {
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      let j = i
      while (j < text.length && /\s/.test(text[j])) j++
      push(text.slice(i, j), COLORS.plain)
      i = j
      continue
    }
    if (ch === '>') {
      push(text.slice(i), COLORS.plain)
      break
    }
    if (ch === '/' && text[i + 1] === '>') {
      push('/>', COLORS.plain)
      i += 2
      continue
    }
    if (ch === '=') {
      push('=', COLORS.plain)
      i++
      continue
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1
      while (j < text.length && text[j] !== ch) j++
      if (j < text.length) j++
      push(text.slice(i, j), COLORS.string)
      i = j
      continue
    }
    const im = /^[A-Za-z_:][\w:.-]*/.exec(text.slice(i))
    if (im) {
      push(im[0], COLORS.attr)
      i += im[0].length
      continue
    }
    push(ch, COLORS.plain)
    i++
  }
}

function pushTag(text, push) {
  if (/^<!--/.test(text) || /^<!\[CDATA\[/.test(text)) {
    push(text, COLORS.comment)
    return
  }
  const special = /^<[!?]\s*([A-Za-z-]+)/.exec(text)
  if (special) {
    push(text.slice(0, special[0].length - special[1].length), COLORS.plain)
    push(special[1], COLORS.keyword)
    pushTagAttrs(text.slice(special[0].length), push)
    return
  }
  const m = /^<\/?\s*([A-Za-z][\w:.-]*)/.exec(text)
  if (m) {
    push(text.slice(0, m[0].length - m[1].length), COLORS.plain)
    push(m[1], COLORS.tag)
    pushTagAttrs(text.slice(m[0].length), push)
  } else {
    push('<', COLORS.plain)
    pushTagAttrs(text.slice(1), push)
  }
}

function highlightMarkup(src) {
  const out = []
  const n = src.length
  let i = 0
  const push = (text, color) => {
    if (text) out.push({ text, color })
  }

  while (i < n) {
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4)
      const j = end < 0 ? n : end + 3
      push(src.slice(i, j), COLORS.comment)
      i = j
      continue
    }
    if (src[i] === '<') {
      let j = i + 1
      let quote = null
      while (j < n) {
        const c = src[j]
        if (quote) {
          if (c === quote) quote = null
          j++
          continue
        }
        if (c === '"' || c === "'") { quote = c; j++; continue }
        if (c === '>') { j++; break }
        j++
      }
      pushTag(src.slice(i, j), push)
      i = j
      continue
    }
    let j = src.indexOf('<', i)
    if (j < 0) j = n
    push(src.slice(i, j), COLORS.plain)
    i = j
  }

  return out
}

/* ---------------- Markdown ---------------- */

function highlightMarkdown(src) {
  const out = []
  const push = (text, color) => {
    if (text) out.push({ text, color })
  }
  const inline = text => {
    const re = /(`[^`]*`|\*\*[^*]+\*\*|__[^_]+__|\[[^\]]*\]\([^)]*\))/g
    let last = 0
    let m
    while ((m = re.exec(text))) {
      if (m.index > last) push(text.slice(last, m.index), COLORS.plain)
      const t = m[0]
      let color = COLORS.func
      if (t[0] === '`') color = COLORS.string
      else if (t.startsWith('**') || t.startsWith('__')) color = COLORS.builtin
      push(t, color)
      last = m.index + t.length
    }
    if (last < text.length) push(text.slice(last), COLORS.plain)
  }

  const lines = src.split('\n')
  let inFence = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (i > 0) push('\n', COLORS.plain)

    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      push(line, COLORS.comment)
      continue
    }
    if (inFence) {
      push(line, COLORS.plain)
      continue
    }

    const heading = /^(#{1,6}\s+)(.*)$/.exec(line)
    if (heading) {
      push(heading[1], COLORS.keyword)
      push(heading[2], COLORS.heading)
      continue
    }
    if (/^\s*>/.test(line)) {
      push(line, COLORS.comment)
      continue
    }
    const list = /^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/.exec(line)
    if (list) {
      push(list[1], COLORS.keyword)
      inline(list[2])
      continue
    }
    inline(line)
  }

  return out
}

/* ---------------- 输出 ---------------- */

function mergeRuns(line) {
  const out = []
  for (let i = 0; i < line.length; i++) {
    const t = line[i]
    const last = out[out.length - 1]
    if (last && last.color === t.color) last.text += t.text
    else out.push({ text: t.text, color: t.color })
  }
  return out
}

/**
 * 把代码高亮并按行返回：[[{text,color}, ...], ...]
 * lang 由 common/languages.js 的 langFromName 得到，缺省按 C 处理。
 */
export function highlightLines(code, lang) {
  const src = String(code == null ? '' : code)
  let tokens
  if (lang === 'html' || lang === 'xml') tokens = highlightMarkup(src)
  else if (lang === 'markdown') tokens = highlightMarkdown(src)
  else tokens = tokenizeCode(src, LANGS[lang] || LANGS.c)

  const lines = [[]]
  for (let i = 0; i < tokens.length; i++) {
    const parts = tokens[i].text.split('\n')
    for (let j = 0; j < parts.length; j++) {
      if (j > 0) lines.push([])
      if (parts[j]) lines[lines.length - 1].push({ text: parts[j], color: tokens[i].color })
    }
  }
  return lines.map(mergeRuns)
}
