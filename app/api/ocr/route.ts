import { NextRequest, NextResponse } from "next/server"

const AZURE_ENDPOINT = (process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT ?? "").replace(/\/+$/, "") // strip trailing slash
const AZURE_KEY      = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY ?? ""

// ── Azure field types ─────────────────────────────────────────────────────────
interface AzureField {
  type:         string
  valueString?: string
  content?:     string
  valueArray?:  AzureFieldItem[]
}

interface AzureFieldItem {
  content?:      string
  valueString?:  string
  valueAddress?: AzureAddress
}

interface AzureAddress {
  road?:           string
  suite?:          string
  city?:           string
  state?:          string
  stateOrProvince?: string
  postalCode?:     string
  zipCode?:        string
  countryRegion?:  string
  country?:        string
}

interface OcrResult {
  name:         string
  company:      string
  designation:  string
  email:        string
  phone:        string
  website:      string
  addressLine1: string
  addressLine2: string
  city:         string
  state:        string
  postalCode:   string
  country:      string
}

// ── Field parser ──────────────────────────────────────────────────────────────
function str(field?: AzureField): string {
  if (!field) return ""
  if (field.type === "string") return field.valueString ?? field.content ?? ""
  if (field.type === "array"  && field.valueArray?.length) {
    const first = field.valueArray[0]
    return first.valueString ?? first.content ?? ""
  }
  return field.content ?? ""
}

function arrStr(field?: AzureField): string {
  if (!field || field.type !== "array" || !field.valueArray?.length) return str(field)
  const first = field.valueArray[0]
  return first.valueString ?? first.content ?? ""
}

function parseAddress(field?: AzureField) {
  const empty = { addressLine1: "", addressLine2: "", city: "", state: "", postalCode: "", country: "" }
  if (!field?.valueArray?.length) return empty
  const va = field.valueArray[0].valueAddress ?? {}
  return {
    addressLine1: va.road            ?? field.valueArray[0].content ?? "",
    addressLine2: va.suite           ?? "",
    city:         va.city            ?? "",
    state:        va.state           ?? va.stateOrProvince           ?? "",
    postalCode:   va.postalCode      ?? va.zipCode                   ?? "",
    country:      va.countryRegion   ?? va.country                   ?? "",
  }
}

function parseFields(fields: Record<string, AzureField>): OcrResult {
  // Helper: try multiple possible field keys, return first non-empty match
  function pick(...keys: string[]): string {
    for (const k of keys) {
      const v = str(fields[k])
      if (v) return v
    }
    return ""
  }
  function pickArr(...keys: string[]): string {
    for (const k of keys) {
      const v = arrStr(fields[k])
      if (v) return v
    }
    return ""
  }

  // Azure has changed field names across API versions:
  // 2023-07-31: ContactNames, CompanyNames, JobTitles, Emails, MobilePhones, Websites, Addresses
  // 2024-11-30: contact/name, organization, jobTitle, email, phoneNumber, website, address
  // We try all variants exhaustively
  return {
    name:        pick("ContactNames", "contact/name", "name", "Name"),
    company:     pick("CompanyNames", "organization", "company", "Company", "Organization"),
    designation: pick("JobTitles",    "jobTitle",     "title",  "Title", "designation"),
    email:       pickArr("Emails",    "email",        "Email",  "emailAddress"),
    phone:       pickArr(
                   "MobilePhones", "WorkPhones", "OtherPhones",
                   "phoneNumber",  "phone",      "Phone", "mobile", "Mobile"
                 ),
    website:     pickArr("Websites", "website", "Website", "url", "URL"),
    ...parseAddress(
      fields["Addresses"] ?? fields["address"] ?? fields["Address"]
    ),
  }
}

