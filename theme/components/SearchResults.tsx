// מה החיפוש מוצא, באיזה סדר, ומה מסומן. החלון, שורת החיפוש, המקלדת והתצוגה המקדימה
// הם של התוסף (@quartz-community/search), והרכיב הזה מחליף אחריו את רשימת התוצאות ואת
// הסימון. כי בתוסף:
//   - מילה מתחילה רק אחרי רווח, ולכן "ב־Lambda" או "(Lambda" לא נמצאים בחיפוש lambda;
//   - כל מילה מהחיפוש מסומנת בכל מקום, גם בתוך מילה אחרת ("זה" בתוך "מזהה"), גם כשחיפשו
//     משפט שלם שנמצא בעמוד;
//   - מוצגות 8 התוצאות הראשונות לפי הדירוג שלו, גם כשהמשפט עצמו נמצא בעמוד אחר;
//   - התצוגה המקדימה נגללת אל המילה הארוכה ביותר שסומנה, ובחישוב שעובר אותה.
//
// כאן:
//   - מילה היא רצף של אותיות וספרות. מילה בטקסט מתאימה למילה מהחיפוש כשהיא אותה מילה,
//     או אותה מילה עם אותיות שימוש לפניה (ו, ה, ב, כ, ל, מ, ש: "וזה", "בפונקציה"). מילה
//     של 3 תווים ומעלה מתאימה גם למילים שמתחילות בה ("lamb" ← "Lambda"), כדי שאפשר יהיה
//     לחפש תוך כדי הקלדה. אותיות גדולות וקטנות, ואות סופית ורגילה, נחשבות אותו דבר.
//   - תוצאה היא עמוד שיש בו את החיפוש כמשפט (המילים ברצף ובסדר שלהן), או את כל המילים
//     שלו, כל אחת במקום אחר. מילים קצרות ונפוצות ("זה", "של", "the", ב-STOP) מחפשים רק
//     כחלק מהמשפט. קודם העמודים שהמשפט בשם שלהם, אחר כך אלה שהוא בטקסט שלהם, אחר כך
//     אלה שכל המילים בשם שלהם, ובסוף השאר; בכל דרגה, קודם מי שיש בו יותר התאמות.
//   - בתוצאה ובתצוגה המקדימה מסומן המשפט, ורק כשהוא לא בעמוד, כל מילה לחוד. מתחת לשם
//     התוצאה מוצג הקטע שבו המשפט (או המקום שבו הכי הרבה מילים מהחיפוש קרובות), והתצוגה
//     המקדימה נגללת אליו, לשליש הגובה שלה. גם כשתמונות מעליו נטענות ומזיזות אותו היא
//     נשארת עליו, עד שגוללים בה.
//   - כשאין אף תוצאה כזו (למשל אחרי שתי האותיות הראשונות של מילה) נשארות התוצאות של
//     התוסף, וגם חיפוש תגיות (#) נשאר שלו.
//
// הרכיב לא מציג כלום, ו-theme/site.ts מציב אותו פעם אחת. הוא נשען על מה שהתוסף בונה
// (.results-container, .result-card, .preview-container, .preview-inner, ‏fetchData של
// Quartz): אם עדכון של התוסף משנה את זה, מתקנים כאן.
//
// אחרי כל תצוגה מקדימה חדשה נשלח PREVIEW_EVENT, ובו box (.preview-container) ו-mark (הסימון
// שגוללים אליו, אם יש): theme/transforms/diagramSteps.ts מפעיל בה את הציורים עם השלבים.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

/** נשלח על document אחרי שתצוגה מקדימה חדשה סומנה. */
export const PREVIEW_EVENT = "hd-search-preview"

