// תמונת השיתוף (og:image) של כל עמוד: מה שוואטסאפ, טלגרם וכל השאר מציגים כששולחים קישור.
// theme/site.ts מוסיף את התוסף שכאן לכל אתר קורס, ובקורס לא צריך לכתוב כלום.
//
//   - בפרק: שם הקורס בצבע האתר, הנושא (group), ושם הפרק בגדול. מאחוריהם מספר הפרק, ענק
//     ובגוון שקוף של צבע האתר. המספר הוא אותו מספר שבאתר (components/chapters.ts).
//   - בעמוד הבית: האייקון ושם הקורס.
//
// את התמונות מצייר @quartz-community/og-image (Satori), לתוך <עמוד>-og-image.webp, והוא גם
// כותב את התגיות ב-<head>. כאן רק העיצוב (imageStructure) והמספרים של הפרקים.
//
// Satori לא יודע לכתוב מימין לשמאל: הוא מצייר כל מחרוזת משמאל לימין, ועברית יוצאת הפוכה.
// לכן הטקסט מגיע אליו כבר בסדר שבו הוא אמור להיראות (visualRtl), מילה מילה, בשורה
// שמתמלאת מימין (row-reverse) ונשברת למטה. באותיות עבריות אין חיבורים בין אותיות, ולכן
// הפיכת הסדר מספיקה. רצף לטיני ("User pools", "Lambda") נשאר כמו שהוא, כמו בדפדפן.
//
// הגופן הוא Rubik, מ-typography שב-quartz.config.yaml (Satori לא קורא את Google Sans של האתר). התוסף מוריד אותו מ-Google Fonts
// בבנייה (ושומר ב-quartz/.quartz-cache/fonts), כי Satori לא קורא את קובצי ה-woff2 שבאתר.

import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { CustomOgImages } from "@quartz-community/og-image"
import sharp from "sharp"
import { write } from "../quartz/plugins/emitters/helpers"
import type { QuartzEmitterPluginInstance } from "../quartz/plugins/types"
import type { QuartzPluginData } from "../quartz/plugins/vfile"
import { chapterGroups } from "./components/chapters"

const WIDTH = 1200
const HEIGHT = 630

// ---------------------------------------------------------------- כיוון

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<" }
const graphemes = (text: string) => [...new Intl.Segmenter("he", { granularity: "grapheme" }).segment(text)].map((s) => s.segment)

/** קטע מימין לשמאל, בסדר שבו הוא נראה משמאל לימין: אותיות בסדר הפוך, וסוגריים מתהפכים. */
const visualRtl = (text: string) =>
  graphemes(text)
    .reverse()
    .map((char) => MIRROR[char] ?? char)
    .join("")

// רצף משמאל לימין: מאות לטינית או ספרה ועד האחרונה שאחריה, בלי עברית ובלי סוגריים באמצע.
const LTR_RUN = /[A-Za-z0-9](?:[^֐-׿()[\]{}<>]*[A-Za-z0-9])?/g

interface Word {
  text: string
  /** רווח אחרי המילה (בתמונה: משמאל לה). */
  space: boolean
}

/** פסקה מימין לשמאל, מחולקת למילים לפי הסדר שלהן, כל אחת בסדר שבו היא נראית. */
function rtlWords(text: string): Word[] {
  const tokens: { text: string; ltr: boolean }[] = []
  const pushRtl = (part: string) => {
    for (const piece of part.split(/( +)/)) if (piece) tokens.push({ text: piece, ltr: false })
  }
  let last = 0
  for (const match of text.matchAll(LTR_RUN)) {
    pushRtl(text.slice(last, match.index))
    tokens.push({ text: match[0], ltr: true })
    last = match.index! + match[0].length
  }
  pushRtl(text.slice(last))

  const words: Word[] = []
  for (const token of tokens) {
    if (!token.text.trim()) {
      if (words.length) words[words.length - 1].space = true
      continue
    }
    words.push({ text: token.ltr ? token.text : visualRtl(token.text), space: false })
  }
  return words
}

