// כפתור העתקה בפינה של כל בלוק קוד. הוא הדרך היחידה להעתיק קוד מהאתר: סימון
// טקסט כבוי בכל העמוד, גם בקוד (theme/custom.scss, theme/components/NoCopy.tsx).
//
// במקום הכפתור של התוסף syntax-highlighting (clipboard: false ב-quartz.config.yaml):
// הוא בעברית, מופיע כשהעכבר מעל בלוק הקוד (או כשהמקלדת הגיעה אליו; בטלפון, שאין
// בו ריחוף, הוא תמיד גלוי), ומראה שההעתקה הצליחה באנימציה: אייקון ההעתקה מתכווץ
// ונעלם, וי מצויר במקומו, והכיתוב "הועתק" נשלף לצידו. אחרי רגע הכול חוזר.
// העיצוב ב-custom.scss ("כפתור ההעתקה"), והטולטיפ שלו ב-Tooltip.tsx.
//
// לא מצייר כלום בעצמו: הסקריפט מוסיף כפתור לכל <pre> שיש בו <code>, בכל צפייה
// בעמוד. תרשימי Mermaid (גם הם <pre><code>) לא מקבלים כפתור.
//
// theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

// Lucide copy ו-check (ISC License).
const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="hd-copy-copy"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></g><path class="hd-copy-check" pathLength="1" d="M20 6 9 17l-5-5"/></svg>`

export default (() => {
  const CodeCopy: QuartzComponent = () => null
  CodeCopy.afterDOMLoaded = `
(() => {
  const LABEL = "להעתיק את הקוד"
  const DONE = "הועתק"
  const FAILED = "לא הצלחתי להעתיק"
  const ICON = ${JSON.stringify(ICON)}
  const timers = new WeakMap()

  // הקוד כפי שנכתב. כל שורה של rehype-pretty-code היא <span data-line>, וביניהן
  // תו שורה חדשה. textContent (ולא innerText) לא תלוי ב-CSS ולא כולל את מספרי
  // השורות, שמצוירים ב-::before.
  const source = (code) => code.textContent.replace(/\\n$/, "")

  async function write(text) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {}
    // בלי Clipboard API (כתובת לא מאובטחת, דפדפן ישן): דרך textarea זמני.
    // NoCopy.tsx לא חוסם העתקה מ-textarea.
    const area = document.createElement("textarea")
    area.value = text
    area.readOnly = true
    area.style.cssText = "position:fixed;top:0;opacity:0;pointer-events:none"
    document.body.append(area)
    area.select()
    let ok = false
    try { ok = document.execCommand("copy") } catch {}
    area.remove()
    return ok
  }

  async function copy(button, code, note) {
    const ok = await write(source(code))
    clearTimeout(timers.get(button))
    button.dataset.copied = ok ? "yes" : "failed"
    note.textContent = ok ? DONE : FAILED
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      button.animate(
        [{ transform: "scale(1)" }, { transform: "scale(0.86)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }],
        { duration: 380, easing: "ease-out" },
      )
    }
    timers.set(button, setTimeout(() => {
      delete button.dataset.copied
      // אחרי שהכיתוב דהה. כך גם העתקה נוספת תוקרא שוב בקורא מסך (role="status").
      timers.set(button, setTimeout(() => { note.textContent = "" }, 400))
    }, 1800))
  }

  function setup() {
    for (const pre of document.querySelectorAll("pre")) {
      const code = pre.querySelector(":scope > code")
      if (!code || pre.querySelector(":scope > .hd-copy")) continue
      if (code.classList.contains("mermaid") || pre.querySelector(".mermaid")) continue
      const button = document.createElement("button")
      button.type = "button"
      button.className = "hd-copy"
      button.dataset.tooltip = LABEL
      button.setAttribute("aria-label", LABEL)
      button.innerHTML = ICON
      const note = document.createElement("span")
      note.className = "hd-copy-note"
      note.setAttribute("role", "status")
      const onClick = () => copy(button, code, note)
      button.addEventListener("click", onClick)
      if (window.addCleanup) window.addCleanup(() => button.removeEventListener("click", onClick))
      pre.prepend(button, note)
    }
  }

  document.addEventListener("nav", setup)
  document.addEventListener("render", setup)
})()
`
  return CodeCopy
}) satisfies QuartzComponentConstructor
