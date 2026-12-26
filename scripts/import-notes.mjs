// מייבא את הסיכומים מכספת Obsidian לתיקייה content/ של קורס. זה הסקריפט היחיד לכל
// הקורסים; מה שמיוחד לקורס כתוב ב-import.config.mjs שבשורש הריפו שלו.
//
//   node scripts/import-notes.mjs <שורש הקורס> [תיקיית הכספת]
//   node scripts/import-notes.mjs <שורש הקורס> --if-in-repo
//
// מריצים אותו דרך scripts/import-notes.mjs של הקורס, שמושך את הבסיס. הכספת היא הארגומנט,
// ואם לא נתנו אחד, NOTES_DIR, ואם גם הוא לא מוגדר, vault ב-import.config.mjs.
//
// הוא בונה מחדש את כל התיקיות שב-content/ (העמודים ו-images): כותב רק קובץ שהשתנה, ומוחק
// את מה שכבר לא באתר. ב-content/index.md הוא לא נוגע. לכן את content/ לא עורכים ביד:
// עורכים בכספת ומייבאים מחדש.
//
// כספת בתוך ריפו הקורס (<קורס>-notes/): הבנייה (build.sh, dev.sh) מריצה את הייבוא בעצמה, עם
// --if-in-repo, שלא עושה כלום כשהכספת מחוץ לריפו. content/ לא נשמר ב-Git
// (scripts/import/repo.mjs), וכל עמוד זוכר מאיזה קובץ בא (sourceFile, ל"לערוך את העמוד"
// ול"ללמוד עם AI") ומתי הקובץ השתנה (modified).
//
// מבנה הכספת (ההסבר המלא ב-GUIDE.md): נושא הוא תיקייה "א - שם הנושא", וחלק הוא קובץ
// "NN - שם החלק.md" בתוכה, עם מספר רציף בכל הקורס, שנפתח כך:
//
//   ---
//   publish: true
//   url: basics/05-data-types
//   description: "משפט אחד על הפרק."   (לא חובה)
//   ---
//   # חלק 5: טיפוסי נתונים
//
// מה הוא עושה לכל חלק עם publish: true:
//   - "# חלק N: שם" הופך ל-title, ושם הנושא (בלי האות) ל-group;
//   - מתקן קישורים של Obsidian לכתובות באתר. קישור לחלק שלא באתר נשאר טקסט;
//   - מוריד הערות לעצמך, ==🔴…==, ומתקן דברים ש-Obsidian סולח עליהם והאתר לא;
//   - מצייר בלוקי ```sketchbit, וגם ![[פתק]] שהפתק שלו הוא רק בלוקי sketchbit (embeds.mjs);
//   - מעתיק את התמונות שהעמודים מציגים ל-content/images, ואת callout-studio-quartz.md.
//     ב-SVG שיש לו viewBox הוא מסיר את width ו-height מהתג <svg>, כדי שהציור ימלא את התיבה שלו
//     ולא ייחתך (fitSvgToBox, למטה);
//
// import.config.mjs (export default {…}), הכול לא חובה חוץ מ-vault:
//   vault          תיקיית הכספת; ~ בהתחלה היא תיקיית הבית, ונתיב יחסי הוא משורש הקורס.
//   examples       "inline" או "files": דוגמאות ממוספרות (scripts/import/examples.mjs).
//   linkReferences true: "בפרק 3", "בסעיף 2.7" ו"בדוגמה 1.5" בטקסט הופכים לקישורים.
//   rewrites       { <נושא ה-url>: [[מה שבכספת, מה שעולה לאתר], …] }.
//   related        "ראו גם" בסוף כל עמוד: { "נושא/עמוד": [[עמוד, כותרת או null, טקסט, למה], …] }.
//   placeholders   עמוד זמני לנושא בלי חלק מפורסם: { <נושא ה-url>: { page, title, description, body } }.
//
// בסוף הוא מדפיס "לידיעה" ו"בעיות שמונעות פרסום". עם בעיה הוא יוצא עם קוד 1. כספת בלי
// אף חלק מפורסם (למשל נתיב שגוי) לא מוחקת את content/.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { embedNotes } from "./import/embeds.mjs"
import { exercisesFrontmatter, inlineExamples, replaceExamples, unusedExamples } from "./import/examples.mjs"
import { fixLinks, indexHeadings, keyOf, linkReferences, relatedSection, resolveKeys } from "./import/links.mjs"
import { compactHtml, obsidianOnly, outsideCode, removeNotes } from "./import/markdown.mjs"
import { hideGenerated, lastChange, vaultInRepo } from "./import/repo.mjs"
import { drawDiagrams, hasDiagrams, loadSketchBit, stylesheet } from "./import/sketchbit.mjs"
import { checkOrder, compareSlugs, readBook } from "./import/vault.mjs"

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

