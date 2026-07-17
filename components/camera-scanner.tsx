"use client"

import * as React from "react"
import {
  Camera, ScanLine, Loader2, CheckCircle2Icon,
  VideoIcon, VideoOffIcon, RefreshCwIcon, XIcon, ZoomInIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge }  from "@/components/ui/badge"
import { toast }  from "sonner"

// ── Types ─────────────────────────────────────────────────────────────────────
export interface OcrResult {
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

type ScannerState = "idle" | "requesting" | "live" | "capturing" | "processing" | "done" | "error"

interface CameraScannerProps {
  onResult: (result: OcrResult) => void
  onReset:  () => void
  scanDone: boolean
}

// ── Capture: grab frame instantly, no waiting ─────────────────────────────────
// We capture synchronously from the video element, then process async.
// User can move the phone the instant this returns.
function captureFrame(video: HTMLVideoElement, highRes: boolean): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const srcW = video.videoWidth
    const srcH = video.videoHeight

    // In high-res mode respect full native resolution — no artificial upscaling.
    // In standard mode cap at 1920×1080 equivalent.
    let outW = srcW
    let outH = srcH
    if (!highRes) {
      const maxPx = 1920
      if (Math.max(srcW, srcH) > maxPx) {
        const s = maxPx / Math.max(srcW, srcH)
        outW = Math.round(srcW * s)
        outH = Math.round(srcH * s)
      }
    }

    const canvas = document.createElement("canvas")
    canvas.width  = outW
    canvas.height = outH
    const ctx = canvas.getContext("2d")
    if (!ctx) { reject(new Error("Canvas unavailable")); return }

    // Draw the frame RIGHT NOW — synchronous, no delay
    ctx.drawImage(video, 0, 0, outW, outH)

    // Light contrast boost to help OCR on faded text
    ctx.globalCompositeOperation = "multiply"
    ctx.fillStyle = "rgba(0,0,0,0.04)"
    ctx.fillRect(0, 0, outW, outH)
    ctx.globalCompositeOperation = "source-over"

    // Apply sharpening (best-effort)
    try {
      const id   = ctx.getImageData(0, 0, outW, outH)
      const d    = id.data
      const copy = new Uint8ClampedArray(d)
      const k    = [0, -1, 0, -1, 5, -1, 0, -1, 0]
      for (let y = 1; y < outH - 1; y++) {
        for (let x = 1; x < outW - 1; x++) {
          for (let c = 0; c < 3; c++) {
            let s = 0
            for (let ky = -1; ky <= 1; ky++)
              for (let kx = -1; kx <= 1; kx++)
                s += copy[((y + ky) * outW + (x + kx)) * 4 + c] * k[(ky + 1) * 3 + (kx + 1)]
            d[(y * outW + x) * 4 + c] = Math.min(255, Math.max(0, s))
          }
        }
      }
      ctx.putImageData(id, 0, 0)
    } catch { /* non-fatal */ }

    // High quality encode — 0.98 for high-res, 0.95 for standard
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Blob encode failed")),
      "image/jpeg",
      highRes ? 0.98 : 0.95
    )
  })
}

