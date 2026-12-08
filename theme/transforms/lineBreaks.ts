// איפה שורה לא נשברת: ביטוי קצר באנגלית, ונוסחה או קוד עם מה שצמוד אליהם.
//
// 1. ביטוי באנגלית בתוך פסקה עברית ("Dynamic Programming") נשבר בין שתי שורות, ובעמוד
//    מימין לשמאל זה נראה שבור במיוחד: המילה הראשונה בקצה השמאלי של שורה אחת, והשנייה
//    בתחילת השורה הבאה, מימין. גם "ב-Lambda" נשבר אחרי המקף (עם מקף עברי, ־, לא).
// 2. פסיק או נקודה אחרי נוסחה יורדים לבד לשורה חדשה. נוסחה היא inline-block, והתקן של
//    CSS מתיר שבירה לפני תיבה כזו ואחריה תמיד, גם ליד תו שאוסר שבירה: תו בלתי נראה
//    (U+2060) לא עוזר כאן. אותו דבר ל-<kbd>, ולקוד בשורה, שהוא inline-block כדי שלא
//    יתפצל בין שתי שורות (custom.scss, "קוד בתוך משפט").
//
// הפתרון בשני המקרים: לעטוף ב-<span class="hd-nobr"> (white-space: nowrap, custom.scss).
// נוסחה ארוכה עדיין נשברת בתוך עצמה (בין = ל-→); רק הפסיק שאחריה נשאר צמוד אליה.
//
// מה נעטף:
// - נוסחה בשורה, <code> ו-<kbd>, יחד עם מה שצמוד אחריהם: פיסוק סוגר (", . ; : ) …"),
//   "/", "+", מקף או קו מפריד, וסיומת עברית ("`Object`־ים"); ומה שצמוד לפניהם: סוגריים פותחים או
//   תחילית עברית, עם מקף ובלי ("ל־", "ש`clone`"). גם קישור שכולו קוד.
// - רצף של שתי מילים לטיניות ומעלה עם רווח אחד ביניהן (`Node.js`, `C++` ו-`Python 3`
//   הן מילים), או מילה אחת עם תחילית עברית ומקף ("ב-Lambda"), עם הפיסוק שצמוד אחריהם.
//   רק עד MAX_PHRASE תווים: ביטוי ארוך יותר נשבר כרגיל, כדי שבטלפון שורה לא תצא מהעמוד.
//   ולא בפסקה שאין בה עברית (dir="ltr" מ-bidiDirection.ts): משפט באנגלית נשבר כרגיל.
//
// - גם כשהנוסחה או הקוד בקצה של הדגשה והפסיק מחוץ לה ("**α = $x$**,"): ההדגשה מתפצלת,
//   ורק החלק עם הנוסחה נכנס לעטיפה. בלי הפיצול Safari עדיין שובר לפני הפסיק.
//
// ורווח קשיח (U+00A0) בודד הופך לרווח רגיל: טקסט שהודבק מעורך אחר (בכספת של java יש
// אלפים) מדביק משפטים שלמים לגוש אחד, והדפדפן שובר אותו איפה שיוצא, גם לפני פסיק.
// שניים ומעלה ברצף נשארים (הזחה מכוונת), וכך גם רווחים בקוד ובנוסחאות.
//
// העטיפה לא משנה כיוון ולא מבודדת: הסדר על המסך נשאר כמו שהיה. בלי תווים בלתי נראים
// בטקסט, ולכן החיפוש, התיאור של העמוד ו-llms.txt לא מושפעים.

import type { Element, ElementContent, Root, Text } from "hast"
import { toText } from "hast-util-to-text"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"
import { RTL_LETTER } from "./bidiDirection"

/** האורך המרבי (בתווים, בלי הפיסוק שאחריו) של ביטוי באנגלית שלא נשבר. */
const MAX_PHRASE = 30

