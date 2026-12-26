// כספת שנמצאת בתוך ריפו הקורס: content/ נוצר ממנה בכל בנייה ולא נשמר ב-Git.

import { spawnSync } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, relative, resolve, sep } from "node:path"

const git = (course, ...args) => {
  const run = spawnSync("git", ["-C", course, "--literal-pathspecs", ...args], { encoding: "utf8" })
  return run.status === 0 ? run.stdout.trim() : ""
}

// הנתיב של הכספת מתוך ריפו הקורס ("java-notes"), או null אם היא מחוץ לו.
export function vaultInRepo(course, vault) {
  const path = relative(course, vault)
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) return null
  return path.split(sep).join("/")
}

// מתי הקובץ השתנה לאחרונה לפי Git. קובץ שעוד לא ב-commit: אין תאריך.
export const lastChange = (course, file) => git(course, "log", "-1", "--format=%cI", "--", file)

// מה שהייבוא יוצר ב-content/. מסתירים אותו מ-Git ב-.git/info/exclude, שהוא מקומי, ולא
// ב-.gitignore: Quartz מדלג על כל מה שמופיע ב-.gitignore, והאתר היה יוצא ריק. ב-GitHub
// Actions (CI) אין בזה צורך, כי שם לא עושים commit.
const GENERATED = ["/content/*/", "/content/callout-studio-quartz.md", "/content/sketchbit.css", "/content/sketchbit-steps.min.js"]

export function hideGenerated(course) {
  if (process.env.CI) return
  const path = git(course, "rev-parse", "--git-path", "info/exclude")
  if (!path) return // לא ריפו של Git
  const file = resolve(course, path)
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  const missing = GENERATED.filter((line) => !current.split("\n").includes(line))
  if (!missing.length) return
  mkdirSync(dirname(file), { recursive: true })
  const gap = current && !current.endsWith("\n") ? "\n" : ""
  appendFileSync(file, `${gap}# content/ שנוצר מהכספת שבריפו (scripts/import/repo.mjs)\n${missing.join("\n")}\n`)
}
