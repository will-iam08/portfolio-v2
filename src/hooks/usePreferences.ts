import { useEffect, useState } from 'react'
import type { Locale, Theme } from '../types/portfolio'

const themeKey = 'portfolio-v2-theme'
const localeKey = 'portfolio-v2-locale'

function readPreference(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function savePreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The page can still apply preferences when storage is disabled.
  }
}

export function usePreferences() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = readPreference(themeKey)
    if (saved === 'light' || saved === 'dark') return saved
    if (typeof window === 'undefined') return 'light'
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  const [locale, setLocale] = useState<Locale>(() => readPreference(localeKey) === 'zh' ? 'zh' : 'en')

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    const themeColor = document.querySelector('meta[name="theme-color"]')
    themeColor?.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim())
    savePreference(themeKey, theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    document.title = locale === 'zh' ? 'William Li · 计算机工程' : 'William Li · Computer Engineering'
    savePreference(localeKey, locale)
  }, [locale])

  function toggleTheme() {
    setTheme(current => current === 'dark' ? 'light' : 'dark')
  }

  function toggleLocale() {
    setLocale(current => current === 'en' ? 'zh' : 'en')
  }

  return { theme, toggleTheme, setTheme, locale, toggleLocale, setLocale }
}
