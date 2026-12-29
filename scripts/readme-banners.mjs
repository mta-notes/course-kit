#!/usr/bin/env node
// הבאנרים של ה-README, אותו עיצוב בשני גדלים:
//   - שורה לכל קורס ב-README של הבסיס: readme/<ריפו>.svg, והרשימה עצמה ב-README.md
//     (בין <!-- courses --> ל-<!-- /courses -->);
//   - באנר בראש ה-README של כל קורס: banner.svg ו-README.md בריפו הקורס (../<ריפו>).
//
// שימוש, מתיקיית הבסיס:
//   node scripts/readme-banners.mjs              # כל הקורסים
//   node scripts/readme-banners.mjs aws java     # רק הקורסים האלה (והרשימה ב-README)
//
// השם, האייקון והצבע באים מ-course.ts של הקורס, בעותק המקומי שלו. ב-readme/courses.json כתובים
// רק הקורסים, לפי הסדר ב-README, והשורה הקצרה שמתחת לשם (tagline).
//
// הטקסט נכתב כקווי מתאר (path) ולא כ-<text>: GitHub מציג SVG כתמונה, ותמונה לא טוענת גופנים.
// הגופן הוא Google Sans של האתר (theme/static/fonts). קווי מתאר לא יודעים כיוון, ולכן הסקריפט
// מסדר את האותיות מימין לשמאל בעצמו (layout). fontkit ו-wawoff2, שקוראים את הגופן, מותקנים
// בהרצה הראשונה ל-~/.cache/course-kit, מחוץ לריפו.

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const CACHE = join(homedir(), ".cache/course-kit")
const COURSES = JSON.parse(readFileSync(join(BASE, "readme/courses.json"), "utf8"))

// ---------------------------------------------------------------- הקורס

function readCourse({ repo, tagline }) {
  const dir = resolve(BASE, "..", repo)
  const file = join(dir, "course.ts")
  if (!existsSync(file)) throw new Error(`אין ${file}: צריך עותק מקומי של הקורס ליד הבסיס.`)
  const source = readFileSync(file, "utf8")
  const get = (key) => new RegExp(`^\\s*${key}:\\s*(["'\`])(.*)\\1,`, "m").exec(source)?.[2]
  const course = { repo, tagline, dir, name: get("name"), icon: get("icon"), color: get("color"), url: get("baseUrl") }
  for (const key of ["name", "icon", "color", "url"]) {
    if (!course[key]) throw new Error(`${repo}: לא מצאתי ${key === "url" ? "baseUrl" : key} ב-course.ts.`)
  }
  return course
}

// ---------------------------------------------------------------- אייקון

// אותה גרסה של Lucide שבאתרים.
const LUCIDE = /LUCIDE_VERSION = "([^"]+)"/.exec(readFileSync(join(BASE, "theme/brand.tsx"), "utf8"))[1]

const inside = (svg) => /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg)[1].trim().replace(/\s*\n\s*/g, "")

/** האייקון בריבוע בגודל size שמתחיל ב-(x, y). white: הכול בלבן, גם בלוגו צבעוני. */
async function loadIcon({ icon, dir }) {
  const line = (shapes) => ({
    own: false,
    draw: (x, y, size) =>
      `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>`,
  })
  if (icon.endsWith(".svg")) {
    const svg = readFileSync(join(dir, icon), "utf8")
    // קובץ בפורמט של Lucide מצויר כמו אייקון של Lucide, כמו באתר (lineIcon ב-theme/brand.tsx).
    const root = /<svg[^>]*>/.exec(svg)[0]
    if (root.includes('viewBox="0 0 24 24"') && root.includes('stroke="currentColor"')) return line(inside(svg))
    const [minX, minY, width] = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number)
    const shapes = inside(svg)
    return {
      own: true,
      draw: (x, y, size, white) =>
        `<g transform="translate(${x} ${y}) scale(${size / width}) translate(${-minX} ${-minY})">${white ? shapes.replace(/fill="#[^"]+"/g, 'fill="#fff"') : shapes}</g>`,
    }
  }
  if (icon.includes(".")) throw new Error(`${icon}: באנר יודע לצייר רק אייקון של Lucide או קובץ SVG.`)
  const file = join(CACHE, `lucide-${LUCIDE}-${icon}.svg`)
  if (!existsSync(file)) {
    const response = await fetch(`https://cdn.jsdelivr.net/npm/lucide-static@${LUCIDE}/icons/${icon}.svg`)
    if (!response.ok) throw new Error(`לא הצלחתי להוריד את האייקון ${icon} מ-Lucide (${response.status}).`)
    writeFileSync(file, await response.text())
  }
  return line(inside(readFileSync(file, "utf8")))
}

