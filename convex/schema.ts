import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export default defineSchema({
  // ── Leads ──────────────────────────────────────────────────────────────────
  leads: defineTable({
    userId:      v.string(),

    // Contact info
    name:        v.string(),
    company:     v.string(),
    designation: v.string(),
    email:       v.string(),
    phone:       v.string(),
    website:     v.string(),

    // Address
    addressLine1: v.optional(v.string()),
    addressLine2: v.optional(v.string()),
    city:         v.optional(v.string()),
    state:        v.optional(v.string()),
    postalCode:   v.optional(v.string()),
    country:      v.optional(v.string()),

    // Qualification
    productInterest: v.string(),
    status:          v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    notes:           v.optional(v.string()),

    // Source tracking
    scanned: v.boolean(),
  })
    .index("by_user",   ["userId"])
    .index("by_status", ["userId", "status"])
    .searchIndex("search_leads", {
      searchField: "name",
      filterFields: ["userId", "status"],
    }),

  // ── Products ───────────────────────────────────────────────────────────────
  products: defineTable({
    userId:      v.string(),
    value:       v.string(),
    label:       v.string(),
    description: v.optional(v.string()),
  }).index("by_user", ["userId"]),
})
