import { createClient } from "@/lib/supabase/server"
import { salesFeed } from "@/lib/sales-feed"

export const dynamic = "force-dynamic"

export async function GET() {
  const headers={"Cache-Control":"private, no-store, max-age=0", "X-Robots-Tag":"noindex, nofollow",Vary:"Cookie"}
  const unavailable=(status:number)=>Response.json({ok:false},{status,headers})
  try {
    const auth=await createClient()
    const {data:{user},error}=await auth.auth.getUser()
    if(error||!user||!user.email_confirmed_at)return unavailable(401)
    const admin=await auth.rpc("is_admin")
    if(admin.error||admin.data!==true)return unavailable(403)
    return Response.json(await salesFeed(),{headers})
  } catch {
    return unavailable(503)
  }
}
