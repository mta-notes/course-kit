// חלון החיפוש והגרף המלא נפתחים מעל כל העמוד. Quartz שם אותם (position: fixed) בתוך
// העמודות הצדדיות, שנגללות בעצמן, ו-Safari חותך אותם לגבולות העמודה: רואים רק את
// הרצועה שבתוכה. לכן כשאחד מהם נפתח הוא עובר ל-top layer של הדפדפן (popover), שמעל
// לכל העמודות והגלילות שלהן. הוא לא זז ב-DOM, כך שהעיצוב והסקריפטים של Quartz נשארים
// כמו שהם. העיצוב שמבטל את ברירות המחדל של popover נמצא ב-theme/custom.scss.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const TopLayer: QuartzComponent = () => null
  TopLayer.afterDOMLoaded = `
if (!window.__hdTopLayer) {
  window.__hdTopLayer = true
  // Quartz פותח וסוגר את החלונות עם המחלקה active, ואנחנו עוקבים אחריה.
  document.addEventListener("nav", () => {
    for (const overlay of document.querySelectorAll(".search > .search-container, .graph > .global-graph-outer")) {
      if (!overlay.showPopover) continue
      overlay.popover = "manual"
      const sync = () => {
        const open = overlay.classList.contains("active")
        if (open !== overlay.matches(":popover-open")) overlay.togglePopover(open)
      }
      const observer = new MutationObserver(sync)
      observer.observe(overlay, { attributes: true, attributeFilter: ["class"] })
      sync()
      window.addCleanup?.(() => observer.disconnect())
    }
  })
}
`
  return TopLayer
}) satisfies QuartzComponentConstructor
