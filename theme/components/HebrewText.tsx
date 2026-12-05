// טקסטים באנגלית שהתוספים של Quartz כותבים בעצמם, גם כשהשפה עברית: חלק כתובים
// בקוד שלהם, וחלק חסרים בתרגום העברי שלהם. הסקריפט מחליף כל אחד מהם בתרגום שלו,
// בטקסט ובתכונות (aria-label, title, placeholder), גם כשהוא נוצר אחרי הטעינה
// (תוצאות החיפוש). רק התאמה מלאה של המחרוזת מוחלפת, כך שתוכן העמודים לא נוגע.
//
// טקסט חדש באנגלית שמופיע באתר: מוסיפים אותו ל-HEBREW, בדיוק כמו שהוא כתוב.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

const HEBREW: Record<string, string> = {
  // החיפוש (@quartz-community/search)
  "No results.": "אין תוצאות.",
  "Try another search term?": "נסו לחפש מילה אחרת.",
  "Search results": "תוצאות החיפוש",
  "Tag suggestions": "הצעות לתגיות",
  "Filter by tag": "סינון לפי תגית",
  "No matching tags": "אין תגיות מתאימות",
  // הגרף (@quartz-community/graph)
  "Global Graph": "הגרף המלא",
  "Graph could not load. Check your network connection.": "הגרף לא נטען. בדקו את החיבור לאינטרנט.",
  // כפתור נסתר שספריית הציור של הגרף (PixiJS) מוסיפה במסך מגע, בשביל קורא מסך
  "select to enable accessibility for this content": "הפעלת נגישות לגרף",
  // תרשימי Mermaid (@quartz-community/obsidian-flavored-markdown)
  "Expand mermaid diagram": "הגדלת התרשים",
}

export default (() => {
  const HebrewText: QuartzComponent = () => null
  HebrewText.afterDOMLoaded = `
if (!window.__hdHebrewText) {
  window.__hdHebrewText = true
  const HEBREW = new Map(Object.entries(${JSON.stringify(HEBREW)}))
  const ATTRIBUTES = ["aria-label", "title", "placeholder"]

  function translateAttributes(element) {
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name)
      const hebrew = value && HEBREW.get(value.trim())
      if (hebrew) element.setAttribute(name, hebrew)
    }
  }
  function translateText(node) {
    const hebrew = HEBREW.get(node.data.trim())
    if (hebrew) node.data = hebrew
  }
  function translate(root) {
    if (root.nodeType === Node.TEXT_NODE) return translateText(root)
    if (!(root instanceof Element)) return
    translateAttributes(root)
    for (const element of root.querySelectorAll("*")) translateAttributes(element)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) translateText(node)
  }

  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") translateAttributes(record.target)
      else for (const node of record.addedNodes) translate(node)
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRIBUTES })
  document.addEventListener("nav", () => translate(document.body))
}
`
  return HebrewText
}) satisfies QuartzComponentConstructor
