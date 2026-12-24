import { createClient } from "@supabase/supabase-js"
import { digest, shift, type PlanRow } from "@/lib/vt-focus"

export const dynamic = "force-dynamic"
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ok:false,error:"unauthorized"},{status:401})
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!botToken || !chatId) return Response.json({ok:false,error:"telegram not configured"},{status:500})
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {auth:{persistSession:false}})
  const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"}).format(new Date())
  const dates = [today,shift(today,1)]
  const [plans,items,parks,clients] = await Promise.all([
    db.from("vt_plan").select("id,client_id,data").in("data->>date",Array.from({length:8},(_,i)=>shift(today,i))),
    db.from("booking_items").select("date,departure_time,tours(title),bookings(guest_name,status)").in("date",dates),
    db.from("park_bookings").select("date,name,stage,package_title,departure_time").in("date",dates),
    db.from("crm_clients").select("id,name,date_from,tour,note").eq("status","booked").in("date_from",dates)
  ])
  const warnings:string[]=[]
  if(plans.error)warnings.push("План не загрузился, проверь CRM")
  if(items.error||parks.error||clients.error)warnings.push("Данные сайта или CRM неполные")
  const rows = (plans.data??[]) as unknown as PlanRow[]
  const other:{date:string;name:string;title:string}[]=[]
  type Ticket={date:string;departure_time:string|null;tours:{title:{ru?:string}|string}|null;bookings:{guest_name:string;status:string}|null}
  for(const x of (items.data??[]) as unknown as Ticket[]){
    if(!x.bookings||["cancelled","completed"].includes(x.bookings.status))continue
    const title=x.tours?.title
    other.push({date:x.date,name:x.bookings.guest_name,title:[x.departure_time?.slice(0,5),typeof title==="string"?title:title?.ru||"Тур",x.bookings.status==="confirmed"?"сайт":"сайт, проверить"].filter(Boolean).join(" · ")})
  }
  for(const x of parks.data??[]){
    if(["cancelled","done"].includes(x.stage))continue
    other.push({date:x.date,name:x.name||"Парк",title:[x.departure_time?.slice(0,5),x.package_title||"Билеты",x.stage==="passed"?"передано":"проверить"].filter(Boolean).join(" · ")})
  }
  for(const c of clients.data??[]){
    if(rows.some(r=>r.client_id===c.id&&r.data.date===c.date_from)||/(?:^|[.\s(])дубль(?:[.\s)]|$)/i.test(c.note||""))continue
    other.push({date:c.date_from,name:c.name||"Гость",title:"Дата CRM · сверить "+(c.tour||"услугу")})
  }
  const text=digest(today,rows,other,warnings)
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({chat_id:chatId,text,link_preview_options:{is_disabled:true}})
  })
  if(!response.ok)return Response.json({ok:false,error:"telegram send failed"},{status:502})
  return Response.json({ok:true,partial:warnings.length>0})
}
