"use client"

import * as React from "react"
import {
  Camera, ScanLine, Loader2, CheckCircle2Icon,
  VideoIcon, VideoOffIcon, RefreshCwIcon, XIcon,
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

// ── Canvas capture helper ─────────────────────────────────────────────────────
function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas")
    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) { reject(new Error("Canvas context unavailable")); return }
    ctx.drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Failed to capture frame"))
    }, "image/jpeg", 0.92)
  })
}

// ── Component ─────────────────────────────────────────────────────────────────
export function CameraScanner({ onResult, onReset, scanDone }: CameraScannerProps) {
  const videoRef   = React.useRef<HTMLVideoElement>(null)
  const streamRef  = React.useRef<MediaStream | null>(null)
  const [state, setState]           = React.useState<ScannerState>("idle")
  const [errorMsg, setErrorMsg]     = React.useState("")
  const [facingMode, setFacingMode] = React.useState<"environment" | "user">("environment")

  // ── Camera lifecycle ────────────────────────────────────────────────────────
  async function startCamera(facing: "environment" | "user" = facingMode) {
    setState("requesting")
    setErrorMsg("")
    try {
      // Stop any existing stream first
      stopStream()

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width:  { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setState("live")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera access denied"
      if (msg.includes("NotAllowedError") || msg.includes("Permission")) {
        setErrorMsg("Camera permission denied. Please allow camera access in your browser settings.")
      } else if (msg.includes("NotFoundError")) {
        setErrorMsg("No camera found on this device.")
      } else {
        setErrorMsg(msg)
      }
      setState("error")
    }
  }

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  // Clean up on unmount
  React.useEffect(() => () => stopStream(), [])

  // ── Capture + OCR ───────────────────────────────────────────────────────────
  async function handleCapture() {
    if (!videoRef.current || state !== "live") return
    setState("capturing")

    try {
      const blob = await captureFrame(videoRef.current)
      setState("processing")

      const formData = new FormData()
      formData.append("image", blob, "card.jpg")

      const res = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      })

      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: "OCR request failed" }))
        throw new Error(error ?? "OCR request failed")
      }

      const result = await res.json() as OcrResult & { stub?: boolean; error?: string }

      // Azure not configured — show clear message but don't crash
      if (result.stub) {
        setState("error")
        setErrorMsg("Azure not configured — add your endpoint and key to .env.local")
        toast.error("Azure Document Intelligence not configured", {
          description: "Add AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and KEY to .env.local",
        })
        return
      }

      setState("done")
      stopStream()
      onResult(result)
      toast.success("Card scanned — fields auto-populated. Review and save.")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Scan failed"
      setErrorMsg(msg)
      setState("error")
      toast.error(`Scan failed: ${msg}`)
    }
  }

  // ── Switch camera (front/back) ──────────────────────────────────────────────
  function switchCamera() {
    const next = facingMode === "environment" ? "user" : "environment"
    setFacingMode(next)
    if (state === "live") startCamera(next)
  }

  // ── Reset ───────────────────────────────────────────────────────────────────
  function handleReset() {
    stopStream()
    setState("idle")
    setErrorMsg("")
    onReset()
  }

  // ── Render ──────────────────────────────────────────────────────────────────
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

      {/* ── Header strip ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          {/* Traffic lights */}
          <span className={`size-2.5 rounded-full transition-colors ${isActive ? "bg-green-500 shadow-[0_0_6px_2px_rgba(74,222,128,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className={`size-2.5 rounded-full transition-colors ${state === "processing" ? "bg-amber-400 shadow-[0_0_6px_2px_rgba(251,191,36,0.4)]" : "bg-muted-foreground/30"}`} />
          <span className="size-2.5 rounded-full bg-muted-foreground/30" />
        </div>
        <span className="text-xs font-medium text-muted-foreground tracking-wide">Azure OCR · Live Scan</span>
        <Badge variant="outline" className={`text-[10px] px-2 ${statusBadge.cls}`}>
          {statusBadge.label}
        </Badge>
      </div>

      {/* ── Viewfinder ───────────────────────────────────────────────────── */}
      <div className="relative mx-4 mt-4 rounded-lg overflow-hidden bg-black aspect-[1.58/1]">

        {/* Live video feed */}
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${isActive ? "opacity-100" : "opacity-0"}`}
          playsInline
          muted
          autoPlay
        />

        {/* Corner brackets — always on top */}
        {(["tl","tr","bl","br"] as const).map((c) => (
          <span key={c} className={`absolute size-6 z-20 border-primary/80 transition-colors ${
            state === "live" ? "border-primary/80" : "border-primary/30"
          } ${
            c==="tl"?"top-3 left-3 border-t-2 border-l-2 rounded-tl":
            c==="tr"?"top-3 right-3 border-t-2 border-r-2 rounded-tr":
            c==="bl"?"bottom-3 left-3 border-b-2 border-l-2 rounded-bl":
                     "bottom-3 right-3 border-b-2 border-r-2 rounded-br"
          }`} />
        ))}

        {/* Scan sweep line — only during processing */}
        {state === "processing" && (
          <div className="absolute inset-x-0 top-0 h-0.5 z-20 bg-primary/90 animate-[scanline_1.4s_ease-in-out_infinite]" />
        )}

        {/* Centre overlay — shown when camera is not live */}
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10">
            {state === "idle" && (
              <>
                <Camera className="size-10 text-white/30" strokeWidth={1.25} />
                <span className="text-[11px] text-white/40 font-mono tracking-widest uppercase">No signal</span>
              </>
            )}
            {state === "requesting" && (
              <>
                <Loader2 className="size-8 text-white/60 animate-spin" />
                <span className="text-xs text-white/60 font-mono tracking-wide">Accessing camera…</span>
              </>
            )}
            {state === "done" && (
              <>
                <CheckCircle2Icon className="size-10 text-green-400" />
                <span className="text-xs text-green-400/80 font-mono tracking-wider">FIELDS POPULATED</span>
              </>
            )}
            {state === "error" && (
              <>
                <VideoOffIcon className="size-8 text-destructive/80" />
                <span className="text-xs text-destructive/80 font-mono tracking-wide text-center px-4 max-w-[200px]">
                  {errorMsg || "Camera error"}
                </span>
              </>
            )}
          </div>
        )}

        {/* Processing overlay on top of live feed */}
        {state === "processing" && (
          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2 z-10">
            <ScanLine className="size-9 text-primary animate-pulse" />
            <span className="text-xs text-primary/90 font-mono tracking-wider">EXTRACTING FIELDS…</span>
          </div>
        )}

        {/* Capturing flash */}
        {state === "capturing" && (
          <div className="absolute inset-0 bg-white/20 z-10 animate-pulse" />
        )}
      </div>

      {/* ── Instructions ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1 px-4 pt-4 text-center">
        <p className="text-sm font-medium">
          {state === "live"   ? "Hold card steady, then tap Capture" :
           state === "done"   ? "Card scanned successfully" :
           state === "error"  ? "Camera error — try again" :
                                "Card Scanner"}
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {state === "live"
            ? "Keep the card flat and well-lit within the frame"
            : "Point the camera at any visiting card. Azure AI Document Intelligence extracts all fields automatically."}
        </p>
      </div>

      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 p-4">
        {/* Main action button */}
        {state === "idle" || state === "error" ? (
          <Button type="button" onClick={() => startCamera()} className="w-full gap-2">
            <Camera className="size-4" />
            {state === "error" ? "Try Again" : "Activate Camera"}
          </Button>
        ) : state === "live" ? (
          <Button type="button" onClick={handleCapture} className="w-full gap-2">
            <VideoIcon className="size-4" />
            Capture Card
          </Button>
        ) : state === "done" ? (
          <Button type="button" variant="outline" onClick={() => { stopStream(); setState("idle"); onReset() }} className="w-full gap-2">
            <Camera className="size-4" />
            Scan Another Card
          </Button>
        ) : (
          <Button type="button" disabled className="w-full gap-2">
            <Loader2 className="size-4 animate-spin" />
            {state === "requesting" ? "Starting camera…" : state === "capturing" ? "Capturing…" : "Processing…"}
          </Button>
        )}

        {/* Secondary controls row */}
        {(state === "live" || state === "error") && (
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={switchCamera} className="flex-1 gap-1.5 text-xs text-muted-foreground">
              <RefreshCwIcon className="size-3.5" />
              Flip Camera
            </Button>
            {state === "live" && (
              <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="flex-1 gap-1.5 text-xs text-muted-foreground">
                <XIcon className="size-3.5" />
                Cancel
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ── Tech footnote ────────────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-3 border-t px-4 py-2.5">
        {["Azure AI Vision","Document Intelligence","Live OCR"].map((t) => (
          <span key={t} className="text-[10px] text-muted-foreground/50">{t}</span>
        ))}
      </div>

      <style>{`@keyframes scanline{0%{top:0%;opacity:1}50%{top:95%;opacity:1}100%{top:0%;opacity:0}}`}</style>
    </div>
  )
}
