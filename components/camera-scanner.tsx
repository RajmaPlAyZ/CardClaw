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

// ── High-quality capture ──────────────────────────────────────────────────────
// Captures the frame, upscales if needed, applies sharpening via canvas filter,
// then encodes at maximum JPEG quality for best OCR results.
function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const srcW = video.videoWidth
    const srcH = video.videoHeight

    // Target minimum 1920px on the long edge for OCR accuracy
    const minPx = 1920
    const scale = Math.max(1, minPx / Math.max(srcW, srcH))
    const outW  = Math.round(srcW * scale)
    const outH  = Math.round(srcH * scale)

    const canvas = document.createElement("canvas")
    canvas.width  = outW
    canvas.height = outH

    const ctx = canvas.getContext("2d", { willReadFrequently: false })
    if (!ctx) { reject(new Error("Canvas context unavailable")); return }

    // Apply sharpening — helps with small text on business cards
    ctx.filter = "contrast(1.15) saturate(1.1)"
    ctx.drawImage(video, 0, 0, outW, outH)
    ctx.filter = "none"

    // Sharpen via convolution
    sharpenCanvas(ctx, outW, outH)

    // Maximum quality JPEG
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Failed to capture frame"))
    }, "image/jpeg", 0.98)
  })
}

// Simple unsharp-mask style sharpening using a convolution kernel
function sharpenCanvas(ctx: CanvasRenderingContext2D, w: number, h: number) {
  try {
    const imageData = ctx.getImageData(0, 0, w, h)
    const data      = imageData.data
    const copy      = new Uint8ClampedArray(data)
    // Sharpening kernel weights: centre=5, neighbours=-1
    const k = [0, -1, 0, -1, 5, -1, 0, -1, 0]

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        for (let c = 0; c < 3; c++) { // RGB only, skip alpha
          let sum = 0
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              const idx = ((y + ky) * w + (x + kx)) * 4 + c
              sum += copy[idx] * k[(ky + 1) * 3 + (kx + 1)]
            }
          }
          data[(y * w + x) * 4 + c] = Math.min(255, Math.max(0, sum))
        }
      }
    }
    ctx.putImageData(imageData, 0, 0)
  } catch {
    // Sharpening is best-effort — don't fail the capture if it errors
  }
}

