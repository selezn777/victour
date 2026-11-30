// Фирменный чек брони ВикТур картинкой (порт scripts/receipt/receipt.py на canvas),
// чтобы Виктор выписывал его из CRM одной кнопкой и сразу отправлял в WhatsApp/Telegram.

export type ReceiptData = {
  title: string
  created: string
  tour: [string, string][]
  client: [string, string][]
  pay: [string, string][]
  dueNote?: string
  notes: string[]
  bring: string
  policy: string[]
  contact: string
}

const INK = "#181c24"
const SUB = "#606876"
const LINE = "#e2e5ec"
const GREEN = "#14b87e"
const DARK = "#0c2924"

function cssFont(varName: string, fallback: string) {
  if (typeof document === "undefined") return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  return v || fallback
}

export async function renderReceipt(d: ReceiptData, logoSrc = "/icon.png"): Promise<Blob> {
  const S = 2
  const W = 360 * S
  const M = 22 * S
  const heading = cssFont("--font-unbounded", "sans-serif")
  const sans = cssFont("--font-inter", "system-ui, sans-serif")
  const mono = cssFont("--font-geist-mono", "ui-monospace, monospace")
  await Promise.all(
    [`700 20px ${heading}`, `400 12px ${sans}`, `700 12px ${sans}`, `400 12px ${mono}`, `700 12px ${mono}`].map((f) =>
      document.fonts.load(f, "АаБб123").catch(() => null),
    ),
  )
  const logo = await new Promise<HTMLImageElement | null>((res) => {
    const im = new Image()
    im.onload = () => res(im)
    im.onerror = () => res(null)
    im.src = logoSrc
  })

  // Два прохода: сначала меряем высоту, потом рисуем на холсте нужного размера
  const draw = (ctx: CanvasRenderingContext2D, paint: boolean) => {
    let y = M
    const font = (w: number, size: number, fam: string) => `${w} ${size * S}px ${fam}`
    const text = (t: string, x: number, yy: number, f: string, color: string) => {
      if (!paint) return
      ctx.font = f
      ctx.fillStyle = color
      ctx.textBaseline = "top"
      ctx.fillText(t, x, yy)
    }
    const wrap = (t: string, f: string, maxw: number) => {
      ctx.font = f
      const out: string[] = []
      let line = ""
      for (const w of t.split(/\s+/)) {
        const n = line ? `${line} ${w}` : w
        if (ctx.measureText(n).width <= maxw || !line) line = n
        else {
          out.push(line)
          line = w
        }
      }
      if (line) out.push(line)
      return out
    }
    const hr = () => {
      y += 8 * S
      if (paint) {
        ctx.fillStyle = LINE
        ctx.fillRect(M, y, W - 2 * M, S)
      }
      y += 14 * S
    }
    const title = (t: string) => {
      text(t, M, y, font(700, 13, sans), INK)
      y += 22 * S
    }
    const row = (k: string, v: string, bold = false) => {
      text(k, M, y, font(400, 10.5, mono), SUB)
      const fv = font(bold ? 700 : 400, 11, mono)
      const x0 = M + 118 * S
      for (const ln of wrap(v, fv, W - M - x0)) {
        ctx.font = fv
        text(ln, W - M - ctx.measureText(ln).width, y, fv, INK)
        y += 17 * S
      }
    }
    const para = (t: string, size = 10, color = SUB, gap = 4) => {
      const f = font(400, size, sans)
      for (const ln of wrap(t, f, W - 2 * M)) {
        text(ln, M, y, f, color)
        y += Math.round(size * 1.45 * S)
      }
      y += gap * S
    }

    if (paint) {
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, W, ctx.canvas.height)
      if (logo) ctx.drawImage(logo, M, y, 52 * S, 52 * S)
    }
    text("ВикТур", M + 64 * S, y + 4 * S, font(700, 20, heading), DARK)
    text("туры по Фукуоку с русским гидом", M + 64 * S, y + 34 * S, font(400, 10.5, sans), SUB)
    y += 72 * S
    text(d.title, M, y, font(700, 14, sans), INK)
    y += 22 * S
    text(d.created, M, y, font(400, 10, mono), SUB)
    y += 18 * S
    hr()
    title("Тур")
    d.tour.forEach(([k, v]) => row(k, v))
    hr()
    title("Клиент")
    d.client.forEach(([k, v]) => row(k, v))
    hr()
    title("Оплата")
    d.pay.forEach(([k, v]) => row(k, v, k === "Итого" || k === "К доплате"))
    if (d.dueNote) {
      y += 2 * S
      para(d.dueNote, 10, SUB, 0)
    }
    if (d.notes.length) {
      hr()
      title("Важно")
      d.notes.forEach((t) => para(`• ${t}`))
    }
    if (d.bring) {
      hr()
      title("Что взять с собой")
      para(d.bring)
    }
    hr()
    title("Отмена и перенос")
    d.policy.forEach((t) => para(t, 9.5))
    hr()
    text(d.contact, M, y, font(700, 10.5, sans), DARK)
    y += 18 * S
    text("victour.online · Phu Quoc, Vietnam", M, y, font(400, 9.5, mono), SUB)
    y += 26 * S
    if (paint) {
      ctx.fillStyle = GREEN
      ctx.fillRect(0, y, W, 8 * S)
    }
    y += 8 * S
    return y
  }

  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = 10
  const ctx = canvas.getContext("2d")!
  const h = draw(ctx, false)
  canvas.height = h
  draw(ctx, true)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("canvas"))), "image/png"))
}

export const fmtVnd = (n: number) => `${Math.round(n).toLocaleString("de-DE")} đ`

export const RECEIPT_POLICY = [
  "Отмена или перенос до 17:00 накануне - удержание 30%; в день тура или неявка - 100%.",
  "Форс-мажор (шторм, решение властей): тур переносим или возвращаем деньги в течение 5 рабочих дней. Лёгкий дождь - не отмена.",
  "Сохраните этот чек до конца поездки.",
]

export const RECEIPT_NOTES = [
  "Будьте на ресепшене за 10 минут до времени забора.",
  "Гид может написать вам накануне, а может и не написать - это нормально, бронь в силе. Время забора мы пришлём сами.",
]

export const RECEIPT_BRING =
  "Купальник и полотенце, крем от солнца, головной убор, очки, удобная обувь, вода, наличные на личные расходы."
