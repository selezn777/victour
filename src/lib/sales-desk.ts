import { action, booked, deadline, historic, leadDue, shift, tier, type DayPlan } from "./vt-focus"

export type Client = {
  id:string; name:string; channel:string; contact:string|null; status:string; tour:string|null
  price_usd:number|null; people:number|null; date_from:string|null; date_to:string|null
  remind_on:string|null; created_at:string; updated_at:string
}
export type EventIG = { eid:string; uid:string; nick:string; body:string|null; stage:string; ts:number; crm:string }
export type Plan = {id:string; rev:number; client_id:string|null; changed?:boolean
  data:DayPlan & {pay?:string; rub?:number; usd?:number; balance?:string; paid?:string; price?:string; refs?:string}}
export type Partner = {
  id:string; agent:string; guest:string; service:string; channel:string; due:string; day:string;
  sent_mid?:number; mid?:number; outgoing?:boolean; kind?:string; last_time?:string;
  action:string; state:string; changed:boolean
}
export type Signal = {agent:string; topic:string; day_hint:string; kind:string; outgoing:boolean; at_time:string; mid:number}
export type Channel = "Instagram"|"Telegram"|"WhatsApp"|"Zalo"|"Сайт"|"CRM"
export type Lane = "sales"|"plan"|"agents"|"history"
export type Item = {
  key:string; lane:Lane; rank:number; channel:Channel; name:string; tag:string; next:string; text:string;
  time?:number; day?:string; details:string[]; price?:string; client?:string; link?:string; chat?:string; urgent?:boolean
}
export type Health = {mode:string; now:number; pending:number; unknown:number;
  progress:{dm:number;comments:number;crm:number;error?:unknown};review:{eid:string;detail:string}[]}
export type Site = {id:string; name:string; text:string; contact?:string; channel?:string; at:string;
  path:string; state:string; total?:number; handled:boolean}
export type Source = {
  now:number; clients:Client[]; events:EventIG[]; plan:Plan[]; ig:Health|null; site:Site[];
  partners:Partner[]; signals:Signal[]; tg:{healthy:boolean;polled:string|null}|null; warnings:string[]
}
export type Desk = ReturnType<typeof buildDesk>
const daySec=86400
export function inFocus(t:Item,desk:Desk) {
  if(t.urgent)return true
  if(t.lane==="plan")return !!t.day&&t.day<=shift(desk.today,1)&&t.rank<=2
  if(t.lane!=="sales")return false
  if(t.channel==="Сайт")return true
  if(t.tag==="Контакт по плану")return !!t.day&&t.day<=shift(desk.today,1)
  return t.rank<=3||!!t.time&&t.time>desk.now-daySec
}
const sec=(t:string)=>Math.floor(Date.parse(t)/1000)||0
const isoDay=(t:number)=>new Date((t+7*3600)*1000).toISOString().slice(0,10)
export const shortDate=(s:string)=>s.slice(8,10)+"."+s.slice(5,7)
export const money=(n:number)=>n.toLocaleString("ru-RU",{maximumFractionDigits:2})
export const clock=(s:number)=>new Date((s+7*3600)*1000).toISOString().slice(11,16)
const clean=(s?:string|null,max=160)=>(s||"").replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+\.\w+/gi,"[ссылка]")
  .replace(/(?:\+?\d[\s().-]*){7,}/g,"[номер]").replace(/\s+/g," ").trim().slice(0,max)
