// All personal details live here. Replace every [placeholder] with real ones.
// Links left undefined stay hidden until you add a URL.

import portrait from './assets/francis.jpg'

export type Project = {
  id: string
  name: string
  category: string
  summary: string
  /** Path to an image in /public, e.g. "/projects/one.png" */
  image?: string
  /** Describe what the image shows. */
  imageAlt?: string
  href?: string
  stats: { label: string; value: string }[]
}

/** Icons available for the pills in the hero sentence. */
export type PillIcon = 'code' | 'palette' | 'bug' | 'pencil' | 'sparkles' | 'brain'

/** A run of plain text, or a keyword shown as an inline pill (tip appears on hover). */
export type Segment = string | { pill: string; icon: PillIcon; tip?: string }

export type Job = {
  period: string
  role: string
  org: string
  summary: string
}

export const site = {
  name: 'Francis',
  fullName: 'Francis Adriane T. Saturay',
  role: 'CS student',
  /** The hero's short About me, one array per paragraph. Pills pop in after the splash. */
  intro: [
    [
      'I’m a ',
      { pill: 'full-stack dev', icon: 'code' },
      ' who lives on the ',
      { pill: 'front-end', icon: 'palette' },
      ': a perfectionist in theory, a ',
      { pill: 'debugger', icon: 'bug' },
      ' in practice, and a ',
      { pill: 'designer', icon: 'pencil' },
      ' at heart.',
    ],
    [
      'Lately I’ve been diving into ',
      { pill: 'AI engineering', icon: 'sparkles' },
      ', figuring out how to make ',
      { pill: 'AI features', icon: 'brain' },
      ' feel as good as they work.',
    ],
  ] satisfies Segment[][] as Segment[][],
  /** Shown in the live status line: "status: building" */
  status: 'building',
  city: 'Manila',
  country: 'PH',
  /** Path to a photo in /public, e.g. "/portrait.jpg". Revealed by a box-select animation after the splash. */
  portrait: portrait as string | undefined,
  email: undefined as string | undefined,
  /** Path to your CV PDF in /public, e.g. "/cv.pdf" */
  cv: undefined as string | undefined,
  socials: [
    { label: 'GitHub', href: undefined as string | undefined },
    { label: 'LinkedIn', href: undefined as string | undefined },
    { label: 'Instagram', href: undefined as string | undefined },
  ],
}

/** Page sections in order; the side navigation numbers them 01, 02, … */
export const sections = [
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'contact', label: 'Contact' },
]

export const categories = ['[Type A]', '[Type B]', '[Type C]']

const stats = [
  { label: 'Year', value: '[Year]' },
  { label: 'Role', value: '[Role]' },
  { label: 'Tools', value: '[Tools]' },
  { label: 'Duration', value: '[Time]' },
]

export const projects: Project[] = Array.from({ length: 7 }, (_, i) => ({
  id: `project-${i + 1}`,
  name: `[Project ${i + 1}]`,
  category: categories[i % categories.length],
  summary: '[Short description: what it is, who it is for and what you did.]',
  stats,
}))

export const experience: Job[] = Array.from({ length: 3 }, (_, i) => ({
  period: '[Year] – [Year]',
  role: `[Role ${i + 1}]`,
  org: '[Organization]',
  summary: '[What you did there and what came of it.]',
}))
