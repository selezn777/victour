// Виктор 16.12: гондола спросом не пользуется - убрать из цены (по желанию, с детьми)
import { createClient } from '@supabase/supabase-js';
const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { data: tours } = await s.from('tours').select('id,slug,includes,excludes').in('slug',['phuquoc-utro-safari','phuquoc-vecher-safari']);
for (const t of tours) {
  if (!(t.includes||[]).some(x=>/Гондола/.test(x.ru))) { console.log('skip',t.slug); continue; }
  const { data: tiers } = await s.from('pricing_tiers').select('*').eq('tour_id',t.id);
  for (const r of tiers) await s.from('pricing_tiers').update({price_adult_usd:+r.price_adult_usd-8, price_child_usd:(r.price_child_usd==null?null:+r.price_child_usd-6)}).eq('id',r.id);
  const inc=t.includes.filter(x=>!/Гондола/.test(x.ru));
  const exc=[...t.excludes,{en:null,ru:'Гондола по каналам Венеции - по желанию, 200 000 ₫ с человека (детям обычно нравится)'}];
  await s.from('tours').update({includes:inc,excludes:exc}).eq('id',t.id);
  const { data: n } = await s.from('pricing_tiers').select('guest_count,price_adult_usd').eq('tour_id',t.id).order('guest_count');
  console.log(t.slug, n.map(x=>x.guest_count+':'+x.price_adult_usd).join(' '));
}
