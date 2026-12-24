import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  site: 'https://alexhartan.github.io',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  prefetch: { defaultStrategy: 'hover' },
  integrations: [sitemap({ filter: (page) => !/\/(sunrise|waves-orb|orb)/.test(page) })],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Host Grotesk',
      cssVariable: '--font-host-grotesk',
      weights: ['300 800'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Arial', 'sans-serif'],
    },
    {
      provider: fontProviders.local(),
      name: 'KMR Apparat',
      cssVariable: '--font-kmr-apparat',
      options: { variants: [{ src: ['./src/assets/fonts/KMR-Apparat-Regular.woff2'], weight: 400, style: 'normal' }] },
      fallbacks: ['Arial', 'sans-serif'],
    },
  ],
  vite: { plugins: [tailwindcss()] },
});