const LATIN = "A-Za-z0-9À-ɏ"
const HEBREW = "א-ת"
const WORD = `[${LATIN}][${LATIN}.'+#/_-]*`
// סימני פיסוק שנצמדים למה שלפניהם.
const CLOSE = `,.;:!?)\\]}"'״׳…%”`
// מה שנצמד לנוסחה או לקוד שאחריו: תחילית עברית ("ב-", "וה־", "ש"), סוגריים ומירכאות.
const OPEN_BEFORE = new RegExp(`(?:(?<![${HEBREW}])[${HEBREW}]{1,4}[-־]?|[(\\[{"“])+$`)
// ומה שנצמד לזה שלפניו: פיסוק, "/", "+", מקף וקו מפריד, וסיומת עברית ("־ים").
const CLOSE_AFTER = new RegExp(`^[${CLOSE}${HEBREW}/+—–־-]+`)
const PHRASE = new RegExp(
  `(?<![${LATIN}${HEBREW}.'+#/_-])(?:[${HEBREW}]{1,4}-)?${WORD}(?: ${WORD})*[${CLOSE}]*`,
  "g",
)
const HAS_LATIN_LETTER = /[A-Za-zÀ-ɏ]/
const TRAILING_CLOSE = new RegExp(`[${CLOSE}]*$`)

// לא נכנסים לתוכם: קוד, נוסחאות, ציורים, ומה שכבר נעטף.
const SKIP_TAGS = new Set(["pre", "code", "kbd", "script", "style", "svg", "math", "textarea"])
const SKIP_CLASSES = ["katex", "katex-display", "hd-nobr"]
// בלוקים: כל אחד מחליט לבד אם יש בו עברית.
const BLOCKS = new Set(["p", "li", "td", "th", "dt", "dd", "figcaption", "summary", "h1", "h2", "h3", "h4", "h5", "h6"])

const classes = (node: Element): string[] => {
  const c = node.properties?.className
  return Array.isArray(c) ? c.map(String) : typeof c === "string" ? c.split(" ") : []
}

/** glued: מספר התווים שנצמדו, כדי שקוד ארוך ישאיר להם מקום בשורה (custom.scss). */
const nobr = (children: ElementContent[], glued = 0): Element => ({
  type: "element",
  tagName: "span",
  properties: { className: ["hd-nobr"], ...(glued ? { style: `--hd-glued: ${glued}` } : {}) },
  children,
})

const text = (value: string): Text => ({ type: "text", value })

/** נוסחה בשורה, קוד בשורה או מקש: מה שהפיסוק שלצידו צריך להיצמד אליו. */
const isAtom = (node: ElementContent | undefined): node is Element =>
  node?.type === "element" && (node.tagName === "code" || node.tagName === "kbd" || classes(node).includes("katex"))

// רווח קשיח בודד, לא חלק מרצף של רווחים.
const LONE_NBSP = /(?<![\u00a0 ])\u00a0(?![\u00a0 ])/g
// הדגשות: נוסחה או קוד בקצה שלהן הם גם הקצה שלהן, ואפשר לפצל אותן לשתיים.
const FORMAT = new Set(["strong", "em", "del", "mark"])

/** האם בקצה (הראשון או האחרון) של הצומת יש נוסחה, קוד או מקש. */
function atomAt(node: ElementContent | undefined, edge: 0 | -1): node is Element {
  if (isAtom(node)) return true
  if (node?.type !== "element") return false
  // קישור לא מפצלים לשניים, ולכן רק כשכולו נוסחה או קוד, ואז הוא נעטף שלם.
  const whole = classes(node).includes("hd-nobr") || (node.tagName === "a" && node.children.length === 1)
  if (!FORMAT.has(node.tagName) && !whole) return false
  return atomAt(node.children.at(edge), edge)
}

/** מפריד מהצומת את מה שבקצה שלו: [החלק עם הנוסחה, כל השאר או null]. */
function splitOff(node: Element, edge: 0 | -1): [Element, Element | null] {
  if (!FORMAT.has(node.tagName)) return [node, null]
  const children = [...node.children]
  const [end] = children.splice(edge, 1) as Element[]
  const [piece, rest] = splitOff(end, edge)
  if (rest) children.splice(edge === 0 ? 0 : children.length, 0, rest)
  return [{ ...node, children: [piece] }, children.length ? { ...node, children } : null]
}

