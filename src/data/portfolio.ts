import type { DisplayText, Hobbies, Locale, LocalizedText, Profile, Project, ShowcaseBeat } from '../types/portfolio'

export function t(text: DisplayText, locale: Locale): string {
  return typeof text === 'string' ? text : text[locale]
}

export const profile: Profile = {
  name: {
    en: 'William Li',
    zh: 'William Li',
  },
  school: {
    en: 'University of Waterloo',
    zh: '滑铁卢大学',
  },
  program: {
    en: 'Bachelor of Applied Science in Computer Engineering, Co-op (Sep 2026 – Apr 2031 expected)',
    zh: '计算机工程应用科学学士（合作教育项目，2026 年 9 月入学，预计 2031 年 4 月毕业）',
  },
  headline: {
    en: 'Computer Engineering (Co-op) · Seeking a Winter 2027 SWE, Firmware or Hardware Co-op',
    zh: '计算机工程（合作教育项目）· 寻找 2027 年冬季软件、固件或硬件实习',
  },
  bio: {
    en: "Computer Engineering Co-op student at the University of Waterloo (President's Scholarship of Distinction 2026; AP Scholar with Distinction 2026; key member of a team that placed 3rd of 300+ at Raider Nationals 2023). I build end-to-end systems—from ESP32 wearable firmware and e-bike VESC/OLED bring-up to offline PWAs, Supabase/PostgreSQL sync, and dependency-free Java REST APIs.",
    zh: '滑铁卢大学计算机工程（Co-op）在读，获 2026 年滑铁卢大学校长荣誉奖学金与 AP 杰出学者奖，并作为核心队员随队在 Raider Nationals 2023 全国赛 300+ 支队伍中获得第 3 名。专注端到端软硬件工程：涵盖 ESP32 穿戴固件、电助力车 VESC/OLED 联调、离线优先 PWA、Supabase/PostgreSQL 云同步与零依赖 Java REST API。',
  },
  location: {
    en: 'Waterloo, Ontario, Canada',
    zh: '加拿大安大略省滑铁卢',
  },
  githubUser: 'will-iam08',
  githubUrl: 'https://github.com/will-iam08',
  linkedinUrl: 'https://www.linkedin.com/in/williamli316',
  email: 'w624li@uwaterloo.ca',
  workEmail: 'will1work8@gmail.com',
  resumePdf: `${import.meta.env.BASE_URL}resume/William_Li_Resume.pdf`,
  skills: [
    {
      label: { en: 'Languages', zh: '编程语言' },
      items: ['Java', 'JavaScript', 'C++', 'Python'],
    },
    {
      label: { en: 'Frameworks and Tools', zh: '框架与工具' },
      items: ['React', 'Node.js', 'Express', 'PWAs', 'REST APIs', 'Git', 'GitHub Actions', 'Playwright'],
    },
    {
      label: { en: 'Databases', zh: '数据库' },
      items: ['PostgreSQL', 'Supabase', 'SQLite'],
    },
    {
      label: { en: 'Hardware and Design', zh: '硬件与设计' },
      items: ['ESP32', 'ESP8266', 'Arduino', 'MPU6050', 'I²C', { en: 'Soldering', zh: '焊接' }, 'Fusion 360', 'AutoCAD', 'Adobe Illustrator'],
    },
  ],
  stats: [
    {
      value: '320+ / 120+',
      label: { en: 'Unit & Playwright E2E Tests', zh: '单元与 Playwright E2E 测试' },
    },
    {
      value: { en: '10-Member', zh: '10 人' },
      label: { en: 'Firmware Subteam Lead', zh: '固件子团队负责人' },
    },
    {
      value: '90–100%',
      label: { en: 'Wearable Rep Detection', zh: '穿戴设备动作识别率' },
    },
    {
      value: '400+',
      label: { en: 'Math Competition Participants', zh: '组织数学竞赛参赛人数' },
    },
    {
      value: { en: '3rd / 300+', zh: '第 3 / 300+' },
      label: { en: 'Raider Nationals 2023 · Key Team Member', zh: 'Raider Nationals 2023 全国赛 · 核心队员' },
    },
  ],
}

