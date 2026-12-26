// ציורי SketchBit: כל בלוק ```sketchbit מצויר ל-SVG בתוך העמוד, עם המנוע של SketchBit. כך
// האתר והבנייה ב-GitHub לא צריכים את SketchBit בכלל, והריפו שלו נשאר פרטי. את המנוע
// לוקחים מ-ENGINE_DIR, ואם הוא לא מוגדר, מ-~/Documents/GitHub/SketchBit/engine.
//
// הגופן: ציור נכתב בגופן הקוד של האתר (--codeFont), והגודל של כל תיבה בו נקבע לפי הרוחב של
// הטקסט שבה. ב-Node אין דפדפן שימדוד, ולכן המנוע מודד בקובצי הגופן עצמם, אלה שהאתר מגיש
// (@sketchbit/fonts): לפי כללי ה-@font-face ב-theme/custom.scss וב-overrides/custom.scss של
// הקורס, ובאותו סדר שהדפדפן בוחר בו גופן לכל אות. הגופן נכתב על ה-SVG, כך שהוא מצויר בדיוק
// במה שנמדד. תו שאין לו קובץ באתר מצויר בגופן של המערכת, ונכנס ל"לידיעה".

import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

// השורה שפותחת בלוק של ציור: sketchbit, או הקיצורים sk ו-skb (BLOCK_NAMES של SketchBit).
const FENCE = /^((?:>\s?)*)\s*```(?:sketchbit|skb|sk)\s*$/

export const hasDiagrams = (lines) => lines.some((line) => FENCE.test(line))

// esbuild של SketchBit אורז את המנוע, את הנוסחאות (MathJax) ואת המדידה בגופנים לקובץ אחד, כמו
// שהטסטים שלו עושים. HarfBuzz ו-wawoff2 (של המדידה) טוענים WebAssembly מהתיקייה שלהם, ולכן
// הם נשארים מחוץ לקובץ, והקובץ נכתב בתוך SketchBit, כדי שימצא אותם ב-node_modules שלו.
export async function loadSketchBit(course) {
  const dir = resolve(process.env.ENGINE_DIR ?? join(homedir(), "Documents/GitHub/SketchBit/engine"))
  if (!existsSync(join(dir, "packages/core/src/index.ts"))) {
    const how = process.env.CI
      ? "ב-GitHub Actions: מגדירים בריפו הקורס secret בשם ENGINE_DEPLOY_KEY, ומעבירים אותו מ-deploy.yml (build-course.yml)."
      : "הגדירו ENGINE_DIR לתיקייה של הריפו."
    throw new Error(`אין SketchBit ב-${dir}. ${how}`)
  }
  for (const [path, what] of [
    ["packages/fonts/src/index.ts", "packages/fonts"],
    ["packages/web/src/steps/markup.ts", "שלבים, packages/web/src/steps"],
  ]) {
    if (!existsSync(join(dir, path))) {
      throw new Error(`ה-SketchBit שב-${dir} ישן מדי (אין בו ${what}). משכו את הגרסה האחרונה והריצו שם npm install.`)
    }
  }
  let esbuild
  try {
    esbuild = createRequire(join(dir, "package.json"))("esbuild")
  } catch {
    throw new Error(`אין node_modules ב-${dir}. הריצו שם npm install.`)
  }
  const cache = join(dir, "node_modules/.cache")
  mkdirSync(cache, { recursive: true })
  const outfile = join(cache, `sketchbit-import-${process.pid}.mjs`)
  await esbuild.build({
    stdin: {
      contents: [
        `export { render, useMath, SketchError, STYLESHEET, MATH_SCALE, formulaParts, withDollars } from "./packages/core/src/index.ts"`,
        `export { prepare } from "./packages/math/src/index.ts"`,
        `export { fontMeasure, familyNames } from "./packages/fonts/src/index.ts"`,
        `export { stepsMarkup } from "./packages/web/src/steps/markup.ts"`,
        `export { STEPS_CSS } from "./packages/web/src/steps/css.ts"`,
      ].join("\n"),
      resolveDir: dir,
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    external: ["harfbuzzjs", "wawoff2"],
    outfile,
    logLevel: "warning",
  })
  let engine
  try {
    engine = { ...(await import(pathToFileURL(outfile).href)) }
  } finally {
    rmSync(outfile, { force: true })
  }
  // גרסה שבה הנגן עוד לא נקרא sketchbit-steps: העיצוב והנגן כאן לא היו מוצאים אותו ב-HTML.
  if (!engine.STEPS_CSS.includes(".sketchbit-steps")) {
    throw new Error(`ה-SketchBit שב-${dir} ישן מדי (אין בו sketchbit-steps). משכו את הגרסה האחרונה והריצו שם npm install.`)
  }
  engine.useMath(await engine.prepare())
  const { family, faces } = siteFonts(course, engine.familyNames)
  const fonts = await engine.fontMeasure(faces, family)
  const player = await stepsPlayer(esbuild, dir)
  return { ...engine, font: family, measure: fonts.measure, missing: fonts.missing, player }
}

// הנגן של בלוק עם שלבים (sketchbit-steps.min.js), מאותו קוד מקור ובאותן הגדרות כמו
// ב-npm run build:web של SketchBit. הוא נבנה כאן ולא נלקח מ-packages/web/dist, כי dist לא
// נשמר ב-Git, ובבנייה ב-GitHub אין אותו. scripts/import-notes.mjs כותב אותו ל-content/,
// ו-theme/transforms/diagramSteps.ts מגיש אותו לעמודים שיש בהם שלבים.
async function stepsPlayer(esbuild, dir) {
  const built = await esbuild.build({
    entryPoints: [join(dir, "packages/web/src/steps/auto.ts")],
    bundle: true,
    format: "iife",
    globalName: "SketchBitSteps",
    minify: true,
    target: "es2021",
    write: false,
    logLevel: "warning",
  })
  return built.outputFiles[0].text
}

// הגופן של הציורים (--codeFont) והקבצים של המשפחות שבו, מכללי ה-@font-face של האתר: של הבסיס,
// ואחריהם של הקורס (overrides/custom.scss), שגובר עליהם. src: "static/…" הוא קובץ ב-static/
// של הקורס (overrides/static) או של הבסיס (theme/static), כמו באתר עצמו.
function siteFonts(course, familyNames) {
  const theme = fileURLToPath(new URL("../../theme/", import.meta.url))
  const own = join(course, "overrides")
  const sheets = [{ file: join(theme, "custom.scss"), statics: [join(theme, "static")] }]
  if (existsSync(join(own, "custom.scss"))) {
    sheets.push({ file: join(own, "custom.scss"), statics: [join(own, "static"), join(theme, "static")] })
  }
  let family
  const faces = []
  for (const { file, statics } of sheets) {
    // בלי הערות: /* … */, ו-// עד סוף השורה (לא ה-// של https://).
    const scss = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1")
    for (const [, rule] of scss.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const face = fontFace(rule, statics)
      if (face) faces.push(face)
    }
    for (const [, value] of scss.matchAll(/--codeFont\s*:\s*([^;]+);/g)) family = value.replace(/\s+/g, " ").trim()
  }
  if (!family) throw new Error("לא נמצא --codeFont ב-theme/custom.scss: זה הגופן של ציורי SketchBit.")
  const names = familyNames(family).map((name) => name.toLowerCase())
  return { family, faces: faces.filter((face) => names.includes(face.family.toLowerCase())) }
}

// כלל @font-face אחד, כמו ש-@sketchbit/fonts מקבל אותו.
function fontFace(rule, statics) {
  const get = (name) => rule.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].replace(/\s+/g, " ").trim()
  const family = get("font-family")?.replace(/^(["'])(.*)\1$/, "$2")
  const url = get("src")?.match(/url\(\s*["']?([^"')]+)["']?\s*\)/)?.[1]
  if (!family || !url?.startsWith("static/")) return null
  const file = statics.map((dir) => join(dir, url.slice("static/".length))).find((path) => existsSync(path))
  if (!file) throw new Error(`הקובץ של הגופן ${family} לא נמצא: ${url}`)
  const weights = (get("font-weight") ?? "400").split(" ").map((w) => ({ normal: 400, bold: 700 })[w] ?? Number(w))
  return {
    family,
    file,
    unicodeRange: get("unicode-range"),
    weight: weights.length > 1 ? [weights[0], weights[1]] : weights[0],
    style: /italic|oblique/.test(get("font-style") ?? "") ? "italic" : "normal",
  }
}

// כל בלוק ```sketchbit הופך ל-<figure class="sketchbit"> עם ה-SVG (בתוך div), ואם יש בו שורת caption,
// עם <figcaption> מתחתיו, ממוספר לפי הסדר בעמוד ("איור 1: …"). הכול בשורה אחת (גם בתוך
// callout, עם ה-> שלו): שורה ריקה הייתה סוגרת את בלוק ה-HTML. steps: כמה מהבלוקים הם
// בלוקים עם שלבים (שורות step), שהעמוד צריך בשבילם את הנגן.
export function drawDiagrams(body, { engine, page, report }) {
  const out = []
  const lines = body.split("\n")
  let count = 0
  const captions = { count: 0 }
  const stepped = { count: 0 }
  const unfonted = new Set()
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(FENCE)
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
    if (j === lines.length) report.problems.push(`${page.slug}: בלוק sketchbit שלא נסגר`)
    count++
    const key = `${page.slug.replace(/\W+/g, "-")}-${count}`
    out.push(prefix + figure(source.join("\n"), key, { engine, page, report, captions, stepped, unfonted }))
    i = j
  }
  if (unfonted.size) {
    report.notes.push(`${page.slug}: אין באתר גופן ל-${[...unfonted].join(" ")} שבציורים. הם מצוירים בגופן של המערכת, והרוחב שלהם הוא הערכה`)
  }
  return { body: out.join("\n"), count, steps: stepped.count }
}

