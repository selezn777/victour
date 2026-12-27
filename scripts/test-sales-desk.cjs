// Deterministic offline fixtures. No live credentials or network access.
const assert=require("node:assert/strict")
const ts=require("typescript"),fs=require("node:fs"),path=require("node:path")
function load(file,deps={}){
 const out={}
 const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,"../src",file+".ts"),"utf8"),{
   compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 new Function("exports","require",js)(out,n=>{assert.ok(deps[n],n);return deps[n]})
 return out
}
const {buildDesk,inFocus}=load("lib/sales-desk",{"./vt-focus":load("lib/vt-focus")})
const now=Date.parse("2027-01-01T18:00:00Z")/1000, iso=new Date(now*1000).toISOString()
const base={now,clients:[],events:[],plan:[],site:[],signals:[],partners:[],warnings:[],
  ig:{mode:"live",progress:{dm:now,crm:now,comments:now},review:[]},tg:{healthy:true,polled:iso}}
const event={eid:"d:one",uid:"one",nick:"guest",body:"Сколько за двоих?",stage:"review",ts:now-100,crm:"exists"}
const lead={id:"a",name:"Guest",contact:"instagram: guest",channel:"instagram",created_at:iso,status:"new"}
const trip={id:"p",rev:1,data:{date:"2027-01-03",pay:"2027-01-03",guest:"Виктор",title:"Море",kind:"Катер",stage:"В работе",
  group:"Туры",cash:35000,rub:22000,usd:20,ownership:"ВикТур",tasks:[{ok:false,text:"Подтвердить катер"}]}}
const reply={agent:"Agent",topic:"Катер",day_hint:"",kind:"Ответ без подтверждения",outgoing:false,at_time:iso,mid:5}
const report=opts=>buildDesk({...base,...opts})
const desk=report({clients:[lead],events:[event,event],plan:[trip]})
assert.equal(desk.today,"2027-01-02")
assert.equal(desk.items.length,2)
assert.equal(desk.items[0].urgent,true)
assert.equal(desk.items[1].tag,"Нужен расчёт")
assert.equal(desk.items[1].client,"a")
assert.equal(desk.rub,22000)
assert.equal(desk.usd,20)
assert.equal(desk.warnings.length,0)
assert.equal(report({events:[{...event,stage:"answered"}],clients:[lead]}).items[0].lane,"history")
const renewed=report({events:[{...event,stage:"answered"},{...event,ts:now,eid:"d:fresh"}],clients:[lead]})
assert.equal(renewed.items[0].lane,"sales")
for(const body of ["Спасибо. Понял","Деньги получили, спасибо за помощь"]){
  assert.equal(report({events:[{...event,body}]}).items[0].lane,"history")
}
const booked=report({clients:[{...lead,status:"booked"}],events:[{...event,ts:now-90000,body:"Берём сафари"}]})
assert.equal(booked.items[0].tag,"Уточнить состав брони")
assert.ok(inFocus(booked.items[0],booked))
assert.ok(!inFocus({...desk.items[0],day:"2027-01-06",urgent:false},desk))
assert.notEqual(renewed.items[0].key,desk.items[1].key)
assert.equal(report({clients:[{...lead,status:"booked",date_from:"2027-01-03"}]}).items[0].urgent,true)
assert.equal(report({clients:[{...lead,status:"booked",date_from:"2027-01-03"}],plan:[{...trip,client_id:lead.id}]}).items.length,1)
assert.equal(report({events:[{...event,stage:"sending"}]}).items[0].lane,"history")
assert.equal(report({events:[{...event,body:"Не пишите больше"}]}).items[0].chat,undefined)
assert.equal(report({events:[{...event,body:"Где машина?"}]}).items[0].urgent,true)
assert.equal(report({events:[{...event,body:"Хочу забронировать!"}]}).items[0].rank,2)
assert.equal(report({events:[{...event,ts:now-172801}]}).items.length,0)
assert.equal(report({events:[event],clients:[lead,{...lead,id:"b"}]}).items[0].client,undefined)
assert.equal(report({events:[event],clients:[{...lead,contact:"instagram: guest_2"}]}).items[0].client,undefined)
assert.ok(report({ig:null,tg:null}).warnings.length>=2)
assert.equal(report({events:[event,{...event,eid:"d:two",ts:now,body:"Оплатил",stage:"review"}]}).items.length,1)
assert.equal(report({events:[event,{...event,eid:"d:two",ts:now,body:"Оплатил"}]}).items[0].rank,1)
const other=p=>report({plan:[{...trip,data:{...trip.data,...p}}]})
for(const ownership of ["Гид","Водитель","Партнёр","Закрыто",undefined])assert.equal(other({ownership}).usd,0)
assert.equal(other({ownership:undefined}).unassignedRub,22000)
assert.equal(other({stage:"Передано гиду"}).items.length,0)
assert.equal(other({date:"2027-01-01"}).items.length,0)
assert.equal(other({stage:"Отменено"}).rub,0)
assert.equal(other({group:"Наблюдение"}).items.length,0)
assert.equal(report({signals:[reply,{...reply,outgoing:true,mid:6}]}).items.length,1)
assert.ok(report({signals:[reply,{...reply,outgoing:true,mid:6}]}).items[0].details.some(l=>l.includes("Агент")))
assert.ok(report({signals:[{...reply,kind:"Изменение или отказ"}]}).items[0].urgent)
async function authorization(){
 let called=0
 const api=(user,admin)=>load("app/admin/sales/feed/route",{
   "@/lib/supabase/server":{createClient:async()=>({auth:{getUser:async()=>({data:{user}})},rpc:async()=>({data:admin})})},
   "@/lib/sales-feed":{salesFeed:async()=>{called++;return desk}}
 }).GET()
 assert.equal((await api(null,true)).status,401)
 assert.equal((await api({},true)).status,401)
 assert.equal((await api({email_confirmed_at:iso},false)).status,403)
 assert.equal(called,0)
 const response=await api({email_confirmed_at:iso},true)
 assert.equal(response.status,200)
 assert.match(response.headers.get("cache-control"),/no-store/)
 assert.equal(called,1)
 console.log("PASS · access, paid obligations, deduplication, contact matching, outgoing status, refusals, Telegram, dates")
}
if(require.main===module)authorization().catch(e=>{console.error(e);process.exitCode=1})
module.exports={desk,report,lead,event,reply,trip}
