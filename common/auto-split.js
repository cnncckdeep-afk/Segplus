// 源码自动分割：C 系语言按顶层函数 / typedef 块 / 全局声明切段，
// Python 按顶层 def/class 切段。输出结构：
// { id, title, note, start, end, lines, code }（start/end 为 1-based 行号）

import { langFromName } from './languages.js'

/** 按文件名判断语言并选择分割策略。 */
export function autoSplit(source, name) {
  if (langFromName(name) === 'python') return splitPython(source)
  return splitBraces(source)
}

const TYPES = new Set([
  'void', 'char', 'short', 'int', 'long', 'float', 'double', 'signed', 'unsigned',
  'const', 'volatile', 'static', 'extern', 'register', 'auto', 'inline', 'restrict',
  'struct', 'union', 'enum', 'typedef'
])

const isCode = m => m.trim().length > 0

/**
 * 扫描每一行：把注释、字符串、字符常量的内容替换为空格，
 * 这样数括号深度时不会被它们里面的 { } 干扰。
 */
function scanLines(lines) {
  const masked = new Array(lines.length)
  const commentParts = new Array(lines.length)
  const commentOnly = new Array(lines.length).fill(false)
  let inBlock = false
  let inMacro = false

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]
    const parts = []

    // 预处理行（含 \ 续行的多行宏）不参与括号深度统计
    if (!inBlock && (inMacro || /^\s*#/.test(line))) {
      masked[li] = ''
      commentParts[li] = parts
      inMacro = /\\[ \t]*$/.test(line)
      continue
    }

    let code = ''
    let i = 0
    while (i < line.length) {
      if (inBlock) {
        const end = line.indexOf('*/', i)
        if (end < 0) {
          parts.push(line.slice(i))
          i = line.length
        } else {
          parts.push(line.slice(i, end))
          i = end + 2
          inBlock = false
        }
        continue
      }

      const ch = line[i]
      if (ch === '/' && line[i + 1] === '/') {
        parts.push(line.slice(i + 2))
        i = line.length
        break
      }
      if (ch === '/' && line[i + 1] === '*') {
        inBlock = true
        i += 2
        continue
      }
      if (ch === '"' || ch === "'") {
        code += ' '
        i++
        while (i < line.length) {
          if (line[i] === '\\') { code += '  '; i += 2; continue }
          if (line[i] === ch) { code += ' '; i++; break }
          code += ' '
          i++
        }
        continue
      }
      code += ch
      i++
    }

    masked[li] = code
    commentParts[li] = parts
    if (!code.trim() && line.trim()) commentOnly[li] = true
  }

  return { masked, commentParts, commentOnly }
}

/** 找到所有顶层构造的起止行（0-based，end 为开区间）。 */
function findConstructs(masked) {
  const n = masked.length
  const list = []

  let i = 0
  while (i < n && !isCode(masked[i])) i++
  if (i > 0) list.push({ start: 0, end: i, kind: 'header' })
  if (i >= n) return list

  while (i < n) {
    while (i < n && !isCode(masked[i])) i++
    if (i >= n) break

    const start = i
    let depth = 0
    let seenBlock = false
    let hasParen = false
    let end = i

    for (let j = i; j < n; j++) {
      const m = masked[j]
      if (m.indexOf('(') >= 0) hasParen = true
      for (let k = 0; k < m.length; k++) {
        if (m[k] === '{') { depth++; seenBlock = true }
        else if (m[k] === '}') depth--
      }
      if (depth < 0) depth = 0
      end = j

      if (depth === 0) {
        // 块（函数/结构体）在右括号处结束；普通声明在分号处结束
        if (seenBlock || m.indexOf(';') >= 0) {
          // 容忍 `}` 与 `;` 分行的写法
          while (end + 1 < n && masked[end + 1].trim() === ';') end++
          break
        }
      }
    }

    list.push({
      start,
      end: end + 1,
      kind: seenBlock ? 'block' : 'decl',
      // 无花括号但带括号的多半是函数原型，不参与“全局声明”合并
      proto: !seenBlock && hasParen
    })
    i = end + 1
  }

  // 相邻的全局变量声明合并成一段；函数原型各自成段
  const merged = []
  for (const c of list) {
    const prev = merged[merged.length - 1]
    if (prev && prev.kind === 'decl' && c.kind === 'decl' && !prev.proto && !c.proto) {
      prev.end = c.end
    } else {
      merged.push({ ...c })
    }
  }
  return merged
}