// הטקסט שבציור, כמו שהוא מצויר (בלי ה-<desc>, שהוא הקוד שלו).
const drawnText = (svg) =>
  [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
    .map(([, inner]) => inner.replace(/<[^>]*>/g, ""))
    .join(" ")
    .replace(/&(lt|gt|quot|amp);/g, (_, name) => ({ lt: "<", gt: ">", quot: '"', amp: "&" })[name])

// stylesheet: "page": בלי <style> בתוך ה-SVG. עם 7 KB של CSS בכל ציור, הוא היה רוב
// הטקסט של העמודים ושל אינדקס החיפוש. הסגנונות נטענים מ-content/sketchbit.css.
// description: true: ב-SVG יש <desc> עם תיאור ארוך, הקוד של הציור בלי הערות ובלי שורות
// שרק מסדרות אותו, כך שקורא מסך וסוכן AI יודעים אילו צמתים וקשתות יש בו ולאן הן פונות.
// theme/transforms/diagramText.ts משאיר אותו מחוץ לאינדקס החיפוש ולתיאור של העמוד.
// font ו-measure: הגופן של האתר, והמדידה בקבצים שלו (loadSketchBit).
function figure(source, key, { engine, page, report, captions, stepped, unfonted }) {
  try {
    const { font, measure } = engine
    const result = engine.render(source, { stylesheet: "page", description: true, font, measure })
    const { svg, width, caption, steps } = result
    const pictures = steps ? steps.pictures.map((picture) => picture.svg) : [svg]
    for (const char of engine.missing(drawnText(pictures.join(" ")))) unfonted.add(char)
    if (steps) {
      stepped.count++
      steps.pictures.forEach((picture, i) => {
        if (picture.error) report.problems.push(`${page.slug}: ציור ${key.split("-").pop()}, שלב ${i + 1} לא נוצר (${why(picture.error, source, engine)})`)
      })
    }
    let drawing = steps ? stepsHtml(result, source, key, engine) : uniqueIds(svg, key)
    let below = ""
    if (caption !== undefined) {
      const label = `איור ${++captions.count}: `
      // אותו מספר גם בשם של הציור (aria-label), כדי שקורא מסך יאמר את מה שכתוב. בבלוק עם
      // שלבים: בשם של התמונה של כל שלב (svg.sk), ולא בנוסחאות שבטקסט שלו.
      const named = steps ? /(<svg\b[^>]*? class="sk"[^>]*? aria-label=")/g : /(<svg\b[^>]*? aria-label=")/
      drawing = drawing.replace(named, `$1${label}`)
      below = figcaption(label, caption, engine)
    }
    // התיבה סביב ה-SVG היא מה שנגללת כשהציור רחב מהעמוד, והכיתוב מחוץ לה. --drawing-width
    // הוא הרוחב הטבעי של הציור, ש-theme/custom.scss לא מקטין בטלפון מתחת לחלק ממנו. לנגן
    // של בלוק עם שלבים יש מקום משלו, והוא מקטין את הציורים לרוחב העמוד בעצמו.
    const box = steps ? drawing : `<div class="sketchbit-drawing" style="--drawing-width:${width}px">${drawing}</div>`
    const classes = steps ? "sketchbit sketchbit-stepped" : "sketchbit"
    return `<figure class="${classes}">${box}${below}</figure>`.replace(/>\s*\n\s*</g, "><").replace(/\n/g, " ")
  } catch (e) {
    report.problems.push(`${page.slug}: ציור ${key.split("-").pop()} לא נוצר (${why(e, source, engine)})`)
    return `<div class="sketchbit-error">SketchBit: ${escapeHtml(String(e.message))}</div>`
  }
}

// למה ציור (או שלב שלו) לא נוצר: ההודעה, והשורה בקוד שלו אם היא ידועה.
function why(error, source, engine) {
  const where = error instanceof engine.SketchError && error.line > 0 ? `, שורה ${error.line}: ${source.split("\n")[error.line - 1]?.trim()}` : ""
  return `${error.message}${where}`
}

// בלוק עם שלבים (שורות step): התמונה של כל שלב והטקסט שלו, וסרגל הכפתורים של הנגן, כמו
// ש-SketchBit כותב אותם (stepsMarkup). בלי הנגן (theme/transforms/diagramSteps.ts), ובהדפסה,
// כל השלבים מוצגים זה מתחת לזה, עם המספר והטקסט שלהם. key: הסיומת של ה-id בציורים, כמו
// ב-uniqueIds. הטקסט של שלב בלי dir="auto": כמו בכיתוב (captionLine), טקסט שיש בו עברית
// נשאר RTL גם כשהוא מתחיל באנגלית, וטקסט באנגלית בלבד מקבל ltr מ-theme/transforms/bidiDirection.ts.
function stepsHtml(result, source, key, engine) {
  const html = engine.stepsMarkup(result, source, { id: key })
  return html.replace(/(<figcaption class="sketchbit-step-text"[^>]*?) dir="auto"/g, "$1")
}

// ה-caption לא מצויר ב-SVG: הוא נכתב מתחתיו כטקסט של העמוד. ה-figure הוא HTML בתוך
// ה-Markdown, ולכן remark-math לא רואה את הנוסחאות שבו: SketchBit מצייר אותן, כמו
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

// הסגנונות של הציורים, ובקורס שיש בו בלוק עם שלבים גם של הנגן (STEPS_CSS). הנגן מוסיף
// אותם לעמוד בעצמו, אבל רק כשהוא נטען: כאן הם גם בלי סקריפט, כדי שהשלבים יוצגו זה מתחת
// לזה כמו ש-SketchBit מתכנן, וגם בהדפסה.
export const stylesheet = (engine, { steps = false } = {}) =>
  `/* scripts/import-notes.mjs כותב את הקובץ: הסגנונות של ציורי SketchBit. */\n${engine.STYLESHEET}\n${steps ? `${engine.STEPS_CSS.trim()}\n` : ""}`
