// האייקון והצבע של אתר, מ-icon ו-color שב-course.ts (createSite ב-theme/site.ts
// קורא לכאן). בלי שניהם האתר נשאר בדיוק כמו בבסיס.
//
// הצבע: הופך ל-secondary (קישורים, כפתורים, סימונים), ל-tertiary ול-highlight, בשני
// המצבים. הגוון למצב כהה מחושב ממנו, וכל גוון מוכהה או מובהר עד שהוא עובר
// ניגודיות 4.5:1 מול הרקע. שאר הגוונים בעיצוב (רצועות, הילה בעמוד הבית) נגזרים
// מ-var(--secondary) ב-CSS, ולכן מתעדכנים לבד.
//
// האייקון: כותבים את quartz/static/logo.svg, שהוא גם הלוגו בראש האתר (custom.scss)
// וגם האייקון בלשונית של הדפדפן (<link rel="icon"> שנוסף כאן, אחרי זה של Quartz,
// ולכן גובר). שלוש צורות:
//   - אמוג'י ("📊"): האמוג'י עצמו, בלי רקע;
//   - אות או שתיים ("ס", "DB"): בלבן, על אריח בצבע האתר;
//   - נתיב לתמונה בריפו של הקורס ("icon.svg", "icon.png"): התמונה כמו שהיא.
// בלי icon, הלוגו של הבסיס (הנוצה), צבוע בצבע האתר אם יש color.
//
// icon.png (בשביל favicon.ico ודפדפנים ישנים) נוצר מהלוגו עם sharp, חוץ מבאייקון
// של טקסט: sharp לא מצייר אמוג'י ועברית נכון, ולכן אז אין icon.png בכלל, תוסף
// ה-favicon של Quartz (שממיר אותו ל-favicon.ico) כבוי, והדפדפן משתמש ב-SVG.
//
// Quartz רץ מתוך תיקיית quartz/ של הקורס (ראו scripts/build.sh), ולכן הנתיבים כאן
// יחסיים אליה: הקבצים הסטטיים ב-quartz/static, והקורס עצמו ב-../

import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { extname, join, resolve } from "node:path"
import type { QuartzTransformerPluginInstance } from "../quartz/plugins/types"
import type { QuartzPluginData } from "../quartz/plugins/vfile"
import { pathToRoot, type FullSlug } from "../quartz/util/path"

const STATIC = resolve("quartz", "static")
const COURSE = resolve("..")

// ---------------------------------------------------------------- צבעים

type RGB = [number, number, number]

function parseHex(hex: string): RGB {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) throw new Error(`color ב-course.ts צריך להיות "#rrggbb", ולא "${hex}".`)
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join("") : match[1]
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as RGB
}

const toHex = (rgb: RGB) => "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")
const mix = (a: RGB, b: RGB, amount: number) => a.map((c, i) => c + (b[i] - c) * amount) as RGB

function luminance(rgb: RGB) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: RGB, b: RGB) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// מזיז את הצבע לכיוון toward בצעדים קטנים עד שהוא קריא על הרקע.
function readable(color: RGB, background: RGB, toward: RGB) {
  let result = color
  for (let step = 0; step < 40 && contrast(result, background) < 4.5; step++) {
    result = mix(result, toward, 0.05)
  }
  return result
}

const WHITE: RGB = [255, 255, 255]
const BLACK: RGB = [0, 0, 0]

export function brandColors(color: string, lightBackground: string, darkBackground: string) {
  const base = parseHex(color)
  const light = readable(base, parseHex(lightBackground), BLACK)
  const dark = readable(mix(base, WHITE, 0.45), parseHex(darkBackground), WHITE)
  const rgba = (rgb: RGB, alpha: number) => `rgba(${rgb.map(Math.round).join(", ")}, ${alpha})`
  return {
    base,
    lightMode: { secondary: toHex(light), tertiary: toHex(mix(light, BLACK, 0.3)), highlight: rgba(light, 0.09) },
    darkMode: { secondary: toHex(dark), tertiary: toHex(mix(dark, WHITE, 0.4)), highlight: rgba(dark, 0.12) },
  }
}

