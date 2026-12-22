import { defineConfig, devices } from '@playwright/test';

// Porta própria: a 5175 e a 4173 são do dev e do preview (ver CLAUDE.md).
const PORTA_DO_APP = 4174;
const URL_DO_APP = `http://127.0.0.1:${PORTA_DO_APP}`;

const naCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: naCI,
  // Sem repetição automática: teste que só passa na segunda vez é defeito do
  // teste ou do app, e os dois precisam aparecer.
  retries: 0,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: naCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: URL_DO_APP,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    // O service worker responderia requisições fora do alcance do bloqueio de
    // rede em tests/e2e/apoio/app.js.
    serviceWorkers: 'block',
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  // Sobe tudo sozinho e nunca reaproveita servidor que já esteja de pé: um
  // `npm run preview` esquecido poderia estar apontando para a produção.
  webServer: [
    {
      command: 'firebase emulators:start --only auth,firestore --project demo-vitalita',
      // O emulador de Auth é o último a responder.
      url: 'http://127.0.0.1:9099',
      reuseExistingServer: false,
      timeout: 120_000,
      // Encerra o Java junto; com SIGKILL ele ficaria preso na porta 8080.
      gracefulShutdown: { signal: 'SIGINT', timeout: 15_000 }
    },
    {
      command: `vite build --mode e2e --outDir dist-e2e && vite preview --mode e2e --outDir dist-e2e --host 127.0.0.1 --port ${PORTA_DO_APP}`,
      url: URL_DO_APP,
      reuseExistingServer: false,
      timeout: 120_000
    }
  ]
});