/** "נגדיר Dynamic Programming, ואז" → טקסט, <span>Dynamic Programming,</span>, טקסט. */
function wrapPhrases(node: Text): ElementContent[] {
  const out: ElementContent[] = []
  let last = 0
  for (const match of node.value.matchAll(PHRASE)) {
    const whole = match[0]
    const core = whole.replace(TRAILING_CLOSE, "")
    const prefixed = /^[א-ת]/.test(core)
    if (!HAS_LATIN_LETTER.test(core) || (!prefixed && !core.includes(" ")) || core.length > MAX_PHRASE) continue
    const start = match.index!
    if (start > last) out.push(text(node.value.slice(last, start)))
    out.push(nobr([text(whole)]))
    last = start + whole.length
  }
  if (last === 0) return [node]
  if (last < node.value.length) out.push(text(node.value.slice(last)))
  return out
}

/** עוטף את הנוסחה עם מה שנצמד אליה לפניה (open) ואחריה (close). */
function glue(atom: Element, open?: string, close?: string): Element[] {
  if (open) {
    const [first, rest] = splitOff(atom, 0)
    if (rest) return [nobr([text(open), first], open.length), ...(close ? glue(rest, undefined, close) : [rest])]
    return [nobr([text(open), first, ...(close ? [text(close)] : [])], open.length + (close?.length ?? 0))]
  }
  const [last, rest] = splitOff(atom, -1)
  return [...(rest ? [rest] : []), nobr([last, text(close!)], close!.length)]
}

/** "ה-$x$, ו" → "ה-$x$," בתוך <span> אחד. */
function wrapAtoms(children: ElementContent[]): ElementContent[] {
  const list = [...children]
  for (let i = 0; i < list.length; i++) {
    const atom = list[i]
    const startsAtom = atomAt(atom, 0)
    const endsAtom = atomAt(atom, -1)
    if (!startsAtom && !endsAtom) continue
    const prev = list[i - 1]
    const next = list[i + 1]
    const open = startsAtom && prev?.type === "text" ? prev.value.match(OPEN_BEFORE)?.[0] : undefined
    const close = endsAtom && next?.type === "text" ? next.value.match(CLOSE_AFTER)?.[0] : undefined
    if (!open && !close) continue
    if (open && prev?.type === "text") list[i - 1] = text(prev.value.slice(0, -open.length))
    if (close && next?.type === "text") list[i + 1] = text(next.value.slice(close.length))
    const wrapped = glue(atom as Element, open, close)
    list.splice(i, 1, ...wrapped)
    i += wrapped.length - 1
  }
  return list.filter((child) => child.type !== "text" || child.value !== "")
}

function walk(node: Element | Root, hebrew: boolean) {
  const children: ElementContent[] = []
  for (const child of node.children as ElementContent[]) {
    if (child.type === "text") {
      const plain = text(child.value.replace(LONE_NBSP, " "))
      children.push(...(hebrew ? wrapPhrases(plain) : [plain]))
      continue
    }
    if (child.type === "element" && !SKIP_TAGS.has(child.tagName) && !classes(child).some((c) => SKIP_CLASSES.includes(c))) {
      // פסקה באנגלית (dir="ltr") נשברת כרגיל; בלוק מחליט לפי הטקסט שבו.
      const here =
        child.properties?.dir === "ltr"
          ? false
          : BLOCKS.has(child.tagName)
            ? RTL_LETTER.test(toText(child))
            : hebrew
      walk(child, here)
    }
    children.push(child)
  }
  node.children = wrapAtoms(children) as typeof node.children
}

export const LineBreaks = (): QuartzTransformerPluginInstance => ({
  name: "HebrewLineBreaks",
  htmlPlugins() {
    return [() => (tree: Root) => walk(tree, true)]
  },
})
