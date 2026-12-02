// כתיבה ללוח, לסקריפטים שרצים בדפדפן (CodeCopy.tsx, HeadingLink.tsx): הקוד של
// הפונקציה write(text), שמוחזר ממנה true אם ההעתקה הצליחה.

export const WRITE_CLIPBOARD = `
  async function write(text) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {}
    // בלי Clipboard API (כתובת לא מאובטחת, דפדפן ישן, הרשאה חסומה): דרך textarea
    // זמני. NoCopy.tsx לא חוסם העתקה מ-textarea.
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
`
