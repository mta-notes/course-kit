// ה-<desc> של ציורי SketchBit (scripts/import/sketchbit.mjs) הוא התיאור הארוך של הציור:
// הקוד שלו, בשביל קוראי מסך וסוכני AI. הוא נשאר ב-HTML שמתפרסם, אבל לא בטקסט של העמוד:
// התוסף Description לוקח את כל הטקסט, ומשם הוא מגיע לאינדקס החיפוש ולתיאור למנועי
// חיפוש ולקישור משותף. לכן מרוקנים כל <desc> כזה לפניו, ומחזירים את מה שהיה בו אחריו.

import type { Element, ElementContent, Root } from "hast"
import { visit } from "unist-util-visit"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"

const isDiagramDescription = (node: Element) => node.tagName === "desc" && String(node.properties?.id).startsWith("sk-desc-")

/** עוטף את Description, כך שהוא רואה את העמוד בלי התיאורים של הציורים. */
export function withoutDiagramDescriptions(plugin: QuartzTransformerPluginInstance): QuartzTransformerPluginInstance {
  return {
    ...plugin,
    htmlPlugins(ctx) {
      const taken = new WeakMap<Element, ElementContent[]>()
      const takeOut = () => (tree: Root) => {
        visit(tree, "element", (node: Element) => {
          if (!isDiagramDescription(node)) return
          taken.set(node, node.children)
          node.children = []
        })
      }
      const putBack = () => (tree: Root) => {
        visit(tree, "element", (node: Element) => {
          node.children = taken.get(node) ?? node.children
        })
      }
      return [takeOut, ...(plugin.htmlPlugins?.(ctx) ?? []), putBack]
    },
  }
}
