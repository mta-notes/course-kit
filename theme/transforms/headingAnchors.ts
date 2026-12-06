// Quartz שם בכל כותרת קישור "#" עם role="anchor" (שאינו תפקיד ARIA) ועם
// aria-hidden ריק, שטכנולוגיה מסייעת קוראת כ-"false". הקישור הוא נוחות לעכבר
// בלבד (הוא לא בסדר ה-Tab), אז הוא מוסתר כמו שצריך.
//
// בנוסף, Quartz מציג תצוגה מקדימה כשהעכבר עומד על קישור פנימי; לקישור הזה
// התצוגה הייתה העמוד שכבר פתוח, אז המחלקה internal מוסרת.
//
// לחיצה עליו רק מעתיקה את הקישור, בלי לעבור לסעיף (theme/components/HeadingLink.tsx).
//
// לשני הקווים של אייקון השרשרת נוסף pathLength="1", כדי שהתנועה שלו כשהעכבר עליו
// ("אייקונים שזזים" ב-custom.scss) תוכל לקצר אותם בלי לדעת את האורך שלהם.

import type { Element, Root } from "hast"
import { visit } from "unist-util-visit"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

export const HeadingAnchors = (): QuartzTransformerPluginInstance => ({
  name: "HebrewHeadingAnchors",
  htmlPlugins() {
    return [
      () => (tree: Root) => {
        visit(tree, "element", (node: Element) => {
          if (node.tagName !== "a" || node.properties?.role !== "anchor") return
          delete node.properties.role
          node.properties.ariaHidden = "true"
          const classes = node.properties.className
          node.properties.className = [
            ...(Array.isArray(classes) ? classes.filter((c) => c !== "internal") : []),
            "hd-heading-link",
          ]
          node.properties["data-tooltip"] = "להעתיק קישור לסעיף"
          for (const svg of node.children) {
            if (svg.type !== "element" || svg.tagName !== "svg") continue
            for (const path of svg.children) {
              if (path.type === "element" && path.tagName === "path") path.properties.pathLength = 1
            }
          }
        })
      },
    ]
  },
})
