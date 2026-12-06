// הגדרות האתר: כפתור גלגל שיניים ליד תיבת החיפוש, שפותח חלון (Dialog.tsx) ובו:
//
//   מראה          בהיר / כהה / לפי המכשיר (ברירת המחדל: לפי המכשיר, גם כשהוא מתחלף)
//   גודל הטקסט    ארבעה גדלים: המאמר כולו, עם התמונות והנוסחאות
//   רוחב השורות   צרות / רגילות / רחבות: רק במחשב, כי ברוחבים אחרים המסך קובע
//   ללמוד עם AI   העוזר שנפתח מיד, או "לשאול בכל פעם" (מה שקורה כשעוד לא בחרו)
//
// כל שינוי חל מיד ונשמר בדפדפן (localStorage), ו"לחזור להגדרות הרגילות" מוחק הכול.
// מה שלא נבחר לא נשמר בכלל, כך שהאתר ממשיך לעקוב אחרי המכשיר ואחרי ברירות המחדל.
//
// איך זה עובד: כל הגדרה נשמרת במפתח משלה. לפני שהעמוד מצויר (beforeDOMLoaded) הן
// מסומנות על <html>, כדי שהעמוד לא יהבהב בגודל או בצבע הלא נכונים:
//   theme       ← saved-theme="light|dark" (המפתח והתכונה של Quartz, שכל העיצוב בנוי עליהם)
//   hd-text     ← data-hd-text="small|large|larger"
//   hd-width    ← data-hd-width="narrow|wide"
// ומה שהן עושות כתוב ב-custom.scss ("הגדרות האתר"). העוזר של AI נשמר במפתח של
// AskAI.tsx, שמתעדכן כשמשנים אותו כאן.
//
// המצב הכהה של Quartz (darkmode) כבוי ב-quartz.config.yaml: הרכיב הזה מחליף אותו, כי
// שם אין "לפי המכשיר" (בחירה אחת נשמרת לתמיד). גם כאן נשלח themechange כשהמראה
// משתנה, ותרשימי Mermaid מצטיירים מחדש בצבעים החדשים.
//
// theme/site.ts מציב את הרכיב בשורת החיפוש. הגדרה חדשה: מוסיפים אותה ל-SETTINGS
// (ואם היא מסומנת על <html>, גם ל-ATTRIBUTES), ואת מה שהיא עושה ל-custom.scss.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { AI_EVENT, AI_KEY, SERVICES } from "./AskAI"
import { Dialog } from "./Dialog"
import { Icon, type IconName } from "./icons"
import { THEME_TOGGLE_EVENT } from "./Shortcuts"

interface Choice {
  /** ריק: ברירת המחדל, שלא נשמרת. */
  value: string
  label: string
  icon?: IconName
  /** במקום התווית מוצגת האות א בגודל הזה (התווית נשארת לקורא מסך). */
  sample?: string
}

interface Setting {
  /** המפתח ב-localStorage. */
  key: string
  label: string
  /** הסבר קצר מתחת לשם, כשצריך. */
  hint?: string
  choices: Choice[]
  /** רשימה נפתחת במקום שורת כפתורים: כשיש הרבה בחירות. */
  menu?: boolean
  /** רק במחשב: ברוחבים אחרים אין לה השפעה, והיא לא מוצגת. */
  desktopOnly?: boolean
}

const THEME_KEY = "theme"

