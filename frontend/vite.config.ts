import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the API runs on :4000; proxying keeps requests same-origin so the httpOnly refresh cookie
// works with SameSite=Strict. In production set VITE_API_URL (or serve both behind one domain).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } } },
})
