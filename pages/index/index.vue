<template>
	<view class="app">
		<!-- 左：文件资源管理器 -->
		<view class="sidebar">
			<view class="side-head">
				<text class="side-title">资源管理器</text>
			</view>
			<view class="side-actions">
				<view class="sbtn" @click="pickFiles"><text class="sbtn-text">文件</text></view>
				<!-- #ifdef H5 -->
				<view class="sbtn" @click="pickFolder"><text class="sbtn-text">文件夹</text></view>
				<!-- #endif -->
				<view class="sbtn" @click="pasteOpen = true"><text class="sbtn-text">粘贴</text></view>
			</view>
			<scroll-view class="tree" scroll-y>
				<view
					v-for="row in treeRows"
					:key="row.id"
					class="tree-row"
					:class="{ active: row.id === selectedId, dim: row.type === 'file' && !row.supported }"
					@click="selectNode(row)"
				>
					<view v-for="d in row.depth" :key="d" class="guide" />
					<text class="chevron">{{ row.type === 'dir' ? (dirOpen[row.id] ? '▾' : '▸') : '' }}</text>
					<view v-if="row.type === 'dir'" class="ico ico-dir" :class="{ open: dirOpen[row.id] }"></view>
					<view v-else class="ico ico-file" :class="'ext-' + (row.ext || 'x')">
						<text class="ico-letter">{{ extLetter(row) }}</text>
					</view>
					<text class="tree-name">{{ row.name }}</text>
				</view>
				<view v-if="treeRows.length === 0" class="tree-empty"><text class="tree-empty-text">把 .c / .h 文件或文件夹拖进来</text></view>
			</scroll-view>
			<!-- #ifdef H5 -->
			<view class="side-hint"><text class="side-hint-text">把文件 / 文件夹拖进来</text></view>
			<!-- #endif -->
		</view>

		<!-- 右：分段内容 -->
		<view class="main">
			<view class="header">
				<text class="h1">{{ selectedName || '未选择文件' }}</text>
				<text v-if="showPath" class="path">{{ selectedPath }}</text>
				<text class="sub">{{ subtitle }}</text>
			</view>

			<scroll-view v-if="segments.length" class="nav" scroll-x>
				<view
					v-for="seg in segments"
					:key="seg.id"
					class="chip"
					:class="{ active: openSet[seg.id] }"
					@click="jump(seg.id)"
				>
					<text class="chip-text">{{ pad(seg.id) }} {{ shortTitle(seg.title) }}</text>
				</view>
			</scroll-view>

			<view v-if="segments.length" class="toolbar">
				<view class="btn" @click="toggleAll(true)"><text class="btn-text">全部展开</text></view>
				<view class="btn" @click="toggleAll(false)"><text class="btn-text">全部收起</text></view>
				<view class="btn" @click="changeFont(-1)"><text class="btn-text">A−</text></view>
				<view class="btn" @click="changeFont(1)"><text class="btn-text">A+</text></view>
				<text class="counter">{{ openedCount }}/{{ segments.length }}</text>
			</view>

			<scroll-view
				class="body"
				scroll-y
				:scroll-into-view="scrollInto"
			>
				<view class="list">
					<view v-if="segments.length === 0" class="empty">
						<text class="empty-title">把文件或文件夹拖进来</text>
						<text class="empty-sub">支持 .c / .h / .cpp / .txt，自动按函数分割</text>
					</view>
					<view
						v-for="seg in segments"
						:key="seg.id"
						:id="'seg' + seg.id"
						class="seg"
					>
						<view class="seg-head" @click="toggle(seg.id)">
							<text class="num">{{ pad(seg.id) }}</text>
							<text class="t">{{ seg.title }}</text>
							<text class="meta">L{{ seg.start }}–{{ seg.end }} · {{ seg.lines }}行</text>
							<text class="arrow" :class="{ rot: openSet[seg.id] }">{{ openSet[seg.id] ? '▼' : '▶' }}</text>
						</view>

						<template v-if="openSet[seg.id]">
							<view class="note"><text class="note-text">{{ seg.note }}</text></view>
							<view class="code-wrap">
								<view class="copy-btn" @click.stop="copyCode(seg)"><text class="copy-text">复制</text></view>
								<scroll-view class="code-scroll" scroll-x>
									<view class="code" :style="{ fontSize: codeFontSize + 'px' }">
										<view v-for="(line, li) in linesFor(seg)" :key="li" class="code-line">
											<text class="ln" space="nbsp">{{ seg.start + li }}</text>
											<text
												v-for="(tok, ti) in line"
												:key="ti"
												:style="{ color: tok.color }"
												space="nbsp"
											>{{ tok.text }}</text>
										</view>
									</view>
								</scroll-view>
							</view>
						</template>
					</view>

					<view v-if="segments.length" class="footer">
						<text class="footer-text">导入内容 · 本地自动分割，未上传</text>
					</view>
				</view>
			</scroll-view>
		</view>

		<!-- 拖拽提示 -->
		<view v-if="dragging" class="drop-mask">
			<view class="drop-box"><text class="drop-text">松开导入文件 / 文件夹</text></view>
		</view>

		<!-- 粘贴导入 -->
		<view v-if="pasteOpen" class="mask">
			<view class="paste-box">
				<text class="paste-title">粘贴 C 源码</text>
				<textarea v-model="pasteText" class="paste-area" placeholder="在此粘贴 .c 源码…" />
				<view class="paste-actions">
					<view class="btn" @click="pasteOpen = false"><text class="btn-text">取消</text></view>
					<view class="btn" @click="importPaste"><text class="btn-text">导入并分割</text></view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { highlightLines } from '../../common/highlight.js'
	import { autoSplit } from '../../common/auto-split.js'
	import { langFromName, isSupportedName } from '../../common/languages.js'

	// 高亮结果按段缓存，不放进 data，避免大对象被响应式追踪。
	const lineCache = {}
	// 文件句柄（File 或已读取的文本），不放进 data。
	const fileMap = new Map()

	let seq = 0
	const nextId = () => 'n' + (++seq)

	const extOf = name => {
		const i = String(name).lastIndexOf('.')
		return i < 0 ? '' : String(name).slice(i + 1).toLowerCase()
	}

	const clearLineCache = () => {
		Object.keys(lineCache).forEach(k => { delete lineCache[k] })
	}

	function sortNodes(nodes) {
		return nodes.slice().sort((a, b) => {
			if (a.type !== b.type) return a.type === 'dir' ? -1 : 1
			return a.name.localeCompare(b.name)
		})
	}

	function sortTree(node) {
		if (node.children) {
			node.children = sortNodes(node.children)
			node.children.forEach(sortTree)
		}
		return node
	}

	function firstSupported(nodes) {
		for (const n of nodes) {
			if (n.type === 'file' && n.supported) return n
			if (n.children) {
				const hit = firstSupported(n.children)
				if (hit) return hit
			}
		}
		return null
	}

	// 仅在 H5 有 File 对象时调用
	function readText(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader()
			reader.onload = () => resolve(String(reader.result == null ? '' : reader.result))
			reader.onerror = () => reject(reader.error || new Error('read error'))
			reader.readAsText(file, 'utf-8')
		})
	}

	export default {
		data() {
			return {
				tree: [],
				dirOpen: {},
				selectedId: '',
				selectedName: '',
				selectedPath: '',
				segments: [],
				openSet: {},
				scrollInto: '',
				totalLines: 0,
				lang: 'plain',
				codeFontSize: 13,
				pasteOpen: false,
				pasteText: '',
				dragging: false
			}
		},
		computed: {
			openedCount() {
				return this.segments.reduce((n, s) => n + (this.openSet[s.id] ? 1 : 0), 0)
			},
			subtitle() {
				if (!this.segments.length) return '拖入 .c / .h 文件或文件夹，自动按函数分割'
				return `自动分割 · ${this.segments.length} 段 / ${this.totalLines} 行`
			},
			showPath() {
				return this.selectedPath && this.selectedPath !== this.selectedName
			},
			treeRows() {
				const rows = []
				const walk = (nodes, depth) => {
					for (const n of nodes) {
						rows.push({ id: n.id, name: n.name, path: n.path, type: n.type, ext: n.ext, supported: n.supported, depth })
						if (n.type === 'dir' && this.dirOpen[n.id]) walk(n.children || [], depth + 1)
					}
				}
				walk(this.tree, 0)
				return rows
			}
		},
		mounted() {
			// #ifdef H5
			this._onDragOver = e => {
				e.preventDefault()
				this.dragging = true
			}
			this._onDragLeave = e => {
				if (!e.relatedTarget) this.dragging = false
			}
			this._onDrop = e => this.handleDrop(e)
			this._onDragEnd = () => { this.dragging = false }
			document.addEventListener('dragover', this._onDragOver)
			document.addEventListener('dragleave', this._onDragLeave)
			document.addEventListener('drop', this._onDrop)
			document.addEventListener('dragend', this._onDragEnd)
			// #endif
		},
		beforeUnmount() {
			// #ifdef H5
			if (this._onDragOver) {
				document.removeEventListener('dragover', this._onDragOver)
				document.removeEventListener('dragleave', this._onDragLeave)
				document.removeEventListener('drop', this._onDrop)
				document.removeEventListener('dragend', this._onDragEnd)
			}
			// #endif
		},
		methods: {
			pad(n) {
				return String(n).padStart(2, '0')
			},
			shortTitle(title) {
				return title.replace(/^7\.\d+(\.\d+)?\s*/, '')
			},
			extLetter(row) {
				const ext = String(row.ext || '')
				return ext ? ext.charAt(0).toUpperCase() : '·'
			},
			// 选中深层文件时，只展开它所在的目录链
			expandTo(id) {
				const walk = (nodes, trail) => {
					for (const n of nodes) {
						if (n.id === id) return trail
						if (n.children && n.children.length) {
							const hit = walk(n.children, trail.concat(n.id))
							if (hit) return hit
						}
					}
					return null
				}
				const trail = walk(this.tree, [])
				if (trail) trail.forEach(d => { this.dirOpen[d] = true })
			},
			linesFor(seg) {
				const key = this.lang + ':' + seg.id
				if (!lineCache[key]) lineCache[key] = highlightLines(seg.code, this.lang)
				return lineCache[key]
			},
			changeFont(delta) {
				const next = Math.min(26, Math.max(10, this.codeFontSize + delta))
				if (next !== this.codeFontSize) this.codeFontSize = next
			},
			toggle(id) {
				this.openSet[id] = !this.openSet[id]
			},
			toggleAll(open) {
				const next = {}
				this.segments.forEach(s => { if (open) next[s.id] = true })
				this.openSet = next
			},
			jump(id) {
				this.openSet[id] = true
				const target = 'seg' + id
				if (this.scrollInto === target) {
					this.scrollInto = ''
					this.$nextTick(() => { this.scrollInto = target })
				} else {
					this.scrollInto = target
				}
			},
			copyCode(seg) {
				uni.setClipboardData({
					data: seg.code,
					success: () => { uni.showToast({ title: '已复制', icon: 'none' }) }
				})
			},

			/* ---------------- 文件树 ---------------- */

			makeFileNode(file, path) {
				const id = nextId()
				fileMap.set(id, file)
				return {
					id,
					name: file.name,
					path: path || file.name,
					type: 'file',
					ext: extOf(file.name),
					supported: isSupportedName(file.name)
				}
			},

			addTextNode(name, text) {
				const id = nextId()
				fileMap.set(id, text)
				return {
					id,
					name,
					path: name,
					type: 'file',
					ext: extOf(name),
					supported: true
				}
			},

			async selectNode(node, imported) {
				if (!node) return
				if (node.type === 'dir') {
					this.dirOpen[node.id] = !this.dirOpen[node.id]
					return
				}
				// 重复点击当前文件不再重新读取，避免无谓的滚动重置
				if (node.id === this.selectedId && !imported) return
				if (!node.supported) {
					uni.showToast({ title: '只支持 C / 文本源码', icon: 'none' })
					return
				}
				this.selectedId = node.id
				this.selectedPath = node.path || node.name
				this.expandTo(node.id)
				const stored = fileMap.get(node.id)
				try {
					const text = typeof stored === 'string' ? stored : await readText(stored)
					// 只有导入时提示“已分割”，再次打开文件不再弹提示
					this.applySource(text, node.name, !imported, node.path)
				} catch (e) {
					uni.showToast({ title: '读取失败', icon: 'none' })
				}
			},

			applySource(text, name, silent, sourcePath) {
				let segs = []
				try {
					segs = autoSplit(text, name)
				} catch (e) {
					segs = []
				}
				if (!segs.length) {
					if (!silent) uni.showToast({ title: '没有可分割的代码', icon: 'none' })
					return
				}
				clearLineCache()
				this.lang = langFromName(name || '')
				this.segments = segs
				this.totalLines = segs[segs.length - 1].end
				this.openSet = {}
				this.selectedName = name || '导入的源码'
				this.selectedPath = sourcePath || this.selectedName
				this.scrollInto = ''
				this.$nextTick(() => { this.scrollInto = 'seg' + segs[0].id })

				if (!silent) {
					uni.showToast({ title: `已分割 ${segs.length} 段`, icon: 'none' })
				}
			},

			/* ---------------- H5 文件选择 ---------------- */

			pickFiles() {
				// #ifdef H5
				const input = document.createElement('input')
				input.type = 'file'
				input.multiple = true
				input.accept = '.c,.h,.cpp,.cc,.cxx,.hpp,.hxx,.inc,.txt,.md,text/plain'
				input.onchange = () => {
					const files = Array.from(input.files || [])
					if (!files.length) return
					const nodes = files.map(f => this.makeFileNode(f, f.name))
					this.tree = sortNodes(this.tree.concat(nodes))
					const first = nodes.find(n => n.supported)
					if (first) this.selectNode(first, true)
				}
				input.click()
				return
				// #endif

				// #ifdef MP-WEIXIN
				wx.chooseMessageFile({
					count: 10,
					type: 'file',
					success: res => {
						(res.tempFiles || []).forEach(tf => {
							uni.getFileSystemManager().readFile({
								filePath: tf.path,
								encoding: 'utf-8',
								success: r => {
									const node = this.addTextNode(tf.name, String(r.data || ''))
									this.tree = sortNodes(this.tree.concat([node]))
									if (node.supported) this.selectNode(node, true)
								}
							})
						})
					}
				})
				return
				// #endif

				// #ifndef H5
				// #ifndef MP-WEIXIN
				uni.showToast({ title: '当前平台请用「粘贴」导入', icon: 'none' })
				// #endif
				// #endif
			},

			pickFolder() {
				// #ifdef H5
				const input = document.createElement('input')
				input.type = 'file'
				input.webkitdirectory = true
				input.multiple = true
				input.onchange = () => {
					const files = Array.from(input.files || [])
					if (!files.length) return
					const root = this.buildFolderTree(files)
					this.tree = sortNodes(this.tree.concat([root]))
					const first = firstSupported([root])
					if (first) this.selectNode(first, true)
					else uni.showToast({ title: '文件夹里没有可读取的源码', icon: 'none' })
				}
				input.click()
				return
				// #endif

				// #ifndef H5
				uni.showToast({ title: '当前平台不支持选择文件夹', icon: 'none' })
				// #endif
			},

			buildFolderTree(files) {
				const firstPath = files[0].webkitRelativePath || files[0].name
				const rootName = firstPath.split('/')[0] || '文件夹'
				const root = { id: nextId(), name: rootName, path: rootName, type: 'dir', children: [] }
				this.dirOpen[root.id] = true

				for (const f of files) {
					const rel = f.webkitRelativePath || f.name
					const parts = rel.split('/')
					let cur = root
					for (let i = 1; i < parts.length - 1; i++) {
						let dir = (cur.children || []).find(n => n.type === 'dir' && n.name === parts[i])
						if (!dir) {
							dir = { id: nextId(), name: parts[i], path: parts.slice(0, i + 1).join('/'), type: 'dir', children: [] }
							cur.children.push(dir)
						}
						cur = dir
					}
					cur.children.push(this.makeFileNode(f, rel))
				}
				return sortTree(root)
			},

			/* ---------------- H5 拖拽 ---------------- */

			async handleDrop(e) {
				e.preventDefault()
				this.dragging = false

				const dt = e.dataTransfer
				if (!dt) return

				const entries = []
				if (dt.items && dt.items.length) {
					for (let i = 0; i < dt.items.length; i++) {
						const item = dt.items[i]
						if (item.kind !== 'file') continue
						const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null
						if (entry) entries.push(entry)
					}
				}

				const added = []
				if (entries.length) {
					for (const entry of entries) {
						const node = await this.entryToNode(entry, '')
						if (node) added.push(node)
					}
				} else if (dt.files && dt.files.length) {
					for (let i = 0; i < dt.files.length; i++) {
						added.push(this.makeFileNode(dt.files[i], dt.files[i].name))
					}
				}

				if (!added.length) {
					uni.showToast({ title: '没有可导入的文件', icon: 'none' })
					return
				}
				this.tree = sortNodes(this.tree.concat(added))
				// 只展开拖入的最外层目录，子目录逐级点开
				added.forEach(n => { if (n.type === 'dir') this.dirOpen[n.id] = true })
				const first = firstSupported(added)
				if (first) this.selectNode(first, true)
				else uni.showToast({ title: '未发现 C / 文本源码', icon: 'none' })
			},

			async entryToNode(entry, basePath) {
				const path = basePath ? basePath + '/' + entry.name : entry.name
				if (entry.isFile) {
					const file = await new Promise((resolve, reject) => entry.file(resolve, reject))
					return this.makeFileNode(file, path)
				}
				if (entry.isDirectory) {
					const children = await this.readAllEntries(entry)
					const nodes = []
					for (const child of children) {
						const node = await this.entryToNode(child, path)
						if (node) nodes.push(node)
					}
					return { id: nextId(), name: entry.name, path, type: 'dir', children: sortNodes(nodes) }
				}
				return null
			},

			readAllEntries(dirEntry) {
				return new Promise(resolve => {
					const reader = dirEntry.createReader()
					const all = []
					const next = () => {
						reader.readEntries(batch => {
							if (!batch.length) { resolve(all); return }
							all.push(...batch)
							next()
						}, () => resolve(all))
					}
					next()
				})
			},

			/* ---------------- 粘贴 ---------------- */

			importPaste() {
				if (!this.pasteText || !this.pasteText.trim()) {
					uni.showToast({ title: '内容为空', icon: 'none' })
					return
				}
				const name = '粘贴内容.c'
				let node = this.tree.find(n => n.id === 'paste')
				if (!node) {
					node = { id: 'paste', name, path: name, type: 'file', ext: 'c', supported: true }
					this.tree = sortNodes(this.tree.concat([node]))
				}
				fileMap.set('paste', this.pasteText)
				this.selectedId = 'paste'
				this.pasteOpen = false
				this.applySource(this.pasteText, name, false, name)
			}
		}
	}
