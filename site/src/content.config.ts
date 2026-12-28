import { glob } from 'astro/loaders'
import { defineCollection } from 'astro:content'

export const collections = {
  manual: defineCollection({
    loader: glob({
      base: '../',
      pattern: ['docs/*.md', 'bbun/README.md'],
      generateId: ({ entry }) => entry,
    }),
  }),
}
