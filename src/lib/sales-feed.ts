import { createClient } from "@supabase/supabase-js"
import { createHash } from "node:crypto"
import { buildDesk, type Source, type Signal, type Partner, type Plan, type Site, type Health, type Client, type EventIG } from "./sales-desk"

// Server only. Never pass RPC objects, service credentials or CRM notes through to the browser.
export async function salesFeed() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)throw new Error("Missing data connection")
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(url,init)=>fetch(url,{...init,cache:"no-store",signal:AbortSignal.timeout(12000)})}})
  const now=Math.floor(Date.now()/1000),since=new Date((now-7*86400)*1000).toISOString()
  const warnings:string[]=[]
  async function read<T>(name:string,query:PromiseLike<{error:unknown; data:unknown}>,fallback:T,cap=0):Promise<T>{
    try{
      const {error,data}=await query
      if(error||data==null||Array.isArray(fallback)&&!Array.isArray(data))throw Error()
      if(cap&&Array.isArray(data)&&data.length>=cap)warnings.push(name+" · достигнут предел выборки, показана часть данных.")
      return data as T
    }catch{warnings.push(name+" · загрузка не удалась.");return fallback}
  }
  async function allClients(){
    const out:Client[]=[]
    for(let start=0;start<20000;start+=500){
      const batch=await read<Client[]>("CRM",db.from("crm_clients")
        .select("id,name,contact,status,channel,date_from,date_to,people,tour,price_usd,remind_on,created_at,updated_at")
        .or("note.is.null,note.not.ilike.%дубль%").order("id").range(start,start+499),[])
      out.push(...batch)
      if(batch.length<500)return out
    }
    warnings.push("CRM · проверьте полноту выборки.")
    return out
  }
  type PartnerFeed={orders:Partner[];unmatched:Signal[];telegram:Source["tg"]}
  type Web={id:string;created_at:string;contact_channel:string;contact_value:string}
  type Order=Web&{guest_name:string;status:string;payment_status:string;total_usd:number;booking_items:{date:string;tours:{title:string|{ru:string}}}[]}
  type Lead=Web&{tour_interest:string;contacted:boolean}
  type Park=Web&{name:string;date:string;stage:string;package_title:string;contact:string}
  const [clients,events,ig,plan,agents,orders,leads,parks]=await Promise.all([
    allClients(),
    read<EventIG[]>("Переписки",db.rpc("vt_feed",{since_at:now-172800}),[],500),
    read<Health|null>("Статус Instagram",db.rpc("vt_control",{op:"status",p:{}}),null),
    read<{rows:Plan[]}|null>("План",db.rpc("vt_plan_view"),null),
    read<PartnerFeed|null>("Агенты",db.rpc("vt_agents"),null),
    read<Order[]>("Заказы",db.from("bookings").select("id,guest_name,contact_channel,contact_value,status,payment_status,total_usd,created_at,booking_items(date,tours(title))")
      .gte("created_at",since).order("created_at",{ascending:false}).limit(200),[],200),
    read<Lead[]>("Заявки",db.from("leads").select("id,contact_channel,contact_value,tour_interest,contacted,created_at")
      .gte("created_at",since).order("created_at",{ascending:false}).limit(200),[],200),
    read<Park[]>("Билеты",db.from("park_bookings").select("id,name,date,package_title,stage,contact_channel,contact,created_at")
      .gte("created_at",since).order("created_at",{ascending:false}).limit(200),[],200),
  ])
  const site:Site[]=[]
  for(const o of orders){
    const tours=(o.booking_items||[]).map(i=>[i.date,typeof i.tours?.title==="string"?i.tours.title:i.tours?.title?.ru].filter(Boolean).join(" · "))
    const handled=["confirmed","completed","cancelled"].includes(o.status)
    site.push({id:o.id,name:o.guest_name,text:tours.join(" / "),at:o.created_at,total:o.total_usd,
      state:o.status==="cancelled"?"Отмена":o.status==="completed"?"Завершено":handled?"Бронь на сайте":"Новый заказ",
      channel:o.contact_channel,contact:o.contact_value,path:"/admin/bookings",handled})
  }
  for(const l of leads){
    const matches=orders.filter(o=>o.contact_value&&o.contact_channel===l.contact_channel&&o.contact_value===l.contact_value&&
      o.status!=="cancelled"&&Date.parse(o.created_at)>=Date.parse(l.created_at))
    const sameTour=matches.some(o=>o.booking_items?.some(i=>l.tour_interest&&l.tour_interest===
      (typeof i.tours?.title==="string"?i.tours.title:i.tours?.title?.ru)))
    site.push({id:l.id,name:"Запрос с сайта",text:l.tour_interest,at:l.created_at,state:l.contacted?"Связались":sameTour?"Есть заказ":matches.length?"Сверить заказ":"Заявка",
      channel:l.contact_channel,contact:l.contact_value,path:"/admin/bookings",handled:l.contacted||sameTour})
  }
  for(const p of parks){
    const handled=["passed","done","cancelled"].includes(p.stage)
    site.push({id:p.id,name:p.name,text:[p.date,p.package_title].join(" · "),at:p.created_at,
      state:p.stage==="cancelled"?"Отмена":handled?"Билеты обработаны":p.stage==="client_confirmed"?"Гость подтвердил":"Билеты",
      channel:p.contact_channel,contact:p.contact,path:"/admin/clients?tab=tickets",handled})
  }
  const data=buildDesk({now,clients,events,ig,plan:plan?.rows||[],partners:agents?.orders||[],
    signals:agents?.unmatched||[],tg:agents?.telegram||null,site,warnings})
  for(const item of data.items)item.key=createHash("sha256").update(item.key).digest("hex").slice(0,28)
  return data
}