</script>

<style>
	.app {
		display: flex;
		flex-direction: row;
		height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
		background-color: #0d1117;
	}

	/* #ifdef H5 */
	.nav ::-webkit-scrollbar,
	.code-scroll ::-webkit-scrollbar,
	.tree ::-webkit-scrollbar {
		width: 0;
		height: 0;
		display: none;
	}

	.nav,
	.nav *,
	.code-scroll,
	.code-scroll *,
	.tree,
	.tree * {
		scrollbar-width: none;
	}

	.body ::-webkit-scrollbar {
		width: 6px;
		height: 6px;
	}

	.body ::-webkit-scrollbar-thumb {
		background-color: #30363d;
		border-radius: 3px;
	}

	.body ::-webkit-scrollbar-track {
		background-color: transparent;
	}
	/* #endif */

	/* ---------- 左侧资源管理器 ---------- */

	.sidebar {
		width: 240px;
		flex: 0 0 240px;
		display: flex;
		flex-direction: column;
		background-color: #0d1117;
		border-right: 1px solid #30363d;
	}

	.side-head {
		display: flex;
		align-items: center;
		padding: 10px 12px;
		border-bottom: 1px solid #21262d;
	}

	.side-title {
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.5px;
		color: #8b949e;
	}

	.side-actions {
		display: flex;
		flex-wrap: wrap;
		padding: 0 10px 8px;
	}

	.sbtn {
		margin: 0 6px 6px 0;
		padding: 4px 10px;
		background-color: #161b22;
		border: 1px solid #30363d;
		border-radius: 6px;
	}

	.sbtn-text {
		font-size: 12px;
		color: #c9d1d9;
	}

	.tree {
		flex: 1;
		height: 0;
		padding: 2px 0;
	}

	.tree-row {
		display: flex;
		align-items: center;
		padding: 4px 10px;
		line-height: 1;
		overflow: hidden;
	}

	.tree-row.active {
		background-color: #1f6feb26;
		box-shadow: inset 2px 0 0 #58a6ff;
	}

	.tree-row.active .tree-name {
		color: #e6edf3;
	}

	/* 逐级缩进的层级引导线 */
	.guide {
		flex: 0 0 14px;
		width: 14px;
		align-self: stretch;
		border-left: 1px solid #21262d;
	}

	.chevron {
		flex: 0 0 20px;
		width: 20px;
		font-size: 20px;
		line-height: 1;
		color: #8b949e;
		text-align: center;
	}

	.ico {
		flex: 0 0 15px;
		width: 15px;
		height: 15px;
		margin-right: 6px;
	}

	/* 纯 CSS 文件夹图标 */
	.ico-dir {
		position: relative;
	}

	.ico-dir::before {
		content: '';
		position: absolute;
		left: 0;
		top: 4px;
		width: 15px;
		height: 10px;
		box-sizing: border-box;
		background-color: #6e768122;
		border: 1px solid #6e7681;
		border-radius: 2px;
	}

	.ico-dir::after {
		content: '';
		position: absolute;
		left: 1px;
		top: 2px;
		width: 7px;
		height: 4px;
		background-color: #6e7681;
		border-radius: 2px 2px 0 0;
	}

	.ico-dir.open::before {
		background-color: #58a6ff22;
		border-color: #58a6ff;
	}

	.ico-dir.open::after {
		background-color: #58a6ff;
	}

	/* 文件类型小图标 */
	.ico-file {
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #30363d;
		border-radius: 3px;
	}

	.ico-letter {
		font-size: 9px;
		font-weight: 700;
		line-height: 1;
		color: inherit;
	}

	.ext-c {
		background-color: #1f6feb33;
		color: #58a6ff;
	}

	.ext-h {
		background-color: #8957e533;
		color: #d2a8ff;
	}

	.ext-cpp,
	.ext-cc,
	.ext-cxx,
	.ext-hpp,
	.ext-hxx {
		background-color: #1f6feb33;
		color: #79c0ff;
	}

	.ext-md,
	.ext-txt,
	.ext-inc {
		background-color: #8b949e22;
		color: #8b949e;
	}

	.tree-row.dim .tree-name {
		color: #484f58;
	}

	.tree-row.dim .ico-file {
		opacity: 0.55;
	}

	.tree-name {
		flex: 1;
		min-width: 0;
		margin-left: 2px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 13px;
		color: #c9d1d9;
	}

	/* #ifdef H5 */
	.tree-row:hover {
		background-color: #161b22;
	}
	/* #endif */

	.tree-empty {
		padding: 12px;
	}

	.tree-empty-text {
		font-size: 12px;
		color: #484f58;
	}

	.side-hint {
		padding: 8px 12px;
		border-top: 1px solid #21262d;
	}

	.side-hint-text {
		font-size: 11px;
		color: #484f58;
	}

	/* ---------- 右侧内容 ---------- */

	.main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.header {
		padding: 12px 14px;
		background-color: #161b22;
		border-bottom: 1px solid #30363d;
	}

	.h1 {
		display: block;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 15px;
		font-weight: 600;
		color: #e6edf3;
	}

	.path {
		display: block;
		margin-top: 2px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 11px;
		color: #6e7681;
	}

	.sub {
		display: block;
		margin-top: 2px;
		font-size: 12px;
		color: #8b949e;
	}

	.nav {
		width: 100%;
		white-space: nowrap;
		padding: 8px 14px;
		background-color: #161b22;
		border-bottom: 1px solid #30363d;
		box-sizing: border-box;
	}

	.chip {
		display: inline-block;
		margin-right: 8px;
		padding: 4px 10px;
		border: 1px solid #30363d;
		border-radius: 14px;
	}

	.chip.active {
		border-color: #58a6ff;
	}

	.chip-text {
		font-size: 12px;
		color: #8b949e;
	}

	.chip.active .chip-text {
		color: #58a6ff;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		padding: 8px 14px 0;
	}

	.btn {
		margin-right: 8px;
		padding: 5px 12px;
		background-color: #161b22;
		border: 1px solid #30363d;
		border-radius: 6px;
	}

	.btn-text {
		font-size: 12px;
		color: #8b949e;
	}

	.counter {
		margin-left: auto;
		font-size: 12px;
		color: #8b949e;
	}

	.body {
		flex: 1;
		height: 0;
	}

	.list {
		padding: 12px 10px 60px;
	}

	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 80px 20px;
	}

	.empty-title {
		font-size: 15px;
		color: #8b949e;
	}

	.empty-sub {
		margin-top: 6px;
		font-size: 12px;
		color: #484f58;
		text-align: center;
	}

	.seg {
		margin-bottom: 12px;
		background-color: #161b22;
		border: 1px solid #30363d;
		border-radius: 10px;
		overflow: hidden;
	}

	.seg-head {
		display: flex;
		align-items: center;
		padding: 11px 12px;
	}

	.num {
		flex: 0 0 auto;
		margin-right: 8px;
		padding: 0 5px;
		font-size: 11px;
		color: #58a6ff;
		border: 1px solid #58a6ff;
		border-radius: 4px;
	}

	.t {
		flex: 1;
		font-size: 14px;
		font-weight: 600;
		color: #e6edf3;
	}

	.meta {
		margin-left: 8px;
		font-size: 11px;
		color: #8b949e;
		white-space: nowrap;
	}

	.arrow {
		margin-left: 8px;
		width: 14px;
		font-size: 10px;
		color: #8b949e;
		text-align: center;
	}

	.arrow.rot {
		color: #58a6ff;
	}

	.note {
		padding: 9px 12px;
		background-color: #1c2128;
		border-top: 1px solid #30363d;
	}

	.note-text {
		font-size: 13px;
		line-height: 1.6;
		color: #c9d1d9;
	}

	.code-wrap {
		position: relative;
		border-top: 1px solid #30363d;
	}

	.copy-btn {
		position: absolute;
		top: 6px;
		right: 6px;
		z-index: 2;
		padding: 3px 9px;
		background-color: #161b22;
		border: 1px solid #30363d;
		border-radius: 6px;
	}

	.copy-text {
		font-size: 11px;
		color: #8b949e;
	}

	.code-scroll {
		width: 100%;
		white-space: nowrap;
	}

	.code {
		display: inline-block;
		padding: 10px 12px 10px 0;
		font-family: "SF Mono", Menlo, Consolas, "Courier New", monospace;
		font-size: 12.5px;
		line-height: 1.55;
	}

	.code-line {
		display: flex;
		align-items: baseline;
		white-space: nowrap;
	}

	.ln {
		flex: 0 0 auto;
		width: 3.2em;
		padding-right: 1em;
		font-family: "SF Mono", Menlo, Consolas, "Courier New", monospace;
		font-size: inherit;
		line-height: 1.55;
		color: #484f58;
		text-align: right;
	}

	.footer {
		padding: 20px 0;
		text-align: center;
	}

	.footer-text {
		font-size: 11px;
		color: #8b949e;
	}

	/* ---------- 拖拽 / 粘贴 ---------- */

	.drop-mask {
		position: fixed;
		left: 0;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 99;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #0d1117cc;
		border: 2px dashed #58a6ff;
	}

	.drop-text {
		font-size: 16px;
		color: #58a6ff;
	}

	.mask {
		position: fixed;
		left: 0;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #000000aa;
	}

	.paste-box {
		width: 80%;
		max-width: 640px;
		padding: 14px;
		background-color: #161b22;
		border: 1px solid #30363d;
		border-radius: 10px;
	}

	.paste-title {
		display: block;
		margin-bottom: 8px;
		font-size: 14px;
		font-weight: 600;
		color: #e6edf3;
	}

	.paste-area {
		width: 100%;
		height: 260px;
		padding: 8px;
		box-sizing: border-box;
		background-color: #0d1117;
		border: 1px solid #30363d;
		border-radius: 6px;
		font-size: 12px;
		color: #e6edf3;
	}

	.paste-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 10px;
	}

	@media (max-width: 560px) {
		.sidebar {
			width: 168px;
			flex-basis: 168px;
		}
	}
</style>
