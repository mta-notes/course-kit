// כיוון לכל פסקה לפי התוכן שלה.
//
// העמוד כולו RTL. פסקה או תא בטבלה שאין בהם אף אות עברית (משפט באנגלית,
// ציטוט) מקבלים dir="ltr", כדי שהנקודה בסוף המשפט והסוגריים יופיעו במקום הנכון
// ולא יקפצו לצד השני. היישור נשאר לימין, כמו כל העמוד (custom.scss).
//
// כותרות תמיד נשארות RTL ומיושרות לימין, גם כשהן כולן באנגלית: מספר הסעיף
// ("6.4") נשאר בצד ימין כמו בכל כותרת אחרת. הטקסט הלטיני שאחריו נעטף ב-
// <span dir="ltr"> (בידוד), כדי שסימן שאלה או סוגריים בסופו לא יקפצו לצד השני.
//
// למה לא dir="auto"? כי הוא קובע לפי האות החזקה הראשונה: "Quartz הוא מחולל
// אתרים" מתחיל באות לטינית והיה מקבל ltr, ומשפט עברי שלם היה מתהפך. כאן פסקה
// מקבלת ltr רק כשאין בה עברית בכלל. (פריטי רשימה לא: התבליט היה עובר לצד שמאל.)
//
// אפשר לכפות כיוון גם ידנית ב-Markdown, עם HTML: <p dir="ltr">…</p>.

import type { Element, ElementContent, Root } from "hast"
import { toText } from "hast-util-to-text"
import { visit } from "unist-util-visit"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

const BLOCKS = new Set(["p", "td", "th", "dt", "dd", "figcaption", "summary"])
const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"])
// אותיות עבריות (כולל ניקוד וצורות מצגת) וערביות.
export const RTL_LETTER = /[֐-׿יִ-ﭏ؀-ۿ]/
export const LATIN_LETTER = /[A-Za-zÀ-ɏ]/
// מספר סעיף בתחילת כותרת: "6.4 ", "2.1.3 ", "3. ", "13.3a ".
export const SECTION_NUMBER = /^\s*(?:\d+(?:\.\d+)+[a-z]?|\d+)\.?\s+/

/** כותרת שכולה באנגלית: אין בה עברית, ויש בה אות לטינית. */
export const isLatinHeading = (text: string) => !RTL_LETTER.test(text) && LATIN_LETTER.test(text)

// מה שלא נחשב "תוכן" לצורך ההחלטה: קוד וקישורי עוגן של כותרות.
const ignored = (node: ElementContent) =>
  node.type === "element" &&
  (node.tagName === "code" ||
    node.tagName === "pre" ||
    (Array.isArray(node.properties?.className) && node.properties.className.includes("katex")))

// ה-MathML שליד כל נוסחה (ובו קוד ה-LaTeX שלה) לא נראה על המסך, ולכן לא משפיע על
// הכיוון, בכל עומק: גם בנוסחת בלוק או בנוסחה שבתוך הדגשה. בלי זה "\begin" בקוד של
// מטריצת מספרים היה נחשב טקסט באנגלית.
const isMathML = (node: ElementContent) =>
  node.type === "element" &&
  Array.isArray(node.properties?.className) &&
  node.properties.className.includes("katex-mathml")

const withoutMathML = (node: Element): Element => ({
  ...node,
  children: node.children
    .filter((child) => !isMathML(child))
    .map((child) => (child.type === "element" ? withoutMathML(child) : child)),
})

function textOf(node: Element): string {
  return node.children
    .filter((child) => !ignored(child))
    .map((child) => (child.type === "element" ? toText(withoutMathML(child)) : child.type === "text" ? child.value : ""))
    .join("")
}

// קישור ה-# ש-Quartz מוסיף בסוף כל כותרת (theme/transforms/headingAnchors.ts מסדר אותו אחר כך).
const isHeadingAnchor = (node: ElementContent) =>
  node.type === "element" &&
  node.tagName === "a" &&
  (node.properties?.role === "anchor" || String(node.properties?.href ?? "").startsWith("#"))

/** "6.4 Training, Validation, Test" → "6.4 " ואחריו <span dir="ltr">Training, Validation, Test</span>. */
function isolateLatin(heading: Element) {
  const children = heading.children
  let end = children.length
  while (end > 0 && isHeadingAnchor(children[end - 1])) end--
  const anchors = children.slice(end)
  let body = children.slice(0, end)
  const lead: ElementContent[] = []
  const first = body[0]
  if (first?.type === "text") {
    const number = first.value.match(SECTION_NUMBER)?.[0]
    if (number) {
      lead.push({ type: "text", value: number })
      body = [{ ...first, value: first.value.slice(number.length) }, ...body.slice(1)]
    }
  }
  heading.children = [
    ...lead,
    { type: "element", tagName: "span", properties: { dir: "ltr" }, children: body },
    ...anchors,
  ]
}

export const BidiDirection = (): QuartzTransformerPluginInstance => ({
  name: "HebrewBidiDirection",
  htmlPlugins() {
    return [
      () => (tree: Root) => {
        visit(tree, "element", (node: Element) => {
          if (node.properties?.dir) return
          if (HEADINGS.has(node.tagName)) {
            if (isLatinHeading(textOf(node))) isolateLatin(node)
            return
          }
          if (!BLOCKS.has(node.tagName)) return
          const text = textOf(node)
          if (!RTL_LETTER.test(text) && LATIN_LETTER.test(text)) {
            node.properties = { ...node.properties, dir: "ltr" }
          }
        })
      },
    ]
  },
})
