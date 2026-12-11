import { useCallback, useLayoutEffect, useState } from 'react'
import type { Theme } from '../types/portfolio'

const themeKey = 'portfolio-v2-theme'
const themeColors: Record<Theme, string> = { light: '#f4f1ea', dark: '#0e0e0d' }

export function usePreferences(): { theme: Theme; toggleTheme: () => void; setTheme: (t: Theme) => void } {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return window.localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.dataset.theme = theme
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme])
    try {
      window.localStorage.setItem(themeKey, theme)
    } catch {
      // The theme still applies when storage is disabled.
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(current => current === 'dark' ? 'light' : 'dark')
  }, [])

  return { theme, toggleTheme, setTheme }
}