// ── Route ─────────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const form  = await req.formData()
    const image = form.get("image") as File | null
    if (!image) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 })
    }

    // ── Not configured ─────────────────────────────────────────────────────
    if (!AZURE_ENDPOINT || !AZURE_KEY) {
      return NextResponse.json({
        stub:  true,
        error: "Azure Document Intelligence is not configured. Add AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and AZURE_DOCUMENT_INTELLIGENCE_KEY to .env.local.",
      }, { status: 503 })
    }

    const arrayBuffer = await image.arrayBuffer()
    const imageBuffer = new Uint8Array(arrayBuffer)
    const contentType = image.type || "image/jpeg"

    // ── Step 1: Submit ─────────────────────────────────────────────────────
    // Try the newer 2024-11-30 GA endpoint first, fall back to 2023-07-31
    const analyzeUrl = `${AZURE_ENDPOINT}/documentintelligence/documentModels/prebuilt-businessCard:analyze?api-version=2024-11-30`

    console.log("[OCR] Submitting to:", analyzeUrl)

    const submitRes = await fetch(analyzeUrl, {
      method:  "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": AZURE_KEY,
        "Content-Type":              contentType,
      },
      body: arrayBuffer as BodyInit,
    })

    if (!submitRes.ok) {
      const errText = await submitRes.text()
      console.error("[OCR] Submit failed:", submitRes.status, errText)
      // Try legacy endpoint if newer one 404s
      if (submitRes.status === 404) {
        return await legacyAnalyze(arrayBuffer, contentType)
      }
      return NextResponse.json(
        { error: `Azure error ${submitRes.status}: ${errText.slice(0, 200)}` },
        { status: 502 }
      )
    }

    const operationUrl = submitRes.headers.get("Operation-Location")
    if (!operationUrl) {
      return NextResponse.json({ error: "Azure returned no operation URL" }, { status: 502 })
    }

    // ── Step 2: Poll ───────────────────────────────────────────────────────
    const result = await pollUntilDone(operationUrl)
    if (!result) {
      return NextResponse.json({ error: "Azure analysis timed out after 20s" }, { status: 504 })
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Azure analysis failed" }, { status: 502 })
    }

    // ── Step 3: Parse ──────────────────────────────────────────────────────
    const analyzeResult = result.analyzeResult as {
      documents?: { fields?: Record<string, AzureField> }[]
    }
    const fields = analyzeResult?.documents?.[0]?.fields ?? {}
    console.log("[OCR] Raw fields keys:", Object.keys(fields))
    console.log("[OCR] Raw fields:", JSON.stringify(fields, null, 2))
    const parsed = parseFields(fields)
    console.log("[OCR] Parsed result:", parsed)

    return NextResponse.json(parsed)

  } catch (err: unknown) {
    console.error("[OCR] Unhandled error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}

// ── Legacy endpoint (2023 API path) ──────────────────────────────────────────
async function legacyAnalyze(imageBuffer: ArrayBuffer, contentType: string): Promise<NextResponse> {
  const url = `${AZURE_ENDPOINT}/formrecognizer/documentModels/prebuilt-businessCard:analyze?api-version=2023-07-31`
  console.log("[OCR] Trying legacy endpoint:", url)

  const res = await fetch(url, {
    method:  "POST",
    headers: { "Ocp-Apim-Subscription-Key": AZURE_KEY, "Content-Type": contentType },
    body:    imageBuffer as BodyInit,
  })

  if (!res.ok) {
    const txt = await res.text()
    return NextResponse.json({ error: `Azure legacy error ${res.status}: ${txt.slice(0, 200)}` }, { status: 502 })
  }

  const operationUrl = res.headers.get("Operation-Location")
  if (!operationUrl) {
    return NextResponse.json({ error: "No operation URL from legacy endpoint" }, { status: 502 })
  }

  const result = await pollUntilDone(operationUrl)
  if (!result) return NextResponse.json({ error: "Timed out" }, { status: 504 })

  const analyzeResult = result.analyzeResult as {
    documents?: { fields?: Record<string, AzureField> }[]
  }
  const fields = analyzeResult?.documents?.[0]?.fields ?? {}
  return NextResponse.json(parseFields(fields))
}

// ── Polling helper ────────────────────────────────────────────────────────────
async function pollUntilDone(
  operationUrl: string,
  maxAttempts = 20,
  intervalMs  = 1000
): Promise<Record<string, unknown> | null> {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, intervalMs))
    const res  = await fetch(operationUrl, {
      headers: { "Ocp-Apim-Subscription-Key": AZURE_KEY },
    })
    const data = await res.json() as { status: string; analyzeResult?: unknown }
    console.log(`[OCR] Poll ${i + 1}/${maxAttempts}: ${data.status}`)
    if (data.status === "succeeded" || data.status === "failed") {
      return data as Record<string, unknown>
    }
  }
  return null
}
