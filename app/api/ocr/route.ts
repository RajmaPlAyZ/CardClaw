import { NextRequest, NextResponse } from "next/server"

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
  // Read env inside the handler — guaranteed to be available at request time
  const AZURE_ENDPOINT = (process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT ?? "").replace(/\/+$/, "")
  const AZURE_KEY      = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY ?? ""

  try {
    const form  = await req.formData()
    const image = form.get("image") as File | null
    if (!image) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 })
    }

    if (!AZURE_ENDPOINT || !AZURE_KEY) {
      return NextResponse.json({
        stub:  true,
        error: "Azure Document Intelligence is not configured.",
      }, { status: 503 })
    }

    const arrayBuffer = await image.arrayBuffer()
    const contentType = image.type || "image/jpeg"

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
      if (submitRes.status === 404 || submitRes.status === 400) {
        return await legacyAnalyze(arrayBuffer, contentType, AZURE_ENDPOINT, AZURE_KEY)
      }
      return NextResponse.json(
        { error: `Azure error ${submitRes.status}: ${errText.slice(0, 300)}` },
        { status: 502 }
      )
    }

    const operationUrl = submitRes.headers.get("Operation-Location")
    if (!operationUrl) {
      return NextResponse.json({ error: "Azure returned no operation URL" }, { status: 502 })
    }

    const result = await pollUntilDone(operationUrl, AZURE_KEY)
    if (!result) {
      return NextResponse.json({ error: "Azure analysis timed out after 20s" }, { status: 504 })
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Azure analysis failed" }, { status: 502 })
    }

    const analyzeResult = result.analyzeResult as {
      documents?: { fields?: Record<string, AzureField> }[]
    }
    const fields = analyzeResult?.documents?.[0]?.fields ?? {}
    console.log("[OCR] Raw field keys:", Object.keys(fields))
    const parsed = parseFields(fields)
    console.log("[OCR] Parsed:", parsed)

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
async function legacyAnalyze(
  imageBuffer: ArrayBuffer,
  contentType: string,
  endpoint: string,
  key: string
): Promise<NextResponse> {
  const url = `${endpoint}/formrecognizer/documentModels/prebuilt-businessCard:analyze?api-version=2023-07-31`
  console.log("[OCR] Trying legacy endpoint:", url)

  const res = await fetch(url, {
    method:  "POST",
    headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": contentType },
    body:    imageBuffer as BodyInit,
  })

  if (!res.ok) {
    const txt = await res.text()
    console.error("[OCR] Legacy failed:", res.status, txt)
    return NextResponse.json(
      { error: `Azure error ${res.status}: ${txt.slice(0, 300)}` },
      { status: 502 }
    )
  }

  const operationUrl = res.headers.get("Operation-Location")
  if (!operationUrl) {
    return NextResponse.json({ error: "No operation URL from legacy endpoint" }, { status: 502 })
  }

  const result = await pollUntilDone(operationUrl, key)
  if (!result) return NextResponse.json({ error: "Timed out" }, { status: 504 })

  const analyzeResult = result.analyzeResult as {
    documents?: { fields?: Record<string, AzureField> }[]
  }
  const fields = analyzeResult?.documents?.[0]?.fields ?? {}
  console.log("[OCR] Legacy raw field keys:", Object.keys(fields))
  return NextResponse.json(parseFields(fields))
}

// ── Polling helper ────────────────────────────────────────────────────────────
async function pollUntilDone(
  operationUrl: string,
  key: string,
  maxAttempts = 20,
  intervalMs  = 1000
): Promise<Record<string, unknown> | null> {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, intervalMs))
    const res  = await fetch(operationUrl, {
      headers: { "Ocp-Apim-Subscription-Key": key },
    })
    const data = await res.json() as { status: string; analyzeResult?: unknown }
    console.log(`[OCR] Poll ${i + 1}/${maxAttempts}: ${data.status}`)
    if (data.status === "succeeded" || data.status === "failed") {
      return data as Record<string, unknown>
    }
  }
  return null
}