const SETTINGS: Setting[] = [
  {
    key: THEME_KEY,
    label: "מראה",
    choices: [
      { value: "light", label: "בהיר", icon: "sun" },
      { value: "dark", label: "כהה", icon: "moon" },
      { value: "", label: "לפי המכשיר", icon: "monitor" },
    ],
  },
  {
    key: "hd-text",
    label: "גודל הטקסט",
    choices: [
      { value: "small", label: "קטן", sample: "0.8rem" },
      { value: "", label: "רגיל", sample: "0.95rem" },
      { value: "large", label: "גדול", sample: "1.12rem" },
      { value: "larger", label: "גדול מאוד", sample: "1.3rem" },
    ],
  },
  {
    key: "hd-width",
    label: "רוחב השורות",
    choices: [
      { value: "narrow", label: "צרות", icon: "linesNarrow" },
      { value: "", label: "רגילות", icon: "linesRegular" },
      { value: "wide", label: "רחבות", icon: "linesWide" },
    ],
    desktopOnly: true,
  },
  {
    key: AI_KEY,
    label: "ללמוד עם AI",
    hint: 'העוזר שנפתח מיד בלחיצה על "ללמוד עם AI" בפרק.',
    choices: [{ value: "", label: "לשאול בכל פעם" }, ...SERVICES.map(({ name }) => ({ value: name, label: name }))],
    menu: true,
  },
]

// ההגדרות שמסומנות על <html>, ושם התכונה של כל אחת ב-dataset.
const ATTRIBUTES: Record<string, string> = { "hd-text": "hdText", "hd-width": "hdWidth" }
const KEYS = SETTINGS.map(({ key }) => key)
const TITLE = "הגדרות האתר"

const ChoiceContent = ({ choice }: { choice: Choice }) =>
  choice.sample ? (
    <span class="hd-choice">
      <span class="hd-choice-sample" style={`font-size: ${choice.sample}`} aria-hidden="true">
        א
      </span>
      <span class="hd-sr">{choice.label}</span>
    </span>
  ) : (
    <span class="hd-choice">
      {choice.icon && <Icon name={choice.icon} />}
      {choice.label}
    </span>
  )

