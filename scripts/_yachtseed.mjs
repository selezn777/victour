// node --env-file=.env.local scripts/_yachtseed.mjs : тур «Своя яхта Marmoris 68» (партнёр Marmoris, Виктор 30.11)
import { createClient } from "@supabase/supabase-js"
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const M = (n) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/tours/phuquoc-yakhta/m-${String(n).padStart(2, "0")}.webp`
const ru = (s) => ({ en: null, ru: s })
const item = (title, description, photos) => ({ day: 1, title: ru(title), description: ru(description), photos: photos.map(M), article_slug: null })
const row = {
  slug: "phuquoc-yakhta",
  title: ru("Своя яхта на закате: острова, ужин и салют"),
  short_description: ru("Двухпалубная яхта Marmoris 68 целиком для вашей компании до 12 человек. Острова юга, снорклинг и рыбалка у Гам Ги, закат прямо в море, ужин-буфет на борту и салют у Моста Поцелуев с воды. Напитки без ограничений и свой фотограф. Утренний выход 8:30-13:30 - 1450$."),
  duration_label: ru("15:00-20:30"),
  duration_days: 1, is_dalat_two_day: false, is_active: true, sort_order: 14,
  hero_image_url: M(1),
  gallery_urls: [1, 2, 7, 5, 10, 8, 3, 9, 6, 4, 11, 12, 13].map(M),
  itinerary: [
    item("Яхта только ваша", "Забираем из отеля (из центра и с юга бесплатно) и везём в порт Ан Тхой. На борту встречают приветственным напитком и тропическими фруктами. Marmoris 68 - двухпалубный катамаран: диваны на верхней палубе, лежаки и батутная сетка на носу, каюты, душ и туалет. Кроме вашей компании на борту только команда и фотограф.", [2, 3, 4]),
    item("Острова юга и стоянка у Гам Ги", "Идём вдоль островов архипелага Ан Тхой: Хон Зуа, Хон Тхом, Хон Рой. Встаём на якорь у Гам Ги, где лучший риф юга. Вода прозрачная, кораллы и рыбы видно прямо с палубы. Время ваше: кто-то загорает на сетке, кто-то сразу в воду.", [1, 5, 6]),
    item("Снорклинг, рыбалка, сап", "Маски, трубки и жилеты на борту, команда рядом в воде. Можно порыбачить с яхты или взять сап-борд. Гидроцикл, дайвинг, банан и e-foil - по желанию, оплачиваются отдельно на месте.", [11, 9]),
    item("Закат в море и ужин на борту", "Около 17:45 солнце садится прямо в море, а вы смотрите на это с верхней палубы, без толпы и чужих телефонов. В 18:00 накрывают ужин-буфет: креветки, устрицы с сыром, осётр на гриле, мидии, роллы, салаты и фрукты. Пиво, газировка, чай и кофе без ограничений весь вечер.", [10, 7, 8]),
    item("Салют у Моста Поцелуев", "В 20:00 яхта встаёт напротив Сансет Тауна, и над водой начинается салют у Моста Поцелуев. Вы встречаете его на воде, вдали от всех. В 20:30 возвращаемся в порт, машина отвозит в отель.", []),
  ],
  includes: ["Яхта Marmoris 68 целиком, до 12 человек", "Трансфер из отеля и обратно (центр и юг бесплатно)", "Приветственный напиток и тропические фрукты", "Ужин-буфет на борту: морепродукты, гриль, салаты, фрукты", "Пиво, газировка, чай, кофе без ограничений", "Профессиональный фотограф весь вечер", "Снорклинг, рыбалка, сап-борды, полотенца", "Каюты, душ, туалет, Wi-Fi на борту"].map(ru),
  excludes: ["Гидроцикл - 490 000 донг / 5 минут", "Дайвинг - от 690 000 донг", "Банан, e-foil - по прайсу на борту", "Трансфер с севера острова - доплата по району"].map(ru),
  ticket_options: [],
}
const { data: ex } = await db.from("tours").select("id").eq("slug", row.slug).maybeSingle()
const res = ex ? await db.from("tours").update(row).eq("id", ex.id).select("id").single() : await db.from("tours").insert(row).select("id").single()
if (res.error) throw res.error
const id = res.data.id
await db.from("pricing_tiers").delete().eq("tour_id", id)
const per = { 2: 775, 3: 520, 4: 390, 5: 310, 6: 260, 7: 225, 8: 195, 9: 175 }
const { error } = await db.from("pricing_tiers").insert(Object.entries(per).map(([g, p]) => ({ tour_id: id, guest_count: +g, price_adult_usd: p, price_child_usd: null })))
console.log(id, error?.message ?? "tiers ok")