if (!process.argv[2]) fail("שימוש: node scripts/import-notes.mjs <שורש הקורס> [תיקיית הכספת]")
const course = resolve(process.argv[2])
const content = join(course, "content")
if (!existsSync(content)) fail(`אין תיקיית content ב-${course}.`)
const configFile = join(course, "import.config.mjs")
if (!existsSync(configFile)) fail(`אין import.config.mjs ב-${course}.`)
const config = (await import(pathToFileURL(configFile).href)).default
const forBuild = process.argv[3] === "--if-in-repo"
const given = forBuild ? undefined : (process.argv[3] ?? process.env.NOTES_DIR)
const source = given ?? config.vault
if (forBuild && !source) process.exit(0)
if (!source) fail("לא ידוע איפה הכספת: העבירו תיקייה, הגדירו NOTES_DIR, או כתבו vault ב-import.config.mjs.")
// נתיב שהועבר לסקריפט יחסי לתיקייה הנוכחית, ו-vault שב-import.config.mjs לשורש הקורס.
const vault = resolve(given === undefined ? course : ".", source.replace(/^~(?=\/)/, homedir()))
const inRepo = vaultInRepo(course, vault)
if (forBuild && !inRepo) process.exit(0)
if (!existsSync(vault)) fail(`אין כספת ב-${vault}. content/ לא שונה.`)

const report = { problems: [], warnings: [], notes: [], pending: new Set() }

// ---------------------------------------------------------------- הכספת

const book = readBook(vault, report)
embedNotes(book, vault, report) // ![[פתק של ציורים]] הופך לציורים עצמם, לפני כל השאר

// rewrites: כל אחד חייב להימצא בדיוק פעם אחת בנושא (בכל חלקיו, גם אלה שלא מתפרסמים).
for (const [slug, rewrites] of Object.entries(config.rewrites ?? {})) {
  const topic = book.find((t) => t.slug === slug)
  if (!topic) {
    report.notes.push(`rewrites: אין נושא ${slug} בכספת`)
    continue
  }
  for (const [from, to] of rewrites) {
    const counts = topic.parts.map((part) => part.lines.join("\n").split(from).length - 1)
    const total = counts.reduce((a, b) => a + b, 0)
    if (total !== 1) {
      report.problems.push(`${topic.folder}: rewrite נמצא ${total} פעמים במקום פעם אחת, "${from.slice(0, 50)}…"`)
      continue
    }
    const part = topic.parts[counts.indexOf(1)]
    part.lines = part.lines.join("\n").replace(from, () => to).split("\n")
  }
}

for (const part of book.flatMap((topic) => topic.parts)) {
  part.examples = new Map() // "3" או "1.5" → ה-id של הדוגמה בעמוד
  part.exercises = []
  if (config.examples === "inline") inlineExamples(part)
}
const examplePages = indexHeadings(book, config)

// ---------------------------------------------------------------- מה שמתפרסם

if (!book.some((topic) => topic.parts.some((part) => part.published))) {
  for (const problem of report.problems) console.error(`  - ${problem}`)
  fail(`לא נמצא אף חלק עם publish: true ב-${vault}. מצפים לתיקיות "א - שם נושא" עם קבצים "NN - שם חלק.md". content/ לא שונה.`)
}

const placeholders = config.placeholders ?? {}
for (const slug of Object.keys(placeholders)) {
  if (!book.some((topic) => topic.slug === slug)) report.warnings.push(`placeholders: אין תיקיית נושא ${slug}`)
}

// אלה אותם אובייקטים כמו ב-book, כך שהקישורים יכולים להשוות ביניהם. נושא בלי חלק מפורסם
// מקבל את העמוד הזמני שלו, אם יש.
const topics = book
  .map((topic) => {
    const pages = topic.parts.filter((part) => part.published)
    const placeholder = placeholders[topic.slug]
    if (!pages.length && placeholder) {
      pages.push({
        placeholder: true,
        slug: `${topic.slug}/${placeholder.page}`,
        title: placeholder.title,
        description: placeholder.description,
        lines: placeholder.body,
        exercises: [],
      })
    }
    return { topic, pages }
  })
  .filter(({ pages }) => pages.length)

const pages = topics.flatMap((t) => t.pages)
checkOrder(pages, report)
const slugs = new Set(pages.map((page) => page.slug))
const siteNumber = new Map([...slugs].sort(compareSlugs).map((slug, i) => [slug, i + 1]))
const byKey = new Map()
if (config.related || config.placeholders) {
  for (const page of pages) {
    if (byKey.has(keyOf(page.slug))) report.problems.push(`שני עמודים עם אותה כתובת בלי המספר, ${keyOf(page.slug)}`)
    byKey.set(keyOf(page.slug), page)
  }
  for (const key of Object.keys(config.related ?? {})) if (!byKey.has(key)) report.problems.push(`related: אין עמוד ${key}`)
}

