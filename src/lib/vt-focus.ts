// One date model for the private operations board and the daily digest.
export type DayPlan = {
  date:string; due:string; kind:string; stage:string; group:string; guest:string; title:string
  tasks:{ok:boolean;text:string}[]; cash:number; who:string
  tier?:string; ownership?:string; watch?:boolean; netUsd?:number
}
export function shift(date:string,n:number){
  const d=new Date(date+"T12:00:00Z")
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
export function leadDue(c:{status:string;date_from:string|null;date_to:string|null;remind_on:string|null},today:string){
  if(!["new","thinking","on_arrival"].includes(c.status)||!c.remind_on||c.remind_on>today)return false
  if((c.date_to||c.date_from||"9999")<today)return false
  if(c.date_from && c.date_from>shift(today,7))return false
  return c.remind_on>=shift(today,-3)
}
export const closed=(p:DayPlan)=>["Проведено","Отменено","Передано гиду","Завершено"].includes(p.stage)
export const historic=(p:DayPlan,t:string)=>closed(p)||!!p.date&&p.date<t
export const booked=(p:DayPlan)=>!p.watch&&(p.cash>0||p.stage!=="Запрос"||p.ownership==="ВикТур")
export const tier=(p:DayPlan)=>p.tier||(/лимузин|премиум[- ]трансфер|vip[- ]минивэн/i.test(p.title+" "+p.who)?"Super VIP":/\bvip\b|яхта целиком/i.test(p.title)?"VIP":"Стандарт")
export const action=(p:DayPlan)=>p.tasks.find(x=>!x.ok)?.text||"Нет открытых действий"
export const weekLead=(p:DayPlan)=>p.kind==="Катер"||p.kind==="Яхта"||tier(p)!=="Стандарт"
export function deadline(p:DayPlan){
  if(!p.date)return p.due
  const prep=shift(p.date,weekLead(p)?-7:-1)
  return p.due&&p.due<prep?p.due:prep
}
export const dueNow=(p:DayPlan,t:string)=>!historic(p,t)&&booked(p)&&p.tasks.some(x=>!x.ok)&&
  !!deadline(p)&&deadline(p)<=t
export const near=(p:DayPlan,t:string,n:number)=>!historic(p,t)&&booked(p)&&!!p.date&&p.date<=shift(t,n)
export const priority=(p:DayPlan)=>p.cash>0||p.stage==="Подтверждено"?0:tier(p)==="Super VIP"?1:2
export type PlanRow={id:string;client_id:string|null;data:DayPlan}
type Other={date:string;name:string;title:string}
export function digest(t:string,rows:PlanRow[],other:Other[],warnings:string[]){
  const clean=(x:string,n:number)=>{const s=x.replace(/https?:\/\/\S+|@[\w.]+|\+?\d(?:[\s()\-]*\d){8,}/g,"").replace(/[–—]/g,"-").replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,"")+"…":s}
  const name=(x:string)=>clean(x.split(" · @")[0],28)||"Заявка"
  const dm=(d:string)=>d.slice(8,10)+"."+d.slice(5,7)
  const tomorrow=shift(t,1)
  const head=["ВикТур · "+dm(t)+" · Фукуок",...warnings.map(w=>"⚠ "+w)]
  const groups=[t,tomorrow].map((d,i)=>{
    const items=rows.filter(r=>r.data.date===d&&!closed(r.data)&&booked(r.data)).sort((a,b)=>priority(a.data)-priority(b.data))
    const lines=items.map(({data:p})=>"• "+name(p.guest)+" · "+clean(p.title,54)+(p.tasks.some(x=>!x.ok)?"\n  "+clean(action(p),103):""))
    for(const x of other.filter(x=>x.date===d))lines.push("• "+name(x.name)+" · "+clean(x.title,66))
    return {label:(i?"Завтра":"Сегодня")+" · "+dm(d),lines}
  })
  const next=rows.filter(({data:p})=>p.date>tomorrow&&near(p,t,7)&&p.tasks.some(x=>!x.ok)&&(dueNow(p,t)||near(p,t,3)))
    .sort((a,b)=>a.data.date.localeCompare(b.data.date)||priority(a.data)-priority(b.data))
  groups.push({label:"Подготовка до "+dm(shift(t,7)),lines:next.map(({data:p})=>"• "+dm(p.date)+" "+name(p.guest)+" · "+clean(action(p),85))})
  const out=[...head]
  for(const [i,{label,lines}] of groups.entries()){
    if(i===2&&!lines.length)continue
    out.push("",label)
    if(!lines.length)out.push(warnings.length?"Проверить источники в CRM":"Выездов в рабочем плане нет")
    const count=Math.min(lines.length,[6,5,4][i])
    out.push(...lines.slice(0,count))
    if(lines.length>count)out.push("Ещё "+(lines.length-count)+" в CRM")
  }
  out.push("","https://victour.online/admin/clients")
  return out.join("\n")
}
