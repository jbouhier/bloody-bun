import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'

export const collections = {
  manual: defineCollection({
    loader: glob({
      base: '../',
      pattern: ['docs/*.md', 'engine/README.md'],
      generateId: ({ entry }) => entry,
    }),
  }),
}
