// הסגנונות של ציורי SketchBit. scripts/import/sketchbit.mjs מצייר אותם בלי <style> בכל SVG,
// וכותב את הסגנונות פעם אחת ל-content/sketchbit.css, מאותו מנוע שצייר. כ-CSS של תוסף,
// Quartz כותב אותם לקובץ אחד, static/resource-style-<hash>.css, שכל עמוד טוען, גם בתצוגה
// המקדימה של קישור ובמעבר בין עמודים. השם משתנה עם התוכן, כך שדפדפן לא נשאר עם
// הסגנונות של גרסה קודמת של SketchBit. את content/sketchbit.css עצמו לא מעתיקים לאתר
// (ignorePatterns ב-theme/site.ts). הצבעים והפריסה של הציורים: theme/custom.scss.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

export function SketchBitStylesheet(): QuartzTransformerPluginInstance {
  const plugin: QuartzTransformerPluginInstance = {
    name: "SketchBitStylesheet",
    externalResources(ctx) {
      // course.ts שמוסיף תוסף משלו באותו שם (כך algorithms טען את הקובץ לפני שזה עבר
      // לכאן): הוא טוען, והעמודים לא מקבלים את אותו קובץ פעמיים.
      if (ctx.cfg.plugins.transformers.some((other) => other !== plugin && other.name === plugin.name)) return {}
      const file = join(ctx.argv.directory, "sketchbit.css")
      // קורס בלי ציורים, או תוכן מייבוא ישן שבו כל SVG מביא <style> משלו: אין את הקובץ.
      if (!existsSync(file)) return {}
      return { css: [{ content: readFileSync(file, "utf8"), inline: true }] }
    },
  }
  return plugin
}
