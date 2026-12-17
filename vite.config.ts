import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rolldownOptions: {
      input: { player: 'index.html', drive: 'drive.html', villa: 'villa.html' },
    },
  },
})
