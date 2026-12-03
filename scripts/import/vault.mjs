// קורא את הכספת: תיקיות הנושא, החלקים שבהן, המאפיינים והכותרת של כל חלק, ובודק את
// המבנה (GUIDE.md, "מבנה הכספת").

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

// הנושאים הם תיקיות "א - שם", "ב - שם" וכן הלאה: האות היא מקום הנושא בקורס (א = 1).
const LETTERS = "אבגדהוזחטיכלמנסעפצקרשת"
export const URL_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/
const pad = (n) => String(n).padStart(2, "0")

// כל הנושאים וכל החלקים שבכספת, לפי הסדר בקורס, גם אלה שלא מתפרסמים: קישור לחלק שלא
// מתפרסם צריך לדעת שהחלק קיים.
export function readBook(vault, report) {
  const folders = readdirSync(vault, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name.match(/^([א-ת]) - (.+)$/))
    .filter(Boolean)
    .map((m) => ({ folder: m[0], letter: m[1], n: LETTERS.indexOf(m[1]) + 1, title: m[2].trim() }))
    .sort((a, b) => a.n - b.n)

  for (const [i, topic] of folders.entries()) {
    if (topic.n < 1) report.problems.push(`${topic.folder}: האות ${topic.letter} לא יכולה לפתוח נושא (רק ${LETTERS})`)
    if (i && folders[i - 1].n === topic.n) report.problems.push(`שתי תיקיות נושא עם אותה אות: "${folders[i - 1].folder}" ו-"${topic.folder}"`)
  }

  const book = folders.map((topic) => {
    const names = readdirSync(join(vault, topic.folder))
    for (const name of names) {
      if (name.endsWith(".md") && !/^\d+ - .+\.md$/.test(name)) report.warnings.push(`${topic.folder}/${name}: שם קובץ שהייבוא מדלג עליו (צריך "NN - שם.md")`)
    }
    const parts = names
      .map((name) => name.match(/^(\d+) - (.+)\.md$/))
      .filter(Boolean)
      .sort((a, b) => Number(a[1]) - Number(b[1]))
      .map((m) => readPart(vault, topic, m, report))
    // שם הנושא באנגלית: החלק הראשון ב-url, אחיד בכל החלקים של הנושא.
    const slugs = new Set(parts.filter((p) => p.slug && URL_PATTERN.test(p.slug)).map((p) => p.slug.split("/")[0]))
    if (slugs.size > 1) report.problems.push(`${topic.folder}: כמה שמות נושא ב-url (${[...slugs].join(", ")}), צריך אחד`)
    return { ...topic, parts, slug: [...slugs][0] }
  })

  checkNumbers(book, report)
  return book
}

// ערך של מאפיין: "…" נקרא כמו ב-YAML/JSON, '…' כמו ב-YAML, וטקסט חשוף כמו שהוא.
function propValue(raw, where, key, report) {
  if (raw.startsWith('"')) {
    try {
      return JSON.parse(raw)
    } catch {
      if (["publish", "url", "description"].includes(key)) report.problems.push(`${where}: הערך של ${key} לא תקין, ${raw}`)
      return raw.replace(/^"(.*)"$/, "$1")
    }
  }
  return raw.replace(/^'(.*)'$/, (all, inner) => inner.replace(/''/g, "'"))
}

