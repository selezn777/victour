"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Check, ChevronDown, CircleAlert, RefreshCw, Search, Undo2 } from "lucide-react"
import { clock, money, shortDate, type Desk, type Item, type Lane } from "@/lib/sales-desk"
import "./sales-desk.css"

type Filter=Lane|"now"|"checked"
const lanes:{id:Filter;title:string}[]=[
  {id:"now",title:"Сейчас"},{id:"sales",title:"Продажи"},{id:"plan",title:"Брони и деньги"},
  {id:"agents",title:"Партнёры"},{id:"history",title:"Обработано"},{id:"checked",title:"Сверено"},
]
const storage="vt-sales-checked-1"
const laneName=(lane:Lane)=>lanes.find(l=>l.id===lane)?.title
const stamp=(t:number)=>shortDate(new Date((t+25200)*1000).toISOString())+" · "+clock(t)
function Entry({item:t,marked,onMark}:{item:Item;marked:boolean;onMark:()=>void}){
  const [open,toggle]=useState(false)
  return <article className={"sd-item"+(t.urgent?" sd-urgent":"")}>
    <div className="sd-item-line">
      <span>{t.channel}</span>
      <span className="sd-tag">{t.tag}</span>
      <time>{t.day?shortDate(t.day):t.time?stamp(t.time):""}</time>
    </div>
    <div className="sd-title"><h3>{t.name}</h3>{t.price&&<b>{t.price}</b>}</div>
    <p className="sd-fragment">{t.text}</p>
    <p className="sd-action">{t.next}</p>
    <div className="sd-actions">
      {t.client&&<Link prefetch={false} href={"/admin/clients?tab=leads&card="+encodeURIComponent(t.client)}>Карточка CRM</Link>}
      {t.link&&<Link prefetch={false} href={t.link}>{t.lane==="plan"||t.lane==="agents"?"План":"Заявки"}</Link>}
      {t.chat&&<a className="sd-chat" href={t.chat} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        {t.chat.includes("wa.me")?"WhatsApp":t.chat.includes("ig.me")?"Direct":"Telegram"} <ArrowUpRight size={14}/></a>}
      {!!t.details.length&&<button aria-expanded={open} onClick={()=>toggle(!open)}>{open?"Свернуть":"Детали"}<ChevronDown size={15}/></button>}
      {!t.urgent&&t.lane!=="plan"&&t.lane!=="history"&&<button onClick={onMark} className="sd-mark" title="Только на этом устройстве">
        {marked?<><Undo2 size={14}/>Вернуть</>:<><Check size={15}/>Сверено</>}</button>}
    </div>
    {open&&<div className="sd-more">{t.details.map((line,i)=><p key={i}>{line}</p>)}</div>}
  </article>
}

