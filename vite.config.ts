import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base 用相對路徑，GitHub Pages 的 /<repo>/ 子目錄才找得到資源
export default defineConfig({ base: './', plugins: [react()] })
