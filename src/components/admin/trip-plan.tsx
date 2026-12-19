"use client"
import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import type { CrmClient } from "./clients-board"
import "./trip-plan.css"

type Task = {text:string;ok:boolean}
type Item = {
  guest:string; title:string; group:string; date:string; stage:string; kind:string; due:string; who:string
  done:string; tasks:Task[]; price:string; paid:string; balance:string; partner:string; refs:string
  cash:number; rub:number; usd:number; pay:string; pin:boolean
}
type Row = {id:string;client_id:string|null;data:Item;rev:number;changed?:boolean}
type Feed = {rows:Row[];events:{id:string;agent:string;kind:string;mid:number}[];telegram:{healthy:boolean;polled:string|null};unmatched:number;checked:string}
const groups=["Туры","Наблюдение","Аэропорт"]
const stages=["В работе","Запрос","Сверка","Подтверждено","Проведено","Отменено"]
const calendar=(d:string)=>d?new Date(d+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",weekday:"short"}):"Без точной даты"
const short=(d:string)=>d?d.slice(8)+"."+d.slice(5,7):"без срока"
const money=(n:number)=>n.toLocaleString("ru-RU",{maximumFractionDigits:2})
const totals=(rows:Row[],key:"cash"|"rub"|"usd")=>rows.reduce((a,r)=>a+Number(r.data[key]||0),0)
const closed=(p:Item)=>["Проведено","Отменено"].includes(p.stage)
const first=(p:Item)=>p.tasks.find(t=>!t.ok)?.text||"Сверить итог и закрыть день"
const by=(a:string,b:string)=>(a||"9999").localeCompare(b||"9999")
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"})
const opts=(choices:string[])=>choices.map(x=><option key={x}>{x}</option>)
const blank=(group:string,c?:CrmClient):Row=>({id:crypto.randomUUID(),client_id:c?.id||null,rev:0,data:{
  group,guest:c?.name||"",title:c?.tour||"",date:"",stage:"Запрос",kind:"Тур",due:today(),who:"",done:"",tasks:[],price:"",paid:"",balance:"",partner:"",refs:"",cash:0,rub:0,usd:0,pay:"",pin:false
}})
const editable=["guest","title","kind","date","due","who","done","price","paid","balance","pay","cash","rub","usd","partner","refs"] as const
const labels=["Гость","Программа","Вид услуги","Дата услуги","Срок проверки","Кто отвечает, отель, время","Что сделали и на каком основании","Стоимость по договорённости","Платежи с датой, суммой и способом","Остаток и кто принимает","Дата расчёта","Получено ₽ за всё время","Ещё получить ₽","Ещё получить $","Расчёты с партнёрами и расходы","Номера передач, например VT01 VT02"]
function Editor({row,clients,close,save,busy}:{row:Row;clients:CrmClient[];close:()=>void;save:(r:Row,review:boolean)=>Promise<boolean>;busy:boolean}){
 const [r,set]=useState(row), [review,mark]=useState(false)
 const p=r.data
 const patch=(x:Partial<Item>)=>set({...r,data:{...p,...x}})
 return <form className="vt-form" onSubmit={async e=>{e.preventDefault()
   if(!p.guest.trim()||!p.title.trim())return
   if(await save({...r,data:{...p,tasks:p.tasks.filter(t=>t.text.trim())}},review))close()
 }}>
 <h3>{row.rev?"Изменить программу":"Добавить день"}</h3>
 <div className="vt-fields">
 <label>Раздел<select value={p.group} onChange={e=>patch({group:e.target.value})}>{opts(groups)}</select></label>
 <label>Этап<select value={p.stage} onChange={e=>patch({stage:e.target.value})}>{opts(stages)}</select></label>
 <label className="wide">Карточка CRM<select value={r.client_id||""} onChange={e=>set({...r,client_id:e.target.value||null})}><option value="">Без привязки</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.tour?.slice(0,42)}</option>)}</select></label>
 {editable.map((k,i)=>{
  const number=["cash","rub","usd"].includes(k),day=["date","due","pay"].includes(k)
  return <label key={k} className={["done","partner","paid","balance","who"].includes(k)?"wide":""}>{labels[i]}
   {["done","partner","paid","balance","who"].includes(k)?<textarea rows={3} value={p[k]} onChange={e=>patch({[k]:e.target.value})}/>:<input type={number?"number":day?"date":"text"} required={number||i<2} min={number?0:undefined} step={number?"0.01":undefined} value={p[k]} onChange={e=>patch({[k]:number?Number(e.target.value):e.target.value})}/>}</label>
 })}
 </div>
 <p>Итоги берутся из трёх числовых полей. Пакетный аванс вносите один раз. При доплате измените полученную сумму, остаток и запись о платеже. Сохранение меняет только этот календарь.</p>
 <strong>Действия</strong>
 {p.tasks.map((t,i)=><label key={i} className="vt-flex"><input type="checkbox" checked={t.ok} onChange={()=>patch({tasks:p.tasks.map((v,j)=>j===i?{...v,ok:!v.ok}:v)})}/><textarea rows={2} value={t.text} onChange={e=>patch({tasks:p.tasks.map((v,j)=>j===i?{...v,text:e.target.value}:v)})}/></label>)}
 <button type="button" onClick={()=>patch({tasks:[...p.tasks,{text:"",ok:false}]})}>+ Действие</button>
 <label className="vt-flex"><input type="checkbox" checked={p.pin} onChange={()=>patch({pin:!p.pin})}/>Закрепить в приоритетах</label>
 {row.changed&&<label className="vt-flex"><input type="checkbox" checked={review} onChange={()=>mark(!review)}/>Изменения в исходной CRM сверены</label>}
 <div className="vt-flex"><button className="selected" disabled={busy}>Сохранить</button><button type="button" disabled={busy} onClick={close}>Отмена</button></div></form>
}
export function TripPlan({clients,snapshot}:{clients:CrmClient[];snapshot?:Feed}){
 const [feed,setFeed]=useState<Feed|undefined>(snapshot),[error,fail]=useState(""),[busy,wait]=useState(false)
 const [source,updateSource]=useState(clients)
 const [group,choose]=useState(groups[0]),[name,pick]=useState(""),[q,search]=useState(""),[day,onDay]=useState(""),[mode,show]=useState("По датам")
 const [edit,open]=useState<Row|null>(null),[folder,expand]=useState(""),[all,reveal]=useState(false)
 const refresh=useCallback(async()=>{
   if(snapshot)return
   try{const db=createClient()
    const [{data,error},crm]=await Promise.all([db.rpc("vt_plan_view"),db.from("crm_clients").select("id,name,status,date_from,date_to,tour,note").order("created_at",{ascending:false})])
    if(error||!data)throw Error()
    setFeed(data as Feed)
    if(crm.error)throw Error()
    updateSource(crm.data as CrmClient[]);fail("")
   }catch{fail("Сервер не ответил. Проверьте подключение и обновите данные.")}
 },[snapshot])
 useEffect(()=>{
  if(snapshot||busy||edit||error)return
  const start=window.setTimeout(refresh,0),timer=window.setInterval(refresh,60000)
  return ()=>{clearTimeout(start);clearInterval(timer)}
 },[refresh,snapshot,busy,edit,error])
 function reset(g:string){choose(g);pick("");search("");onDay("");show("По датам");expand("");reveal(false)}
 async function save(r:Row,review=false){
  if(snapshot||busy)return false
  wait(true);fail("")
  try{
   const table=createClient().from("vt_plan")
   const values={client_id:r.client_id,data:r.data,...(review?{fingerprint:"reviewed"}:{})}
   const res=await (r.rev?table.update(values).eq("id",r.id).eq("rev",r.rev):table.insert({id:r.id,...values})).select("rev").single()
   if(res.error||!res.data)throw Error()
   setFeed(prev=>prev&&({...prev,rows:[...prev.rows.filter(v=>v.id!==r.id),{...r,rev:res.data.rev,changed:!review&&r.changed}]}))
   await refresh();return true
  }catch{fail("Не сохранено. Возможно, запись уже изменена. Сверьте последнюю версию перед повтором.");return false}finally{wait(false)}
 }
 if(!feed)return <div className="vt-plan">{error||"Загружаю календарь…"} {error&&<button onClick={refresh}>Повторить</button>}</div>
 const rows=feed.rows, main=rows.filter(x=>x.data.group===groups[0]), today0=snapshot?feed.checked.slice(0,10):today()
 const active=main.filter(x=>!closed(x.data)), pending=active.filter(x=>x.data.due&&x.data.due<=today0)
 const guests=(list:Row[])=>Array.from(new Set(list.map(x=>x.data.guest)))
 const general=mode==="Все сроки"||mode==="Обещания"||mode==="Пропущено"
 const pool=rows.filter(r=>!closed(r.data))
 const reply=(r:Pick<Row,"data">)=>r.data.tasks.some(t=>!t.ok&&t.text.startsWith("Диалог ·"))
 const expired=(r:Row)=>!!r.data.due&&r.data.due<today0
 const paidFirst=(r:Row)=>r.data.cash>0||r.data.group==="Туры"&&r.data.stage!=="Запрос"?0:r.data.group==="Аэропорт"?1:2
 const focus=(m:string)=>{reset(groups[0]);show(m)}
 const inGroup=rows.filter(x=>x.data.group===group)
 const view=rows.filter(({data:p})=>(general?!closed(p)&&(mode==="Все сроки"||mode==="Обещания"&&reply({data:p})||mode==="Пропущено"&&!!p.due&&p.due<today0):mode==="Вода"?["Яхта","Катер"].includes(p.kind):p.group===group)&&(!name||name===p.guest)&&(!day||p.date===day)&&(!q||JSON.stringify(p).toLowerCase().includes(q.toLowerCase().trim()))&&(mode!=="Проверить"||(!closed(p)&&p.due&&p.due<=today0)))
 .sort((a,b)=>general?by(a.data.due,b.data.due)||paidFirst(a)-paidFirst(b)||by(a.data.date,b.data.date):by(mode==="Деньги"?a.data.pay:a.data.date,mode==="Деньги"?b.data.pay:b.data.date)||by(a.data.date,b.data.date)||a.data.guest.localeCompare(b.data.guest))
 const linked=new Set(rows.map(r=>r.client_id))
 const fresh=source.filter(c=>!linked.has(c.id)&&c.status!=="lost"&&(!c.date_from||[c.date_from,c.date_to||""].sort().reverse()[0]>=today0)&&
  (c.status==="booked"||c.status==="on_arrival"||/предоплат[ау] (получ|внес)|оплат[ау] получ|деньги (дошли|получены)/i.test(c.note||""))&&!/дубль/i.test(c.note||""))
 const overlaps=Array.from(new Set(active.filter(x=>x.data.date&&x.data.date>=today0&&guests(active.filter(z=>z.data.date===x.data.date)).length>1).map(x=>x.data.date))).sort()
 const nextTrip=active.filter(x=>x.data.date>=today0&&x.data.stage!=="Запрос").sort((a,b)=>by(a.data.date,b.data.date))[0]?.data
 const limit=general?pool:mode==="Вода"?rows.filter(x=>["Яхта","Катер"].includes(x.data.kind)):inGroup
 const sumset=view.filter(x=>x.data.stage!=="Отменено")
 function jump(d:string){reset(groups[0]);onDay(d);reveal(true)}
 return <section className="vt-plan">
 <div className="vt-head"><div><div className="vt-eye">ФУКУОК · {short(today0)} · UTC+7</div><h2>Контроль туров</h2>
 <p>{snapshot?"Снимок для просмотра. Изменения доступны в CRM.":"Приоритет у гостей с оплатой. Дополнительные запросы отмечены отдельно."}</p></div>
 {snapshot?<a href="https://victour.online/admin/clients" target="_blank" rel="noreferrer">Открыть CRM ↗</a>:<button onClick={()=>open(blank(group))}>+ Добавить день</button>}</div>
 <div className="vt-queue">
 {([["Все сроки",pool.length,"Все разделы по сроку задачи"],["Пропущено",pool.filter(expired).length,"Просроченные проверки"],["Обещания",pool.filter(reply).length,"Вопросы и обещания в Direct"]] as const).map(([m,n,desc])=><button key={m} className={mode===m?"selected":""} onClick={()=>focus(m)}><b>{m} · {n}</b><small>{desc}</small></button>)}
 </div>
 {general&&<div className="vt-note"><b>{mode} · {view.length} записей</b><p>Сначала ближайший срок проверки, внутри дня — обязательства по турам. Дата выезда указана в карточке. Выполненные пункты отметьте в действиях. Чтобы добавить вопрос в «Обещания», начните действие с «Диалог ·».</p></div>}
 <div className="vt-stats">
 <button onClick={()=>reset(groups[0])}><b>{guests(main).length} групп</b><small>{main.length} записей с учётом пожеланий</small></button>
 <button onClick={()=>{reset(groups[0]);show("Проверить")}}><b>{pending.length} к проверке</b><small>Срок сегодня или прошёл</small></button>
 <button onClick={()=>{reset(groups[0]);show("Деньги")}}><b>{money(totals(main,"cash"))} ₽</b><small>Получено по турам</small></button>
 <button onClick={()=>{reset(groups[0]);show("Деньги")}}><b>{money(totals(active,"rub"))} ₽ · ${money(totals(active,"usd"))}</b><small>По плану, без спорных сумм</small></button>
 </div>
 {nextTrip&&<button className="vt-closest" onClick={()=>jump(nextTrip.date)}><strong>Ближайший выезд · {short(nextTrip.date)} · {nextTrip.guest} · {nextTrip.title}</strong><span>{first(nextTrip)} →</span></button>}
 <div className="vt-risk">
 {overlaps.map(d=><button key={d} onClick={()=>jump(d)}><strong>{short(d)} · {guests(active.filter(x=>x.data.date===d)).join(" + ")}</strong><span>{active.filter(x=>x.data.date===d).map(r=>r.data.kind).join(" / ")} · развести исполнителей →</span></button>)}
 {active.filter(x=>x.data.stage==="Сверка").map(x=><button key={x.id} onClick={()=>jump(x.data.date)}><strong>{short(x.data.date)} · {x.data.guest}</strong><span>{x.data.balance} →</span></button>)}</div>
 <div className="vt-flex vt-names">{guests(active.sort((a,b)=>Number(b.data.pin)-Number(a.data.pin)||by(a.data.due,b.data.due))).map(n=><button key={n} className={n===name?"selected":""} onClick={()=>{reset(groups[0]);pick(n===name?"":n);reveal(true)}}><b>{n}</b><span>{active.filter(v=>v.data.guest===n&&v.data.date>=today0).map(v=>v.data.date).sort().map(short).join(" · ")}</span></button>)}</div>
 <div className="vt-source">{snapshot?"Сверка по CRM, переписке и записям Виктора":"Обновлено "+new Date(feed.checked).toLocaleTimeString("ru-RU",{timeZone:"Asia/Ho_Chi_Minh"})+" · Telegram "+(feed.telegram.healthy?"подключён":"проверить связь")+" · без привязки "+feed.unmatched} · Машины в Zalo проверять вручную. {snapshot?<a href="./VikTur-Agents.html">Передачи агентам →</a>:<button onClick={refresh}>Обновить</button>}</div>
 {fresh.length>0&&<details className="vt-alert"><summary>Проверить карточки вне плана · {fresh.length}</summary>{fresh.map(c=><div key={c.id} className="vt-flex">{c.name} · {c.tour} · {short(c.date_from||"")} <button onClick={()=>open(blank(/фаст/i.test(c.tour||"")?"Аэропорт":"Туры",c))}>Внести</button></div>)}</details>}
 {rows.some(x=>x.changed)&&<div className="vt-alert">Изменились карточки CRM. Сверить {guests(rows.filter(r=>r.changed)).join(", ")}.</div>}
 {error&&<div role="alert" className="vt-alert">{error} <button onClick={refresh}>Обновить</button></div>}
 {edit&&<div role="dialog" aria-label="Редактор программы" className="vt-modal"><div>{error&&<p className="vt-alert">{error}</p>}<Editor row={edit} clients={source} close={()=>open(null)} save={save} busy={busy}/></div></div>}
 <div className="vt-nav">{groups.map(g=><button key={g} className={!general&&group===g&&mode!=="Вода"?"selected":""} onClick={()=>reset(g)}>{g==="Туры"?"Оплатившие":g==="Аэропорт"?"Фаст-треки и машины":g} · {rows.filter(r=>r.data.group===g).length}</button>)}<button className={mode==="Вода"?"selected":""} onClick={()=>{reset(groups[0]);show("Вода");reveal(true)}}>Все катера и яхты</button></div>
 {general&&<div className="vt-flex vt-toolbar"><button onClick={()=>{search("");pick("");onDay("")}}>Очистить поиск</button><button onClick={()=>window.print()}>Печать отчёта</button></div>}
 <div className="vt-tools">
 <input placeholder="Гость, услуга или агент" aria-label="Поиск" value={q} onChange={e=>search(e.target.value)}/>
 <select value={name} aria-label="Гость" onChange={e=>pick(e.target.value)}><option value="">Все гости</option>{opts(guests(limit).sort())}</select>
 <select value={day} aria-label="Дата" onChange={e=>onDay(e.target.value)}><option value="">Все даты</option>{Array.from(new Set(limit.map(x=>x.data.date))).sort().filter(Boolean).map(d=><option key={d} value={d}>{short(d)} · {d.slice(0,4)}</option>)}</select>
 <button onClick={()=>reset(group)}>Сбросить</button></div>
 <div className="vt-flex vt-toolbar">{["По датам","Проверить","Деньги"].map(m=><button key={m} className={mode===m?"selected":""} onClick={()=>show(m)}>{m}</button>)}<button onClick={()=>{reveal(!all);expand("")}}>{all?"Свернуть всё":"Все действия"}</button><span>{view.length} записей</span></div>
 {mode==="Деньги"&&<div className="vt-note"><b>По выборке · поступило {money(totals(view,"cash"))} ₽ · план {money(totals(sumset,"rub"))} ₽ и ${money(totals(sumset,"usd"))}</b><p>Сортировка по дате расчёта. Суммы без пересчёта валют. В итогах только числовые записи, без неподтверждённых сборов. Расходы указаны отдельно. Это не прибыль.</p></div>}
 {mode==="Вода"&&<div className="vt-note">Запросы без платежа помечены «Наблюдение». Сначала проверить согласие, доступность и оплату.</div>}
 {view.length===0&&<p className="vt-note">Совпадений нет. Сбросьте фильтры или выберите другой раздел.</p>}
 {view.map((r,i)=>{
 const p=r.data,d=general?p.due:mode==="Деньги"?p.pay:p.date,prev=view[i-1]?.data,heading=!prev||d!==(general?prev.due:mode==="Деньги"?prev.pay:prev.date)
 const full=all?folder!==r.id:folder===r.id, overdue=!closed(p)&&p.due&&p.due<=today0,crm=source.find(c=>c.id===r.client_id)
 const signals=feed.events.filter(e=>p.refs.split(/\s+/).includes(e.id))
 return <div key={r.id}>
 {heading&&<h3 className="vt-date">{general?(d?(d<today0?"Просрочено · ":d===today0?"Сегодня · ":"Проверить · ")+calendar(d):"Без срока"):mode==="Деньги"&&!d?"Без срока расчёта":calendar(d)} <span>{d.slice(0,4)}</span></h3>}
 <article className={"vt-card "+(closed(p)?"past":overdue?"urgent":"")}>
 <div className="vt-line"><div><div className="vt-flex"><b>{p.guest}</b><span className="vt-tag">{p.group==="Наблюдение"?"Наблюдение":p.stage}</span>{p.group==="Туры"&&p.stage==="Запрос"&&<small>Дополнительно</small>}{r.changed&&<span className="vt-tag">Изменение CRM</span>}</div>
 <h4>{general?(p.date?short(p.date):"Дата уточняется")+" · "+p.group+" · ":mode==="Деньги"?short(p.date)+" · ":""}{p.title}</h4><small>{p.who}</small></div>
 <div className="vt-pay"><b>{p.price}</b><span>{p.paid}</span><strong>{p.balance}</strong>{p.pay&&<small>Расчёт {short(p.pay)}</small>}</div></div>
 {general&&<div className="vt-review"><span>{p.done.split("✦").pop()?.trim()||"Нет записи"}</span><small>{p.tasks.filter(t=>!t.ok).length} открыто · {p.stage}</small></div>}
 {signals.map(e=><div key={e.id} className="vt-alert">Telegram · {e.agent} · {e.kind} · №{e.mid}. Сверить перед закрытием.</div>)}
 {mode==="Деньги"&&<p className="vt-note">{p.partner}</p>}
 {!closed(p)&&<div className="vt-next"><b>{p.due?"К "+short(p.due):"Далее"}</b> {mode==="Обещания"?p.tasks.find(t=>!t.ok&&t.text.startsWith("Диалог ·"))?.text:first(p)}</div>}
 <div className="vt-flex vt-actions"><button aria-expanded={full} onClick={()=>expand(folder===r.id?"":r.id)}>{full?"Свернуть":"Действия и деньги"} · {p.tasks.filter(t=>t.ok).length}/{p.tasks.length} {full?"−":"+"}</button>{!snapshot&&<button onClick={()=>open(r)}>Изменить / платёж</button>}</div>
 {full&&<div className="vt-body"><h5>Уже сделано</h5><p>{p.done||"Нет записи"}</p>
 <h5>Действия</h5>{p.tasks.map((t,k)=><label className="vt-check" key={k}><input type="checkbox" checked={t.ok} disabled={!!snapshot||busy} onChange={()=>save({...r,data:{...p,tasks:p.tasks.map((z,j)=>j===k?{...z,ok:!z.ok}:z)}})}/><span>{t.text}</span></label>)}
 <h5>Деньги и исполнители</h5><p>{p.partner||"Расходы не указаны"}</p>{p.refs&&<small>Реестр передач · {p.refs}</small>}
 {crm&&<details><summary>Исходная запись CRM · {crm.name}</summary><p>{crm.note||"Нет заметки"}</p></details>}</div>}
 </article></div>})}
 </section>
}
