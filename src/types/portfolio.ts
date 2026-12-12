export type Theme = 'light' | 'dark'

export type SkillGroup = {
  label: string
  items: string[]
}

export type StatItem = {
  value: string
  label: string
}

export type ProjectLink = {
  kind: 'github' | 'live' | 'demo' | 'doc'
  label: string
  href: string
}

export type ProjectMedia = {
  videoMp4: string
  videoWebm?: string
  poster: string
  duration: string
  caption: string
}

export type Ownership = {
  label: string
  summary: string
  deliverables: string[]
}

export type Project = {
  id: string
  index: string
  category: string
  title: string
  shortTitle: string
  tagline: string
  summary: string
  myOwnership?: Ownership
  role: string
  period: string
  highlights: string[]
  stack: string[]
  metrics: StatItem[]
  links: ProjectLink[]
  media?: ProjectMedia
  featured?: boolean
}

export type ExperienceItem = {
  id: string
  category?: 'engineering' | 'leadership'
  organization: string
  role: string
  period: string
  location: string
  metric?: string
  summary: string
  myOwnership?: Ownership
  highlights: string[]
  stack: string[]
  links?: ProjectLink[]
}

export type Film = {
  id: string
  rank: '01' | '02' | '03' | '2026'
  badge: string
  isLifetimeTop3: boolean
  title: string
  year: number
  director: string
  runtime: string
  format?: string
  moodRgb?: string
  poster: string
  famousQuote?: {
    line: string
    speaker: string
  }
  pullQuote: string
  thoughts: string
  tags: string[]
}

export type HardwarePartId = 'all' | 'cover' | 'oled' | 'logic' | 'imu' | 'battery' | 'strap' | 'phone'

export type ExerciseId = 'curls' | 'press' | 'row'

export type ExercisePreset = {
  id: ExerciseId
  label: string
  shortLabel: string
  baseBpm: number
  targetZone: string
  cue: string
}

export type HardwareSpec = {
  id: Exclude<HardwarePartId, 'all'>
  label: string
  shortLabel: string
  spec: string
  detail: string
}

export type SoundCue = 'tick' | 'shutter' | 'rep' | 'toggleOn' | 'toggleOff'

export type ManifestoBeat = {
  id: string
  index: string
  kicker: string
  headline: string
  emphasis: string
  body: string
  stats?: StatItem[]
}

export type Profile = {
  name: string
  school: string
  program: string
  shortRole: string
  headline: string
  bio: string
  location: string
  githubUser: string
  githubUrl: string
  linkedinUrl: string
  email: string
  workEmail: string
  resumePdf: string
  skills: SkillGroup[]
  stats: StatItem[]
}

export type JourneyChapter = {
  id: string
  index: string
  period: string
  place: string
  institution: string
  headline: string
  story: string
  takeaway: string
  highlights: string[]
}

export type HobbyActivity = {
  id: string
  label: string
  teaser: string
  note: string
  story: string
  meta: string
}

export type ShowcaseBeat = {
  id: string
  index: string
  kicker: string
  title: string
  body: string
  telemetryLabel: string
  telemetryValue: string
  chips: string[]
}
