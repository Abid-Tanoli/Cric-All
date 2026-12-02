import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { fileURLToPath } from 'node:url'
import { loadBrand } from '../Shared/branding/brand-config.mjs'
import { brandHtmlPlugin } from '../Shared/branding/vite-plugin.mjs'
import { appVersionDefine } from '../Shared/pwa/appVersion.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const brand = loadBrand()

export default defineConfig({
  plugins: [
    brandHtmlPlugin('admin'),
    react(),
    tailwindcss(),
    VitePWA({
      // Same pattern as the User app, but this is a separate install with its
      // own origin, manifest and custom worker (src/sw.js).
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      // A new deploy waits until the user confirms the "Update" toast.
      registerType: 'prompt',
      // Registration lives in src/pwa/registerPwa.js so React can react to it.
      injectRegister: false,
      manifest: {
        id: '/',
        name: brand.adminName,
        short_name: brand.adminName,
        description: 'CricAll admin console — live scoring and management',
        lang: 'en',
        dir: 'auto',
        // Admin is its own origin/app; the installed app opens at the root.
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        // Deep admin blue: deliberately different from the User app's theme.
        theme_color: brand.adminThemeColor,
        background_color: brand.adminThemeColor,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        // index.html is NOT precached: the shell always comes from the network,
        // and a failed navigation shows offline.html instead of a stale admin UI.
        globPatterns: ['**/*.{js,css,svg,png,ico,webmanifest,woff2}', 'offline.html'],
        globIgnores: ['**/*.map'],
      },
    }),
  ],
  define: {
    __APP_VERSION__: appVersionDefine(),
  },
  resolve: {
    alias: {
      '@shared': path.resolve(currentDir, '../Shared'),
      react: path.resolve(currentDir, 'node_modules/react'),
      'react-dom': path.resolve(currentDir, 'node_modules/react-dom'),
      'react-hook-form': path.resolve(currentDir, 'node_modules/react-hook-form'),
      '@hookform/resolvers': path.resolve(currentDir, 'node_modules/@hookform/resolvers'),
      zod: path.resolve(currentDir, 'node_modules/zod'),
      axios: path.resolve(currentDir, 'node_modules/axios'),
      'socket.io-client': path.resolve(currentDir, 'node_modules/socket.io-client'),
      // UI kit deps used by Frontend/Shared/ui/shadcn (same reason as react above).
      'radix-ui': path.resolve(currentDir, 'node_modules/radix-ui'),
      'class-variance-authority': path.resolve(currentDir, 'node_modules/class-variance-authority'),
      'clsx': path.resolve(currentDir, 'node_modules/clsx'),
      'tailwind-merge': path.resolve(currentDir, 'node_modules/tailwind-merge'),
      'sonner': path.resolve(currentDir, 'node_modules/sonner'),
      // shadcn components from `npx shadcn add` import cn and lucide-react.
      'cn': path.resolve(currentDir, 'node_modules/cn'),
      'lucide-react': path.resolve(currentDir, 'node_modules/lucide-react'),
    },
  },
  server: {
    host: 'localhost',
    port: 5174,
    strictPort: true,
    allowedHosts: ['localhost'],
    hmr: {
      host: 'localhost',
      protocol: 'ws',
    },
    fs: {
      allow: ['..'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