export default (() => {
  const Component: QuartzComponent = () => null

  Component.afterDOMLoaded = `
if (!window.__hdSearch) {
  window.__hdSearch = true
  const LIMIT = 8
  // מילים שמחפשים רק כחלק מהמשפט: בעמוד בעברית "זה" ו"של" נמצאים כמעט בכל פסקה.
  const STOP = "של את עם על אל זה זו זאת כך לא כן כי גם אם או יש אין הוא היא הם הן מה מי כל רק אז כמו אבל" +
    " the a an of to in on at is are be and or for with by it as"
  const PREFIXES = "ובכלמשה"
  const FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" }
  const WORD = /[\\p{L}\\p{M}\\p{N}]+(?:["'״׳][\\p{L}\\p{M}\\p{N}]+)*/gu
  // גבול בין פסקאות בתצוגה המקדימה: משפט לא נמשך מעבר לו.
  const BREAK = "\\u0000"
  // מה שלא מסמנים בתוכו: נוסחאות וציורים.
  const SKIP = ".katex, svg, script, style"
  const BLOCKS = "p, li, td, th, h1, h2, h3, h4, h5, h6, pre, blockquote, figcaption, dt, dd, summary, div"

  const norm = (word) =>
    word.toLowerCase().normalize("NFD").replace(/[\\p{M}"'״׳]/gu, "").replace(/[ךםןףץ]/g, (c) => FINALS[c])
  const stop = new Set(STOP.split(" ").map(norm))
  const tokenize = (text) =>
    [...text.matchAll(WORD)].map((m) => ({ start: m.index, end: m.index + m[0].length, word: norm(m[0]) }))

  // האם מילה מהטקסט מתאימה למילה מהחיפוש (שתיהן אחרי norm).
  function same(word, term) {
    const loose = term.length >= 3
    for (let i = 0; i <= 3 && i < word.length; i++) {
      if (i > 0 && !PREFIXES.includes(word[i - 1])) break
      const rest = i ? word.slice(i) : word
      if (rest === term || (loose && rest.startsWith(term))) return true
    }
    return false
  }

  function parse(value) {
    if (/(^|\\s)#/.test(value)) return null
    const terms = tokenize(value).map(({ word }) => word).filter(Boolean)
    if (!terms.length) return null
    const keys = [...new Set(terms.filter((term) => term.length > 1 && !stop.has(term)))]
    return { terms, keys: keys.length ? keys : [...new Set(terms)] }
  }
  const queryOf = (element) => parse(element.closest(".search")?.querySelector(".search-bar")?.value ?? "")

  // כל המקומות שבהם מילות החיפוש באות ברצף ובסדר שלהן, כ-[תחילה, סוף] בטקסט.
  function phrases(text, tokens, terms) {
    const found = []
    for (let i = 0; i + terms.length <= tokens.length; i++) {
      let j = 0
      while (
        j < terms.length &&
        same(tokens[i + j].word, terms[j]) &&
        (j === 0 || adjacent(text, tokens[i + j - 1], tokens[i + j]))
      )
        j++
      if (j < terms.length) continue
      found.push([tokens[i].start, tokens[i + j - 1].end])
      i += j - 1
    }
    return found
  }
  const adjacent = (text, a, b) => b.start - a.end <= 3 && !text.slice(a.end, b.start).includes(BREAK)

  // מה לסמן בטקסט, ואיפה להתמקד: המשפט (ההופעה הראשונה שלו), ואם הוא לא שם, כל מילה
  // חשובה לחוד, והמקום שבו הכי הרבה מילים שונות מהחיפוש באות בטווח של 15 מילים.
  function focus(text, tokens, query) {
    const spans = phrases(text, tokens, query.terms)
    if (spans.length) return { spans, at: spans[0][0] }
    const hits = []
    tokens.forEach((token, index) => {
      const key = query.keys.find((key) => same(token.word, key))
      if (key) hits.push({ index, key })
    })
    if (!hits.length) return null
    let best = hits[0]
    let most = 0
    hits.forEach((hit, h) => {
      const near = new Set()
      for (let k = h; k < hits.length && hits[k].index < hit.index + 15; k++) near.add(hits[k].key)
      if (near.size > most) [best, most] = [hit, near.size]
    })
    return { spans: hits.map(({ index }) => [tokens[index].start, tokens[index].end]), at: tokens[best.index].start }
  }

  // ---------------------------------------------------------------- רשימת התוצאות

  // העמודים, מאותו קובץ שהתוסף מחפש בו (contentIndex.json, ‏fetchData של Quartz). מפורקים
  // למילים בחיפוש הראשון.
  let index = null
  let pages = null
  if (typeof fetchData !== "undefined") fetchData.then((data) => (index = data)).catch(() => {})
  const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#039;": "'" }
  const decode = (text) => String(text ?? "").replace(/&(?:amp|lt|gt|quot|#0?39);/g, (entity) => ENTITIES[entity])
  function ready() {
    if (!pages && index && typeof index === "object") {
      pages = Object.entries(index).map(([slug, page], order) => {
        const title = decode(page?.title)
        const text = decode(page?.content)
        // סדר הפרקים בקורס (המספר בשם הקובץ), לתוצאות שאין ביניהן הבדל אחר.
        const chapter = Number(slug.match(/(?:^|\\/)(\\d+)-[^/]*$/)?.[1] ?? 1e6)
        return { slug, title, text, order: chapter * 1e4 + order, titleTokens: tokenize(title), textTokens: tokenize(text) }
      })
    }
    return pages
  }

  function search(query) {
    const found = []
    for (const page of pages) {
      const inTitle = phrases(page.title, page.titleTokens, query.terms).length > 0
      const inText = phrases(page.text, page.textTokens, query.terms).length
      const keys = new Set()
      let hits = 0
      for (const token of page.textTokens)
        for (const key of query.keys)
          if (same(token.word, key)) {
            keys.add(key)
            hits++
          }
      const titleKeys = query.keys.filter((key) => page.titleTokens.some((token) => same(token.word, key)))
      for (const key of titleKeys) keys.add(key)
      if (!inTitle && !inText && keys.size < query.keys.length) continue
      const rank = inTitle ? 3 : inText ? 2 : titleKeys.length === query.keys.length ? 1 : 0
      found.push({ page, rank, count: inText || hits })
    }
    return found
      .sort((a, b) => b.rank - a.rank || b.count - a.count || a.page.order - b.page.order)
      .slice(0, LIMIT)
      .map(({ page }) => page)
  }

  // הטקסט בין from ל-to, עם span.highlight על הטווחים (כמו אצל התוסף, לאותו עיצוב).
  function marked(text, from, to, spans) {
    const fragment = document.createDocumentFragment()
    let at = from
    for (const [start, end] of spans) {
      if (end <= from || start >= to) continue
      if (start > at) fragment.append(text.slice(at, start))
      const mark = document.createElement("span")
      mark.className = "highlight"
      mark.textContent = text.slice(Math.max(start, at), Math.min(end, to))
      fragment.append(mark)
      at = Math.min(end, to)
    }
    if (to > at) fragment.append(text.slice(at, to))
    return fragment
  }

  // תוצאה, כמו שהתוסף בונה אותה: השם, ומתחתיו כ-30 מילים סביב המקום שנמצא.
  function card(page, query) {
    const link = document.createElement("a")
    link.className = "result-card"
    link.id = page.slug
    link.href = (document.body.dataset.basepath ?? "") + "/" + page.slug
    const title = document.createElement("h3")
    title.className = "card-title"
    title.append(marked(page.title, 0, page.title.length, focus(page.title, page.titleTokens, query)?.spans ?? []))
    const excerpt = document.createElement("p")
    excerpt.className = "card-description"
    const tokens = page.textTokens
    if (tokens.length) {
      const found = focus(page.text, tokens, query)
      const center = found ? tokens.findIndex((token) => token.start >= found.at) : 0
      const first = Math.max(0, center - 8)
      const last = Math.min(tokens.length - 1, first + 30)
      if (first > 0) excerpt.append("…")
      excerpt.append(marked(page.text, tokens[first].start, tokens[last].end, found?.spans ?? []))
      if (last < tokens.length - 1) excerpt.append("…")
    }
    link.append(title, excerpt)
    return link
  }

  // התוסף מצייר את התוצאות ומיד אחר כך (await) מסמן את הראשונה ופותח אותה בתצוגה
  // המקדימה. ה-MutationObserver רץ ביניהם, ולכן הוא מסמן ופותח את הראשונה שלנו.
  function rewriteResults(container) {
    if (!container.querySelector(".result-card")) return
    const query = queryOf(container)
    if (!query || !ready()) return
    const found = search(query)
    if (found.length) container.replaceChildren(...found.map((page) => card(page, query)))
  }

  // ---------------------------------------------------------------- התצוגה המקדימה

  // צמתי הטקסט של העמוד, כטקסט אחד: לכל צומת המקום שבו הוא מתחיל, ובין פסקאות BREAK.
  function collect(root) {
    const nodes = []
    let text = ""
    let block
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    for (let node; (node = walker.nextNode()); ) {
      const own = node.parentElement.closest(BLOCKS)
      if (own !== block) [text, block] = [text + BREAK, own]
      nodes.push({ node, start: text.length })
      text += node.nodeValue
    }
    return { text, nodes }
  }

  // עוטף כל טווח ב-span.highlight, גם טווח שעובר בין כמה צמתים ("כך זה נראה ב־" ואחריו
  // מילה מודגשת). מהסוף להתחלה: כשעוטפים חלק מצומת, מה שלפניו נשאר באותו צומת, ולכן
  // המיקומים של הטווחים הקודמים לא זזים. מחזיר את הסימון הראשון של כל טווח.
  function wrap(nodes, spans) {
    const firsts = []
    let k = nodes.length - 1
    for (let s = spans.length - 1; s >= 0; s--) {
      const [start, end] = spans[s]
      while (k > 0 && nodes[k].start >= end) k--
      for (let n = k; n >= 0; n--) {
        const { node, start: at } = nodes[n]
        if (at + node.nodeValue.length <= start) break
        const from = Math.max(start, at) - at
        const to = Math.min(end, at + node.nodeValue.length) - at
        if (to <= from) continue
        const range = document.createRange()
        range.setStart(node, from)
        range.setEnd(node, to)
        const mark = document.createElement("span")
        mark.className = "highlight"
        range.surroundContents(mark)
        firsts[s] = mark
        k = n
      }
    }
    return firsts
  }

  // גוללים אל הסימון, ונשארים עליו כשהתוכן מעליו גדל (תמונות שנטענות), עד שגוללים בעצמכם.
  let following = null
  const stopFollowing = () => {
    following?.disconnect()
    following = null
  }
  // סימון בשלב של ציור שעוד לא מוצג (עד שהנגן נטען רואים רק את הראשון): המקום של הציור.
  const hasPlace = (element) => element?.getClientRects().length > 0
  const placeOf = (mark) => [mark, mark?.closest(".sketchbit-steps")].find(hasPlace)
  function follow(container, inner, mark) {
    stopFollowing()
    const place = () => {
      if (!mark.isConnected) return stopFollowing()
      const top = (placeOf(mark) ?? mark).getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop
      container.scrollTop = Math.max(0, top - container.clientHeight / 3)
    }
    // התוסף גולל בתמונה הבאה (requestAnimationFrame), אל המילה הארוכה ביותר. הבקשה שלנו
    // נרשמה אחריו, ולכן היא האחרונה.
    requestAnimationFrame(place)
    following = new ResizeObserver(place)
    following.observe(inner)
  }

  // מחזיר את הסימון שגוללים אליו, אם יש.
  function rewritePreview(container) {
    const inner = container.querySelector(".preview-inner")
    if (!inner) return void stopFollowing()
    const query = queryOf(container)
    if (!query) return
    const before = collect(inner)
    const found = focus(before.text, tokenize(before.text), query)
    if (!found) return
    for (const mark of inner.querySelectorAll("span.highlight")) mark.replaceWith(...mark.childNodes)
    inner.normalize()
    // אותו טקסט בדיוק, רק בלי הסימונים של התוסף: המיקומים שנמצאו עדיין נכונים.
    const marks = wrap(collect(inner).nodes, found.spans)
    // גוללים אל הסימון הראשון מהמקום שנמצא והלאה שמוצג בעמוד: לא בתוך משהו מוסתר, כמו
    // "בעמוד הזה" שבראש העמוד, שמוצג רק בטלפון.
    const from = found.spans.findIndex(([start]) => start >= found.at)
    const target = marks.slice(from).find(placeOf) ?? marks.find(placeOf)
    if (target) follow(container, inner, target)
    return target
  }

  // ---------------------------------------------------------------- חיבור

  // התוסף יוצר את רשימת התוצאות ואת התצוגה המקדימה בתוך .search-layout רק אחרי שהוא
  // בונה את האינדקס שלו, ולכן מחכים שיופיעו שם.
  const watched = new WeakSet()
  function watch(element, rewrite) {
    if (!element || watched.has(element)) return
    watched.add(element)
    const observer = new MutationObserver(() => {
      rewrite(element)
      observer.takeRecords()
    })
    observer.observe(element, { childList: true })
  }
  function attach(layout) {
    watch(layout.querySelector(".results-container"), rewriteResults)
    const preview = layout.querySelector(".preview-container")
    if (preview && !watched.has(preview))
      for (const type of ["wheel", "touchstart", "pointerdown"])
        preview.addEventListener(type, stopFollowing, { passive: true })
    watch(preview, (box) => {
      const mark = rewritePreview(box)
      document.dispatchEvent(new CustomEvent("${PREVIEW_EVENT}", { detail: { box, mark } }))
    })
  }
  document.addEventListener("nav", () => {
    for (const layout of document.querySelectorAll(".search-layout")) {
      attach(layout)
      watch(layout, attach)
    }
  })
}
`
  return Component
}) satisfies QuartzComponentConstructor