// ---------------------------------------------------------------- תמונות

const images = new Map() // שם → נתיב בכספת
let vaultFiles // כל הקבצים בכספת (בלי תיקיות נסתרות), נקרא כשמחפשים תמונה ראשונה

function findInVault(name) {
  vaultFiles ??= readdirSync(vault, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !/(^|\/)\.[^/]+(\/|$)/.test(entry.parentPath.slice(vault.length)))
    .map((entry) => join(entry.parentPath, entry.name))
  // macOS שומר שמות בעברית לפעמים מפורקים (NFD), אז משווים בצורה אחת.
  return vaultFiles.filter((path) => basename(path).normalize() === name.normalize())
}

// ![[שם]] או ![](נתיב): מחפשים את הקובץ בכל הכספת לפי השם שלו, ומעתיקים אותו
// ל-content/images. תמונה בצורה ![](נתיב) הופכת ל-![[שם]], כי הנתיב שבכספת לא קיים באתר.
function collectImages(text, line, page) {
  const bar = /^\s*(>\s*)*\|/.test(line) ? "\\|" : "|"
  const add = (file) => {
    let name = file.trim()
    try {
      name = decodeURI(name)
    } catch {}
    name = basename(name)
    const found = findInVault(name)
    if (found.length === 0) report.problems.push(`${page.slug}: תמונה חסרה, ${name}`)
    else if (found.length > 1) report.problems.push(`${page.slug}: כמה קבצים בשם ${name} בכספת`)
    else images.set(name, found[0])
    return name
  }
  return text
    .replace(/!\[\[([^\]|#]+)(\|[^\]]*)?\]\]/g, (all, file) => {
      add(file.replace(/\\$/, ""))
      return all
    })
    .replace(/!\[([^\]]*)\]\((?![a-z]+:)<?([^)>]+)>?\)/g, (all, alt, path) => `![[${add(path)}${alt ? `${bar}${alt}` : ""}]]`)
}

// ---------------------------------------------------------------- כתיבת העמודים

const engine = pages.some((page) => hasDiagrams(page.lines)) ? await loadSketchBit(course) : null

if (inRepo) hideGenerated(course)

// כל תיקייה ב-content/ נוצרת כאן (עמודים ו-images), כך שחלק שהפסיק להתפרסם נמחק מהאתר.
// לא מוחקים אותן מראש: כותבים רק קובץ שהשתנה, ובסוף מוחקים את מה שלא נכתב (stale).
// כך התצוגה המקומית (Quartz, שבונה מחדש כשמשהו ב-content/ משתנה) לא רואה אתר חצי כתוב.
const stale = new Set(
  readdirSync(content, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => filesUnder(join(content, entry.name))),
)

// כל הקבצים שבתיקייה, בכל עומק.
function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

// כותב את הקובץ רק אם התוכן שלו שונה ממה שכבר שם, ומסמן שהוא עדיין חלק מהאתר.
function writeIfChanged(file, data) {
  stale.delete(file)
  const bytes = Buffer.from(data)
  if (existsSync(file) && readFileSync(file).equals(bytes)) return
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, bytes)
}

// מוחק את הקבצים שלא נכתבו הפעם, ואת התיקיות שנשארו ריקות.
function removeStale() {
  for (const file of stale) rmSync(file, { force: true })
  for (const entry of readdirSync(content, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(join(content, entry.name))
  }
}

function removeEmptyDirs(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(join(dir, entry.name))
  }
  if (!readdirSync(dir).length) rmSync(dir, { recursive: true, force: true })
}

const yamlString = (s) => JSON.stringify(s)
const examplesDir = join(course, "examples")
let diagrams = 0
let stepped = 0

