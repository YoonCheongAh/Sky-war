import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // phiên bản gửi kèm báo cáo lỗi (Vercel đặt sẵn mã commit)
  define: { 'import.meta.env.VITE_APP_VER': JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7)) },
})
