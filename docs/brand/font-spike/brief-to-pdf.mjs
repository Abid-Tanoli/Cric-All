// Prints docs/brand/logo-brief.html (wrapped in a doctype/body) to A4 PDF with headless Edge. Needs playwright-core. Usage: node brief-to-pdf.mjs <wrapped.html> <out.pdf>
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const [src, out] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage()
await page.emulateMedia({ media: 'print', colorScheme: 'light' })
await page.goto(pathToFileURL(src).href, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
const fams = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight))
await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
console.log('fonts loaded:', [...new Set(fams)].join(', '))
await browser.close()