// ── Component ─────────────────────────────────────────────────────────────────
export function CameraScanner({ onResult, onReset, scanDone }: CameraScannerProps) {
  const videoRef       = React.useRef<HTMLVideoElement>(null)
  const canvasRef      = React.useRef<HTMLCanvasElement>(null)  // frozen frame display
  const streamRef      = React.useRef<MediaStream | null>(null)
  const [state,        setState]      = React.useState<ScannerState>("idle")
  const [errorMsg,     setErrorMsg]   = React.useState("")
  const [facingMode,   setFacingMode] = React.useState<"environment" | "user">("environment")
  const [resolution,   setResolution] = React.useState<string>("")
  const [highRes,      setHighRes]    = React.useState(false)
  const [frozenFrame,  setFrozenFrame] = React.useState<string>("") // base64 data URL of captured frame

  async function startCamera(facing: "environment" | "user" = facingMode, useHighRes = highRes) {
    setState("requesting")
    setErrorMsg("")
    setResolution("")
    stopStream()

    // 1080p default — smooth on most phones
    // High-res mode: 4K ideal, falls back gracefully
    const targetW = useHighRes ? 3840 : 1920
    const targetH = useHighRes ? 2160 : 1080

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width:      { ideal: targetW, min: 640 },
          height:     { ideal: targetH, min: 480 },
          ...(true && {
            noiseSuppression: false,
            echoCancellation: false,
            autoGainControl:  false,
          } as object),
        },
        audio: false,
      }).catch(() =>
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      )

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        const settings = stream.getVideoTracks()[0].getSettings()
        const w = settings.width  ?? videoRef.current.videoWidth
        const h = settings.height ?? videoRef.current.videoHeight
        setResolution(`${w}×${h}`)
      }
      setState("live")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera access denied"
      setErrorMsg(
        msg.includes("NotAllowed") || msg.includes("Permission")
          ? "Camera permission denied. Allow access in browser settings."
          : msg.includes("NotFound") ? "No camera found on this device." : msg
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

  // ── Capture + OCR ─────────────────────────────────────────────────────────
  async function handleCapture() {
    if (!videoRef.current || state !== "live") return

    const video = videoRef.current
    const srcW  = video.videoWidth
    const srcH  = video.videoHeight

    // ── Step 1: Capture high-quality blob FIRST, stream still running ─────
    const blob = await new Promise<Blob>((resolve, reject) => {
      const minPx = 1920
      const scale = Math.max(1, minPx / Math.max(srcW, srcH))
      const outW  = Math.round(srcW * scale)
      const outH  = Math.round(srcH * scale)

      const offscreen = document.createElement("canvas")
      offscreen.width  = outW
      offscreen.height = outH
      const ctx = offscreen.getContext("2d")
      if (!ctx) { reject(new Error("Canvas unavailable")); return }

      // Draw from live video — stream is still active at this point
      ctx.filter = "contrast(1.15) saturate(1.1)"
      ctx.drawImage(video, 0, 0, outW, outH)
      ctx.filter = "none"
      sharpenCanvas(ctx, outW, outH)

      offscreen.toBlob((b) => {
        if (b) resolve(b)
        else reject(new Error("Failed to encode frame"))
      }, "image/jpeg", 0.98)
    })

    // ── Step 2: Paint frozen preview from the same video frame ────────────
    const displayCanvas = canvasRef.current
    if (displayCanvas) {
      displayCanvas.width  = srcW
      displayCanvas.height = srcH
      const dctx = displayCanvas.getContext("2d")
      if (dctx) {
        dctx.filter = "contrast(1.05) saturate(1.05)"
        dctx.drawImage(video, 0, 0)
        dctx.filter = "none"
      }
      setFrozenFrame(displayCanvas.toDataURL("image/jpeg", 0.5))
    }

    // ── Step 3: NOW stop the stream — phone is free to move ───────────────
    stopStream()
    setState("capturing")

    try {
      const sizeMB = (blob.size / 1024 / 1024).toFixed(2)
      console.log(`[Scanner] Sending ${sizeMB}MB at ${resolution}`)

      // ── Step 4: Send to Azure — scan animation plays over frozen frame ──
      setState("processing")

      const fd = new FormData()
      fd.append("image", blob, "card.jpg")

      const res = await fetch("/api/ocr", { method: "POST", body: fd })

      // Parse the response body regardless of status so we get the real error message
      const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` })) as OcrResult & { stub?: boolean; error?: string }

      if (!res.ok) {
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const result = body

      if (result.stub) {
        setState("error")
        setFrozenFrame("")
        setErrorMsg("Azure not configured")
        toast.error("Azure Document Intelligence not configured", {
          description: "Add AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and KEY to .env.local",
        })
        return
      }

      console.log("[Scanner] OCR result:", result)

      const filled = [
        result.name, result.company, result.designation,
        result.email, result.phone, result.website,
      ].filter(Boolean).length

      setState("done")
      onResult(result)
      toast.success(
        filled >= 3 ? `Card scanned — ${filled} fields extracted` : "Card scanned — review and fill missing fields",
        { description: [result.name, result.company].filter(Boolean).join(" · ") || undefined }
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Scan failed"
      setErrorMsg(msg)
      setState("error")
      setFrozenFrame("")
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
    // Restart stream immediately if camera is active
    if (state === "live") startCamera(facingMode, next)
  }

  function handleReset() {
    stopStream()
    setState("idle")
    setErrorMsg("")
    setResolution("")
    setFrozenFrame("")
    onReset()
  }

  const statusBadge = {
    idle:       { label: "Standby",    cls: "text-muted-foreground" },
    requesting: { label: "Connecting", cls: "text-amber-400 border-amber-500/40" },
    live:       { label: "Live",       cls: "text-green-400 border-green-500/40 bg-green-500/10" },
    capturing:  { label: "Capturing",  cls: "text-blue-400 border-blue-500/40" },
    processing: { label: "Processing", cls: "text-primary border-primary/40 bg-primary/10" },
    done:       { label: "Done",       cls: "text-green-400 border-green-500/40 bg-green-500/10" },
    error:      { label: "Error",      cls: "text-destructive border-destructive/40 bg-destructive/10" },
  }[state]

  const isActive = state === "live" || state === "capturing" || state === "processing"

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3 gap-2 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <span className={`size-2.5 rounded-full transition-colors ${isActive ? "bg-green-500 shadow-[0_0_6px_2px_rgba(74,222,128,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className={`size-2.5 rounded-full transition-colors ${state === "processing" ? "bg-amber-400 shadow-[0_0_6px_2px_rgba(251,191,36,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className="size-2.5 rounded-full bg-muted-foreground/30" />
        </div>
        <div className="flex items-center gap-1.5 flex-1 justify-center min-w-0 overflow-hidden">
          {resolution && state === "live" && (
            <span className={`text-[10px] font-mono shrink-0 ${highRes ? "text-amber-400/80" : "text-green-400/70"}`}>
              {resolution}
            </span>
          )}
          <span className="text-xs font-medium text-muted-foreground tracking-wide truncate">Azure OCR · Live Scan</span>
        </div>
        <Badge variant="outline" className={`text-[10px] px-2 shrink-0 ${statusBadge.cls}`}>
          {statusBadge.label}
        </Badge>
      </div>

      {/* Viewfinder */}
      <div className="relative mx-4 mt-4 rounded-lg overflow-hidden bg-black aspect-[1.58/1]">

        {/* Hidden canvas — used only to paint the frozen frame preview */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Live video feed — visible only when camera is streaming */}
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${state === "live" ? "opacity-100" : "opacity-0"}`}
          style={state === "live" ? { filter: "contrast(1.05) saturate(1.05)" } : undefined}
          playsInline muted autoPlay
        />

        {/* Frozen frame — shown after capture so phone can move freely */}
        {frozenFrame && state !== "live" && state !== "idle" && state !== "requesting" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={frozenFrame}
            alt="Captured frame"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: "contrast(1.05) saturate(1.05)" }}
          />
        )}

        {/* Guide overlay — card placement guides while live */}
        {state === "live" && (
          <div className="absolute inset-4 z-10 pointer-events-none">
            <div className="w-full h-full rounded border border-white/20 border-dashed" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-3 opacity-40">
              <div className="absolute inset-x-0 top-1/2 h-px bg-white" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white" />
            </div>
          </div>
        )}

        {/* Corner brackets — always visible */}
        {(["tl","tr","bl","br"] as const).map((c) => (
          <span key={c} className={`absolute size-6 z-20 transition-colors ${
            state === "live" ? "border-primary/80" : "border-primary/40"
          } ${
            c==="tl" ? "top-3 left-3 border-t-2 border-l-2 rounded-tl" :
            c==="tr" ? "top-3 right-3 border-t-2 border-r-2 rounded-tr" :
            c==="bl" ? "bottom-3 left-3 border-b-2 border-l-2 rounded-bl" :
                       "bottom-3 right-3 border-b-2 border-r-2 rounded-br"
          }`} />
        ))}

        {/* Scan sweep line over frozen frame during processing */}
        {state === "processing" && (
          <div className="absolute inset-x-0 top-0 h-0.5 z-20 bg-primary/90 animate-[scanline_1.4s_ease-in-out_infinite]" />
        )}

        {/* White flash on capture — quick feedback that shutter fired */}
        {state === "capturing" && (
          <div className="absolute inset-0 z-30 bg-white animate-[flashout_0.25s_ease-out_forwards]" />
        )}

        {/* Processing overlay — semi-transparent over frozen frame */}
        {state === "processing" && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 z-10">
            <ScanLine className="size-9 text-primary animate-pulse" />
            <span className="text-xs text-primary/90 font-mono tracking-wider">EXTRACTING FIELDS…</span>
            <span className="text-[10px] text-white/40 font-mono">You can lower your device</span>
          </div>
        )}

        {/* Done checkmark over frozen frame */}
        {state === "done" && frozenFrame && (
          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2 z-10">
            <CheckCircle2Icon className="size-12 text-green-400 drop-shadow-lg" />
            <span className="text-sm text-green-400/90 font-mono tracking-wider">FIELDS POPULATED</span>
          </div>
        )}

        {/* Idle / requesting / error — no frozen frame */}
        {!frozenFrame && (
          <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 z-10 transition-opacity ${state === "live" ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
            {state === "idle"       && <><Camera className="size-10 text-white/30" strokeWidth={1.25} /><span className="text-[11px] text-white/40 font-mono tracking-widest uppercase">No signal</span></>}
            {state === "requesting" && <><Loader2 className="size-8 text-white/60 animate-spin" /><span className="text-xs text-white/60 font-mono">Accessing camera…</span></>}
            {state === "done"       && <><CheckCircle2Icon className="size-10 text-green-400" /><span className="text-xs text-green-400/80 font-mono tracking-wider">FIELDS POPULATED</span></>}
            {state === "error"      && <><VideoOffIcon className="size-8 text-destructive/80" /><span className="text-xs text-destructive/80 font-mono text-center px-4 max-w-[200px]">{errorMsg || "Camera error"}</span></>}
          </div>
        )}

        {/* Error overlay over frozen frame (e.g. Azure failed) */}
        {state === "error" && frozenFrame && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 z-10">
            <VideoOffIcon className="size-8 text-destructive/80" />
            <span className="text-xs text-destructive/80 font-mono text-center px-4">{errorMsg || "Scan failed"}</span>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="flex flex-col gap-1 px-4 pt-4 text-center">
        <p className="text-sm font-medium">
          {state === "live"  ? "Hold card flat and steady — then tap Capture" :
           state === "done"  ? "Card scanned successfully" :
           state === "error" ? "Error — try again" : "Card Scanner"}
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {state === "live"
            ? "Good lighting and a flat surface give the best results"
            : "Azure AI Document Intelligence extracts fields automatically from any business card."}
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-2 p-4">
        {state === "idle" || state === "error" ? (
          <Button type="button" onClick={() => startCamera()} className="w-full gap-2">
            <Camera className="size-4" />{state === "error" ? "Try Again" : "Activate Camera"}
          </Button>
        ) : state === "live" ? (
          <Button type="button" onClick={handleCapture} className="w-full gap-2">
            <VideoIcon className="size-4" />Capture Card
          </Button>
        ) : state === "done" ? (
          <Button type="button" variant="outline" onClick={() => { stopStream(); setState("idle"); onReset() }} className="w-full gap-2">
            <Camera className="size-4" />Scan Another Card
          </Button>
        ) : (
          <Button type="button" disabled className="w-full gap-2">
            <Loader2 className="size-4 animate-spin" />
            {state === "requesting" ? "Starting camera…" : state === "capturing" ? "Capturing…" : "Processing with Azure AI…"}
          </Button>
        )}

        {(state === "live" || state === "error") && (
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button" variant="ghost" size="sm"
              onClick={switchCamera}
              className="flex-1 min-w-0 gap-1.5 text-xs text-muted-foreground"
            >
              <RefreshCwIcon className="size-3.5 shrink-0" />
              <span className="truncate">Flip Camera</span>
            </Button>
            {state === "live" && (
              <>
                <Button
                  type="button" variant="ghost" size="sm"
                  onClick={toggleHighRes}
                  className={`flex-1 min-w-0 gap-1.5 text-xs transition-colors ${highRes ? "text-amber-400 hover:text-amber-300" : "text-muted-foreground"}`}
                  title={highRes ? "Switch to 1080p" : "Switch to 4K"}
                >
                  <ZoomInIcon className="size-3.5 shrink-0" />
                  <span className="truncate">{highRes ? "4K on" : "1080p"}</span>
                </Button>
                <Button
                  type="button" variant="ghost" size="sm"
                  onClick={handleReset}
                  className="flex-1 min-w-0 gap-1.5 text-xs text-muted-foreground"
                >
                  <XIcon className="size-3.5 shrink-0" />
                  <span className="truncate">Cancel</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Footnote */}
      <div className="flex items-center justify-center gap-3 border-t px-4 py-2.5">
        {["Azure AI Vision", "Document Intelligence", "Live OCR"].map((t) => (
          <span key={t} className="text-[10px] text-muted-foreground/50">{t}</span>
        ))}
      </div>

      <style>{`
        @keyframes scanline  { 0%{top:0%;opacity:1} 50%{top:95%;opacity:1} 100%{top:0%;opacity:0} }
        @keyframes flashout  { 0%{opacity:0.8} 100%{opacity:0} }
      `}</style>
    </div>
  )
}
