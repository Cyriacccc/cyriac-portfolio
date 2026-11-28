import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // three.js est importé à la demande par l'accueil 3D : on le prépare dès le
  // démarrage de `npm run dev`, sinon Vite le découvre en cours de route,
  // recharge la page et le chargement de la scène peut échouer.
  optimizeDeps: {
    include: [
      'three',
      'three/examples/jsm/postprocessing/EffectComposer.js',
      'three/examples/jsm/postprocessing/RenderPass.js',
      'three/examples/jsm/postprocessing/ShaderPass.js',
      'three/examples/jsm/postprocessing/OutputPass.js',
    ],
  },
})