// ---------------------------------------------------------------- טקסט

async function loadFonts() {
  mkdirSync(CACHE, { recursive: true })
  const require = createRequire(join(CACHE, "package.json"))
  if (!existsSync(join(CACHE, "node_modules/fontkit")) || !existsSync(join(CACHE, "node_modules/wawoff2"))) {
    execFileSync("npm", ["install", "--prefix", CACHE, "--no-audit", "--no-fund", "--silent", "fontkit@2.0.4", "wawoff2@2.0.1"], { stdio: "inherit" })
  }
  const fontkit = require("fontkit")
  const { decompress } = require("wawoff2")
  // אחד אחרי השני: wawoff2 מפענח לזיכרון אחד, וכמה קבצים במקביל דורסים זה את זה.
  const fonts = []
  for (const set of ["hebrew", "latin", "latin-ext"]) {
    const file = join(BASE, `theme/static/fonts/google-sans-${set}-wght-normal.woff2`)
    fonts.push(fontkit.create(Buffer.from(await decompress(readFileSync(file)))))
  }
  const weights = {}
  return (weight) => (weights[weight] ??= fonts.map((font) => font.getVariation({ wght: weight })))
}

// רצף משמאל לימין: מילים לטיניות ומספרים, עם רווח, נקודה, לוכסן או מקף ביניהם. פסיק מפריד בין
// רצפים, כדי שרשימה באנגלית ("S3, IAM") תיקרא מימין לשמאל כמו המשפט שהיא בו.
const LTR = /[A-Za-z0-9]+(?:[ ./-][A-Za-z0-9]+)*/g
const MIRROR = { "(": ")", ")": "(", "[": "]", "]": "[" }

/** התווים בסדר שבו הם נראים, משמאל לימין. */
function visual(text) {
  const parts = []
  let last = 0
  const rtl = (part) => [...part].reverse().map((char) => MIRROR[char] ?? char).join("")
  for (const match of text.matchAll(LTR)) {
    parts.push(rtl(text.slice(last, match.index)), match[0])
    last = match.index + match[0].length
  }
  parts.push(rtl(text.slice(last)))
  return parts.reverse().join("")
}

/** שורת טקסט: הרוחב שלה, וקווי המתאר שלה כשהיא נגמרת מימין ב-right. */
function layout(fonts, text, size) {
  const glyphs = [...visual(text)].map((char) => {
    const code = char.codePointAt(0)
    const font = fonts.find((f) => f.hasGlyphForCodePoint(code))
    if (!font) throw new Error(`אין בגופן של האתר את התו "${char}" (בתוך "${text}").`)
    return { glyph: font.glyphForCodePoint(code), scale: size / font.unitsPerEm }
  })
  const width = glyphs.reduce((sum, { glyph, scale }) => sum + glyph.advanceWidth * scale, 0)
  const path = (right, baseline) => {
    let x = right - width
    let d = ""
    for (const { glyph, scale } of glyphs) {
      d += glyph.path.transform(scale, 0, 0, -scale, x, baseline).toSVG().replace(/-?\d+\.\d+/g, (n) => String(+(+n).toFixed(1)))
      x += glyph.advanceWidth * scale
    }
    return d
  }
  return { width, path }
}

/** כמו layout, אבל טקסט רחב מ-max מוקטן עד שהוא נכנס. */
function fit(fonts, text, size, max) {
  const line = layout(fonts, text, size)
  return line.width <= max ? line : layout(fonts, text, (size * max) / line.width)
}

// ---------------------------------------------------------------- ציור

const mix = (hex, target, amount) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount) + target * amount).toString(16).padStart(2, "0")).join("")

const escapeXml = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

const WIDTH = 1200

// space: רווח שקוף מתחת לשורה, בתוך ה-SVG, כי ב-README אין CSS שיפריד בין השורות.
const SIZES = {
  row: { height: 148, space: 14, radius: 28, pad: 28, tile: 92, gap: 28, name: 44, nameY: 68, tagline: 26, taglineY: 109, ghost: 230, ghostX: 130, ghostOpacity: 0.1 },
  banner: { height: 340, space: 0, radius: 36, pad: 60, tile: 168, gap: 44, name: 76, nameY: 148, tagline: 33, taglineY: 206, url: 25, urlY: 262, ghost: 460, ghostX: -30, ghostOpacity: 0.06 },
}

