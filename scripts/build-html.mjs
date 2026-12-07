// Builds the whole site as ONE self-contained HTML file (JS, CSS, fonts and favicon inlined).
// Open the result straight from disk (file://) — no server or extra files needed.
// Usage: npm run build:html  →  backup/data-center-gap-mapper.html
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '..')
const tmpDir = join(root, 'node_modules', '.single-html-build')
const outFile = join(root, 'backup', 'data-center-gap-mapper.html')

await build({
  root,
  logLevel: 'warn',
  build: {
    outDir: tmpDir,
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER, // fonts become data: URIs inside the CSS
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } }, // one JS bundle
  },
})

let html = readFileSync(join(tmpDir, 'index.html'), 'utf8')
const read = (href) => readFileSync(join(tmpDir, href.replace(/^\.\//, '')), 'utf8')
// Keep "</script" inside the bundle from closing the inline tag early.
const safeJs = (js) => js.replace(/<\/script/gi, '<\\/script')

html = html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>\s*/g, '')
const jsFiles = [...readFileSync(join(tmpDir, 'index.html'), 'utf8').matchAll(/<script type="module" crossorigin src="([^"]+)"><\/script>/g)].map((m) => m[1])
html = html.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, href) => `<style>\n${read(href)}\n</style>`)
html = html.replace(/<link rel="icon" type="image\/svg\+xml" href="([^"]+)" \/>/, (_, href) =>
  `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${Buffer.from(read(href)).toString('base64')}" />`)
// Module scripts are deferred; placing them at the end of <body> keeps the same timing inline.
const scripts = jsFiles.map((src) => `<script type="module">\n${safeJs(read(src))}\n</script>`).join('\n')
html = html.replace('</body>', () => `${scripts}\n</body>`) // function form: the bundle contains $ patterns

if (/(src|href)="\.\/(assets|favicon)/.test(html)) throw new Error('An asset was not inlined')
mkdirSync(join(root, 'backup'), { recursive: true })
writeFileSync(outFile, html)
rmSync(tmpDir, { recursive: true, force: true })
console.log(`Wrote ${outFile} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB)`)
