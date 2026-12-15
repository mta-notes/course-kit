// בתצוגה המקומית (scripts/dev.sh): מייבא מחדש את content/ מהכספת בכל פעם שמשהו בה נשמר,
// ו-Quartz, שעוקב אחרי content/, מרענן את הדפדפן. כך מה שכותבים ב-Obsidian מופיע באתר
// המקומי בלי להריץ שום דבר ביד.
//
//   node scripts/watch-notes.mjs <שורש הקורס>
//
// עוקב רק אחרי כספת שבתוך ריפו הקורס (כמו --if-in-repo של הייבוא), ולא אחרי .obsidian/,
// שבו Obsidian שומר הגדרות כל הזמן. כמה שמירות קרובות הן ייבוא אחד; שמירה בזמן ייבוא
// מחכה לסופו ומייבאת שוב. הוא נסגר לבד כשהתצוגה (התהליך שהפעיל אותו) נסגרת.

import { spawn } from "node:child_process"
import { existsSync, watch } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { vaultInRepo } from "./import/repo.mjs"

const WAIT_MS = 500 // כמה לחכות אחרי השמירה האחרונה לפני הייבוא

const course = resolve(process.argv[2] ?? ".")
const importer = join(dirname(fileURLToPath(import.meta.url)), "import-notes.mjs")

// הכספת, כמו שהייבוא מוצא אותה: vault ב-import.config.mjs, יחסי לשורש הקורס.
async function findVault() {
  const configFile = join(course, "import.config.mjs")
  if (!existsSync(configFile)) return null
  const config = (await import(pathToFileURL(configFile).href)).default
  if (!config.vault) return null
  const vault = resolve(course, config.vault.replace(/^~(?=\/)/, homedir()))
  return vaultInRepo(course, vault) && existsSync(vault) ? vault : null
}

// קובץ שהשינוי בו לא משנה את האתר: הגדרות Obsidian, וקבצים זמניים ומוסתרים.
function ignored(file) {
  const parts = file.split(/[\\/]/)
  return parts.some((part) => part.startsWith(".")) || file.endsWith("~")
}

const vault = await findVault()
if (!vault) process.exit(0)

let timer = null
let running = false
let again = false

// מריץ את הייבוא, ואם נשמר משהו בזמן שרץ, מריץ אותו שוב בסופו.
function runImport() {
  if (running) {
    again = true
    return
  }
  running = true
  console.log("[כספת] השתנתה: מייבא מחדש")
  const child = spawn(process.execPath, [importer, course, "--if-in-repo"], { stdio: "inherit" })
  child.on("exit", () => {
    running = false
    if (again) {
      again = false
      runImport()
    }
  })
}

watch(vault, { recursive: true }, (_event, file) => {
  if (!file || ignored(file)) return
  clearTimeout(timer)
  timer = setTimeout(runImport, WAIT_MS)
})

// התצוגה הפעילה אותו ברקע; כשהיא נסגרת, הוא עובר לתהליך 1, וזה הסימן להיסגר.
const parent = process.ppid
setInterval(() => {
  if (process.ppid !== parent) process.exit(0)
}, 2000)

console.log(`[כספת] עוקב אחרי ${vault}`)
