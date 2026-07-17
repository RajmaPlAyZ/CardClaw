import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

// ── auth helper — returns null if not signed in ───────────────────────────────
async function getUser(ctx: { auth: { getUserIdentity: () => Promise<{ subject: string } | null> } }) {
  const identity = await ctx.auth.getUserIdentity()
  return identity?.subject ?? null
}

// ── queries ───────────────────────────────────────────────────────────────────

/** All leads for the signed-in user, newest first. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) return []
    return ctx.db
      .query("leads")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect()
  },
})

/** Aggregate stats derived from the leads table. */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) return { total: 0, hot: 0, warm: 0, cold: 0, scanned: 0 }

    const all = await ctx.db
      .query("leads")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()

    return {
      total:   all.length,
      hot:     all.filter((l) => l.status === "Hot").length,
      warm:    all.filter((l) => l.status === "Warm").length,
      cold:    all.filter((l) => l.status === "Cold").length,
      scanned: all.filter((l) => l.scanned).length,
    }
  },
})

/** Daily lead counts grouped by date, for the area chart. */
export const dailyCounts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) return []

    const all = await ctx.db
      .query("leads")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()

    const map = new Map<string, { hot: number; warm: number; cold: number }>()
    for (const lead of all) {
      // Use a locale-agnostic date key: YYYY-MM-DD from the timestamp.
      // We bucket by "wall clock date" using a simple integer division
      // (ms → days since epoch), which is timezone-independent on the server.
      // The client chart uses the same approach when building the x-axis.
      const daysSinceEpoch = Math.floor(lead._creationTime / 86400000)
      const d = new Date(daysSinceEpoch * 86400000)
      const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`

      if (!map.has(date)) map.set(date, { hot: 0, warm: 0, cold: 0 })
      const entry = map.get(date)!
      if (lead.status === "Hot")  entry.hot++
      if (lead.status === "Warm") entry.warm++
      if (lead.status === "Cold") entry.cold++
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, counts]) => ({ date, ...counts }))
  },
})

// ── mutations ─────────────────────────────────────────────────────────────────

export const create = mutation({
  args: {
    name:            v.string(),
    company:         v.string(),
    designation:     v.string(),
    email:           v.string(),
    phone:           v.string(),
    website:         v.string(),
    addressLine1:    v.optional(v.string()),
    addressLine2:    v.optional(v.string()),
    city:            v.optional(v.string()),
    state:           v.optional(v.string()),
    postalCode:      v.optional(v.string()),
    country:         v.optional(v.string()),
    productInterest: v.string(),
    status:          v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    notes:           v.optional(v.string()),
    scanned:         v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    return ctx.db.insert("leads", { userId, ...args })
  },
})

export const update = mutation({
  args: {
    id:              v.id("leads"),
    name:            v.optional(v.string()),
    company:         v.optional(v.string()),
    designation:     v.optional(v.string()),
    email:           v.optional(v.string()),
    phone:           v.optional(v.string()),
    website:         v.optional(v.string()),
    addressLine1:    v.optional(v.string()),
    addressLine2:    v.optional(v.string()),
    city:            v.optional(v.string()),
    state:           v.optional(v.string()),
    postalCode:      v.optional(v.string()),
    country:         v.optional(v.string()),
    productInterest: v.optional(v.string()),
    status:          v.optional(v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold"))),
    notes:           v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const lead = await ctx.db.get(id)
    if (!lead || lead.userId !== userId) throw new Error("Not found")
    await ctx.db.patch(id, patch)
  },
})

export const remove = mutation({
  args: { id: v.id("leads") },
  handler: async (ctx, { id }) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const lead = await ctx.db.get(id)
    if (!lead || lead.userId !== userId) throw new Error("Not found")
    await ctx.db.delete(id)
  },
})
