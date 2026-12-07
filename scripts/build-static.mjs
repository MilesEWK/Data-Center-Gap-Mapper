// Builds the whole site as ONE plain HTML file with NO JavaScript: every page server-rendered,
// one after another, with links rewritten to jump within the file. Made for reading and for
// AI tools (e.g. Gemini) that cannot run scripts.
// Usage: npm run build:static  →  backup/data-center-gap-mapper-static.html
//        node scripts/build-static.mjs dist/static.html  (CI: published at <site>/static.html)
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createServer } from 'vite'

const root = resolve(import.meta.dirname, '..')
const outFile = process.argv[2] ? resolve(process.argv[2]) : join(root, 'backup', 'data-center-gap-mapper-static.html')

const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' })
try {
  const { render, allPaths } = await server.ssrLoadModule('/scripts/static-entry.tsx')
  const paths = allPaths()

  /** "/studies/x?tab=y" → "page-studies-x-y" (anchor id for that page in this file). */
  const anchor = (path) => 'page' + (path.replace(/[?=&/]+/g, '-').replace(/-tab-/, '-').replace(/-$/, '') || '-overview')
  const known = new Set(paths.map(anchor))
  // A bare path with tabs (e.g. "/findings") opens on its first tab.
  const pageId = (path) => {
    if (known.has(anchor(path))) return anchor(path)
    const base = anchor(path.split('?')[0])
    return known.has(base) ? base : [...known].find((id) => id.startsWith(base + '-')) ?? base
  }

  const take = (html, tag) => html.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*)</${tag}>`))?.[1] ?? ''
  const clean = (html) =>
    html
      .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '') // buttons do nothing without JS
      .replace(/\s(inert|hidden)(="[^"]*")?(?=[\s>])/g, '') // show collapsed panels
      .replace(/\saria-hidden="true"/g, '')
      // In-page jump links on Methods point at their targets directly.
      .replace(/href="#\/methods"(>How studies were found)/g, 'href="#m-found"$1')
      .replace(/href="#\/methods"(>Open issues)/g, 'href="#open-issues"$1')
      .replace(/href="(\/[^"#]*)"/g, (_, p) => `href="#${pageId(p)}"`) // internal links → in-file anchors
      .replace(/\sid="main"/g, '')

  const first = render('/')
  const nav = take(first, 'nav')
  const footer = take(first, 'footer')
  const sections = paths.map((p) => {
    const html = render(p)
    const tab = new URLSearchParams(p.split('?')[1]).get('tab')
    const tabLabel = tab && html.match(new RegExp(`id="tab-${tab}"[^>]*>([^<]+)`))?.[1]
    const title = take(html, 'h1').replace(/<[^>]+>/g, '').trim() + (tabLabel ? `: ${tabLabel}` : '')
    return { id: anchor(p), path: p, title, body: clean(take(html, 'main')) }
  })

  const toc = sections.map((s) => `<li><a href="#${s.id}">${s.title || s.path}</a> <small>(${s.path})</small></li>`).join('\n')
  const out = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Literature Review &amp; Citation Gap Mapper: U.S. Hyperscale Data Center Impacts (static, all pages)</title>
<style>
body{font-family:system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;line-height:1.5}
section.page{border-top:3px solid #333;margin-top:3rem;padding-top:1rem}
table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.3rem;vertical-align:top}
svg{max-width:100%;height:auto}
</style>
</head>
<body>
<p><em>Static snapshot of the Data Center Gap Mapper website (https://milesewk.github.io/Data-Center-Gap-Mapper/). Every page of the site is included below, in order, with no JavaScript. Generated ${new Date().toISOString().slice(0, 10)}.</em></p>
<h1>Contents</h1>
<ol>
${toc}
</ol>
<details><summary>Original site navigation</summary><nav>${clean(nav)}</nav></details>
${sections.map((s) => `<section class="page" id="${s.id}">\n<p><small>Page: ${s.path}</small></p>\n${s.body}\n</section>`).join('\n')}
<footer>${clean(footer)}</footer>
</body>
</html>
`
  if (/<script/i.test(out)) throw new Error('Static output must not contain scripts')
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, out)
  console.log(`Wrote ${outFile} (${sections.length} pages, ${(Buffer.byteLength(out) / 1024).toFixed(0)} KB)`)
} finally {
  await server.close()
}
