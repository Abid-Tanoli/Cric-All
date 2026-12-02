import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(currentDir, '../Shared'),
      // Shared/ lives outside this package, so on a clean CI install (no
      // node_modules next to Frontend/Shared) the bare `react` and form
      // libraries imported by Shared components cannot resolve. Point them at
      // this package's copies, exactly like vite.config.js does for the build.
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
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
  },
})