export const projects: Project[] = [
  {
    id: 'internship-notebook',
    index: '01',
    featured: true,
    category: { en: 'Full-Stack Software', zh: '全栈软件' },
    shortTitle: {
      en: 'Intern Notes',
      zh: '实习手账',
    },
    title: {
      en: 'My Internship Notebook — Offline PWA & Java REST API',
      zh: 'My Internship Notebook — 离线 PWA 与 Java API',
    },
    tagline: {
      en: 'Offline-capable PWA (6 registered users, 150-listing daily feed), Supabase/PostgreSQL RLS sync, and zero-dep Java REST API.',
      zh: '离线优先 PWA（6 位注册用户、每日 150 条岗位）、Supabase/PostgreSQL RLS 云同步与零依赖 Java REST API。',
    },
    summary: {
      en: 'Deployed offline-capable JavaScript PWA (internshipnotebook.app) used by 6 registered users to track applications, deadlines, and interviews. Pairs opt-in Supabase/PostgreSQL RLS cloud sync with a dependency-free local Java REST API and automated CI gates.',
      zh: '已上线的离线优先 JavaScript 实习手账 PWA（internshipnotebook.app），现有 6 位注册用户管理投递、截止日期与面试。支持 Supabase/PostgreSQL 行级安全云同步与零依赖 Java 本地 REST API。',
    },
    role: {
      en: 'Creator & Sole Full-Stack Engineer',
      zh: '独立作者与全栈工程师',
    },
    period: {
      en: 'Sep 2026 – Present',
      zh: '2026 年 9 月 – 至今',
    },
    stack: ['Java', 'JavaScript', 'Supabase', 'PostgreSQL', 'PWA', 'Playwright', 'GitHub Actions', { en: 'MV3 Extension', zh: 'MV3 扩展' }],
    highlights: [
      {
        en: 'Shipped a zero-runtime-dependency offline PWA used by 6 registered users, with Kanban tracking and an automated daily feed of up to 150 listings.',
        zh: '上线零前端运行时依赖的离线 PWA（6 位注册用户），提供看板追踪与每日最多 150 条实习岗位流。',
      },
      {
        en: 'Built Supabase (PostgREST) sign-in and cloud sync with PostgreSQL row-level security and a database trigger that rejects stale saves.',
        zh: '基于 Supabase（PostgREST）与 PostgreSQL RLS 实现隔离云同步，并通过数据库触发器拒绝过期覆写。',
      },
      {
        en: 'Developed a dependency-free Java REST API for local storage without a cloud account, plus a Chrome/Edge/Firefox MV3 job clipper.',
        zh: '开发零依赖 Java REST API 支持纯本地保存，并配套三大浏览器 MV3 一键职位剪藏插件。',
      },
      {
        en: 'Gated GitHub Actions deploys on 320+ Node.js unit tests, 120+ Playwright E2E tests (desktop Chromium & mobile WebKit), and Java security tests.',
        zh: 'GitHub Actions 发布门禁覆盖 320+ Node 单元测试、120+ 跨端 Playwright E2E 测试及 Java 安全测试。',
      },
    ],
    metrics: [
      { value: { en: '6 Users', zh: '6 人' }, label: { en: 'Registered Live Users', zh: '线上注册用户' } },
      { value: '320+ / 120+', label: { en: 'Unit / Playwright E2E', zh: '单元 / E2E 测试' } },
      { value: { en: '150 / day', zh: '150 条 / 天' }, label: { en: 'Daily Listings Feed', zh: '每日岗位更新' } },
      { value: { en: '0 Deps', zh: '零依赖' }, label: { en: 'PWA & Java API', zh: 'PWA 与 Java API' } },
    ],
    links: [
      {
        kind: 'live',
        label: { en: 'Open Live Site', zh: '打开线上站点' },
        href: 'https://internshipnotebook.app/',
      },
      {
        kind: 'doc',
        label: { en: 'See How It Works', zh: '查看产品功能' },
        href: 'https://internshipnotebook.app/#features',
      },
      {
        kind: 'github',
        label: { en: 'GitHub Repository', zh: '查看 GitHub 仓库' },
        href: 'https://github.com/will-iam08/myinternshipnotebook',
      },
    ],
    media: {
      videoMp4: `${import.meta.env.BASE_URL}projects/internship-notebook/demo-tour.mp4`,
      videoWebm: `${import.meta.env.BASE_URL}projects/internship-notebook/demo-tour.webm`,
      poster: `${import.meta.env.BASE_URL}projects/internship-notebook/poster.jpg`,
      duration: '0:24',
      caption: {
        en: 'Product tour: offline Kanban tracker, 150-listing daily feed, and Supabase RLS sync',
        zh: '产品演示：离线看板追踪、每日 150 条岗位流与 Supabase RLS 云同步',
      },
    },
  },

  {
    id: 'pebble',
    index: '02',
    featured: true,
    category: { en: 'Browser Extension', zh: '浏览器扩展' },
    shortTitle: {
      en: 'Pebble AI',
      zh: 'Pebble 助教',
    },
    title: {
      en: 'Pebble — Chrome Side-Panel AI Study Tutor',
      zh: 'Pebble — Chrome 侧边栏 AI 学习助教',
    },
    tagline: {
      en: 'React 19 + TypeScript Chrome MV3 Side Panel & web tutor with BYOK multi-LLM inference, KaTeX, FSRS-4.5 flashcards, and a study pet.',
      zh: 'React 19 + TypeScript 双端编译 Chrome MV3 侧边栏助教：多模型 BYOK、KaTeX、FSRS-4.5 闪卡与学习宠物。',
    },
    summary: {
      en: 'Open-source study companion that turns webpages, YouTube captions, screenshots, or PDFs into active-recall sessions beside your reading. One React 19 + TypeScript codebase compiles to both a Chrome MV3 Side Panel extension (v2.3.0) and a standalone web workspace.',
      zh: '开源侧边栏学习助教，将网页、YouTube 字幕、截图或课件 PDF 即时转化为身旁的主动回忆练习。单一 React 19 + TypeScript 代码库同时编译为 Chrome MV3 插件（v2.3.0）与独立 Web 工作台。',
    },
    role: {
      en: 'Creator & Frontend / Extension Developer',
      zh: '作者与前端 / 插件开发者',
    },
    period: {
      en: '2026 · Open-Source Side Project',
      zh: '2026 年 · 开源个人项目',
    },
    stack: ['React 19', 'TypeScript', 'Chrome MV3', 'Tailwind v4', 'KaTeX', 'FSRS-4.5', 'Vite'],
    highlights: [
      {
        en: 'Dual-target Vite build outputs both a Chrome MV3 Side Panel (DOM extraction, YouTube captions, tab screenshots, Highlight-to-Ask) and web app.',
        zh: '双目标 Vite 构建同时产出 Chrome MV3 侧边栏（正文/YouTube 字幕提取、截屏识图、划词提问）与 Web 版。',
      },
      {
        en: 'Built a client-side BYOK layer (`aiClient.ts`) across 7 modes: Gemini & Claude (native PDF), OpenRouter, OpenAI, local Ollama, CLI bridge, and dev proxy.',
        zh: '纯本地 BYOK 推理层支持 7 种模式：Gemini/Claude 原生 PDF、OpenRouter、OpenAI、本地 Ollama 与 CLI 桥接。',
      },
      {
        en: 'Implemented Socratic vs. Direct tutoring, KaTeX math rendering, FSRS-4.5 spaced repetition (`fsrs.ts`), and unit-tested Anki MathJax TSV export.',
        zh: '实现苏格拉底启发式辅导、KaTeX 公式渲染、FSRS-4.5 间隔重复与带单元测试的 Anki MathJax 导出。',
      },
      {
        en: 'Added a 4-stage companion pet habitat (Seedling → Scholar), Pomodoro timer, daily missions, and study analytics charts.',
        zh: '集成四阶段进化学习宠物栖息地、番茄钟专注计时、每日任务与学习统计图表。',
      },
    ],
    metrics: [
      { value: { en: '7 Modes', zh: '7 种模式' }, label: { en: 'BYOK + Local Ollama', zh: '云端与本地接入' } },
      { value: 'FSRS-4.5', label: { en: 'Spaced Repetition', zh: '间隔重复算法' } },
      { value: 'MV3 v2.3', label: { en: 'Chrome Side Panel', zh: 'Chrome 侧边栏' } },
      { value: { en: '4 Stages', zh: '4 个阶段' }, label: { en: 'Companion Pet', zh: '宠物养成' } },
    ],
    links: [
      {
        kind: 'github',
        label: { en: 'GitHub Repository', zh: '查看 GitHub 仓库' },
        href: 'https://github.com/will-iam08/Pebble-Personal-Ai-Tutor',
      },
    ],
    media: {
      videoMp4: `${import.meta.env.BASE_URL}projects/pebble/pebble-showcase.mp4`,
      poster: `${import.meta.env.BASE_URL}projects/pebble/screenshot.png`,
      duration: '0:09',
      caption: {
        en: 'Chrome MV3 Side Panel walkthrough: active-recall tutoring, KaTeX math, and FSRS-4.5 flashcards',
        zh: 'Chrome MV3 侧边栏演示：主动回忆辅导、KaTeX 公式渲染与 FSRS-4.5 闪卡',
      },
    },
  },

  {
    id: 'motion-track',
    index: '03',
    featured: true,
    category: { en: 'Embedded & Full-Stack', zh: '嵌入式与全栈' },
    shortTitle: {
      en: 'MotionTrack',
      zh: '康复穿戴系统',
    },
    title: {
      en: 'MotionTrack — ESP32 Wearable & Clinical Portal',
      zh: 'MotionTrack — 康复穿戴与临床追踪平台',
    },
    tagline: {
      en: 'ESP32 + MPU6050 forearm wearable firmware (90–100% rep detection) and React/Express/SQLite clinical portals.',
      zh: 'ESP32 + MPU6050 穿戴固件（90–100% 识别率）与 React/Express/SQLite 三端临床门户。',
    },
    summary: {
      en: 'Built by a 4-member team for older adults’ exercise programs. I programmed the ESP32 firmware, helped wire the forearm wearable, and built the React + Express + SQLite dashboard across patient, doctor, and admin portals.',
      zh: '4 人团队面向老年康复训练打造的软硬件系统。我负责编写 ESP32 固件并参与前臂穿戴设备接线，同时开发了基于 React + Express + SQLite 的患者、医生与管理员三端临床看板。',
    },
    role: {
      en: 'ESP32 Firmware & Full-Stack Developer (4-Member Team)',
      zh: 'ESP32 固件与全栈开发（4 人团队）',
    },
    period: {
      en: 'Oct 2026 – Nov 2026',
      zh: '2026 年 10 月 – 2026 年 11 月',
    },
    stack: ['ESP32', 'MPU6050', 'SSD1306 OLED', 'BLE', 'React', 'Express', 'SQLite', 'C++', 'SwiftUI', 'Turso'],
    highlights: [
      {
        en: 'Programmed ESP32 firmware and helped wire an MPU6050 forearm wearable counting curls, presses, and rows at 90–100% detection in testing.',
        zh: '编写 ESP32 固件并参与前臂 MPU6050 设备接线，计数弯举、推举与划船，测试识别率 90–100%。',
      },
      {
        en: 'Wrote per-exercise rep rules with timing and symmetry checks that reject shallow lifts and keep counting on-device if Bluetooth drops.',
        zh: '编写分动作时序与对称性规则，过滤半程抬举与过快回落，蓝牙断连时仍在板端持续计数。',
      },
      {
        en: 'Built Patient, Doctor, and Admin portals in React, Express, and SQLite for clinicians to set care-plan rep targets and review workouts.',
        zh: '基于 React、Express 与 SQLite 构建三端门户，供临床人员设定康复目标并复盘训练记录。',
      },
      {
        en: 'Verified the web platform with 68 backend tests and 84 frontend tests across auth, care plans, and triage views.',
        zh: '编写 68 项后端测试与 84 项前端测试，覆盖权限控制、康复计划校验与分诊视图。',
      },
    ],
    metrics: [
      { value: '90–100%', label: { en: 'Rep Detection', zh: '动作识别率' } },
      { value: '68 + 84', label: { en: 'Backend / Frontend Tests', zh: '前后端测试数' } },
      { value: { en: '4-Member', zh: '4 人' }, label: { en: 'Team Build', zh: '协作团队规模' } },
      { value: { en: '3 Portals', zh: '3 个门户' }, label: { en: 'Patient · Doctor · Admin', zh: '患者 · 医生 · 管理员' } },
    ],
    links: [
      {
        kind: 'github',
        label: { en: 'GitHub Repository', zh: '查看 GitHub 仓库' },
        href: 'https://github.com/will-iam08/motiontrack',
      },
    ],
    media: {
      videoMp4: `${import.meta.env.BASE_URL}projects/motion-track/motion-track-demo.mp4`,
      poster: `${import.meta.env.BASE_URL}projects/motion-track/poster.png`,
      duration: '0:31',
      caption: {
        en: '31-second walkthrough: sensor telemetry, live forearm set, and Patient/Doctor/Admin portals',
        zh: '31 秒全流程演示：传感器遥测、实时计数训练与患者/医生/管理员三端门户',
      },
    },
  },

  {
    id: 'hardware-lab',
    index: '04',
    featured: false,
    category: { en: 'Hardware & Firmware', zh: '硬件与固件' },
    shortTitle: {
      en: 'Hardware Lab',
      zh: '硬件实验室',
    },
    title: {
      en: 'Hardware & Firmware Lab',
      zh: '硬件与固件实验室',
    },
    tagline: {
      en: 'Firmware Subteam Lead (10 members) on Electrium Mobility’s Stealth Bike: ESP32 + SSD1309 OLED bring-up and VESC integration, open on GitHub.',
      zh: 'Electrium Mobility 10 人固件子团队负责人：Stealth Bike 的 ESP32 + SSD1309 OLED 点亮与 VESC 集成，代码公开在 GitHub。',
    },
    summary: {
      en: 'At University of Waterloo’s Electrium Mobility I lead the 10-member firmware subteam for the Stealth Bike, a pedal-assist e-bike built around an ESP32-S, a Flipsky VESC motor controller and an OLED dashboard. My first contribution to the team repo is a standalone ESP32 OLED test that got the 128×64 SSD1309 screen working, with documented settings and the open issues. This chapter also includes my Mini Smart Factory sorting plan and a multi-bus sensor lab rig.',
      zh: '在滑铁卢大学 Electrium Mobility，我带领 10 人固件子团队开发 Stealth Bike：一辆以 ESP32-S、Flipsky VESC 电机控制器和 OLED 仪表为核心的踏频助力电单车。我在团队仓库的第一份贡献，是一个独立的 ESP32 OLED 测试程序，成功点亮 128×64 SSD1309 屏幕，并记录了测试配置和遗留问题。本章还收录了 Mini Smart Factory 分拣方案与多总线传感器实验台。',
    },
    role: {
      en: 'Firmware Subteam Lead (Electrium Mobility)',
      zh: 'Electrium Mobility 固件子团队负责人',
    },
    period: {
      en: 'Sep 2026 – Present',
      zh: '2026 年 9 月 – 至今',
    },
    stack: ['ESP32', 'Arduino', 'C++', 'U8g2', 'SSD1309 OLED', { en: 'Software I²C', zh: '软件 I²C' }, 'VESC (Flipsky)', 'HuskyLens 2', 'MPU6050'],
    highlights: [
      {
        en: 'Lead the 10-member firmware subteam for the Stealth Bike, whose team repo plans an ESP32-S talking to a Flipsky MINI V6.7 PRO VESC over UART, with an I²C OLED, pedal-assist sensor and brake cut-off.',
        zh: '带领 Stealth Bike 10 人固件子团队；团队仓库规划由 ESP32-S 经 UART 连接 Flipsky MINI V6.7 PRO VESC，并接入 I²C OLED、踏频传感器与刹车断电。',
      },
      {
        en: 'Wrote `OLEDHello.ino`, a standalone U8g2 sketch that drove the 128×64 SSD1309 OLED over software I²C (GPIO21/22, address 0x3C) and printed HELLO on the ESP32.',
        zh: '编写 `OLEDHello.ino`：用 U8g2 经软件 I²C（GPIO21/22，地址 0x3C）驱动 128×64 SSD1309 OLED，在 ESP32 上成功显示 HELLO。',
      },
      {
        en: 'Documented the Nov 11 test session: the working settings, why the legacy battery and speedometer screen still failed, and the blank-screen and upload issues left to fix before integration.',
        zh: '记录 11 月 11 日测试：可用配置、旧版电量与速度表界面仍无法显示的原因，以及集成前待解决的黑屏与烧录问题。',
      },
      {
        en: 'Designed a fail-safe 5-IR checkpoint sorting state machine for Mini Smart Factory (HuskyLens 2 ≥ 4/5 vote + 3 servos) routing uncertainty to an Unsure chute.',
        zh: '设计 Mini Smart Factory 5 路红外与 HuskyLens 2 多数投票分拣状态机，异常或不确定均安全落入兜底通道。',
      },
      {
        en: 'Prototyped a multi-bus ESP32 lab rig (`MPU6050CurlMonitor`) running SSD1306 OLED, MAX30105 optical pulse, and 50 Hz MPU6050 via dual hardware I²C + `SoftWire`.',
        zh: '搭建多总线 ESP32 实验台（`MPU6050CurlMonitor`），结合双硬件 I²C 与 `SoftWire` 驱动 OLED、心率与 50 Hz 惯导。',
      },
    ],
    metrics: [
      { value: { en: '10-Member', zh: '10 人' }, label: { en: 'Firmware Subteam', zh: '固件子团队规模' } },
      { value: '128×64', label: { en: 'SSD1309 · SW I²C', zh: 'SSD1309 软 I²C' } },
      { value: 'HELLO', label: { en: 'First OLED Output', zh: 'OLED 首次点亮' } },
      { value: { en: '5 IR + AI', zh: '5 路红外 + AI' }, label: { en: 'Fail-Safe Sorting Plan', zh: '失效安全分拣方案' } },
    ],
    links: [
      {
        kind: 'github',
        label: { en: 'Stealth Bike repo', zh: 'Stealth Bike 仓库' },
        href: 'https://github.com/Electrium-Mobility/Stealth-Bike-F26',
      },
      {
        kind: 'github',
        label: { en: 'My OLED test', zh: '我的 OLED 测试' },
        href: 'https://github.com/Electrium-Mobility/Stealth-Bike-F26/tree/main/examples/OLEDHello',
      },
      {
        kind: 'github',
        label: { en: 'More on GitHub', zh: '更多开源代码' },
        href: 'https://github.com/will-iam08',
      },
    ],
    media: {
      videoMp4: `${import.meta.env.BASE_URL}projects/hardware-lab/hardware-lab-showcase.mp4`,
      poster: `${import.meta.env.BASE_URL}projects/hardware-lab/stealth-bike-wiring-draft.jpg`,
      duration: '0:11',
      caption: {
        en: 'Architecture reel: Stealth Bike VESC/OLED wiring draft and Mini Smart Factory sorting pipeline',
        zh: '工程架构短片：Stealth Bike VESC/OLED 接线草图与 Mini Smart Factory 分拣流水线',
      },
    },
  },
]