const username=(s:string)=>{
  const input=(s||"").trim().toLowerCase()
  const match=input.match(/^(?:(?:instagram|ig)\s*:\s*)?@?([a-z0-9_.]{1,30})(?:\s+·\s+[^@·\r\n]+)?$/)
  return match?.[1]||input.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-z0-9_.]{1,30})\/?(?:\?[^/#\s]+)?$/)?.[1]||""
}
function contact(ch:string,v?:string|null) {
  const value=v?.trim()||""
  if(ch==="whatsapp" && /^\+?[\d() -]+$/.test(value)){
    const number=value.replace(/\D/g,"")
    if(/^[1-9]\d{8,14}$/.test(number))return "https://wa.me/"+number
  }
  const nick=username(value)
  if(ch==="instagram"&&/^[a-z0-9_][\w.]{0,29}$/.test(nick))return "https://ig.me/m/"+nick
  if(ch==="telegram"&&/^[a-z][a-z0-9_]{4,31}$/.test(nick))return "https://t.me/"+nick
}
function channel(ch:string):Channel {
  return ch==="instagram"?"Instagram":ch==="whatsapp"?"WhatsApp":ch==="telegram"?"Telegram":"CRM"
}
function context(c?:Client) {
  if(!c)return []
  return [[clean(c.tour,100),c.date_from&&shortDate(c.date_from),c.people&&c.people+" чел."].filter(Boolean).join(" · "),
    c.price_usd&&Number(c.price_usd)>0?"Цена в CRM $"+money(Number(c.price_usd)):"",
    c.status==="booked"?"Бронь в CRM. Оплату проверить по записи в плане.":""].filter(Boolean)
}
function classify(text:string){
  const s=text.toLowerCase().replace(/ё/g,"е").trim()
  if(/не пишите|не надо писать|не беспоко|отпишите|unsubscribe|do not contact|^stop\b/.test(s))
    return {rank:98,tag:"Отказ",next:"Не писать повторно"}
  if(/не встрет|не приех|где (?:машина|гид|водитель)|опазд|срочно|отмен|возврат|вернит|жалоб|задерж|urgent|refund|cancel/.test(s))
    return {rank:0,tag:"Срочно",next:"Открыть диалог и проверить, что произошло"}
  if(/не актуально|неактуально|передумал|не интересует|отказываемся/.test(s)&&!/[?]|вместо|но /.test(s))
    return {rank:98,tag:"Отказ",next:"Не продолжать продажу"}
  if(/оплат|оплач|аванс|(?:^|\s)чек(?:ом|а)?(?:\s|[.!?,]|$)|перев[ео]л|реквизит|депозит|доплат|предоплат|паспорт|штамп/.test(s))
    return {rank:1,tag:"Расчёт или документы",next:"Сверить переписку и поступление до подтверждения"}
  if(/брони|бронь|берем|оформ|резерв|готов[ыа]? внести|есть (?:ли )?места|хотим взять|заброни|подтвержд/.test(s))
    return {rank:2,tag:"Интерес к брони",next:"Проверить места, состав гостей и условия аванса"}
  if(/цен[ауые]|стоимост|сколько|прайс|почем|на двоих|посчита|бюджет|дорого/.test(s))
    return {rank:3,tag:"Нужен расчёт",next:"Сверить дату и состав, дать итог за всех и размер аванса"}
  if(!s)return {rank:4,tag:"Вложение",next:"Посмотреть оригинал или прослушать голосовое"}
  if(/^(?:спасибо|благодарю)[\s!.,🙏👍❤️😊]*(?:все\s+)?(?:понял[аи]?|ясно|хорошо|ок)?[\s!.,🙏👍❤️😊]*$/u.test(s))
    return {rank:95,tag:"Короткий ответ",next:"Проверить, если ждали подтверждения"}
  if(/деньги получили.{0,8}спасибо/.test(s)&&!/[?]/.test(s))
    return {rank:95,tag:"Получение подтверждено гостем",next:"Если это возврат, сверить с расчётами"}
  return {rank:5,tag:"Входящее",next:"Прочитать диалог, проверить последний ответ и продолжить"}
}

export function buildDesk(src:Source) {
  const {now,clients,ig,tg}=src
  const today=isoDay(now),end=shift(today,7),items:Item[]=[],warnings=[...src.warnings]
  const byId=new Map(clients.map(c=>[c.id,c]))
  const igOK=!!ig&&ig.mode==="live"&&!ig.progress.error&&
    [ig.progress.dm,ig.progress.crm,ig.progress.comments].every((v,i)=>!!v&&now-v<=(i===2?480:300)&&v<=now+60)
  const tgOK=!!tg?.healthy&&!!tg.polled&&Math.abs(now-sec(tg.polled))<300
  if(!igOK)warnings.push("Instagram не подтвердил свежесть данных. Сверьте Direct и комментарии.")
  if(!tgOK)warnings.push("Проверьте свежие ответы трёх партнёров в Telegram.")
  if(ig?.pending)warnings.push("Instagram ждёт записи в CRM · "+ig.pending)
  if(ig?.unknown)warnings.push("Нужно проверить доставку в Instagram · "+ig.unknown+". Не дублируйте отправку.")
  const review=new Map((ig?.review||[]).map(e=>[e.eid,e.detail]))
  const igPeople=new Map<string,Client[]>()
  for(const c of clients)if(c.channel==="instagram"&&c.contact){
    const n=username(c.contact)
    if(!n)continue
    igPeople.set(n,[...(igPeople.get(n)||[]),c])
  }
  const groups=new Map<string,EventIG[]>(),seen=new Set<string>(),handled=new Set<string>()
  for(const e of [...src.events].sort((a,b)=>a.ts-b.ts)){
    if(!e.eid||seen.has(e.eid)||e.ts<now-daySec*2||e.ts>now+60||e.stage==="shadow")continue
    seen.add(e.eid)
    const id=e.uid||e.eid
    groups.set(id,[...(groups.get(id)||[]),e])
  }
  let answered=0,open=0,comments=0
  for(const events of groups.values()){
    const latest=events[events.length-1],n=username(latest.nick)
    const matches=igPeople.get(n)||[]
    const client=matches.length===1?matches[0]:undefined
    for(const c of matches)handled.add(c.id)
    const pending=events.filter(e=>e.stage!=="answered"||e.crm==="pending")
    const last=pending[pending.length-1]||latest
    const text=pending.map(e=>e.body||"").join(" ")
    const auto=pending.some(e=>["sending","ready"].includes(e.stage))
    const comment=pending.some(e=>e.eid.startsWith("c:"))
    const issue=pending.some(e=>e.crm==="pending"||/доставк/i.test(review.get(e.eid)||""))
    const recent=classify(last.body||"")
    const intent=recent.rank===98||recent.rank===95&&pending.length===1?recent:classify(text)
    let {tag,next,rank}=intent
    const showAnswered=!pending.length
    if(showAnswered){answered++;tag="Ответ учтён";next="Проверить при следующем сообщении";rank=99}
    else if(auto||issue){
      tag=issue?"Сверить доставку":"Автоответ в работе"
      next="Проверить результат в Instagram, повторно не писать";rank=issue?1:94
    }else if(rank!==98){
      if(comment&&rank>3){tag="Комментарий";next="Сверить публичный ответ и Direct перед продолжением";rank=5}
      if(pending.some(e=>!e.body)&&rank>3){tag="Есть вложение";next="Проверить оригинал перед ответом";rank=4}
      if(client?.status==="lost"&&rank>0){next="Карточка закрыта. Проверить, есть ли новый запрос";rank=6}
      if(client?.status==="booked"&&rank>0){
        tag=rank===2?"Уточнить состав брони":"Действующий гость"
        next="Сверить последний выбор с планом и ответами в других каналах"
        rank=Math.min(rank,2)
      }
      if(matches.length>1)next="Несколько карточек. Сверить гостя до ответа"
      if(!igOK||ig?.unknown)next="Проверить последнее сообщение и доставку в Instagram"
    }
    if(comment)comments++
    if(rank<90)open++
    const source=last.eid.startsWith("c:")?"Комментарий":"Direct"
    const linked=client?src.plan.filter(r=>r.client_id===client.id&&!historic(r.data,today)&&r.data.date).sort((a,b)=>a.data.date.localeCompare(b.data.date)):[]
    const outside=!showAnswered&&last.ts<=now-daySec
    if(outside&&rank<90)next="Старше суток. "+next
    items.push({key:"ig-"+latest.eid+"-"+last.eid+"-"+last.stage,lane:rank>=90?"history":"sales",
      channel:"Instagram",rank,tag,next,urgent:rank===0,name:clean(client?.name||n&&"@"+n||"Гость Instagram",60),
      text:source+" · "+(clean(last.body)||"Вложение или сообщение без текста"),time:last.ts,
      client:client?.id,chat:rank===98?undefined:contact("instagram",n),
      details:[...context(client),...linked.map(r=>shortDate(r.data.date)+" · "+clean(r.data.title,100)+" · "+clean(action(r.data),145)),
        ...events.slice(-6).map(e=>shortDate(isoDay(e.ts))+" "+clock(e.ts)+" · "+
        (e.eid.startsWith("c:")?"Комментарий":"Direct")+" · "+(clean(e.body)||"Вложение")+
        (e.stage==="answered"?" · ответ учтён":""))]})
  }
  for(const c of clients){
    if(c.status==="booked"&&c.date_from&&c.date_from>=today&&c.date_from<=end&&
      !src.plan.some(p=>p.client_id===c.id&&p.data.date===c.date_from)){
      const imminent=c.date_from<=shift(today,1)
      items.push({key:"booked-"+c.id+"-"+c.updated_at,lane:"plan",rank:imminent?0:2,urgent:imminent,channel:"CRM",
        tag:"Сверить дату",name:clean(c.name,58)||"Гость",day:c.date_from,text:clean(c.tour)||"Бронь в CRM",
        details:context(c),client:c.id,link:"/admin/clients",next:"На эту дату нет связанной строки в плане. Сверить дату услуги и приезда."})
    }
    if(handled.has(c.id)||["booked","lost"].includes(c.status))continue
    const due=leadDue(c,today),fresh=c.status==="new"&&sec(c.created_at)>=now-daySec*2
    if(!due&&!fresh||((c.date_to||c.date_from||"9999")<today))continue
    if(c.channel==="instagram"&&/^instagram:\s/i.test(c.contact||"")&&c.remind_on===isoDay(sec(c.created_at))&&!fresh)continue
    items.push({key:"crm-"+c.id+"-"+c.updated_at+"-"+c.remind_on,lane:"sales",rank:due?5:6,channel:c.name==="Заявка с сайта"?"Сайт":channel(c.channel),
      tag:due?"Контакт по плану":"Новая карточка",name:clean(c.name,58)||"Гость",time:sec(c.created_at),day:c.date_from||undefined,
      text:clean(c.tour)||"Проверить запрос в CRM",details:context(c),client:c.id,chat:contact(c.channel,c.contact),
      next:due?"Сверить договорённость и последний ответ":"Проверить диалог и следующий шаг"})
  }
  for(const s of src.site){
    items.push({key:"web-"+s.path+s.id+s.state,lane:s.handled?"history":"sales",rank:s.handled?80:3,channel:"Сайт",
      name:clean(s.name,54)||"Заявка с сайта",tag:s.state,text:clean(s.text)||"Проверить заявку",
      details:[],next:s.handled?"Открыть заявку":"Проверить контакт и ответ по заявке",time:sec(s.at),
      price:s.total?"Заказ $"+money(s.total):undefined,link:s.path,chat:contact(s.channel||"",s.contact)})
  }

  let rub=0,usd=0,collections=0,unassignedRub=0,unassignedUsd=0,unassigned=0
  for(const row of src.plan){
    const p=row.data
    if(!p?.date||historic(p,today)||!booked(p)||p.group==="Наблюдение")continue
    const due=deadline(p),soon=p.date<=shift(today,3),week=p.date<=end
    const when=p.pay||p.date
    const hasMoney=Number(p.rub)>0||Number(p.usd)>0
    const own=p.ownership==="ВикТур"
    const collect=hasMoney&&when<=end&&!["Партнёр","Водитель","Гид","Закрыто"].includes(p.ownership||"")
    const outstanding=p.tasks?.some(t=>!t.ok)
    if(!week&&!collect&&!(due<=today&&outstanding))continue
    const risk=!!outstanding&&due<=today
    if(collect&&own&&when>=today){rub+=Number(p.rub||0);usd+=Number(p.usd||0);collections++}
    if(collect&&!own&&when>=today){unassignedRub+=Number(p.rub||0);unassignedUsd+=Number(p.usd||0);unassigned++}
    const amounts=[Number(p.rub)>0&&money(Number(p.rub))+" ₽",Number(p.usd)>0&&"$"+money(Number(p.usd))].filter(Boolean).join(" + ")
    const c=row.client_id?byId.get(row.client_id):undefined
    const payLine=collect?(own?"Проверить остаток":"Уточнить, кто получает остаток")+" · "+shortDate(when):""
    const next=row.changed?"Сверить изменения в CRM с планом":risk?action(p):payLine||(outstanding?action(p):"Проверить программу в плане")
    items.push({key:"plan-"+row.id+"-"+row.rev+"-"+!!row.changed,lane:"plan",rank:risk?0:row.changed?1:collect&&when<=today?2:soon?3:4,
      channel:"CRM",urgent:risk&&p.date<=shift(today,1),tag:row.changed?"Изменилась CRM":risk?"Подготовить":collect?(own?"Остаток":"Сверить получателя"):tier(p),
      day:p.date,name:clean(p.guest,60),text:clean(p.title),next:clean(next,200),client:c?.id,
      chat:c?contact(c.channel,c.contact):undefined,link:"/admin/clients",
      price:collect?amounts:undefined,details:[clean(p.who),p.ownership&&"Остаток получает · "+p.ownership,
        clean(p.price),clean(p.paid),clean(p.balance),payLine,...p.tasks.filter(t=>!t.ok).map(t=>"• "+clean(t.text))].filter(Boolean) as string[]})
  }

  for(const a of src.partners){
    if(!["Telegram","Zalo"].includes(a.channel)||!a.day||a.day<today||a.day>end)continue
    const risk=a.kind==="Изменение или отказ"||a.kind==="Удалено"
    items.push({key:"order-"+a.id+"-"+a.mid+"-"+a.state,lane:"agents",rank:risk?0:a.changed?1:3,channel:a.channel as Channel,
      name:clean(a.agent)+" · "+clean(a.guest,46),tag:risk?"Изменение":clean(a.state,50),day:a.day,urgent:risk,
      text:clean(a.service),next:a.channel==="Zalo"?"Проверить машину и водителя в Zalo вручную":clean(a.action)||"Сверить передачу и ответ",
      details:[a.sent_mid?"Передано · №"+a.sent_mid:"",a.mid?(a.outgoing?"От Виктора":"От агента")+" · №"+a.mid+" · "+clean(a.kind):"",
        "Дата проверки · "+(a.due?shortDate(a.due):"уточнить")].filter(Boolean),link:"/admin/clients"})
  }
  const threads=new Map<string,Signal[]>()
  for(const e of src.signals){
    if(sec(e.at_time)<now-daySec*2||!e.agent)continue
    const key=JSON.stringify([e.agent,e.topic||"",e.day_hint||isoDay(sec(e.at_time))])
    threads.set(key,[...(threads.get(key)||[]),e])
  }
  for(const events of threads.values()){
    events.sort((a,b)=>sec(b.at_time)-sec(a.at_time)||b.mid-a.mid)
    const last=events[0],risk=events.some(e=>!e.outgoing&&["Изменение или отказ","Удалено"].includes(e.kind))
    const log=events.map(e=>shortDate(isoDay(sec(e.at_time)))+" "+clock(sec(e.at_time))+" · "+(e.outgoing?"Виктор":"Агент")+" · "+clean(e.kind)+" №"+e.mid)
    items.push({key:"tg-"+last.agent+"-"+last.mid,lane:"agents",rank:risk?0:last.outgoing?6:4,urgent:risk,channel:"Telegram",
      name:clean(last.agent),tag:risk?"Проверить изменение":last.outgoing?"Исходящее":"От агента",time:sec(last.at_time),
      text:[clean(last.topic)||"Без привязки к туру",clean(last.day_hint),events.length+" сообщ."].filter(Boolean).join(" · "),
      next:"Сверить с конкретной бронью в Telegram",details:["Группировка по теме и дате. Подтверждение вручную.",...log]})
  }
  items.sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent)||a.rank-b.rank||
    (a.day||"9999").localeCompare(b.day||"9999")||(b.time||0)-(a.time||0))
  return {items,warnings:[...new Set(warnings)],now,today,end,igOK,tgOK,rub,usd,collections,unassigned,unassignedRub,unassignedUsd,answered,open,comments,
    igAt:ig?.progress.dm||0,tgAt:tg?.polled?sec(tg.polled):0}
}
