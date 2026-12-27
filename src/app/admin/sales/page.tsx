import { AdminNav } from "@/components/admin/admin-nav"
import { SignOutButton } from "@/components/sign-out-button"
import { SalesDesk } from "@/components/admin/sales-desk"
import type { Metadata } from "next"

export const metadata:Metadata={ title:"Продажи · ВикТур",robots:{index:false,follow:false},referrer:"no-referrer" }

export default function AdminSales() {
  return <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
    <div className="mb-4 flex items-center justify-between gap-2">
      <h1 className="font-heading text-xl font-semibold sm:text-3xl">Продажи</h1>
      <SignOutButton />
    </div>
    <AdminNav />
    <SalesDesk />
  </main>
}
