import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Blog posts. Each lives at /<slug>/, the legacy WordPress permalink. */
const posts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().optional(),
    description: z.string().default(''),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    author: z.enum(['donr', 'rayadmin']).default('donr'),
    categories: z.array(z.enum(['door-hardware', 'cabinet-hardware'])).default(['door-hardware']),
    image: z.string().nullable().optional(),
    imageAlt: z.string().default(''),
    draft: z.boolean().default(false),
  }),
});

/** Case studies, at /case_studies/<slug>/. */
const caseStudies = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/case-studies' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().optional(),
    description: z.string().default(''),
    date: z.coerce.date(),
    author: z.string().default('Don Roberton'),
    image: z.string().nullable().optional(),
    categories: z.array(z.enum(['commercial', 'commercial-mixed-use', 'hospital', 'institutional', 'school', 'inspiring-interiors'])),
    teaser: z.string().optional(),
  }),
});

/** Policy pages; `path` is the legacy URL each one keeps. */
const policies = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/policies' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().optional(),
    description: z.string().default(''),
    path: z.string(),
  }),
});

export const collections = { posts, caseStudies, policies };