// ── Component ─────────────────────────────────────────────────────────────────
export function CameraScanner({ onResult, onReset, scanDone }: CameraScannerProps) {
  const videoRef  = React.useRef<HTMLVideoElement>(null)
  const streamRef = React.useRef<MediaStream | null>(null)

  const [state,      setState]      = React.useState<ScannerState>("idle")
  const [errorMsg,   setErrorMsg]   = React.useState("")
  const [facingMode, setFacingMode] = React.useState<"environment" | "user">("environment")
  const [resolution, setResolution] = React.useState("")
  const [highRes,    setHighRes]    = React.useState(false)
  // Countdown after capture so user knows they can move the phone
  const [countdown,  setCountdown]  = React.useState(0)

  // ── Camera start ────────────────────────────────────────────────────────────
  async function startCamera(facing = facingMode, useHighRes = highRes) {
    setState("requesting")
    setErrorMsg("")
    setResolution("")
    stopStream()

    const w = useHighRes ? 3840 : 1920
    const h = useHighRes ? 2160 : 1080

    try {
      const stream = await navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width:      { ideal: w, min: 640 },
            height:     { ideal: h, min: 480 },
            ...(({
              noiseSuppression: false,
              echoCancellation: false,
              autoGainControl:  false,
            }) as object),
          },
          audio: false,
        })
        .catch(() =>
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          })
        )

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        const s = stream.getVideoTracks()[0].getSettings()
        setResolution(`${s.width ?? videoRef.current.videoWidth}×${s.height ?? videoRef.current.videoHeight}`)
      }
      setState("live")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera error"
      setErrorMsg(
        msg.includes("NotAllowed") || msg.includes("Permission")
          ? "Camera permission denied. Allow in browser settings."
          : msg.includes("NotFound") ? "No camera found." : msg
      )
      setState("error")
    }
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  React.useEffect(() => () => stopStream(), [])

  // ── Capture + OCR ───────────────────────────────────────────────────────────
  async function handleCapture() {
    if (!videoRef.current || state !== "live") return

    // --- STEP 1: Grab the frame INSTANTLY (synchronous draw to canvas) ---
    // User can move the phone after this point — we already have the image.
    setState("capturing")

    let blob: Blob
    try {
      blob = await captureFrame(videoRef.current, highRes)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Capture failed"
      setErrorMsg(msg)
      setState("error")
      toast.error(msg)
      return
    }

    // --- STEP 2: Stop camera stream — phone is free ---
    stopStream()
    setState("processing")

    // Show 3s countdown so user knows they can move
    setCountdown(3)
    const timer = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) { clearInterval(timer); return 0 }
        return c - 1
      })
    }, 1000)

    // --- STEP 3: Send to Azure in background ---
    try {
      const fd = new FormData()
      fd.append("image", blob, "card.jpg")
      console.log(`[Scanner] Sending ${(blob.size / 1024).toFixed(0)}KB @ ${resolution} (highRes=${highRes})`)

      const res = await fetch("/api/ocr", { method: "POST", body: fd })

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const result = await res.json() as OcrResult & { stub?: boolean; error?: string }

      if (result.stub) {
        setState("error")
        setErrorMsg("Azure not configured")
        toast.error("Azure not configured", {
          description: "Add AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and KEY to .env.local",
        })
        return
      }

      console.log("[Scanner] Result:", result)

      const filled = [result.name, result.company, result.designation, result.email, result.phone, result.website].filter(Boolean).length
      setState("done")
      onResult(result)
      toast.success(
        filled >= 3 ? `${filled} fields extracted` : "Scan complete — review fields",
        { description: [result.name, result.company].filter(Boolean).join(" · ") || undefined }
      )
    } catch (err: unknown) {
      clearInterval(timer)
      setCountdown(0)
      const msg = err instanceof Error ? err.message : "Scan failed"
      setErrorMsg(msg)
      setState("error")
      toast.error(`Scan failed: ${msg}`)
    }
  }

  function switchCamera() {
    const next = facingMode === "environment" ? "user" : "environment"
    setFacingMode(next)
    if (state === "live") startCamera(next, highRes)
  }

  function toggleHighRes() {
    const next = !highRes
    setHighRes(next)
    if (state === "live") startCamera(facingMode, next)
  }

  function handleReset() {
    stopStream()
    setState("idle")
    setErrorMsg("")
    setResolution("")
    setCountdown(0)
    onReset()
  }

  const isActive = state === "live" || state === "capturing" || state === "processing"

  const statusLabel = {
    idle:       "Standby",
    requesting: "Connecting",
    live:       "Live",
    capturing:  "Captured ✓",
    processing: "Processing",
    done:       "Done",
    error:      "Error",
  }[state]

  const statusCls = {
    idle:       "text-muted-foreground",
    requesting: "text-amber-400 border-amber-500/40",
    live:       "text-green-400 border-green-500/40 bg-green-500/10",
    capturing:  "text-green-400 border-green-500/40 bg-green-500/10",
    processing: "text-primary border-primary/40 bg-primary/10",
    done:       "text-green-400 border-green-500/40 bg-green-500/10",
    error:      "text-destructive border-destructive/40 bg-destructive/10",
  }[state]

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b px-3 py-2.5 gap-2 min-w-0">
        {/* Traffic lights */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`size-2.5 rounded-full transition-colors ${isActive ? "bg-green-500 shadow-[0_0_5px_2px_rgba(74,222,128,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className={`size-2.5 rounded-full transition-colors ${state === "processing" ? "bg-amber-400 shadow-[0_0_5px_2px_rgba(251,191,36,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className="size-2.5 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Centre — resolution + label */}
        <div className="flex items-center gap-1.5 flex-1 justify-center min-w-0 overflow-hidden">
          {resolution && (
            <span className={`text-[10px] font-mono shrink-0 ${highRes ? "text-amber-400/80" : "text-green-400/70"}`}>
              {resolution}
            </span>
          )}
          <span className="text-xs font-medium text-muted-foreground tracking-wide truncate">Azure OCR · Live Scan</span>
        </div>

        <Badge variant="outline" className={`text-[10px] px-2 shrink-0 ${statusCls}`}>
          {statusLabel}
        </Badge>
      </div>

      {/* ── Viewfinder ─────────────────────────────────────────────────────── */}
      <div className="relative mx-3 mt-3 rounded-lg overflow-hidden bg-black aspect-[1.58/1]">
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${state === "live" ? "opacity-100" : "opacity-0"}`}
          style={state === "live" ? { filter: "contrast(1.04)" } : undefined}
          playsInline muted autoPlay
        />

        {/* Guide frame */}
        {state === "live" && (
          <div className="absolute inset-4 z-10 pointer-events-none rounded border border-white/15 border-dashed">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-3 opacity-30 pointer-events-none">
              <div className="absolute inset-x-0 top-1/2 h-px bg-white" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white" />
            </div>
          </div>
        )}

        {/* Corner brackets */}
        {(["tl","tr","bl","br"] as const).map((c) => (
          <span key={c} className={`absolute size-5 z-20 transition-colors ${
            state === "live" ? "border-primary/90" : "border-primary/30"
          } ${
            c==="tl" ? "top-2.5 left-2.5 border-t-2 border-l-2 rounded-tl" :
            c==="tr" ? "top-2.5 right-2.5 border-t-2 border-r-2 rounded-tr" :
            c==="bl" ? "bottom-2.5 left-2.5 border-b-2 border-l-2 rounded-bl" :
                       "bottom-2.5 right-2.5 border-b-2 border-r-2 rounded-br"
          }`} />
        ))}

        {/* Scan line */}
        {state === "processing" && (
          <div className="absolute inset-x-0 top-0 h-0.5 z-20 bg-primary/90 animate-[scanline_1.4s_ease-in-out_infinite]" />
        )}

        {/* Overlays */}
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10">
            {state === "idle"       && <><Camera className="size-9 text-white/25" strokeWidth={1.25} /><span className="text-[10px] text-white/35 font-mono tracking-widest uppercase">No signal</span></>}
            {state === "requesting" && <><Loader2 className="size-7 text-white/60 animate-spin" /><span className="text-xs text-white/60 font-mono">Starting…</span></>}
            {state === "done"       && <><CheckCircle2Icon className="size-9 text-green-400" /><span className="text-xs text-green-400/80 font-mono tracking-wider">DONE</span></>}
            {state === "error"      && <><VideoOffIcon className="size-7 text-destructive/80" /><span className="text-xs text-destructive/80 font-mono text-center px-4 max-w-[180px]">{errorMsg}</span></>}
          </div>
        )}

        {/* Processing overlay — shown on top of (now stopped) video */}
        {state === "processing" && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 z-10">
            <ScanLine className="size-8 text-primary animate-pulse" />
            <span className="text-xs text-primary/90 font-mono tracking-wider">EXTRACTING…</span>
            {/* Countdown — reassures user they can move */}
            {countdown > 0 && (
              <span className="text-[10px] text-white/50 font-mono mt-1">
                You can move the phone — processing in background
              </span>
            )}
          </div>
        )}

        {/* Capture flash */}
        {state === "capturing" && <div className="absolute inset-0 bg-white/30 z-10" />}
      </div>

      {/* ── Instructions ───────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-0.5 px-3 pt-3 text-center">
        <p className="text-sm font-medium">
          {state === "live"       ? "Hold card flat — tap Capture, then move freely" :
           state === "processing" ? "Frame captured — processing with Azure AI…" :
           state === "done"       ? "Scan complete" :
           state === "error"      ? "Try again" : "Card Scanner"}
        </p>
        <p className="text-xs text-muted-foreground">
          {state === "live"
            ? "Image is saved the instant you tap — no need to hold still after"
            : state === "processing"
            ? "This takes ~5–10s. Fields will auto-fill when done."
            : "Azure AI extracts name, company, email, phone and address automatically."}
        </p>
      </div>

      {/* ── Controls ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 p-3">
        {/* Primary button */}
        {state === "idle" || state === "error" ? (
          <Button type="button" onClick={() => startCamera()} className="w-full gap-2">
            <Camera className="size-4" />{state === "error" ? "Try Again" : "Activate Camera"}
          </Button>
        ) : state === "live" ? (
          <Button type="button" onClick={handleCapture} className="w-full gap-2 text-base font-semibold h-11">
            <VideoIcon className="size-4" />Capture Card
          </Button>
        ) : state === "done" ? (
          <Button type="button" variant="outline" onClick={() => { setState("idle"); onReset() }} className="w-full gap-2">
            <Camera className="size-4" />Scan Another
          </Button>
        ) : (
          <Button type="button" disabled className="w-full gap-2">
            <Loader2 className="size-4 animate-spin" />
            {state === "requesting" ? "Starting…" : state === "capturing" ? "Saving frame…" : "Sending to Azure…"}
          </Button>
        )}

        {/* Secondary controls — stack on narrow screens */}
        {state === "live" && (
          <div className="grid grid-cols-3 gap-1.5">
            <Button type="button" variant="ghost" size="sm" onClick={switchCamera} className="gap-1 text-xs text-muted-foreground px-1">
              <RefreshCwIcon className="size-3.5 shrink-0" />
              <span className="truncate">Flip</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleHighRes}
              className={`gap-1 text-xs px-1 transition-colors ${highRes ? "text-amber-400 hover:text-amber-300" : "text-muted-foreground"}`}
              title={highRes ? "Using 4K — tap for 1080p" : "Using 1080p — tap for 4K"}
            >
              <ZoomInIcon className="size-3.5 shrink-0" />
              <span className="truncate">{highRes ? "4K" : "1080p"}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="gap-1 text-xs text-muted-foreground px-1">
              <XIcon className="size-3.5 shrink-0" />
              <span className="truncate">Cancel</span>
            </Button>
          </div>
        )}

        {state === "error" && (
          <div className="grid grid-cols-2 gap-1.5">
            <Button type="button" variant="ghost" size="sm" onClick={switchCamera} className="gap-1 text-xs text-muted-foreground">
              <RefreshCwIcon className="size-3.5" />Flip
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="gap-1 text-xs text-muted-foreground">
              <XIcon className="size-3.5" />Cancel
            </Button>
          </div>
        )}
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-3 border-t px-3 py-2">
        {["Azure AI Vision", "Document Intelligence", "Live OCR"].map((t) => (
          <span key={t} className="text-[10px] text-muted-foreground/40">{t}</span>
        ))}
      </div>

      <style>{`@keyframes scanline{0%{top:0%;opacity:1}50%{top:95%;opacity:1}100%{top:0%;opacity:0}}`}</style>
    </div>
  )
}
