// Вебхук Instagram (Meta) для приложения «VicTour Agent». Без подписки на поле
// messages Meta не открывает 24-часовое окно ответа через API для части
// переписок (ошибка 2534022 «вне окна» при ответе клиенту, 30.11).
// GET - проверка подписки (hub.verify_token), POST - события; Meta всегда
// получает 200, иначе будет повторять доставку. Сами сообщения читаем через
// Graph API, здесь ничего не храним.

const VERIFY_TOKEN = process.env.IG_WEBHOOK_VERIFY_TOKEN ?? "victour-ig-hook"

export function GET(req: Request) {
  const u = new URL(req.url)
  if (u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === VERIFY_TOKEN) {
    return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 })
  }
  return new Response("forbidden", { status: 403 })
}

export async function POST(req: Request) {
  await req.text().catch(() => "")
  return new Response("ok", { status: 200 })
}
