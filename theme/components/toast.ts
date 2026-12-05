// הודעה קצרה בתחתית המסך (toast), לסקריפטים שרצים בדפדפן (HeadingLink.tsx,
// AskAI.tsx): הקוד של הפונקציה toast(message, failed). כל הסקריפטים משתמשים באותו
// אלמנט, כך שהודעה חדשה מחליפה את הקודמת. העיצוב ב-custom.scss ("הודעה קופצת").

export const SHOW_TOAST = `
  function toast(message, failed) {
    // מעבר עמוד מחליף את ה-body, ויכול לקחת את ההודעה איתו.
    let box = document.querySelector("body > .hd-toast")
    if (!box) {
      box = document.createElement("div")
      box.className = "hd-toast"
      box.setAttribute("role", "status")
      document.body.append(box)
      box.offsetWidth // כדי שגם ההופעה הראשונה תהיה באנימציה
    }
    box.textContent = message
    box.toggleAttribute("data-failed", Boolean(failed))
    box.dataset.open = ""
    clearTimeout(box.hdTimer)
    box.hdTimer = setTimeout(() => delete box.dataset.open, 2200)
  }
`
