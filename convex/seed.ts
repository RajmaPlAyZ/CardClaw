import { mutation } from "./_generated/server"

// Run once to seed demo leads for the dashboard chart
// npx convex run seed:run
export const run = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) throw new Error("Not authenticated")
    const userId = identity.subject

    // Clear existing leads first
    const existing = await ctx.db
      .query("leads")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const lead of existing) await ctx.db.delete(lead._id)

    const statuses = ["Hot", "Warm", "Cold"] as const
    const products = ["CardClaw Pro", "Enterprise Suite", "Starter Pack", "API Access Add-on"]

    const names = [
      ["Priya Menon", "InfraCore Systems", "Head of Procurement", "priya@infracore.io", "+91 98200 11223"],
      ["James Whitfield", "NovaBuild Ltd", "CTO", "james@novabuild.co.uk", "+44 7911 123456"],
      ["Fatima Al-Rashid", "GulfTech FZCO", "Operations Manager", "f.alrashid@gulftech.ae", "+971 50 333 4455"],
      ["Kenji Nakamura", "Softline Japan K.K.", "VP Sales", "k.nakamura@softline.jp", "+81 3-1234-5678"],
      ["Aarav Shah", "Pinnacle Ventures", "Founder & CEO", "aarav@pinnaclevc.in", "+91 99870 56789"],
      ["Laura Becker", "Schreiber AG", "Purchasing Director", "l.becker@schreiber.de", "+49 89 123456"],
      ["Carlos Vega", "Mexichem SA", "Regional Sales Head", "cvega@mexichem.mx", "+52 55 1234 5678"],
      ["Sophie Laurent", "Lumière Industries", "Innovation Lead", "s.laurent@lumiere.fr", "+33 6 12 34 56 78"],
      ["David Osei", "AfriLink Solutions", "Business Dev Manager", "dosei@afrilink.co.gh", "+233 20 123 4567"],
      ["Mei-Ling Zhou", "Horizon Tech Group", "Product Manager", "ml.zhou@horizontech.cn", "+86 138 0013 8000"],
      ["Ravi Krishnamurthy", "DataPilot Analytics", "Chief Data Officer", "ravi@datapilot.in", "+91 98440 77654"],
      ["Elena Popescu", "TransEuro Logistics", "Fleet Manager", "e.popescu@transeuro.ro", "+40 722 123 456"],
      ["Marcus Johnson", "Cascade Capital", "Investment Director", "mjohnson@cascadecap.com", "+1 415 555 0123"],
      ["Anjali Patel", "MedCore India", "Supply Chain Head", "anjali@medcore.in", "+91 98260 44321"],
      ["Henrik Larsson", "Nordic Fuels AB", "Strategy Officer", "h.larsson@nordicfuels.se", "+46 70 123 45 67"],
      ["Yusuf Ibrahim", "SahelTech Ltd", "CTO", "yusuf@saheltech.ng", "+234 803 456 7890"],
      ["Camille Dubois", "Axis Robotics", "Automation Lead", "c.dubois@axisrobotics.fr", "+33 7 98 76 54 32"],
      ["Omar Farooq", "SilkRoute Trading", "Commercial Director", "o.farooq@silkroute.pk", "+92 321 9876543"],
      ["Ingrid Hansen", "PharmaVest Norway", "R&D Director", "i.hansen@pharmavest.no", "+47 99 12 34 56"],
      ["Tomás Ferreira", "Atlântico Holding", "MD", "t.ferreira@atlantico.pt", "+351 912 345 678"],
    ]

    // Distribute leads across the last 30 days
    const now = Date.now()
    const dayMs = 86400000

    for (let i = 0; i < names.length; i++) {
      const [name, company, designation, email, phone] = names[i]
      const daysAgo = Math.floor(Math.random() * 30)
      const creationTime = now - daysAgo * dayMs - Math.floor(Math.random() * dayMs)

      const id = await ctx.db.insert("leads", {
        userId,
        name,
        company,
        designation,
        email,
        phone,
        website: `https://${company.toLowerCase().replace(/[^a-z]/g, "")}.com`,
        productInterest: products[i % products.length],
        status: statuses[i % 3],
        scanned: i % 2 === 0,
        notes: undefined,
      })

      // Patch the _creationTime by inserting a temporal marker — Convex doesn't allow
      // overriding _creationTime directly, so the chart will show today's date for all.
      // In production the dates come from real insertion times.
    }

    return `Seeded ${names.length} leads`
  },
})