/** 向上找紧邻的注释块（允许中间空行），返回 { start, text }。 */
function findDoc(constructs, k, lines, commentOnly, commentParts) {
  const c = constructs[k]
  // 文件头后面的第一个构造，允许把注释从“文件头段”里抢回来
  const afterHeader = k === 1 && constructs[0].kind === 'header'
  const minStart = k > 0 && !afterHeader ? constructs[k - 1].end : 0
  let j = c.start - 1

  while (j >= minStart && lines[j].trim() === '') j--
  if (j < minStart || !commentOnly[j]) return { start: c.start, text: [] }

  let first = j
  while (first - 1 >= minStart && commentOnly[first - 1]) first--

  const text = []
  for (let t = first; t <= j; t++) text.push(...commentParts[t])
  return { start: first, text }
}

function cleanComment(line) {
  return line
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[=*#\-_~\s]+/, '')
    .replace(/[=*#\-_~\s]+$/, '')
    .trim()
}

function docToLines(rawParts) {
  const out = []
  for (const raw of rawParts) {
    const piece = raw.split('\n')
    for (const s of piece) {
      const cleaned = cleanComment(s)
      if (cleaned) out.push(cleaned)
    }
  }
  return out
}

function truncate(s, max) {
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

function parseName(construct, masked, lines) {
  const code = lines.slice(construct.start, construct.end)
    .map((_, idx) => masked[construct.start + idx])
    .join('\n')

  const firstBrace = code.indexOf('{')
  const head = firstBrace >= 0 ? code.slice(0, firstBrace) : code

  // 函数：头部里最后一个标识符 + (
  const fm = /([A-Za-z_]\w*)\s*\(/g
  let fn = ''
  let m
  while ((m = fm.exec(head))) fn = m[1]
  if (fn) return { name: fn, isFunc: true, isType: false }

  // typedef struct/enum/union
  const tm = /typedef\s+(struct|union|enum)\s*([A-Za-z_]\w*)?/.exec(head)
  if (tm) {
    let name = tm[2]
    if (!name) {
      const after = /}\s*([A-Za-z_]\w*)\s*;/.exec(code)
      if (after) name = after[1]
    }
    return { name: name || '', isFunc: false, isType: true, tag: tm[1] }
  }

  const sm = /(struct|union|enum)\s+([A-Za-z_]\w*)\s*\{/.exec(head)
  if (sm) return { name: sm[2], isFunc: false, isType: true, tag: sm[1] }

  // 普通声明：取 ; [ = , 之前最后的标识符
  const cut = code.search(/[;=\[,]/)
  const decl = cut >= 0 ? code.slice(0, cut) : code
  const dm = /([A-Za-z_]\w*)\s*$/.exec(decl)
  let name = dm ? dm[1] : ''
  if (name && TYPES.has(name)) name = ''
  return { name, isFunc: false, isType: false }
}

function splitBraces(source) {
  const text = String(source == null ? '' : source).replace(/\r\n?/g, '\n')
  const lines = text.split('\n')
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop()
  if (!lines.length) return []

  const { masked, commentParts, commentOnly } = scanLines(lines)
  const constructs = findConstructs(masked)
  const segments = []

  for (let k = 0; k < constructs.length; k++) {
    const c = constructs[k]
    const doc = k === 0 && c.kind === 'header'
      ? { start: 0, text: [] }
      : findDoc(constructs, k, lines, commentOnly, commentParts)
    // 注释被第一个构造拿走时，文件头段相应缩短，避免重叠
    if (k === 1 && constructs[0].kind === 'header' && doc.start < constructs[0].end) {
      constructs[0].end = doc.start
      if (segments.length && segments[0].start === 1) {
        if (doc.start <= 0) {
          segments.shift()
        } else {
          const h = segments[0]
          h.end = doc.start
          h.lines = h.end - h.start + 1
          h.code = lines.slice(0, doc.start).join('\n')
          h.note = `第 ${h.start}–${h.end} 行 · 自动分割`
        }
      }
    }
    const docLines = docToLines(doc.text)
    const start = c.start === 0 ? 0 : Math.min(doc.start, c.start)
    const end = c.end
    if (end <= start) continue

    let title = ''
    if (c.kind === 'header') {
      title = '文件头与宏定义'
    } else {
      const info = parseName(c, masked, lines)
      if (info.isType) {
        title = info.name ? `${info.tag || 'struct'} ${info.name}` : '类型定义'
      } else if (info.isFunc) {
        title = docLines[0] || `${info.name}()`
      } else {
        title = info.name ? `${info.name}（全局）` : '全局声明'
      }
    }

    const note = docLines.length
      ? docLines.join(' ')
      : `第 ${start + 1}–${end} 行 · 自动分割`

    segments.push({
      id: segments.length + 1,
      title: truncate(title, 32),
      note: truncate(note, 160),
      start: start + 1,
      end,
      lines: end - start,
      code: lines.slice(start, end).join('\n')
    })
  }

  // 让最后一段覆盖到文件末尾（尾部注释/空行不丢行号）
  if (segments.length) {
    const last = segments[segments.length - 1]
    if (last.end < lines.length) {
      last.code = lines.slice(last.start - 1).join('\n')
      last.end = lines.length
      last.lines = last.end - last.start + 1
    }
  }

  return segments
}

/* ---------------- Python ---------------- */

function pyIndent(line) {
  const m = /^[ \t]*/.exec(line)
  return m ? m[0].length : 0
}

const pyIsBlank = line => line.trim() === ''
const pyIsComment = line => /^\s*#/.test(line)

function pyClean(text) {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[=*#\-_~\s]+/, '')
    .replace(/[=*#\-_~\s]+$/, '')
    .trim()
}

function pyComments(lines, start, end) {
  const out = []
  for (let i = start; i < end; i++) {
    if (pyIsComment(lines[i])) out.push(pyClean(lines[i].replace(/^\s*#\s?/, '')))
  }
  return out.filter(Boolean)
}

function pyDocstring(lines, from, to) {
  let i = from
  while (i < to && pyIsBlank(lines[i])) i++
  if (i >= to) return []
  const text = lines[i].trimStart()
  for (const q of ['"""', "'''"]) {
    if (!text.startsWith(q)) continue
    const parts = []
    const rest = text.slice(q.length)
    const end = rest.indexOf(q)
    if (end >= 0) {
      parts.push(rest.slice(0, end))
      return parts
    }
    parts.push(rest)
    i++
    while (i < to) {
      const line = lines[i]
      const e = line.indexOf(q)
      if (e >= 0) {
        parts.push(line.slice(0, e))
        return parts
      }
      parts.push(line)
      i++
    }
    return parts
  }
  return []
}

function makePySegment(lines, start, end, fallbackTitle) {
  let defLine = -1
  for (let i = start; i < end; i++) {
    if (/^(?:async\s+def|def|class)\s+[A-Za-z_]\w*/.test(lines[i])) {
      defLine = i
      break
    }
  }

  let name = ''
  let kind = ''
  let doc = []
  if (defLine >= 0) {
    const m = /^(async\s+def|def|class)\s+([A-Za-z_]\w*)/.exec(lines[defLine])
    if (m) {
      kind = m[1] === 'class' ? 'class' : 'def'
      name = m[2]
    }
    doc = pyDocstring(lines, defLine + 1, end)
  }

  const comments = pyComments(lines, start, defLine < 0 ? end : defLine)
  const cleanedDoc = doc.map(pyClean).filter(Boolean)

  let title = fallbackTitle
  if (!title && cleanedDoc.length) title = cleanedDoc[0]
  if (!title && comments.length) title = comments[0]
  if (!title) title = name ? `${kind || '代码'} ${name}()` : '代码块'

  const noteParts = cleanedDoc.length ? cleanedDoc : comments
  const note = noteParts.length
    ? noteParts.join(' ')
    : `第 ${start + 1}–${end} 行`

  return {
    id: 1,
    title: truncate(title, 32),
    note: truncate(note, 160),
    start: start + 1,
    end,
    lines: end - start,
    code: lines.slice(start, end).join('\n')
  }
}

function splitPython(source) {
  const text = String(source == null ? '' : source).replace(/\r\n?/g, '\n')
  const lines = text.split('\n')
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop()
  if (!lines.length) return []

  const defRe = /^(?:async\s+def|def|class)\s+[A-Za-z_]\w*/
  const starts = []
  for (let i = 0; i < lines.length; i++) {
    if (pyIndent(lines[i]) === 0 && defRe.test(lines[i])) starts.push(i)
  }

  if (!starts.length) {
    const seg = makePySegment(lines, 0, lines.length, '文件内容')
    seg.note = `第 1–${lines.length} 行`
    return [seg]
  }

  // 每个 def/class 附上紧邻的装饰器与注释
  const attached = starts.map(s => {
    let j = s
    while (j - 1 >= 0 && /^\s*@/.test(lines[j - 1])) j--
    let c = j
    while (c - 1 >= 0 && pyIsComment(lines[c - 1])) c--
    return c
  })

  const segments = []

  const headerEnd = attached[0]
  if (headerEnd > 0) {
    let end = headerEnd
    while (end > 0 && pyIsBlank(lines[end - 1])) end--
    if (end > 0) segments.push(makePySegment(lines, 0, end, '文件头与导入'))
  }

  for (let k = 0; k < starts.length; k++) {
    const start = attached[k]
    let end = k + 1 < starts.length ? attached[k + 1] : lines.length
    while (end > start && pyIsBlank(lines[end - 1])) end--
    if (end <= start) continue
    segments.push(makePySegment(lines, start, end, ''))
  }

  segments.forEach((s, i) => { s.id = i + 1 })
  return segments
}
