import { v } from "convex/values"
import { mutation, query } from "./_generated/server"

async function getUser(ctx: { auth: { getUserIdentity: () => Promise<{ subject: string } | null> } }) {
  const identity = await ctx.auth.getUserIdentity()
  return identity?.subject ?? null
}

export const DEFAULT_PRODUCTS = [
  { value: "cardclaw-pro",     label: "CardClaw Pro",      description: "Full OCR + CRM pipeline" },
  { value: "enterprise-suite", label: "Enterprise Suite",  description: "Multi-user, white-label"  },
  { value: "starter-pack",     label: "Starter Pack",      description: "Single event, 500 leads" },
  { value: "api-access",       label: "API Access Add-on", description: "REST API & webhooks"      },
]

/** All products for the signed-in user. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) return []
    return ctx.db
      .query("products")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
  },
})

/** Create a single product, auto-seeding defaults on first use. */
export const create = mutation({
  args: {
    value:       v.string(),
    label:       v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const existing = await ctx.db
      .query("products")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first()
    if (!existing) {
      for (const p of DEFAULT_PRODUCTS) {
        await ctx.db.insert("products", { userId, ...p })
      }
    }
    return ctx.db.insert("products", { userId, ...args })
  },
})

/** Update label / description of an existing product. */
export const update = mutation({
  args: {
    id:          v.id("products"),
    label:       v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const userId  = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const product = await ctx.db.get(id)
    if (!product || product.userId !== userId) throw new Error("Not found")
    await ctx.db.patch(id, patch)
  },
})

/** Delete a single product. */
export const remove = mutation({
  args: { id: v.id("products") },
  handler: async (ctx, { id }) => {
    const userId  = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const product = await ctx.db.get(id)
    if (!product || product.userId !== userId) throw new Error("Not found")
    await ctx.db.delete(id)
  },
})

/** Delete all products for this user (used by import-replace). */
export const removeAll = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    const all = await ctx.db
      .query("products")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const p of all) await ctx.db.delete(p._id)
  },
})

/** Bulk import — appends or replaces depending on mode. */
export const importMany = mutation({
  args: {
    products: v.array(v.object({
      value:       v.string(),
      label:       v.string(),
      description: v.optional(v.string()),
    })),
    replace: v.boolean(), // true = wipe existing first
  },
  handler: async (ctx, { products, replace }) => {
    const userId = await getUser(ctx)
    if (!userId) throw new Error("Not authenticated")
    if (replace) {
      const all = await ctx.db
        .query("products")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect()
      for (const p of all) await ctx.db.delete(p._id)
    }
    let count = 0
    for (const p of products) {
      await ctx.db.insert("products", { userId, ...p })
      count++
    }
    return count
  },
})

/** Seed defaults (idempotent). */
export const seedDefaults = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getUser(ctx)
    if (!userId) return []
    const existing = await ctx.db
      .query("products")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    if (existing.length > 0) return existing
    const inserted = []
    for (const p of DEFAULT_PRODUCTS) {
      const id = await ctx.db.insert("products", { userId, ...p })
      inserted.push({ _id: id, userId, ...p })
    }
    return inserted
  },
})
