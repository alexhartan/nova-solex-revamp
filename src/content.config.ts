import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(60),
      description: z.string().max(160),
      scenes: z.array(z.object({ label: z.string(), href: z.string() })),
      hero: z.object({
        heading: z.string(),
        lede: z.string(),
        cta: z.object({ label: z.string(), href: z.string() }),
        results: z.object({ label: z.string(), href: z.string() }),
      }),
      customers: z.object({
        label: z.string(),
        logos: z.array(z.object({ name: z.string(), image: image(), width: z.number() })),
        more: z.string(),
      }),
      mission: z.object({
        eyebrow: z.string(),
        statement: z.string(),
        cta: z.object({ label: z.string(), href: z.string() }),
      }),
      journey: z.object({
        label: z.string(),
        steps: z.array(z.object({ title: z.string(), text: z.string() })),
      }),
    }),
});

export const collections = { pages };