// ---------------------------------------------------------------- אייקון

const escapeXml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

function tile(rgb: RGB, inner: string, label: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${escapeXml(label)}">
  <defs>
    <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${toHex(mix(rgb, WHITE, 0.12))}"/>
      <stop offset="1" stop-color="${toHex(mix(rgb, BLACK, 0.3))}"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="63" height="63" rx="16" fill="url(#tile)"/>
  ${inner}
</svg>
`
}

const QUILL = `<g fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M20 17 L45 47"/>
    <path d="M43 16 C46 25 42 30 34 33"/>
    <path d="M29 35 C21 37 19 42 20 48"/>
  </g>`

// הגופן כאן הוא של המערכת: SVG שמוצג כתמונה לא טוען את הגופנים של האתר.
const FONT = `"Segoe UI", "Arial Hebrew", "Noto Sans Hebrew", system-ui, sans-serif`

const IMAGE_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
}

/** כותב את logo.svg ו-icon.png לפי icon ו-color. מחזיר false אם אין icon.png. */
export async function writeBrandIcon(name: string, icon: string | undefined, color: RGB | undefined) {
  if (!icon && !color) return true
  const purple: RGB = [76, 69, 201]
  const rgb = color ?? purple
  const logo = join(STATIC, "logo.svg")
  const png = join(STATIC, "icon.png")
  const sharp = (await import("sharp")).default
  let raster: Buffer | undefined

  const type = icon ? IMAGE_TYPES[extname(icon).toLowerCase()] : undefined
  if (icon && type) {
    const file = resolve(COURSE, icon)
    if (!existsSync(file)) throw new Error(`icon ב-course.ts: אין קובץ ${icon} בריפו של הקורס.`)
    const data = readFileSync(file)
    raster = data
    writeFileSync(
      logo,
      type === "image/svg+xml"
        ? data
        : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image href="data:${type};base64,${data.toString("base64")}" width="64" height="64" preserveAspectRatio="xMidYMid meet"/></svg>\n`,
    )
  } else if (icon && /\p{Extended_Pictographic}/u.test(icon)) {
    writeFileSync(
      logo,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${escapeXml(name)}"><text x="32" y="34" font-size="52" text-anchor="middle" dominant-baseline="central">${escapeXml(icon)}</text></svg>\n`,
    )
  } else if (icon) {
    const size = [...icon].length > 1 ? 28 : 38
    const text = `<text x="32" y="34" font-family='${FONT}' font-size="${size}" font-weight="800" fill="#ffffff" text-anchor="middle" dominant-baseline="central">${escapeXml(icon)}</text>`
    writeFileSync(logo, tile(rgb, text, name))
  } else {
    const svg = tile(rgb, QUILL, name)
    writeFileSync(logo, svg)
    raster = Buffer.from(svg)
  }

  if (raster) {
    await sharp(raster, { density: 300 }).resize(192, 192, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(png)
    return true
  }
  rmSync(png, { force: true })
  return false
}

/** <link rel="icon"> ל-logo.svg, אחרי זה של Quartz (icon.png), ולכן הדפדפן בוחר בו. */
export const BrandIconLink = (baseUrl: string): QuartzTransformerPluginInstance => {
  // עמוד 404 מוגש בכל כתובת חסרה, ולכן שם הנתיב מוחלט (כמו ב-Head של Quartz).
  const root = new URL(`https://${baseUrl}`).pathname.replace(/\/$/, "")
  return {
    name: "BrandIconLink",
    externalResources() {
      return {
        additionalHead: [
          (page: QuartzPluginData) => {
            const base = page.slug === "404" ? root : pathToRoot((page.slug ?? "index") as FullSlug)
            return <link rel="icon" type="image/svg+xml" href={`${base}/static/logo.svg`} />
          },
        ],
      }
    },
  }
}