export function SalesDesk(){
  const [data,update]=useState<Desk|null>(null),[busy,loading]=useState(false),[error,fail]=useState("")
  const [filter,select]=useState<Filter>("now"),[channel,choose]=useState(""),[query,search]=useState("")
  const [marks,mark]=useState<string[]>([]),[localWarning,notice]=useState(false)
  const current=useRef<AbortController|null>(null)
  const refresh=useCallback(async()=>{
    if(current.current||document.hidden)return
    const task=new AbortController()
    current.current=task
    const timer=setTimeout(()=>task.abort(),22000)
    loading(true)
    try{
      const res=await fetch("/admin/sales/feed",{cache:"no-store",redirect:"manual",signal:task.signal})
      if(res.status===401||res.status===403||res.type==="opaqueredirect"){
        update(null);fail("Проверьте вход под аккаунтом администратора.");return
      }
      if(!res.ok)throw Error()
      const next:Desk=await res.json()
      if(!Array.isArray(next.items)||!next.now)throw Error()
      if(current.current===task){update(next);fail("")}
    }catch{
      if(current.current===task)fail("Обновление не удалось. Проверьте время последней сверки.")
    }finally{
      clearTimeout(timer)
      if(current.current===task){current.current=null;loading(false)}
    }
  },[])
  useEffect(()=>{
    const start=window.setTimeout(()=>{
      try{
        const saved=JSON.parse(localStorage.getItem(storage)||"[]")
        if(Array.isArray(saved))mark(saved.filter(x=>typeof x==="string").slice(-300))
      }catch{notice(true)}
      void refresh()
    },0)
    const timer=window.setInterval(refresh,60000)
    document.addEventListener("visibilitychange",refresh)
    return ()=>{window.clearTimeout(start);window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh)
      current.current?.abort();current.current=null}
  },[refresh])
  function markItem(key:string){
    const next=(marks.includes(key)?marks.filter(k=>k!==key):[...marks,key]).slice(-300)
    mark(next)
    try{localStorage.setItem(storage,JSON.stringify(next))}catch{notice(true)}
  }
  function go(id:Filter){select(id);choose("");search("")}
  const warning=error&&<p role="alert" className="sd-warning">{error} <a href="/admin/sales">Открыть заново</a></p>
  if(!data)return <section className="sd-wrap">{warning||<p role="status">Сверяю заявки, ответы и план поездок…</p>}</section>
  const marked=(t:Item)=>!t.urgent&&marks.includes(t.key)
  const include=(t:Item,f:Filter)=>{
    if(f==="checked")return marked(t)
    if(marked(t))return false
    if(f==="now")return t.lane==="sales"||t.urgent||t.lane==="plan"&&t.rank<=2
    return t.lane===f
  }
  const count=(f:Filter)=>data.items.filter(t=>include(t,f)).length
  const term=query.toLowerCase().trim()
  const visible=data.items.filter(t=>include(t,filter)&&(!channel||t.channel===channel)&&(!term||
    [t.name,t.tag,t.text,t.next,...t.details].join(" ").toLowerCase().includes(term)))
  const format=(rub:number,usd:number)=>[rub&&money(rub)+" ₽",usd&&"$"+money(usd)].filter(Boolean).join(" + ")
  const sums=format(data.rub,data.usd),unknown=format(data.unassignedRub,data.unassignedUsd)
  const headline=data.warnings.length||error?"Часть данных требует проверки":count("now")?"Взять в работу":"Срочных задач в очереди нет"
  const channels=[...new Set(data.items.filter(t=>include(t,filter)).map(t=>t.channel))]
  return <div className="sd-wrap">
    <div className="sd-top">
      <p>Фукуок · {shortDate(data.today)} · обновлено в {clock(data.now)}</p>
      <button disabled={busy} onClick={refresh}><RefreshCw className={busy?"animate-spin":""} size={15}/>Обновить</button>
    </div>
    {warning}
    {data.warnings.map(w=><p className="sd-warning" key={w}><CircleAlert size={16}/>{w}</p>)}
    <section className="sd-summary">
      <button onClick={()=>go("now")}><span>{headline}</span><b>{count("now")}</b><small>продажи и срочные задачи</small></button>
      <button onClick={()=>go("sales")}><span>Продажи</span><b>{count("sales")}</b><small>диалогов и заявок на проверку</small></button>
      <button onClick={()=>go("plan")}><span>{sums?"К получению ВикТур":unknown?"Уточнить получателя":"Остатки по плану"} · до {shortDate(data.end)}</span>
        <b>{sums||unknown||"—"}</b><small>{sums?(unknown?"Отдельно без получателя · "+unknown:"По плану, без денег гида и партнёров"):
          unknown?"В планах есть остатки без указанного получателя":"Суммы к получению не указаны"}</small></button>
    </section>
    <details className="sd-health">
      <summary><span data-ok={data.igOK}>Instagram</span><span data-ok={data.tgOK}>Telegram</span>
        <span>WhatsApp и Zalo вручную</span><ChevronDown size={16}/></summary>
      <p>Instagram · {data.igAt?stamp(data.igAt):"нет отметки"}. За 48 часов {data.open} диалогов на проверку, {data.answered} с учтённым ответом. Видны входящие фрагменты и статус ответа. Полный контекст открывайте в Direct.</p>
      <p>Telegram · {data.tgAt?stamp(data.tgAt):"нет отметки"}. Зунг, Олег и Кристина. Входящие и исходящие за 48 часов сгруппированы по теме. Сообщение агента само по себе не подтверждает бронь.</p>
      <p>WhatsApp и Zalo · доступны записи CRM и плана. Новые сообщения из чатов сюда не поступают. Заявки сайта за 7 дней. Расчёты показаны с сегодняшнего дня по {shortDate(data.end)} включительно.</p>
      <p>Открытый экран обновляется раз в минуту. При возврате на вкладку данные запрашиваются заново. Кабинет ничего не рассылает.</p>
    </details>
    <nav className="sd-lanes" aria-label="Очереди продаж">
      {lanes.map(l=><button key={l.id} aria-pressed={l.id===filter} onClick={()=>go(l.id)}>{l.title} <span>{count(l.id)}</span></button>)}
    </nav>
    <div className="sd-find">
      <label><Search size={17}/><input value={query} placeholder="Имя, программа или текст" aria-label="Поиск в очереди" onChange={e=>search(e.target.value)}/></label>
      <select aria-label="Канал" value={channel} onChange={e=>choose(e.target.value)}>
        <option value="">Все каналы</option>{[...new Set([...channels,...(channel?[channel]:[])])].map(c=><option key={c}>{c}</option>)}
      </select>
    </div>
    <p className="sd-caption">{filter==="plan"?"Предстоящие выезды и сроки расчётов. Суммы берутся из плана.":
      filter==="agents"?"Передачи и ответы. Сверяйте привязку по гостю, услуге и дате.":
      filter==="history"?"Ответы, отказы, короткие реакции и заявки в обработке. Перед повторным контактом проверяйте диалог.":
      "«Сверено» действует на этом устройстве до нового события. Записи в CRM не меняются."}</p>
    {localWarning&&<p className="sd-warning">Браузер не сохраняет отметки. Они доступны до закрытия страницы.</p>}
    {visible.length===0?<div className="sd-empty">{query||channel?"По фильтру ничего не найдено":data.warnings.length||error?"По доступным данным пусто. Проверьте предупреждения.":"В этой очереди пока пусто"}
      <button onClick={()=>go(query||channel?filter:"plan")}>{query||channel?"Сбросить фильтры":"К ближайшим броням"}</button></div>:
      <div className="sd-grid">{visible.map(t=><div key={t.key} aria-label={laneName(t.lane)}>
        <Entry item={t} marked={marked(t)} onMark={()=>markItem(t.key)}/></div>)}</div>}
  </div>
}
