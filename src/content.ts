// All personal details live here. Replace every [placeholder] with real ones.
// Links left undefined render as inactive until you add a URL.

export type Project = {
  id: string
  name: string
  category: string
  summary: string
  /** Path to an image in /public, e.g. "/projects/one.png" */
  image?: string
  href?: string
  stats: { label: string; value: string }[]
}

export const site = {
  name: 'Francis',
  role: '[Your role]',
  intro: '[One or two sentences about who you are and what you make.]',
  email: undefined as string | undefined,
  cv: undefined as string | undefined,
  socials: [
    { label: '[Social 1]', href: undefined as string | undefined },
    { label: '[Social 2]', href: undefined as string | undefined },
  ],
}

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