export const awards: LocalizedText[] = [
  { en: "UWaterloo President's Scholarship of Distinction (2026)", zh: '滑铁卢大学校长荣誉奖学金（2026）' },
  { en: 'AP Scholar with Distinction (2026)', zh: 'AP 杰出学者奖（2026）' },
  { en: '3rd of 300+ teams, Raider Nationals 2023 (key team member)', zh: 'Raider Nationals 2023 全国赛 300+ 支队伍中第 3 名（核心队员）' },
]

export const hobbies: Hobbies = {
  label: {
    en: 'Hobbies',
    zh: '兴趣爱好',
  },
  movie: {
    title: 'Project Hail Mary',
    year: 2026,
    note: {
      en: 'A favorite for its relentless engineering problem-solving, grounded real-world science, and an unforgettable friendship forged under pressure.',
      zh: '最打动我的是它硬核的工程解题精神、扎实严谨的科学推演，以及绝境之中建立起来的动人友谊。',
    },
  },
  activities: [
    {
      id: 'gym',
      label: { en: 'Gym', zh: '健身' },
      note: {
        en: 'Regular strength training at the gym—showing up with steady consistency, the same way I build software.',
        zh: '坚持在健身房做力量训练——保持稳定节奏与长期积累，就像打磨工程代码一样。',
      },
    },
    {
      id: 'hiking',
      label: { en: 'Hiking', zh: '爬山' },
      note: {
        en: 'Getting outside on trails and hills to recharge away from screens; some of the clearest thinking happens on the way up.',
        zh: '喜欢走上山径与步道，在远离屏幕的户外充电放空；很多清晰的灵感往往在登顶途中浮现。',
      },
    },
    {
      id: 'tennis',
      label: { en: 'Tennis', zh: '网球' },
      note: {
        en: 'On the school varsity tennis team since Grade 9. I love the pace, focus and back-and-forth rhythm.',
        zh: '从 9 年级起一直是学校网球校队成员。喜欢网球的速度感、专注与回合节奏。',
      },
    },
  ],
}

