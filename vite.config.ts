import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [vue()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'observations', test: /routes-\d{4}-\d{2}\.csv/ }] } },
    },
  },
})
