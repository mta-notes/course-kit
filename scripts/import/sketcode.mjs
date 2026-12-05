// ציורי Sketcode: כל בלוק ```sketcode מצויר ל-SVG בתוך העמוד, עם המנוע של Sketcode. כך
// האתר והבנייה ב-GitHub לא צריכים את Sketcode בכלל, והריפו שלו נשאר פרטי. את המנוע
// לוקחים מ-SKETCODE_DIR, ואם הוא לא מוגדר, מ-~/Documents/GitHub/Sketcode.

import { existsSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { homedir, tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

export const hasDiagrams = (lines) => lines.some((line) => /^((?:>\s?)*)\s*```sketcode\s*$/.test(line))

// esbuild של Sketcode אורז את המנוע ואת הנוסחאות (MathJax) לקובץ אחד, כמו שהטסטים שלו עושים.
export async function loadSketcode() {
  const dir = resolve(process.env.SKETCODE_DIR ?? join(homedir(), "Documents/GitHub/Sketcode"))
  if (!existsSync(join(dir, "packages/core/src/index.ts"))) {
    const how = process.env.CI
      ? "ב-GitHub Actions: מגדירים בריפו הקורס secret בשם SKETCODE_DEPLOY_KEY, ומעבירים אותו מ-deploy.yml (build-course.yml)."
      : "הגדירו SKETCODE_DIR לתיקייה של הריפו."
    throw new Error(`אין Sketcode ב-${dir}. ${how}`)
  }
  let esbuild
  try {
    esbuild = createRequire(join(dir, "package.json"))("esbuild")
  } catch {
    throw new Error(`אין node_modules ב-${dir}. הריצו שם npm install.`)
  }
  const outfile = join(tmpdir(), `sketcode-import-${process.pid}.mjs`)
  await esbuild.build({
    stdin: {
      contents: [
        `export { render, useMath, SketchError, STYLESHEET, MATH_SCALE, formulaParts, withDollars } from "./packages/core/src/index.ts"`,
        `export { prepare } from "./packages/math/src/index.ts"`,
      ].join("\n"),
      resolveDir: dir,
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "warning",
  })
  const engine = await import(pathToFileURL(outfile).href)
  rmSync(outfile, { force: true })
  engine.useMath(await engine.prepare())
  return engine
}

// כל בלוק ```sketcode הופך ל-<figure class="sketcode"> עם ה-SVG (בתוך div), ואם יש בו שורת caption,
// עם <figcaption> מתחתיו, ממוספר לפי הסדר בעמוד ("איור 1: …"). הכול בשורה אחת (גם בתוך
// callout, עם ה-> שלו): שורה ריקה הייתה סוגרת את בלוק ה-HTML.
export function drawDiagrams(body, { engine, page, report }) {
  const out = []
  const lines = body.split("\n")
  let count = 0
  const captions = { count: 0 }
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/^((?:>\s?)*)\s*```sketcode\s*$/)
    if (!open) {
      out.push(lines[i])
      continue
    }
    const prefix = open[1]
    const source = []
    let j = i + 1
    for (; j < lines.length; j++) {
      const line = lines[j].slice(prefix.length)
      if (/^\s*```\s*$/.test(line)) break
      source.push(line)
    }
    if (j === lines.length) report.problems.push(`${page.slug}: בלוק sketcode שלא נסגר`)
    count++
    out.push(prefix + figure(source.join("\n"), `${page.slug.replace(/\W+/g, "-")}-${count}`, { engine, page, report, captions }))
    i = j
  }
  return { body: out.join("\n"), count }
}

