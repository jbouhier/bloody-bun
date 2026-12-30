import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'

export const collections = {
  manual: defineCollection({
    loader: glob({
      base: '../',
      pattern: ['docs/*.md', 'bbun/README.md', 'RELEASE-*.md'],
      generateId: ({ entry }) => entry,
    }),
  }),
}
