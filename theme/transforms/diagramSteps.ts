// הנגן של ציורי SketchBit עם שלבים. בלוק ```sketchbit עם שורות step הוא כמה תמונות, וכל
// התמונות שלו כבר בעמוד, עם הטקסט של כל שלב וסרגל כפתורים מוסתר (scripts/import/sketchbit.mjs,
// stepsMarkup של SketchBit). הנגן (sketchbit-steps.min.js, ש-scripts/import/sketchbit.mjs בונה
// ו-scripts/import-notes.mjs כותב ל-content/ רק בקורס שיש בו בלוק כזה) מראה שלב אחד בכל פעם:
// כפתורים, החצים במקלדת, ומעבר מונפש מתמונה לתמונה. בלעדיו, ובהדפסה, כל השלבים
// מוצגים זה מתחת לזה, עם המספר והטקסט שלהם (הסגנונות ב-content/sketchbit.css).
//
// הקובץ עצמו עובר לאתר כקובץ של תוסף (static/plugins/sketchbit/), ולא כ-content/ (ignorePatterns
// ב-theme/site.ts). כל עמוד מקבל רק את הסקריפט הקטן שלמטה, והוא טוען את הנגן רק בעמוד שיש
// בו בלוק עם שלבים, פעם אחת: לא <script> בתוך העמוד, כי במעבר בין עמודים באתר (SPA) Quartz
// מחליף את התוכן בלי להריץ סקריפטים שבו. "nav" מגיע גם בטעינה הראשונה וגם אחרי כל מעבר,
// ולכן שם מחיים את הבלוקים של העמוד. hydrateSteps מחזיר לבלוק שכבר חי את אותו נגן. אין לנגן
// ניגון אוטומטי, ולכן אין מה לעצור לפני המעבר הבא.
//
// חלון התצוגה המקדימה של קישור (popover) מביא את ה-HTML של העמוד השני, בלי סקריפטים ובלי
// "nav". Quartz מוסיף אותו ישר ל-<body>, ולכן MutationObserver על הילדים של <body> בלבד מוצא
// אותו, והבלוקים שבו מקבלים נגן כמו בעמוד. הנגן לא מחפש כלום לפי id, אז הקידומת ש-Quartz מוסיף
// שם ל-id לא מפריעה לו. עד שהנגן נטען רואים בחלון רק את השלב הראשון ("בתצוגה מקדימה"
// ב-theme/custom.scss). הנגן מגביה את הבלוק (המקום של השלב הגבוה, והכפתורים), ואם Quartz כבר
// גלל את החלון לסעיף שהקישור מצביע עליו, הגלילה זזה באותה מידה, כדי שהסעיף יישאר במקומו.
//
// גם התצוגה המקדימה של החיפוש היא HTML של עמוד אחר. theme/components/SearchResults.tsx מודיע
// עליה (PREVIEW_EVENT) אחרי שסימן בה את מה שחיפשו. בלוק שיש בו סימון נפתח בשלב של הסימון,
// ולא בשלב הראשון: אחרת התצוגה הייתה נגללת אל טקסט שלא רואים.

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"
import { PREVIEW_EVENT } from "../components/SearchResults"

/** השם של הנגן ב-content/, כמו שהייבוא כותב אותו. */
export const STEPS_PLAYER = "sketchbit-steps.min.js"

/** איפה הוא באתר, מתחת ל-static/plugins/. */
const TARGET = `sketchbit/${STEPS_PLAYER}`

const LOADER = `
if (!window.__hdSketchBitSteps) {
  window.__hdSketchBitSteps = true
  let loading = null
  const load = () => {
    loading ??= new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = new URL("plugins/${TARGET}", window.quartzStaticUrl).href
      script.dataset.persist = ""
      script.onload = () => resolve(window.SketchBitSteps)
      script.onerror = () => {
        script.remove()
        loading = null
        reject(new Error("SketchBit: the steps player did not load"))
      }
      document.head.append(script)
    })
    return loading
  }
  const hydrate = async (roots) => {
    if (roots.length === 0) return false
    let steps
    try {
      steps = await load()
    } catch {
      return false
    }
    for (const root of roots) {
      if (root.isConnected) steps.hydrateSteps(root)
    }
    return true
  }
  document.addEventListener("nav", () => hydrate(document.querySelectorAll(".sketchbit-steps")))

  // הבלוקים שבתוך box, תצוגה מקדימה של עמוד אחר שנגללת בעצמה.
  const hydratePreview = async (box) => {
    const roots = [...box.querySelectorAll(".sketchbit-steps")]
    // הגבהים לפני הטעינה: כשהקובץ של הנגן נטען הוא מחיה בעצמו את כל הבלוקים שבמסמך.
    const heights = roots.map((root) => root.offsetHeight)
    // תצוגה שהוחלפה או נסגרה בזמן הטעינה: אין מה לתקן.
    if (!(await hydrate(roots)) || !roots.every((root) => root.isConnected)) return false
    const { scrollTop } = box
    const start = box.getBoundingClientRect().top - scrollTop
    let grown = 0
    roots.forEach((root, i) => {
      const bottom = root.getBoundingClientRect().top - start - grown + heights[i]
      if (bottom <= scrollTop) grown += root.offsetHeight - heights[i]
    })
    if (grown !== 0) box.scrollTop = scrollTop + grown
    return true
  }
  new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (node instanceof Element && node.classList.contains("popover")) hydratePreview(node.querySelector(".popover-inner"))
      }
    }
  }).observe(document.body, { childList: true })

  // mark: הסימון שהתצוגה המקדימה נגללת אליו, אם יש כזה.
  document.addEventListener("${PREVIEW_EVENT}", async ({ detail: { box, mark } }) => {
    const wanted = []
    for (const root of box.querySelectorAll(".sketchbit-steps")) {
      const shown = root.contains(mark) ? mark : root.querySelector(".sketchbit-step .highlight")
      const step = [...root.querySelectorAll(".sketchbit-step")].findIndex((figure) => figure.contains(shown))
      if (step > 0) wanted.push([root, step + 1])
    }
    if (!(await hydratePreview(box))) return
    for (const [root, step] of wanted) {
      if (!root.isConnected) continue
      const player = window.SketchBitSteps.hydrateSteps(root)
      player.go(step)
      // בלי המעבר המונפש: go בזמן מעבר מסיים אותו מיד, וכשזה אותו שלב לא מתחיל אחר.
      player.go(step)
    }
  })
}
`

export function SketchBitSteps(): QuartzTransformerPluginInstance {
  return {
    name: "SketchBitSteps",
    externalResources(ctx) {
      const file = resolve(ctx.argv.directory, STEPS_PLAYER)
      // קורס בלי אף בלוק עם שלבים: אין את הקובץ, ואין מה לטעון.
      if (!existsSync(file)) return {}
      return {
        assets: [{ from: file, to: TARGET }],
        js: [{ loadTime: "afterDOMReady", contentType: "inline", script: LOADER }],
      }
    },
  }
}
