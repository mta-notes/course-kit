// מה שכל אתר קורס בונה תמיד באותה דרך. course.ts של הקורס נותן רק את מה
// שייחודי לו (שם, ריפו, כתובת, טקסטים של עמוד הבית):
//
//   import { createSite } from "./theme/site"
//   const site = await createSite({ … })
//   export default site.config
//   export const layout = site.layout
//
// scripts/assemble.mjs מעתיק את theme/ לתוך תיקיית Quartz, ולכן הנתיבים כאן
// הם הנתיבים שבתוכה.

import Flex from "../quartz/components/Flex"
import type { QuartzComponent } from "../quartz/components/types"
import { loadQuartzConfig, loadQuartzLayout } from "../quartz/plugins/loader/config-loader"
import { BrandIconLink, brandColors, writeBrandIcon } from "./brand"
import AskAI from "./components/AskAI"
import CalloutFold from "./components/CalloutFold"
import ChapterNav from "./components/ChapterNav"
import ChapterPager from "./components/ChapterPager"
import CodeCopy from "./components/CodeCopy"
import { Dialogs } from "./components/Dialog"
import Exercises from "./components/Exercises"
import FocusRing from "./components/FocusRing"
import GraphExtras from "./components/GraphExtras"
import HeadingLink from "./components/HeadingLink"
import HebrewText from "./components/HebrewText"
import HomeHero from "./components/HomeHero"
import IconMotion from "./components/IconMotion"
import ImageFade from "./components/ImageFade"
import NoCopy from "./components/NoCopy"
import NotFound from "./components/NotFound"
import PageActions from "./components/PageActions"
import PageHeader from "./components/PageHeader"
import PageScroll from "./components/PageScroll"
import RailToggle from "./components/RailToggle"
import { ScrollAreas } from "./components/ScrollArea"
import SearchResults from "./components/SearchResults"
import SiteSettings from "./components/SiteSettings"
import Shortcuts from "./components/Shortcuts"
import SkipLink from "./components/SkipLink"
import TableOfContents from "./components/TableOfContents"
import SideScroll from "./components/SideScroll"
import Tooltip from "./components/Tooltip"
import TopLayer from "./components/TopLayer"
import { DiscoveryHead, LlmsTxt } from "./discovery"
import { SocialImages } from "./socialImage"
import { BidiDirection } from "./transforms/bidiDirection"
import { CalloutTitles } from "./transforms/calloutTitles"
import { ChapterNumbers } from "./transforms/chapterNumbers"
import { SketchBitSteps, STEPS_PLAYER } from "./transforms/diagramSteps"
import { SketchBitStylesheet } from "./transforms/diagramStylesheet"
import { withoutDiagramDescriptions } from "./transforms/diagramText"
import { LineBreaks } from "./transforms/lineBreaks"
import { FontPreload } from "./transforms/fontPreload"
import { HeadingAnchors } from "./transforms/headingAnchors"

type Options<T extends (...args: never[]) => unknown> = NonNullable<Parameters<T>[0]>

export interface SiteOptions {
  /** שם הקורס: כותרת האתר, סיומת ה-<title> והפוטר. */
  name: string
  /** owner/name של הריפו ב-GitHub, לקישורי "לערוך את העמוד" ו"לדווח על טעות". */
  repository: string
  /** הכתובת שבה האתר מפורסם, בלי https://. ב-GitHub Pages: <משתמש>.github.io/<ריפו> */
  baseUrl: string
  /** הענף הראשי שלו. ברירת מחדל: main */
  branch?: string
  /** התיקייה שבה העמודים כתובים בריפו. ברירת מחדל: content */
  contentDir?: string
  hero: Options<typeof HomeHero>
  /** אופציונלי: איך נקראת הדרך חזרה בעמוד 404. ברירת מחדל: "לעמוד הבית". */
  notFound?: Omit<Options<typeof NotFound>, "repository">
  /**
   * אופציונלי: האייקון של האתר, בלשונית של הדפדפן ובראש האתר. אחד מאלה:
   *   - שם של אייקון מ-Lucide (https://lucide.dev/icons), בלבן על אריח בצבע
   *     האתר: "chart-column", "cpu", "sigma"
   *   - נתיב לתמונה בריפו של הקורס: "icon.svg" או "icon.png" (ריבועית). SVG בפורמט
   *     של Lucide מצויר בלבן על אריח, כמו אייקון של Lucide (theme/brand.tsx)
   * ברירת מחדל: הנוצה של הבסיס, בצבע האתר.
   */
  icon?: string
  /**
   * אופציונלי: הצבע המרכזי של האתר (קישורים, כפתורים, סימונים, האריח של האייקון),
   * כ-"#rrggbb". הגוון למצב כהה מחושב ממנו, וצבע בהיר מדי מוכהה עד שהוא קריא.
   * ברירת מחדל: הסגול של הבסיס.
   */
  color?: string
}