// stylesheet: "page": בלי <style> בתוך ה-SVG. עם 7 KB של CSS בכל ציור, הוא היה רוב
// הטקסט של העמודים ושל אינדקס החיפוש. הסגנונות נטענים מ-content/sketcode.css.
// description: true: ב-SVG יש <desc> עם תיאור ארוך, הקוד של הציור בלי הערות ובלי שורות
// שרק מסדרות אותו, כך שקורא מסך וסוכן AI יודעים אילו צמתים וקשתות יש בו ולאן הן פונות.
// theme/transforms/diagramText.ts משאיר אותו מחוץ לאינדקס החיפוש ולתיאור של העמוד.
function figure(source, key, { engine, page, report, captions }) {
  try {
    const { svg, width, caption } = engine.render(source, { stylesheet: "page", description: true })
    let drawing = uniqueIds(svg, key)
    let below = ""
    if (caption !== undefined) {
      const label = `איור ${++captions.count}: `
      // אותו מספר גם בשם של הציור (aria-label), כדי שקורא מסך יאמר את מה שכתוב.
      drawing = drawing.replace(/(<svg\b[^>]*? aria-label=")/, `$1${label}`)
      below = figcaption(label, caption, engine)
    }
    // התיבה סביב ה-SVG היא מה שנגללת כשהציור רחב מהעמוד, והכיתוב מחוץ לה. --drawing-width
    // הוא הרוחב הטבעי של הציור, ש-theme/custom.scss לא מקטין בטלפון מתחת לחלק ממנו.
    const box = `<div class="sketcode-drawing" style="--drawing-width:${width}px">${drawing}</div>`
    return `<figure class="sketcode">${box}${below}</figure>`.replace(/>\s*\n\s*</g, "><").replace(/\n/g, " ")
  } catch (e) {
    const where = e instanceof engine.SketchError && e.line > 0 ? `, שורה ${e.line}: ${source.split("\n")[e.line - 1]?.trim()}` : ""
    report.problems.push(`${page.slug}: ציור ${key.split("-").pop()} לא נוצר (${e.message}${where})`)
    return `<div class="sketcode-error">Sketcode: ${escapeHtml(String(e.message))}</div>`
  }
}

// ה-caption לא מצויר ב-SVG: הוא נכתב מתחתיו כטקסט של העמוד. ה-figure הוא HTML בתוך
// ה-Markdown, ולכן remark-math לא רואה את הנוסחאות שבו: Sketcode מצייר אותן, כמו
// packages/web/src/caption.ts שלו.
function figcaption(label, caption, engine) {
  const lines = caption.split("\n").map((line) => captionLine(line, engine))
  return `<figcaption>${label}${lines.join("<br>")}</figcaption>`
}

// שורה אחת של כיתוב: טקסט ונוסחאות. \$ הוא דולר. כמו בכל האתר (theme/transforms/
// bidiDirection.ts), שורה בלי אף אות עברית היא LTR, ושורה שיש בה עברית נשארת RTL גם
// כשהיא מתחילה באנגלית ("BFS מהצומת s"). לכן לא dir="auto", שקובע לפי האות הראשונה.
function captionLine(line, engine) {
  const parts = engine.formulaParts(line) ?? [{ kind: "text", text: line }]
  const html = parts
    .map((part) => (part.kind === "formula" ? formulaSvg(part.box, part.tex, engine.MATH_SCALE) : escapeHtml(engine.withDollars(part.text))))
    .join("")
  return /[֐-׿]/.test(line) ? html : `<span dir="ltr">${html}</span>`
}

// נוסחה כ-SVG משלה, על קו הבסיס של הטקסט שסביבה. המידות ב-box הן ב-em, וה-markup
// באלפיות em. scale: כמה הנוסחה גדולה מהטקסט. היא תמונה ששמה ה-TeX שלה, אחרת קורא
// מסך אומר באמצע הכיתוב רק "תמונה".
function formulaSvg({ markup, width, height, depth }, tex, scale) {
  const em = (n) => `${n * scale}em`
  const view = `0 ${-height * 1000} ${width * 1000} ${(height + depth) * 1000}`
  const name = `role="img" aria-label="${escapeAttribute(tex)}"`
  const size = `width="${em(width)}" height="${em(height + depth)}" style="vertical-align:${em(-depth)}"`
  return `<svg xmlns="http://www.w3.org/2000/svg" ${name} viewBox="${view}" fill="currentColor" overflow="visible" ${size}>${markup}</svg>`
}

const escapeHtml = (text) => text.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c])

// טקסט בתוך תכונה שבמירכאות: גם המירכאות עצמן.
const escapeAttribute = (text) => escapeHtml(text).replace(/"/g, "&quot;")

// כמה SVG באותו עמוד חולקים מרחב שמות אחד של id (התבנית של hatched, ה-<desc> של שני
// ציורים זהים), אז לכל ציור יש סיומת משלו, ב-id ובכל מה שמפנה אליו.
function uniqueIds(svg, key) {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
  for (const id of new Set(ids)) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    svg = svg.replace(new RegExp(`(id="|aria-describedby="|#)${escaped}(?=["')])`, "g"), `$1${id}-${key}`)
  }
  return svg
}

export const stylesheet = (engine) => `/* scripts/import-notes.mjs כותב את הקובץ: הסגנונות של ציורי Sketcode. */\n${engine.STYLESHEET}\n`