for (const { topic, pages } of topics) {
  for (const page of pages) {
    const context = { book, topic, page, slugs, byKey, examplePages, siteNumber, report }
    let body = page.lines.join("\n")
    body = compactHtml(body)
    body = obsidianOnly(body)
    body = removeNotes(body, page, report)
    if (config.examples === "files" && !page.placeholder) body = replaceExamples(body, { dir: examplesDir, topic, page, report })
    body = page.placeholder ? resolveKeys(body, context) : outsideCode(body, (text, line) => fixLinks(text, line, context))
    if (config.linkReferences && !page.placeholder) {
      body = outsideCode(body, (text, line) => linkReferences(text, line, context), { skipHeadings: true })
    }
    body = outsideCode(body, (text, line) => collectImages(text, line, page))
    if (engine) {
      const drawn = drawDiagrams(body, { engine, page, report })
      body = drawn.body
      diagrams += drawn.count
      stepped += drawn.steps
    }
    body = body.replace(/\n{3,}/g, "\n\n").trim()
    if (config.related && !page.placeholder) body += relatedSection({ related: config.related, ...context })

    const front = ["---", `title: ${yamlString(page.title)}`, `group: ${yamlString(topic.title)}`, `topic: ${topic.n}`]
    if (page.description) front.push(`description: ${yamlString(page.description)}`)
    if (inRepo) {
      // עמוד זמני (placeholders) לא בא מהכספת אלא מ-import.config.mjs.
      const file = page.placeholder ? "import.config.mjs" : `${inRepo}/${page.folder}/${page.file}.md`
      front.push(`sourceFile: ${yamlString(file)}`)
      const modified = lastChange(course, file)
      if (modified) front.push(`modified: ${yamlString(modified)}`)
    }
    front.push(...exercisesFrontmatter(page.exercises), "---", "")
    writeIfChanged(join(content, `${page.slug}.md`), front.join("\n") + "\n" + body + "\n")
  }
}

// Quartz מציג ![[ציור.svg]] בתוך <object>, והציור שבו צריך להתמלא את התיבה. כשב-<svg> יש
// width ו-height קבועים (900 ו-476, למשל), דפדפן שלא מתאים אותו לתיבה מצייר אותו בגודל הזה,
// והתיבה חותכת אותו בצד ובתחתית. בלי שני הערכים ה-viewBox קובע את היחס והציור ממלא את התיבה,
// בכל דפדפן. רק כשיש viewBox, כי בלעדיו אין ממה לחשב יחס; וה-width של התיבה עצמה
// (![[ציור.svg|alt|700]]) נשאר כמו שהוא.
function fitSvgToBox(svg) {
  return svg.replace(/<svg\b[^>]*>/, (tag) =>
    /\sviewBox\s*=/.test(tag) ? tag.replace(/\s(?:width|height)\s*=\s*("[^"]*"|'[^']*')/g, "") : tag,
  )
}

for (const [name, path] of images) {
  const target = join(content, "images", name)
  if (/\.svg$/i.test(name)) writeIfChanged(target, fitSvgToBox(readFileSync(path, "utf8")))
  else writeIfChanged(target, readFileSync(path))
}
removeStale()

// הסגנונות של כל הציורים, מאותו מנוע שצייר אותם (theme/transforms/diagramStylesheet.ts טוען
// אותם), והנגן של בלוקים עם שלבים, רק בקורס שיש בו כאלה (theme/transforms/diagramSteps.ts).
if (engine) writeIfChanged(join(content, "sketchbit.css"), stylesheet(engine, { steps: stepped > 0 }))
else rmSync(join(content, "sketchbit.css"), { force: true })
if (stepped) writeIfChanged(join(content, "sketchbit-steps.min.js"), engine.player)
else rmSync(join(content, "sketchbit-steps.min.js"), { force: true })

// ההגדרות של Callout Studio (צבעים, אייקונים), שהתוסף שלו ל-Quartz קורא בבנייה.
// התוסף ב-Obsidian כותב את הקובץ בשורש הכספת מחדש בכל שינוי בתיבות.
const studio = "callout-studio-quartz.md"
if (existsSync(join(vault, studio))) writeIfChanged(join(content, studio), readFileSync(join(vault, studio)))
else if (existsSync(join(content, studio))) report.problems.push(`לא נמצא ${studio} בכספת, אבל באתר יש אחד: תיבות ההבלטה יפסיקו להתעדכן`)

if (config.examples === "files") unusedExamples(examplesDir, book, examplePages, report)

// ---------------------------------------------------------------- סיכום

const exercises = pages.reduce((sum, page) => sum + page.exercises.length, 0)
const counts = [`${pages.length} עמודים`, diagrams && `${diagrams} ציורים`, exercises && `${exercises} דוגמאות`, `${images.size} תמונות`]
console.log(`יובאו ${topics.length} נושאים: ${counts.filter(Boolean).join(", ")}.`)
const list = (title, items) => {
  if (!items.length) return
  console.log(`\n${title}:`)
  for (const item of items) console.log(`  - ${item}`)
}
list("קישורים לחלקים שעוד לא באתר נשארו טקסט (יהפכו לקישורים כשהחלקים יתפרסמו)", [...report.pending].sort((a, b) => a.localeCompare(b, "he", { numeric: true })))
list("לידיעה", [...report.warnings, ...report.notes])
list(`${report.problems.length} בעיות שמונעות פרסום`, report.problems)
if (report.problems.length) process.exitCode = 1