function draw(course, icon, fontsAt, kind) {
  const s = SIZES[kind]
  const tileX = WIDTH - s.pad - s.tile
  const tileY = (s.height - s.tile) / 2
  const right = tileX - s.gap
  // בשורה יש חץ בצד שמאל, והטקסט נעצר לפניו.
  const max = right - (kind === "row" ? 130 : s.pad)
  const inner = s.tile * (icon.own ? 0.76 : 0.6)
  const offset = (s.tile - inner) / 2
  const text = (line, y, opacity) => `<path fill="#fff"${opacity < 1 ? ` fill-opacity="${opacity}"` : ""} d="${line.path(right, y)}"/>`
  const label = `${course.name}: ${course.tagline}`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${s.height + s.space}" role="img" aria-label="${escapeXml(label)}">
<!-- נוצר ב-scripts/readme-banners.mjs של mta-notes/course-kit. לא לערוך ביד. -->
<defs>
<linearGradient id="bg" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(course.color, 255, 0.06)}"/><stop offset="1" stop-color="${mix(course.color, 0, 0.36)}"/></linearGradient>
<clipPath id="card"><rect width="${WIDTH}" height="${s.height}" rx="${s.radius}"/></clipPath>
</defs>
<g clip-path="url(#card)">
<rect width="${WIDTH}" height="${s.height}" fill="url(#bg)"/>
<g opacity="${s.ghostOpacity}">${icon.draw(s.ghostX, (s.height - s.ghost) / 2, s.ghost, true)}</g>
</g>
<rect x="${tileX}" y="${tileY}" width="${s.tile}" height="${s.tile}" rx="${s.tile / 4}" fill="#fff"${icon.own ? "" : ' fill-opacity="0.16"'}/>
${icon.draw(tileX + offset, tileY + offset, inner)}
${text(fit(fontsAt(700), course.name, s.name, max), s.nameY, 1)}
${text(fit(fontsAt(400), course.tagline, s.tagline, max), s.taglineY, 0.88)}
${
  kind === "row"
    ? `<path d="M70 ${s.height / 2 - 14}L56 ${s.height / 2}L70 ${s.height / 2 + 14}M56 ${s.height / 2}H92" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : text(fit(fontsAt(500), course.url, s.url, max), s.urlY, 0.88)
}
</svg>
`
}

// ---------------------------------------------------------------- הקבצים

const only = process.argv.slice(2)
for (const repo of only) {
  if (!COURSES.some((course) => course.repo === repo)) throw new Error(`${repo} לא ברשימה שב-readme/courses.json.`)
}

mkdirSync(CACHE, { recursive: true })
const fontsAt = await loadFonts()
const courses = COURSES.map(readCourse)

for (const course of courses) {
  if (only.length && !only.includes(course.repo)) continue
  const icon = await loadIcon(course)
  writeFileSync(join(BASE, `readme/${course.repo}.svg`), draw(course, icon, fontsAt, "row"))
  writeFileSync(join(course.dir, "banner.svg"), draw(course, icon, fontsAt, "banner"))
  writeFileSync(
    join(course.dir, "README.md"),
    `<a href="https://${course.url}/"><img src="banner.svg" width="100%" alt="${escapeXml(`${course.name}: ${course.tagline}`)}"></a>\n\nhttps://${course.url}/\n`,
  )
  console.log(`${course.repo}: readme/${course.repo}.svg, ../${course.repo}/banner.svg, ../${course.repo}/README.md`)
}

const list = courses
  .map((course) => `<a href="https://${course.url}/"><img src="readme/${course.repo}.svg" width="100%" alt="${escapeXml(`${course.name}: ${course.tagline}`)}"></a>`)
  .join("\n")
const readme = join(BASE, "README.md")
const before = readFileSync(readme, "utf8")
const block = /<!-- courses -->[\s\S]*<!-- \/courses -->/
if (!block.test(before)) throw new Error("ב-README.md חסרים הסימנים <!-- courses --> ו-<!-- /courses -->.")
writeFileSync(readme, before.replace(block, () => `<!-- courses -->\n${list}\n<!-- /courses -->`))
