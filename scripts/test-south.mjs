// Run with Node 24: node --test scripts/test-south.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { catalog, days, initial, normalize, passes, quote, readChoice, route, seats } from "../src/lib/south.ts"
const rates = [
  { guestCount: 2, priceAdultUsd: 230 },
  { guestCount: 4, priceAdultUsd: 163 },
]
const p = catalog(
  rates,
  [{ guestCount: 2, priceAdultUsd: 333 }],
  26000,
  Object.entries({
    bavaria_vip4: "800K ₫",
    bavaria_vip8: "1 600K ₫",
    bavaria_vip16: "3 200K ₫",
    wow_silver: "300K ₫",
    wow_gold: "700K ₫",
    kiss_show: "800K ₫",
  }).map(([key, price]) => ({ key, price })),
)
const value = (config) => quote({ ...initial, ...config }, p)
test("two adults and a single table charge", () => {
  assert.equal(value({}).total, 460)
  assert.equal(value({}).deposit, 46)
  assert.equal(value({ adults: 4 }).total, 652)
  for (const [adults, dong] of [
    [2, 800000],
    [4, 800000],
    [5, 1600000],
    [8, 1600000],
    [9, 3200000],
    [13, 3200000],
  ])
    assert.equal(value({ adults, seat: "view" }).dong, dong)
  assert.equal(value({ seat: "view", pass: "gold", extraShow: true }).dong, 3800000)
  assert.equal(value({ seat: "view", pass: "gold", extraShow: true }).dollars, 480)
  assert.equal(value({ seat: "view", pass: "gold", extraShow: true }).total, 627)
  assert.equal(value({ pass: "silver" }).deposit, null)
})
test("no hidden charges after a route change", () => {
  assert.equal(value({ seat: "balcony", extraShow: true }).total, 666)
  assert.equal(value({ seat: "balcony", guide: true, lunch: true }).total, 701)
  assert.equal(value({ day: "town", pass: "gold" }).total, 300)
  assert.equal(value({ day: "beach", pass: "silver", guide: true }).total, 410)
  assert.equal(value({ day: "town", seat: "balcony" }).total, null)
  assert.equal(value({ day: "town", seat: "view", adults: 4 }).total, null)
  assert.equal(value({ day: "town", seat: "view", adults: 4 }).dong, 800000)
  assert.equal(value({ adults: 1, kids: ["unknown"], pass: "gold" }).dong, 700000)
  assert.equal(value({ adults: 1, kids: ["medium"] }).deposit, null)
  assert.equal(value({ date: "2026-12-31" }).deposit, null)
})
test("all combinations and shared price contract", () => {
  for (const day of Object.keys(days))
    for (const seat of Object.keys(seats))
      for (const pass of Object.keys(passes))
        for (const extraShow of [false, true])
          for (let adults = 1; adults <= 13; adults++) {
            const s = normalize({ ...initial, day, seat, pass, extraShow, adults, guide: true, lunch: true })
            const v = value(s)
            assert.deepEqual(readChoice(s, "2026-12-28"), s)
            assert.equal(route(v).filter((t) => t[1] === "Kiss of the Sea").length, Number(v.both))
            if (!v.cable) {
              assert.equal(s.pass, "none")
              assert.equal(s.lunch || s.guide, false)
            }
            if (v.hilton) assert.equal(s.extraShow, false)
            if (v.base === null) assert.equal(v.total, null)
            else assert.ok(v.total >= v.base)
          }
})
test("server rejects invalid or stale combinations", () => {
  for (const bad of [
    { pass: "vip" },
    { day: "town", pass: "gold" },
    { date: "2027-02-29" },
    { date: "2026-12-10" },
    { seat: "balcony", extraShow: true },
    { adults: 13, kids: ["tall"] },
    { adults: 0 },
    { hotel: "a\nb" },
    { seat: "constructor" },
    { kids: ["bad"] },
  ]) {
    assert.equal(readChoice({ ...initial, ...bad }, "2026-12-28"), null)
  }
  assert.notEqual(
    value({ pass: "gold" }).fingerprint,
    quote({ ...initial, pass: "gold" }, { ...p, extras: { ...p.extras, wow_gold: 750000 } }).fingerprint,
  )
})