export const showcaseBeats: ShowcaseBeat[] = [
  {
    id: 'wearable',
    index: '01',
    kicker: { en: 'Forearm wearable', zh: '前臂穿戴设备' },
    title: { en: 'The Wearable', zh: '穿戴设备' },
    body: {
      en: 'Our four-person team built MotionTrack for older adults’ exercise programs. An ESP32 and MPU6050 sit inside the forearm enclosure, and an SSD1306 OLED shows the rep count during a set.',
      zh: '我们四人团队为老年人的运动训练打造了 MotionTrack。前臂外壳内装有 ESP32 和 MPU6050，SSD1306 OLED 在训练中显示动作次数。',
    },
    telemetryLabel: { en: 'On-device display', zh: '板载显示屏' },
    telemetryValue: 'SSD1306 OLED',
    chips: ['ESP32', 'MPU6050', 'SSD1306 OLED'],
  },
  {
    id: 'hardware',
    index: '02',
    kicker: { en: 'Exploded assembly', zh: '硬件分解视图' },
    title: { en: 'Hardware & I²C Architecture', zh: '硬件与 I²C 架构' },
    body: {
      en: 'The ESP32-WROOM reads the MPU6050 on GPIO 32/33 and drives the OLED on GPIO 21/22. The 3D concept includes a LiPo pouch and USB-C. The team prototype used a 9 V battery and a breadboard regulator.',
      zh: 'ESP32-WROOM 通过 GPIO 32/33 读取 MPU6050，通过 GPIO 21/22 驱动 OLED。三维概念模型采用锂聚合物电池和 USB-C 接口。团队原型使用 9 V 电池和面包板稳压模块。',
    },
    telemetryLabel: { en: 'Wired buses', zh: '有线总线' },
    telemetryValue: 'I²C · 32/33 + 21/22',
    chips: ['ESP32-WROOM', 'I²C', { en: 'Bluetooth LE', zh: '低功耗蓝牙' }],
  },
  {
    id: 'firmware',
    index: '03',
    kicker: { en: 'Rep detection', zh: '动作识别' },
    title: { en: 'On-Device Firmware', zh: '板载固件' },
    body: {
      en: 'The firmware detected 90–100% of curls, presses, and rows in testing. It checks timing and range of motion, then counts the rep on the return. If BLE drops, counting continues on-device and pending events go into a ring buffer.',
      zh: '固件在测试中对弯举、推举和划船的识别率为 90–100%。固件检查动作时序和幅度，并在回到起始姿势时计数。蓝牙断开后，设备继续计数，并将待发送事件存入环形缓冲区。',
    },
    telemetryLabel: { en: 'Rep detection in testing', zh: '测试动作识别率' },
    telemetryValue: '90–100%',
    chips: ['C++', { en: '6-axis IMU', zh: '六轴惯性测量单元' }, { en: 'Ring buffer', zh: '环形缓冲区' }],
  },
  {
    id: 'clinical',
    index: '04',
    kicker: { en: 'Workout sync', zh: '训练同步' },
    title: { en: 'Clinical Web Platform', zh: '临床 Web 平台' },
    body: {
      en: 'The iPhone app receives rep events over Bluetooth LE and syncs workout records. I built the Patient, Doctor, and Admin portals with React, Express, and SQLite so clinicians can set rep targets and review sessions.',
      zh: 'iPhone 应用通过低功耗蓝牙接收计数事件，并同步训练记录。我用 React、Express 和 SQLite 搭建了患者、医生与管理员门户，让临床人员可以设置目标次数并查看训练记录。',
    },
    telemetryLabel: { en: 'Workout link', zh: '训练数据连接' },
    telemetryValue: { en: 'Bluetooth LE', zh: '低功耗蓝牙' },
    chips: ['React', 'Express', 'SQLite'],
  },
]