function readPart(vault, topic, m, report) {
  const [file, number, name] = m
  const part = Number(number)
  const where = `${topic.folder}/${file}`
  let lines = readFileSync(join(vault, topic.folder, file), "utf8").replace(/\r\n/g, "\n").split("\n")

  // המאפיינים: "key: value" בכל שורה, בין שתי שורות "---".
  const props = {}
  if (lines[0].trim() === "---") {
    const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---")
    if (end === -1) {
      report.problems.push(`${where}: בלוק המאפיינים (---) לא נסגר`)
    } else {
      for (const line of lines.slice(1, end)) {
        const p = line.match(/^([\w-]+):\s*(.*?)\s*$/)
        if (p) props[p[1]] = propValue(p[2], where, p[1], report)
      }
      lines = lines.slice(end + 1)
    }
  }
  if (props.publish !== undefined && props.publish !== "true" && props.publish !== "false") {
    report.problems.push(`${where}: publish צריך להיות true או false, ולא "${props.publish}"`)
  }
  const publish = props.publish === "true"
  const validUrl = URL_PATTERN.test(props.url ?? "")
  if (publish && !validUrl) {
    report.problems.push(`${where}: publish: true, אבל url ${props.url ? `"${props.url}" לא תקין` : "חסר"} (צריך <נושא>/<NN>-<עמוד>, באנגלית ובאותיות קטנות)`)
  } else if (publish && !props.url.split("/")[1].startsWith(`${pad(part)}-`)) {
    report.problems.push(`${where}: העמוד ב-url ("${props.url}") צריך לפתוח במספר החלק, ${pad(part)}-`)
  }

  const first = lines.findIndex((line) => line.trim() !== "")
  const heading = lines[first]?.match(/^# חלק (\d+):\s*(.+?)\s*$/)
  let title = name
  if (heading) {
    if (Number(heading[1]) !== part) report.problems.push(`${where}: הכותרת היא "חלק ${heading[1]}", אבל מספר הקובץ ${part}`)
    title = heading[2]
    lines = lines.slice(first + 1)
  } else {
    report.problems.push(`${where}: השורה הראשונה אחרי המאפיינים היא לא "# חלק ${part}: ..."`)
  }

  // כתובות ישנות של העמוד, שמפנות לכתובת של עכשיו (כמה כתובות מפרידים בפסיק).
  const oldUrls = (props.old_url ?? "").split(",").map((url) => url.trim()).filter(Boolean)
  for (const url of oldUrls) if (!URL_PATTERN.test(url)) report.problems.push(`${where}: old_url לא תקין, "${url}"`)

  return {
    part,
    oldUrls,
    folder: topic.folder,
    file: file.replace(/\.md$/, ""),
    heading: heading?.[0].slice(2),
    title,
    description: props.description || undefined,
    published: publish && validUrl,
    slug: props.url,
    lines,
  }
}

// מספרי החלקים בכל הקורס: חלק אחרי חלק, בלי כפילויות ובלי לחזור אחורה.
function checkNumbers(book, report) {
  const parts = book.flatMap((topic) => topic.parts)
  if (parts.length && parts[0].part !== 1) report.warnings.push(`החלק הראשון הוא ${parts[0].part}, ולא 1`)
  for (let i = 1; i < parts.length; i++) {
    const [before, after] = [parts[i - 1], parts[i]]
    if (after.part === before.part) report.problems.push(`שני חלקים עם המספר ${after.part}: "${before.file}" ו-"${after.file}"`)
    else if (after.part < before.part) report.problems.push(`חלק ${after.part} ("${after.file}") בא אחרי חלק ${before.part}: המספרים צריכים לעלות לאורך כל הקורס`)
    else if (after.part !== before.part + 1) report.warnings.push(`חסרים חלקים בין ${before.part} ל-${after.part}`)
  }
}

// הסדר שבו האתר מציג עמודים: לפי שם העמוד, החלק שאחרי ה-/ ב-url
// (כמו ב-theme/components/chapters.ts).
export const compareSlugs = (a, b) => a.split("/").pop().localeCompare(b.split("/").pop(), "en", { numeric: true, sensitivity: "base" })

// בודק שסדר העמודים באתר הוא הסדר בקורס, ומזהיר כשהמספר שהאתר יציג לעמוד הוא לא מספר
// החלק (כשיש לפניו חלקים שלא מפורסמים).
export function checkOrder(pages, report) {
  for (let i = 1; i < pages.length; i++) {
    const [before, after] = [pages[i - 1], pages[i]]
    const order = compareSlugs(before.slug, after.slug)
    if (order === 0) report.problems.push(`שני עמודים עם אותו url, ${after.slug}`)
    else if (order > 0) report.problems.push(`האתר יציג את ${after.slug} לפני ${before.slug}: המספר ב-url צריך לבוא אחרי זה של החלק שלפניו`)
  }
  const shifted = []
  pages.forEach((page, i) => {
    if (page.placeholder || page.part === i + 1) return
    const shift = page.part - (i + 1)
    const last = shifted.at(-1)
    if (last && last.shift === shift && last.index === i - 1) Object.assign(last, { to: page.part, toPage: i + 1, index: i })
    else shifted.push({ shift, from: page.part, to: page.part, fromPage: i + 1, toPage: i + 1, index: i })
  })
  const range = (a, b, format) => (a === b ? format(a) : `${format(a)}–${format(b)}`)
  for (const g of shifted) {
    const what = g.from === g.to ? `חלק ${g.from} יוצג באתר כעמוד ${pad(g.fromPage)}` : `חלקים ${range(g.from, g.to, String)} יוצגו באתר כעמודים ${range(g.fromPage, g.toPage, pad)}`
    report.warnings.push(`${what}, כי לא כל החלקים ${g.from === g.to ? "שלפניו" : "שלפניהם"} מפורסמים`)
  }
}