/** שורת טקסט עברי שנשברת כמו בדפדפן: מתחילה מימין, ושורה חדשה מתחת. */
function Rtl({ text, style }: { text: string; style: Record<string, string | number> }) {
  return (
    <div style={{ display: "flex", flexDirection: "row-reverse", flexWrap: "wrap", ...style }}>
      {rtlWords(text).map((word) => (
        <span style={{ marginLeft: word.space ? "0.26em" : 0, whiteSpace: "pre" }}>{word.text}</span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- העיצוב

interface ImageProps {
  cfg: { pageTitle: string; theme: { colors: { lightMode: Record<string, string> } } }
  fileData: QuartzPluginData
  iconBase64?: string
}

/** "#rrggbb" עם שקיפות. */
const alpha = (hex: string, opacity: number) => {
  const n = parseInt(hex.replace("#", ""), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`
}

function image(numbers: Map<string, string>, { cfg, fileData, iconBase64 }: ImageProps) {
  const colors = cfg.theme.colors.lightMode
  const course = cfg.pageTitle
  const slug = fileData.slug ?? ""
  const number = numbers.get(slug)
  const title = String(fileData.frontmatter?.title ?? course)
  const rawGroup = fileData.frontmatter?.group
  const group = typeof rawGroup === "string" && rawGroup.trim() ? rawGroup.trim() : undefined
  const isChapter = number !== undefined

  const icon = (size: number) =>
    iconBase64 ? <img src={iconBase64} width={size} height={size} style={{ borderRadius: size * 0.22 }} /> : null

  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        position: "relative",
        backgroundColor: colors.light,
        fontFamily: "Rubik",
        color: colors.dark,
      }}
    >
      {/* מספר הפרק, ענק ושקוף, בפינה השמאלית התחתונה. */}
      {isChapter && (
        <div
          style={{
            position: "absolute",
            left: 40,
            bottom: -110,
            fontSize: 440,
            fontWeight: 700,
            letterSpacing: -16,
            color: alpha(colors.secondary, 0.13),
          }}
        >
          {number}
        </div>
      )}
      {/* פס בצבע האתר בקצה הימני. */}
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 16, backgroundColor: colors.secondary }} />

      {isChapter ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            justifyContent: "space-between",
            width: "100%",
            padding: "72px 96px 80px 96px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "row-reverse", alignItems: "center" }}>
            {icon(56)}
            <Rtl text={course} style={{ fontSize: 34, fontWeight: 700, color: colors.secondary, marginRight: 20 }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", maxWidth: 860 }}>
            {group && group !== title && (
              <Rtl text={group} style={{ fontSize: 36, fontWeight: 500, color: colors.gray, marginBottom: 12, justifyContent: "flex-start" }} />
            )}
            <Rtl text={title} style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.15, justifyContent: "flex-start" }} />
          </div>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            padding: "0 120px",
          }}
        >
          {icon(144)}
          <Rtl text={course} style={{ fontSize: 96, fontWeight: 700, marginTop: 40, justifyContent: "center" }} />
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- התוסף

/**
 * התוסף של @quartz-community/og-image עם העיצוב שלמעלה. השם שלו נשאר CustomOgImages: לפיו
 * Quartz יודע לא לכתוב את התמונה הכללית (static/og-image.png, עם "Quartz 5") בכל עמוד.
 */
export function SocialImages(): QuartzEmitterPluginInstance {
  // מספרי הפרקים, לפני שהתוסף מצייר: imageStructure מקבל רק את העמוד עצמו.
  let numbers = new Map<string, string>()
  const remember = (content: [unknown, { data: QuartzPluginData }][]) => {
    numbers = new Map(
      chapterGroups(content.map(([, file]) => file.data))
        .flatMap((group) => group.chapters)
        .map((chapter) => [chapter.slug, chapter.number!]),
    )
  }

  const plugin = CustomOgImages({
    width: WIDTH,
    height: HEIGHT,
    imageStructure: (props: ImageProps) => image(numbers, props),
  }) as unknown as QuartzEmitterPluginInstance

  return {
    ...plugin,
    async *emit(ctx, content, resources) {
      remember(content as never)
      yield* plugin.emit(ctx, content, resources)
      // עמוד בלי קובץ (404) מקבל את static/og-image.png. Quartz שם שם את התמונה שלו, ולכן
      // כותבים עליה את התמונה של עמוד הבית.
      const home = await readFile(join(ctx.argv.output, "index-og-image.webp")).catch(() => undefined)
      if (home) {
        yield write({ ctx, content: await sharp(home).png().toBuffer(), slug: "static/og-image" as never, ext: ".png" })
      }
    },
    async *partialEmit(ctx, content, resources, changeEvents) {
      remember(content as never)
      if (plugin.partialEmit) yield* plugin.partialEmit(ctx, content, resources, changeEvents)
    },
  }
}
