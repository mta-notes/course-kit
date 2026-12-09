// הנגן של ציורי Sketcode עם שלבים. בלוק ```sketcode עם שורות step הוא כמה תמונות, וכל
// התמונות שלו כבר בעמוד, עם הטקסט של כל שלב וסרגל כפתורים מוסתר (scripts/import/sketcode.mjs,
// stepsMarkup של Sketcode). הנגן (sketcode-steps.min.js, ש-scripts/import/sketcode.mjs בונה
// ו-scripts/import-notes.mjs כותב ל-content/ רק בקורס שיש בו בלוק כזה) מראה שלב אחד בכל פעם:
// כפתורים, החצים במקלדת, ניגון, ומעבר מונפש מתמונה לתמונה. בלעדיו, ובהדפסה, כל השלבים
// מוצגים זה מתחת לזה, עם המספר והטקסט שלהם (הסגנונות ב-content/sketcode.css).
//
// הקובץ עצמו עובר לאתר כקובץ של תוסף (static/plugins/sketcode/), ולא כ-content/ (ignorePatterns
// ב-theme/site.ts). כל עמוד מקבל רק את הסקריפט הקטן שלמטה, והוא טוען את הנגן רק בעמוד שיש
// בו בלוק עם שלבים, פעם אחת: לא <script> בתוך העמוד, כי במעבר בין עמודים באתר (SPA) Quartz
// מחליף את התוכן בלי להריץ סקריפטים שבו. "nav" מגיע גם בטעינה הראשונה וגם אחרי כל מעבר,
// ולכן שם מחיים את הבלוקים של העמוד. hydrateSteps מחזיר לבלוק שכבר חי את אותו נגן, ולפני
// המעבר הבא הנגינה נעצרת, כדי שבלוק שירד מהעמוד לא ימשיך להתנגן.

import { existsSync } from "node:fs"
import { resolve } from "node:path"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

/** השם של הנגן ב-content/, כמו שהייבוא כותב אותו. */
export const STEPS_PLAYER = "sketcode-steps.min.js"

/** איפה הוא באתר, מתחת ל-static/plugins/. */
const TARGET = `sketcode/${STEPS_PLAYER}`

const LOADER = `
if (!window.__hdSketcodeSteps) {
  window.__hdSketcodeSteps = true
  let loading = null
  const load = () => {
    loading ??= new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = new URL("plugins/${TARGET}", window.quartzStaticUrl).href
      script.dataset.persist = ""
      script.onload = () => resolve(window.SketcodeSteps)
      script.onerror = () => {
        script.remove()
        loading = null
        reject(new Error("Sketcode: the steps player did not load"))
      }
      document.head.append(script)
    })
    return loading
  }
  document.addEventListener("nav", async () => {
    const roots = document.querySelectorAll(".sketcode-steps")
    if (roots.length === 0) return
    let steps
    try {
      steps = await load()
    } catch {
      return
    }
    for (const root of roots) {
      if (!root.isConnected) continue
      const player = steps.hydrateSteps(root)
      window.addCleanup?.(() => player.pause())
    }
  })
}
`

export function SketcodeSteps(): QuartzTransformerPluginInstance {
  return {
    name: "SketcodeSteps",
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
