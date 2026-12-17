import { copyFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'

// Keep the villa Worker independent of the music player and road video.
const outDir = 'deploy/space/dist'
await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir,
    rolldownOptions: { input: 'villa.html' },
  },
})
await mkdir(`${outDir}/models`, { recursive: true })
await copyFile('public/models/garden-villa.glb', `${outDir}/models/garden-villa.glb`)
await copyFile(`${outDir}/villa.html`, `${outDir}/index.html`)
