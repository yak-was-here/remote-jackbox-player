import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

// A Vercel preview's share tags name the preview itself, so its cards can be checked before a release.
const previewOrigin = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : ''

export default defineConfig({
	define: {
		'import.meta.env.VITE_PREVIEW_ORIGIN': JSON.stringify(previewOrigin),
	},
	server: {
		port: 3000,
	},
	resolve: {
		tsconfigPaths: true,
	},
	plugins: [
		tailwindcss(),
		tanstackStart({
			srcDirectory: 'src',
		}),
		nitro(),
		viteReact(),
	],
})
