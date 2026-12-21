"use client"

import * as React from "react"

interface ThemeProviderProps {
  children: React.ReactNode
  attribute?: string
  defaultTheme?: string
  enableSystem?: boolean
  storageKey?: string
}

const ThemeContext = React.createContext<{
  theme: string
  setTheme: (theme: string) => void
}>({
  theme: "light",
  setTheme: () => {},
})

export function ThemeProvider({
  children,
  attribute = "class",
  storageKey = "elite-fund-theme",
}: ThemeProviderProps) {
  const setTheme = React.useCallback((_theme: string) => {}, [])

  React.useEffect(() => {
    if (attribute === "class") {
      document.documentElement.classList.remove("dark")
      document.documentElement.style.colorScheme = "light"
    }
    window.localStorage.setItem(storageKey, "light")
  }, [attribute, storageKey])

  return (
    <ThemeContext.Provider value={{ theme: "light", setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = React.useContext(ThemeContext)
  if (!context) {
    return { theme: "light", setTheme: () => {} }
  }
  return context
}
