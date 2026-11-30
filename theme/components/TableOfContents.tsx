// תוכן העניינים, בראש העמודה הצדדית (שב-RTL מוצגת משמאל). הוא מחליף את זה של
// Quartz (התוסף table-of-contents עדיין קורא את הכותרות), משתי סיבות:
//   - של Quartz הוא כפתור שמקפל את הרשימה, וכאן היא תמיד פתוחה;
//   - הוא מסמן את הסעיף שקוראים עכשיו.
// בנוסף, פס דק לאורך הרשימה מראה כמה מהעמוד כבר נקרא.
//
// הרשימה מוצגת כולה, בלי תיבה שנגללת בתוכה. כשהיא ארוכה מגובה העמודה הצדדית
// הסקריפט מצמצם אותה בשלבים (data-density על .toc, והעיצוב ב-custom.scss): קודם
// המרווחים בין השורות, ואחר כך הגופן. רק אם גם זה לא מספיק (עמוד עם עשרות
// כותרות על מסך נמוך) העמודה כולה נגללת, והסקריפט גולל אותה כך שהסעיף המסומן יישאר
// גלוי. הגרף והקישורים שמתחת לרשימה לא נכנסים לחישוב: הם יורדים למטה והעמודה נגללת.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { HeadingText } from "./HeadingText"

interface TocEntry {
  depth: number
  text: string
  slug: string
}

const TableOfContents: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
  const toc = (fileData as { toc?: TocEntry[] }).toc
  if (!toc || toc.length === 0) return null
  return (
    <nav class="toc" aria-labelledby="hd-toc-title">
      <h3 class="toc-header" id="hd-toc-title">
        תוכן העניינים
      </h3>
      <div class="hd-toc-body">
        <span class="hd-toc-progress" aria-hidden="true" />
        <ul class="toc-content">
          {toc.map((entry) => (
            <li class={`depth-${entry.depth}`}>
              <a href={`#${entry.slug}`} data-for={entry.slug}>
                <HeadingText text={entry.text} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

TableOfContents.afterDOMLoaded = `
(() => {
  function setup() {
    const list = document.querySelector(".toc .toc-content")
    if (!list) return
    const progress = document.querySelector(".toc .hd-toc-progress")
    const entries = [...list.querySelectorAll("a[data-for]")]
      .map((link) => ({ link, heading: document.getElementById(link.dataset.for) }))
      .filter((entry) => entry.heading)
    if (entries.length === 0) return

    const toc = list.closest(".toc")
    const rail = toc.closest(".sidebar")
    let marked = -2
    let frame

    // מצמצם את הרשימה עד שהיא נכנסת בגובה העמודה (בלי מה שמתחתיה). בטאבלט ובטלפון
    // תוכן העניינים מוסתר ואין מה למדוד.
    function fit() {
      toc.removeAttribute("data-density")
      if (!rail || toc.offsetHeight === 0) return
      const style = getComputedStyle(rail)
      const room = rail.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      for (let density = 1; density <= 3 && toc.offsetHeight > room; density++) {
        toc.setAttribute("data-density", String(density))
      }
    }

    // רק כשהעמודה כולה נגללת: גוללת אותה, אף פעם לא את העמוד, כך שהסעיף יהיה באמצע.
    function reveal(link) {
      if (!rail || rail.scrollHeight <= rail.clientHeight + 1) return
      const box = rail.getBoundingClientRect()
      const item = link.getBoundingClientRect()
      if (item.top >= box.top + 8 && item.bottom <= box.bottom - 8) return
      const top = rail.scrollTop + item.top - box.top - (box.height - item.height) / 2
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      rail.scrollTo({ top, behavior: calm ? "auto" : "smooth" })
    }

    function update() {
      frame = undefined
      const doc = document.documentElement
      const scrollable = doc.scrollHeight - window.innerHeight
      if (progress) progress.style.setProperty("--hd-read", String(scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 1))

      // הסעיף שקוראים מתחיל בכותרת האחרונה שהגיעה לקו הזה, קצת מתחת לראש המסך.
      const line = Math.min(window.innerHeight * 0.3, 240)
      let index = -1
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].heading.getBoundingClientRect().top <= line) index = i
        else break
      }
      if (index === -1 && entries[0].heading.getBoundingClientRect().top < window.innerHeight) index = 0
      // בסוף העמוד, הסעיף האחרון יכול להיות קצר מכדי שכותרתו תגיע לקו.
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= doc.scrollHeight - 2
      if (atEnd) index = entries.length - 1

      if (index === marked) return
      marked = index
      entries.forEach((entry, i) => {
        entry.link.classList.toggle("current", i === index)
        if (i === index) entry.link.setAttribute("aria-current", "location")
        else entry.link.removeAttribute("aria-current")
      })
      if (index >= 0) reveal(entries[index].link)
    }

    const request = () => {
      if (frame === undefined) frame = requestAnimationFrame(update)
    }
    let alive = true
    const refit = () => {
      if (!alive) return
      fit()
      marked = -2
      request()
    }
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("resize", refit, { passive: true })
    if (window.addCleanup) {
      window.addCleanup(() => {
        alive = false
        window.removeEventListener("scroll", request)
        window.removeEventListener("resize", refit)
        if (frame !== undefined) cancelAnimationFrame(frame)
      })
    }
    fit()
    // הגופן נטען אחרי הציור הראשון, והשורות משתנות איתו.
    if (document.fonts) document.fonts.ready.then(refit)
    update()
  }

  document.addEventListener("nav", setup)
})()
`

export default (() => TableOfContents) satisfies QuartzComponentConstructor
