export type Locale = 'en' | 'zh'
export type Theme = 'light' | 'dark'

export type LocalizedText = {
  en: string
  zh: string
}

export type DisplayText = string | LocalizedText

export type SkillGroup = {
  label: LocalizedText
  items: DisplayText[]
}

export type StatItem = {
  value: DisplayText
  label: LocalizedText
}

export type ProjectLink = {
  kind: 'github' | 'live' | 'demo' | 'doc'
  label: LocalizedText
  href: string
}

export type ProjectMedia = {
  videoMp4: string
  videoWebm?: string
  poster: string
  duration: string
  caption: LocalizedText
}

export type Project = {
  id: string
  index: string
  category: LocalizedText
  title: LocalizedText
  shortTitle: LocalizedText
  tagline: LocalizedText
  summary: LocalizedText
  role: LocalizedText
  period: LocalizedText
  highlights: LocalizedText[]
  stack: DisplayText[]
  metrics: StatItem[]
  links: ProjectLink[]
  media?: ProjectMedia
  featured?: boolean
}

export type Profile = {
  name: LocalizedText
  school: LocalizedText
  program: LocalizedText
  headline: LocalizedText
  bio: LocalizedText
  location: LocalizedText
  githubUser: string
  githubUrl: string
  linkedinUrl: string
  email: string
  workEmail: string
  resumePdf: string
  skills: SkillGroup[]
  stats: StatItem[]
}

export type HobbyActivity = {
  id: string
  label: LocalizedText
  note: LocalizedText
}

export type Hobbies = {
  label: LocalizedText
  movie: {
    title: string
    year: number
    note: LocalizedText
  }
  activities: HobbyActivity[]
}

export type ShowcaseBeat = {
  id: string
  index: string
  kicker: LocalizedText
  title: LocalizedText
  body: LocalizedText
  telemetryLabel: LocalizedText
  telemetryValue: DisplayText
  chips: DisplayText[]
}
