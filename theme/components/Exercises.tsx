// הדוגמאות (התרגילים) של העמוד, בעמודה הצדדית מתחת לתוכן העניינים: כפתור לכל
// דוגמה, שקופץ אליה. בתוך הטקסט עצמו המספר לא מופיע; במקום הכותרת יש עוגן
// בלתי נראה. הרכיב קורא את הדוגמאות מ-exercises בראש הקובץ:
//
//   exercises:
//     - n: "3"            המספר שמוצג (כמו בקובץ ההרצאה)
//       id: ex-3          ה-id של העוגן בעמוד
//     - n: "3"
//       id: ex-3-2
//       continued: true   המשך של דוגמה שכבר הופיעה
//       note: "המשך"      אופציונלי: מוצג כשהעכבר עומד על הכפתור
//
// עמוד בלי exercises לא מציג כלום, ולכן קורס שלא משתמש בזה לא מרגיש בו.
// כמו בתוכן העניינים, הדוגמה שקוראים עכשיו מסומנת.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"

interface Exercise {
  n: string | number
  id: string
  note?: string
  continued?: boolean
}

const isExercise = (value: unknown): value is Exercise =>
  typeof value === "object" && value !== null && "id" in value && "n" in value

const Exercises: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
  const raw = fileData.frontmatter?.exercises
  const exercises = Array.isArray(raw) ? raw.filter(isExercise) : []
  if (exercises.length === 0) return null
  const count = new Set(exercises.map((ex) => String(ex.n))).size
  return (
    <nav class="hd-exercises" aria-labelledby="hd-exercises-title">
      <h3 id="hd-exercises-title">
        דוגמאות בעמוד <span class="hd-exercises-count">{count}</span>
      </h3>
      <ul>
        {exercises.map((ex) => {
          const label = ex.continued ? `דוגמה ${ex.n}, המשך` : `דוגמה ${ex.n}`
          const title = ex.note && !ex.continued ? `${label}: ${ex.note}` : label
          return (
            <li>
              <a
                href={`#${ex.id}`}
                data-for={ex.id}
                class={ex.continued ? "is-continued" : undefined}
                aria-label={title}
                title={title}
              >
                {String(ex.n)}
                {ex.continued && <span aria-hidden="true">+</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

Exercises.afterDOMLoaded = `
(() => {
  function setup() {
    const links = [...document.querySelectorAll(".hd-exercises a[data-for]")]
      .map((link) => ({ link, anchor: document.getElementById(link.dataset.for) }))
      .filter((entry) => entry.anchor)
    if (links.length === 0) return

    let marked = -2
    let frame
    function update() {
      frame = undefined
      const line = Math.min(window.innerHeight * 0.35, 280)
      let index = -1
      for (let i = 0; i < links.length; i++) {
        if (links[i].anchor.getBoundingClientRect().top <= line) index = i
        else break
      }
      if (index === marked) return
      marked = index
      links.forEach((entry, i) => {
        entry.link.classList.toggle("current", i === index)
        if (i === index) entry.link.setAttribute("aria-current", "location")
        else entry.link.removeAttribute("aria-current")
      })
    }
    const request = () => {
      if (frame === undefined) frame = requestAnimationFrame(update)
    }
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("resize", request, { passive: true })
    if (window.addCleanup) {
      window.addCleanup(() => {
        window.removeEventListener("scroll", request)
        window.removeEventListener("resize", request)
        if (frame !== undefined) cancelAnimationFrame(frame)
      })
    }
    update()
  }
  document.addEventListener("nav", setup)
})()
`

export default (() => Exercises) satisfies QuartzComponentConstructor
