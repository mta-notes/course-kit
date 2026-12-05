// תוכן העניינים, בראש העמודה הצדדית (שב-RTL מוצגת משמאל). הוא מחליף את זה של
// Quartz (התוסף table-of-contents עדיין קורא את הכותרות), משתי סיבות:
//   - של Quartz הוא כפתור שמקפל את הרשימה, וכאן היא תמיד פתוחה;
//   - הוא מסמן את הסעיף שקוראים עכשיו.
// בנוסף, פס דק לאורך הרשימה מראה כמה מהעמוד כבר נקרא.
//
// הרשימה מוצגת כולה כשיש לה מקום. כשהיא ארוכה מהמקום שיש לה בעמודה הצדדית היא
// נגללת בתוך עצמה (ScrollArea.tsx), עם רמז כשיש עוד מעל או מתחת, והסקריפט גולל
// אותה כך שהסעיף המסומן יישאר גלוי. פס ההתקדמות נשאר לאורך כל הגובה הגלוי שלה.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { HeadingText } from "./HeadingText"
import { REVEAL_IN_SCROLL_AREA, ScrollArea } from "./ScrollArea"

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
        <ScrollArea>
          <ul class="toc-content">
            {toc.map((entry) => (
              <li class={`depth-${entry.depth}`}>
                {/* כותרת ארוכה נחתכת ב-…, ובמעבר עכבר מופיעה במלואה (Tooltip.tsx). */}
                <a href={`#${entry.slug}`} data-for={entry.slug} data-tooltip={entry.text} data-tooltip-clipped>
                  <HeadingText text={entry.text} />
                </a>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </div>
    </nav>
  )
}

TableOfContents.afterDOMLoaded = `
(() => {
  ${REVEAL_IN_SCROLL_AREA}

  function setup() {
    const list = document.querySelector(".toc .toc-content")
    if (!list) return
    const progress = document.querySelector(".toc .hd-toc-progress")
    const entries = [...list.querySelectorAll("a[data-for]")]
      .map((link) => ({ link, heading: document.getElementById(link.dataset.for) }))
      .filter((entry) => entry.heading)
    if (entries.length === 0) return

    let marked = -2
    let frame
    // בטעינת העמוד הרשימה קופצת לסעיף; אחר כך היא מחליקה אליו.
    let smooth = false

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
      if (index >= 0) reveal(entries[index].link, smooth)
      smooth = true
    }

    const request = () => {
      if (frame === undefined) frame = requestAnimationFrame(update)
    }
    window.addEventListener("scroll", request, { passive: true })
    if (window.addCleanup) {
      window.addCleanup(() => {
        window.removeEventListener("scroll", request)
        if (frame !== undefined) cancelAnimationFrame(frame)
      })
    }
    update()
  }

  document.addEventListener("nav", setup)
})()
`

export default (() => TableOfContents) satisfies QuartzComponentConstructor
