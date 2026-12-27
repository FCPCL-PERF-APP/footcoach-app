// Config minimale des tests (indépendante de vite.config.js : pas besoin du plugin PWA ici).
export default {
  esbuild: { jsx: 'automatic' },
  test: { testTimeout: 20000, include: ['src/**/*.test.{js,jsx}', 'scripts/**/*.test.js'] },
}
