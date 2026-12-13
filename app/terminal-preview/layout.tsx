import type { ReactNode } from "react"
import { createSiteMetadata } from "@/lib/site-seo"

export const metadata = createSiteMetadata({
  title: "Trading Workspace Preview",
  description: "An interactive terminal preview with a sample demo balance. It is not a funded account or account statement.",
  noIndex: true,
})

export default function TerminalPreviewLayout({ children }: { children: ReactNode }) {
  return children
}
