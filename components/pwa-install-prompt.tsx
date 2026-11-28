"use client"

import { useEffect, useState } from "react"
import { Download, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [open, setOpen] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop")
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as BeforeInstallPromptEvent)
    }
    const handleAppInstalled = () => {
      setInstallEvent(null)
      setInstalled(true)
      setOpen(false)
    }
    const handleOpenInstall = () => {
      const agent = navigator.userAgent
      setPlatform(/iPad|iPhone|iPod/i.test(agent) ? "ios" : /Android/i.test(agent) ? "android" : "desktop")
      setInstalled(window.matchMedia("(display-mode: standalone)").matches)
      setOpen(true)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)
    window.addEventListener("elitefund:open-install", handleOpenInstall)
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
      window.removeEventListener("elitefund:open-install", handleOpenInstall)
    }
  }, [])

  const install = async () => {
    if (!installEvent) return
    setInstalling(true)
    try {
      await installEvent.prompt()
      const choice = await installEvent.userChoice
      if (choice.outcome === "accepted") {
        setInstallEvent(null)
        setOpen(false)
      }
    } finally {
      setInstalling(false)
    }
  }

  const instructions = platform === "ios"
    ? "In Safari, tap Share, then choose Add to Home Screen. If you do not see it, open this page in Safari first."
    : platform === "android"
      ? "In Chrome, open the browser menu (⋮) and choose Install app or Add to Home screen."
      : "Open your browser menu and choose Install Elite Fund or Create shortcut, if available."

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Smartphone aria-hidden="true" /></div>
          <DialogTitle>{installed ? "EliteFund is already installed" : "Keep EliteFund close"}</DialogTitle>
          <DialogDescription>
            {installed ? "Open EliteFund from your home screen or app launcher." : "Add your trading workspace to your device for quick access. This installs the web app, not an APK."}
          </DialogDescription>
        </DialogHeader>
        {!installed && !installEvent && <p className="text-sm leading-6 text-foreground">{instructions}</p>}
        {!installed && installEvent && (
          <DialogFooter>
            <Button type="button" className="w-full" onClick={install} disabled={installing}>
              <Download data-icon="inline-start" aria-hidden="true" />{installing ? "Opening install prompt…" : "Install EliteFund"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
