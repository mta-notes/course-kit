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
        `export { render, useMath, SketchError, STYLESHEET } from "./packages/core/src/index.ts"`,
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

// כל בלוק ```sketcode הופך ל-<figure class="sketcode"> עם ה-SVG, בשורה אחת (גם בתוך
// callout, עם ה-> שלו). שורה ריקה הייתה סוגרת את בלוק ה-HTML.
export function drawDiagrams(body, { engine, page, report }) {
  const out = []
  const lines = body.split("\n")
  let count = 0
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
    out.push(prefix + figure(source.join("\n"), `${page.slug.replace(/\W+/g, "-")}-${count}`, { engine, page, report }))
    i = j
  }
  return { body: out.join("\n"), count }
}

// stylesheet: "page": בלי <style> בתוך ה-SVG. עם 7 KB של CSS בכל ציור, הוא היה רוב
// הטקסט של העמודים ושל אינדקס החיפוש. הסגנונות נטענים מ-content/sketcode.css.
function figure(source, key, { engine, page, report }) {
  try {
    const { svg } = engine.render(source, { stylesheet: "page" })
    return `<figure class="sketcode">${uniqueIds(svg, key).replace(/>\s*\n\s*</g, "><").replace(/\n/g, " ")}</figure>`
  } catch (e) {
    const where = e instanceof engine.SketchError && e.line > 0 ? `, שורה ${e.line}: ${source.split("\n")[e.line - 1]?.trim()}` : ""
    report.problems.push(`${page.slug}: ציור ${key.split("-").pop()} לא נוצר (${e.message}${where})`)
    const text = String(e.message).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c])
    return `<div class="sketcode-error">Sketcode: ${text}</div>`
  }
}

// כמה SVG באותו עמוד חולקים מרחב שמות אחד של id (למשל התבנית של hatched), אז לכל
// ציור יש סיומת משלו.
function uniqueIds(svg, key) {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
  for (const id of new Set(ids)) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    svg = svg.replace(new RegExp(`(id="|#)${escaped}(?=["')])`, "g"), `$1${id}-${key}`)
  }
  return svg
}

export const stylesheet = (engine) => `/* scripts/import-notes.mjs כותב את הקובץ: הסגנונות של ציורי Sketcode. */\n${engine.STYLESHEET}\n`
