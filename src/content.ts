// All personal details live here. Replace every [placeholder] with real ones.
// Links left undefined stay hidden until you add a URL.
// The hero lettering is drawn in components/Art.tsx and set in App.tsx.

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

export const site = {
  name: 'Francis',
  role: '[Your role and who you do it for]',
  intro: '[One or two sentences about who you are and what you make.]',
  now: '[What you are working on or looking for now]',
  /** Path to a photo in /public, e.g. "/portrait.jpg" */
  portrait: undefined as string | undefined,
  about: [
    '[Your story: background, what you care about and how you work.]',
    '[What you want to do next, plus something human about you.]',
  ],
  skills: ['[Skill 1]', '[Skill 2]', '[Skill 3]', '[Skill 4]', '[Skill 5]', '[Skill 6]'],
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
