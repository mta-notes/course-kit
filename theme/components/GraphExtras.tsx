// מה שהוספנו לגרף (@quartz-community/graph): השמות בכיוון הנכון, כותרת ומקרא
// בגרף המלא, והזום שהוא נפתח בו. ההגדרות שלו ב-quartz.config.yaml, והצבעים והחלון ב-custom.scss ("הגרף").
//
// השמות. הגרף מצייר אותם עם PixiJS על canvas נסתר, שהכיוון שלו תמיד משמאל לימין.
// שם בעברית בלבד יוצא נכון, אבל שם שיש בו גם אנגלית או מספרים מתהפך: "מבוא ל-IAM"
// יוצא "IAMמבוא ל-". לתוסף אין הגדרה לכיוון, ולכן הסקריפט עוטף כל שם שיש בו עברית
// בתווי כיוון (RLE…PDF, בלתי נראים). הוא מחליף את PIXI.Text במחלקה שיורשת ממנה.
// התוסף טוען את PixiJS רק כשהגרף מצויר בפעם הראשונה (תגית <script> מ-jsdelivr),
// ולכן ההחלפה נעשית ב-load של התגית הזאת, ש-document שומע (capture) לפני ה-onload
// של התוסף עצמו, ולפני שנוצר השם הראשון.
//
// הכותרת והמקרא: בראש הגרף המלא, מה כל צבע אומר. "קראתם" הוא הרשימה שהתוסף שומר
// בדפדפן (graph-visited ב-localStorage), של כל עמוד שנפתח.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const GraphExtras: QuartzComponent = () => null
  GraphExtras.afterDOMLoaded = `
if (!window.__hdGraphExtras) {
  window.__hdGraphExtras = true
  const HEBREW = /[\\u0590-\\u05FF]/
  function patchLabels() {
    const PIXI = window.PIXI
    if (!PIXI || !PIXI.Text || PIXI.Text.__hdRtl) return
    class RtlText extends PIXI.Text {
      constructor(options, ...rest) {
        if (options && typeof options.text === "string" && HEBREW.test(options.text)) {
          options = { ...options, text: "\\u202B" + options.text + "\\u202C" }
        }
        super(options, ...rest)
      }
    }
    RtlText.__hdRtl = true
    try {
      PIXI.Text = RtlText
    } catch {}
  }
  patchLabels()
  document.addEventListener("load", (event) => {
    const target = event.target
    if (target instanceof HTMLScriptElement && /pixi/.test(target.src)) patchLabels()
  }, true)

  // התוסף מרוקן את החלון בכל ציור, ולכן הכותרת חוזרת אליו בכל פעם שהיא נעלמת.
  const HEAD =
    '<h2>מפת הקורס</h2>' +
    '<ul aria-label="מקרא">' +
    '<li class="hd-graph-current">הפרק הזה</li>' +
    '<li class="hd-graph-visited">פרקים שכבר פתחתם</li>' +
    '<li class="hd-graph-other">עוד לא</li>' +
    '</ul>'
  const watched = new WeakSet()
  function addHead(container) {
    if (container.querySelector(":scope > .hd-graph-head")) return
    const head = document.createElement("div")
    head.className = "hd-graph-head"
    head.innerHTML = HEAD
    container.prepend(head)
  }
  function watch() {
    for (const container of document.querySelectorAll(".global-graph-container")) {
      addHead(container)
      if (watched.has(container)) continue
      watched.add(container)
      new MutationObserver(() => addHead(container)).observe(container, { childList: true })
    }
  }
  watch()
  document.addEventListener("nav", watch)

  // המפה המלאה נפתחת בזום של פי 0.9, כדי שקורס ארוך ייכנס לחלון: התוסף לא מתאים
  // את הזום לגודל הגרף בעצמו. כשגרף כזה נוסף לעמוד, הסקריפט שולח לו גלגלת;
  // ‏d3 הופך גלגלת לזום של פי 2 בחזקת (−deltaY × 0.002).
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLCanvasElement) || !node.closest(".global-graph-container")) continue
        requestAnimationFrame(() => {
          const box = node.getBoundingClientRect()
          node.dispatchEvent(new WheelEvent("wheel", {
            deltaY: 76,
            clientX: box.left + box.width / 2,
            clientY: box.top + box.height / 2,
            bubbles: true,
            cancelable: true,
          }))
        })
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
}
`
  return GraphExtras
}) satisfies QuartzComponentConstructor
