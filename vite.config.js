import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },

  server: {
        host: '0.0.0.0', // 允许所有IP访问
        port: 5173,

       allowedHosts: [
          '175.24.192.202',
          'cn-hb-sy-3.lcf.im', // 添加被拦截的域名
          'localhost'          // 保留默认允许的域名
       ],
        
        proxy: {
        '/api': {
        target: 'http://localhost:5174',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
         }
        }
     }

})