export async function createSite(site: SiteOptions) {
  const { name, repository, baseUrl, branch = "main", contentDir = "content" } = site

  const config = await loadQuartzConfig()
  // כל מה שתלוי בקורס מגיע מכאן, ו-quartz.config.yaml של הבסיס נשאר משותף.
  config.configuration.pageTitle = name
  config.configuration.pageTitleSuffix = ` | ${name}`
  config.configuration.baseUrl = baseUrl
  // התיאורים של ציורי SketchBit נשארים ב-HTML ולא בטקסט של העמוד (theme/transforms/diagramText.ts).
  config.plugins.transformers = config.plugins.transformers.map((plugin) =>
    plugin.name === "Description" ? withoutDiagramDescriptions(plugin) : plugin,
  )
  config.plugins.transformers.push(CalloutTitles(), BidiDirection(), LineBreaks(), HeadingAnchors(), FontPreload(), BrandIconLink(baseUrl))
  // ראשון מכולם: מספרי הסעיפים מתחלפים לפני שתוכן העניינים נבנה מהכותרות ולפני
  // שהקישורים ([[#2.1 …]]) הופכים לכתובות (theme/transforms/chapterNumbers.ts).
  config.plugins.transformers.unshift(ChapterNumbers())

  // canonical, ‏JSON-LD ו-llms.txt, למנועי חיפוש ולסוכני AI (theme/discovery.tsx).
  const course = { name, description: site.hero.lead, baseUrl }
  config.plugins.transformers.push(DiscoveryHead(course))
  config.plugins.emitters.push(LlmsTxt(course))

  // תמונת השיתוף של כל עמוד, במקום התמונה של Quartz (theme/socialImage.tsx).
  config.plugins.emitters.push(SocialImages())

  // הסגנונות של ציורי SketchBit, מ-content/sketchbit.css שהייבוא כותב בקורס שיש בו ציורים.
  // את הקובץ עצמו לא מעתיקים לאתר (theme/transforms/diagramStylesheet.ts).
  config.configuration.ignorePatterns.push("sketchbit.css")
  config.plugins.transformers.push(SketchBitStylesheet())

  // הנגן של ציורים עם שלבים, מ-content/sketchbit-steps.min.js שהייבוא כותב בקורס שיש בו כאלה.
  // הוא עובר לאתר כקובץ של תוסף, ונטען רק בעמוד שיש בו שלבים (theme/transforms/diagramSteps.ts).
  config.configuration.ignorePatterns.push(STEPS_PLAYER)
  config.plugins.transformers.push(SketchBitSteps())

  // הצבע והאייקון של הקורס (theme/brand.tsx).
  const colors = config.configuration.theme.colors
  const brand = site.color ? brandColors(site.color, colors.lightMode.light, colors.darkMode.light) : undefined
  if (brand) {
    Object.assign(colors.lightMode, brand.lightMode)
    Object.assign(colors.darkMode, brand.darkMode)
  }
  await writeBrandIcon(name, site.icon, brand?.base)

  // עמוד 404 משלנו, במקום הכותרת הריקה של Quartz.
  const notFound = config.plugins.pageTypes?.find((pageType) => pageType.name === "404")
  if (notFound) {
    notFound.body = () => NotFound({ homeText: "לעמוד הבית", ...site.notFound, repository })
  }

  // הפריסה ש-quartz.config.yaml בונה, עם הרכיבים של האתר.
  // שימו לב: "left" ו-"right" הם שמות האזורים של Quartz. ב-dir="rtl" הרשת
  // מתהפכת, ולכן "left" (רשימת הפרקים) מוצג בצד ימין ו-"right" (תוכן העניינים) בצד שמאל.
  const base = await loadQuartzLayout()
  // הגדרות האתר (כולל מצב כהה) בשורת החיפוש: הקבוצה toolbar של Quartz (Flex) נעטפת
  // בשורה שבסופה כפתור ההגדרות. אין פוטר.
  const left = (base.defaults.left ?? []).map((component) =>
    component.name === "Flex"
      ? Flex({ components: [{ Component: component, grow: true }, { Component: SiteSettings() }], gap: "0.5rem" })
      : component,
  )
  // ב-<title> של עמוד הבית, כששמו הוא שם הקורס, בלי הסיומת: "אלגוריתמים" ולא "אלגוריתמים | אלגוריתמים".
  const head = base.defaults.head
  const Head: QuartzComponent = (props) =>
    head({
      ...props,
      cfg: props.fileData.slug === "index" && props.fileData.frontmatter?.title === name ? { ...props.cfg, pageTitleSuffix: "" } : props.cfg,
    })
  const layout = await loadQuartzLayout({
    defaults: {
      head: Head,
      left: [SkipLink(), ...left, ChapterNav(), FocusRing(), Shortcuts(), NoCopy(), CodeCopy(), CalloutFold(), ImageFade(), ScrollAreas(), Dialogs(), SearchResults(), HeadingLink(), IconMotion(), HebrewText(), GraphExtras(), SideScroll(), Tooltip(), PageScroll(), TopLayer()],
      right: [
        // הכפתור שמסתיר את העמודה הזו ומחזיר אותה (ברוחב מחשב בלבד).
        RailToggle(),
        TableOfContents(),
        // רק בעמודים שיש בהם exercises בראש הקובץ.
        Exercises(),
        ...(base.defaults.right ?? []).filter((component) => component.name !== "TableOfContents"),
        // "ללמוד עם AI" (רק בפרקים) הוא הראשון בקבוצה "העמוד הזה", ולכן נמצא בתוכה.
        PageActions({ repository, baseUrl, branch, contentDir, place: "rail", ask: AskAI({ course: name, repository, branch, contentDir, place: "rail" }) }),
      ],
      beforeBody: [HomeHero(site.hero), PageHeader(), ...(base.defaults.beforeBody ?? [])],
      afterBody: [
        ...(base.defaults.afterBody ?? []),
        ChapterPager(),
        // אותם קישורים מתחת למאמר, ברוחבים שאין בהם עמודה צדדית.
        PageActions({ repository, baseUrl, branch, contentDir, place: "end", ask: AskAI({ course: name, repository, branch, contentDir, place: "end" }) }),
      ],
      footer: [],
    },
  })

  return { config, layout }
}
