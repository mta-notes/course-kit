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

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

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
  document.addEventListener("nav", async () => {
    const roots = document.querySelectorAll(".sketchbit-steps")
    if (roots.length === 0) return
    let steps
    try {
      steps = await load()
    } catch {
      return
    }
    for (const root of roots) {
      if (!root.isConnected) continue
      steps.hydrateSteps(root)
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