// הגדרה אחת: שם (והסבר), ומתחתיו שורת כפתורים או רשימה נפתחת.
function SettingField({ setting }: { setting: Setting }) {
  const id = `hd-setting-${setting.key}`
  const hint = setting.hint && (
    <p class="hd-setting-hint" id={`${id}-hint`}>
      {setting.hint}
    </p>
  )
  const classes = setting.desktopOnly ? "hd-setting hd-setting-desktop" : "hd-setting"
  if (setting.menu) {
    return (
      <div class={classes}>
        <label class="hd-setting-label" for={id}>
          {setting.label}
        </label>
        {hint}
        <div class="hd-select">
          <select id={id} data-key={setting.key} aria-describedby={setting.hint ? `${id}-hint` : undefined}>
            {setting.choices.map((choice) => (
              <option value={choice.value}>{choice.label}</option>
            ))}
          </select>
          <Icon name="chevronDown" />
        </div>
      </div>
    )
  }
  return (
    <fieldset class={classes}>
      <legend class="hd-setting-label">{setting.label}</legend>
      {hint}
      <div class="hd-choices">
        {setting.choices.map((choice) => (
          <label>
            <input type="radio" name={id} value={choice.value} data-key={setting.key} />
            <ChoiceContent choice={choice} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default (() => {
  const SiteSettings: QuartzComponent = () => (
    <div class="hd-settings-wrap">
      <button type="button" class="hd-settings-open" aria-haspopup="dialog" data-tooltip={TITLE}>
        <Icon name="settings" />
        <span class="hd-sr">{TITLE}</span>
      </button>
      <Dialog id="hd-settings-title" class="hd-settings" title={TITLE}>
        {SETTINGS.map((setting) => (
          <SettingField setting={setting} />
        ))}
        <div class="hd-settings-foot">
          {/* רק במכשיר עם עכבר, כלומר כנראה גם עם מקלדת (custom.scss). */}
          <button type="button" class="hd-keys-open">
            קיצורי מקלדת
          </button>
          <button type="button" class="hd-settings-reset">
            <Icon name="reset" />
            לחזור להגדרות הרגילות
          </button>
        </div>
      </Dialog>
    </div>
  )

  SiteSettings.beforeDOMLoaded = `
(() => {
  const root = document.documentElement
  const read = (key) => {
    try { return localStorage.getItem(key) } catch { return null }
  }
  root.setAttribute("saved-theme", read("${THEME_KEY}") || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"))
  for (const [key, name] of Object.entries(${JSON.stringify(ATTRIBUTES)})) {
    const value = read(key)
    if (value) root.dataset[name] = value
  }
})()
`

  SiteSettings.afterDOMLoaded = `
if (!window.__hdSettings) {
  window.__hdSettings = true
  const root = document.documentElement
  const ATTRIBUTES = ${JSON.stringify(ATTRIBUTES)}
  const KEYS = ${JSON.stringify(KEYS)}
  const darkDevice = window.matchMedia("(prefers-color-scheme: dark)")

  const read = (key) => {
    try { return localStorage.getItem(key) } catch { return null }
  }
  const write = (key, value) => {
    try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key) } catch {}
  }

  // מה שנבחר, ואם לא נבחר כלום, מה שהמכשיר מבקש (גם כשהוא מתחלף, למשל בערב).
  function applyTheme() {
    const theme = read("${THEME_KEY}") || (darkDevice.matches ? "dark" : "light")
    if (root.getAttribute("saved-theme") === theme) return
    // בלי מעברים בתמונה הזאת ובבאה (custom.scss, "הגדרות האתר").
    root.classList.add("hd-theme-switch")
    root.setAttribute("saved-theme", theme)
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }))
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("hd-theme-switch")))
  }
  darkDevice.addEventListener("change", applyTheme)

  // המקש D (Shortcuts.tsx): המראה ההפוך מזה שמוצג. כשההפוך הוא מה שהמכשיר מבקש,
  // הבחירה נמחקת והאתר חוזר לעקוב אחרי המכשיר, כך ששתי לחיצות מחזירות למצב הקודם.
  document.addEventListener("${THEME_TOGGLE_EVENT}", () => {
    const theme = root.getAttribute("saved-theme") === "dark" ? "light" : "dark"
    write("${THEME_KEY}", theme === (darkDevice.matches ? "dark" : "light") ? null : theme)
    applyTheme()
  })

  function apply(key) {
    if (key === "${THEME_KEY}") return applyTheme()
    if (key === "${AI_KEY}") return document.dispatchEvent(new CustomEvent("${AI_EVENT}"))
    const value = read(key)
    if (value) root.dataset[ATTRIBUTES[key]] = value
    else delete root.dataset[ATTRIBUTES[key]]
  }

  // הטופס לפי מה שנשמר עכשיו (גם מה שנבחר בינתיים במקום אחר, כמו העוזר בחלון של AI).
  // ערך שמור שאין לו בחירה (עוזר שהוסר מהרשימה) מראה את ברירת המחדל.
  function fill(dialog) {
    for (const select of dialog.querySelectorAll("select[data-key]")) {
      select.value = read(select.dataset.key) || ""
      if (select.selectedIndex < 0) select.value = ""
    }
    for (const group of dialog.querySelectorAll(".hd-choices")) {
      const radios = [...group.querySelectorAll("input[data-key]")]
      const value = read(radios[0].dataset.key) || ""
      const chosen = radios.find((radio) => radio.value === value) || radios.find((radio) => radio.value === "")
      for (const radio of radios) radio.checked = radio === chosen
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    if (target.closest(".hd-settings-open")) {
      const dialog = target.closest(".hd-settings-wrap").querySelector(".hd-settings")
      fill(dialog)
      dialog.showModal()
    } else if (target.closest(".hd-settings-reset")) {
      for (const key of KEYS) {
        write(key, null)
        apply(key)
      }
      fill(target.closest(".hd-settings"))
    }
  })
  document.addEventListener("change", (event) => {
    const field = event.target instanceof Element ? event.target.closest(".hd-settings [data-key]") : null
    if (!field) return
    write(field.dataset.key, field.value || null)
    apply(field.dataset.key)
  })
}
`

  return SiteSettings
}) satisfies QuartzComponentConstructor
